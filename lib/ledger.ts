export const limit = 16
export const splits = ["Equal", "Exact", "Percent", "Shares", "Adjust", "Items"] as const
export const repeats = ["Never", "Daily", "Weekly", "Fortnightly", "Monthly", "Yearly"] as const
export type Repeat = (typeof repeats)[number]
export type Amounts = Record<string, number>
export type Inputs = Record<string, string>
export type Split = {
  amount: string
  currency: string
  rate: string
  refund: boolean
  people: string[]
  paid: Inputs
  split: (typeof splits)[number]
  weights: Inputs
  items: { name: string; amount: string; people: string[] }[]
}
export type Transfer = { from: string; to: string; total: number }
export type Totals = Record<string, { spent: number; net: number }>
export class InputError extends Error {}
export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new InputError(message)
}
export function precision(currency: string) {
  return (
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2
  )
}

function decimal(input: string, digits: number) {
  const [whole, fraction = ""] = input.split(".")
  check(
    /^\d{1,12}(\.\d+)?$/.test(input) && fraction.length <= digits,
    "Enter a valid amount with up to " + digits + " decimal places.",
  )
  return BigInt(whole + fraction.padEnd(digits, "0"))
}
export function minor(input: string, currency: string) {
  const value = decimal(input, precision(currency))
  check(value <= 999999999999n, "Amount too large.")
  return Number(value)
}
export function convert(amount: string, currency: string, rate: string) {
  const price = decimal(rate, 10)
  check(price > 0n && (currency !== "SGD" || rate === "1"), "Enter a positive exchange rate.")
  const divisor = 10n ** BigInt(precision(currency) + 8)
  const cents = (BigInt(minor(amount, currency)) * price + divisor / 2n) / divisor
  check(cents > 0n && cents <= 9999999999n, "Converted amount must be S$0.01 to S$99,999,999.99.")
  return Number(cents)
}
const sum = (a: Amounts) => Object.values(a).reduce((x, y) => x + y, 0)
const map = (ids: string[], value: (id: string) => number): Amounts =>
  Object.fromEntries(ids.map((id) => [id, value(id)]))

// Largest remainders keep both sides of the bill balanced down to the cent.
function allocate(total: number, weights: Amounts) {
  const denom = BigInt(sum(weights))
  check(denom > 0n, "Assign at least one share.")
  const ids = Object.keys(weights)
  const numer = (id: string) => BigInt(weights[id]) * BigInt(Math.abs(total))
  const result = map(ids, (id) => Number(numer(id) / denom))
  const left = Math.abs(total) - sum(result)
  ids.sort((a, b) => Number((numer(b) % denom) - (numer(a) % denom)))
  for (const id of ids.slice(0, left)) result[id]++
  return map(Object.keys(weights), (id) => (result[id] ? Math.sign(total) * result[id] : 0))
}

export function calculate(s: Split) {
  const { currency, people, weights, split } = s
  const value = (input: string) => minor(input, currency)
  const original = value(s.amount)
  const total = convert(s.amount, currency, s.rate) * (s.refund ? -1 : 1)
  const paid = map(Object.keys(s.paid), (id) => value(s.paid[id]))
  check(
    sum(paid) === original && Object.values(paid).every((n) => n > 0),
    "Payers must cover the full amount.",
  )
  check(people.length && people.length === new Set(people).size, "Select each traveller once.")
  let parts = map(people, () => 1)
  if (split === "Shares" || split === "Percent") {
    parts = map(people, (id) => Number(decimal(weights[id] || "0", 2)))
    check(
      Object.values(parts).every((v) => v > 0 && v <= 100000000),
      "Enter a positive weight for every traveller.",
    )
    if (split === "Percent") check(sum(parts) === 10000, "Percentages must add up to 100%.")
  } else if (split === "Exact") {
    parts = map(people, (id) => value(weights[id] || "0"))
    check(
      sum(parts) === original && Object.values(parts).every((n) => n > 0),
      "Exact shares must add up to the bill.",
    )
  } else if (split === "Adjust") {
    const extra = map(people, (id) => {
      const adjustment = weights[id] || "0"
      return adjustment.startsWith("-") ? -value(adjustment.slice(1)) : value(adjustment)
    })
    const rest = original - sum(extra)
    check(rest >= 0, "Extras cannot exceed the bill.")
    parts = map(people, (id) => rest + extra[id] * people.length)
    check(
      Object.values(parts).every((n) => n >= 0),
      "An adjustment makes a share negative.",
    )
  } else if (split === "Items") {
    // Allocate item subtotals at higher precision before distributing tax, tip or discounts.
    parts = map(people, () => 0)
    for (const item of s.items) {
      check(
        item.people.length &&
          item.people.every((id) => people.includes(id)) &&
          new Set(item.people).size === item.people.length,
        "Choose who shared each item.",
      )
      const amount = value(item.amount)
      check(amount > 0 && amount <= 10000000000, "Check each item price.")
      const itemParts = allocate(
        amount * 1000,
        map(item.people, () => 1),
      )
      for (const id of item.people) parts[id] += itemParts[id]
    }
    check(
      Object.values(parts).every((n) => n > 0),
      "Give each selected traveller at least one item.",
    )
  }
  return { total, shares: allocate(total, parts), payers: allocate(total, paid) }
}

type Posting = (
  ({ kind: "expense" } & ReturnType<typeof calculate>) | ({ kind: "payment"; status: string } & Transfer)
) & { deleted?: boolean }
export function balances(entries: Posting[]): Totals {
  const totals: Totals = {}
  const get = (id: string) => (totals[id] ??= { net: 0, spent: 0 })
  for (const row of entries) {
    if (row.deleted) continue
    if (row.kind === "payment") {
      if (row.status !== "confirmed") continue
      get(row.from).net += row.total
      get(row.to).net -= row.total
    } else {
      for (const [id, n] of Object.entries(row.shares)) {
        get(id).spent += n
        get(id).net -= n
      }
      for (const [id, n] of Object.entries(row.payers)) get(id).net += n
    }
  }
  return totals
}

// An optimal plan on n nonzero balances uses n minus the maximum number
// of disjoint zero-sum groups. Count zero prefixes over subset orderings.
export function settle(net: Amounts): Transfer[] {
  const ids = Object.keys(net)
    .filter((k) => net[k])
    .sort()
  check(ids.length <= limit && sum(net) === 0, "Unbalanced trip or too many travellers.")
  const size = 1 << ids.length
  const sums = new Float64Array(size),
    count = new Uint8Array(size),
    last = new Uint8Array(size)
  for (let mask = 1; mask < size; mask++) {
    const low = mask & -mask
    sums[mask] = sums[mask ^ low] + net[ids[31 - Math.clz32(low)]]
    for (let left = mask; left; left &= left - 1) {
      const bit = left & -left
      if (bit === low || count[mask ^ bit] > count[mask]) {
        count[mask] = count[mask ^ bit]
        last[mask] = 31 - Math.clz32(bit)
      }
    }
    if (sums[mask] === 0) count[mask]++
  }
  const pending = { ...net },
    debts: string[] = [],
    credits: string[] = [],
    plan: Transfer[] = []
  for (let mask = size - 1; mask; mask ^= 1 << last[mask]) {
    const id = ids[last[mask]]
    if (net[id] < 0) debts.push(id)
    else credits.push(id)
    while (debts.length && credits.length) {
      const from = debts[debts.length - 1],
        to = credits[credits.length - 1]
      const total = Math.min(-pending[from], pending[to])
      plan.push({ from, to, total })
      pending[from] += total
      pending[to] -= total
      if (!pending[from]) debts.pop()
      if (!pending[to]) credits.pop()
    }
  }
  return plan
}

export function nextDate(start: string, repeat: Repeat, index: number) {
  const date = new Date(start + "T00:00:00Z")
  const day = date.getUTCDate()
  if (repeat === "Monthly" || repeat === "Yearly") {
    date.setUTCMonth(date.getUTCMonth() + index * (repeat === "Yearly" ? 12 : 1), 1)
    const end = new Date(date)
    end.setUTCMonth(end.getUTCMonth() + 1, 0)
    date.setUTCDate(Math.min(day, end.getUTCDate()))
  } else date.setUTCDate(day + index * { Daily: 1, Weekly: 7, Fortnightly: 14, Never: 0 }[repeat])
  return date.toISOString().slice(0, 10)
}
