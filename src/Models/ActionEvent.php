<?php

namespace SchoolAid\Nadota\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Str;

class ActionEvent extends Model
{
    /**
     * Ends the `exception` of an event that could not be saved: the change it tells about was done and
     * only its own row in the history failed. The screen looks for the table's name to hide those rows
     * (the SQL it used to carry had it), so a screen of any version recognizes them.
     */
    private const NOT_SAVED_MARK = '(action_events)';

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'action_events';

    /**
     * The attributes that are mass assignable.
     *
     * @var array<string>
     */
    protected $fillable = [
        'batch_id',
        'user_id',
        'name',
        'actionable_type',
        'actionable_id',
        'target_type',
        'target_id',
        'model_type',
        'model_id',
        'fields',
        'status',
        'exception',
        'original',
        'changes',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'fields' => 'array',
        'original' => 'array',
        'changes' => 'array',
        'user_id' => 'integer',
        'actionable_id' => 'integer',
        'target_id' => 'integer',
        'model_id' => 'integer',
    ];

    /**
     * The "booting" method of the model.
     */
    protected static function boot()
    {
        parent::boot();

        static::creating(function ($model) {
            if (empty($model->batch_id)) {
                $model->batch_id = (string) Str::uuid();
            }
        });
    }

    /**
     * Get the user that performed the action.
     */
    public function user(): BelongsTo
    {
        $userClass = config('auth.providers.users.model', \App\Models\Auth\User::class);

        return $this->belongsTo($userClass, 'user_id');
    }

    /**
     * Get the actionable model (the resource/model being acted upon).
     */
    public function actionable(): MorphTo
    {
        return $this->morphTo('actionable');
    }

    /**
     * Get the target model.
     */
    public function target(): MorphTo
    {
        return $this->morphTo('target');
    }

    /**
     * Get the model that was affected by the action.
     */
    public function model(): MorphTo
    {
        return $this->morphTo('model');
    }

    /**
     * Scope a query to only include actions for a specific user.
     */
    public function scopeByUser($query, $userId)
    {
        return $query->where('user_id', $userId);
    }

    /**
     * Scope a query to only include actions with a specific status.
     */
    public function scopeByStatus($query, $status)
    {
        return $query->where('status', $status);
    }

    /**
     * Scope a query to only include actions for a specific batch.
     */
    public function scopeByBatch($query, $batchId)
    {
        return $query->where('batch_id', $batchId);
    }

    /**
     * Scope a query to only include actions for a specific actionable type.
     */
    public function scopeByActionableType($query, $type)
    {
        return $query->where('actionable_type', $type);
    }

    /**
     * Scope a query to only include actions with a specific name.
     */
    public function scopeByActionName($query, $name)
    {
        return $query->where('name', $name);
    }

    /**
     * Scope to get recent actions.
     */
    public function scopeRecent($query)
    {
        return $query->orderBy('created_at', 'desc');
    }

    /**
     * Mark the action as finished.
     */
    public function markAsFinished(): self
    {
        $this->update(['status' => 'finished']);
        return $this;
    }

    /**
     * The text of an error for the audit trail (the `exception` column and the log), without row values.
     *
     * A database error's message carries the SQL with its bindings, and the driver's own text can
     * quote a value ("Duplicate entry 'x' for key …"), so only its class and codes are kept. An
     * error of another class that repeats that message keeps only the codes.
     */
    public static function describeError(\Throwable $e): string
    {
        if (!$e instanceof \PDOException) {
            return (string) static::withoutRowValues($e->getMessage());
        }

        $state = $e->errorInfo[0] ?? $e->getCode();
        $code = $e->errorInfo[1] ?? null;

        return get_class($e) . ": SQLSTATE[{$state}]" . ($code === null ? '' : " {$code}");
    }

    /**
     * The `exception` of an event that could not be saved, told apart from an action that failed.
     */
    public static function describeUnsavedEvent(\Throwable $e): string
    {
        return static::describeError($e) . ' ' . self::NOT_SAVED_MARK;
    }

    /**
     * An already stored `exception`, without row values: of a database error's text, only its codes
     * (and the mark of an event that could not be saved). Any other text is returned as it is.
     *
     * Events saved before 2.1.9 keep the whole SQL. Use it where an application reads the column with
     * a model of its own.
     */
    public static function withoutRowValues(?string $exception): ?string
    {
        if ($exception === null || preg_match('/^[\w\\\\]+: SQLSTATE\[\w+\](?: \d+)?(?: \(action_events\))?$/D', $exception)) {
            return $exception;
        }

        $hasState = preg_match('/SQLSTATE\[(\w+)\](?:: [^:\d]*: (\d+)\b| \[(\d+)\]| (\d+)\b)?/', $exception, $match) === 1;
        if (!$hasState && !preg_match('/\((?:Connection: .*)?SQL: /s', $exception)) {
            return $exception;
        }

        $code = implode('', array_slice($match, 2));
        $text = $hasState ? "SQLSTATE[{$match[1]}]" . ($code === '' ? '' : " {$code}") : 'Database error';

        return $text . (str_contains($exception, 'action_events') ? ' ' . self::NOT_SAVED_MARK : '');
    }

    /**
     * Whoever reads `exception` (the history's answer, the panel's own resource, an export) gets it
     * without row values, also in the events saved before. The column is not touched.
     */
    public function getExceptionAttribute(mixed $value): mixed
    {
        return is_string($value) ? static::withoutRowValues($value) : $value;
    }

    /**
     * Mark the action as failed with an exception message.
     */
    public function markAsFailed($exception): self
    {
        $this->update([
            'status' => 'failed',
            'exception' => $exception instanceof \Throwable
                ? static::describeError($exception)
                : (is_string($exception) ? static::withoutRowValues($exception) : $exception),
        ]);
        return $this;
    }

    /**
     * Check if the action is running.
     */
    public function isRunning(): bool
    {
        return $this->status === 'running';
    }

    /**
     * Check if the action is finished.
     */
    public function isFinished(): bool
    {
        return $this->status === 'finished';
    }

    /**
     * Check if the action failed.
     */
    public function isFailed(): bool
    {
        return $this->status === 'failed';
    }

    /**
     * Get the display name for the action.
     */
    public function getActionDisplayName(): string
    {
        return ucwords(str_replace('_', ' ', Str::snake($this->name)));
    }

    /**
     * Get only the changed fields between original and changes.
     */
    public function getChangedFields(): array
    {
        // Use getAttribute() to avoid collision with Eloquent's internal $original/$changes
        // dirty-tracking properties which are protected on the base Model class.
        $original = $this->getAttribute('original');
        $changes  = $this->getAttribute('changes');

        if (!$original || !$changes) {
            return [];
        }

        $changed = [];
        foreach ($changes as $key => $newValue) {
            if (!isset($original[$key]) || $original[$key] !== $newValue) {
                $changed[$key] = [
                    'old' => $original[$key] ?? null,
                    'new' => $newValue,
                ];
            }
        }

        return $changed;
    }
}