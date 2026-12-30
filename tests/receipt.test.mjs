import { test } from "node:test"
import assert from "node:assert/strict"
import { readTotals } from "../lib/receipt.ts"

test("suggests a total, ignores tender, handles decimal commas", () => {
  const text =
    "BENTO CAFE\nCoffee  5.20\nToast  6.00\nSubtotal 11.20\nGST 1.01\nTOTAL SGD 12.21\nCASH 20.00\nCHANGE 7.79"
  assert.deepEqual(readTotals(text), {
    amount: "12.21",
    items: [
      { name: "Coffee", amount: "5.20" },
      { name: "Toast", amount: "6.00" },
    ],
  })
  assert.equal(readTotals("Pollo 2,50\nTOTAL EUR 1.235,67").amount, "1235.67")
  assert.equal(readTotals("TOTAL ¥1,200").amount, "1200")
  assert.equal(readTotals("TOTAL $9,100.45").amount, "9100.45")
})
test("no inferred amount from an unlabelled number or subtotal alone", () => {
  assert.equal(readTotals("Subtotal 21.99\nInvoice 987654321").amount, "")
  assert.equal(readTotals("Total savings 12.00").amount, "")
  assert.equal(readTotals("total 0.00").amount, "")
})
