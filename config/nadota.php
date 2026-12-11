<?php

return [
    // Directory scanned for *Resource.php classes: relative to base_path(), or absolute.
    // A directory that does not exist yet registers nothing.
    'path_resources' => 'app/Nadota',
    // Middleware for every API route. `auth` (the app's default guard) keeps guests out: without it
    // the menu and the CRUD of every resource without a policy are served to anyone. Replace it with
    // your guard (e.g. 'auth:sanctum') or your own stack when you publish this file.
    'middlewares' => [
        'api',
        'auth',
    ],
    'filters' => [
        // Labels for the true/false options of a boolean/checkbox filter.
        // Point these at i18n keys (e.g. 'nadota.yes') if your frontend translates
        // option labels; leave them as literals if it renders them as-is.
        'boolean' => [
            'true_label' => 'Sí',
            'false_label' => 'No',
        ],
    ],
    // Frontend component each field reports in its `component` key. The field `type` comes from
    // SchoolAid\Nadota\Http\Fields\Enums\FieldType and is not configurable.
    'fields' => [
        // Basic input fields
        'input' => [
            'component' => 'FieldText',
        ],
        'number' => [
            'component' => 'FieldNumber',
        ],
        'currency' => [
            'component' => 'FieldCurrency',
        ],
        'percentage' => [
            'component' => 'FieldPercentage',
        ],
        'email' => [
            'component' => 'FieldEmail',
        ],
        'url' => [
            'component' => 'FieldUrl',
        ],
        'password' => [
            'component' => 'FieldPassword',
        ],
        'textarea' => [
            'component' => 'FieldTextarea',
        ],
        'hidden' => [
            'component' => 'FieldHidden',
        ],
        'color' => [
            'component' => 'FieldColor',
        ],

        // Rich content
        'code' => [
            'component' => 'FieldCode',
        ],
        'json' => [
            'component' => 'FieldJson',
        ],
        'html' => [
            'component' => 'FieldHtml',
        ],
        'rich_text' => [
            'component' => 'FieldRichText',
        ],
        'array' => [
            'component' => 'FieldArray',
        ],
        'variableText' => [
            'component' => 'FieldVariableText',
        ],
        'dynamic' => [
            'component' => 'FieldDynamic',
        ],
        'signature' => [
            'component' => 'FieldSignature',
        ],

        // Date and time fields
        'date' => [
            'component' => 'FieldDate',
        ],
        'datetime' => [
            'component' => 'FieldDateTime',
        ],
        'time' => [
            'component' => 'FieldTime',
        ],

        // Boolean fields
        'checkbox' => [
            'component' => 'FieldCheckbox',
        ],
        'toggle' => [
            'component' => 'FieldToggle',
        ],

        // Selection fields
        'select' => [
            'component' => 'FieldSelect',
        ],
        'lookup' => [
            'component' => 'FieldLookup',
        ],
        'radio' => [
            'component' => 'FieldRadio',
        ],
        'checkboxList' => [
            'component' => 'FieldCheckboxList',
        ],
        'status' => [
            'component' => 'FieldStatus',
        ],
        'keyvalue' => [
            'component' => 'FieldKeyValue',
        ],

        // File fields (max_size in bytes)
        'file' => [
            'component' => 'FieldFile',
            'max_size' => 10 * 1024 * 1024,
        ],
        'image' => [
            'component' => 'FieldImage',
            'max_size' => 5 * 1024 * 1024,
        ],
        'multi_image' => [
            'component' => 'FieldMultiImage',
            'max_size' => 5 * 1024 * 1024,
        ],

        // Aggregates
        'count' => [
            'component' => 'FieldCount',
        ],
        'exists' => [
            'component' => 'FieldExists',
        ],

        // Relationship fields
        'belongsTo' => [
            'component' => 'FieldBelongsTo',
        ],
        'hasOne' => [
            'component' => 'FieldHasOne',
        ],
        'hasOneThrough' => [
            'component' => 'FieldHasOneThrough',
        ],
        'hasMany' => [
            'component' => 'FieldHasMany',
        ],
        'hasManyThrough' => [
            'component' => 'FieldHasManyThrough',
        ],
        'belongsToMany' => [
            'component' => 'FieldBelongsToMany',
        ],
        'morphTo' => [
            'component' => 'FieldMorphTo',
        ],
        'morphOne' => [
            'component' => 'FieldMorphOne',
        ],
        'morphMany' => [
            'component' => 'FieldMorphMany',
        ],
        'morphToMany' => [
            'component' => 'FieldMorphToMany',
        ],
        'morphedByMany' => [
            'component' => 'FieldMorphedByMany',
        ],
    ],
    'api' => [
        'prefix' => 'nadota-api'
    ],
    'frontend' => [
        'prefix' => 'resources'
    ],

    // Action Events Tracking
    'action_events' => [
        'enabled' => env('NADOTA_TRACK_ACTIONS', true),

        // System user ID for actions without authenticated user (registrations, jobs, artisan commands)
        // Set to null to allow null user_id, or set a specific user ID for system actions
        'system_user_id' => env('NADOTA_SYSTEM_USER_ID', null),

        // Fields to exclude from logging (sensitive data)
        'exclude_fields' => [
            'password',
            'remember_token',
            'api_token',
            'token',
            'secret',
            'api_key',
            'private_key',
        ],

        // Which payload columns to record; a disabled one is stored empty
        // (fields as [], original and changes as null)
        'track_fields' => true,
        'track_original' => true,
        'track_changes' => true,

        // Dispatch Laravel events (ActionLogged) for external listeners
        'dispatch_events' => env('NADOTA_DISPATCH_ACTION_EVENTS', true),

        // Queue configuration for async logging
        'queue' => env('NADOTA_ACTION_EVENTS_QUEUE', false),
        'queue_name' => env('NADOTA_ACTION_EVENTS_QUEUE_NAME', 'default'),
    ],

    // Export Configuration
    'export' => [
        // Enable/disable export globally
        'enabled' => env('NADOTA_EXPORT_ENABLED', true),

        // Available export formats
        'formats' => ['excel', 'csv'],

        // Default export format
        'default_format' => 'excel',

        // Records above which the frontend may warn that the export is large
        // (reported as `syncLimit` by /export/config; not enforced)
        'sync_limit' => env('NADOTA_EXPORT_SYNC_LIMIT', 1000),

        // Hard cap: an export with more records answers 422 (null = no cap).
        // XLSX files are built in memory, so a cap protects the worker on large tables.
        'max_rows' => env('NADOTA_EXPORT_MAX_ROWS'),

        // Records loaded per query while streaming the export
        'chunk_size' => env('NADOTA_EXPORT_CHUNK_SIZE', 500),
    ],

    /*
    |--------------------------------------------------------------------------
    | MCP read tools (SchoolAid\Nadota\Mcp, requires laravel/mcp)
    |--------------------------------------------------------------------------
    | list-admin-resources, describe-admin-resource, query-admin-resource and
    | get-admin-record. Everything fails closed: a resource outside `resources`
    | does not exist for the tools, and a field outside an entry's `fields`
    | never leaves them. See docs/guides/mcp.md.
    |
    | - resources: key => ['fields' => [...], 'money' => [...], 'search' => bool,
    |   'hints' => [...]]. Empty: nothing is exposed.
    | - rules: ExposureRule classes the app adds after RequiresExplicitPolicy.
    | - forbidden_attributes: attribute names added to the built-in list of
    |   secrets that never leave the tools (password, api_key, …).
    | - default_currency: ISO code for 'default' money sources.
    | - descriptions: tool name => description, to replace a tool's text.
    | - translation_prefixes: groups tried before the bare key when a title or
    |   label is a translation key the frontend resolves (e.g. ['global.']).
    */
    'mcp' => [
        'resources' => [],
        'rules' => [],
        'forbidden_attributes' => [],
        'default_currency' => null,
        'descriptions' => [],
        'translation_prefixes' => [],
    ],
];