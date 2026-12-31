# MCQ Arena Challenge Mode — Security Specification

## 1. Data Invariants
1. **Challenge Ownership**: Every `/challenges/{challengeId}` document must have `creatorUid == request.auth.uid`, `email_verified == true`, and `challengeId` matching both the document ID and `^[A-Z0-9]{6}$`.
2. **Terminal State Lock**: Once a challenge's `status` becomes `'closed'`, neither the creator nor any participant may modify the challenge or create new entries.
3. **No Shadow Fields**: Both `challenges` and `entries` enforce strict `hasAll` and `hasOnly` key sets on `create`, and `affectedKeys().hasOnly(...)` on `update`.
4. **Master Gate on Entries**: A `/challenges/{challengeId}/entries/{uid}` document can only be created if:
   - `uid == request.auth.uid` (cannot submit scores on behalf of another user).
   - The parent challenge exists and `status == 'active'`.
   - `totalMarks` matches `questionCount * positiveMarks` within float rounding tolerance (`0.05`).
   - `correctCount + incorrectCount + unattemptedCount == questionCount`.
5. **Single Official Entry**: Entry documents are keyed by `{uid}` and forbid `update` and `delete` by non-creators (in fact immutable for all users so official scores cannot be rewritten).
6. **Zero PII**: Neither `challenges` nor `entries` stores emails, phone numbers, or addresses. Only non-PII `displayName` / `creatorName` nicknames are stored.
7. **Temporal Integrity**: `createdAt`, `closedAt`, and `submittedAt` must strictly equal `request.time`.
8. **Secure List Queries**:
   - `allow list` on `/challenges` is strictly scoped to `resource.data.creatorUid == request.auth.uid`.
   - `allow list` on `/challenges/{challengeId}/entries` requires a verified signed-in user and verifies the parent challenge exists via bound path wildcard `{challengeId}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Spoofed Creator UID**: Create `/challenges/ABC123` with `creatorUid: "victim_uid"` while authenticated as `"attacker_uid"`. -> Expect `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/challenges/ABC123` with `request.auth.token.email_verified == false`. -> Expect `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: Create `/challenges/ABC123` including unexpected field `isFeatured: true`. -> Expect `PERMISSION_DENIED`.
4. **Poisoned Path ID**: Create `/challenges/abc-123-long-junk...` (not `^[A-Z0-9]{6}$`). -> Expect `PERMISSION_DENIED`.
5. **Forged Client Timestamp**: Create `/challenges/ABC123` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. -> Expect `PERMISSION_DENIED`.
6. **Oversized Title / Question Array**: Create `/challenges/ABC123` with `title` length 500 or `questions.size() == 51`. -> Expect `PERMISSION_DENIED`.
7. **Reopen Closed Challenge**: Update `/challenges/ABC123` where `existing().status == 'closed'` back to `status: 'active'`. -> Expect `PERMISSION_DENIED`.
8. **Non-Creator Close**: Update `/challenges/ABC123` to `status: 'closed'` while `request.auth.uid != creatorUid`. -> Expect `PERMISSION_DENIED`.
9. **Blanket Challenge List Scrape**: List `/challenges` without filtering `where('creatorUid', '==', auth.uid)`. -> Expect `PERMISSION_DENIED`.
10. **Spoofed Leaderboard Entry**: Create `/challenges/ABC123/entries/victim_uid` while signed in as `"attacker_uid"`. -> Expect `PERMISSION_DENIED`.
11. **Closed Challenge Entry**: Create `/challenges/CLOSED/entries/my_uid` when parent challenge `status == 'closed'`. -> Expect `PERMISSION_DENIED`.
12. **Tampered Score Arithmetic / Overwrite**: Create entry with `totalMarks: 9999` or `correctCount + incorrectCount + unattemptedCount != questionCount`, or attempt to `update` an existing entry. -> Expect `PERMISSION_DENIED`.
