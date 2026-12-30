# Budget Bento

A shared travel ledger with a personal SGD budget for each traveller. The [hosted app](https://budget-bento.darriusssss.chatgpt.site) works in desktop and phone browsers.

![Mount Fuji and a pagoda in spring](public/japan.webp)

## Start a trip

1. Sign in with ChatGPT. The public sample has fictional data. Refreshing clears sample changes.
2. Choose **New trip**, pick a default spending currency and enter your own SGD limit. Each member sets their own budget.
3. In **Travellers**, create a separate invite link for each friend. Share privately. The first signed-in person to redeem the link gets the place. Links expire after seven days and the organiser can revoke unused links.
4. Add stops and outings under **Itinerary**. A trip might contain Madrid, a museum day and the entry tickets. Group names are visible to the whole trip. Keep private details in the expense.
5. Choose **Add expense**. Real bills start as personal unless you saved a different default. Select the payer and everyone in the split. Only those people can read the bill, its activity and any receipt. A bill's author can edit, delete and restore it. Make a new bill to change the audience.
6. Open **Settle up**. Only your part of the trip's minimum-transfer plan appears. Record money you actually sent. The recipient confirms it. A matching open request is reused for the same travellers and amount, so the transfer is recorded once. Payment requests can include an optional [PayPal.Me](https://www.paypal.com/sg/cshelp/article/what-is-paypalme-help432) username. Verify the recipient before paying. The app does not initiate, verify or process external transfers.

## How the numbers work

If you pay S$60 for three people equally, your budget falls by S$20 and you are owed S$40. Each friend spends S$20 from their budget. Repayments only affect balances. Refunds reverse the relevant shares. Category and itinerary totals show your own consumption.

- Split equally, by exact amounts, percentages, shares, adjustments or individual items. Multiple people may pay. Enter the final amount including tax or discounts. Itemized bills distribute the difference proportionally.
- Foreign purchases use the latest dated [Frankfurter](https://frankfurter.dev/) reference quote on entry or a manual SGD-per-unit rate. Rates can differ from a bank's charge. The saved rate is fixed. Unsupported pairs and outdated or missing quotes require manual input.
- Amounts use currency-specific minor units, integer conversion and largest-remainder allocation. Settlement maximizes disjoint zero-sum groups with subset dynamic programming. Trips support 16 travellers including unclaimed active invites. This keeps the exact search bounded.
- Pending payments reserve a transfer in the plan. Only confirmed payments change net balances. Simplification may pair you with another traveller who did not share the original bill.
- Recurring expenses post on the next trip load, on Singapore calendar dates. Each occurrence uses the originally agreed rate. A series allows up to 366 repeats. Stopping leaves posted entries intact.

## Receipts, files and offline use

- Scan a clear English receipt using on-device [Tesseract.js](https://github.com/naptha/tesseract.js). Review the total, rows and assigned travellers. The selected receipt uploads on save. JPEG, PNG and WebP are accepted up to 5 MB.
- **Expenses → Import transactions from CSV** reads a local CSV up to 1 MB. Choose rows individually and review the sign, currency and split. The source file stays in the browser. Supported columns include Date (YYYY-MM-DD), Description or Merchant, Amount (decimal point) and optional Currency. Mark refunds explicitly. **Reports → Export CSV** downloads your visible ledger.
- With a signed-in trip open, new offline purchases without files can queue in memory. Use a manual exchange rate. Keep the tab open until it syncs. Closing or reloading can lose queued drafts. The app does not cache private ledgers on disk for offline sign-in.

## Local development

Use Node 24 and npm. The app runs React with Vinext on a Cloudflare Worker. Cloudflare D1 stores the ledger and R2 stores private receipt images. Sites supplies the production sign-in boundary.

```sh
npm ci
npm run check
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_sleepy_lionheart.sql
npm run dev
```

The migration command above is for a **new local database only**. Apply later migrations once each in order. The local preview simulates one sign-in on loopback. Its data is separate from production. Never expose a raw Worker that accepts unsigned identity headers from visitors. Deploy through Sites or provide an equivalent trusted identity gateway first.

## Tests and deployment

Start with a failing test for each behavior change. Run `npm test` for the ledger, permissions, currency, report and receipt tests. `npm run check` additionally type-checks, builds and tests the production Worker with three synthetic identities, temporary D1 and R2. The Worker test has no live user data or payment side effects.

Schema lives in [db/schema.ts](db/schema.ts). Generate new schema-only migrations with `npm run db:generate` and commit SQL and metadata together. Keep published migrations immutable. [The manifest](.openai/hosting.json) identifies this deployment. Use a separate project ID for a fork. Publishing through Sites applies pending hosted migrations. Pushing to GitHub alone does not deploy.

[Geist](https://github.com/vercel/geist-font) uses the [SIL Open Font License](public/geist-OFL.txt). OCR assets and license notices are prepared from pinned packages at build time.
