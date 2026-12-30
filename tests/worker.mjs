import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { Miniflare } from "miniflare"

// Only the isolated, in-memory Worker gets test dispatch identities.
const config = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"))
const worker = new Miniflare({
  modulesRoot: "dist/server",
  modules: [
    "index.js",
    ...readdirSync("dist/server", { recursive: true }).filter((f) => f.endsWith(".js") && f !== "index.js"),
  ].map((f) => ({ type: "ESModule", path: "dist/server/" + f })),
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  d1Databases: ["DB"],
  r2Buckets: ["BUCKET"],
})
try {
  const db = await worker.getD1Database("DB")
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    for (const statement of readFileSync("drizzle/" + file, "utf8").split("--> statement-breakpoint"))
      if (statement.trim()) await db.prepare(statement.trim()).run()
  }
  const call = (user, path = "/api", payload, extra = {}) =>
    worker.dispatchFetch("http://localhost" + path, {
      headers: {
        ...(user
          ? { "oai-authenticated-user-id": user, "oai-authenticated-user-email": user + "@example.test" }
          : {}),
        ...(payload ? { "content-type": "application/json", "X-Bento": "1" } : {}),
        ...extra,
      },
      method: payload ? "POST" : "GET",
      body: payload instanceof Buffer ? payload : JSON.stringify(payload),
    })
  assert.equal((await call(null)).status, 401)
  assert.equal((await call(null, "/api", { action: "create" })).status, 401)
  assert.equal(
    (await call("anne", "/api", { action: "create" }, { "Sec-Fetch-Site": "cross-site" })).status,
    403,
  )
  const json = async (user, payload) => {
    const res = await call(user, "/api", payload)
    const data = await res.json()
    assert.equal(res.status, 200, JSON.stringify(data))
    assert.match(res.headers.get("cache-control"), /no-store/)
    return data
  }
  const { trip } = await json("anne", {
    action: "create",
    name: "Lisbon",
    start: "",
    end: "",
    currency: "EUR",
    display: "Anne",
    budget: "500",
  })
  for (const name of ["bob", "cara"]) {
    const { code } = await json("anne", { action: "invite", trip })
    await json(name, { action: "join", code, budget: "300", display: name })
  }
  const a = (await json("anne")).me.id,
    b = (await json("bob")).me.id
  const { id } = await json("anne", {
    action: "expense",
    trip,
    draft: {
      title: "Private lunch",
      date: "2026-12-20",
      category: "Food",
      group: "",
      note: "",
      amount: "23.50",
      currency: "EUR",
      rate: "1.40",
      source: "Manual",
      refund: false,
      paid: { [a]: "23.50" },
      people: [a, b],
      split: "Equal",
      items: [],
      weights: {},
      repeat: "Never",
    },
  })
  const url = "/api?trip=" + trip + "&receipt=" + id + "&version=1"
  const bytes = readFileSync("public/japan.webp")
  assert.equal((await call("anne", url, bytes, { "Content-Type": "image/webp" })).status, 200)
  const photo = await call("bob", url)
  assert.equal(photo.status, 200)
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), bytes)
  assert.ok(!(await call("cara", url)).ok)
  assert.deepEqual((await json("cara")).entries, [])
  assert.equal((await json("bob")).spent, 1645)
  assert.equal((await json("anne")).net, 1645)
  const request = await json("anne", { action: "request", trip, to: b, amount: "16.45" })
  const report = { action: "payment", trip, to: a, amount: "16.45", requestId: crypto.randomUUID() }
  const payment = await json("bob", report)
  assert.equal(payment.id, request.id)
  await json("anne", { action: "confirm", trip, id: payment.id, version: 2 })
  assert.equal((await json("bob", report)).id, request.id)
  assert.equal((await json("bob")).entries.length, 2)
  assert.equal((await json("bob")).net, 0)
  assert.equal((await json("anne")).spent, 1645)
  assert.deepEqual((await json("cara")).entries, [])
  console.log(
    "Worker checks passed: anonymous and cross-site denial, three identities, D1, R2, splits, visibility and settlement.",
  )
} finally {
  await worker.dispose()
}
