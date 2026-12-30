"use client"
import { useEffect, useState, type FormEvent } from "react"
import { Check, ImagePlus, Plus, RefreshCw, Trash2 } from "lucide-react"
import { calculate, convert, splits, repeats, type Inputs, type Split } from "@/lib/ledger"
import { categories, expenseParties, today, type Draft, type Expense, type Category } from "@/lib/model"
import type { Transaction } from "@/lib/report"
import { readTotals } from "@/lib/receipt"
import { Currency, api, groupName, money, person, useApp } from "./ui"

const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id])
const units = { Equal: "", Exact: "Amount", Percent: "%", Shares: "Shares", Adjust: "Extra", Items: "" }

export default function ExpenseForm({
  old,
  group = "",
  duplicate = false,
  transaction,
}: {
  old?: Expense
  group?: string
  duplicate?: boolean
  transaction?: Transaction
}) {
  const { s, save, busy, offline } = useApp()
  const me = s.me.id,
    prefs = s.me.preferences,
    prev = old?.draft,
    editing = old && !duplicate
  const [title, setTitle] = useState(prev?.title ?? transaction?.title ?? ""),
    [category, setCategory] = useState<Category>(prev?.category ?? "Food")
  const [currency, setCurrency] = useState(prev?.currency ?? (transaction?.currency || s.trip.currency)),
    [amount, setAmount] = useState(prev?.amount ?? transaction?.amount ?? "")
  const [manual, setManual] = useState(
    (offline && !editing) || (prev?.source === "Manual" && prev.currency !== "SGD"),
  )
  const [custom, setCustom] = useState(manual ? (prev?.rate ?? "") : "")
  const [fx, setFx] = useState<{ rate: string; date: string; currency: string } | null>(null),
    [retry, refresh] = useState(0)
  const [failure, setFailure] = useState("")
  const [people, setPeople] = useState(transaction ? [me] : (prev?.people ?? prefs.people ?? [me]))
  const [paid, setPaid] = useState<Inputs>(prev?.paid ?? {})
  const payers = Object.keys(prev?.paid ?? {})
  const [payer, setPayer] = useState(payers.length > 1 ? "multi" : (payers[0] ?? me))
  const [split, setSplit] = useState<Split["split"]>(
    transaction ? "Equal" : (prev?.split ?? prefs.split ?? "Equal"),
  )
  const [weights, setWeights] = useState<Inputs>(prev?.weights ?? prefs.weights ?? {})
  const [items, setItems] = useState<Split["items"]>(
    prev?.items.length ? prev.items : [{ name: "", people, amount: "" }],
  )
  const [refund, setRefund] = useState(prev?.refund ?? false)
  const [repeat, setRepeat] = useState<Draft["repeat"]>(editing ? prev!.repeat : "Never")
  const [remember, setRemember] = useState(false)
  const [receipt, setReceipt] = useState<File>()
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState("")
  const [suggestion, suggest] = useState<ReturnType<typeof readTotals>>()
  async function scan(file: File) {
    setScanning(true)
    setScanError("")
    try {
      if (file.size > 5242880) throw Error()
      const { createWorker } = await import("tesseract.js")
      const base = location.origin + "/ocr"
      const worker = await createWorker("eng", 1, {
        workerPath: base + "/worker.min.js",
        langPath: base,
        corePath: base,
        workerBlobURL: false,
      })
      try {
        const result = readTotals((await worker.recognize(file)).data.text)
        if (!result.amount && !result.items.length) throw Error()
        suggest(result)
      } finally {
        await worker.terminate()
      }
    } catch {
      setScanError("Couldn’t read this receipt. Try a clear photo up to 5 MB or enter the amounts manually.")
    } finally {
      setScanning(false)
    }
  }
  const held = editing && prev?.source === "Live" && currency === prev.currency && !retry
  const live = held ? { rate: prev.rate, date: prev.rateDate } : fx?.currency === currency ? fx : null
  const rate = currency === "SGD" ? "1" : manual ? custom : (live?.rate ?? "")

  useEffect(() => {
    if (manual || currency === "SGD" || held) return
    let active = true
    setFailure("")
    setFx(null)
    const load = api<{ rate: string; date: string }>("?rate=" + currency)
    load
      .then((data) => {
        if (active) setFx({ ...data, currency })
      })
      .catch((err) => {
        if (active) setFailure(err.message)
      })
    return () => {
      active = false
    }
  }, [manual, currency, held, retry])

  const data: Split = {
    currency,
    rate,
    amount,
    people,
    refund,
    split,
    paid:
      payer === "multi"
        ? Object.fromEntries(Object.entries(paid).filter(([, v]) => v && Number(v) !== 0))
        : { [payer]: amount },
    weights: Object.fromEntries(people.map((id) => [id, weights[id] ?? ""])),
    items:
      split === "Items"
        ? items.map((row) => ({ ...row, people: row.people.filter((id) => people.includes(id)) }))
        : [],
  }
  let preview: ReturnType<typeof calculate> | undefined,
    problem = "",
    converted
  if (amount && rate) {
    try {
      converted = convert(amount, currency, rate)
      preview = calculate(data)
      if (!(me in preview.payers || me in preview.shares))
        problem = "Include yourself as a payer or participant."
    } catch (error) {
      problem = (error as Error).message
    }
  }
  const before = editing && preview ? expenseParties(old) : []
  const after = editing && preview ? expenseParties(preview) : []
  const added = after
    .filter((id) => !before.includes(id))
    .map((id) => person(s, id))
    .join(", ")
  const removed = before
    .filter((id) => !after.includes(id))
    .map((id) => person(s, id))
    .join(", ")

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!preview || problem || busy) return
    const fields = new FormData(event.currentTarget)
    const draft: Draft = {
      ...data,
      title,
      category,
      date: String(fields.get("date")),
      group: String(fields.get("group")),
      note: String(fields.get("note") || ""),
      source: currency !== "SGD" && !manual ? "Live" : "Manual",
      repeat,
      until: repeat === "Never" ? undefined : String(fields.get("until")),
    }
    save(
      {
        action: "expense",
        draft,
        id: editing ? old.id : undefined,
        version: editing ? old.version : undefined,
        remember: remember && ["Equal", "Percent", "Shares"].includes(split),
      },
      receipt,
    )
  }
  function chips(ids: string[], change: (values: string[]) => void, available = s.members) {
    return (
      <div className="chips">
        {available.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={ids.includes(m.id)}
            onClick={() => change(toggle(ids, m.id))}
          >
            {ids.includes(m.id) && <Check size={14} />}
            {person(s, m.id)}
          </button>
        ))}
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="form expenseForm">
      {transaction && (
        <small>
          Imported as a personal purchase. Check the sign, select refund if needed and choose who should share
          the bill.
        </small>
      )}
      {offline && (
        <small>
          Offline · Keep this tab open until you reconnect. Only new expenses without attachments can be
          queued.
        </small>
      )}
      <label>
        Description
        <input
          autoFocus
          required
          maxLength={90}
          placeholder="e.g. Dinner in Kyoto"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="pair">
        <label>
          Amount
          <input
            inputMode="decimal"
            placeholder="0.00"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value.trim())}
          />
        </label>
        <label>
          Currency
          <Currency
            value={currency}
            change={(v) => {
              setCurrency(v)
              setCustom("")
              setManual(offline)
              setFx(null)
            }}
          />
        </label>
      </div>
      {currency !== "SGD" && (
        <div className="rateBox">
          <div className="between">
            <div className="segmented">
              <button type="button" aria-pressed={!manual} onClick={() => setManual(false)}>
                {held ? "Saved rate" : "Live rate"}
              </button>
              <button type="button" aria-pressed={manual} onClick={() => setManual(true)}>
                My rate
              </button>
            </div>
            <b>{converted ? money(converted) : "— SGD"}</b>
          </div>
          {manual ? (
            <label className="line">
              1 {currency} ={" "}
              <input
                aria-label="Rate in SGD"
                inputMode="decimal"
                required
                placeholder="SGD per unit"
                value={custom}
                onChange={(e) => setCustom(e.target.value.trim())}
              />{" "}
              SGD
            </label>
          ) : (
            <div className="between">
              <small>
                {live
                  ? "1 " + currency + " = " + live.rate + " SGD · Frankfurter · " + live.date
                  : failure || "Getting latest quote…"}
              </small>
              <button
                type="button"
                className="icon"
                aria-label="Refresh rate"
                onClick={() => refresh((n) => n + 1)}
              >
                <RefreshCw size={16} />
              </button>
            </div>
          )}
        </div>
      )}
      <div className="pair">
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            name="date"
            required
            type="date"
            readOnly={!!editing && old.draft.repeat !== "Never"}
            defaultValue={editing ? prev!.date : (transaction?.date ?? today())}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          {refund ? "Received by" : "Paid by"}
          <select value={payer} onChange={(e) => setPayer(e.target.value)}>
            {s.members.map((m) => (
              <option key={m.id} value={m.id}>
                {person(s, m.id)}
              </option>
            ))}
            {s.members.length > 1 && <option value="multi">Multiple people</option>}
          </select>
        </label>
        <label>
          Split by
          <select
            value={split}
            onChange={(e) => {
              setSplit(e.target.value as Split["split"])
              setWeights({})
            }}
          >
            {splits.map((k) => (
              <option key={k} value={k}>
                {
                  {
                    Equal: "Equal shares",
                    Exact: "Exact amounts",
                    Percent: "Percentages",
                    Shares: "Share weights",
                    Adjust: "Equal + extras",
                    Items: "Bill items",
                  }[k]
                }
              </option>
            ))}
          </select>
        </label>
      </div>
      {payer === "multi" &&
        s.members.map((m) => (
          <label className="line" key={m.id}>
            {person(s, m.id)}
            <input
              aria-label={m.name + " paid"}
              inputMode="decimal"
              value={paid[m.id] ?? ""}
              onChange={(e) => setPaid({ ...paid, [m.id]: e.target.value })}
              placeholder="0.00"
            />{" "}
            {currency}
          </label>
        ))}
      <fieldset>
        <legend>Split between</legend>
        {s.members.length > 1 && (
          <div className="actions">
            <button type="button" className="text" onClick={() => setPeople([me])}>
              Only me
            </button>
            <button type="button" className="text" onClick={() => setPeople(s.members.map((m) => m.id))}>
              Everyone
            </button>
          </div>
        )}
        {chips(people, setPeople)}
        {!problem && (added || removed) && (
          <div className="info" role="status">
            {added && (
              <span>
                <b>{added}</b> will see the bill, including any notes and receipt. Earlier comments stay
                private.
              </span>
            )}
            {removed && (
              <span>
                <b>{removed}</b> will lose access to this bill.
              </span>
            )}
          </div>
        )}
        {units[split] &&
          people.map((id) => (
            <label key={id} className="line">
              {person(s, id)}
              <input
                inputMode="decimal"
                aria-label={person(s, id) + " " + units[split]}
                value={weights[id] ?? ""}
                onChange={(e) => setWeights({ ...weights, [id]: e.target.value })}
                placeholder="0"
                required={split !== "Adjust"}
              />
              {units[split] === "Amount" ? currency : units[split]}
            </label>
          ))}
      </fieldset>
      {split === "Items" && (
        <fieldset>
          <legend>Receipt items</legend>
          <small>
            Enter the final bill above. Extra charges or discounts are divided in proportion to the items.
          </small>
          {items.map((item, i) => {
            function update(changes: Partial<typeof item>) {
              setItems(items.map((x, j) => (j === i ? { ...x, ...changes } : x)))
            }
            return (
              <div className="item" key={i}>
                <div className="line">
                  <input
                    aria-label="Item name"
                    placeholder="Item"
                    value={item.name}
                    required
                    maxLength={60}
                    onChange={(e) => update({ name: e.target.value })}
                  />
                  <input
                    aria-label="Item price"
                    inputMode="decimal"
                    placeholder="Price"
                    required
                    value={item.amount}
                    onChange={(e) => update({ amount: e.target.value })}
                  />
                  <button
                    className="icon"
                    type="button"
                    aria-label="Remove item"
                    disabled={items.length === 1}
                    onClick={() => setItems(items.filter((_, j) => i !== j))}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                {chips(
                  item.people,
                  (ids) => update({ people: ids }),
                  s.members.filter((m) => people.includes(m.id)),
                )}
              </div>
            )
          })}
          <button
            type="button"
            className="text"
            onClick={() => setItems([...items, { name: "", amount: "", people }])}
          >
            <Plus size={15} />
            Add item
          </button>
        </fieldset>
      )}
      <label>
        Stop or outing
        <select name="group" defaultValue={prev?.group ?? group}>
          <option value="">Trip essentials</option>
          {s.groups.map((g) => (
            <option value={g.id} key={g.id}>
              {groupName(s, g.id)}
            </option>
          ))}
        </select>
        {s.groups.some((g) => g.audience) && (
          <small>
            Participants who can’t see the stop or outing will see this bill under Trip essentials.
          </small>
        )}
      </label>
      <details className="more" open={!!prev?.note || refund || repeat !== "Never"}>
        <summary>Notes, receipts, refunds & repeats</summary>
        <div className="form">
          <label>
            Notes
            <textarea name="note" maxLength={1000} rows={2} defaultValue={prev?.note} />
          </label>
          <label className="check">
            <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
            This is a refund
          </label>
          {!offline && (!editing || !old.receipt) && (
            <label>
              <span className="inline">
                <ImagePlus size={16} />
                Receipt · Up to 5 MB
              </span>
              <input
                type="file"
                accept="image/webp,image/jpeg,image/png"
                disabled={scanning}
                onChange={(e) => {
                  setReceipt(e.target.files?.[0])
                  suggest(undefined)
                  setScanError("")
                }}
              />
            </label>
          )}
          {receipt && (
            <div className="scan">
              <button className="outline" type="button" disabled={scanning} onClick={() => scan(receipt)}>
                {scanning ? "Scanning…" : "Scan receipt"}
              </button>
              <small role="status">
                {scanError ||
                  "English text recognition runs on your device. Check the currency, total and items before saving."}
              </small>
              {suggestion && (
                <div className="actions">
                  {suggestion.amount && (
                    <button type="button" className="text" onClick={() => setAmount(suggestion.amount)}>
                      Use total {suggestion.amount}
                    </button>
                  )}
                  {suggestion.items.length > 0 && (
                    <button
                      type="button"
                      className="text"
                      onClick={() => {
                        setItems(suggestion.items.map((x) => ({ ...x, people })))
                        setSplit("Items")
                      }}
                    >
                      Use {suggestion.items.length} item lines
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          {!editing && (
            <div className="pair">
              <label>
                Repeat
                <select value={repeat} onChange={(e) => setRepeat(e.target.value as Draft["repeat"])}>
                  {repeats.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              {repeat !== "Never" && (
                <label>
                  Until
                  <input type="date" name="until" required />
                </label>
              )}
            </div>
          )}
          {editing && repeat !== "Never" && <input type="hidden" name="until" value={prev?.until} />}
          {repeat !== "Never" && (
            <small>Repeats use this rate and post when the trip is opened. Up to 366 repeats.</small>
          )}
          {!offline && ["Equal", "Percent", "Shares"].includes(split) && (
            <label className="check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember this split for this trip
            </label>
          )}
        </div>
      </details>
      <div className="foot">
        <div>
          <small>Your budget share</small>
          <strong>{preview ? money(preview.shares[me] ?? 0) : "—"}</strong>
        </div>
        <button className="primary" disabled={!preview || !!problem || busy || scanning}>
          {editing ? "Save changes" : offline ? "Queue expense" : "Save expense"}
        </button>
      </div>
      {problem && (
        <small role="status" className="red">
          {problem}
        </small>
      )}
      <small>Only payers and people in the split can see this expense.</small>
    </form>
  )
}
