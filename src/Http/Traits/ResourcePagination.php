<?php

namespace SchoolAid\Nadota\Http\Traits;

trait ResourcePagination
{
    protected int $perPage = 20;
    protected array $allowedPerPage = [10, 20, 50, 100];
    protected int $page = 1;

    public function getPerPage(): int
    {
        return $this->perPage;
    }

    public function setPerPage(int $perPage): void
    {
        $this->perPage = $perPage;
    }

    public function getAllowedPerPage(): array
    {
        return $this->allowedPerPage;
    }

    public function setAllowedPerPage(array $allowedPerPage): void
    {
        $this->allowedPerPage = $allowedPerPage;
    }

    /**
     * The page size to apply for a requested value: the request value when it is
     * one of allowedPerPage, the resource perPage otherwise (missing, not an
     * integer, non-positive or not offered).
     */
    public function resolvePerPage(mixed $requested): int
    {
        $value = is_int($requested) ? $requested : filter_var($requested, FILTER_VALIDATE_INT);

        if (is_int($value) && $value > 0 && in_array($value, array_map('intval', $this->getAllowedPerPage()), true)) {
            return $value;
        }

        return $this->getPerPage();
    }

    public function getPage(): int
    {
        return $this->page;
    }

    public function setPage(int $page): void
    {
        $this->page = $page;
    }

    public function getPagination(): array
    {
        return [
            'per_page' => $this->getPerPage(),
            'page' => $this->getPage(),
        ];
    }

    public function setPagination(array $pagination): void
    {
        $this->setPerPage($pagination['per_page']);
        $this->setPage($pagination['page']);
    }
}
