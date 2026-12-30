"use client"
import { useState, type FormEvent } from "react"
import { Check, Copy, Link2, LockKeyhole, LogIn, Plus, Send, UserPlus } from "lucide-react"
import { banners, tripBanner, type Banner, type Entry } from "@/lib/model"
import ProfileForm from "./profile"
import {
  Avatar,
  CategoryIcon,
  Currency,
  groupName,
  money,
  person,
  shortDate,
  useApp,
  type Dialog,
} from "./ui"
import ExpenseForm from "./expense"

const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget))
}
function BudgetInput({ value = 0 }: { value?: number }) {
  return (
    <label>
      My budget in SGD
      <input
        name="budget"
        inputMode="decimal"
        placeholder="0.00"
        defaultValue={value ? (value / 100).toFixed(2) : ""}
      />
      <small>Private to you. Leave blank for no limit.</small>
    </label>
  )
}
const labels: Record<Banner, string> = {
  japan: "Japan",
  coast: "Coast",
  alpine: "Alps",
  islands: "Islands",
  nordic: "Aurora",
  singapore: "Singapore",
  paris: "Paris",
  dunes: "Dunes",
}

export function TripForm({
  mode,
  code,
}: {
  mode: "New trip" | "Join trip" | "Trip settings"
  code?: string
}) {
  const { display, s, save, busy } = useApp()
  const editing = mode === "Trip settings",
    joining = mode === "Join trip",
    trip = editing ? s.trip : undefined
  const [currency, set] = useState(trip?.currency ?? "SGD")
  const [banner, setBanner] = useState(trip?.banner ?? null)
  function submit(e: FormEvent<HTMLFormElement>) {
    const data = fields(e)
    save({
      ...data,
      banner,
      action: editing ? "settings" : joining ? "join" : "create",
      budget: data.budget || "0",
      code: String(data.code || "")
        .trim()
        .split("#join=")
        .pop(),
    })
  }
  return (
    <form className="form" onSubmit={submit}>
      {joining ? (
        <label>
          Invite link or code
          <input required name="code" defaultValue={code} placeholder="Paste your private link" />
        </label>
      ) : (
        <>
          <label>
            Trip name
            <input
              name="name"
              placeholder="e.g. Spring in Spain"
              required
              maxLength={60}
              defaultValue={trip?.name}
            />
          </label>
          <div className="pair">
            <label>
              Start date
              <input name="start" type="date" defaultValue={trip?.start} />
            </label>
            <label>
              End date
              <input name="end" type="date" defaultValue={trip?.end} />
            </label>
          </div>
          <label>
            Default spending currency
            <Currency value={currency} change={set} />
          </label>
          <fieldset>
            <legend>Trip banner</legend>
            <div className="bannerPicker">
              {[null, ...banners].map((b) => (
                <button
                  key={b ?? "auto"}
                  type="button"
                  aria-pressed={banner === b}
                  onClick={() => setBanner(b)}
                >
                  <span className={b ?? "autoBanner"}>{banner === b && <Check size={16} />}</span>
                  {b ? labels[b] : "Auto"}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}
      {!editing && (
        <>
          <label>
            Your name on this trip
            <input
              required
              maxLength={30}
              name="display"
              defaultValue={display}
              placeholder="What friends call you"
            />
          </label>
          <BudgetInput />
        </>
      )}
      <button className="primary" disabled={busy}>
        {editing ? "Save changes" : joining ? "Join trip" : "Create trip"}
      </button>
    </form>
  )
}
function GroupForm({ dialog }: { dialog: Dialog }) {
  const { s, save, busy } = useApp()
  const group = s.groups.find((g) => g.id === dialog.id)
  const parent = group?.parent ?? dialog.group ?? ""
  const stop = s.groups.find((g) => g.id === parent)
  const people = s.members.filter((m) => !stop?.audience || stop.audience.includes(m.id))
  const me = s.me.id
  const [scope, setScope] = useState(
    !group?.audience ? "all" : group.audience.length === 1 || people.length === 1 ? "me" : "some",
  )
  const [selected, select] = useState(
    people.filter((m) => group?.audience?.includes(m.id) || m.id === me).map((m) => m.id),
  )
  function submit(ev: FormEvent<HTMLFormElement>) {
    const audience = scope === "all" ? null : scope === "me" ? [me] : selected
    save({ action: "group", id: group?.id, version: group?.version, name: fields(ev).name, parent, audience })
  }
  return (
    <form className="form" onSubmit={submit}>
      <label>
        {parent ? "Outing" : "Stop"} name
        <input
          name="name"
          maxLength={60}
          required
          defaultValue={group?.name}
          placeholder={parent ? "e.g. Museum day" : "e.g. Barcelona"}
        />
      </label>
      <label>
        Who can see this?
        <select value={scope} onChange={(ev) => setScope(ev.target.value)}>
          <option value="all">{parent ? "Everyone who can see the stop" : "Everyone on the trip"}</option>
          <option value="me">Only me</option>
          <option value="some" disabled={people.length === 1}>
            Choose travellers
          </option>
        </select>
      </label>
      {scope === "some" && (
        <fieldset>
          <legend>Visible to</legend>
          {people.map((m) => (
            <label key={m.id} className="check">
              <input
                type="checkbox"
                checked={selected.includes(m.id)}
                disabled={m.id === me}
                onChange={(ev) =>
                  select(ev.target.checked ? [...selected, m.id] : selected.filter((id) => id !== m.id))
                }
              />
              <Avatar member={m} />
              {person(s, m.id)}
            </label>
          ))}
        </fieldset>
      )}
      <small>
        {parent
          ? "Only people who can see " + stop?.name + " can see this outing."
          : "Hiding a stop also hides its outings. Outings set to everyone follow this audience."}{" "}
        Bills stay visible to their participants.
      </small>
      <button className="primary" disabled={busy || (scope === "some" && selected.length < 2)}>
        {group ? "Save changes" : dialog.title}
      </button>
    </form>
  )
}

function Travellers() {
  const { s, guest, save, busy, invite, open } = useApp()
  const [copied, copy] = useState(false)
  return (
    <div className="form">
      <p>Each stop and outing has its own audience. Only participants can see a bill or its receipt.</p>
      <div>
        {s.members.map((m) => (
          <div className="personRow" key={m.id}>
            <Avatar member={m} />
            <span>
              {m.name}
              {m.id === s.me.id ? " (you)" : ""}
            </span>
            {m.id === s.trip.owner && <small>Organiser</small>}
            {m.id === s.me.id && (
              <button className="text" onClick={() => open("My profile")}>
                My profile
              </button>
            )}
          </div>
        ))}
      </div>
      {s.me.id === s.trip.owner ? (
        <>
          <button
            className="outline"
            disabled={busy}
            onClick={() => {
              copy(false)
              if (guest) open("Sign in")
              else save({ action: "invite" })
            }}
          >
            <UserPlus size={17} />
            Create invite link
          </button>
          <small>Each link admits one person and expires in 7 days. Share privately.</small>
          {invite && (
            <>
              <label>
                Single-use link
                <input value={invite} readOnly onFocus={(e) => e.target.select()} />
              </label>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(invite)
                    copy(true)
                  } catch {
                    copy(false)
                  }
                }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Copied" : "Copy link"}
              </button>
            </>
          )}
          {s.invites.map((i, n) => (
            <div key={i.id} className="between">
              <small>
                Invite {n + 1} · expires {new Date(i.expires).toLocaleDateString("en-GB")}
              </small>
              <button className="text" disabled={busy} onClick={() => save({ action: "revoke", id: i.id })}>
                Revoke
              </button>
            </div>
          ))}
        </>
      ) : (
        <small>Only the organiser can invite travellers.</small>
      )}
    </div>
  )
}

function Details({ e }: { e: Entry }) {
  const { s, save, busy, open } = useApp()
  const me = s.me.id,
    id = e.id,
    version = e.version,
    mine = e.author === me
  const action = (action: string) => save({ action, id, version })
  return (
    <div className="form">
      {e.kind === "expense" ? (
        <>
          <div className="personRow">
            <CategoryIcon name={e.draft.category} />
            <span>
              <b>{e.draft.title}</b>
              <small>
                {shortDate(e.date, true)} · {e.draft.category}
              </small>
            </span>
            <strong>{money(e.total)}</strong>
          </div>
          {e.deleted && <div className="alert">Deleted · excluded from balances</div>}
          <div className="info">
            <span>
              {groupName(s, e.draft.group) || "Trip essentials"} · {e.draft.split} split
            </span>
            {e.draft.currency !== "SGD" && (
              <small>
                {e.draft.amount} {e.draft.currency} × {e.draft.rate} SGD ·{" "}
                {e.draft.source === "Manual" ? "Manual" : "Frankfurter · " + e.draft.rateDate}
              </small>
            )}
            {e.draft.note && <p>{e.draft.note}</p>}
            {e.draft.repeat !== "Never" && (
              <small>
                {e.draft.repeat} until {e.draft.until}
              </small>
            )}
            {e.draft.items.map((x, i) => (
              <div className="between" key={i}>
                <small>
                  {x.name} · {x.people.map((p) => person(s, p)).join(", ")}
                </small>
                <b>
                  {x.amount} {e.draft.currency}
                </b>
              </div>
            ))}
          </div>
          <table>
            <thead>
              <tr>
                <th>Traveller</th>
                <th>{e.draft.refund ? "Received" : "Paid"}</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {s.members
                .filter((p) => p.id in e.payers || p.id in e.shares)
                .map((p) => (
                  <tr key={p.id}>
                    <td>{person(s, p.id)}</td>
                    <td>{money(e.payers[p.id] ?? 0)}</td>
                    <td>{money(e.shares[p.id] ?? 0)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {e.receipt && !e.deleted && (
            <a
              className="outline"
              href={"/api?trip=" + s.trip.id + "&receipt=" + id}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open receipt
            </a>
          )}
          <div className="actions">
            {!e.deleted && mine && (
              <button className="outline" onClick={() => open("Edit expense", { id })}>
                Edit
              </button>
            )}
            {!e.deleted && (
              <button className="outline" onClick={() => open("Duplicate expense", { id })}>
                Duplicate
              </button>
            )}
            {mine &&
              (e.deleted ? (
                <button disabled={busy} className="outline" onClick={() => action("restore")}>
                  Restore
                </button>
              ) : (
                <>
                  {e.draft.repeat !== "Never" && (
                    <button disabled={busy} className="outline" onClick={() => action("stop")}>
                      Stop repeats
                    </button>
                  )}
                  <button className="text red" onClick={() => open("Delete expense", { id })}>
                    Delete
                  </button>
                </>
              ))}
          </div>
        </>
      ) : (
        <>
          <h3>
            {person(s, e.from)} to {person(s, e.to)} · {money(e.total)}
          </h3>
          <p>
            {shortDate(e.date, true)} · {e.status}
          </p>
          {e.status === "pending" && e.to === me && (
            <button className="primary" disabled={busy} onClick={() => action("confirm")}>
              Confirm I received {money(e.total)}
            </button>
          )}
          {e.status === "requested" && e.from === me && e.paypal && (
            <div className="info">
              <p>
                Verify @{e.paypal}, the amount and any fees before paying. Report the payment here after
                sending.
              </p>
              <a
                className="outline"
                target="_blank"
                rel="noopener noreferrer"
                href={"https://paypal.me/" + e.paypal + "/" + (e.total / 100).toFixed(2) + "SGD"}
              >
                Open PayPal.Me
              </a>
            </div>
          )}
          {e.status === "requested" && e.from === me && (
            <button className="primary" disabled={busy} onClick={() => action("sent")}>
              I sent {money(e.total)}
            </button>
          )}
          {(e.status === "pending" || e.status === "requested") && (
            <button className="outline" disabled={busy} onClick={() => action("cancel")}>
              {e.author === me ? "Cancel" : "Decline"}
            </button>
          )}
        </>
      )}
      <h3>Activity</h3>
      {e.history.map((x, i) => (
        <div key={i}>
          <small>
            {person(s, x.by)} · {x.action} · {new Date(x.time).toLocaleDateString("en-GB")}
          </small>
          {x.text && <p>{x.text}</p>}
        </div>
      ))}
      {!e.deleted && (
        <form
          className="line"
          onSubmit={(event) => {
            const data = fields(event)
            save({ action: "comment", id, text: data.text })
          }}
        >
          <input name="text" aria-label="Comment" placeholder="Write a comment" maxLength={500} required />
          <button disabled={busy} className="icon" aria-label="Post comment">
            <Send size={19} />
          </button>
        </form>
      )}
    </div>
  )
}

export function DialogBody({ dialog: d }: { dialog: Dialog }) {
  const { s, busy, open, save, guest, accountLink, selectTrip } = useApp()
  const e = s?.entries.find((e) => e.id === d.id)
  switch (d.title) {
    case "Sign in":
      return (
        <div className="form">
          <LockKeyhole />
          <h3>{d.code ? "You’ve been invited to a trip" : "Start your own trip"}</h3>
          <p>
            Sign in with ChatGPT to save expenses, invite friends and share bills across devices. The sample
            stays separate.
          </p>
          <a href={accountLink} target="_top" className="primary">
            <LogIn size={17} />
            Sign in with ChatGPT
          </a>
        </div>
      )
    case "New trip":
    case "Join trip":
    case "Trip settings":
      return <TripForm mode={d.title} code={d.code} />
    case "Switch trip":
      return (
        <div className="form">
          {s.trips.map((t) => (
            <button className="personRow" key={t.id} onClick={() => selectTrip(t.id)}>
              <i className={"thumb " + tripBanner(t)} />
              <span>
                {t.name}
                <small>
                  {guest
                    ? "Sample trip"
                    : money(t.spent) +
                      " spent" +
                      (t.budget ? " · " + money(t.budget - t.spent) + " left" : "")}
                </small>
              </span>
              {t.id === s.trip.id && <Check size={17} />}
            </button>
          ))}
          <div className="actions">
            <button className="primary" onClick={() => open("New trip")}>
              <Plus size={16} />
              New trip
            </button>
            <button className="outline" onClick={() => open("Join trip")}>
              <Link2 size={16} />
              Join trip
            </button>
          </div>
        </div>
      )
    case "My budget":
      return (
        <form
          className="form"
          onSubmit={(ev) => save({ action: "budget", budget: fields(ev).budget || "0" })}
        >
          <BudgetInput value={s.me.budget} />
          <p>
            Your share counts toward this budget even when a friend pays. Repaying them won’t count it twice.
          </p>
          <button className="primary" disabled={busy}>
            Save budget
          </button>
        </form>
      )
    case "Travellers":
      return <Travellers />
    case "Add expense":
    case "Edit expense":
    case "Duplicate expense":
      return (
        <ExpenseForm
          old={e?.kind === "expense" ? e : undefined}
          group={d.group}
          transaction={d.transaction}
          duplicate={d.title === "Duplicate expense"}
        />
      )
    case "Add stop":
    case "Edit stop":
    case "Add outing":
    case "Edit outing":
      return <GroupForm dialog={d} />
    case "My profile":
      return <ProfileForm />
    case "Expense details":
    case "Payment":
      return e ? <Details e={e} /> : null
    case "Delete expense":
      return (
        <div className="form">
          <p>
            Remove this expense from all participants’ budgets and balances? It can be restored from Activity.
          </p>
          <button
            disabled={busy}
            className="primary danger"
            onClick={() => save({ action: "delete", id: e?.id, version: e?.version })}
          >
            Delete expense
          </button>
        </div>
      )
    case "Request payment":
    case "Record payment": {
      const record = d.title === "Record payment"
      const id = d.transfer?.[record ? "to" : "from"]
      return (
        <form
          className="form"
          onSubmit={(ev) => save({ action: record ? "payment" : "request", ...fields(ev) })}
        >
          <label>
            {record ? "I paid" : "Request from"}
            <select required name="to" defaultValue={id}>
              {s.members
                .filter((x) => x.id !== s.me.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Amount in SGD
            <input
              name="amount"
              inputMode="decimal"
              required
              placeholder="0.00"
              defaultValue={d.transfer ? (d.transfer.total / 100).toFixed(2) : ""}
            />
          </label>
          {!record && (
            <label>
              PayPal.Me username (optional)
              <input name="paypal" placeholder="Username only" maxLength={20} pattern="[a-zA-Z0-9]+" />
              <small>Share your payment link only with the person receiving this request.</small>
            </label>
          )}
          <p>
            {record
              ? "Only record money you’ve already sent. The recipient must confirm it."
              : "Send a private request in the app. It will appear in the other traveller’s Activity and Settle up tabs."}{" "}
            No money moves through Budget Bento.
          </p>
          <button className="primary" disabled={busy}>
            {record ? "I’ve sent the money" : "Request payment"}
          </button>
        </form>
      )
    }
    default:
      return null
  }
}
