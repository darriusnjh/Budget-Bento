import { InputError, check } from "./ledger.ts"
export const currencies = Intl.supportedValuesOf("currency")
export async function quote(currency: string, request = fetch) {
  check(currencies.includes(currency) && currency !== "SGD", "Choose a supported foreign currency.")
  try {
    const res = await request("https://api.frankfurter.dev/v2/rate/" + currency + "/SGD", {
      signal: AbortSignal.timeout(6000),
      redirect: "manual",
    })
    if (res.ok) {
      const { base, quote, rate, date } = (await res.json()) as Record<string, unknown>
      const age = typeof date === "string" ? Date.now() - Date.parse(date) : NaN
      if (
        base === currency &&
        quote === "SGD" &&
        typeof rate === "number" &&
        Number.isFinite(rate) &&
        rate >= 1e-10 &&
        typeof date === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(date) &&
        age >= -86400000 &&
        age <= 7 * 86400000
      ) {
        return { rate: rate.toFixed(10).replace(/\.?0+$/, ""), date }
      }
    }
  } catch {
    /* A manual rate remains available during network outages. */
  }
  throw new InputError("No recent quote available. Retry or enter your own rate.")
}
