<?php

namespace SchoolAid\Nadota\Http\Traits;

trait ResourcePagination
{
    protected int $perPage = 20;
    protected array $allowedPerPage = [10, 20, 50, 100];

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
}
