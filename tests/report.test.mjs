import { test } from "node:test"
import assert from "node:assert/strict"
import { csv, byCategory } from "../lib/report.ts"
import { sample } from "../lib/sample.ts"

test("sample totals match actual shares and chart totals", () => {
  const s = sample()
  assert.equal(
    s.spent,
    Object.values(byCategory(s.entries, s.me.id)).reduce((a, b) => a + b, 0),
  )
  assert.ok(s.spent > 0 && s.spent < s.me.budget)
  assert.equal(
    s.plan.reduce((n, t) => n + (t.to === s.me.id ? t.total : -t.total), 0),
    s.net,
  )
})
test("CSV correctly quotes user input, neutralizes spreadsheet formulas and excludes deleted bills", () => {
  const s = sample(),
    first = s.entries[0],
    second = s.entries[1]
  first.draft.title = '=CMD("lunch",1)'
  second.deleted = true
  const data = csv(s)
  assert.ok(data.includes('"\'=CMD(""lunch"",1)"'))
  assert.ok(!data.includes(second.draft.title))
  assert.ok(data.includes((first.shares[s.me.id] / 100).toFixed(2)))
})

test("private CSV import parses quoted merchants and lets the user review debit signs", async () => {
  const { transactions } = await import("../lib/report.ts")
  assert.deepEqual(
    transactions('\uFEFFDate,Merchant,Amount,Currency\r\n2026-05-20,"Cafe, ""Blu""","-1,215.49",EUR\r\n'),
    [{ date: "2026-05-20", title: 'Cafe, "Blu"', amount: "1215.49", currency: "EUR", negative: true }],
  )
  assert.throws(() => transactions("Amount,Description\n3,Cafe"))
  assert.throws(() => transactions('Date,Description,Amount\n2026-05-20,"Bad,2'))
  assert.throws(() => transactions("Date,Description,Amount\n2026-02-30,Cafe,20"))
  assert.throws(() => transactions("Date,Description,Amount\n2026-02-20,Test,=calc()"))
})
