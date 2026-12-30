import test from "node:test"
import assert from "node:assert/strict"
import { calculate, minor, convert, settle, balances, nextDate } from "../lib/ledger.ts"

const base = {
  amount: "10",
  currency: "SGD",
  rate: "1",
  split: "Equal",
  people: ["a", "b", "c"],
  weights: {},
  paid: { a: "10" },
  items: [],
  refund: false,
}
const bill = (overrides = {}) => calculate({ ...base, ...overrides })
test("currency precision and exact half-up rounding", () => {
  assert.equal(minor("99", "JPY"), 99)
  assert.equal(minor("0.001", "KWD"), 1)
  assert.equal(convert("10.10", "EUR", "1.45"), 1465)
  assert.equal(convert("101", "JPY", "0.0088655"), 90)
  assert.equal(convert("1.005", "KWD", "1"), 101)
  for (const bad of ["3.888", "5e2", "-1", "", "NaN", "1,23"]) assert.throws(() => minor(bad, "EUR"))
  assert.throws(() => minor("4.1", "JPY"))
  for (const rate of ["0", "-2", "1e3"]) assert.throws(() => convert("5", "EUR", rate))
})
test("splits conserve SGD cents across payers, shares, exchange and refunds", () => {
  assert.deepEqual(bill().shares, { a: 334, b: 333, c: 333 })
  assert.deepEqual(bill({ split: "Shares", weights: { a: "1", b: "1", c: "3" } }).shares, {
    a: 200,
    b: 200,
    c: 600,
  })
  assert.deepEqual(bill({ split: "Percent", weights: { a: "50", b: "45.5", c: "4.5" } }).shares, {
    a: 500,
    b: 455,
    c: 45,
  })
  assert.deepEqual(bill({ split: "Exact", weights: { a: "1.01", b: "4.99", c: "4" } }).shares, {
    a: 101,
    b: 499,
    c: 400,
  })
  assert.deepEqual(bill({ split: "Adjust", weights: { b: "4" } }).shares, { a: 200, b: 600, c: 200 })
  const e = bill({ currency: "EUR", rate: "1.475", paid: { a: "6", b: "4" }, refund: true })
  assert.deepEqual(e.payers, { a: -885, b: -590 })
  assert.deepEqual(e.shares, { a: -492, b: -492, c: -491 })
  assert.equal(e.total, -1475)
  const item = bill({
    split: "Items",
    items: [
      { name: "Soup", amount: "4", people: ["a", "b"] },
      { name: "Tea", amount: "4", people: ["c"] },
    ],
  })
  assert.deepEqual(item.shares, { a: 250, b: 250, c: 500 }) // remaining 2 is proportional tax/tip
})
test("unbalanced, invalid and duplicate splits are rejected", () => {
  for (const bad of [
    { people: [] },
    { people: ["a", "a"] },
    { paid: { a: "9.99" } },
    { paid: { a: "10", b: "-1" } },
    { split: "Percent", weights: { a: "99", b: "0", c: "0" } },
    { split: "Exact", weights: { a: "11" } },
    { split: "Items", items: [{ amount: "8", name: "Fish", people: ["x"] }] },
    { split: "Shares", weights: { a: "0", b: "0", c: "0" } },
    { split: "Adjust", weights: { c: "11" } },
  ])
    assert.throws(() => bill(bad))
})
test("personal spend follows the share, regardless of payer or repayment", () => {
  const shared = bill({ people: ["a", "b"] }),
    solo = bill({ people: ["b"], paid: { b: "10" } })
  const rows = [
    { kind: "expense", ...shared },
    { kind: "expense", ...solo },
  ]
  const before = balances(rows)
  assert.deepEqual(before, { a: { spent: 500, net: 500 }, b: { spent: 1500, net: -500 } })
  const transfer = { kind: "payment", from: "b", to: "a", total: 500, status: "pending" }
  assert.deepEqual(balances([...rows, transfer]), before)
  assert.deepEqual(balances([...rows, { ...transfer, status: "confirmed" }]), {
    a: { spent: 500, net: 0 },
    b: { spent: 1500, net: 0 },
  })
  assert.deepEqual(
    balances([...rows, { kind: "expense", ...bill({ people: ["a", "b"], refund: true }) }]).b,
    { spent: 1000, net: 0 },
  )
  assert.deepEqual(balances([{ ...rows[0], deleted: true }]), {})
})
test("settlement minimizes the number of transfers, even where largest-first needs four", () => {
  const net = { a: -8, b: -7, c: -5, d: 12, e: 8 }
  assert.equal(settle(net).length, 3)
  assert.deepEqual(settle({}), [])
  assert.throws(() => settle({ a: -1, b: 2 }))
})
test("minimum verified independently against exhaustive small partitions", () => {
  function brute(xs) {
    xs = xs.filter(Boolean)
    if (!xs.length) return 0
    let best = Infinity
    for (let j = 1; j < xs.length; j++)
      if (xs[j] * xs[0] < 0) {
        const tail = xs.slice(1)
        tail[j - 1] += xs[0]
        best = Math.min(best, 1 + brute(tail))
      }
    return best
  }
  for (let i = 0; i < 160; i++) {
    const amounts = Array.from({ length: 6 }, (_, j) => ((i * (j + 3) + j * j) % 15) - 7)
    amounts.push(-amounts.reduce((a, b) => a + b))
    const net = { ...amounts },
      plan = settle(net)
    assert.equal(plan.length, brute(amounts))
    for (const { from, to, total } of plan) {
      assert.ok(Number.isSafeInteger(total) && total > 0 && net[from] < 0 && net[to] > 0)
      net[from] += total
      net[to] -= total
    }
    assert.ok(Object.values(net).every((n) => n === 0))
  }
})
test("recurrence uses the original calendar day even across short months", () => {
  assert.equal(nextDate("2028-01-31", "Monthly", 1), "2028-02-29")
  assert.equal(nextDate("2028-01-31", "Monthly", 2), "2028-03-31")
  assert.equal(nextDate("2028-02-29", "Yearly", 1), "2029-02-28")
  assert.equal(nextDate("2026-12-25", "Fortnightly", 1), "2027-01-08")
})

test("adjustments may be discounts but cannot turn a share negative", () => {
  assert.deepEqual(bill({ split: "Adjust", weights: { a: "-2" } }).shares, { a: 200, b: 400, c: 400 })
  assert.throws(() => bill({ split: "Adjust", weights: { b: "-20" } }))
})
test("full-size groups produce a balanced plan", () => {
  const net = Object.fromEntries(Array.from({ length: 16 }, (_, i) => ["p" + i, i % 2 ? -100 : 100]))
  assert.equal(settle(net).length, 8)
})
