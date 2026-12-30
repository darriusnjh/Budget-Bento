# Budget Bento

## Current Goal

[Budget Bento](https://budget-bento.darriusssss.chatgpt.site) is a shared travel expense and budgeting app. The current release adds stop and outing audiences, selectable trip banners, a device theme preference and account profile pictures. The user chose public link access with authenticated, invite-only trips.

## Current State

The [repository](https://github.com/darriusnjh/Budget-Bento) and the hosted app use the same application source. Publishing to Sites is a separate step from pushing main. Reuse the project in [.openai/hosting.json](.openai/hosting.json). A different project has its own identity namespace, D1 database and private R2 bucket. Never expose a raw Worker with untrusted identity headers. No development server is needed to use the hosted app.

Anyone may use the fictional sample, whose changes reset on reload. Real trips require the identity supplied by Sites. Organisers issue one-time links valid for seven days. Only payers and participants can see an expense, receipt, comments and history. Neither trip ownership nor itinerary access grants extra bill access. A participant without access to the containing stop or outing gets the bill under Trip essentials with the group ID stripped. Preserve the original grouping when editing a redacted bill.

A null audience means all current and future members at that level. Outings always require access to the parent stop. Creators manage sharing. Legacy rows have no recorded creator, so the trip organiser can manage them. Existing trips with a null banner retain their automatic artwork. Profile photos follow the account, are served only to the owner or fellow travellers and remain separate from receipts. Only the light or dark preference persists in browser local storage.

The exact transfer planner supports up to 16 travellers including active invitations. Payments affect confirmed balances only after recipient confirmation. The app sends no money. Preserve the original currency and saved SGD quote on existing bills. Offline purchases queue in memory until reconnection. Recurrences materialise when the trip loads.

## Next Steps

No application changes or data recovery remain. For future work, start with a failing test, run the full checks and release the tested commit to the existing Site. Apply only outstanding SQL migrations once, in order. Never replay the initial schema on an existing database.

## Verification

The unit tests, TypeScript, production build and isolated Worker checks passed. Local browser tests with three synthetic accounts covered invitations, profile changes, shared banners, restricted itinerary edits, access revocation, participant-only bills and settlement. Checks also covered initial theme selection, saved preferences, all eight artworks, phone and desktop widths, a profile before joining a trip and a local database created before the audience migration. Real multi-account sign-in and payments were not tested on the public deployment.

## References

- [Setup, usage, migration commands and limits](README.md)
- [Access rules and writes](db/service.ts)
- [Worker integration tests](tests/worker.mjs)
