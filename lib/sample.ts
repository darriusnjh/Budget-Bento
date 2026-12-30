import { calculate } from "./ledger.ts"
import { personalLedger, type Category, type Draft, type Expense, type State } from "./model.ts"

export function sample(): State {
  const trip = {
    id: "preview",
    name: "Japan in Bloom",
    owner: "a",
    currency: "JPY",
    start: "2027-04-03",
    end: "2027-04-14",
  }
  const members = ["Alex Chen", "Maya Tan", "Kai Lim", "Sofia Lee"].map((name, i) => ({
    name,
    id: "abcd"[i],
  }))
  const groups = [
    { id: "tokyo", name: "Tokyo", parent: "" },
    { id: "kyoto", name: "Kyoto", parent: "" },
    { id: "osaka", name: "Osaka", parent: "" },
    { id: "park", name: "Ueno Park", parent: "tokyo" },
    { id: "gion", name: "Gion evening", parent: "kyoto" },
    { id: "day", name: "Arashiyama day trip", parent: "kyoto" },
  ].map((g) => ({ ...g, creator: trip.owner, audience: null, version: 1 }))
  const bills: [string, Category, number, string, string, string, number][] = [
    ["Ichiran Ramen", "Food", 5600, "b", "abcd", "gion", 10],
    ["Shinkansen to Kyoto", "Transport", 56000, "a", "abcd", "kyoto", 10],
    ["Hotel Gracery Shinjuku", "Accommodation", 84800, "b", "ab", "tokyo", 9],
    ["teamLab Borderless", "Activities", 15200, "c", "abcd", "tokyo", 8],
    ["Matcha & mochi", "Food", 2100, "a", "ac", "park", 8],
    ["Shopping in Shibuya", "Shopping", 15800, "a", "a", "tokyo", 7],
    ["Tsukiji food tour", "Food", 34000, "a", "abcd", "tokyo", 6],
    ["Suica top-up", "Transport", 8500, "a", "a", "tokyo", 5],
    ["Tokyo Skytree", "Activities", 9000, "a", "abc", "tokyo", 4],
    ["Sushi at Ginza", "Food", 36000, "a", "abcd", "tokyo", 3],
    ["Tokyo stay", "Accommodation", 67200, "d", "abcd", "tokyo", 3],
  ]
  const rows: Expense[] = bills.map(([title, category, yen, payer, people, group, day], i) => {
    const date = "2027-04-" + String(day).padStart(2, "0")
    const draft: Draft = {
      title,
      date,
      category,
      currency: "JPY",
      amount: String(yen),
      rate: "0.009",
      source: "Manual",
      split: "Equal",
      paid: { [payer]: String(yen) },
      people: people.split(""),
      weights: {},
      items: [],
      refund: false,
      note: "",
      repeat: "Never",
      group,
    }
    return {
      id: String(i + 1),
      version: 1,
      kind: "expense",
      date,
      author: payer,
      draft,
      ...calculate(draft),
      history: [{ time: Date.parse(date) + 36000000 - i * 60000, action: "Added expense", by: payer }],
    }
  })
  const ledger = personalLedger(rows, "a")
  const summary = { ...trip, version: 1, budget: 250000, spent: ledger.spent, expedition: null }
  return {
    trip: summary,
    expeditions: [],
    deletedTrips: [],
    trips: [summary],
    members,
    groups,
    me: { ...members[0], budget: 250000, preferences: {} },
    invites: [],
    ...ledger,
  }
}
