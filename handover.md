# Budget Bento

## Current Goal

[Budget Bento](https://budget-bento.darriusssss.chatgpt.site) is a shared travel expense and budgeting app. New accounts receive a quick tour. [Help](https://budget-bento.darriusssss.chatgpt.site/help) has the full guide and a replay button. The user chose a public sign-in link with authenticated, invite-only trips.

## Current State

Push [main](https://github.com/darriusnjh/Budget-Bento) and publish the same commit to Sites separately. Reuse [.openai/hosting.json](.openai/hosting.json) to preserve identity, D1 and private R2. Never expose a raw Worker with untrusted identity headers.

Keep sign-in minimal with one action, no illustrations or sample trips. Single-use invitations expire after seven days. Keep the tab and origin unchanged through sign-in. Let the join dialog finish before showing a pending tour. The empty dashboard checks membership including deleted trips, previous profile or expedition data and the account’s guideDismissals row. Joining a trip prevents further automatic tours. Help and replay are public, use examples and never load a trip.

Only current payers and participants can access an expense, notes and receipt. Authors can change the split but must remain involved. Keep each earlier event’s audience in the entry JSON. Filter history and strip audience metadata before returning it.

Trip ownership never grants extra bill access. Show bills under Trip essentials if their itinerary group is hidden. Strip the group ID but preserve the original grouping when editing.

Expeditions are private to each traveller. Never return another member’s expedition link. Deleting an expedition clears its links and private banner while keeping trips and bills. Count only that traveller’s shares using saved SGD amounts. Keep revision checks and membership changes in one D1 batch.

Only the organiser can delete or restore a trip. Keep the ledger, memberships, uploaded files and expedition links for recovery. Deleted trips are excluded from active queries, totals, scheduled expenses and direct file access. Only the organiser receives recovery metadata. Deletion cancels pending invitations permanently. If no trip is active, the welcome screen still lists personal expeditions and offers recovery. Check the trip revision and update linked expedition versions in the same batch.

A null itinerary audience includes current and future members at that level. Outings require access to their stop. Creators manage sharing and deletion. The organiser manages legacy rows with no creator. Deleting a stop removes all nested outings. Never disclose hidden outings in confirmations. Clear bill group IDs in the same batch, including deleted and recurring bills.

Private R2 stores the 3:1 banner and a resized source with crop coordinates. Trip members can see the crop and only the organiser can access the source. Both expedition files are private to the account. Replacing a photo clears both old objects. Reuse the shared picker and fixed thumbnail frame for presets and uploads.

The exact transfer planner supports up to 16 travellers including active invitations. Payments affect confirmed balances only after recipient confirmation. The app sends no money. Preserve the original currency and saved SGD quote on existing bills. Offline purchases queue in memory until reconnection. A snapshot posts due recurrences across all active trips before computing summaries. Missed occurrences catch up on restoration. The receipt scanner remains on-device.

## Next Steps

No further application changes are planned. Start future changes with a failing test. Run the full checks before release. Local D1 is through 0005. Apply pending migrations once, in order. Preserve the foreign key’s `ON DELETE SET NULL` in 0002, which matches the Drizzle snapshot. Never replay the initial schema on an existing database.

## Verification

Unit tests, TypeScript, production build and isolated Worker checks passed. Browser tests with synthetic accounts covered completion, skipping, dismissal on Escape, new and existing travellers, invite acceptance and cancellation, mobile navigation and all nine topic links. Worker checks cover public Help, guide preferences and access to private data. No real account credentials or production expense writes were used.

## References

- [Setup, usage, migration commands and limits](README.md)
- [Help topics](app/help/page.tsx) and [walkthrough](app/guide.tsx)
- [Access rules and writes](db/service.ts)
- [Worker integration tests](tests/worker.mjs)
