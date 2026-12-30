import { DatabaseSync } from "node:sqlite"
import { readFileSync, readdirSync } from "node:fs"
import { test } from "node:test"
import assert from "node:assert/strict"
import { snapshot, mutate, receiptKey, attachReceipt } from "../db/service.ts"
import { quote } from "../lib/rates.ts"

function database() {
  const sql = new DatabaseSync(":memory:")
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    sql.exec(readFileSync("drizzle/" + file, "utf8"))
  return {
    prepare(query) {
      const stmt = sql.prepare(query)
      let params = []
      return {
        bind(...values) {
          params = values
          return this
        },
        async first() {
          return stmt.get(...params) ?? null
        },
        async all() {
          return { results: stmt.all(...params) }
        },
        async run() {
          return { meta: stmt.run(...params) }
        },
      }
    },
    async batch(stmts) {
      sql.exec("BEGIN")
      try {
        const result = []
        for (const stmt of stmts) result.push(await stmt.run())
        sql.exec("COMMIT")
        return result
      } catch (e) {
        sql.exec("ROLLBACK")
        throw e
      }
    },
  }
}
const settings = { name: "Spain", start: "2026-08-01", end: "2026-08-15", currency: "EUR" }
async function setup() {
  const db = database()
  const { trip } = await mutate(db, "owner", {
    action: "create",
    ...settings,
    display: "Alex",
    budget: "500",
  })
  const send = (who, action, data = {}) => mutate(db, who, { trip, action, ...data })
  const view = (who) => snapshot(db, who, trip)
  const { code } = await send("owner", "invite")
  await send("second", "join", { code, display: "Bo", budget: "200" })
  await send("other", "join", { code: (await send("owner", "invite")).code, display: "Cy", budget: "800" })
  const a = (await view("owner")).me.id,
    b = (await view("second")).me.id,
    c = (await view("other")).me.id
  const draft = {
    title: "Hidden lunch",
    date: "2026-08-03",
    category: "Food",
    note: "Quiet table",
    group: "",
    amount: "20",
    currency: "EUR",
    rate: "1.5",
    source: "Manual",
    refund: false,
    paid: { [a]: "20" },
    people: [a, b],
    weights: {},
    split: "Equal",
    items: [],
    repeat: "Never",
  }
  const post = (data = {}, who = "owner") => send(who, "expense", { draft: { ...draft, ...data } })
  return { db, trip, send, view, code, a, b, c, draft, post }
}
test("the quick tour is offered once per new account, independently of the device or any trip", async () => {
  const db = database()
  assert.equal((await snapshot(db, "new")).showGuide, true)
  assert.equal((await snapshot(db, "new")).showGuide, true)
  await mutate(db, "new", { action: "dismissGuide", account: "other" })
  await mutate(db, "new", { action: "dismissGuide" })
  const state = await snapshot(db, "new")
  assert.equal(state.showGuide, false)
  assert.deepEqual(state.trips, [])
  assert.deepEqual(state.expeditions, [])
  assert.equal((await snapshot(db, "other")).showGuide, true)
  assert.doesNotMatch(JSON.stringify(state), /"new"/)
})

test("the tour does not restart for existing members, even when the organiser deletes their last trip", async () => {
  const { db, send } = await setup()
  assert.ok(!(await snapshot(db, "owner")).showGuide)
  assert.ok(!(await snapshot(db, "second")).showGuide)
  await send("owner", "deleteTrip", { version: 1 })
  assert.equal((await snapshot(db, "owner")).showGuide, false)
  assert.equal((await snapshot(db, "second")).showGuide, false)
  assert.equal((await snapshot(db, "new")).showGuide, true)
})

test("trip admission requires a single-use invite and private budgets stay personal", async () => {
  const { db, trip, send, view, code } = await setup()
  assert.deepEqual((await snapshot(db, "stranger")).trips, [])
  await assert.rejects(view("stranger"))
  await assert.rejects(send("stranger", "join", { code, display: "Eve", budget: "10" }))
  await assert.rejects(send("other", "invite"))
  const invite = await send("owner", "invite")
  await send("owner", "revoke", { id: invite.id })
  await assert.rejects(send("stranger", "join", { code: invite.code, display: "Eve", budget: "10" }))
  await send("second", "budget", { budget: "88.88" })
  assert.equal((await view("second")).me.budget, 8888)
  const s = await view("owner")
  assert.equal(s.me.budget, 50000)
  assert.equal(s.trips[0].id, trip)
  assert.equal(s.members.length, 3)
  for (const m of s.members) assert.deepEqual(Object.keys(m).sort(), ["id", "name"])
  assert.doesNotMatch(JSON.stringify(s), /8888|second|stranger/)
})
test("membership alone confers no expense, receipt, comment or history access, even to the owner", async () => {
  const { db, trip, send, view, b, c, post } = await setup()
  const { id } = await post({ paid: { [b]: "20" }, people: [b, c] }, "second")
  await send("second", "comment", { id, text: "Confidential" })
  const bo = await view("second")
  assert.equal(bo.spent, 1500)
  assert.equal(bo.net, 1500)
  assert.equal((await view("other")).net, -1500)
  assert.deepEqual(bo.plan, [{ from: c, to: b, total: 1500 }])
  const owner = await view("owner")
  assert.deepEqual(owner.entries, [])
  assert.deepEqual(owner.plan, [])
  assert.equal(owner.spent, 0)
  assert.doesNotMatch(JSON.stringify(owner), /Hidden lunch|Confidential|Quiet table/)
  await assert.rejects(send("owner", "comment", { id, text: "Hi" }))
  await assert.rejects(send("owner", "delete", { id, version: 2 }))
  await assert.rejects(receiptKey(db, "owner", trip, id))
})
test("server recalculates shares and rejects outsiders, stale writes and unauthorised split edits", async () => {
  const { send, view, post, a, b, c, draft } = await setup()
  await assert.rejects(post({ people: [b], paid: { [b]: "20" } }))
  await assert.rejects(post({ people: [a, crypto.randomUUID()] }))
  await assert.rejects(post({ group: crypto.randomUUID() }))
  await assert.rejects(post({ date: "2026-02-30" }))
  const { id } = await post({ total: 999999, shares: { [b]: 1 } })
  assert.equal((await view("second")).spent, 1500)
  await assert.rejects(send("second", "expense", { draft, id, version: 1 }))
  await assert.rejects(send("second", "expense", { draft: { ...draft, people: [b, c] }, id, version: 1 }))
  await assert.rejects(
    send("owner", "expense", { draft: { ...draft, people: [a, crypto.randomUUID()] }, id, version: 1 }),
  )
  await assert.rejects(
    send("owner", "expense", { draft: { ...draft, people: [b, c], paid: { [b]: "20" } }, id, version: 1 }),
  )
  await send("owner", "expense", { draft: { ...draft, rate: "2" }, id, version: 1 })
  await assert.rejects(send("owner", "expense", { draft, id, version: 1 }))
  await send("owner", "delete", { id, version: 2 })
  assert.equal((await view("second")).spent, 0)
  await send("owner", "restore", { id, version: 3 })
  assert.equal((await view("second")).spent, 2000)
})
test("editing a split moves the same bill, shares and debt to the current travellers only", async () => {
  const { trip, send, view, post, a, b, c, draft } = await setup()
  await send("second", "expedition", { name: "My flights", trips: [trip], budget: "90" })
  await send("other", "expedition", { name: "Break", trips: [trip], budget: "100" })
  const { id } = await post()
  const edit = (version, people, extra = {}) =>
    send("owner", "expense", { id, version, draft: { ...draft, people, ...extra } })
  await edit(1, [a, b, c])
  assert.equal((await view("owner")).net, 2000)
  assert.equal((await view("second")).spent, 1000)
  assert.equal((await view("other")).expeditions[0].spent, 1000)
  await assert.rejects(edit(1, [a]))
  await edit(2, [a, c], { split: "Exact", weights: { [a]: "5", [c]: "15" } })
  const left = await view("second")
  assert.deepEqual(left.entries, [])
  assert.equal(left.spent, 0)
  assert.equal(left.net, 0)
  assert.equal(left.expeditions[0].spent, 0)
  assert.deepEqual(left.plan, [])
  assert.doesNotMatch(JSON.stringify(left), /Hidden lunch|Quiet table/)
  await assert.rejects(send("second", "comment", { id, text: "No longer involved" }))
  const current = await view("other")
  assert.equal(current.entries.length, 1)
  assert.equal(current.entries[0].id, id)
  assert.equal(current.entries[0].version, 3)
  assert.equal(current.spent, 2250)
  assert.equal(current.expeditions[0].spent, 2250)
  assert.deepEqual(current.plan, [{ from: c, to: a, total: 2250 }])
  assert.equal((await view("owner")).spent, 750)
  await edit(3, [a])
  assert.deepEqual((await view("other")).entries, [])
  assert.equal((await view("owner")).spent, 3000)
})

test("an edited bill keeps previous discussions private across removals and rejoining", async () => {
  const { send, view, post, a, b, c, draft } = await setup()
  const { id } = await post()
  await send("second", "comment", { id, text: "Original discussion" })
  const edit = (version, people) => send("owner", "expense", { id, version, draft: { ...draft, people } })
  await edit(2, [a, c])
  const bill = async (who) => (await view(who)).entries[0]
  const comments = async (who) => (await bill(who)).history.flatMap((h) => (h.text ? [h.text] : []))
  assert.deepEqual(await comments("other"), [])
  assert.equal((await bill("other")).history.length, 1)
  assert.equal((await bill("other")).draft.note, draft.note)
  await send("other", "comment", { id, text: "New discussion" })
  await edit(4, [a, b, c])
  await send("owner", "comment", { id, text: "For everyone" })
  assert.deepEqual(await comments("owner"), ["Original discussion", "New discussion", "For everyone"])
  assert.deepEqual(await comments("second"), ["Original discussion", "For everyone"])
  assert.deepEqual(await comments("other"), ["New discussion", "For everyone"])
  assert.ok((await bill("second")).history.every((h) => !("audience" in h)))
})

test("a payer still has access after leaving the split and loses it when replaced", async () => {
  const { send, view, post, a, b, c, draft } = await setup()
  const { id } = await post({ paid: { [b]: "20" } })
  const edit = (version, paid) =>
    send("owner", "expense", { id, version, draft: { ...draft, people: [a], paid } })
  await edit(1, { [b]: "20" })
  const payer = await view("second")
  assert.equal(payer.entries.length, 1)
  assert.equal(payer.spent, 0)
  assert.equal(payer.net, 3000)
  await edit(2, { [a]: "12", [c]: "8" })
  assert.deepEqual((await view("second")).entries, [])
  assert.equal((await view("other")).net, 1200)
  assert.equal((await view("other")).spent, 0)
  assert.equal((await view("owner")).net, -1200)
})

test("changing participants keeps the original quote and confirmed repayments intact", async (t) => {
  const { send, post, view, a, b, c, draft } = await setup()
  const date = new Date().toISOString().slice(0, 10)
  const fx = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ base: "EUR", quote: "SGD", rate: 1.5, date }),
  )
  const { id } = await post({ source: "Live" })
  const payment = await send("second", "payment", { to: a, amount: "15" })
  await send("owner", "confirm", { id: payment.id, version: 1 })
  await send("owner", "expense", { id, version: 1, draft: { ...draft, source: "Live", people: [a, c] } })
  const owner = await view("owner")
  const paid = await view("second")
  assert.equal(fx.mock.callCount(), 1)
  assert.equal(owner.entries.find((e) => e.id === id).draft.rateDate, date)
  assert.equal(owner.net, 0)
  assert.equal(paid.spent, 0)
  assert.deepEqual(
    paid.entries.map((e) => e.id),
    [payment.id],
  )
  assert.equal(paid.entries[0].status, "confirmed")
  assert.equal(paid.net, 1500)
  assert.deepEqual((await view("other")).plan, [{ from: c, to: b, total: 1500 }])
})

test("payment proposals require the other party to confirm and never spend the budget twice", async () => {
  const { send, view, a, post } = await setup()
  await post()
  const { id } = await send("second", "payment", { to: a, amount: "15" })
  assert.equal((await view("second")).net, -1500)
  assert.deepEqual((await view("second")).plan, [])
  assert.deepEqual((await view("other")).entries, [])
  await assert.rejects(send("second", "confirm", { id, version: 1 }))
  await assert.rejects(send("other", "confirm", { id, version: 1 }))
  await send("owner", "confirm", { id, version: 1 })
  assert.equal((await view("second")).spent, 1500)
  assert.equal((await view("second")).net, 0)
  assert.deepEqual((await view("owner")).plan, [])
  await assert.rejects(send("owner", "confirm", { id, version: 1 }))
})
test("repeats are posted exactly once, preserve their original rate and can be stopped", async () => {
  const { post, view, send } = await setup()
  const { id } = await post({ date: "2024-01-31", repeat: "Monthly", until: "2024-03-31" })
  const s = await view("owner")
  assert.equal(s.entries.length, 3)
  assert.equal(s.spent, 4500)
  assert.equal((await view("second")).entries.length, 3)
  await send("owner", "stop", { id, version: 1 })
  assert.equal((await view("owner")).entries.length, 3)
})
test("stop and outing IDs are scoped to a trip and personal expense amounts stay private", async () => {
  const { view, send, post, a } = await setup()
  const stop = await send("owner", "group", { name: "Madrid", parent: "" })
  const outing = await send("owner", "group", { name: "Prado", parent: stop.id })
  await assert.rejects(send("owner", "group", { name: "Too deep", parent: outing.id }))
  await post({ people: [a], group: outing.id })
  assert.equal((await view("owner")).spent, 3000)
  assert.equal((await view("second")).spent, 0)
  assert.equal((await view("second")).groups.length, 2)
})
test("exchange quotes validate provider, pair and rate; outages never silently default to parity", async () => {
  const good = { base: "EUR", quote: "SGD", date: new Date().toISOString().slice(0, 10), rate: 1.5091 }
  const source = (data) => async (url, options) => {
    assert.equal(options.redirect, "manual")
    assert.match(url, /EUR\/SGD/i)
    return Response.json(data)
  }
  assert.deepEqual(await quote("EUR", source(good)), { rate: "1.5091", date: good.date })
  for (const bad of [{ base: "USD" }, { quote: "USD" }, { rate: 0 }, { date: "1999-01-01" }, { rate: "NaN" }])
    await assert.rejects(quote("EUR", source({ ...good, ...bad })))
  await assert.rejects(quote("EUR", async () => new Response("", { status: 503 })))
})

test("receipt uploads are authorized before storage, versioned and hidden from unrelated members", async () => {
  const { db, trip, post } = await setup()
  const { id } = await post()
  const uploads = new Map()
  const bucket = {
    async put(key, bytes) {
      uploads.set(key, bytes)
    },
    async delete(key) {
      uploads.delete(key)
    },
  }
  const file = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]).buffer
  const upload = (who, bytes = file) => attachReceipt(db, bucket, who, trip, id, 1, bytes)
  await assert.rejects(upload("other"))
  await assert.rejects(upload("second"))
  await assert.rejects(upload("owner", new TextEncoder().encode("<svg/>").buffer))
  assert.equal(uploads.size, 0)
  await upload("owner")
  assert.equal(uploads.has(await receiptKey(db, "second", trip, id)), true)
  await assert.rejects(receiptKey(db, "other", trip, id))
  await assert.rejects(upload("owner"))
  assert.equal(uploads.size, 1)
})

test("retries never double-count a purchase and the trip picker reports private totals", async () => {
  const { db, trip, a, send, view, draft } = await setup()
  const requestId = crypto.randomUUID()
  const first = await send("owner", "expense", { draft, requestId })
  const again = await send("owner", "expense", { draft, requestId })
  assert.equal(again.id, first.id)
  await assert.rejects(send("second", "expense", { draft, requestId }))
  await assert.rejects(send("owner", "expense", { draft: { ...draft, title: "Different bill" }, requestId }))
  assert.equal((await view("second")).spent, 1500)
  await send("owner", "expense", { draft: { ...draft, people: [a] } })
  await mutate(db, "owner", {
    action: "create",
    ...settings,
    name: "Second trip",
    display: "Alex",
    budget: "200",
  })
  const mine = (await snapshot(db, "owner")).trips
  assert.equal(mine.length, 2)
  assert.equal(mine.find((t) => t.id === trip).spent, 4500)
  assert.equal(mine.find((t) => t.id === trip).budget, 50000)
  assert.equal((await view("second")).trips[0].spent, 1500)
  assert.equal((await view("other")).trips[0].spent, 0)
})
test("requests can be marked sent only by the debtor, then confirmed by the creditor", async () => {
  const { post, send, view, b } = await setup()
  await post()
  const { id } = await send("owner", "request", { to: b, amount: "15" })
  await assert.rejects(send("owner", "sent", { id, version: 1 }))
  await send("second", "sent", { id, version: 1 })
  assert.equal((await view("owner")).net, 1500)
  await send("owner", "confirm", { id, version: 2 })
  assert.equal((await view("owner")).net, 0)
  assert.equal((await view("second")).net, 0)
})

test("optional PayPal.Me requests are restricted to the two parties and validated as handles", async () => {
  const { send, view, b } = await setup()
  const payment = { to: b, amount: "7.50", paypal: "Travels123" }
  await assert.rejects(send("owner", "request", { ...payment, paypal: "https://untrusted.example/" }))
  await send("owner", "request", payment)
  assert.equal((await view("second")).entries[0].paypal, "Travels123")
  assert.deepEqual((await view("other")).entries, [])
})

test("an expense queued offline cannot be synced into another traveller's session", async () => {
  const { send, draft, a } = await setup()
  const data = { draft, requestId: crypto.randomUUID(), expectedMember: a }
  await assert.rejects(send("second", "expense", data))
  const { id } = await send("owner", "expense", data)
  assert.equal(id, data.requestId)
})

test("each payment path uses a matching open request once", async () => {
  const { send, view, a, b, post } = await setup()
  await post()
  const { id } = await send("owner", "request", { to: b, amount: "15" })
  const duplicate = await send("owner", "request", { to: b, amount: "15.00" })
  assert.equal(duplicate.id, id)
  const sent = await send("second", "payment", { to: a, amount: "15" })
  assert.equal(sent.id, id)
  assert.equal((await view("owner")).entries.filter((e) => e.kind === "payment").length, 1)
  assert.deepEqual((await view("owner")).plan, [])
  await assert.rejects(send("second", "payment", { to: a, amount: "15" }))
  await send("owner", "confirm", { id, version: 2 })
  assert.equal((await view("second")).net, 0)
})
test("splitting a private chain reveals a transfer, but neither unrelated bill", async () => {
  const { view, a, b, c, post } = await setup()
  await post({ title: "First", people: [b], paid: { [a]: "20" } })
  await post({ title: "Second", people: [c], paid: { [b]: "20" } }, "second")
  const expected = [{ from: c, to: a, total: 3000 }]
  assert.deepEqual((await view("other")).plan, expected)
  assert.deepEqual((await view("owner")).plan, expected)
  assert.deepEqual((await view("second")).plan, [])
  assert.deepEqual(
    (await view("owner")).entries.map((e) => e.draft.title),
    ["First"],
  )
  assert.deepEqual(
    (await view("other")).entries.map((e) => e.draft.title),
    ["Second"],
  )
})

test("private stops and outings stay hidden even from an organiser who shares the bill", async () => {
  const { send, view, b, c, post } = await setup()
  const stop = await send("second", "group", { name: "Surprise", parent: "", audience: [b, c] })
  const outing = await send("second", "group", { name: "Secret picnic", parent: stop.id, audience: [b] })
  const shared = await send("other", "group", { name: "Ferry", parent: stop.id })
  await post({ group: outing.id }, "second")
  const owner = await view("owner")
  assert.equal(owner.spent, 1500)
  assert.equal(owner.entries[0].draft.group, "")
  assert.deepEqual(owner.groups, [])
  for (const hidden of [stop.id, outing.id, shared.id, "Surprise", "Secret picnic", "Ferry"])
    assert.ok(!JSON.stringify(owner).includes(hidden))
  const other = await view("other")
  assert.deepEqual(
    other.groups.map((g) => g.name),
    ["Surprise", "Ferry"],
  )
  assert.equal(other.entries.length, 0)
  assert.equal((await view("second")).entries[0].draft.group, outing.id)
  await assert.rejects(post({ group: outing.id }))
  await assert.rejects(send("owner", "group", { name: "Guess", parent: stop.id }))
})

test("selected audiences include the creator and only active members who can see the parent", async () => {
  const { send, a, b, c } = await setup()
  const invite = await send("owner", "invite")
  for (const audience of [[], [b], [a, a], [a, crypto.randomUUID()], [a, invite.id]])
    await assert.rejects(send("owner", "group", { name: "No", parent: "", audience }))
  const stop = await send("owner", "group", { name: "Rome", parent: "", audience: [a, b] })
  await assert.rejects(send("second", "group", { name: "No", parent: stop.id, audience: [b, c] }))
  await assert.rejects(send("second", "group", { name: "No", id: stop.id, parent: "", version: 1 }))
  await assert.rejects(send("owner", "group", { name: "No", id: stop.id, parent: stop.id, version: 1 }))
})

test("only creators can change visibility, with version checks and immediate descendant redaction", async () => {
  const { send, view, a, b, post } = await setup()
  const stop = await send("second", "group", { name: "Porto", parent: "" })
  const outing = await send("owner", "group", { name: "Boat ride", parent: stop.id })
  const bill = await post({ group: outing.id })
  const edit = { id: stop.id, parent: "", name: "New stop", version: 1, audience: [b] }
  await assert.rejects(send("owner", "group", edit))
  await send("second", "group", edit)
  await assert.rejects(send("second", "group", { ...edit, audience: null }))
  const hidden = await view("owner")
  assert.deepEqual(hidden.groups, [])
  assert.equal(hidden.entries[0].draft.group, "")
  await send("owner", "expense", {
    id: bill.id,
    version: 1,
    draft: { ...hidden.entries[0].draft, note: "Change" },
  })
  assert.equal((await view("second")).entries[0].draft.group, outing.id)
  await send("second", "group", { ...edit, version: 2, audience: [a, b] })
  assert.equal((await view("owner")).groups.length, 2)
  assert.equal((await view("owner")).groups[0].version, 3)
  assert.equal((await view("owner")).entries[0].draft.group, outing.id)
  assert.equal((await view("other")).groups.length, 0)
})

test("existing stops remain visible and their trip organiser can limit sharing", async () => {
  const { db, send, view, trip, a } = await setup()
  const id = crypto.randomUUID()
  await db
    .prepare("INSERT INTO groups(id,trip,parent,name) VALUES(?,?,?,?)")
    .bind(id, trip, "", "Legacy")
    .run()
  assert.equal((await view("second")).groups[0].creator, a)
  await send("owner", "group", { id, name: "Legacy", parent: "", version: 1, audience: [a] })
  assert.equal((await view("second")).groups.length, 0)
})

test("trip banners are shared, allowlisted, and controlled by the organiser", async () => {
  const { send, view, db } = await setup()
  await assert.rejects(send("other", "settings", { ...settings, banner: "alpine" }))
  await assert.rejects(send("owner", "settings", { ...settings, banner: "https://example.test/tracker" }))
  await send("owner", "settings", { ...settings, banner: "alpine" })
  assert.equal((await view("second")).trip.banner, "alpine")
  await send("owner", "settings", settings)
  assert.equal((await view("owner")).trips[0].banner, "alpine")
  const { trip } = await mutate(db, "owner", {
    action: "create",
    ...settings,
    display: "Alex",
    budget: "300",
    banner: "islands",
  })
  assert.equal((await snapshot(db, "owner", trip)).trip.banner, "islands")
})

test("expeditions group existing and new trips using my saved SGD shares, even before opening each trip", async () => {
  const { db, trip, send, view, post, draft, a, b, c } = await setup()
  const { id } = await send("second", "expedition", {
    name: "Exchange semester",
    budget: "2500.05",
    trips: [trip],
  })
  const portugal = await send("second", "create", {
    ...settings,
    name: "Portugal",
    display: "Bo",
    budget: "900",
    expedition: id,
  })
  const outside = await send("second", "create", {
    ...settings,
    name: "Berlin",
    display: "Bo",
    budget: "400",
  })
  for (const { trip: destination } of [portugal, outside]) {
    const { me } = await snapshot(db, "second", destination)
    await send("second", "expense", {
      trip: destination,
      draft: { ...draft, people: [me.id], paid: { [me.id]: "20" } },
    })
  }
  await post()
  const payment = await send("second", "payment", { to: a, amount: "15" })
  await send("owner", "confirm", { id: payment.id, version: 1 })
  await post({ refund: true, people: [b], amount: "1", paid: { [b]: "1" } }, "second")
  await post({ people: [a, c] })
  const deleted = await post()
  await send("owner", "delete", { id: deleted.id, version: 1 })
  await post({ date: "2024-01-31", repeat: "Monthly", until: "2024-03-31" })
  const current = await snapshot(db, "second", portugal.trip)
  assert.equal(current.expeditions.length, 1)
  assert.deepEqual(
    { ...current.expeditions[0] },
    { id, name: "Exchange semester", budget: 250005, version: 2, spent: 8850, banner: null },
  )
  assert.equal(current.trips.find((t) => t.id === trip).spent, 5850)
  assert.equal(current.trips.find((t) => t.id === portugal.trip).expedition, id)
  assert.equal(current.trips.find((t) => t.id === outside.trip).expedition, null)
  assert.equal((await view("second")).spent, 5850)
  assert.equal((await view("second")).expeditions[0].spent, 8850)
  await assert.rejects(send("second", "removeExpedition", { id, version: 1 }), /changed on another device/)
})

test("only my account can see or change my expeditions, including on shared trips and invites", async () => {
  const { db, trip, send, view } = await setup()
  const data = { name: "Private route", budget: "865.31", trips: [trip] }
  const { id } = await send("second", "expedition", data)
  const unused = await send("owner", "invite")
  await assert.rejects(
    send("second", "join", { code: unused.code, display: "Bo", budget: "20", expedition: id }),
  )
  assert.equal((await view("second")).expeditions[0].version, 1)
  const owner = await view("owner")
  assert.deepEqual(owner.expeditions, [])
  assert.equal(owner.trips[0].expedition, null)
  assert.ok(!JSON.stringify(owner).includes(id))
  assert.doesNotMatch(JSON.stringify(owner), /Private route|86531/)
  await assert.rejects(send("owner", "expedition", { ...data, id, version: 1 }))
  await assert.rejects(send("owner", "removeExpedition", { id, version: 1 }))
  const newTrip = { ...settings, display: "Alex", budget: "500" }
  await assert.rejects(send("owner", "create", { ...newTrip, expedition: id }))
  const other = await send("owner", "create", newTrip)
  await assert.rejects(send("second", "expedition", { ...data, id, version: 1, trips: [trip, other.trip] }))
  const { code } = await send("owner", "invite", { trip: other.trip })
  const join = { code, display: "Bo", budget: "50", expedition: id }
  await assert.rejects(send("other", "join", join))
  await send("second", "join", join)
  assert.equal((await snapshot(db, "second", other.trip)).trips.filter((t) => t.expedition === id).length, 2)
  assert.equal((await snapshot(db, "owner", other.trip)).trips[0].expedition, null)
  await assert.rejects(send("second", "expedition", { ...data, id, version: 1 }), /changed on another device/)
})

test("editing, moving and removing expedition groups never changes the trip, its budget or its bills", async () => {
  const { trip, send, view, post } = await setup()
  await post()
  const data = { name: "One", budget: "100", trips: [trip] }
  for (const invalid of [{ name: " " }, { budget: "-3" }, { budget: "1.005" }, { trips: [trip, trip] }])
    await assert.rejects(send("owner", "expedition", { ...data, ...invalid }))
  const { id } = await send("owner", "expedition", data)
  await send("owner", "expedition", { ...data, id, version: 1, name: "South", budget: "9.99" })
  await assert.rejects(send("owner", "expedition", { ...data, id, version: 1, trips: [] }))
  await assert.rejects(send("owner", "removeExpedition", { id, version: 1 }))
  const state = await view("owner")
  assert.equal(state.expeditions[0].budget, 999)
  assert.equal(state.expeditions[0].spent, 1500)
  assert.equal(state.expeditions[0].name, "South")
  await assert.rejects(send("owner", "expedition", data), /changed on another device/)
  const other = await send("owner", "expedition", {
    ...data,
    name: "Two",
    budget: "0",
    moves: { [trip]: id },
  })
  const moved = await view("owner")
  assert.equal(moved.expeditions.find((e) => e.id === id).spent, 0)
  assert.equal(moved.expeditions.find((e) => e.id === other.id).spent, 1500)
  await assert.rejects(send("owner", "expedition", { ...data, id, version: 2 }), /changed on another device/)
  await send("owner", "removeExpedition", { id: other.id, version: 1 })
  const saved = await view("owner")
  assert.equal(saved.expeditions.length, 1)
  assert.equal(saved.trips[0].expedition, null)
  assert.equal(saved.me.budget, 50000)
  assert.equal(saved.spent, 1500)
  assert.equal(saved.entries.length, 1)
})

test("expedition banners are private, allowlisted and independent of shared trip artwork", async () => {
  const { trip, send, view } = await setup()
  const data = { name: "Nordic summer", budget: "1500", trips: [trip] }
  const { id } = await send("second", "expedition", { ...data, banner: "nordic" })
  const mine = async () => (await view("second")).expeditions[0]
  assert.equal((await mine()).banner, "nordic")
  assert.doesNotMatch(JSON.stringify(await view("owner")), /nordic/)
  for (const banner of ["unknown", "photo-" + crypto.randomUUID(), "https://example.test/photo.jpg"])
    await assert.rejects(send("second", "expedition", { ...data, id, version: 1, banner }))
  await assert.rejects(send("owner", "expedition", { ...data, id, version: 1, banner: "coast" }))
  await send("second", "expedition", { ...data, id, version: 1, banner: "islands" })
  assert.equal((await mine()).banner, "islands")
  assert.equal((await view("second")).trip.banner, null)
  await send("second", "expedition", { ...data, id, version: 2, banner: null })
  assert.equal((await mine()).banner, null)
})

test("deleting an outing preserves its bills, private access, repayment plan and parent stop", async () => {
  const { send, view, post, a, b } = await setup()
  const parent = (await send("owner", "group", { name: "Old town", parent: "" })).id
  const { id } = await send("second", "group", { name: "Dinner", parent, audience: [b] })
  const bill = await post({ group: id, paid: { [b]: "20" } }, "second")
  const before = await view("second")
  await assert.rejects(send("owner", "deleteGroup", { id, version: 1 }))
  await assert.rejects(send("second", "deleteGroup", { id, version: 2 }))
  await assert.rejects(send("other", "deleteGroup", { id, version: 1 }))
  await send("second", "deleteGroup", { id, version: 1 })
  const after = await view("second")
  assert.deepEqual(
    after.groups.map((g) => g.id),
    [parent],
  )
  assert.equal(after.entries[0].draft.group, "")
  assert.equal(after.entries[0].id, bill.id)
  assert.equal(after.spent, before.spent)
  assert.deepEqual(after.plan, before.plan)
  assert.equal((await view("owner")).entries[0].draft.group, "")
  assert.deepEqual((await view("other")).entries, [])
  await assert.rejects(post({ group: id, people: [a] }))
  await assert.rejects(send("second", "deleteGroup", { id, version: 1 }))
})

test("deleting a stop clears nested outings and their references without touching sibling stops or bills", async () => {
  const { db, trip, send, view, post, a, b } = await setup()
  const stop = await send("owner", "group", { name: "Beach", parent: "" })
  const other = await send("owner", "group", { name: "City", parent: "" })
  const outing = await send("second", "group", { name: "Sunrise", parent: stop.id, audience: [b] })
  const meal = await post({ group: outing.id, paid: { [b]: "20" } }, "second")
  const hotel = await post({ group: stop.id, people: [a] })
  await post({ group: other.id })
  await send("owner", "delete", { id: hotel.id, version: 1 })
  await assert.rejects(send("second", "deleteGroup", { id: stop.id, version: 1 }))
  await send("owner", "group", { id: stop.id, name: "Coast", parent: "", audience: null, version: 1 })
  await assert.rejects(send("owner", "deleteGroup", { id: stop.id, version: 1 }))
  assert.equal((await view("second")).groups.length, 3)
  await send("owner", "deleteGroup", { id: stop.id, version: 2 })
  assert.deepEqual(
    (await view("second")).groups.map((g) => g.id),
    [other.id],
  )
  assert.equal((await view("second")).entries.find((e) => e.id === meal.id).draft.group, "")
  const snapshot = await view("owner")
  const deleted = snapshot.entries.find((e) => e.id === hotel.id)
  await send("owner", "restore", { id: hotel.id, version: deleted.version })
  const active = await view("owner")
  assert.equal(active.spent, 6000)
  assert.equal(active.entries.filter((e) => e.draft.group === "").length, 2)
  assert.equal(active.entries.filter((e) => e.draft.group === other.id).length, 1)
  const raw = (await db.prepare("SELECT data FROM entries WHERE trip=?").bind(trip).all()).results
  assert.ok(raw.every((row) => !row.data.includes(stop.id) && !row.data.includes(outing.id)))
  await assert.rejects(send("owner", "group", { name: "More", parent: stop.id }))
})

test("only the organiser can delete or restore a trip, including the last one, with confirmed balances intact", async () => {
  const { db, trip, send, post, view, a } = await setup()
  await post()
  const paid = await send("second", "payment", { to: a, amount: "15" })
  await send("owner", "confirm", { id: paid.id, version: 1 })
  const { code } = await send("owner", "invite")
  const exp = await send("owner", "expedition", { name: "Study abroad", budget: "700", trips: [trip] })
  const owner = await view("owner")
  assert.equal(owner.trip.version, 1)
  await assert.rejects(send("other", "deleteTrip", { version: 1 }))
  await assert.rejects(send("owner", "deleteTrip", { version: 2 }))
  await assert.rejects(send("owner", "deleteTrip", { version: 1, expectedMember: crypto.randomUUID() }))
  const result = await send("owner", "deleteTrip", { version: 1 })
  assert.equal(result.trip, "")
  const empty = await snapshot(db, "owner")
  assert.deepEqual(empty.trips, [])
  assert.equal(empty.expeditions[0].spent, 0)
  assert.equal(empty.deletedTrips[0].id, trip)
  assert.equal(empty.deletedTrips[0].name, "Spain")
  assert.equal(empty.deletedTrips[0].version, 2)
  assert.equal(empty.entries, undefined)
  const peer = await snapshot(db, "second")
  assert.deepEqual(peer.deletedTrips, [])
  assert.doesNotMatch(JSON.stringify(peer), /Spain|Hidden lunch|Quiet table/)
  assert.deepEqual((await view("other")).trips, [])
  await assert.rejects(send("owner", "invite"))
  await assert.rejects(send("owner", "settings", { ...settings, name: "Renamed" }))
  await assert.rejects(send("owner", "budget", { budget: "1" }))
  await assert.rejects(post())
  await assert.rejects(
    send("owner", "expedition", { id: exp.id, name: "Stale", budget: "1", trips: [trip], version: 1 }),
  )
  await assert.rejects(send("new", "join", { display: "New", budget: "20", code }))
  await assert.rejects(mutate(db, "second", { action: "restoreTrip", id: trip, version: 2 }))
  await assert.rejects(mutate(db, "owner", { action: "restoreTrip", id: trip, version: 1 }))
  const restored = await mutate(db, "owner", { action: "restoreTrip", id: trip, version: 2 })
  assert.equal(restored.trip, trip)
  const back = await view("owner")
  assert.equal(back.trip.version, 3)
  assert.equal(back.me.budget, 50000)
  assert.equal(back.spent, 1500)
  assert.equal(back.net, 0)
  assert.equal(back.entries.length, 2)
  assert.equal(back.expeditions[0].spent, 1500)
  assert.equal(back.invites.length, 0)
  assert.deepEqual(back.deletedTrips, [])
  await assert.rejects(send("new", "join", { display: "New", budget: "20", code }))
  await assert.rejects(send("owner", "deleteTrip", { version: 1 }))
})

test("deleting one trip falls back to another and protects each traveller’s expedition assignments", async () => {
  const { db, trip, send, view, post } = await setup()
  await post()
  const first = await send("second", "expedition", { name: "My list", trips: [trip], budget: "1000" })
  const alt = await send("second", "create", { ...settings, name: "Greece", display: "Bo", budget: "300" })
  await send("owner", "deleteTrip", { version: 1 })
  const hidden = await view("second")
  assert.equal(hidden.trip.id, alt.trip)
  assert.equal(hidden.trips.length, 1)
  assert.equal(hidden.expeditions[0].spent, 0)
  assert.deepEqual(hidden.entries, [])
  assert.equal(hidden.expeditions[0].version, 2)
  await assert.rejects(
    send("second", "expedition", { trip: alt.trip, name: "Other", budget: "200", trips: [trip] }),
  )
  await send("second", "expedition", {
    trip: alt.trip,
    id: first.id,
    version: 2,
    name: "Revised",
    budget: "900",
    trips: [alt.trip],
  })
  await mutate(db, "owner", { action: "restoreTrip", id: trip, version: 2 })
  const back = await view("second")
  assert.equal(back.expeditions[0].spent, 1500)
  assert.ok(back.trips.every((t) => t.expedition === first.id))
  assert.equal(back.expeditions[0].budget, 90000)
  await send("owner", "deleteTrip", { version: 3 })
  await mutate(db, "second", {
    action: "removeExpedition",
    trip: alt.trip,
    id: first.id,
    version: (await snapshot(db, "second")).expeditions[0].version,
  })
  await mutate(db, "owner", { action: "restoreTrip", id: trip, version: 4 })
  assert.equal((await view("second")).trip.expedition, null)
})

test("a traveller can delete a private expedition after their last trip goes into Deleted trips", async () => {
  const { db, trip, send, view } = await setup()
  const group = await send("second", "expedition", { trips: [trip], name: "Private plans", budget: "600" })
  await send("owner", "deleteTrip", { version: 1 })
  const exp = (await snapshot(db, "second")).expeditions[0]
  assert.equal(exp.id, group.id)
  const remove = { action: "removeExpedition", id: group.id, version: exp.version }
  await assert.rejects(mutate(db, "owner", remove))
  await mutate(db, "second", remove)
  assert.deepEqual((await snapshot(db, "second")).expeditions, [])
  await mutate(db, "owner", { action: "restoreTrip", id: trip, version: 2 })
  assert.equal((await view("second")).trip.expedition, null)
})

test("recurring bills pause while a trip is deleted and catch up once after restoration", async () => {
  const { db, trip, send, post, view } = await setup()
  const stop = await send("owner", "group", { name: "Night train", parent: "" })
  await post({ date: "2024-01-31", repeat: "Monthly", until: "2024-03-31", group: stop.id })
  await send("owner", "deleteGroup", { id: stop.id, version: 1 })
  await send("owner", "deleteTrip", { version: 1 })
  assert.deepEqual((await view("second")).trips, [])
  assert.equal((await db.prepare("SELECT count(*) AS n FROM entries").first()).n, 1)
  await mutate(db, "owner", { action: "restoreTrip", id: trip, version: 2 })
  const back = await view("second")
  assert.equal(back.spent, 4500)
  assert.equal(back.net, -4500)
  assert.ok(back.entries.every((e) => e.draft.group === ""))
  assert.equal((await view("owner")).entries.length, 3)
})

test("a bill cannot be filed in a stop or trip deleted while its quote is loading", async (t) => {
  const { send, post, db } = await setup()
  const stop = await send("owner", "group", { name: "Harbour", parent: "" })
  const quote = { base: "EUR", quote: "SGD", rate: 1.5, date: new Date().toISOString().slice(0, 10) }
  let calls = 0
  t.mock.method(globalThis, "fetch", async () => {
    if (++calls === 1) await send("owner", "deleteGroup", { id: stop.id, version: 1 })
    else await send("owner", "deleteTrip", { version: 1 })
    return Response.json(quote)
  })
  await assert.rejects(post({ group: stop.id, source: "Live" }))
  await assert.rejects(post({ source: "Live" }))
  assert.equal(calls, 2)
  assert.equal((await db.prepare("SELECT count(*) AS n FROM entries").first()).n, 0)
})
