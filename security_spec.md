# Firestore Security Specification (Phase 0: Payload-First TDD)

## Data Invariants
1. **Default Deny**: All paths outside `/valleyJournals/{entryId}` are unconditionally denied for both read and write.
2. **Ownership & Verification**: Only authenticated users with `request.auth.token.email_verified == true` may create, read, update, or delete their own `/valleyJournals/{entryId}` documents where `ownerId == request.auth.uid`.
3. **Path ID Hardening**: Single-document operations (`get`, `create`, `update`, `delete`) require `isValidId(entryId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. **Strict Keys & Field Bounds**: Every write validates exact allowed/required keys (`ownerId`, `title`, `content`, `valleyDay`, `pinned`, `createdAt`, `updatedAt`), strict types, string max lengths (`title <= 140`, `content <= 2000`), and `valleyDay >= 1 && valleyDay <= 100000`.
5. **Temporal Integrity & Immutability**: `createdAt == request.time` on create; `ownerId` and `createdAt` are immutable on update; `updatedAt == request.time` on every write.
6. **Secure List Queries**: `allow list` enforces `isVerifiedUser() && resource.data.ownerId == request.auth.uid` directly in rules without relying on client filtering.

## The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read or write to `/valleyJournals/doc1`.
2. Authenticated user with `email_verified: false` creating a journal entry.
3. Identity spoofing: `ownerId` set to another user's UID on create.
4. Shadow field injection: adding unexpected field `isAdmin: true` on create.
5. Shadow update injection: modifying `ownerId` or adding `role: "admin"` on update.
6. Oversized title (`> 140` chars) or oversized content (`> 2000` chars).
7. Empty `title` (`""`) or invalid `valleyDay` (`-5` or `"1"`).
8. Path ID poisoning: document ID containing spaces or `> 128` chars.
9. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
10. Cross-user `get` or `delete` on another user's `/valleyJournals/{entryId}`.
11. Unfiltered `list` query attempting to scrape all documents without `where("ownerId", "==", uid)`.
12. Read/write to an undeclared collection `/secrets/doc1`.
