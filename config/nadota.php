<?php

return [
    'path' => 'said',
    'namespace' => 'said',
    'key_resources_cache' => 'said_nadota_class_file_map',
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
    'fields' => [
        // Basic Input Fields
        'text' => [
            'type' => 'text',
            'component' => 'FieldText'
        ],
        'input' => [
            'type' => 'input',
            'component' => 'FieldText'
        ],
        'number' => [
            'type' => 'number',
            'component' => 'FieldNumber'
        ],
        'currency' => [
            'type' => 'currency',
            'component' => 'FieldCurrency'
        ],
        'email' => [
            'type' => 'email',
            'component' => 'FieldEmail'
        ],
        'url' => [
            'type' => 'url',
            'component' => 'FieldUrl'
        ],
        'password' => [
            'type' => 'password',
            'component' => 'FieldPassword'
        ],
        'textarea' => [
            'type' => 'textarea',
            'component' => 'FieldTextarea'
        ],
        'hidden' => [
            'type' => 'hidden',
            'component' => 'FieldHidden'
        ],
        
        // Date and Time Fields
        'datetime' => [
            'type' => 'datetime',
            'component' => 'FieldDateTime'
        ],
        
        // Boolean Fields
        'checkbox' => [
            'type' => 'checkbox',
            'component' => 'FieldCheckbox'
        ],
        'toggle' => [
            'type' => 'toggle',
            'component' => 'FieldToggle'
        ],
        
        // Selection Fields
        'select' => [
            'type' => 'select',
            'component' => 'FieldSelect'
        ],
        'lookup' => [
            'type' => 'lookup',
            'component' => 'FieldLookup'
        ],
        'radio' => [
            'type' => 'radio',
            'component' => 'FieldRadio'
        ],
        'checkboxList' => [
            'type' => 'checkboxList',
            'component' => 'FieldCheckboxList'
        ],
        'status' => [
            'type' => 'status',
            'component' => 'FieldStatus'
        ],
        'keyvalue' => [
            'type' => 'keyvalue',
            'component' => 'FieldKeyValue'
        ],
        // File Fields
        'file' => [
            'type' => 'file',
            'component' => 'FieldFile'
        ],
        'image' => [
            'type' => 'image',
            'component' => 'FieldImage'
        ],
        'multi_image' => [
            'type' => 'multiImage',
            'component' => 'FieldMultiImage',
            'max_size' => 5 * 1024 * 1024,
        ],

        // Relationship Fields
        'belongsTo' => [
            'type' => 'belongsTo',
            'component' => 'FieldBelongsTo'
        ],
        'hasOne' => [
            'type' => 'hasOne',
            'component' => 'FieldHasOne'
        ],
        'hasMany' => [
            'type' => 'hasMany',
            'component' => 'FieldHasMany'
        ],
        'belongsToMany' => [
            'type' => 'belongsToMany',
            'component' => 'FieldBelongsToMany'
        ],
        'hasManyThrough' => [
            'type' => 'hasManyThrough',
            'component' => 'FieldHasManyThrough'
        ],
        'morphTo' => [
            'type' => 'morphTo',
            'component' => 'FieldMorphTo'
        ],
        'morphMany' => [
            'type' => 'morphMany',
            'component' => 'FieldMorphMany'
        ],
        'morphOne' => [
            'type' => 'morphOne',
            'component' => 'FieldMorphOne'
        ],
        'morphToMany' => [
            'type' => 'morphToMany',
            'component' => 'FieldMorphToMany'
        ],
        'morphedByMany' => [
            'type' => 'morphedByMany',
            'component' => 'FieldMorphedByMany'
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