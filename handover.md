# Budget Bento

## Current Goal

[Budget Bento](https://budget-bento.darriusssss.chatgpt.site) is a shared travel expense and budgeting app. The current release adds adjustable photo banners and a dedicated sign-in page with a dinner illustration. The user chose a public sign-in link with authenticated, invite-only trips.

## Current State

The [repository](https://github.com/darriusnjh/Budget-Bento) and the hosted app use the same application source. Publishing to Sites is a separate step from pushing main. Reuse the project in [.openai/hosting.json](.openai/hosting.json). A different project has its own identity namespace, D1 database and private R2 bucket. Never expose a raw Worker with untrusted identity headers. No development server is needed to use the hosted app.

Signed-out visitors only see the sign-in page. The former demo data remains a test fixture. Organisers issue one-time links valid for seven days. Invitation fragments are stashed in session storage for the sign-in round trip. Keep the tab and origin unchanged. Only payers and participants can see an expense, receipt, comments and history. Neither trip ownership nor itinerary access grants extra bill access. A participant without access to the containing stop or outing gets the bill under Trip essentials with the group ID stripped. Preserve the original grouping when editing a redacted bill.

A null audience means all current and future members at that level. Outings always require access to the parent stop. Creators manage sharing. Legacy rows have no recorded creator, so the trip organiser can manage them. Profile pictures follow the account. Only the light or dark preference persists in browser local storage.

The existing trip banner column holds a preset, null for automatic artwork, or a server-issued photo reference. Private R2 stores the rendered 3:1 JPEG and a resized, metadata-stripped source with crop coordinates. Serve only the current crop to members and restrict the source to the organiser. Never expose storage bindings publicly. Changing a photo replaces both objects. Existing SQL migrations are unchanged. The sign-in illustration is separate from the preset gallery.

The exact transfer planner supports up to 16 travellers including active invitations. Payments affect confirmed balances only after recipient confirmation. The app sends no money. Preserve the original currency and saved SGD quote on existing bills. Offline purchases queue in memory until reconnection. Recurrences materialise when the trip loads.

## Next Steps

No application changes or data recovery remain. For future work, start with a failing test, run the full checks and release the tested commit to the existing Site. Apply only outstanding SQL migrations once, in order. Never replay the initial schema on an existing database.

## Verification

The unit tests, TypeScript check, production build and isolated Worker tests passed. Local browser checks exercised invitation recovery through a simulated sign-in, three accounts, profile and banner changes, bill visibility and settlement. After restarting the production preview, fresh sessions for all three accounts recovered their trip, private budgets, permitted bills and stops, and the same 3:1 banner. The organiser recovered the crop position and other members saw subsequent edits and removal. The sign-in page was checked on desktop and phone widths in both themes. Real account credentials and money transfers were not used during testing.

## References

- [Setup, usage, migration commands and limits](README.md)
- [Access rules and writes](db/service.ts)
- [Worker integration tests](tests/worker.mjs)
