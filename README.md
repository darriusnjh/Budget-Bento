# Budget Bento

A shared travel ledger with a personal SGD budget for each traveller. The [hosted app](https://budget-bento.darriusssss.chatgpt.site) works in desktop and phone browsers.

![Mount Fuji and a pagoda in spring](public/japan.webp)

## Help and first sign-in

[Budget Bento Help](https://budget-bento.darriusssss.chatgpt.site/help) is a shareable guide with no account or trip information. Open **Help** beside the first-trip heading, in the desktop sidebar or under **More** on a phone. Choose **Replay quick tour** to go through the five steps at any time.

The first tour appears after sign-in. **Skip**, **Get started**, the close button and Escape all dismiss it for your account. Invitations open the join form first. After joining, the first step explains your private budget. Dismissing the tour or replaying it never creates sample records.

## Start a trip

1. Sign in with ChatGPT. The public page shows the app logo, a short introduction and a sign-in button. If you open an invitation first, complete sign-in in the same tab to continue joining.
2. Choose **New trip**, select a banner, pick a default spending currency and enter your own SGD limit. Each member sets their own budget.
3. In **Travellers**, create a separate invite link for each friend. Share privately. The first signed-in person to redeem the link gets the place. Links expire after seven days and the organiser can revoke unused links.
4. Open **Itinerary** (under **More** on phones). Choose **Add stop**, then **Add outing** inside a stop. For example, group a museum visit under Madrid and file the entry tickets under that outing. Use **Who can see this?** when creating or editing either level.
5. Choose **Add expense**. Real bills start as personal unless you saved a different default. Select the payer and everyone in the split. Only the payers and people in the split can see the expense. Its author can edit, delete and restore it.
6. Open **Settle up**. Only your part of the trip's minimum-transfer plan appears. Record money you actually sent. The recipient confirms it. A matching open request is reused for the same travellers and amount, so the transfer is recorded once. Payment requests can include an optional [PayPal.Me](https://www.paypal.com/sg/cshelp/article/what-is-paypalme-help432) username. Verify the recipient before paying. The app does not initiate, verify or process external transfers.

## Change who shares a bill

Open an expense you created, choose **Edit**, then change **Split between** or **Paid by** and select **Save changes**. You must stay on the bill as a payer or participant. If you use exact amounts, percentages or itemised shares, update the amounts or items for the new group.

- Check who gains or loses access before saving. New participants see the current bill, notes and receipt. Earlier comments remain visible only to people who were involved when they were written and still have access. Removing someone from the split keeps their access if they also paid.
- The same expense updates everyone's spending, balances and settlement suggestions. Split changes keep the saved exchange rate and any confirmed repayments. To change an existing recurring expense, edit the original bill for future repeats. Already posted repeats are separate expenses.

## Group trips into an expedition

After creating or joining a trip, choose **Expeditions** in the sidebar, under **More** on a phone, or in **Switch trip**. Select **New expedition**, give it a name, set an optional overall SGD budget and tick the trips to include. You can also choose an expedition when creating or joining another trip.

- The expedition is private to your account. Your friends can group the same trip differently. Each trip belongs to at most one of your expeditions. Use **Edit expedition** to rename it, change the budget, choose a banner, move trips or uncheck them.
- The overall budget is independent of the individual trip budgets. Only your shares of expenses count against it, including amounts a friend paid for you. Refunds reduce spending. Payments and settlement plans stay with the trip.
- The breakdown shows your dates, spending, budget and amount left or over for each trip. Select a trip to open it. The compass beside the expedition name above the trip title takes you back.

## Delete and restore

Each **Delete** action asks for confirmation and names the item.

- **Edit expedition → Delete expedition** permanently removes your private grouping, its overall budget and banner. It keeps the trips, their individual budgets and every bill.
- **Trip settings → Delete trip** is for the organiser. It hides the trip for everyone, excludes its spending from expedition totals, pauses recurring expenses and cancels unused invitations. Expenses, balances, payments, files and membership are retained for recovery.
- **Switch trip → Deleted trips → Restore** gives the organiser a way to reopen the trip for everyone. When there are no active trips, **Deleted trips** and your existing expeditions appear on the signed-in welcome screen. Due recurring expenses catch up on restore. Send new links to people who had not joined yet.
- In **Itinerary**, expand a stop or outing you created, choose **Edit** and then **Delete stop** or **Delete outing**. A stop deletion permanently removes every outing beneath it, including outings created by others. Expenses move to **Trip essentials** with the same participants, shares and balances. Deleting one outing leaves its stop and siblings in place.

## Sharing and appearance

- A stop can be visible to everyone on the trip (including future members), **Only me**, or selected travellers including yourself. An outing can follow its stop's audience or be more private. Expand a stop or outing to see its audience. Its creator can use **Edit** to change the name or audience. The trip organiser manages legacy items created before this control existed.
- Travellers who lose access to a stop also lose access to its outings. Anyone involved in a bill can still see it, even when its stop or outing is hidden. In that case it appears under **Trip essentials** with no hidden name or ID. Changing the audience never changes who pays, how much counts toward a budget, or who can see a bill.
- The organiser can set a shared trip banner when creating a trip or via **Trip settings** and the picture button on the budget card. For a private expedition banner, use **New expedition** or **Edit expedition**. Both pickers offer eight presets and **Upload photo**. **Auto** uses the Alps for expeditions and Japan or Coast for trips.
- Choose a JPEG, PNG or WebP up to 12 MB. Drag inside the preview or use the zoom, horizontal and vertical controls to position the 3:1 crop. **Reset** centres the frame. Trip members see just the crop. Your expedition photo stays private. Use **Adjust crop** to change the framing later. Replacing or removing the photo and saving deletes both stored copies of the previous photo.
- The sun and moon button switches between light and dark. The initial setting follows the device and the browser remembers your choice.
- Open **My profile** from your avatar, **Travellers**, or the mobile **More** menu. Choose a JPEG, PNG or WebP up to 12 MB and confirm the square preview. Only the resized 384 px JPEG uploads. The picture follows your account and is visible to fellow trip members. Use **Remove picture** and **Save initials** to clear it.

## How the numbers work

If you pay S$60 for three people equally, your budget falls by S$20 and you are owed S$40. Each friend spends S$20 from their budget. Repayments only affect balances. Refunds reverse the relevant shares. Category and itinerary totals show your own consumption.

- Split equally, by exact amounts, percentages, shares, adjustments or individual items. Multiple people may pay. Enter the final amount including tax or discounts. Itemized bills distribute the difference proportionally.
- Foreign purchases use the latest dated [Frankfurter](https://frankfurter.dev/) reference quote on entry or a manual SGD-per-unit rate. Rates can differ from a bank's charge. The saved rate is fixed. Unsupported pairs and outdated or missing quotes require manual input.
- Amounts use currency-specific minor units, integer conversion and largest-remainder allocation. Settlement maximizes disjoint zero-sum groups with subset dynamic programming. Trips support 16 travellers including unclaimed active invites. This keeps the exact search bounded.
- Pending payments reserve a transfer in the plan. Only confirmed payments change net balances. Simplification may pair you with another traveller who did not share the original bill.
- Recurring expenses post when a member loads their trips, on Singapore calendar dates. This keeps summaries current even when a different trip is open. Each occurrence uses the originally agreed rate. A series allows up to 366 repeats. Stopping leaves posted entries intact.

## Saved data and offline use

The hosted service saves expeditions, trips, memberships, budgets and ledger entries in its D1 database. Sign in with the same account to access them on another device. Each traveller needs a separate account and a one-time invitation. Private images use R2 storage. The browser removes photo metadata and resizes the banner source to at most 2,400 px on its longest side. Only the trip organiser or the owner of a private expedition can reopen the respective source. Other trip members receive a separate 1,800 × 600 px JPEG for the trip.

- Scan a clear English receipt using on-device [Tesseract.js](https://github.com/naptha/tesseract.js). Review the total, rows and assigned travellers. The selected receipt uploads on save. JPEG, PNG and WebP are accepted up to 5 MB.
- **Expenses → Import transactions from CSV** reads a local CSV up to 1 MB. Choose rows individually and review the sign, currency and split. The source file stays in the browser. Supported columns include Date (YYYY-MM-DD), Description or Merchant, Amount (decimal point) and optional Currency. Mark refunds explicitly. **Reports → Export CSV** downloads your visible ledger.
- With a signed-in trip open, new offline purchases without files can queue in memory. Use a manual exchange rate. Keep the tab open until it syncs. Closing or reloading can lose queued drafts. The app does not cache private ledgers on disk for offline sign-in.

## Local development

Use Node 24 and npm. The app runs React with Vinext on a Cloudflare Worker. Cloudflare D1 stores the ledger and R2 stores private receipts, profile pictures and trip images. Sites supplies the production sign-in boundary.

```sh
npm ci
npm run check
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_sleepy_lionheart.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_smiling_reavers.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_free_mariko_yashida.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_lethal_mephistopheles.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0004_nervous_hellcat.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0005_secret_shocker.sql
npm run dev
```

The six migration commands together are for a **new local database only**. On an existing database apply only the outstanding migrations once each in order. The local preview simulates one sign-in on loopback. Its data is separate from production. Never expose a raw Worker that accepts unsigned identity headers from visitors. Deploy through Sites or provide an equivalent trusted identity gateway first.

## Tests and deployment

Start with a failing test for each behavior change. Run `npm test` for the ledger, permissions, currency, report and receipt tests. `npm run check` additionally type-checks, builds and tests the production Worker with three synthetic identities, temporary D1 and R2. The Worker test has no live user data or payment side effects.

Schema lives in [db/schema.ts](db/schema.ts). Generate new schema-only migrations with `npm run db:generate` and commit SQL and metadata together. Keep published migrations immutable. [The manifest](.openai/hosting.json) identifies this deployment. Use a separate project ID for a fork. Publishing through Sites applies pending hosted migrations. Pushing to GitHub alone does not deploy.

[Geist](https://github.com/vercel/geist-font) uses the [SIL Open Font License](public/geist-OFL.txt). OCR assets and license notices are prepared from pinned packages at build time.
