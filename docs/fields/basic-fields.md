# Basic Fields

Reference for every non-relation, general-purpose field. All of these extend `SchoolAid\Nadota\Http\Fields\Field` and inherit the shared chainable API documented in [README.md](README.md#shared-field-api). This page only documents each field's own configuration methods and behavior.

For relations see [relation-fields.md](relation-fields.md); for the special fields see [dynamic-fields.md](dynamic-fields.md), [custom-fields.md](custom-fields.md), [signature.md](signature.md), and [exists.md](exists.md).

---

## Input

`SchoolAid\Nadota\Http\Fields\Input` — the plain text field (`type: text`). It adds nothing on top of the base `Field`; use it whenever you want a simple text input.

```php
Input::make('Name', 'name')->sortable()->searchable()->required();
```

---

## Email

`Email` — extends `Input`'s behavior and automatically appends the `email` validation rule (`type: email`).

```php
Email::make('Email', 'email')->required();
```

---

## URL

`URL` — automatically appends the `url` validation rule (`type: url`).

```php
URL::make('Website', 'website')->nullable();
```

---

## Password

`Password` (`type: password`, implements `FillableFieldInterface`). It is form-only (`onlyOnForms()`), required on creation and nullable on update by default, hashes the value on save, and never returns the stored value from `resolve()`. An empty submitted value leaves the password unchanged.

| Method | Description |
| ------ | ----------- |
| `confirmable(bool $confirmable = true)` | Adds the `confirmed` validation rule. |
| `minLength(int $length)` | Adds a `min:N` rule. |
| `showStrengthIndicator(bool $show = true)` | Frontend strength meter hint. |
| `hashUsing(callable $callback)` | Custom hasher; receives the raw string and returns the hash. Defaults to `Hash::make`. |

```php
Password::make('Password', 'password')
    ->minLength(8)
    ->confirmable()
    ->showStrengthIndicator();
```

---

## Textarea

`Textarea` (`type: textarea`).

| Method | Description |
| ------ | ----------- |
| `rows(int $rows)` | Number of visible text rows. |
| `cols(int $cols)` | Number of visible columns. |

```php
Textarea::make('Notes', 'notes')->rows(6);
```

---

## RichText

`RichText` (`type: richText`) — WYSIWYG HTML editor. Sanitization is enabled by default and runs on the server too (see [Html](#html)).

| Method | Description |
| ------ | ----------- |
| `sanitize(bool $sanitize = true)` | Toggle HTML sanitization. |
| `withoutSanitization()` | Disable sanitization (use with caution). |
| `allowedTags(array $tags)` | Whitelist of HTML tags; others are unwrapped (text kept). |
| `toolbar(array $toolbar)` | Toolbar configuration (format depends on the frontend editor). |
| `editorPlaceholder(string $placeholder)` | Placeholder text for the editor. |

```php
RichText::make('Body', 'body')
    ->allowedTags(['p', 'strong', 'em', 'a'])
    ->editorPlaceholder('Write something...');
```

---

## VariableText

`VariableText` (`type: variableText`) — templated text containing variables such as `$name` or `{{ name }}`. Required variables that are missing from the submitted text fail validation (a variable ends where its name does when there is no suffix: `$name_full` is not `$name`); a value that is not text fails too.

| Method | Description |
| ------ | ----------- |
| `requiredVariables(array $variables)` | Variables that must appear in the text. |
| `optionalVariables(array $variables)` | Variables that may appear. |
| `variable(string $name, array $config)` | Configure one variable: keys `label`, `description`, `type`, `default`, `required`. |
| `variables(array $variables)` | Configure multiple variables at once (`name => config`). |
| `variableLabels(array $labels)` | Set labels per variable. |
| `variableDescriptions(array $descriptions)` | Set descriptions per variable. |
| `variableTypes(array $types)` | Set type hints per variable (`text`, `date`, `number`, …). |
| `variableDefaults(array $defaults)` | Set default values per variable. |
| `variablePrefix(string $prefix)` | Variable prefix (default `$`). |
| `variableSuffix(string $suffix)` | Variable suffix (default empty). |
| `mustacheStyle()` | Use `{{ ... }}` delimiters. |
| `colonStyle()` | Use `:variable` delimiters. |
| `rows(int $rows)` | Textarea rows. |
| `maxLength(int $maxLength)` | Maximum text length (frontend and `max:` rule). |

```php
VariableText::make('Template', 'template')
    ->mustacheStyle()
    ->variable('name', ['label' => 'Student name', 'required' => true])
    ->variable('date', ['type' => 'date']);
```

---

## Number

`Number` (`type: number`). Appends the `numeric` rule, plus `min:`/`max:` rules when configured.

| Method | Description |
| ------ | ----------- |
| `min(float $min)` | Minimum value. |
| `max(float $max)` | Maximum value. |
| `step(float $step)` | Increment step. |

```php
Number::make('Quantity', 'quantity')->min(1)->max(100)->step(1);
```

---

## Currency

`Currency` (`type: currency`). Appends the `numeric` rule, plus `min:`/`max:` when set. On export the value is formatted with the symbol.

| Method | Description |
| ------ | ----------- |
| `symbol(string $symbol)` | Currency symbol (default `$`). |
| `prefix()` | Place the symbol before the amount (default). |
| `suffix()` | Place the symbol after the amount. |
| `decimals(int $decimals)` | Decimal places (default `2`). |
| `thousandsSeparator(string $separator)` | Default `,`. |
| `decimalSeparator(string $separator)` | Default `.`. |
| `min(float $min)` / `max(float $max)` | Value bounds. |

```php
Currency::make('Price', 'price')->symbol('€')->suffix()->decimals(2);
```

---

## Percentage

`Percentage` (`type: percentage`, component `FieldPercentage`, configurable at `nadota.fields.percentage.component`). A number read and written as a percentage: the column stores the percentage itself (`12.5` for 12.5 %, 0–100 by default), not a fraction; nothing is multiplied or divided between what is stored and what is shown.

- Rules: `numeric`, plus `min:`/`max:` when they are not `null`, and `nullable` unless the field is required (so the field can be cleared). Out of range answers a standard 422.
- `value` is a number: a decimal column read as a string (`"12.50"`) is sent as `12.5`.
- Store/update accept a number or a numeric string (`12.5`, `"12.5"`) and store the number; `null` and `""` store `null`.
- Export: `number_format($value, $decimals, '.', ',') . '%'` (`"12.50%"`); `null` stays empty.
- `filterable()` gives an exact `NumberFilter`, `filterableRange()` a range one; `sortable()` sorts by the column.

| Method | Description |
| ------ | ----------- |
| `min(int\|float\|null $min)` | Lowest value (default `0`); `null` removes the bound. |
| `max(int\|float\|null $max)` | Highest value (default `100`); `null` removes the bound. |
| `step(int\|float $step)` | Step of the form input (default `0.01`). |
| `decimals(int $decimals)` | Decimals shown and exported (default `2`). |

`props`: `{ min, max, step, decimals }` (defaults `{ "min": 0, "max": 100, "step": 0.01, "decimals": 2 }`).

```php
Percentage::make('Descuento', 'discount_percent')->required()->sortable()->filterableRange();

// A growth rate that can go beyond 100 % or below 0
Percentage::make('Growth', 'growth_rate')->min(null)->max(null)->decimals(1);
```

---

## Count

`Count` (`type: number`, component `FieldCount`). Read-only, computed display of a relation count. Constructed as `Count::make(string $name, string $relation)`; the attribute is derived as `{relation}_count` (snake_case). Shown on index/detail, hidden from forms; loaded via `withCount()`.

| Method | Description |
| ------ | ----------- |
| `constraint(\Closure $callback)` | Constrain the count query. |
| `getCountRelation()` | The relation being counted. |
| `requiresWithCount()` | Whether the query needs `withCount`. |

```php
Count::make('Posts', 'posts')
    ->constraint(fn ($query) => $query->where('published', true));
```

---

## Date

`Date` (`type: date`). Display format defaults to `Y-m-d`; empty submissions are stored as `null`. The submitted value is validated with `date` (plus `nullable` unless required), and `min()`/`max()` add `after_or_equal:`/`before_or_equal:`. A declared `date_format:` rule replaces `date` and the limits.

| Method | Description |
| ------ | ----------- |
| `format(string $format)` | Display format. |
| `min(\DateTimeInterface $date)` | Earliest date (frontend and `after_or_equal` rule). |
| `max(\DateTimeInterface $date)` | Latest date (frontend and `before_or_equal` rule). |

```php
Date::make('Birthday', 'birthday')->format('d/m/Y');
```

---

## DateTime

`DateTime` (`type: datetime`). Display format defaults to `Y-m-d H:i:s`. Values are parsed (using the display format first, then ISO 8601) and re-formatted to the store format on save. Validation: a value in the display format is turned into the store format first, then checked with `date` (plus `nullable` unless required) and the `min()`/`max()` limits (`after_or_equal:`/`before_or_equal:`, in the store format). A declared `date_format:` rule replaces `date` and the limits.

| Method | Description |
| ------ | ----------- |
| `format(string $format)` | Display format. |
| `storeFormat(string $format)` | Format used when persisting (defaults to the display/mode format). |
| `dateOnly()` | Date-only mode (`Y-m-d`). |
| `timeOnly()` | Time-only mode (`H:i:s`). |
| `min(\DateTimeInterface $date)` / `max(\DateTimeInterface $date)` | Bounds. |

```php
DateTime::make('Published at', 'published_at')
    ->format('d/m/Y H:i')
    ->storeFormat('Y-m-d H:i:s');
```

---

## Time

`Time` (`type: time`). Display format defaults to `H:i:s`; `DateTimeInterface` values are formatted on resolve. The submitted value (`8:00`, `08:00`, `08:00:00`, or a value in the display format such as `8:05 PM`) is turned into `H:i:s` and validated with `date_format:H:i:s`; `min()`/`max()` add `after_or_equal:`/`before_or_equal:`.

| Method | Description |
| ------ | ----------- |
| `format(string $format)` | Display format (also accepted as input). |
| `min(string $time)` / `max(string $time)` | Time bounds (frontend and validation). |
| `step(int $seconds)` | Step interval in seconds (default `60`). |
| `minuteStep()` | 60-second step. |
| `quarterHourStep()` | 900-second step. |
| `halfHourStep()` | 1800-second step. |
| `hourStep()` | 3600-second step. |

```php
Time::make('Start', 'start_time')->quarterHourStep();
```

---

## Checkbox

`Checkbox` (`type: checkbox`). A single boolean checkbox. `resolve()` returns `true`/`false`; on save the value is converted back to the configured true/false values.

| Method | Description |
| ------ | ----------- |
| `trueValue(mixed $value)` | Value stored when checked (default `1`). |
| `falseValue(mixed $value)` | Value stored when unchecked (default `0`). |

```php
Checkbox::make('Active', 'is_active')->trueValue('yes')->falseValue('no');
```

---

## Toggle

`Toggle` (`type: boolean`, component `FieldToggle`). A `Checkbox` drawn as a switch: resolves to `true`/`false`, and on save converts what the form sends (`true`, `"false"`, `"0"`, `"on"`…) to the configured true/false values.

| Method | Description |
| ------ | ----------- |
| `trueLabel(string $label)` | Label for the on state (default none: the frontend shows its own). |
| `falseLabel(string $label)` | Label for the off state (default none). |
| `trueValue(mixed $value)` | Stored on value (default `1`). |
| `falseValue(mixed $value)` | Stored off value (default `0`). |

```php
Toggle::make('Notifications', 'notify')->trueLabel('Enabled')->falseLabel('Disabled');
```

---

## Radio

`Radio` (`type: radio`).

| Method | Description |
| ------ | ----------- |
| `options(array $options)` | Associative `value => label` array. The value must be one of them (see [Option validation](#option-validation)). |
| `inline(bool $inline = true)` | Lay options out inline. |

```php
Radio::make('Plan', 'plan')->options(['free' => 'Free', 'pro' => 'Pro'])->inline();
```

---

## Select

`Select` (`type: select`, component `FieldSelect`). Single or multiple selection. Accepts associative `value => label` arrays or pre-formatted option arrays. `BackedEnum` values are unwrapped on resolve. On export the value is converted to its label.

| Method | Description |
| ------ | ----------- |
| `options(array $options)` | The option list. |
| `multiple(bool $multiple = true)` | Allow multiple selection, stored as a list: an array for a column with an array/json cast, JSON text otherwise (decoded on resolve). The multipart `'[]'` of an empty selection becomes `[]` (`null` when the field is `nullable()`). |
| `clearable(bool $clearable = true)` | Allow clearing the selection. |
| `placeholder(string $placeholder)` | Placeholder text. |
| `translateLabels(bool $translate = true)` | Frontend label translation (default `true`). |
| `withoutTranslation()` | Disable label translation. |
| `valueKey(string $key)` | Key in option arrays used as the value. |
| `labelKey(string $key)` | Key in option arrays used as the label. |
| `optionKeys(string $valueKey, string $labelKey)` | Set both keys at once. |
| `uuidValueFormat()` | Shorthand for `optionKeys('uuid', 'value')`. |
| `withLabel(bool $withLabel = true)` | Make `resolve()` return `{value, label}` objects. |
| `withoutOptionsValidation()` | Accept values outside `options()` (see below). |

### Option validation

`Select`, `Radio`, `CheckboxList` and `Status` validate the submitted value against their static options with an `in:` rule (sent to the frontend in `rules` as well), plus `nullable` unless the field is required. With `multiple()` (Select) and for `CheckboxList` the rule list also gets `array`, and every item is checked; the error is reported under the field key. No rule is added when the field has no options, when its options come from `optionsFromEndpoint()`, `cascadeFrom()` or `scopedBy()`, or after `withoutOptionsValidation()`.

```php
Select::make('Status', 'status')
    ->options(['draft' => 'Draft', 'published' => 'Published'])
    ->clearable()
    ->withLabel();
```

---

## CheckboxList

`CheckboxList` (`type: checkbox_list`, component `FieldCheckboxList`). Multi-select list of checkboxes; resolves to an array. Stored as a JSON string unless the model casts the attribute to `array`/`json`/`object`/`collection`.

| Method | Description |
| ------ | ----------- |
| `options(array $options)` | Associative `value => label` or pre-formatted options. Checked values must be among them (see [Option validation](#option-validation)). |
| `min(int $min)` | Minimum selections (adds `array` + `min:` rules). |
| `max(int $max)` | Maximum selections (adds `array` + `max:` rules). |
| `limit(int $max)` | Alias of `max()`. |
| `inline(bool $inline = true)` | Inline layout. |

```php
CheckboxList::make('Tags', 'tags')
    ->options(['php' => 'PHP', 'js' => 'JavaScript'])
    ->min(1)->max(3);
```

---

## Status

`Status` (`type: status`, component `FieldStatus`). A select-style field that maps stored values to colored status badges. `map()` keys are strings or ints (use `Enum::CASE->value`, PHP arrays cannot hold enum keys); `addStatus()` also takes a `BackedEnum` case. The submitted value must be one of the statuses (see [Option validation](#option-validation)). By default `resolve()` returns the raw scalar value (safe for form pre-population); on export it returns the label.

| Method | Description |
| ------ | ----------- |
| `map(array $statuses)` | Status map. Values may be a label string or `['label' => ..., 'color' => ..., 'icon' => ...]`. |
| `addStatus(string\|int\|BackedEnum $value, string $label, string $color = 'gray', ?string $icon = null)` | Add a single entry. |
| `clearable(bool $clearable = true)` | Allow clearing. |
| `placeholder(string $placeholder)` | Placeholder text. |
| `translateLabels(bool $translate = true)` / `withoutTranslation()` | Frontend label translation. |
| `withStatus(bool $withStatus = true)` | Make `resolve()` return the full `{value, label, color}` object. |

```php
Status::make('State', 'state')->map([
    'paid'    => ['label' => 'Paid',    'color' => 'green'],
    'pending' => ['label' => 'Pending', 'color' => 'yellow'],
    'failed'  => ['label' => 'Failed',  'color' => 'red'],
])->withStatus();
```

---

## Color

`Color` (`type: color`). Color picker with no extra configuration methods.

```php
Color::make('Brand color', 'color');
```

---

## Code

`Code` (`type: code`, component `FieldCode`). Source-code editor; hidden from the index by default.

| Method | Description |
| ------ | ----------- |
| `language(string $language)` | Syntax language (default `javascript`). |
| `theme(string $theme)` | Editor theme (default `light`). |
| `showLineNumbers(bool $show = true)` | Toggle line numbers (default on). |
| `editable(bool $editable = true)` | Toggle editing (default on). |
| `syntaxHighlighting(bool $on = true)` | Toggle highlighting (default on). |
| `wordWrap(bool $on = true)` | Toggle word wrap (default off). |

Language shortcuts: `php()`, `javascript()`, `python()`, `html()`, `css()`, `sql()`, `json()`, `yaml()`, `xml()`, `markdown()`, `shell()`.

```php
Code::make('Snippet', 'snippet')->php()->wordWrap();
```

---

## Json

`Json` (`type: json`, component `FieldJson`). JSON editor; hidden from the index by default. `resolve()` decodes JSON strings to arrays.

On store/update the form sends the JSON as text. Before validation the field decodes it (`normalizeInput()`, called by the persist service), so the rules — and data-aware rules of other fields, e.g. one reading `settings.allow_http` — see the decoded value:

- empty text is `null` (so `required` still applies);
- text that is not JSON fails validation (`validation.json`) and nothing is written;
- the decoded value is stored once: as is when the model casts the attribute to `array`/`json`/`object`/`collection` (or their encrypted / `AsArrayObject` / `AsCollection` variants), otherwise as JSON text.

| Method | Description |
| ------ | ----------- |
| `prettyPrint(bool $pretty = true)` | Pretty-print (default on). |
| `editable(bool $editable = true)` | Toggle editing (default on). |
| `indentSize(int $size)` | Indentation width (default `2`). |
| `showLineNumbers(bool $show = true)` | Toggle line numbers (default off). |

```php
Json::make('Settings', 'settings')->indentSize(4);
```

---

## KeyValue

`KeyValue` (`type: keyValue`, component `FieldKeyValue`). Schema-driven key/value editor; hidden from the index by default. Readonly and hidden keys are preserved across saves; values are stored as an array (model cast) or JSON string.

| Method | Description |
| ------ | ----------- |
| `schema(array $schema)` | Per-key config. A value may be a label string or `['label', 'type', 'options', 'rules', 'default', 'readonly', 'hidden']`. |
| `allowNewKeys(bool $allow = true)` | Allow users to add new keys. |
| `keyLabels(array $labels)` / `keyLabel(string $key, string $label)` | Set labels. |
| `readonlyKeys(string\|array $keys)` | Mark keys read-only. |
| `hideKeys(string\|array $keys)` | Hide keys. |
| `keyRules(string $key, array\|string $rules)` | Per-key validation rules, enforced on the server as `{attribute}.{key}` (like schema `rules`; `nullable` is added unless the rules say `required`). A JSON object sent as text is decoded first. A key an `exclude_*` rule excludes is not saved: on an update it keeps its stored value, on a store it is left out; the other keys are saved. |
| `inputType(string $key, string $type, ?array $options = null)` | Per-key input type. |
| `group(string $groupName, array $keys)` | Group keys together. |
| `asTable(bool $asTable = true)` | Render as a table. |
| `useKeys()` | Show raw keys instead of labels. |
| `defaults(array $defaults)` | Default values for keys. |

```php
KeyValue::make('Metadata', 'meta')
    ->schema([
        'phone' => ['label' => 'Phone', 'type' => 'text'],
        'role'  => ['label' => 'Role', 'type' => 'select', 'options' => ['admin', 'user']],
    ])
    ->allowNewKeys();
```

---

## ArrayField

`ArrayField` (`type: array`, component `FieldArray`). A list of scalar values; hidden from the index by default. Resolves to a re-indexed array; `fill()` casts, de-duplicates, and removes empty values.

| Method | Description |
| ------ | ----------- |
| `valueType(string $type)` | `string`, `number`, `integer`, `boolean`, `email`, `url`. |
| `allowDuplicates(bool $allow = true)` / `unique()` | Toggle duplicates (`unique()` adds `distinct` to every item, `{attribute}.*`). |
| `min(int $min)` / `max(int $max)` / `length(int $length)` | Item-count bounds. |
| `reorderable(bool $reorderable = true)` | Allow reordering the items (default on). Sent as `props.reorderable` (and, for older frontends, `props.sortable`). |
| `sortable(bool $sortable = true)` | Make the index sortable by this column (default off). |
| `itemPlaceholder(string $placeholder)` | Placeholder for new items. |
| `defaultValues(array $values)` | Default array. |
| `itemRules(array\|string $rules)` | Validation rules for each item, enforced on the server as `{attribute}.*` (with the type rule of `valueType()`). If an `exclude_*` rule excludes any item, an update keeps the stored list as it is; a store saves the items left, re-indexed. |
| `options(array $options)` | Options for select-style items. |
| `displayAsChips(bool $on = true)` | Render as chips/tags. |
| `addButtonText(string $text)` | Add-button label. |

Type shortcuts: `strings()`, `numbers()`, `integers()`, `emails()`, `urls()`.

```php
ArrayField::make('Aliases', 'aliases')->strings()->unique()->max(5);
```

---

## Html

`Html` (`type: html`). Renders HTML for display. Sanitization is on by default and also runs on the server when the value is stored (before validation): elements that run code or plugins (`script`, `style`, `object`, `embed`, form controls, `svg`, `math`, ...) are removed with their content, `on*` handlers, `srcdoc` and unsafe `style` values are dropped, and URL attributes keep only `http(s)`, `mailto`, `tel`, relative URLs and, for `src`, `data:image/*`. Markup with nothing to remove is stored exactly as sent. This is a conservative filter, not a full HTML policy engine.

| Method | Description |
| ------ | ----------- |
| `sanitize(bool $sanitize = true)` | Toggle sanitization. |
| `withoutSanitization()` | Disable sanitization (use with caution). |
| `allowedTags(array $tags)` | Whitelist of HTML tags; others are unwrapped (text kept). |

```php
Html::make('Banner', 'banner_html')->allowedTags(['div', 'span', 'a']);
```

---

## Hidden

`Hidden` (`type: hidden`). A hidden input; constructor removes it from index and detail views (`hideFromIndex()->hideFromDetail()`).

```php
Hidden::make('Token', 'token')->default(fn () => Str::random(40));
```

---

## File

`File` (`type: file`, component `FieldFile`). Handles uploads, stores the path on the model, deletes the previous file on replace, and builds public/temporary/cached URLs on resolve. Default max size is 10 MB (configurable).

| Method | Description |
| ------ | ----------- |
| `accept(array $types)` | Accepted MIME types or extensions. |
| `maxSize(int $bytes)` / `maxSizeMB(int $megabytes)` | Size limit. |
| `disk(string $disk)` | Storage disk. |
| `path(string $path)` | Storage path (default `uploads`). |
| `visibility(string $visibility)` / `public()` / `private()` | File visibility. |
| `downloadable(bool $downloadable = true)` | Toggle download link (default on). |
| `downloadRoute(string $route)` | Named route for downloads. |
| `temporaryUrl(int $minutes = 30)` | Use temporary signed URLs. |
| `withSigning()` / `withoutSigning()` | Toggle URL signing (default signed). |
| `storedAsUrl(bool $stored = true)` | Store the disk URL instead of the path (a replaced or cleared file is deleted by the path behind that URL). |
| `cache(int $minutes = 30, ?string $prefix = null)` | Cache generated URLs. |
| `cachedTemporaryUrl(int $cacheMinutes = 30, int $urlMinutes = 30)` | Combine caching + temporary URLs. |
| `store(\Closure $callback)` | Custom store logic: `($request, $model, $attribute, $requestAttribute, $disk, $path)`. |
| `deleteUsing(\Closure $callback)` | Custom old-file delete: `($model, $disk, $oldPath)`. |
| `storeAs(\Closure $callback)` | Custom filename: `($request, $requestAttribute)`. |

```php
File::make('Document', 'document_path')
    ->disk('s3')->path('docs')->private()
    ->cachedTemporaryUrl();
```

**Validation.** The upload is validated on the server with `file`, `max:<KB>` from the size limit, and a type rule built from `accept()`:

- Extensions only (`['pdf', 'docx']`) become `mimes:pdf,docx`. Laravel checks the extension guessed from the file's contents, not the client's filename.
- If any entry is a MIME type (`'application/pdf'`, `'image/*'`), the whole list becomes a single `mimetypes:` rule, with extensions translated to their MIME types. Laravel would otherwise require a file to pass both `mimes` and `mimetypes`.
- With no `accept()`, any type is allowed. Always set `accept()` on fields stored on a public disk.

**When the disk does not store the file.** A disk whose config has no `'throw' => true` answers `false` instead of failing. `File`, `Image`, `MultiImage` and `Signature` (disk mode) look at that answer: the save stops with a `422` on the field (`nadota::files.not_stored`), is rolled back and is reported to the app's exception handler. The record and the file it had stay as they were, and what the same request had already stored is removed. A `store()` callback that returns `false` (what `$file->store()` answers) is a refusal too; `null` is still stored as it is. Files a callback wrote itself are not tracked, so a later failure leaves them on the disk. With `storeAs()` a name that is already taken is overwritten at once: a later failure does not bring the previous contents back (it does not delete the file either), so prefer names that do not repeat. The order of a replacement is: write the new file, check the answer, save the record, commit, delete the old file.

Unless the field is `required()`, the rules also get `nullable`. On edit, the form sends `null` for a file input the user left alone, and the stored file is kept. To require a file only when creating, use `creationRules(['required'])`. A plain `required()` also rejects edits that don't upload a new file.

---

## Image

`Image` (`type: image`, component `FieldImage`) — extends `File`. Defaults to accepting `jpg, jpeg, png, gif, webp`, a 5 MB max size, and adds image preview, thumbnails, and dimension data on resolve. All `File` methods apply.

To remove the stored file, submit the literal `clear` (`File::CLEAR_VALUE`) for the field: it sets the attribute to `null` and deletes the file once the save commits (through `deleteUsing()` when defined; a rolled-back save keeps it). The upload rules do not apply to that value (`File::normalizeInput()` notes it before validation). A required field ignores it and answers `422`. An empty value, a missing key or the resolved value sent back keep the file untouched, because that is what forms send when nothing was picked or a picked file was dropped. `Image` inherits this.

| Method | Description |
| ------ | ----------- |
| `maxImageDimensions(int $width, int $height)` | Max dimensions. |
| `maxImageWidth(int $width)` / `maxImageHeight(int $height)` | Single-axis max. |
| `imageWidth(int $width)` / `imageHeight(int $height)` | Aliases for the above. |
| `preview(bool $show = true)` | Toggle preview. |
| `thumbnails(array $sizes)` | Thumbnail size definitions. |
| `alt(string $alt)` | Alt text. |
| `rounded(bool $rounded = true)` | Rounded corners. |
| `squared(bool $square = true)` | 1:1 aspect ratio. |
| `circle()` | Rounded + squared. |
| `previewSize(string $size)` | Preview size (`small`, `medium`, `large`, or px). |
| `lazy(bool $lazy = true)` | Lazy-load (default on). |
| `placeholder(string $placeholder)` | Placeholder image URL/base64. |
| `disablePreviewOnIndex()` | No preview on index. |
| `acceptImages()` / `webSafe()` | Adjust accepted formats. |
| `convertTo(string $format)` | Convert uploads to a format. |
| `quality(int $quality)` | Compression quality (1–100). |

```php
Image::make('Avatar', 'avatar')
    ->disk('public')->path('avatars')
    ->circle()->previewSize('small');
```

On top of the `File` rules, uploads are validated with `image` and, when max dimensions are set, `dimensions:max_width=…,max_height=…`. The `image` rule is left out when `svg` is accepted, because Laravel's `image` rule rejects SVG.

---

## Section

`SchoolAid\Nadota\Http\Fields\Section` is not a `Field` — it is a layout container placed in the resource's `fields()` array to group fields. It uses the `Makeable` and `VisibilityTrait` traits. Loose (non-section) fields are grouped into a default section automatically.

Construct with `Section::make(string $title, array $fields = [])`.

| Method | Description |
| ------ | ----------- |
| `icon(string $icon)` | Section icon. |
| `description(string $description)` | Section description. |
| `collapsible(bool $collapsible = true)` | Allow collapse. |
| `collapsed(bool $collapsed = true)` | Start collapsed (implies collapsible). |

It also supports the visibility helpers (`hideFromCreation()`, `onlyOnDetail()`, etc.).

```php
Section::make('Profile', [
    Input::make('Name', 'name'),
    Email::make('Email', 'email'),
])->icon('user')->collapsible();
```
