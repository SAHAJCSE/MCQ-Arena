# MCQ Arena Challenge Mode — Security Specification (v2)

## 1. Data Invariants
1. **Challenge Ownership**: Every `/challenges/{challengeId}` document must have `creatorUid == request.auth.uid`, `email_verified == true`, and `challengeId` matching both the document ID and `^[A-Z0-9]{6}$`.
2. **Split Metadata / Payload Atomicity**: New challenge creations (`schemaVersion == 2`) write compact metadata at `/challenges/{challengeId}` and heavy questions at `/challenges/{challengeId}/payload/questions` atomically in a single `writeBatch()`, enforced via `existsAfter()` / `getAfter()`. Metadata docs forbid inline `questions` on create.
3. **24-Hour Expiration & Cleanup**: Every new challenge, payload, and entry carries a native Firestore `expiresAt` `Timestamp` bounded around `request.time + 24h` (and security rules always enforce `request.time < createdAt + 24h`). Once expired:
   - Updates (closing or incrementing counts) and new entry submissions are denied.
   - Expired documents and their subcollections become eligible for automatic deletion / cleanup.
4. **Denormalized Counter Integrity**: `entryCount` on `/challenges/{challengeId}` can only increase by `+1` via `isIncrementEntryCountAction`, which enforces `!exists(entry)` and `existsAfter(entry)` in the same atomic batch.
5. **Terminal State Lock**: Once a challenge's `status` becomes `'closed'` or passes 24 hours, neither the creator nor any participant may modify it or create new entries.
6. **No Shadow Fields**: `challenges`, `payload`, and `entries` enforce strict `hasAll` and `hasOnly` key sets on `create`, and `affectedKeys().hasOnly(...)` on `update`.
7. **Master Gate on Entries**: A `/challenges/{challengeId}/entries/{uid}` document can only be created if `uid == request.auth.uid`, parent exists, `status == 'active'`, not expired, `totalMarks` matches `questionCount * positiveMarks`, and `correctCount + incorrectCount + unattemptedCount == questionCount`.
8. **Immutable Question Bank & Scores**: `/payload/questions` and `/entries/{uid}` forbid `update` for all users.
9. **Zero PII**: No emails, phone numbers, or addresses are stored in Firestore.
10. **Secure List Queries**: `/challenges` list is strictly scoped to `resource.data.creatorUid == request.auth.uid`; `/payload` forbids `list`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Spoofed Creator UID**: Create `/challenges/ABC123` with `creatorUid: "victim_uid"`. -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create with `request.auth.token.email_verified == false`. -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: Create with `isFeatured: true`. -> `PERMISSION_DENIED`.
4. **Poisoned Path ID**: Create `/challenges/abc-123-long-junk`. -> `PERMISSION_DENIED`.
5. **Forged 10-Year TTL**: Create `/challenges/ABC123` with `expiresAt = request.time + 3650 days`. -> `PERMISSION_DENIED`.
6. **Orphan Metadata (No Payload)**: Create `/challenges/ABC123` without `/payload/questions` in the same batch. -> `PERMISSION_DENIED`.
7. **Reopen Closed Challenge**: Update `status: 'closed'` back to `'active'`. -> `PERMISSION_DENIED`.
8. **Post-Expiry Score Injection**: Create `/entries/{uid}` after `request.time >= createdAt + 24h`. -> `PERMISSION_DENIED`.
9. **Unbacked Counter Inflation**: Increment `entryCount` without creating an `/entries/{uid}` doc in the same batch. -> `PERMISSION_DENIED`.
10. **Blanket Challenge List Scrape**: List `/challenges` without `where('creatorUid', '==', auth.uid)`. -> `PERMISSION_DENIED`.
11. **Delete Active Challenge by Non-Creator**: Delete `/challenges/ABC123` while `request.time < createdAt + 24h` and `uid != creatorUid`. -> `PERMISSION_DENIED`.
12. **Tampered Score / Overwrite Entry**: Create entry with invalid mark arithmetic, or `update` an existing entry. -> `PERMISSION_DENIED`.
