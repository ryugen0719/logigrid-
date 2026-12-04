# LogiGrid Firestore Security Specification (Phase 0)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: Every user workspace root is `/users/{userId}`. All synced circuits (`/users/{userId}/circuits/{circuitId}`) and reusable custom IC templates (`/users/{userId}/customBlocks/{blockId}`) are strictly subcollections owned exclusively by `{userId}`.
- **Parent Master Gate**: Creating, reading, or updating any document inside `/users/{userId}/circuits/{circuitId}` or `/users/{userId}/customBlocks/{blockId}` requires that the parent `/users/{userId}` workspace exists (verified via `exists()` on single-document writes) and `request.auth.uid == userId`.
- **Zero Public Exposure / PII Isolation**: No user workspace, circuit, or custom block is readable by any other authenticated or unauthenticated user. All read/list operations are strictly gated by `isOwner(userId)` and `resource.data.ownerId == request.auth.uid`.
- **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
- **Temporal Integrity & Immutability**:
  - `createdAt` must equal `request.time` on `create` and remain immutable on `update`.
  - `updatedAt` must equal `request.time` on both `create` and `update`.
  - `uid`, `ownerId`, and `id` are immutable after creation and must match path variables (`userId`, `circuitId`, `blockId`).
- **Volumetric Bounds**:
  - All document IDs match `^[a-zA-Z0-9_\-]+$` and `.size() <= 128`.
  - Circuit `name`: `1..80` chars; `nodes`: list `<= 600`; `wires`: list `<= 1500`; `groups`: optional list `<= 100`.
  - CustomBlock `title`: `1..48` chars; `memo`: optional `<= 300` chars; `block` map containing bounded `nodes <= 250`, `wires <= 600`, `inputs <= 32`, `outputs <= 32`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Unauthenticated client reads `/users/alice/circuits/c1` or writes a circuit.
2. **Cross-User Read (PII / Data Theft)**: Authenticated user `bob` attempts `get` or `list` on `/users/alice/circuits`.
3. **Identity Spoofing on Create**: Authenticated user `alice` tries to create `/users/alice/circuits/c1` with `ownerId: "bob"`.
4. **Path/ID Mismatch Poisoning**: `alice` creates `/users/alice/circuits/c1` with `id: "c2"` or document ID containing invalid characters (`"../../admin"` or 200-char junk ID).
5. **Shadow / Ghost Field Injection**: `alice` creates or updates `/users/alice/circuits/c1` adding an undeclared key `isAdmin: true` or `role: "superuser"`.
6. **Unverified Email Spoofing**: User with `email_verified: false` attempts to create or update `/users/alice` or `/users/alice/circuits/c1`.
7. **Immutable Field Tampering**: `alice` updates `/users/alice/circuits/c1` attempting to modify `createdAt` or `ownerId` or `id`.
8. **Client-Forged Timestamp**: `alice` creates or updates `/users/alice/circuits/c1` with `updatedAt` set to a client timestamp instead of `request.time`.
9. **Volumetric String Exhaustion (Denial of Wallet)**: `alice` creates a circuit with `name` length > 80 or custom block `memo` length > 300.
10. **Volumetric Array Exhaustion**: `alice` creates a circuit with `nodes.size() > 600` or `wires.size() > 1500` or invalid non-map array element (`nodes: ["bad"]`).
11. **Value Poisoning on Allowed Update Key**: `alice` updates `name` on `/users/alice/circuits/c1` with a boolean (`name: true`) or empty string (`name: ""`).
12. **Orphaned Subcollection Write**: `alice` attempts to create `/users/alice/circuits/c1` before `/users/alice` workspace root exists.

## 3. Shared Circuits & Community Gallery Invariants (`/sharedCircuits/{shareId}`)
- **PII Isolation**: `/sharedCircuits/{shareId}` stores only a public `authorName` (1..40 chars) and never stores user email, photoURL, or private workspace data.
- **Unlisted Scraping Prevention (Secure List Query)**: `allow list` strictly requires `existing().visibility == 'public' || (isSignedIn() && existing().ownerId == request.auth.uid)`. Link-only (`unlisted`) circuits can never be listed or scraped by third parties, while direct `allow get` allows anyone with the unguessable `shareId` to view and simulate.
- **Immutable Identity & Initial Counters**: On `create`, `ownerId == request.auth.uid`, `likesCount == 0`, `forkCount == 0`, and `createdAt == updatedAt == request.time`. On `update`, `id`, `ownerId`, `sourceCircuitId`, and `createdAt` are immutable.
- **Tiered Action-Based Updates**:
  - Owner update action allows modifying only `['title', 'description', 'authorName', 'visibility', 'nodes', 'wires', 'groups', 'gateCount', 'wireCount', 'updatedAt']` (owner cannot inflate `likesCount` or `forkCount`).
  - Like (+1) and Unlike (-1) actions require atomic batch pairing with `/sharedCircuits/{shareId}/likes/{request.auth.uid}` enforced via `exists()` + `existsAfter()` + `getAfter()`.
  - Fork counter action permits only `['forkCount']` incremented strictly by `+1` for verified users.
- **Additional Adversarial Payloads (Must Return PERMISSION_DENIED)**:
  - **Unlisted Gallery Scrape**: Unauthenticated or non-owner runs `list` query without `visibility == 'public'`.
  - **Counter Forgery**: Owner creates shared circuit with `likesCount: 999` or updates `likesCount` without a matching atomic like doc.
  - **Duplicate Like Bypass**: User creates `/likes/{uid}` twice or increments `likesCount` by `+2`.
  - **Cross-User Like Impersonation**: `bob` tries to create or delete `/sharedCircuits/s1/likes/alice`.
  - **Non-Owner Edit / Unpublish**: `bob` tries to edit title/visibility or delete `alice`'s shared circuit.

