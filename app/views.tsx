"use client"
import { useState } from "react"
import {
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Download,
  Landmark,
  ImageIcon,
  LockKeyhole,
  UsersRound,
  MapPin,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Ticket,
  Wallet,
  WalletCards,
} from "lucide-react"
import {
  categories,
  tripBanner,
  type Expedition,
  type Group,
  type Expense,
  type Payment,
  type Entry,
  type Category,
} from "@/lib/model"
import { csv, byCategory, transactions, type Transaction } from "@/lib/report"
import { isPhoto } from "@/lib/banner"
import { ThemeSwitch } from "./access"
import {
  Avatar,
  bannerUrl,
  CategoryIcon,
  Empty,
  colors,
  groupName,
  money,
  person,
  shortDate,
  TripThumb,
  tripDates,
  useApp,
} from "./ui"

const active = (rows: Entry[]) => rows.filter((e): e is Expense => !e.deleted && e.kind === "expense")

function BudgetTrack({ spent, budget }: { spent: number; budget: number }) {
  const used = Math.max(0, Math.min(100, (spent / budget) * 100))
  return (
    <span
      className="track"
      role="meter"
      aria-label="Budget used"
      aria-valuemin={0}
      aria-valuenow={Math.round(used)}
      aria-valuemax={100}
    >
      <span style={{ width: used + "%", background: spent > budget ? "#bd4131" : undefined }} />
    </span>
  )
}

function Budget({ expedition }: { expedition?: Expedition }) {
  const { s, open } = useApp()
  const { budget: limit, spent } = expedition ?? s.trip
  const remaining = limit - spent
  const banner = expedition ? (expedition.banner ?? "alpine") : tripBanner(s.trip)
  const photo = isPhoto(banner)
  return (
    <section className={"budget " + (photo ? "customPhoto" : banner)}>
      {photo && <img alt="" className="bannerPhoto" src={bannerUrl(expedition ?? s.trip)} />}
      {!expedition && s.trip.owner === s.me.id && (
        <button
          type="button"
          className="icon changeBanner"
          aria-label="Change trip banner"
          title="Change trip banner"
          onClick={() => open("Trip settings")}
        >
          <ImageIcon size={17} />
        </button>
      )}
      <div className="budgetText">
        {expedition ? (
          <span className="inline budgetLabel">
            <Wallet size={18} /> My expedition budget
          </span>
        ) : (
          <button className="inline budgetLabel" onClick={() => open("My budget")}>
            <Wallet size={18} /> My trip budget <Pencil size={15} />
          </button>
        )}
        {limit > 0 ? (
          <>
            <div className="big">
              <strong>{money(Math.abs(remaining))}</strong>
              <span>{remaining < 0 ? "over budget" : "left"}</span>
            </div>
            <BudgetTrack spent={spent} budget={limit} />
            <div className="between budgetLabels">
              <span>
                <b>{money(spent)}</b> spent
              </span>
              <span>of {money(limit)}</span>
            </div>
          </>
        ) : (
          <>
            <div className="big">
              <strong>{money(spent)}</strong>
              <span>spent</span>
            </div>
            {expedition ? (
              <span className="budgetLabels">No spending limit</span>
            ) : (
              <button className="outline" onClick={() => open("My budget")}>
                Set a budget
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}

export function Expeditions() {
  const { s, expedition, open, go, selectTrip } = useApp()
  const trips = expedition ? s.trips.filter((t) => t.expedition === expedition.id) : s.trips
  const allocated = trips.reduce((sum, t) => sum + t.budget, 0)
  const create = (
    <button className="primary" onClick={() => open("New expedition")}>
      <Plus size={18} />
      New expedition
    </button>
  )
  return (
    <>
      <header className="top expeditionHeader">
        <div>
          <h1>Expeditions</h1>
          <div className="meta">
            <span>
              <LockKeyhole size={15} />
              Private to you
            </span>
          </div>
        </div>
        <div className="actions">
          <ThemeSwitch />
          {expedition && create}
        </div>
      </header>
      {expedition ? (
        <>
          <div className="between expeditionTitle">
            {s.expeditions.length > 1 ? (
              <select
                aria-label="Choose expedition"
                value={expedition.id}
                onChange={(ev) => go("Expeditions", ev.target.value)}
              >
                {s.expeditions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            ) : (
              <h2>{expedition.name}</h2>
            )}
            <button className="text" onClick={() => open("Edit expedition", { id: expedition.id })}>
              <Pencil size={15} />
              Edit expedition
            </button>
          </div>
          <Budget expedition={expedition} />
        </>
      ) : (
        <section className="budget alpine">
          <div className="budgetText expeditionIntro">
            <h2>One budget for several trips</h2>
            <p>Group your trips and see how much of your overall budget you’ve spent.</p>
            {create}
          </div>
        </section>
      )}
      <section className="panel tripList">
        <div className="between">
          <div>
            <h2>{expedition ? "Trip breakdown" : "Your trips"}</h2>
            <p>
              {trips.length} {trips.length === 1 ? "trip" : "trips"}
              {allocated > 0 && " · " + money(allocated) + " in trip budgets"}
            </p>
          </div>
          {expedition && (
            <button className="text" onClick={() => open("New trip")}>
              <Plus size={17} />
              New trip
            </button>
          )}
        </div>
        {!trips.length && expedition && (
          <Empty>
            <h3>No trips yet</h3>
            <p>Use Edit expedition to include trips you’ve already created or joined.</p>
          </Empty>
        )}
        {trips.map((t) => {
          const left = t.budget - t.spent
          return (
            <button key={t.id} className="tripSummary" onClick={() => selectTrip(t.id)}>
              <TripThumb trip={t} />
              <span className="tripName">
                <b>{t.name}</b>
                <small>{tripDates(t) || t.currency}</small>
              </span>
              <span className="tripUsage">
                <span>
                  <b>{money(t.spent)}</b> spent{t.budget ? " of " + money(t.budget) : ""}
                </span>
                {t.budget > 0 && <BudgetTrack spent={t.spent} budget={t.budget} />}
              </span>
              <b className={!t.budget ? "" : left < 0 ? "red" : "green"}>
                {t.budget ? money(Math.abs(left)) + (left < 0 ? " over" : " left") : "No limit"}
              </b>
            </button>
          )
        })}
      </section>
    </>
  )
}

function ExpenseRow({ e }: { e: Expense }) {
  const { s, open } = useApp()
  const d = e.draft,
    share = e.shares[s.me.id] || 0,
    paid = e.payers[s.me.id] || 0
  const payer = Object.keys(e.payers)
  const who = payer.length > 1 ? "Multiple payers" : person(s, payer[0]) + (d.refund ? " received" : " paid")
  const difference = paid - share
  return (
    <button className="expenseRow" onClick={() => open("Expense details", { id: e.id })}>
      <CategoryIcon name={d.category} />
      <span className="rowTitle">
        <b>{d.title}</b>
        <small>
          {shortDate(e.date)} · {who} {money(Math.abs(e.total))}
        </small>
      </span>
      <span className="value">
        <b>{money(share)}</b>
        <small className={difference > 0 ? "green" : difference < 0 ? "red" : ""}>
          {difference > 0
            ? "Lent " + money(difference)
            : difference < 0
              ? "Borrowed " + money(-difference)
              : d.refund
                ? "Refund"
                : d.people.length === 1
                  ? "Personal"
                  : "Even"}
        </small>
      </span>
      <ChevronRight className="rowEnd" size={16} />
    </button>
  )
}

function BalanceCard() {
  const { s, go, tab, open } = useApp()
  const amount = s.net,
    pending = s.entries.filter(
      (e) => e.kind === "payment" && (e.status === "requested" || e.status === "pending"),
    )
  return (
    <section className="panel balance">
      <div className="between">
        <h2>My balance</h2>
        {tab !== "Settle up" && (
          <button className="text" onClick={() => go("Settle up")}>
            Settle up
          </button>
        )}
      </div>
      <div className="balanceValue">
        <span className={"symbol " + (amount < 0 ? "negative" : "")}>
          <ArrowLeftRight size={22} />
        </span>
        <div>
          <small>{amount < 0 ? "You owe" : amount > 0 ? "You’re owed" : "All settled"}</small>
          <strong className={amount < 0 ? "red" : "green"}>{money(Math.abs(amount))}</strong>
        </div>
      </div>
      {pending.length > 0 && tab !== "Settle up" && (
        <button className="text" onClick={() => go("Settle up")}>
          {pending.length} awaiting action
        </button>
      )}
      {tab === "Settle up" && (
        <div className="actions">
          <button className="outline" disabled={s.members.length < 2} onClick={() => open("Record payment")}>
            Record payment
          </button>
          <button className="outline" disabled={s.members.length < 2} onClick={() => open("Request payment")}>
            Request payment
          </button>
        </div>
      )}
    </section>
  )
}

function Spending({ full = false }: { full?: boolean }) {
  const { s, go } = useApp()
  const stats = Object.entries(byCategory(s.entries, s.me.id))
    .filter(([, n]) => n !== 0)
    .sort((a, b) => b[1] - a[1])
  const positive = stats.reduce((a, [, n]) => a + Math.max(0, n), 0)
  let pos = 0
  const slices = stats
    .filter(([, v]) => v > 0)
    .map(([c, n]) => {
      const start = pos
      pos += (n / positive) * 100
      return colors[c] + " " + start + "% " + pos + "%"
    })
  return (
    <section className={"panel spending" + (full ? " full" : "")}>
      <div className="between">
        <h2>My spending</h2>
        {!full && (
          <button className="text" onClick={() => go("Reports")}>
            Details
          </button>
        )}
      </div>
      {stats.length ? (
        <div className="chart">
          <div
            className="ring"
            aria-hidden
            style={{
              background: slices.length ? "conic-gradient(" + slices.join(",") + ")" : "var(--subtle)",
            }}
          >
            <div>
              <WalletCards size={26} />
            </div>
          </div>
          <div className="legend">
            {stats.map(([key, n]) => (
              <div key={key}>
                <span>
                  <i style={{ background: colors[key] }} />
                  {key}
                </span>
                <b>{money(n)}</b>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty>Your shares will appear here by category.</Empty>
      )}
      {stats.some(([, n]) => n < 0) && <small>The ring shows positive category totals only.</small>}
    </section>
  )
}

function Recent() {
  const { s, go, open } = useApp()
  const rows = active(s.entries)
  return (
    <section className="panel recent">
      <div className="between">
        <h2>Recent expenses</h2>
        <button className="text" onClick={() => go("Expenses")}>
          View all
        </button>
      </div>
      {rows.slice(0, 6).map((e) => (
        <ExpenseRow key={e.id} e={e} />
      ))}
      {!rows.length && (
        <Empty>
          <ReceiptText />
          <h3>Your first expense</h3>
          <p>Add a purchase for yourself or split a bill with your travel group.</p>
          <button className="outline" onClick={() => open("Add expense")}>
            Add expense
          </button>
        </Empty>
      )}
    </section>
  )
}

export function Overview() {
  return (
    <>
      <Budget />
      <div className="overviewGrid">
        <Recent />
        <div className="stack">
          <BalanceCard />
          <Spending />
        </div>
      </div>
    </>
  )
}
function Import() {
  const { s, open } = useApp()
  const [rows, set] = useState<Transaction[]>([]),
    [error, fail] = useState("")
  async function select(file?: File) {
    set([])
    fail("")
    if (!file) return
    try {
      if (file.size > 1_000_000) throw Error("Use a CSV file up to 1 MB.")
      set(transactions(await file.text()))
    } catch (e) {
      fail((e as Error).message)
    }
  }
  return (
    <details className="import">
      <summary>Import transactions from CSV</summary>
      <div className="form">
        <p>
          Use Date (YYYY-MM-DD), Description, Amount and optional Currency columns. The file stays here.
          Choose a transaction to review before saving.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="Transaction file"
          onChange={(e) => select(e.target.files?.[0])}
        />
        {error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
        {!!rows.length && (
          <div className="transactions">
            {rows.map((r, i) => {
              const currency = r.currency || s.trip.currency
              const exists = s.entries.some(
                (e) =>
                  e.kind === "expense" &&
                  !e.deleted &&
                  e.date === r.date &&
                  e.draft.title === r.title &&
                  e.draft.currency === currency &&
                  Number(e.draft.amount) === Number(r.amount),
              )
              return (
                <button key={i} className="personRow" onClick={() => open("Add expense", { transaction: r })}>
                  <span>
                    {r.title}
                    <small>
                      {r.date}
                      {exists ? " · Possible duplicate" : ""}
                    </small>
                  </span>
                  <b>
                    {r.negative ? "−" : ""}
                    {r.amount} {currency}
                  </b>
                  <ChevronRight size={16} />
                </button>
              )
            })}
          </div>
        )}
      </div>
    </details>
  )
}
export function Expenses() {
  const { s } = useApp()
  const [q, set] = useState(""),
    [cat, category] = useState(""),
    [group, choose] = useState(""),
    [who, member] = useState(""),
    [since, start] = useState(""),
    [until, end] = useState("")
  const rows = active(s.entries).filter((e) => {
    const d = e.draft
    return (
      (!cat || cat === d.category) &&
      (!group || d.group === group || s.groups.some((g) => g.id === d.group && g.parent === group)) &&
      (!who || who in e.shares || who in e.payers) &&
      (!since || d.date >= since) &&
      (!until || d.date <= until) &&
      [d.title, d.note, d.currency, d.category, groupName(s, d.group), d.amount]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim())
    )
  })
  return (
    <section className="panel">
      <div className="filters">
        <label className="search">
          <Search size={18} />
          <input
            type="search"
            aria-label="Search expenses"
            placeholder="Search expenses"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <select aria-label="Category filter" value={cat} onChange={(e) => category(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Itinerary filter" value={group} onChange={(e) => choose(e.target.value)}>
          <option value="">Entire trip</option>
          {s.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {groupName(s, g.id)}
            </option>
          ))}
        </select>
        <select aria-label="Traveller filter" value={who} onChange={(e) => member(e.target.value)}>
          <option value="">All travellers</option>
          {s.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <label>
          From
          <input type="date" value={since} onChange={(e) => start(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={until} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      <Import />
      <div className="between subhead">
        <span>{rows.length} expenses</span>
        <span>My share · {money(rows.reduce((n, e) => n + (e.shares[s.me.id] || 0), 0))}</span>
      </div>
      {rows.map((e) => (
        <ExpenseRow key={e.id} e={e} />
      ))}
      {!rows.length && <Empty>No matching expenses.</Empty>}
    </section>
  )
}
export function Itinerary() {
  const { s, open } = useApp()
  const rows = active(s.entries)
  const stops = s.groups.filter((x) => !x.parent)
  function section(group?: Group, stop?: Group) {
    const id = group?.id ?? "",
      name = group?.name ?? "Trip essentials",
      nested = !!stop
    const audience = group?.audience ?? stop?.audience
    const visible = audience?.filter((p) => !stop?.audience || stop.audience.includes(p))
    const children = s.groups.filter((x) => id && x.parent === id)
    const items = rows.filter((e) => e.draft.group === id)
    const sum = rows
      .filter((e) => e.draft.group === id || children.some((g) => g.id === e.draft.group))
      .reduce((v, e) => v + (e.shares[s.me.id] ?? 0), 0)
    return (
      <details className={nested ? "outing" : "panel stop"} key={id} open={!nested}>
        <summary>
          {nested ? <Ticket size={17} /> : <MapPin size={19} />}
          <b>{name}</b>
          {visible && <LockKeyhole size={15} aria-label="Limited visibility" />}
          <strong>{money(sum)}</strong>
          <ChevronRight size={18} />
        </summary>
        {group && (
          <div className="visibility">
            <small>
              <UsersRound size={15} />
              {visible
                ? visible.length === 1 && visible[0] === s.me.id
                  ? "Only you"
                  : "Visible to " + visible.map((p) => person(s, p, false)).join(", ")
                : "Everyone on the trip"}
            </small>
            {group.creator === s.me.id && (
              <button
                className="text"
                aria-label={"Edit " + name}
                onClick={() => open(nested ? "Edit outing" : "Edit stop", { id })}
              >
                <Pencil size={14} />
                Edit
              </button>
            )}
          </div>
        )}
        {items.map((e) => (
          <ExpenseRow key={e.id} e={e} />
        ))}
        {children.map((g) => section(g, group))}
        <div className="actions">
          {id && !nested && (
            <button className="text" onClick={() => open("Add outing", { group: id })}>
              <Plus size={16} />
              Add outing
            </button>
          )}
          <button className="text" onClick={() => open("Add expense", { group: id })}>
            <Plus size={16} />
            Add expense
          </button>
        </div>
      </details>
    )
  }
  return (
    <div className="stack">
      <div className="between">
        <p>Choose who can see each stop and outing. Totals show your share.</p>
        <button className="outline" onClick={() => open("Add stop")}>
          <Plus size={17} />
          Add stop
        </button>
      </div>
      {stops.map((g) => section(g))}
      {(!stops.length || rows.some((e) => !e.draft.group)) && section()}
    </div>
  )
}
export function Settle() {
  const { s, open } = useApp()
  const payments = s.entries.filter((e): e is Payment => e.kind === "payment")
  return (
    <div className="stack">
      <BalanceCard />
      <section className="panel">
        <h2>Auto settle</h2>
        <p>
          The fewest transfers for the trip, including payments awaiting confirmation. Only your transfers
          appear here. Pay outside the app, then record it.
        </p>
        {s.plan.map((t) => {
          const sent = t.from === s.me.id,
            id = sent ? t.to : t.from
          const request = payments.find(
            (p) => p.status === "requested" && p.from === t.from && p.to === t.to && p.total === t.total,
          )
          return (
            <div className="personRow" key={id}>
              <Avatar member={s.members.find((m) => m.id === id)!} />
              <span>
                {sent ? "You pay " + person(s, id) : person(s, id) + " pays you"}
                <b>{money(t.total)}</b>
              </span>
              <button
                className="outline"
                onClick={() =>
                  request
                    ? open("Payment", { id: request.id })
                    : open(sent ? "Record payment" : "Request payment", { transfer: t })
                }
              >
                {request ? "View request" : sent ? "Record payment" : "Request"}
              </button>
            </div>
          )
        })}
        {!s.plan.length && (
          <Empty>
            <CheckCircle2 />
            No additional transfers needed.
          </Empty>
        )}
      </section>
      {!!payments.length && (
        <section className="panel">
          <h2>Payments & requests</h2>
          {payments.map((e) => (
            <button className="personRow" key={e.id} onClick={() => open("Payment", { id: e.id })}>
              <CircleDollarSign />
              <span>
                {person(s, e.from)} to {person(s, e.to)}
                <small>
                  {shortDate(e.date)} · {e.status}
                </small>
              </span>
              <b>{money(e.total)}</b>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
    </div>
  )
}

export function Reports() {
  const { s } = useApp()
  const rows = active(s.entries)
  const paid = rows.reduce((n, e) => n + (e.payers[s.me.id] || 0), 0)
  const days = Object.entries(
    rows.reduce<Record<string, number>>((a, e) => {
      a[e.date] = (a[e.date] || 0) + (e.shares[s.me.id] || 0)
      return a
    }, {}),
  )
  function download() {
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv(s)], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = s.trip.name + " - Budget Bento.csv"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="stack">
      <div className="panel totals">
        <div>
          <Wallet size={19} />
          My shares<b>{money(s.spent)}</b>
        </div>
        <div>
          <Landmark size={19} />I paid<b>{money(paid)}</b>
        </div>
        <div>
          <CalendarDays size={19} />
          Per spending day<b>{money(Math.round(s.spent / (days.length || 1)))}</b>
        </div>
        <button className="outline" onClick={download}>
          <Download size={17} />
          Export CSV
        </button>
      </div>
      <Spending full />
      <section className="panel">
        <h2>Daily spending</h2>
        {days.map(([day, n]) => (
          <div className="day" key={day}>
            <span>{shortDate(day, true)}</span>
            <div className="track">
              <div style={{ width: (100 * Math.max(0, n)) / Math.max(1, ...days.map((d) => d[1])) + "%" }} />
            </div>
            <b>{money(n)}</b>
          </div>
        ))}
        {!days.length && <Empty>No spending yet.</Empty>}
      </section>
    </div>
  )
}
export function Activity() {
  const { s, open } = useApp()
  const events = s.entries
    .flatMap((e) => e.history.map((h) => ({ h, e })))
    .sort((a, b) => b.h.time - a.h.time)
  return (
    <section className="panel">
      <h2>My activity</h2>
      {events.map(({ h, e }, i) => (
        <button
          key={i}
          className="personRow"
          onClick={() => open(e.kind === "expense" ? "Expense details" : "Payment", { id: e.id })}
        >
          <Avatar member={s.members.find((m) => m.id === h.by)!} />
          <span>
            <b>
              {person(s, h.by)} · {h.action}
            </b>
            {e.kind === "expense" ? e.draft.title : money(e.total)}
            {h.text && " — " + h.text}
            <small>{new Date(h.time).toLocaleString("en-GB", { timeZone: "Asia/Singapore" })} SGT</small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
      {!events.length && <Empty>New expenses and payments will appear here.</Empty>}
    </section>
  )
}
