# Budget Bento

## Current Goal

[Budget Bento](https://budget-bento.darriusssss.chatgpt.site) is a shared travel expense and budgeting app. Expense authors can change a saved bill’s split and payers in place. The user chose a public sign-in link with authenticated, invite-only trips.

## Current State

Push [main](https://github.com/darriusnjh/Budget-Bento) and publish the same commit to Sites separately. Reuse [.openai/hosting.json](.openai/hosting.json) to preserve identity, D1 and private R2. Never expose a raw Worker with untrusted identity headers.

Keep sign-in minimal with the geometric app mark, one action and no illustrations or sample trips. Invitation links are single-use for seven days. Session storage carries invitation fragments through sign-in in the same tab and origin. Only current payers and participants can access an expense, notes and receipt. Authors can edit who is involved but must remain a payer or participant. When access changes, keep the original audience of previous events in the entry JSON. The personal ledger filters previous activity and strips audience metadata. Never share earlier discussions with newcomers or overwrite stored event audiences. No backfill is needed.

Neither trip ownership nor itinerary access grants extra bill access. A participant without access to the containing stop or outing gets the bill under Trip essentials with the group ID stripped. Preserve the original grouping when editing a redacted bill.

Expeditions are private to each traveller. Never return another member’s expedition link. Deleting an expedition clears its links and private banner while keeping trips and bills. Count only that traveller’s shares using saved SGD amounts. Keep revision checks and membership changes in one D1 batch.

Only the organiser can delete or restore a trip. Keep the ledger, memberships, uploaded files and expedition links for recovery. Deleted trips are excluded from active queries, totals, scheduled expenses and direct file access. Only the organiser receives recovery metadata. Deletion cancels pending invitations permanently. If no trip is active, the welcome screen still lists personal expeditions and offers recovery. Check the trip revision and update linked expedition versions in the same batch.

For stops and outings, a null audience includes all current and future members at that level. Outings always require access to the parent stop. Creators manage sharing and deletion. The organiser manages legacy rows with no creator. Deleting a stop also deletes all nested outings. Never reveal hidden outings in the confirmation. Clear affected bill group IDs in the same batch, including deleted and recurring expenses. Keep participant and balance data intact. Profile pictures follow the account. Only the light or dark preference persists in browser local storage.

Private R2 stores the 3:1 banner and a resized source with crop coordinates. Trip members can see the crop and only the organiser can access the source. Both expedition files are private to the account. Replacing a photo clears both old objects. Reuse the shared picker and fixed thumbnail frame for presets and uploads.

The exact transfer planner supports up to 16 travellers including active invitations. Payments affect confirmed balances only after recipient confirmation. The app sends no money. Preserve the original currency and saved SGD quote on existing bills. Offline purchases queue in memory until reconnection. A snapshot posts due recurrences across all active trips before computing summaries. Missed occurrences catch up on restoration. The receipt scanner remains on-device.

## Next Steps

No further application changes are planned. Start future changes with a failing test. Run the full checks before release. Local D1 is through 0004. Apply pending migrations once, in order. Preserve the foreign key’s `ON DELETE SET NULL` in 0002, which matches the Drizzle snapshot. Never replay the initial schema on an existing database.

## Verification

Unit tests, TypeScript, production build and isolated Worker checks passed. Three synthetic accounts verified split edits, budgets, settlement and activity privacy on a prior release’s bill in the browser. Worker tests check that receipt access follows the updated split. Store tests cover rejoining, payer-only access, saved rates and confirmed repayments. No real account credentials or production expense writes were used.

## References

- [Setup, usage, migration commands and limits](README.md)
- [Access rules and writes](db/service.ts)
- [Worker integration tests](tests/worker.mjs)
