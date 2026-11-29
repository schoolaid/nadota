<?php

namespace SchoolAid\Nadota\Http\Fields\Traits;

use Illuminate\Support\Collection;
use SchoolAid\Nadota\Http\Fields\Section;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;

trait ManagesFieldVisibility
{
    /**
     * Get fields visible in the index /list view.
     * Note: Sections are not used in index, only flat fields.
     */
    public function fieldsForIndex(NadotaRequest $request): Collection
    {
        return $this->getFlatFieldsFilteredByVisibility($request, 'isShowOnIndex');
    }

    /**
     * Get fields visible in the show / detail view.
     * Returns flat collection of fields (without section structure).
     */
    public function fieldsForShow(NadotaRequest $request, string $action, mixed $resource = null): Collection
    {
        $method = $action === 'show' ? 'isShowOnDetail' : 'isShowOnUpdate';
        return $this->getFlatFieldsFilteredByVisibility($request, $method, $resource);
    }

    /**
     * Get fields and sections with structure for show / detail view.
     * Returns collection preserving section hierarchy.
     */
    public function sectionsForShow(NadotaRequest $request, string $action, mixed $resource = null): Collection
    {
        $method = $action === 'show' ? 'isShowOnDetail' : 'isShowOnUpdate';
        return $this->getStructuredFieldsFilteredByVisibility($request, $method, $resource);
    }

    /**
     * Get fields and sections with structure for forms.
     * Returns collection preserving section hierarchy.
     */
    public function sectionsForForm(NadotaRequest $request, $model = null): Collection
    {
        $method = $model ? 'isShowOnUpdate' : 'isShowOnCreation';
        return $this->getStructuredFieldsFilteredByVisibility($request, $method, $model);
    }

    /**
     * Get fields visible in create/edit forms.
     * Returns flat collection of fields (without section structure).
     */
    public function fieldsForForm(NadotaRequest $request, $model = null): Collection
    {
        $method = $model ? 'isShowOnUpdate' : 'isShowOnCreation';
        return $this->getFlatFieldsFilteredByVisibility($request, $method, $model);
    }

    /**
     * Extract all fields from fields array, flattening sections.
     */
    public function flattenFields(NadotaRequest $request): Collection
    {
        return collect($this->fields($request))
            ->flatMap(function ($item) {
                if ($item instanceof Section) {
                    return $item->getFields();
                }
                return [$item];
            })
            ->values();
    }

    /**
     * Flat fields visible for a visibility method (isShowOnCreation, isShowOnUpdate…).
     * The fields of a section the method hides are hidden too, like in the structured layout.
     * Used by the flat field lists and by store/update.
     */
    public function flattenFieldsVisibleFor(NadotaRequest $request, string $visibilityMethod, mixed $resource = null): Collection
    {
        return collect($this->fields($request))
            ->flatMap(function ($item) use ($request, $visibilityMethod, $resource) {
                if ($item instanceof Section) {
                    return $item->{$visibilityMethod}($request, $resource) ? $item->getFields() : [];
                }

                return [$item];
            })
            ->filter(fn($field) => $field->{$visibilityMethod}($request, $resource))
            ->values();
    }

    /**
     * Flat fields the request may see in at least one of the given views (isShowOnIndex,
     * isShowOnDetail…). A section counts when it is shown in one of them or, for $passesConditions
     * lists, when only its view flags hide it and its showWhen/hideWhen conditions pass.
     *
     * @param array<int, string> $visibilityMethods
     * @param (callable(mixed): bool)|null $fieldPasses replaces the per-field check when given
     */
    public function flattenFieldsVisibleForAny(NadotaRequest $request, array $visibilityMethods, ?callable $fieldPasses = null, bool $sectionByConditions = false): Collection
    {
        $visible = function ($item) use ($request, $visibilityMethods): bool {
            foreach ($visibilityMethods as $method) {
                if ($item->{$method}($request)) {
                    return true;
                }
            }

            return false;
        };

        return collect($this->fields($request))
            ->flatMap(function ($item) use ($request, $visible, $sectionByConditions) {
                if ($item instanceof Section) {
                    $shown = $visible($item) || ($sectionByConditions && $item->passesVisibilityConditions($request));

                    return $shown ? $item->getFields() : [];
                }

                return [$item];
            })
            ->filter(fn ($field) => $fieldPasses ? $fieldPasses($field) : $visible($field))
            ->values();
    }

    /**
     * Filter flat fields by visibility method.
     * Sections are flattened - their fields are extracted.
     */
    protected function getFlatFieldsFilteredByVisibility(NadotaRequest $request, string $visibilityMethod, mixed $resource = null): Collection
    {
        return $this->flattenFieldsVisibleFor($request, $visibilityMethod, $resource);
    }

    /**
     * Filter fields/sections by visibility, preserving structure.
     * Sections with no visible fields are excluded.
     * Loose fields are grouped into a default section.
     */
    protected function getStructuredFieldsFilteredByVisibility(NadotaRequest $request, string $visibilityMethod, mixed $resource = null): Collection
    {
        $items = collect($this->fields($request));
        $result = collect();
        $looseFields = collect();

        foreach ($items as $item) {
            if ($item instanceof Section) {
                // Check if section itself is visible
                if (!$item->{$visibilityMethod}($request, $resource)) {
                    continue;
                }

                // Filter visible fields within section
                $visibleFields = collect($item->getFields())
                    ->filter(fn($field) => $field->{$visibilityMethod}($request, $resource))
                    ->values();

                // Only include section if it has visible fields
                if ($visibleFields->isNotEmpty()) {
                    // Flush loose fields before the section; a section that is not
                    // rendered does not split the loose fields around it
                    if ($looseFields->isNotEmpty()) {
                        $result->push([
                            'type' => 'default',
                            'fields' => $looseFields->values()->toArray(),
                        ]);
                        $looseFields = collect();
                    }

                    $result->push([
                        'type' => 'section',
                        'title' => $item->getTitle(),
                        'icon' => $item->getIcon(),
                        'description' => $item->getDescription(),
                        'collapsible' => $item->isCollapsible(),
                        'collapsed' => $item->isCollapsed(),
                        'fields' => $visibleFields->toArray(),
                    ]);
                }
            } else {
                // Regular field - check visibility
                if ($item->{$visibilityMethod}($request, $resource)) {
                    $looseFields->push($item);
                }
            }
        }

        // Flush remaining loose fields
        if ($looseFields->isNotEmpty()) {
            $result->push([
                'type' => 'default',
                'fields' => $looseFields->values()->toArray(),
            ]);
        }

        return $result;
    }

    /**
     * Get sections layout configuration for a specific view context.
     * Returns only metadata and field keys (no values).
     * Used by /config endpoint.
     *
     * @param NadotaRequest $request
     * @param string $context 'detail', 'create', or 'update'
     * @return array
     */
    public function getSectionsLayout(NadotaRequest $request, string $context = 'detail'): array
    {
        $visibilityMethod = match ($context) {
            'create' => 'isShowOnCreation',
            'update' => 'isShowOnUpdate',
            default => 'isShowOnDetail',
        };

        $items = collect($this->fields($request));
        $result = [];
        $looseFieldKeys = [];

        foreach ($items as $item) {
            if ($item instanceof Section) {
                // Check if section itself is visible
                if (!$item->{$visibilityMethod}($request)) {
                    continue;
                }

                // Get visible field keys within section
                $visibleFieldKeys = collect($item->getFields())
                    ->filter(fn($field) => $field->{$visibilityMethod}($request))
                    ->map(fn($field) => $field->key())
                    ->values()
                    ->toArray();

                // Only include section if it has visible fields
                if (!empty($visibleFieldKeys)) {
                    // Flush loose fields before the section (see above)
                    if (!empty($looseFieldKeys)) {
                        $result[] = [
                            'type' => 'default',
                            'fieldKeys' => $looseFieldKeys,
                        ];
                        $looseFieldKeys = [];
                    }

                    $result[] = [
                        'type' => 'section',
                        'title' => $item->getTitle(),
                        'icon' => $item->getIcon(),
                        'description' => $item->getDescription(),
                        'collapsible' => $item->isCollapsible(),
                        'collapsed' => $item->isCollapsed(),
                        'fieldKeys' => $visibleFieldKeys,
                    ];
                }
            } else {
                // Regular field - check visibility
                if ($item->{$visibilityMethod}($request)) {
                    $looseFieldKeys[] = $item->key();
                }
            }
        }

        // Flush remaining loose fields
        if (!empty($looseFieldKeys)) {
            $result[] = [
                'type' => 'default',
                'fieldKeys' => $looseFieldKeys,
            ];
        }

        return $result;
    }
}