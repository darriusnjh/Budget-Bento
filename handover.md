# Budget Bento

## Current Goal

[Budget Bento](https://budget-bento.darriusssss.chatgpt.site) is a shared travel expense and budgeting app. Expeditions group trips under a personal SGD budget. All four levels have confirmed deletion in their existing edit forms. The user chose a public sign-in link with authenticated, invite-only trips.

## Current State

The [repository](https://github.com/darriusnjh/Budget-Bento) and the hosted app use the same application source. Publishing to Sites is a separate step from pushing main. Reuse the project in [.openai/hosting.json](.openai/hosting.json). A different project has its own identity namespace, D1 database and private R2 bucket. Never expose a raw Worker with untrusted identity headers. No development server is needed to use the hosted app.

Keep sign-in minimal with the geometric app mark, one action and no illustrations or sample trips. Invitation links are single-use for seven days. Session storage carries invitation fragments through sign-in in the same tab and origin. Only payers and participants can see an expense, receipt, comments and history. Neither trip ownership nor itinerary access grants extra bill access. A participant without access to the containing stop or outing gets the bill under Trip essentials with the group ID stripped. Preserve the original grouping when editing a redacted bill.

Expeditions are private to each traveller. Never return another member’s expedition link. Deleting an expedition clears its links and private banner while keeping trips and bills. Count only that traveller’s shares using saved SGD amounts. Keep revision checks and membership changes in one D1 batch.

Only the organiser can delete or restore a trip. Keep the ledger, memberships, uploaded files and expedition links for recovery. Deleted trips are excluded from active queries, totals, scheduled expenses and direct file access. Only the organiser receives recovery metadata. Deletion cancels pending invitations permanently. If no trip is active, the welcome screen still lists personal expeditions and offers recovery. Check the trip revision and update linked expedition versions in the same batch.

A null audience means all current and future members at that level. Outings always require access to the parent stop. Creators manage sharing and deletion. The organiser manages legacy rows with no creator. Deleting a stop also deletes all nested outings. Never reveal hidden outings in the confirmation. Clear affected bill group IDs in the same batch, including deleted and recurring expenses. Keep participant and balance data intact. Profile pictures follow the account. Only the light or dark preference persists in browser local storage.

Private R2 stores the 3:1 banner and a resized source with crop coordinates. Trip members can see the crop and only the organiser can access the source. Both expedition files are private to the account. Replacing a photo clears both old objects. Reuse the shared picker and fixed thumbnail frame for presets and uploads.

The exact transfer planner supports up to 16 travellers including active invitations. Payments affect confirmed balances only after recipient confirmation. The app sends no money. Preserve the original currency and saved SGD quote on existing bills. Offline purchases queue in memory until reconnection. A snapshot posts due recurrences across all active trips before computing summaries. Missed occurrences catch up on restoration. The receipt scanner remains on-device.

## Next Steps

No further application changes are planned. For future work, start with a failing test, run the full checks and release the tested commit to the existing Site. Only apply outstanding SQL migrations once, in order. The local preview database is through 0004. Preserve the foreign key’s `ON DELETE SET NULL` in 0002, which matches the Drizzle snapshot. Never replay the initial schema on an existing database.

## Verification

Unit tests, TypeScript, production build and isolated Worker checks passed. Browser checks with synthetic accounts covered all four deletions, cancellation, recovery with and without another trip, private expenses, expedition totals and outstanding debt. Mobile controls were checked down to 320 pixels in both themes. Worker tests verify access to receipts and images before, during and after trip deletion. No real account credentials or production expense writes were used.

## References

- [Setup, usage, migration commands and limits](README.md)
- [Access rules and writes](db/service.ts)
- [Worker integration tests](tests/worker.mjs)
