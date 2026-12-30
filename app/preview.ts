import type { Command } from "./ui"
import { type Draft, type Expense, type State, personalLedger, parties } from "@/lib/model"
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
    case "group":
      s.groups.push({ id, name: String(cmd.name), parent: String(cmd.parent) })
      break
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
