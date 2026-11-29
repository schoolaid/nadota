<?php

namespace SchoolAid\Nadota\Http\Services;

use SchoolAid\Nadota\Contracts\MenuServiceInterface;
use SchoolAid\Nadota\Contracts\ResourceAuthorizationInterface;
use SchoolAid\Nadota\NadotaService;
use SchoolAid\Nadota\Http\Requests\NadotaRequest;
use SchoolAid\Nadota\ResourceManager;
use SchoolAid\Nadota\Menu\MenuItem;
use SchoolAid\Nadota\Menu\MenuSection;
use SchoolAid\Nadota\Http\Resources\Menu\MenuResource;
use SchoolAid\Nadota\Contracts\MenuItemInterface;

class MenuService implements MenuServiceInterface
{
    public function build(NadotaRequest $request)
    {
        if (NadotaService::$prepareMenuUsing) {
            return call_user_func(NadotaService::$prepareMenuUsing, $request);
        }
        
        $resources = ResourceManager::getResources();

        $resourceAuthorization = app(ResourceAuthorizationInterface::class);

        // Filter resources by authorization
        $resources = $resources->filter(function ($resource) use ($request, $resourceAuthorization) {
            return $resourceAuthorization
                ->setModel($resource['model'])
                ->authorizedTo($request, 'viewAny');
        });

        // Every entry to place: [MenuItemInterface, section key or null for the top level]
        $entries = [];

        foreach ($resources as $resource) {
            $resourceInstance = new $resource['class'];

            if (!$resourceInstance->displayInMenu($request) || !$resourceInstance->isVisible($request)) {
                continue;
            }

            $menuItem = new MenuItem(
                $resourceInstance->title(),
                $resourceInstance->getKey(),
                $resourceInstance->displayIcon(),
                $resourceInstance->apiUrl(),
                $resourceInstance->frontendUrl(),
                null,
                [],
                $resourceInstance->orderInMenu(),
                true
            );

            $entries[] = [$menuItem, $this->normalizeSectionKey($resourceInstance->displayInSubMenu())];
        }

        // Additional menu items, placed after the resources
        if (NadotaService::$addMenuItems) {
            $additionalMenuItems = call_user_func(NadotaService::$addMenuItems, $request);

            foreach ($additionalMenuItems as $additionalMenuItem) {
                if (!$this->isItemVisible($additionalMenuItem, $request)) {
                    continue;
                }

                $this->filterHiddenChildren($additionalMenuItem, $request);

                $entries[] = [$additionalMenuItem, $this->normalizeSectionKey($additionalMenuItem->getParent())];
            }
        }

        $finalMenu = $this->placeEntries($entries, $request);

        // Sort menu items
        $this->sortMenuRecursively($finalMenu);

        return new MenuResource($finalMenu);
    }

    /**
     * Place every entry at the top level or in its section.
     *
     * Items and sections live in separate namespaces: an entry never replaces another one, whatever
     * its title or key. A section key with no configured definition becomes a fallback section
     * labelled with the key; when a top-level resource is titled like that key, the fallback section
     * takes the resource's label, icon and order and lists the resource first, whichever of them was
     * registered first. A section hidden by its definition's visibleWhen() drops the entries in it.
     *
     * @param array<int, array{0: MenuItemInterface, 1: string|null}> $entries
     * @return array<int, MenuItemInterface>
     */
    private function placeEntries(array $entries, NadotaRequest $request): array
    {
        // Top-level resources that host the fallback section of the same name
        $hosts = [];
        foreach ($entries as [$item, $sectionKey]) {
            if ($sectionKey === null || isset($hosts[$sectionKey]) || NadotaService::getMenuSection($sectionKey) !== null) {
                continue;
            }

            foreach ($entries as [$candidate, $candidateSection]) {
                if ($candidateSection === null && $candidate->isResource() && $candidate->getLabel() === $sectionKey) {
                    $hosts[$sectionKey] = $candidate;
                    break;
                }
            }
        }

        $menu = [];
        /** @var array<string, MenuSection|null> $sections null when the definition hides the section */
        $sections = [];

        foreach ($entries as [$item, $sectionKey]) {
            if ($sectionKey === null) {
                $hostedKey = array_search($item, $hosts, true);

                if ($hostedKey === false) {
                    $menu[] = $item;
                } elseif (!array_key_exists($hostedKey, $sections)) {
                    $menu[] = $sections[$hostedKey] = $this->sectionFromHost($item);
                }

                continue;
            }

            if (!array_key_exists($sectionKey, $sections)) {
                $section = $this->makeSection($sectionKey, $hosts[$sectionKey] ?? null, $request);
                $sections[$sectionKey] = $section;

                if ($section !== null) {
                    $menu[] = $section;
                }
            }

            if ($sections[$sectionKey] !== null) {
                $children = $sections[$sectionKey]->getChildren();
                $children[] = $item;
                $sections[$sectionKey]->setChildren($children);
            }
        }

        return $menu;
    }

    /**
     * Build the section for a key: from its definition, from the resource that hosts it, or a
     * fallback labelled with the key. Null when the definition hides it.
     */
    private function makeSection(string $sectionKey, ?MenuItemInterface $host, NadotaRequest $request): ?MenuSection
    {
        $sectionDefinition = NadotaService::getMenuSection($sectionKey);

        if ($sectionDefinition !== null) {
            return $sectionDefinition->isVisible($request) ? $sectionDefinition->toMenuSection() : null;
        }

        if ($host !== null) {
            return $this->sectionFromHost($host);
        }

        return new MenuSection($sectionKey, 'Boxes');
    }

    private function sectionFromHost(MenuItemInterface $host): MenuSection
    {
        return new MenuSection($host->getLabel(), $host->getIcon(), [$host], $host->getOrder(), false);
    }

    /** A blank section key means the top level. */
    private function normalizeSectionKey(?string $sectionKey): ?string
    {
        if ($sectionKey === null) {
            return null;
        }

        $sectionKey = trim($sectionKey);

        return $sectionKey === '' ? null : $sectionKey;
    }

    private function isItemVisible(MenuItemInterface $item, NadotaRequest $request): bool
    {
        return !method_exists($item, 'isVisible') || $item->isVisible($request);
    }

    /** Drop, at every depth, the children whose canSee() refuses. */
    private function filterHiddenChildren(MenuItemInterface $item, NadotaRequest $request): void
    {
        $children = [];

        foreach ($item->getChildren() as $child) {
            if (!$this->isItemVisible($child, $request)) {
                continue;
            }

            $this->filterHiddenChildren($child, $request);
            $children[] = $child;
        }

        $item->setChildren($children);
    }

    /**
     * Sort menu items recursively
     */
    private function sortMenuRecursively(array &$menuItems): void
    {
        usort($menuItems, function ($a, $b) {
            return $a->getOrder() <=> $b->getOrder();
        });

        foreach ($menuItems as $menuItem) {
            if ($menuItem instanceof MenuItemInterface) {
                $children = $menuItem->getChildren();
                if (!empty($children)) {
                    $this->sortMenuRecursively($children);
                    $menuItem->setChildren($children);
                }
            }
        }
    }
}
