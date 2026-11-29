# Roadmap: Attachment System for Relations

> **Status: Delivered** (Phase 5 in 1.8). The core attach / detach / sync system is implemented
> across [`src/Http/Services/Attachments/`](../../src/Http/Services/Attachments/)
> (`AbstractAttachmentService`, `BelongsToManyAttachmentService`,
> `MorphToManyAttachmentService`, `HasManyAttachmentService`, `MorphManyAttachmentService`),
> wired through the attachment controller and the
> `attach` / `detach` / `sync` / `attachable` routes in `routes/api.php`. For day-to-day
> usage see the feature guide: [../guides/attachments.md](../guides/attachments.md).
>
> **Phase 5** is delivered without a dedicated `AttachmentRequest`: attach and sync validate
> `pivot` inline in `BelongsToManyAttachmentService::validatePivotRequest()` against the rules
> of the field's `pivotFields()`, then filter it to the declared pivot columns and drop the
> reserved ones (keys, morph type, timestamps). MorphToMany / MorphedByMany candidates follow
> the related `getQuery()` / `optionsQuery()` and the field's `attachableQuery()` like
> BelongsToMany (security audit A6/A7). The resource hooks (Phase 6.1) and the action events
> (Phase 6.2, see [attachment-events.md](./attachment-events.md)) are delivered.

This document describes the implementation plan for the full attach/detach/sync system
across all relations.

## Current State

| Relation | ManagesAttachments | Service | Controller | Routes | Status |
|----------|--------------------|---------|------------|--------|--------|
| HasMany | ✅ | ✅ `HasManyAttachmentService` | ✅ | ✅ | **Complete** |
| BelongsToMany | ✅ | ✅ `BelongsToManyAttachmentService` | ✅ | ✅ | **Complete** |
| MorphToMany | ✅ | ✅ `MorphToManyAttachmentService` | ✅ | ✅ | **Complete** |
| MorphedByMany | ✅ | ✅ (uses MorphToMany) | ✅ | ✅ | **Complete** |
| MorphMany | ✅ | ✅ `MorphManyAttachmentService` | ✅ | ✅ | **Complete** |

---

## Phase 1: Base Infrastructure — Done

### 1.1 Create Base Contract for Attachment Services
- [x] Create `AttachmentServiceInterface`
- [x] Define methods: `attach()`, `detach()`, `sync()`, `getAttachableItems()`

### 1.2 Create Abstract Base Class
- [x] Create `AbstractAttachmentService`
- [x] Implement common logic (validation, permissions, responses)

**Files:**
- `src/Http/Services/Attachments/Contracts/AttachmentServiceInterface.php`
- `src/Http/Services/Attachments/AbstractAttachmentService.php`

---

## Phase 2: BelongsToMany Attachment Service — Done

### 2.1 Create `BelongsToManyAttachmentService`
- [x] Implement `getAttachableItems()` — items not related yet
- [x] Implement `attach()` — uses `$relation->attach($ids, $pivotData)`
- [x] Implement `detach()` — uses `$relation->detach($ids)`
- [x] Implement `sync()` — uses `$relation->sync($ids)`
- [x] Support pivot data on attach/sync

### 2.2 Add ManagesAttachments to BelongsToMany
- [x] Add the `ManagesAttachments` trait
- [x] Add specific methods for pivot data

### 2.3 Update URLs in BelongsToMany
- [x] Verify URLs point to the correct routes

**Files:**
- `src/Http/Services/Attachments/BelongsToManyAttachmentService.php`
- `src/Http/Fields/Relations/BelongsToMany.php` (modified)

---

## Phase 3: MorphToMany Attachment Service — Done

### 3.1 Create `MorphToManyAttachmentService`
- [x] Extend/reuse `BelongsToMany` logic
- [x] Handle the morph type in queries
- [x] Implement `attach()`, `detach()`, `sync()`

### 3.2 Add ManagesAttachments to MorphToMany
- [x] Add the trait
- [x] Configure for polymorphic relations

### 3.3 MorphedByMany
- [x] Reuses `MorphToMany` — no separate service needed

**Files:**
- `src/Http/Services/Attachments/MorphToManyAttachmentService.php`
- `src/Http/Fields/Relations/MorphToMany.php` (modified)
- `src/Http/Fields/Relations/MorphedByMany.php` (modified)

---

## Phase 4: Controller and Routes — Done

### 4.1 Update AttachmentController
- [x] Add cases for `belongsToMany`, `morphToMany`, `morphedByMany`
- [x] Inject the new services
- [x] Implement the `sync()` method

### 4.2 Add Sync Route
- [x] Add `POST /{id}/sync/{field}` in `routes/api.php`

### 4.3 Refactor switch to Strategy/Factory (optional)
- [ ] Consider a factory pattern to select the service by type

**Files:**
- `src/Http/Controllers/AttachmentController.php` (modified)
- `routes/api.php` (modified)

---

## Phase 5: Validation and Pivot Data — Done

> Smallest design: inline validation in the service, no `AttachmentRequest` class (the request
> shape depends on the field, which the controller resolves after the route binds the request).

### 5.1 Pivot Field Validation
- [x] Validate pivot data against the `pivotFields()` defined on the field (`getPivotFields()`)
- [x] Use each pivot field's validation rules and custom messages; 422 with `errors` keyed
      `pivot.<attribute>` (one row for all items) or `pivot.<id>.<attribute>` (rows keyed by id)

### 5.2 Request for Attachments
- [x] Validate the structure `{ items: [id], pivot: { field: value } }` / `{ items: [id], pivot: { id: { field: value } } }`
      (`pivot` must be an object; `items` was already checked by the services)
- [x] MorphToMany / MorphedByMany reject ids outside their candidates (`attachableQuery()` included), like BelongsToMany

**Files:**
- `src/Http/Services/Attachments/BelongsToManyAttachmentService.php` (`validatePivotRequest()`, `rejectedMorphIds()`)

---

## Phase 6: Hooks and Events — Done

### 6.1 Resource Hooks — Done
- [x] `beforeAttach($model, $field, $ids, $request)`
- [x] `afterAttach($model, $field, $ids, $request)`
- [x] `beforeDetach($model, $field, $ids, $request)`
- [x] `afterDetach($model, $field, $ids, $request)`
- [x] `beforeSync($model, $field, $ids, $request)`
- [x] `afterSync($model, $field, $changes, $request)`

> Called through `AbstractAttachmentService::withHooks()`, which runs before hook → write →
> after hook in one `DB::transaction()`. Documented in
> [../guides/lifecycle-hooks.md](../guides/lifecycle-hooks.md#attachment-hooks).

### 6.2 Action Events — Done
- [x] Log attach/detach/sync events in `action_events`

> See the dedicated roadmap [attachment-events.md](./attachment-events.md) for the
> action-event implementation details.

**Files:**
- `src/Resource.php` (attachment hooks added)
- `src/Http/Services/Attachments/*AttachmentService.php` (writes wrapped in `withHooks()`)
- `src/Http/Services/Attachments/AbstractAttachmentService.php` (action-event tracking added)

---

## Phase 7: Documentation — Done

### 7.1 Update Documentation
- [x] Document the endpoints
- [x] Document attachment configuration per relation type
- [x] Usage examples with pivot data

> Now consolidated in the feature guide [../guides/attachments.md](../guides/attachments.md).

---

## Request/Response Structure

### Request: Attach
```json
POST /{resource}/resource/{id}/attach/{field}
{
  "items": [1, 2, 3],
  "pivot": {
    "role": "admin",
    "expires_at": "2025-12-31"
  }
}
```

### Request: Detach
```json
POST /{resource}/resource/{id}/detach/{field}
{
  "items": [1, 2]
}
```

### Request: Sync
```json
POST /{resource}/resource/{id}/sync/{field}
{
  "items": [1, 2, 3],
  "pivot": {
    "1": { "role": "admin" },
    "2": { "role": "user" },
    "3": { "role": "guest" }
  },
  "detaching": true
}
```

### Response: Success
```json
{
  "success": true,
  "message": "Items attached successfully",
  "attached": [1, 2, 3],
  "count": 3
}
```

### Response: Sync
```json
{
  "success": true,
  "message": "Items synced successfully",
  "attached": [3],
  "detached": [4, 5],
  "updated": [1, 2]
}
```

---

## Progress

- [x] Current state analysis
- [x] Roadmap creation
- [x] Phase 1: Base infrastructure
  - [x] `AttachmentServiceInterface`
  - [x] `AbstractAttachmentService`
- [x] Phase 2: BelongsToMany
  - [x] `BelongsToManyAttachmentService`
  - [x] `ManagesAttachments` trait added
- [x] Phase 3: MorphToMany
  - [x] `MorphToManyAttachmentService`
  - [x] `ManagesAttachments` trait added
  - [x] `MorphedByMany` supported
- [x] Phase 4: Controller and routes
  - [x] `AttachmentController` updated
  - [x] sync route added
- [ ] Phase 5: Validation and pivot (partial — no dedicated request class)
- [x] Phase 6: Hooks and events
- [x] Phase 7: Documentation

---

## Implementation Notes

### Differences Between HasMany and BelongsToMany

| Aspect | HasMany | BelongsToMany |
|--------|---------|---------------|
| Attach | Sets FK on the child | Inserts into pivot table |
| Detach | Sets FK to null | Removes from pivot table |
| Sync | N/A | Synchronizes the pivot table |
| Pivot Data | N/A | Supports additional data |

### Security Considerations

1. Verify `attach` and `detach` permissions on the Resource
2. Validate that items belong to the correct model
3. Sanitize pivot data
4. Respect `attachableLimit` if configured
