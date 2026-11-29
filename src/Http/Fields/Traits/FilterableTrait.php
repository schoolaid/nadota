<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use SchoolAid\Nadota\Http\Fields\Enums\FieldType;
use SchoolAid\Nadota\Http\Filters\BooleanFilter;
use SchoolAid\Nadota\Http\Filters\DateFilter;
use SchoolAid\Nadota\Http\Filters\DefaultFilter;
use SchoolAid\Nadota\Http\Filters\DynamicSelectFilter;
use SchoolAid\Nadota\Http\Filters\MorphToFilter;
use SchoolAid\Nadota\Http\Filters\NumberFilter;
use SchoolAid\Nadota\Http\Filters\RangeFilter;
use SchoolAid\Nadota\Http\Filters\RelationFilter;
use SchoolAid\Nadota\Http\Filters\SelectFilter;

trait FilterableTrait
{
    protected bool $filterable = false;
    protected string $filterableType = 'text';
    protected bool $filterAsRange = false;

    /**
     * Tipos de fields que son relaciones que usan whereHas para filtrar
     */
    protected array $whereHasRelationTypes = [
        FieldType::HAS_MANY->value,
        FieldType::HAS_ONE->value,
        FieldType::BELONGS_TO_MANY->value,
        FieldType::MORPH_MANY->value,
        FieldType::MORPH_ONE->value,
    ];

    public function filterable(): static
    {
        $this->filterable = true;
        $this->filterableType = $this->fieldData->type;
        return $this;
    }

    public function filterableRange(): static
    {
        $this->filterable = true;
        $this->filterAsRange = true;
        return $this;
    }

    public function isFilterable(): bool
    {
        return $this->filterable;
    }

    public function isFilterableRange(): bool
    {
        return $this->filterAsRange;
    }

    /**
     * Get the filter keys for this field: the request keys of the filter it generates
     * (['value' => key] or ['from' => …, 'to' => …]). A MorphTo, which generates a type filter
     * and an entity filter, returns ['type' => …, 'value' => …]. A field that is not
     * filterable returns the keys derived from its attribute.
     */
    public function getFilterKeys(): array
    {
        $filters = $this->filterable ? array_values($this->filters()) : [];

        if (count($filters) === 1) {
            return $filters[0]->getFilterKeys();
        }

        if (count($filters) === 2 && $this->fieldData->type === FieldType::MORPH_TO->value) {
            return [
                'type' => $filters[0]->getFilterKeys()['value'] ?? $filters[0]->key(),
                'value' => $filters[1]->getFilterKeys()['value'] ?? $filters[1]->key(),
            ];
        }

        $attribute = $this->fieldData->attribute;

        if ($this->filterAsRange) {
            return [
                'from' => "{$attribute}_from",
                'to' => "{$attribute}_to",
            ];
        }

        return [
            'value' => $attribute,
        ];
    }

    public function filters(): array
    {
        $filters = [];

        if (!$this->filterable) {
            return $filters;
        }

        // Relaciones que usan whereHas
        if (in_array($this->fieldData->type, $this->whereHasRelationTypes)) {
            return $this->createWhereHasFilter();
        }

        // MorphTo genera múltiples filtros
        if ($this->fieldData->type === FieldType::MORPH_TO->value) {
            return $this->createMorphToFilters();
        }

        $filter = $this->createFilterForFieldType();

        if ($filter) {
            $filters[] = $filter;
        }

        return $filters;
    }

    /**
     * Crea el filtro apropiado según el tipo de field
     */
    protected function createFilterForFieldType(): ?\SchoolAid\Nadota\Http\Filters\Filter
    {
        $type = $this->fieldData->type;
        $label = $this->fieldData->label;
        $attribute = $this->fieldData->attribute;

        // Si se especificó explícitamente como range
        if ($this->filterAsRange) {
            return $this->createRangeFilter($type, $label, $attribute);
        }

        // Mapeo de tipos de fields a filtros
        return match ($type) {
            // Relaciones belongsTo - DynamicSelectFilter
            FieldType::BELONGS_TO->value => $this->createDynamicSelectFilter($label, $attribute, $type),

            // Campos de texto - DefaultFilter
            FieldType::TEXT->value,
            FieldType::TEXTAREA->value,
            FieldType::EMAIL->value,
            FieldType::URL->value,
            FieldType::PASSWORD->value => new DefaultFilter($label, $attribute, $type),

            // Campos numéricos - NumberFilter (por defecto exacto, puede ser range)
            FieldType::NUMBER->value,
            FieldType::CURRENCY->value => new NumberFilter($label, $attribute, $type, null, null, false),

            // Campos de fecha/hora - DateFilter (por defecto single, puede ser range).
            // A TIME DateFilter compares times (whereTime), see DateFilter.
            FieldType::DATE->value,
            FieldType::DATETIME->value,
            FieldType::TIME->value => new DateFilter($label, $attribute, $type, null, null, false),

            // Campos booleanos - BooleanFilter
            FieldType::BOOLEAN->value,
            FieldType::CHECKBOX->value => $this->createBooleanFilter($label, $attribute, $type),

            // Campos de selección - SelectFilter (a CHECKBOX_LIST one matches inside the JSON array)
            FieldType::SELECT->value,
            FieldType::RADIO->value,
            FieldType::STATUS->value,
            FieldType::CHECKBOX_LIST->value => $this->createSelectFilter($label, $attribute, $type),

            // Campos que no deberían ser filtrables por defecto
            FieldType::HIDDEN->value,
            FieldType::FILE->value,
            FieldType::IMAGE->value,
            FieldType::JSON->value,
            FieldType::CODE->value,
            FieldType::CUSTOM_COMPONENT->value,
            FieldType::KEY_VALUE->value,
            FieldType::ARRAY->value,
            FieldType::HTML->value => null,

            // Por defecto, usar DefaultFilter
            default => new DefaultFilter($label, $attribute, $type),
        };
    }

    /**
     * Crea un filtro de rango según el tipo
     */
    protected function createRangeFilter(string $type, string $name, string $attribute): ?\SchoolAid\Nadota\Http\Filters\Filter
    {
        return match ($type) {
            FieldType::NUMBER->value,
            FieldType::CURRENCY->value => new NumberFilter($name, $attribute, $type, null, null, true),
            FieldType::DATE->value,
            FieldType::DATETIME->value,
            FieldType::TIME->value => new DateFilter($name, $attribute, $type, null, null, true),
            default => new RangeFilter($name, $attribute, $type),
        };
    }

    /**
     * Crea un BooleanFilter, intentando obtener los valores true/false del field si están disponibles
     */
    protected function createBooleanFilter(string $name, string $attribute, string $type): BooleanFilter
    {
        $filter = new BooleanFilter($name, $attribute, $type);

        // Intentar obtener los valores true/false del field usando reflexión
        try {
            $reflection = new \ReflectionClass($this);
            
            if ($reflection->hasProperty('trueValue')) {
                $property = $reflection->getProperty('trueValue');
                $property->setAccessible(true);
                $trueValue = $property->getValue($this);
                if ($trueValue !== null) {
                    $filter->trueValue($trueValue);
                }
            }
            
            if ($reflection->hasProperty('falseValue')) {
                $property = $reflection->getProperty('falseValue');
                $property->setAccessible(true);
                $falseValue = $property->getValue($this);
                if ($falseValue !== null) {
                    $filter->falseValue($falseValue);
                }
            }
        } catch (\ReflectionException $e) {
            // Si falla la reflexión, usar valores por defecto
        }

        return $filter;
    }

    /**
     * Crea un SelectFilter, intentando obtener las opciones del field si están disponibles
     */
    protected function createSelectFilter(string $name, string $attribute, string $type): SelectFilter
    {
        $filter = new SelectFilter($name, $attribute, $type);

        if ($type === FieldType::CHECKBOX_LIST->value) {
            $filter->matchJsonArray();
        }

        // Primero intentar usar el método getOptions() del field, luego formatOptions()
        // (Radio, CheckboxList): both return the [{value, label}] list.
        $options = $this->getOptions();

        if (empty($options) && method_exists($this, 'formatOptions')) {
            $options = $this->formatOptions();
        }

        // Si no hay opciones, intentar obtenerlas de la propiedad usando reflexión.
        // A raw field map is [value => label]; SelectFilter::options() reads a map as
        // [label => value], so it is handed over as a {value, label} list.
        if (empty($options)) {
            try {
                $reflection = new \ReflectionClass($this);
                
                if ($reflection->hasProperty('options')) {
                    $property = $reflection->getProperty('options');
                    $property->setAccessible(true);
                    $options = $property->getValue($this);
                }
            } catch (\ReflectionException $e) {
                // Si falla la reflexión, continuar sin opciones
            }

            if (is_array($options)) {
                $options = collect($options)
                    ->map(fn ($label, $value) => is_array($label) ? $label : ['value' => $value, 'label' => $label])
                    ->values()
                    ->all();
            }
        }

        if (!empty($options)) {
            $filter->options($options);
        }

        return $filter;
    }

    /**
     * Crea un DynamicSelectFilter para relaciones belongsTo, obteniendo información de la relación del field
     */
    protected function createDynamicSelectFilter(string $name, string $attribute, string $type): DynamicSelectFilter
    {
        // Para BelongsTo, necesitamos resolver la FK real del modelo
        // porque el atributo puede no coincidir con la FK real
        // Ejemplo: BelongsTo::make('Family', 'family') puede usar 'user_id' como FK, no 'family_id'
        $filterAttribute = $attribute;

        // Intentar resolver la FK real si este es un BelongsTo
        if (method_exists($this, 'resolveForeignKeyFromModel')) {
            try {
                // Necesitamos obtener el modelo del recurso padre
                // Usamos el key del field como fallback para el filter attribute
                $filterAttribute = $this->key();
            } catch (\Throwable $e) {
                // Usar attribute original
            }
        }

        $filter = new DynamicSelectFilter($name, $filterAttribute, $type);

        // Intentar obtener información de la relación usando reflexión
        try {
            $reflection = new \ReflectionClass($this);

            // Obtener el nombre de la relación para whereHas
            if ($reflection->hasProperty('relation')) {
                $property = $reflection->getProperty('relation');
                $property->setAccessible(true);
                $relation = $property->getValue($this);
                if ($relation) {
                    $filter->relation($relation);
                }
            }

            // Obtener el atributo de display para labelField
            if (method_exists($this, 'getAttributeForDisplay')) {
                $displayAttribute = $this->getAttributeForDisplay();
                if ($displayAttribute) {
                    $filter->labelField($displayAttribute);
                }
            }

            // Nota: NO establecemos resourceKey aquí.
            // El endpoint se construirá dinámicamente usando request->getResource()
            // que obtiene el recurso ACTUAL (ej: student), no el relacionado (ej: family).
            // La ruta correcta es: /nadota-api/{currentResource}/resource/field/{fieldKey}/options
        } catch (\ReflectionException $e) {
            // Si falla la reflexión, continuar con valores por defecto
        }

        // Habilitar búsqueda por defecto para belongsTo
        $filter->searchable(true);

        return $filter;
    }

    /**
     * Crea un filtro para relaciones que usan whereHas (HasMany, BelongsToMany, HasOne, MorphMany, MorphOne)
     */
    protected function createWhereHasFilter(): array
    {
        $type = $this->fieldData->type;
        $label = $this->fieldData->label;
        $key = $this->key();

        // Obtener el nombre de la relación
        $relation = null;
        if (method_exists($this, 'getRelation')) {
            $relation = $this->getRelation();
        }

        if (!$relation) {
            return [];
        }

        // MorphOne has no field key: key its filter by the relation, like the others.
        if ($key === '') {
            $key = $relation;
        }

        // Mapear tipo de field a tipo de relación
        $relationType = match ($type) {
            FieldType::HAS_MANY->value => 'hasMany',
            FieldType::HAS_ONE->value => 'hasOne',
            FieldType::BELONGS_TO_MANY->value => 'belongsToMany',
            FieldType::MORPH_MANY->value => 'morphMany',
            FieldType::MORPH_ONE->value => 'morphOne',
            default => 'hasMany',
        };

        // Determinar si es múltiple (HasMany, BelongsToMany, MorphMany)
        $isMultiple = in_array($type, [
            FieldType::HAS_MANY->value,
            FieldType::BELONGS_TO_MANY->value,
            FieldType::MORPH_MANY->value,
        ]);

        $filter = new RelationFilter($label, $key, $type);
        $filter->relation($relation)
            ->relationType($relationType)
            ->searchable(true)
            ->multiple($isMultiple);

        // Obtener atributo de display si está disponible
        if (method_exists($this, 'getAttributeForDisplay')) {
            $displayAttribute = $this->getAttributeForDisplay();
            if ($displayAttribute) {
                $filter->labelField($displayAttribute);
            }
        }

        // Configurar el resource relacionado si está disponible
        if (method_exists($this, 'getResource') && $this->getResource()) {
            $filter->relatedResource($this->getResource());
        }

        return [$filter];
    }

    /**
     * Crea los filtros para relaciones MorphTo (tipo + entidad)
     */
    protected function createMorphToFilters(): array
    {
        try {
            $reflection = new \ReflectionClass($this);
            
            // Obtener información de morph
            $morphTypeAttribute = null;
            $morphIdAttribute = $this->fieldData->attribute;
            $morphTypes = [];

            // Obtener morphTypeAttribute
            if ($reflection->hasProperty('morphTypeAttribute')) {
                $property = $reflection->getProperty('morphTypeAttribute');
                $property->setAccessible(true);
                $morphTypeAttribute = $property->getValue($this);
            }

            // Obtener morphTypes
            if ($reflection->hasProperty('morphModels')) {
                $property = $reflection->getProperty('morphModels');
                $property->setAccessible(true);
                $morphModels = $property->getValue($this);
                
                // Obtener morphResources para labels
                $morphResources = [];
                if ($reflection->hasProperty('morphResources')) {
                    $property = $reflection->getProperty('morphResources');
                    $property->setAccessible(true);
                    $morphResources = $property->getValue($this);
                }

                // Formatear morphTypes
                foreach ($morphModels as $alias => $modelClass) {
                    $label = null;
                    if (isset($morphResources[$alias])) {
                        $resourceClass = $morphResources[$alias];
                        if (method_exists($resourceClass, 'label')) {
                            $label = $resourceClass::label();
                        }
                    }
                    
                    if (!$label) {
                        $label = ucfirst(str_replace(['_', '-'], ' ', $alias));
                    }

                    $morphTypes[$alias] = [
                        'model' => $modelClass,
                        'label' => $label,
                        'resource' => $morphResources[$alias] ?? null,
                    ];
                }
            }

            if (!$morphTypeAttribute || empty($morphTypes)) {
                return [];
            }

            // Crear MorphToFilter y generar los dos filtros
            $morphFilter = new MorphToFilter(
                $this->fieldData->label,
                $morphTypeAttribute,
                $morphIdAttribute,
                $morphTypes
            );

            return $morphFilter->generateFilters();

        } catch (\ReflectionException $e) {
            // Si falla la reflexión, no generar filtros
            return [];
        }
    }
}
