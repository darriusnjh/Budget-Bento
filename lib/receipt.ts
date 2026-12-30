// Suggest values only. Never infer a total from the largest number on a receipt.
export function readTotals(text: string) {
  let amount = ""
  const items: { name: string; amount: string }[] = []
  for (const line of text.split(/\r?\n/)) {
    const match =
      /^\s*(.*?)\s*(?:SGD|USD|EUR|JPY|GBP|S\$|[$€£¥])?\s*([\d][\d.,]*)\s*(?:SGD|USD|EUR|JPY|GBP|[$€£¥])?\s*$/i.exec(
        line,
      )
    if (!match) continue
    const label = match[1]
      .trim()
      .replace(/[:=]+$/, "")
      .trim()
    const number = match[2].replace(/[.,](?=\d{3}(?:[.,]|$))/g, "").replace(",", ".")
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(number) || Number(number) === 0) continue
    if (
      /^(?:(?:grand|order|net|balance)\s+)?(?:total|totale|amount due|balance due|total due|total to pay|gesamt)$/i.test(
        label,
      )
    ) {
      amount = number
    } else if (
      !amount &&
      /[a-z]/i.test(label) &&
      !/(?:subtotal|tax|service|tip|gratuity|cash|discount|total|change|invoice|visa|mastercard|card|vat|gst|number|savings|phone|date|receipt|rounding)/i.test(
        label,
      ) &&
      /[.,]\d\d$/.test(match[2]) &&
      items.length < 100
    ) {
      items.push({ name: label.slice(0, 60), amount: number })
    }
  }
  return { amount, items }
}
