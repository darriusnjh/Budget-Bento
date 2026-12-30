# Budget Bento

## Current Goal

The requested responsive travel budget and shared expense app is live at [Budget Bento](https://budget-bento.darriusssss.chatgpt.site). The public source repository is [darriusnjh/Budget-Bento](https://github.com/darriusnjh/Budget-Bento). The user chose link access with authenticated, invite-only trips.

## Current State

The deployed app uses the main branch's application source via a separate Sites release. Do not assume that a push to GitHub publishes a new release. Reuse the Sites project in [.openai/hosting.json](.openai/hosting.json). A different project would have a separate identity namespace, database and receipt bucket. No development server is needed to use the deployment.

Anyone may use the fictional sample. Real ledgers require the identity supplied by Sites. Organisers issue one-time links, valid for seven days. No emails are sent by the app. Members share the trip, stop and outing names. Only expense participants can read the corresponding bill, receipt, comments and activity. The organiser has no extra access to bills. Keep the distinction between the Site's public audience and individual trip authorisation. Never expose a raw development Worker with untrusted identity headers.

The settlement planner consumes all balances on the server and returns only the viewer's transfers. Its exact solver supports 16 people, including outstanding invitations. Payments change confirmed balances after the recipient confirms. PayPal.Me links are optional. Neither transfers nor bank account links are processed by the server. New offline bills queue in memory until the open tab reconnects. Recurrences materialize when the trip loads. Preserve both the source currency and saved SGD conversion rate on existing bills.

## Next Steps

No outstanding application changes or data recovery work remain. For future changes, start with a failing test, run the full check command and publish the passing commit to the same Site. Never replay the initial SQL migration against an existing database.

## Verification

A clean checkout passed `npm ci` and `npm run check`. The subsequent payment-matching revision passed the full unit suite, type checking, build and isolated Worker integration test. A separate three-browser-session check on the production bundle used synthetic identities to verify invite redemption, a two-person S$50 split, third-party exclusion and the request, send and confirm flow. Both shares remained S$25 after settlement. The public deployment served the dashboard and OCR assets, redirected sign-in and returned HTTP 401 for an anonymous ledger request. All four D1 tables are present. Browser checks covered desktop and mobile layouts, dated quotes, manual conversion, offline sync, CSV review, itinerary totals and receipt scanning. Real multi-account sign-in and real payments were not exercised on the live deployment.

## References

- [Setup, usage and limits](README.md)
- [Trip access and writes](db/service.ts)
- [Accounting and settlement](lib/ledger.ts)
- [Compiled Worker integration test](tests/worker.mjs)
