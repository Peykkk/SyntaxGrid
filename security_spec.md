# SyntaxGrid Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively inside `/users/{userId}`. Only the owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`) may read `/users/{userId}`. Public rankings use `/leaderboard/{userId}`, which contains zero emails or private identifiers.
2. **Role Integrity (Anti-Escalation)**: Users registering `/users/{userId}` can only assign themselves `'student'` (unless they match the bootstrapped verified admin email `ralphalen6@gmail.com`). Users can never modify their own `role`, `uid`, `email`, or `createdAt` fields. Only a verified admin may update another user's `role`.
3. **Question Bank RBAC**: Only verified `instructor` or `admin` roles may create, update, or delete custom questions in `/questions/{questionId}`. All questions must have 4 options, valid `topic` and `difficulty` enums, and bounded strings.
4. **Immutable Match History**: `/matches/{matchId}` documents are created only by a verified participant (`player1Uid == request.auth.uid || player2Uid == request.auth.uid`) and cannot be modified or deleted by non-admins.
5. **Temporal & Volumetric Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All document IDs match `^[a-zA-Z0-9_\\-]+$` and are `<= 128` chars. All arrays and strings have strict size limits.

## 2. Dirty Dozen Adversarial Payloads
1. **Self-Role Escalation (Create)**: Student creates `/users/uid1` with `role: "admin"` -> DENIED.
2. **Self-Role Escalation (Update)**: Student updates `/users/uid1` setting `role: "instructor"` -> DENIED.
3. **Shadow Field Injection**: User updates `/leaderboard/uid1` adding undocumented field `isVerified: true` -> DENIED.
4. **Cross-User PII Read**: Authenticated student reads `/users/otherUid` -> DENIED.
5. **Unverified Admin Email Spoof**: User with email `ralphalen6@gmail.com` and `email_verified: false` attempts admin role update -> DENIED.
6. **Student Writing Question Bank**: Student creates `/questions/q_hack` -> DENIED.
7. **Forged Timestamp**: Client writes `createdAt` as a past date string instead of `request.time` -> DENIED.
8. **ID Poisoning**: Client creates `/questions/` with a 200-char ID containing spaces/symbols -> DENIED.
9. **Oversized Prompt DoS**: Instructor creates question with 5,000-char `prompt` -> DENIED.
10. **Non-Participant Match Forgery**: Outsider writes `/matches/m1` where neither `player1Uid` nor `player2Uid` equals `request.auth.uid` -> DENIED.
11. **Leaderboard Impersonation**: User writes `/leaderboard/victimUid` as `attackerUid` -> DENIED.
12. **Blanket User List Scraping**: Student attempts `list` on `/users` collection -> DENIED.

## 3. Rules Architecture Notes
- `rules_version = '2'` with top-level default-deny catch-all.
- Static validators (`isValidId`, `isValidUserProfile`, `isValidLeaderboardEntry`, `isValidQuestion`, `isValidMatch`) execute before any `get()`/`exists()` calls.
- All `allow list` rules explicitly enforce authorization without client delegation.
