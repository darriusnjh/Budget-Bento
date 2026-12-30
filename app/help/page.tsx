import type { Metadata } from "next"
import {
  ArrowLeftRight,
  Compass,
  MapPin,
  ReceiptText,
  ScanLine,
  Settings2,
  Trash2,
  UsersRound,
  Wallet,
} from "lucide-react"
import { ThemeSwitch } from "../access"
import { ReplayTour } from "../guide"
import { Logo } from "../ui"
import "./help.css"

export const metadata: Metadata = {
  title: "Budget Bento Help",
  description: "Learn how to plan a trip, manage budgets, share bills and settle up with fellow travellers.",
}

const topics = [
  {
    id: "trips",
    title: "Get started",
    icon: Compass,
    body: (
      <>
        <h3>Create or join your first trip</h3>
        <ol>
          <li>
            Sign in with ChatGPT. Each traveller needs their own account. Use the same account on another
            device to see your saved trips.
          </li>
          <li>
            To organise a trip, give it a name, choose a default spending currency and enter your own budget
            in SGD. Dates and a budget are optional. Choose <b>Create trip</b>.
          </li>
          <li>
            If a friend is organising, open their invitation and finish signing in in the same tab. Check your
            display name, choose your own budget and select <b>Join trip</b>. You can also paste the link
            under <b>Have an invite? Join a trip</b>.
          </li>
        </ol>
        <h3>Invite a friend</h3>
        <p>
          As the organiser, open <b>Travellers</b>, choose <b>Create invite link</b> and copy the link. Send a
          different link privately to each person. Each works once and expires after seven days. Use{" "}
          <b>Revoke</b> to cancel a link you haven’t used.
        </p>
        <p>
          If a link fails, check whether you’re already in the trip under <b>Switch trip</b>. Otherwise ask
          for a fresh link. A trip has room for 16 people, counting unused invitations that are still valid.
        </p>
        <h3>Find your way around</h3>
        <p>
          On a computer, use the sidebar. On a phone, the bottom bar has <b>Overview</b>, <b>Expenses</b>,{" "}
          <b>Settle up</b> and the <b>+</b> button. Open <b>More</b> for the other sections. Use{" "}
          <b>Switch trip</b> to move between trips, start another or join a group.
        </p>
      </>
    ),
  },
  {
    id: "budgets",
    title: "Budgets & expeditions",
    icon: Wallet,
    body: (
      <>
        <p>
          In <b>Overview</b>, select <b>My trip budget</b> to set or change your private spending limit in
          Singapore dollars. Leave the amount blank for no limit. Your share counts even if a friend pays
          first.
        </p>
        <div className="helpExample">
          <b>How a S$60 dinner affects you</b>
          <p>Three people split dinner equally. With a S$200 budget you have S$180 left either way.</p>
          <dl>
            <div>
              <dt>You paid the full bill</dt>
              <dd>You’re owed S$40</dd>
            </div>
            <div>
              <dt>A friend paid the full bill</dt>
              <dd>You owe S$20</dd>
            </div>
          </dl>
          <p>Paying back the S$20 clears the debt. Your budget stays at S$180.</p>
        </div>
        <h3>Group several trips under one budget</h3>
        <ol>
          <li>
            Choose <b>Expeditions</b>, then <b>New expedition</b>. Name the group, for example “Semester
            abroad”, and enter an overall SGD limit.
          </li>
          <li>
            Tick the trips you want to include. Check any <b>Move from</b> labels before saving. A trip can
            belong to one of your expeditions at a time.
          </li>
          <li>
            Open the expedition for a breakdown of your spending by trip. Use <b>Edit expedition</b> to move
            trips, change the banner or update the limit.
          </li>
        </ol>
        <p>
          Your grouping is private. Each traveller can organise the same trips differently. The overall limit
          is independent of the trip limits. Payments stay in their original trips.
        </p>
      </>
    ),
  },
  {
    id: "itinerary",
    title: "Stops & outings",
    icon: MapPin,
    body: (
      <>
        <p>
          Use a stop for a place and an outing for an activity there. For a trip to Spain, you might put a
          museum outing under a Madrid stop and file tickets under the outing.
        </p>
        <ol>
          <li>
            Open <b>Itinerary</b> and choose <b>Add stop</b>. Name it and set <b>Who can see this?</b> to
            everyone, only you or selected travellers.
          </li>
          <li>
            Expand the stop and choose <b>Add outing</b>. An outing can have a smaller audience than its
            parent stop.
          </li>
          <li>
            Choose <b>Add expense</b> inside either location, or choose <b>Stop or outing</b> when entering a
            bill.
          </li>
        </ol>
        <p>
          Use <b>Edit</b> on an item you created to change its name or audience. Hiding a stop also hides its
          outings. A participant without access to the location still sees their bill under{" "}
          <b>Trip essentials</b>.
        </p>
      </>
    ),
  },
  {
    id: "expenses",
    title: "Add an expense",
    icon: ReceiptText,
    body: (
      <>
        <ol>
          <li>
            Open your trip and select <b>Add expense</b>. On a phone, tap <b>+</b> from <b>Overview</b>. On
            the Expeditions screen, that button starts a new trip.
          </li>
          <li>
            Enter a description, the full amount and the currency you paid in. Check the category and date.
          </li>
          <li>
            Choose <b>Paid by</b>. If several people paid, choose <b>Multiple people</b> and enter each
            contribution in the original currency. Together they must cover the total.
          </li>
          <li>
            Pick a method under <b>Split by</b>. Under <b>Split between</b>, select everyone who owes a share.
            Check <b>Your budget share</b> before you choose <b>Save expense</b>.
          </li>
        </ol>
        <h3>Convert a foreign purchase to SGD</h3>
        <p>
          Choose <b>Live rate</b> to use the latest dated Frankfurter quote. To use a bank or card rate,
          select <b>My rate</b> and enter the SGD value of one foreign currency unit. For example, at S$1.45
          per euro, enter <b>1.45</b> for a €20 purchase worth S$29.
        </p>
        <p>
          If a quote is unavailable, retry or use your own rate. Saved expenses retain their rate until you
          change it.
        </p>
        <h3>Refunds and repeat expenses</h3>
        <p>
          Expand <b>Notes, receipts, refunds &amp; repeats</b>. For a refund, enter a positive amount, tick{" "}
          <b>This is a refund</b> and choose who received the money. The refund reduces the selected
          travellers’ spending.
        </p>
        <p>
          For a recurring bill, choose a frequency and end date when you first save it. Due entries appear
          when a traveller loads their trips, using Singapore dates and the saved rate. Use{" "}
          <b>Stop repeats</b> on the original bill to end the series. Already posted entries stay separate.
        </p>
      </>
    ),
  },
  {
    id: "splits",
    title: "Splits & privacy",
    icon: UsersRound,
    body: (
      <>
        <h3>Choose a split method</h3>
        <ul>
          <li>
            <b>Equal shares</b> divides the total evenly. Choose <b>Only me</b> for a personal purchase.
          </li>
          <li>
            <b>Exact amounts</b> must add up to the original bill. <b>Percentages</b> must total 100%.
          </li>
          <li>
            <b>Share weights</b> uses ratios. Give one person 2 shares and another 1 for a two-thirds and
            one-third split.
          </li>
          <li>
            <b>Equal + extras</b> accounts for individual extras before splitting the remainder equally.
          </li>
          <li>
            <b>Bill items</b> lets you assign each line to one or more people. Include tax, tips or discounts
            in the bill total. The difference is distributed in proportion to item shares.
          </li>
        </ul>
        <h3>Change who shares an existing expense</h3>
        <p>
          Open a bill you created in <b>Expenses</b>, choose <b>Edit</b> and change <b>Paid by</b> or{" "}
          <b>Split between</b>. Update any amounts, weights or items for the new group. Check the access
          notice and choose <b>Save changes</b>. You must remain a payer or participant.
        </p>
        <p>
          Only payers and people in the split can open the expense. Organisers have the same rule. New
          participants see the current notes and receipt. Comments are visible only if you were involved when
          they were written and still have access. Removing someone from the split leaves them access if they
          paid.
        </p>
        <p>
          For a regular group, choose <b>Remember this split for this trip</b> under the extra options. This
          works with equal shares, percentages and share weights.
        </p>
      </>
    ),
  },
  {
    id: "receipts",
    title: "Receipts & reports",
    icon: ScanLine,
    body: (
      <>
        <h3>Scan a receipt</h3>
        <ol>
          <li>
            In the expense form, expand <b>Notes, receipts, refunds &amp; repeats</b>. Choose a clear JPEG,
            PNG or WebP image up to 5 MB.
          </li>
          <li>
            Select <b>Scan receipt</b>. English text recognition runs on your device. Use the suggested total
            or item lines, then check the currency, total and names on each item.
          </li>
          <li>
            Save the expense to attach the receipt. Open the saved bill and choose <b>Open receipt</b> to view
            it. If scanning misses a line, type the amount yourself.
          </li>
        </ol>
        <h3>Find a purchase or import transactions</h3>
        <p>
          In <b>Expenses</b>, search the description or notes. Filter by date, category, place or traveller.
          If something is missing, check the selected trip, clear the filters and check who is involved.
        </p>
        <p>
          Open <b>Import transactions from CSV</b> to review a local file up to 1 MB. Use columns Date
          (YYYY-MM-DD), Description or Merchant, Amount and optional Currency. Review each purchase and mark
          refunds yourself. The file stays on your device.
        </p>
        <h3>Review and export</h3>
        <p>
          <b>Reports</b> shows your shares, what you paid, spending by category and daily totals. Choose{" "}
          <b>Export CSV</b> to download the entries you can see. <b>Activity</b> lists recent changes, payment
          requests and comments.
        </p>
        <h3>When you’re offline</h3>
        <p>
          If a trip is already open, queue new purchases without attachments and use your own exchange rate.
          Keep the tab open until it syncs. Closing or refreshing can discard unsynced entries.
        </p>
      </>
    ),
  },
  {
    id: "settle",
    title: "Settle up",
    icon: ArrowLeftRight,
    body: (
      <>
        <p>
          Check <b>My balance</b> for how much you owe or are owed. Under <b>Settle up</b>, <b>Auto settle</b>{" "}
          calculates a plan with the fewest transfers for the trip. You only see your part. A suggested
          recipient may be someone you didn’t share a bill with.
        </p>
        <h3>If you owe money</h3>
        <ol>
          <li>
            Check the recipient and amount. Send the money outside Budget Bento. The app never transfers
            funds.
          </li>
          <li>
            Select <b>Record payment</b> and confirm the SGD amount. If there’s already a matching request,
            open it and choose <b>I sent the money</b>.
          </li>
          <li>
            Wait for the recipient to confirm. Pending transfers are reserved in the plan so you don’t pay
            twice.
          </li>
        </ol>
        <h3>If someone owes you</h3>
        <p>
          Use <b>Request payment</b> to send an in-app request. You can include your PayPal.Me username. When
          funds arrive, open the pending entry in <b>Payments &amp; requests</b> and choose{" "}
          <b>Confirm I received</b>. Only confirmed payments change the balance.
        </p>
      </>
    ),
  },
  {
    id: "settings",
    title: "Photos & settings",
    icon: Settings2,
    body: (
      <>
        <p>
          <b>My profile</b> opens from your avatar or <b>Travellers</b>. Choose a JPEG, PNG or WebP photo up
          to 12 MB and check the square preview. The picture follows your account across trips.
        </p>
        <p>
          Organisers can open <b>Trip settings</b> to rename a trip, change its default currency or choose a
          shared banner. For your private expedition, use <b>Edit expedition</b>.
        </p>
        <p>
          Choose a preset or <b>Upload photo</b>. Drag the picture or use the sliders to set the crop and
          zoom. Save the changes. Use <b>Adjust crop</b> to reframe it later.
        </p>
        <p>
          Use the sun or moon icon to switch between light and dark mode. Your browser remembers the theme.
        </p>
      </>
    ),
  },
  {
    id: "recovery",
    title: "Delete & restore",
    icon: Trash2,
    body: (
      <>
        <h3>Expenses</h3>
        <p>
          Open an expense you created and choose <b>Delete</b>. Its shares leave budgets and balances. To undo
          this, open the deleted bill in <b>Activity</b> and choose <b>Restore</b>.
        </p>
        <h3>Trips</h3>
        <p>
          Only the organiser can choose <b>Delete trip</b> in <b>Trip settings</b>. This hides the trip for
          everyone, pauses repeats, removes spending from expedition totals and cancels unused invites.
        </p>
        <p>
          Open <b>Switch trip</b>, then <b>Deleted trips</b> and <b>Restore</b>. If no active trips remain,
          find <b>Deleted trips</b> on the welcome screen. Bills and balances return, due repeats catch up and
          existing travellers regain access. Send fresh links to anyone who hadn’t joined.
        </p>
        <h3>Expeditions, stops and outings</h3>
        <p>
          These deletions are permanent. <b>Delete expedition</b> in <b>Edit expedition</b> removes the
          grouping, banner and overall budget. The trips and their bills stay intact.
        </p>
        <p>
          In <b>Itinerary</b>, expand a stop or outing you created, choose <b>Edit</b> and select its delete
          action. Deleting a stop also removes all its outings. Bills move to <b>Trip essentials</b> with the
          same participants and balances.
        </p>
      </>
    ),
  },
]

export default function HelpPage() {
  return (
    <main className="helpPage" id="top">
      <header className="helpHeader">
        <a href="/" aria-label="Budget Bento home">
          <Logo />
        </a>
        <ThemeSwitch />
        <a className="outline" href="/">
          Back to app
        </a>
      </header>
      <div className="helpIntro">
        <div>
          <h1>Budget Bento Help</h1>
          <p>Plan your trip, share expenses and settle up with friends.</p>
        </div>
        <ReplayTour />
      </div>
      <div className="helpLayout">
        <nav className="helpTopics" aria-label="Help topics">
          <h2>In this guide</h2>
          {topics.map(({ id, title, icon: Icon }) => (
            <a key={id} href={"#" + id}>
              <Icon aria-hidden />
              {title}
            </a>
          ))}
        </nav>
        <article className="helpArticle">
          {topics.map(({ id, title, body, icon: Icon }) => (
            <section key={id} id={id} aria-labelledby={id + "-heading"}>
              <h2 id={id + "-heading"}>
                <Icon aria-hidden size={23} />
                {title}
              </h2>
              {body}
              <a href="#top" className="backToTopics">
                Back to topics
              </a>
            </section>
          ))}
        </article>
      </div>
    </main>
  )
}
