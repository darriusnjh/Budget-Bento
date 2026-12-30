import type { PhotoBanner } from "./banner.ts"
import { balances, settle, type Split, type Repeat, type Transfer, type Amounts } from "./ledger.ts"

export const categories = [
  "Food",
  "Transport",
  "Accommodation",
  "Activities",
  "Shopping",
  "Flights",
  "Other",
] as const
export type Category = (typeof categories)[number]
export const banners = [
  "japan",
  "coast",
  "alpine",
  "islands",
  "nordic",
  "singapore",
  "paris",
  "dunes",
] as const
export type Banner = (typeof banners)[number]
type Named = { id: string; name: string }
export type Person = Named & { avatar?: number }
export type Trip = Named & {
  owner: string
  start: string
  end: string
  currency: string
  banner?: Banner | PhotoBanner | null
}
export type Group = Named & { parent: string; creator: string; audience: string[] | null; version: number }

export function tripBanner(trip: Pick<Trip, "banner" | "name" | "currency">): Banner | PhotoBanner {
  return (
    trip.banner ?? (trip.currency === "JPY" || /japan|tokyo|kyoto|osaka/i.test(trip.name) ? "japan" : "coast")
  )
}
export type Draft = Split & {
  title: string
  note: string
  date: string
  group: string
  category: Category
  source: "Manual" | "Live"
  rateDate?: string
  repeat: Repeat
  until?: string
}
type Change = { by: string; time: number; action: string; text?: string; audience?: string[] }
type Base = {
  id: string
  version: number
  author: string
  date: string
  deleted?: boolean
  history: Change[]
}
export type Expense = Base & {
  kind: "expense"
  draft: Draft
  total: number
  shares: Amounts
  payers: Amounts
  receipt?: string
}
export type Payment = Base &
  Transfer & {
    kind: "payment"
    paypal?: string
    reportedId?: string
    status: "pending" | "confirmed" | "cancelled" | "requested"
  }
export type Entry = Expense | Payment
export type Preferences = {
  people?: string[]
  split?: "Equal" | "Shares" | "Percent"
  weights?: Record<string, string>
}
export type Expedition = Named & {
  budget: number
  spent: number
  version: number
  banner: Banner | PhotoBanner | null
}
export type TripSummary = Trip & { spent: number; budget: number; expedition: string | null; version: number }
export type DeletedTrip = Named & { deletedAt: number; version: number }
export type Overview = {
  trips: TripSummary[]
  expeditions: Expedition[]
  deletedTrips: DeletedTrip[]
  showGuide?: boolean
}
export type State = Overview & {
  trip: TripSummary
  me: Person & { budget: number; preferences: Preferences }
  members: Person[]
  invites: { id: string; expires: number }[]
  groups: Group[]
  entries: Entry[]
  net: number
  spent: number
  plan: Transfer[]
}

export const today = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
export const expenseParties = (e: Pick<Expense, "payers" | "shares">) =>
  [...new Set([...Object.keys(e.payers), ...Object.keys(e.shares)])].sort()
export const parties = (e: Entry) => (e.kind === "payment" ? [e.from, e.to] : expenseParties(e))

export function personalLedger(rows: Entry[], id: string) {
  const { net = 0, spent = 0 } = balances(rows)[id] ?? {}
  // Reserve sent payments in the suggested plan while awaiting the recipient.
  const projected = balances(
    rows.map((e) => (e.kind === "payment" && e.status === "pending" ? { ...e, status: "confirmed" } : e)),
  )
  const plan = settle(Object.fromEntries(Object.entries(projected).map(([k, v]) => [k, v.net])))
  return {
    spent,
    net,
    entries: rows
      .filter((e) => parties(e).includes(id))
      .map((e) => ({
        ...e,
        history: e.history.flatMap(({ audience, ...event }) =>
          !audience || audience.includes(id) ? [event] : [],
        ),
      }))
      .sort((a, b) => b.date.localeCompare(a.date) || b.history[0].time - a.history[0].time),
    plan: plan.filter((x) => x.from === id || x.to === id),
  }
}
