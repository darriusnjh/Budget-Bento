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
  const signedOut = await (await call(null, "/")).text()
  assert.match(signedOut, /Sign in with ChatGPT/)
  assert.match(signedOut, /signin-with-chatgpt/)
  assert.match(signedOut, /Budget Bento/)
  assert.doesNotMatch(signedOut, /sign-in-dinner|signInArt|<picture\b|<img[^>]+\.webp/)
  assert.doesNotMatch(signedOut, /Sample trip|Japan in Bloom|Add expense|Ichiran Ramen/)
  const help = await call(null, "/help")
  assert.equal(help.status, 200)
  const guide = await help.text()
  for (const part of [
    "Budget Bento Help",
    "Replay quick tour",
    "Create invite link",
    "Expeditions",
    "Add stop",
    "Split between",
    "My rate",
    "Scan receipt",
    "Auto settle",
    "Export CSV",
    "Deleted trips",
  ])
    assert.ok(guide.includes(part), part)
  assert.doesNotMatch(guide, /oai-authenticated-user|@example\.test/)
  assert.equal((await call(null, "/api", { action: "dismissGuide" })).status, 401)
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
  assert.equal((await json("anne")).showGuide, true)
  await json("anne", { action: "dismissGuide" })
  assert.equal((await json("anne")).showGuide, false)
  assert.equal((await json("bob")).showGuide, true)
  const { trip } = await json("anne", {
    action: "create",
    name: "Lisbon",
    banner: "singapore",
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
  const signedInHelp = await (await call("anne", "/help")).text()
  assert.doesNotMatch(signedInHelp, /Lisbon|@example\.test/)
  assert.ok(!(await json("bob")).showGuide)
  const a = (await json("anne")).me.id,
    b = (await json("bob")).me.id
  const avatar = "/api?avatar=self",
    sharedAvatar = "/api?trip=" + trip + "&avatar=" + a
  const picture = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 255, 217])
  const jpeg = { "content-type": "image/jpeg" }
  assert.equal((await call(null, avatar, picture, jpeg)).status, 401)
  assert.equal((await call("anne", avatar, Buffer.from("<svg/>"), jpeg)).status, 400)
  assert.equal((await call("anne", avatar, Buffer.alloc(262145), jpeg)).status, 400)
  assert.equal((await call("anne", avatar, picture, jpeg)).status, 200)
  const anne = await json("anne")
  assert.ok(anne.me.avatar)
  assert.equal((await json("bob")).trip.banner, "singapore")
  assert.equal(anne.members[0].avatar, anne.me.avatar)
  assert.ok(!(await call("bob", sharedAvatar, picture, jpeg)).ok)
  assert.ok(!(await call("stranger", sharedAvatar)).ok)
  assert.ok(!(await call("bob", avatar)).ok)
  const seen = await call("bob", sharedAvatar)
  assert.equal(seen.headers.get("content-type"), "image/jpeg")
  assert.match(seen.headers.get("cache-control"), /no-store/)
  assert.deepEqual(Buffer.from(await seen.arrayBuffer()), picture)
  assert.equal((await call("anne", avatar, picture, jpeg)).status, 200)
  assert.notEqual((await json("anne")).me.avatar, anne.me.avatar)
  const bucket = await worker.getR2Bucket("BUCKET")
  assert.equal((await bucket.list()).objects.length, 1)
  assert.equal((await call("anne", avatar + "&remove=1", Buffer.alloc(0))).status, 200)
  assert.equal((await bucket.list()).objects.length, 0)
  assert.ok(!(await call("bob", sharedAvatar)).ok)
  assert.ok(!(await json("bob")).members[0].avatar)
  const settings = { action: "settings", trip, name: "Lisbon", currency: "EUR", start: "", end: "" }
  const crop = { zoom: 1.5, x: 44, y: 60 }
  const original = Buffer.concat([picture.subarray(0, -2), Buffer.from([32, 255, 217])])
  async function upload(who, data = {}, bytes = picture) {
    const form = new FormData()
    form.append("data", JSON.stringify({ ...settings, crop, ...data }))
    form.append("source", new Blob([original], { type: "image/jpeg" }), "original.jpg")
    form.append("image", new Blob([bytes], { type: "image/jpeg" }), "view.jpg")
    const payload = new Request("http://localhost", { method: "POST", body: form })
    return call(who, "/api?banner=upload", Buffer.from(await payload.arrayBuffer()), {
      "content-type": payload.headers.get("content-type"),
    })
  }
  assert.equal((await upload(null)).status, 401)
  assert.equal((await upload("bob")).status, 400)
  assert.equal((await upload("anne", { crop: { ...crop, zoom: 0 } })).status, 400)
  assert.equal((await upload("anne", { crop: { ...crop, x: 101 } })).status, 400)
  assert.equal((await upload("anne", {}, Buffer.from("<svg/>"))).status, 400)
  assert.equal((await bucket.list()).objects.length, 0)
  assert.equal((await upload("anne", { expectedBanner: "singapore" })).status, 200)
  const ref = (await json("bob")).trip.banner
  assert.match(ref, /^photo-/)
  const banner = "/api?trip=" + trip + "&banner=" + ref
  const photoSource = banner + "&source=1"
  assert.equal((await call(null, banner)).status, 401)
  assert.equal((await call("stranger", banner)).status, 400)
  assert.equal((await call("bob", photoSource)).status, 400)
  const shown = await call("bob", banner)
  assert.equal(shown.headers.get("content-type"), "image/jpeg")
  assert.equal(shown.headers.get("x-bento-crop"), null)
  assert.match(shown.headers.get("cache-control"), /no-store/)
  assert.deepEqual(Buffer.from(await shown.arrayBuffer()), picture)
  const reopened = await call("anne", photoSource)
  assert.deepEqual(JSON.parse(reopened.headers.get("x-bento-crop")), crop)
  assert.deepEqual(Buffer.from(await reopened.arrayBuffer()), original)
  await json("anne", settings)
  assert.equal((await json("anne")).trip.banner, ref)
  assert.equal((await call("anne", "/api", { ...settings, banner: ref })).status, 400)
  assert.equal((await upload("anne", { expectedBanner: ref })).status, 200)
  assert.equal((await call("bob", banner)).status, 400)
  assert.equal((await upload("anne", { expectedBanner: ref })).status, 400)
  assert.equal((await bucket.list()).objects.length, 2)
  const current = (await json("bob")).trip.banner
  await json("anne", { ...settings, expectedBanner: current, banner: "coast" })
  assert.equal((await bucket.list()).objects.length, 0)
  const created = await upload("first", { action: "create", display: "New", budget: "120" })
  assert.equal(created.status, 200)
  const first = (await json("first")).trip
  assert.match(first.banner, /^photo-/)
  assert.equal((await call("bob", "/api?trip=" + first.id + "&banner=" + first.banner)).status, 400)
  const stop = await json("anne", { action: "group", trip, parent: "", name: "Market", audience: [a, b] })
  const outing = await json("anne", {
    action: "group",
    trip,
    parent: stop.id,
    name: "Rooftop",
    audience: [a],
  })
  assert.deepEqual((await json("cara")).groups, [])
  assert.deepEqual(
    (await json("bob")).groups.map((g) => g.id),
    [stop.id],
  )
  const { id } = await json("anne", {
    action: "expense",
    trip,
    draft: {
      title: "Private lunch",
      date: "2026-12-20",
      category: "Food",
      group: outing.id,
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
  const bob = await json("bob")
  assert.equal(bob.entries[0].draft.group, "")
  assert.ok(!JSON.stringify(bob).includes(outing.id))
  await json("anne", {
    action: "group",
    trip,
    id: stop.id,
    version: 1,
    parent: "",
    name: "Market",
    audience: [a],
  })
  assert.deepEqual((await json("bob")).groups, [])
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
  const c = (await json("cara")).me.id
  const currentBill = (await json("anne")).entries[0]
  const changeSplit = (version, people) => ({
    action: "expense",
    trip,
    id,
    version,
    draft: { ...currentBill.draft, people },
  })
  await json("bob", { action: "comment", trip, id, text: "Original lunch group only" })
  assert.equal((await call("bob", "/api", changeSplit(3, [a, c]))).status, 400)
  await json("anne", changeSplit(3, [a, c]))
  assert.equal((await call("bob", url)).status, 400)
  assert.deepEqual((await json("bob")).entries, [])
  const added = await json("cara")
  assert.equal(added.entries[0].id, id)
  assert.equal(added.entries[0].draft.group, "")
  assert.doesNotMatch(JSON.stringify(added), /Original lunch group only|Rooftop/)
  assert.equal(added.spent, 1645)
  assert.deepEqual(Buffer.from(await (await call("cara", url)).arrayBuffer()), bytes)
  await json("anne", changeSplit(4, [a, b]))
  assert.equal((await call("cara", url)).status, 400)
  assert.equal((await call("bob", url)).status, 200)
  assert.equal(
    (await json("bob")).entries[0].history.some((x) => x.text === "Original lunch group only"),
    true,
  )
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
  const group = { action: "expedition", trip, name: "Atlantic coast", budget: "2000", trips: [trip] }
  const expedition = await json("bob", group)
  assert.equal((await json("bob")).expeditions[0].spent, 1645)
  assert.equal((await json("bob")).trips[0].expedition, expedition.id)
  assert.ok(!JSON.stringify(await json("anne")).includes(expedition.id))
  assert.equal((await call("anne", "/api", { ...group, id: expedition.id, version: 1 })).status, 400)
  await json("bob", { ...group, id: expedition.id, version: 1, budget: "1500" })
  assert.equal((await json("bob")).expeditions[0].budget, 150000)
  const editGroup = { ...group, id: expedition.id, version: 2, budget: "1500" }
  const before = (await bucket.list()).objects.length
  assert.equal((await upload("anne", editGroup)).status, 400)
  assert.equal((await upload("bob", { ...editGroup, crop: { ...crop, zoom: 0 } })).status, 400)
  assert.equal((await bucket.list()).objects.length, before)
  assert.equal((await upload("bob", editGroup)).status, 200)
  const expPhoto = (await json("bob")).expeditions[0].banner
  assert.match(expPhoto, /^photo-/)
  const expUrl = "/api?expedition=" + expedition.id + "&banner=" + expPhoto
  assert.equal((await call(null, expUrl)).status, 401)
  assert.equal((await call("anne", expUrl)).status, 400)
  assert.equal((await call("anne", expUrl + "&source=1")).status, 400)
  assert.equal((await call("bob", "/api?trip=" + trip + "&banner=" + expPhoto)).status, 400)
  const cropView = await call("bob", expUrl)
  assert.deepEqual(Buffer.from(await cropView.arrayBuffer()), picture)
  assert.equal(cropView.headers.get("x-bento-crop"), null)
  const sourceView = await call("bob", expUrl + "&source=1")
  assert.deepEqual(JSON.parse(sourceView.headers.get("x-bento-crop")), crop)
  assert.deepEqual(Buffer.from(await sourceView.arrayBuffer()), original)
  assert.equal((await upload("bob", editGroup)).status, 400)
  assert.equal((await bucket.list()).objects.length, before + 2)
  await json("bob", { ...editGroup, version: 3, name: "New name" })
  assert.equal((await json("bob")).expeditions[0].banner, expPhoto)
  await json("bob", { ...editGroup, version: 4, banner: "dunes", expectedBanner: expPhoto })
  assert.equal((await call("bob", expUrl)).status, 400)
  assert.equal((await bucket.list()).objects.length, before)
  assert.equal((await upload("bob", { ...editGroup, version: 5, expectedBanner: "dunes" })).status, 200)
  await json("bob", { action: "removeExpedition", trip, id: expedition.id, version: 6 })
  assert.equal((await bucket.list()).objects.length, before)
  assert.equal((await json("bob")).trips[0].expedition, null)
  assert.equal((await json("bob")).spent, 1645)
  const deleteStop = { action: "deleteGroup", trip, id: stop.id, version: 2 }
  assert.equal((await call("bob", "/api", deleteStop)).status, 400)
  await json("anne", deleteStop)
  assert.deepEqual((await json("anne")).groups, [])
  assert.equal((await json("bob")).spent, 1645)
  assert.equal((await upload("anne", { expectedBanner: "coast" })).status, 200)
  assert.equal((await call("anne", avatar, picture, jpeg)).status, 200)
  const active = (await json("anne")).trip
  const tripPhoto = "/api?trip=" + trip + "&banner=" + active.banner
  const removeTrip = { action: "deleteTrip", trip, version: active.version }
  assert.equal((await call("bob", "/api", removeTrip)).status, 400)
  await json("anne", removeTrip)
  const trash = await json("anne")
  assert.equal(trash.deletedTrips[0].id, trip)
  assert.equal(trash.trips.length, 0)
  assert.deepEqual((await json("bob")).deletedTrips, [])
  for (const link of [url, tripPhoto, tripPhoto + "&source=1", sharedAvatar]) {
    assert.equal((await call("anne", link)).status, 400)
    assert.equal((await call("bob", link)).status, 400)
  }
  assert.equal((await call("anne", avatar)).status, 200)
  const restore = { action: "restoreTrip", id: trip, version: trash.deletedTrips[0].version }
  assert.equal((await call("bob", "/api", restore)).status, 400)
  await json("anne", restore)
  assert.equal((await json("bob")).spent, 1645)
  for (const link of [url, tripPhoto, sharedAvatar]) assert.equal((await call("bob", link)).status, 200)
  assert.equal((await call("cara", url)).status, 400)
  console.log(
    "Worker checks passed: Help page, tour preferences, split edits, receipt access changes, comment privacy, itinerary deletion, trip recovery, private expeditions, anonymous and cross-site denial, three identities, D1, R2, sign-in, private pictures, custom banners, itinerary, splits, visibility and settlement.",
  )
} finally {
  await worker.dispose()
}
