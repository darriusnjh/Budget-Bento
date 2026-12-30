import type { Entry, State } from "./model.ts"

export function byCategory(entries: Entry[], me: string) {
  const totals: Record<string, number> = {}
  for (const e of entries)
    if (e.kind === "expense" && !e.deleted) {
      const key = e.draft.category
      totals[key] = (totals[key] || 0) + (e.shares[me] || 0)
    }
  return totals
}

export function csv(s: State) {
  const rows = [
    [
      "Date",
      "Description",
      "Category",
      "Stop",
      "Outing",
      "Currency",
      "Amount",
      "SGD rate",
      "Rate source",
      "Quote date",
      "Total SGD",
      "My share SGD",
      "I paid SGD",
      "Paid by",
      "Participants",
      "Note",
    ],
  ]
  const names = (ids: string[]) => ids.map((id) => s.members.find((m) => m.id === id)?.name).join(", ")
  const money = (cents = 0) => (cents / 100).toFixed(2)
  for (const e of s.entries) {
    if (e.deleted) continue
    if (e.kind === "payment") {
      rows.push([
        e.date,
        names([e.from]) + " to " + names([e.to]),
        "Payment (" + e.status + ")",
        "",
        "",
        "SGD",
        money(e.total),
        "1",
        "",
        "",
        money(e.total),
        "0",
        "0",
        names([e.from]),
        names([e.to]),
        "",
      ])
      continue
    }
    const d = e.draft,
      g = s.groups.find((x) => x.id === d.group),
      stop = g?.parent ? s.groups.find((x) => x.id === g.parent) : g
    rows.push([
      e.date,
      d.title,
      d.category,
      stop?.name ?? "",
      g?.parent ? g.name : "",
      d.currency,
      (d.refund ? "-" : "") + d.amount,
      d.rate,
      d.currency === "SGD" ? "" : d.source,
      d.rateDate ?? "",
      money(e.total),
      money(e.shares[s.me.id]),
      money(e.payers[s.me.id]),
      names(Object.keys(e.payers)),
      names(d.people),
      d.note,
    ])
  }
  function cell(v: string) {
    const unsafe = /^\s*[=+@-]/.test(v) && !/^-[0-9]+(\.[0-9]+)?$/.test(v)
    return '"' + (unsafe ? "'" : "") + v.replaceAll('"', '""') + '"'
  }
  return rows.map((row) => row.map(cell).join(",")).join("\r\n")
}

export type Transaction = { date: string; title: string; amount: string; currency: string; negative: boolean }

// Bank exports are parsed on the device. Only a reviewed expense goes to the server.
export function transactions(input: string): Transaction[] {
  const rows: string[][] = []
  let row: string[] = [],
    cell = "",
    quoted = false
  const text = input.trim() + "\n"
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === "," || c === "\n")) {
      row.push(cell.trim())
      cell = ""
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else cell += c
  }
  if (quoted || rows.length < 2) throw Error("Check the CSV and its column headings.")
  const header = rows.shift()!.map((x) => x.toLowerCase())
  const date = header.findIndex((x) => ["date", "transaction date"].includes(x))
  const title = header.findIndex((x) => ["description", "merchant", "payee"].includes(x))
  const amount = header.indexOf("amount"),
    currency = header.indexOf("currency")
  if (Math.min(date, title, amount) < 0) throw Error("Include Date, Description and Amount columns.")
  return rows.map((r, i) => {
    const when = r[date],
      price = r[amount],
      code = r[currency]?.toUpperCase() ?? ""
    if (
      r.length !== header.length ||
      !r[title] ||
      !/^\d{4}-\d\d-\d\d$/.test(when) ||
      !Number.isFinite(Date.parse(when)) ||
      new Date(when).toISOString().slice(0, 10) !== when ||
      !/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,3})?$/.test(price) ||
      (code && !Intl.supportedValuesOf("currency").includes(code))
    )
      throw Error("Check transaction " + (i + 1) + " in your CSV.")
    return {
      date: when,
      title: r[title].slice(0, 90),
      amount: price.replace(/^[+-]/, "").replaceAll(",", ""),
      currency: code,
      negative: price.startsWith("-"),
    }
  })
}
