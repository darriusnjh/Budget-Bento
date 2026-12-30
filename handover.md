# Budget Bento

## Current Goal

[Budget Bento](https://budget-bento.darriusssss.chatgpt.site) is a shared travel expense and budgeting app. Expeditions group trips under a personal SGD budget. Their single edit form also controls private banners. The user chose a public sign-in link with authenticated, invite-only trips.

## Current State

The [repository](https://github.com/darriusnjh/Budget-Bento) and the hosted app use the same application source. Publishing to Sites is a separate step from pushing main. Reuse the project in [.openai/hosting.json](.openai/hosting.json). A different project has its own identity namespace, D1 database and private R2 bucket. Never expose a raw Worker with untrusted identity headers. No development server is needed to use the hosted app.

Keep the sign-in page minimal with the existing geometric app mark, one sign-in action and no illustrated banner. The former demo data remains a test fixture. Organisers issue one-time links valid for seven days. Invitation fragments are stashed in session storage for the sign-in round trip. Keep the tab and origin unchanged. Only payers and participants can see an expense, receipt, comments and history. Neither trip ownership nor itinerary access grants extra bill access. A participant without access to the containing stop or outing gets the bill under Trip essentials with the group ID stripped. Preserve the original grouping when editing a redacted bill.

Expeditions belong to individual accounts. The nullable link is on each member’s row, so travellers can group the same trip differently. Keep this field out of the shared member list. Removing an expedition clears its links without removing bills or trips. Only the traveller’s own shares count, using saved SGD amounts. Individual budgets remain independent. Selecting **Edit expedition** lets the traveller move trips and explicitly identifies their current group. Keep revision checks and membership changes together in a D1 batch.

A null audience means all current and future members at that level. Outings always require access to the parent stop. Creators manage sharing. Legacy rows have no recorded creator, so the trip organiser can manage them. Profile pictures follow the account. Only the light or dark preference persists in browser local storage.

Trips and expeditions each store a preset, null for automatic artwork, or a server-issued photo reference. The default expedition artwork is Alps. Private R2 stores a rendered 3:1 JPEG and a resized, metadata-stripped source with crop coordinates. Trip members can see the crop and only the organiser can access the source. Both expedition files are private to the account. Replacing a photo clears both old objects. Reuse the shared picker and keep storage bindings private. In Switch trip, preset spans and uploaded images share the same fixed frame. Only the text should expand.

The exact transfer planner supports up to 16 travellers including active invitations. Payments affect confirmed balances only after recipient confirmation. The app sends no money. Preserve the original currency and saved SGD quote on existing bills. Offline purchases queue in memory until reconnection. A snapshot posts due recurrences across all the account’s trips before computing summaries, including trips the user has not opened individually.

## Next Steps

No further application changes are planned. For future work, start with a failing test, run the full checks and release the tested commit to the existing Site. Only apply outstanding SQL migrations once, in order. The local preview database is through 0003. Preserve the foreign key’s `ON DELETE SET NULL` in 0002, which matches the Drizzle snapshot. Never replay the initial schema on an existing database.

## Verification

Unit tests, TypeScript, production build and isolated Worker checks passed. Browser tests used synthetic accounts to check invitation recovery, private and shared banners, preset replacement, mobile panning, crop restoration after reload and unchanged trip totals. Preset and custom thumbnails measured identically on desktop and phone. The sign-in layout was checked in both themes and from 320 to 1440 pixels wide. Existing groups retained their previous artwork through the migration. No real account credentials or production expense writes were used.

## References

- [Setup, usage, migration commands and limits](README.md)
- [Access rules and writes](db/service.ts)
- [Worker integration tests](tests/worker.mjs)
