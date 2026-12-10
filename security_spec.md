# Security Specification & Threat Model — ARQFLOW

## 1. Data Invariants
1. **User Profile Isolation**: Only the authenticated, email-verified user (`request.auth.uid == userId`) can read or mutate `/users/{userId}`. No user can enumerate `/users`.
2. **Project Ownership Isolation**: A `/projects/{projectId}` document can only be read, listed, created, updated, or deleted by the authenticated owner (`resource.data.ownerId == request.auth.uid`), with `ownerId` and `createdAt` immutable after creation.
3. **Subcollection Master Gate**: Documents under `/projects/{projectId}/photos/{photoId}` and `/projects/{projectId}/updates/{updateId}` require `get(/databases/$(database)/documents/projects/$(projectId)).data.ownerId == request.auth.uid` on reads, writes, and deletes.
4. **Deadline Relational Integrity**: A `/deadlines/{deadlineId}` document cannot exist without an existing parent project owned by the caller (`get(/databases/$(database)/documents/projects/$(incoming().projectId)).data.ownerId == request.auth.uid`). `ownerId` and `projectId` are immutable after creation.
5. **Client Share Token Confidentiality & Revocation**: `/publicShares` cannot be listed (`allow list: if false`). Unauthenticated `get` on `/publicShares/{shareToken}` succeeds ONLY when `resource.data.active == true` and `shareToken` is an unguessable 24–64 character token. Subcollections `/publicShares/{shareToken}/photos` and `/publicShares/{shareToken}/updates` are readable ONLY when the parent `publicShares/{shareToken}` has `active == true` (or the caller is the verified owner). No client PII (`clientName`, `clientContact`, `address`) is ever written to `publicShares`.
6. **Temporal Integrity & Anti-Shadow-Write**: All `createdAt` and `updatedAt` timestamps must match `request.time`, and every collection enforces `keys().hasAll(...)` + `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-Tenant Project List**: User B runs `list` on `/projects` querying User A's `ownerId` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Project Create**: User B creates `/projects/p1` with `ownerId: userA` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Project Update**: Owner updates `/projects/p1` adding `{ isAdmin: true }` -> `PERMISSION_DENIED`.
4. **Immutable `ownerId` Hijack**: Owner updates `/projects/p1` changing `ownerId` to another UID -> `PERMISSION_DENIED`.
5. **Backdated `createdAt` Timestamp**: Owner creates `/projects/p1` with a client-supplied past timestamp -> `PERMISSION_DENIED`.
6. **Oversized String DoS**: Owner creates `/projects/p1` with `name` of 5,000 characters -> `PERMISSION_DENIED`.
7. **Orphaned Deadline Creation**: User B creates `/deadlines/d1` referencing User A's `projectId` -> `PERMISSION_DENIED`.
8. **Invalid Document ID Poisoning**: User creates `/projects/../../evil` or 200-char ID -> `PERMISSION_DENIED`.
9. **Blanket Public Share Enumeration**: Anonymous user attempts `list` on `/publicShares` -> `PERMISSION_DENIED`.
10. **Revoked Share Link Access**: Anonymous user performs `get` on `/publicShares/{token}` when `active == false` -> `PERMISSION_DENIED`.
11. **Revoked Share Subcollection Scrape**: Anonymous user attempts `list` on `/publicShares/{token}/photos` when `active == false` -> `PERMISSION_DENIED`.
12. **PII Leak Attempt on Public Share**: Owner tries to write `clientPhone` or `address` field into `/publicShares/{token}` -> `PERMISSION_DENIED`.
