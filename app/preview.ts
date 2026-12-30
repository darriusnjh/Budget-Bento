import type { Command } from "./ui"
import { type Draft, type Banner, type Expense, type State, personalLedger, parties } from "@/lib/model"
import { calculate, check, minor } from "@/lib/ledger"

// Guest changes last only for this page view. The sample has no server credentials.
export function preview(state: State, cmd: Command) {
  const s = structuredClone(state),
    by = s.me.id,
    id = crypto.randomUUID(),
    time = Date.now()
  const old = s.entries.find((e) => e.id === cmd.id)
  switch (cmd.action) {
    case "budget":
      s.me.budget = minor(String(cmd.budget), "SGD")
      break
    case "settings":
      Object.assign(s.trip, {
        name: cmd.name,
        start: cmd.start,
        end: cmd.end,
        currency: cmd.currency,
        banner: cmd.banner as Banner | null,
      })
      Object.assign(s.trips[0], s.trip)
      break
    case "group": {
      const group = s.groups.find((g) => g.id === cmd.id)
      const changes = { name: String(cmd.name), audience: cmd.audience as string[] | null }
      if (group) Object.assign(group, changes, { version: group.version + 1 })
      else s.groups.push({ id, parent: String(cmd.parent), creator: by, version: 1, ...changes })
      break
    }
    case "expense": {
      const draft = cmd.draft as Draft
      const e: Expense = {
        id: old?.id ?? id,
        kind: "expense",
        date: draft.date,
        version: 1,
        author: by,
        draft,
        ...calculate(draft),
        history: [...(old?.history ?? []), { time, by, action: old ? "Edited expense" : "Added expense" }],
      }
      check(parties(e).includes(by), "Include yourself in the expense.")
      if (old) s.entries.splice(s.entries.indexOf(old), 1)
      s.entries.unshift(e)
      break
    }
    case "comment":
    case "delete":
    case "restore":
      if (old) {
        if (cmd.action !== "comment") old.deleted = cmd.action === "delete"
        old.history.push({ time, by, action: cmd.action, text: cmd.text as string })
      }
      break
    default:
      throw Error("Sign in to use this with a real trip.")
  }
  return { ...s, ...personalLedger(s.entries, by) }
}
