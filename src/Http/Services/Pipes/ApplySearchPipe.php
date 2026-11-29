<?php

namespace SchoolAid\Nadota\Http\Services\Pipes;

use Closure;
use Illuminate\Validation\ValidationException;
use SchoolAid\Nadota\Http\Helpers\Like;
use SchoolAid\Nadota\Http\DataTransferObjects\IndexRequestDTO;

class ApplySearchPipe
{
    public function handle(IndexRequestDTO $data, Closure $next)
    {
        $resource = $data->resource;
        $searchKey = $resource->getSearchKey();
        $search = $data->request->get($searchKey);

        if (is_array($search)) {
            throw ValidationException::withMessages([
                $searchKey => "The {$searchKey} parameter must be a single search term.",
            ]);
        }

        // "0" is a search term; only a missing or empty term means no search
        if ($search === null || trim((string) $search) === '') {
            return $next($data);
        }

        $search = (string) $search;
        $searchableAttributes = $resource->getSearchableAttributes();
        $searchableRelations = $resource->getSearchableRelations();
        $hasCustomSearch = method_exists($resource, 'applySearch');

        // Si no hay nada configurado para buscar, continuar
        if (empty($searchableAttributes) && empty($searchableRelations) && !$hasCustomSearch) {
            return $next($data);
        }

        $data->query->where(function ($query) use ($search, $searchableAttributes, $searchableRelations, $resource, $hasCustomSearch) {
            // Buscar en atributos directos
            foreach ($searchableAttributes as $attribute) {
                Like::orWhere($query, $attribute, $search);
            }

            // Buscar en relaciones
            foreach ($searchableRelations as $relationPath) {
                $this->applyRelationSearch($query, $relationPath, $search);
            }

            // Allow resource to add custom search logic
            if ($hasCustomSearch) {
                $resource->applySearch($query, $search);
            }
        });

        return $next($data);
    }

    /**
     * Aplica búsqueda en una relación
     * Soporta relaciones anidadas: 'user.name', 'category.parent.title'
     */
    protected function applyRelationSearch($query, string $relationPath, string $search): void
    {
        $parts = explode('.', $relationPath);
        $attribute = array_pop($parts); // Último elemento es el atributo
        $relation = implode('.', $parts); // El resto es la relación

        if (empty($relation)) {
            // Si no hay relación, es un atributo directo (ya manejado arriba)
            return;
        }

        $query->orWhereHas($relation, function ($q) use ($attribute, $search) {
            Like::where($q, $attribute, $search);
        });
    }
}
