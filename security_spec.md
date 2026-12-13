# Security Specification — Scent Journal

## 1. Data Invariants
- All persisted fragrance documents live under `/users/{userId}/fragrances/{fragranceId}`.
- Every `FragranceEntry` document MUST belong to `{userId}` (`data.ownerId == userId`) and `{userId}` MUST equal `request.auth.uid` with `request.auth.token.email_verified == true`.
- Path variables (`userId`, `fragranceId`) MUST pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).
- On `create`, `id == fragranceId`, `ownerId == userId`, `createdAt == request.time`, `updatedAt == request.time`.
- On `update`, `id`, `ownerId`, and `createdAt` are strictly immutable (`incoming().id == existing().id`, `incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`) and `updatedAt == request.time`.
- No shadow/ghost keys allowed (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Write**: `create` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `create` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-User Read (Get)**: User B attempts `get` on `/users/userA/fragrances/item1` -> `PERMISSION_DENIED`.
4. **Cross-User List**: User B attempts `list` on `/users/userA/fragrances` -> `PERMISSION_DENIED`.
5. **Cross-User Write**: User B attempts `create` or `update` on `/users/userA/fragrances/item1` -> `PERMISSION_DENIED`.
6. **Owner Spoofing**: User A creates doc under `/users/userA/fragrances/item1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: User A creates doc with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: User A writes to `/users/userA/fragrances/bad$id..` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User A writes `createdAt` different from `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: User A updates `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Oversized String Poisoning**: User A submits `name` > 160 chars or `review.firstSprayImpression` > 2000 chars -> `PERMISSION_DENIED`.
12. **Unbounded Array Attack**: User A submits `notes.top` with > 20 items -> `PERMISSION_DENIED`.
