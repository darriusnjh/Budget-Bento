import { z } from "zod"
import { isPhoto } from "../lib/banner.ts"
import { calculate, check, limit, minor, nextDate, repeats, splits } from "../lib/ledger.ts"
import {
  banners,
  categories,
  parties,
  personalLedger,
  today,
  type DeletedTrip,
  type Entry,
  type Expense,
  type Expedition,
  type Group,
  type Person,
  type Payment,
  type State,
  type TripSummary,
} from "../lib/model.ts"
import { currencies, quote } from "../lib/rates.ts"

const uuid = z.string().uuid()
const entryId = z.string().max(60)
const required = z.string().trim().min(1)
const name = required.max(60)
const display = required.max(30)
const amount = required.max(26)
const currency = z.string().refine((v) => currencies.includes(v), "Choose a supported currency.")
const date = z.string().date()
const members = z.array(uuid).min(1).max(limit)
const map = z.record(uuid, z.string().max(26))
const settings = z
  .object({
    name,
    start: date.or(z.literal("")),
    end: date.or(z.literal("")),
    currency,
  })
  .refine((d) => !d.end || !d.start || d.start <= d.end, "Check your trip dates.")
const draftSchema = z.object({
  title: required.max(90),
  note: z.string().trim().max(1000),
  category: z.enum(categories),
  date,
  group: uuid.or(z.literal("")),
  currency,
  amount,
  rate: amount,
  source: z.enum(["Live", "Manual"]),
  refund: z.boolean(),
  people: members,
  paid: map,
  split: z.enum(splits),
  weights: map,
  items: z.array(z.object({ name: required.max(60), amount, people: members })).max(100),
  repeat: z.enum(repeats),
  until: date.optional(),
})
const budget = (v: unknown) => minor(amount.parse(v), "SGD")
type Member = Person & { budget: number; preferences: string }
type Row = { data: string; version: number; id: string }
type Result = { trip: string; id?: string; code?: string }
const denied = "This trip or entry is unavailable."
const stale = "This changed on another device. Refresh and try again."
const decode = (r: Row): Entry => ({ ...JSON.parse(r.data), id: r.id, version: r.version })
const now = () => Date.now()

async function membership(db: D1Database, account: string, trip: string) {
  const member = await db
    .prepare(
      `SELECT m.id,m.name,m.budget,m.preferences FROM members m JOIN trips t ON t.id=m.trip
      WHERE m.account=? AND m.trip=? AND t.deletedAt IS NULL`,
    )
    .bind(account, trip)
    .first<Member>()
  check(member, denied)
  return member
}
async function entry(db: D1Database, trip: string, id: string, me: string) {
  const row = await db
    .prepare("SELECT id,data,version FROM entries WHERE id=? AND trip=?")
    .bind(id, trip)
    .first<Row>()
  const e = row && decode(row)
  check(e && parties(e).includes(me), denied)
  return e
}
// A quote or receipt upload can finish after someone deletes the selected destination.
const activeTrip = "EXISTS(SELECT 1 FROM trips WHERE id=? AND deletedAt IS NULL)"
const entryTarget = `${activeTrip} AND (?='' OR EXISTS(SELECT 1 FROM groups WHERE id=? AND trip=?))`
async function update(db: D1Database, trip: string, e: Entry) {
  const group = e.kind === "expense" ? e.draft.group : ""
  const { meta } = await db
    .prepare(
      `UPDATE entries SET data=?,version=version+1 WHERE trip=? AND id=? AND version=? AND ${entryTarget}`,
    )
    .bind(JSON.stringify(e), trip, e.id, e.version, trip, group, group, trip)
    .run()
  check(meta.changes, stale)
}
async function insertPayment(db: D1Database, trip: string, e: Payment) {
  // Match inside the write so a simultaneous request and report cannot create two payments.
  const matches = `SELECT id,data,version FROM entries WHERE trip=? AND
    (id=? OR json_extract(data,'$.reportedId')=? OR
     (json_extract(data,'$.status') IN ('requested','pending')
       AND json_extract(data,'$.from')=? AND json_extract(data,'$.to')=? AND json_extract(data,'$.total')=?))`
  const args = [trip, e.id, e.id, e.from, e.to, e.total]
  const { meta } = await db
    .prepare(
      `INSERT INTO entries(id,trip,data,version)
    SELECT ?,?,?,1 WHERE ${activeTrip} AND NOT EXISTS (${matches}) ON CONFLICT(id) DO NOTHING`,
    )
    .bind(e.id, trip, JSON.stringify(e), trip, ...args)
    .run()
  if (meta.changes) return { trip, id: e.id }
  const row = await db
    .prepare(matches)
    .bind(...args)
    .first<Row>()
  check(row, stale)
  const prior = decode(row)
  check(
    prior.kind === "payment" && prior.from === e.from && prior.to === e.to && prior.total === e.total,
    stale,
  )
  if (prior.reportedId === e.id || (prior.id === e.id && prior.author === e.author))
    return { trip, id: prior.id }
  check(prior.status === "requested", "An identical payment is already awaiting confirmation.")
  if (e.status === "pending") {
    prior.status = "pending"
    prior.reportedId = e.id
    prior.history.push(e.history[0])
    await update(db, trip, prior)
  }
  return { trip, id: prior.id }
}
async function insert(db: D1Database, trip: string, e: Expense) {
  const { meta } = await db
    .prepare(
      `INSERT INTO entries(id,trip,data,version) SELECT ?,?,?,1 WHERE ${entryTarget} ON CONFLICT(id) DO NOTHING`,
    )
    .bind(e.id, trip, JSON.stringify(e), trip, e.draft.group, e.draft.group, trip)
    .run()
  if (meta.changes) return
  const prior = await entry(db, trip, e.id, e.author)
  check(prior.author === e.author && !prior.deleted && prior.kind === "expense", denied)
  check(JSON.stringify(prior.draft) === JSON.stringify(e.draft), stale)
}

// Refresh all my trips before summing shares. Deleted occurrences still count as posted.
async function postRepeats(db: D1Database, account: string) {
  const { results } = await db
    .prepare(
      `
    SELECT e.trip,e.id,e.version,e.data,
      (SELECT json_group_array(c.id) FROM entries c WHERE c.trip=e.trip AND c.id GLOB e.id || '-*') AS posted
    FROM members m JOIN trips t ON t.id=m.trip JOIN entries e ON e.trip=m.trip
    WHERE m.account=? AND t.deletedAt IS NULL AND json_extract(e.data,'$.draft.repeat')!='Never'`,
    )
    .bind(account)
    .all<Row & { trip: string; posted: string }>()
  const pending: D1PreparedStatement[] = []
  const day = today()
  for (const row of results) {
    const e = decode(row)
    if (e.kind !== "expense" || e.deleted) continue
    const trip = row.trip
    const existing = new Set<string>(JSON.parse(row.posted))
    for (let i = 1; i <= 366; i++) {
      const date = nextDate(e.date, e.draft.repeat, i)
      if (date > day || date > e.draft.until!) break
      const id = e.id + "-" + i
      if (existing.has(id)) continue
      const record: Expense = {
        ...e,
        id,
        date,
        receipt: undefined,
        version: 1,
        draft: { ...e.draft, date, repeat: "Never", until: undefined },
        history: [{ time: now(), by: e.author, action: "Repeated expense" }],
      }
      pending.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO entries(id,trip,data,version) SELECT ?,?,?,1 FROM entries WHERE id=? AND trip=? AND version=? AND ${activeTrip}`,
          )
          .bind(id, trip, JSON.stringify(record), e.id, trip, e.version, trip),
      )
    }
  }
  for (let i = 0; i < pending.length; i += 40) await db.batch(pending.slice(i, i + 40))
}

async function visibleGroups(db: D1Database, trip: string, viewer: string): Promise<Group[]> {
  const { results } = await db
    .prepare(
      `
    SELECT g.id,g.name,g.parent,g.audience,g.version,COALESCE(g.creator,t.owner) AS creator
    FROM groups g JOIN trips t ON t.id=g.trip WHERE g.trip=? ORDER BY g.rowid`,
    )
    .bind(trip)
    .all<Omit<Group, "audience"> & { audience: string | null }>()
  const allowed = results
    .map((g) => ({ ...g, audience: g.audience === null ? null : (JSON.parse(g.audience) as string[]) }))
    .filter((g) => !g.audience || g.audience.includes(viewer))
  const stops = new Set(allowed.filter((g) => !g.parent).map((g) => g.id))
  return allowed.filter((g) => !g.parent || stops.has(g.parent))
}

export async function snapshot(db: D1Database, account: string, selected?: string) {
  await postRepeats(db, account)
  const trips = (
    await db
      .prepare(
        `SELECT t.*,m.budget,m.expedition,
      COALESCE(SUM(CASE WHEN NOT COALESCE(json_extract(e.data,'$.deleted'),0)
        THEN json_extract(e.data,'$.shares."'||m.id||'"') END),0) as spent
    FROM trips t JOIN members m ON t.id=m.trip LEFT JOIN entries e ON e.trip=t.id
    WHERE m.account=? AND t.deletedAt IS NULL GROUP BY t.id ORDER BY m.rowid DESC`,
      )
      .bind(account)
      .all<TripSummary>()
  ).results
  const { results: expeditions } = await db
    .prepare(
      "SELECT id,name,budget,banner,version,0 AS spent FROM expeditions WHERE account=? ORDER BY rowid DESC",
    )
    .bind(account)
    .all<Expedition>()
  const { results: deletedTrips } = await db
    .prepare(
      `
    SELECT t.id,t.name,t.deletedAt,t.version FROM trips t JOIN members m ON m.id=t.owner AND m.trip=t.id
    WHERE m.account=? AND t.deletedAt IS NOT NULL ORDER BY t.deletedAt DESC`,
    )
    .bind(account)
    .all<DeletedTrip>()
  let trip = selected ? trips.find((t) => t.id === selected) : trips[0]
  // A member may still have the deleted trip open in another tab.
  if (selected && !trip) {
    check(
      await db.prepare("SELECT 1 FROM members WHERE trip=? AND account=?").bind(selected, account).first(),
      denied,
    )
    trip = trips[0]
  }
  if (!trip) {
    const profile = await db
      .prepare(
        `SELECT
        (SELECT version FROM profiles WHERE account=?) AS avatar,
        NOT EXISTS(SELECT 1 FROM members WHERE account=?)
        AND NOT EXISTS(SELECT 1 FROM guideDismissals WHERE account=?) AS newUser`,
      )
      .bind(account, account, account)
      .first<{ avatar: number | null; newUser: number }>()
    const showGuide = !!profile?.newUser && !profile.avatar && !expeditions.length
    return { trips, expeditions, deletedTrips, avatar: profile?.avatar ?? undefined, showGuide }
  }
  const id = trip.id
  const me = await membership(db, account, id)
  const members = (
    await db
      .prepare(
        `SELECT m.id,m.name,p.version AS avatar FROM members m LEFT JOIN profiles p ON p.account=m.account
        WHERE m.trip=? AND m.account IS NOT NULL ORDER BY m.rowid`,
      )
      .bind(id)
      .all<Person>()
  ).results.map((m) => (m.avatar ? m : ({ id: m.id, name: m.name } as Person)))
  const invites =
    me.id === trip.owner
      ? (
          await db
            .prepare("SELECT id,expires FROM members WHERE trip=? AND account IS NULL AND expires>?")
            .bind(id, now())
            .all<{ id: string; expires: number }>()
        ).results
      : []
  const groups = await visibleGroups(db, id, me.id)
  const visible = new Set(groups.map((g) => g.id))
  const rows = await db.prepare("SELECT id,version,data FROM entries WHERE trip=?").bind(id).all<Row>()
  const mine = personalLedger(rows.results.map(decode), me.id)
  // A shared bill can outlive access to the itinerary it was filed under.
  for (const e of mine.entries) if (e.kind === "expense" && !visible.has(e.draft.group)) e.draft.group = ""
  trip.spent = mine.spent
  const byId = new Map(expeditions.map((e) => [e.id, e]))
  for (const t of trips) {
    const expedition = t.expedition && byId.get(t.expedition)
    if (expedition) expedition.spent += t.spent
  }
  return {
    deletedTrips,
    expeditions,
    trips,
    trip,
    me: {
      ...me,
      avatar: members.find((m) => m.id === me.id)?.avatar,
      preferences: JSON.parse(me.preferences),
    },
    members,
    invites,
    groups,
    ...mine,
  } satisfies State
}

export async function receiptKey(db: D1Database, account: string, trip: string, id: string) {
  const me = await membership(db, account, trip)
  const e = await entry(db, trip, id, me.id)
  check(e.kind === "expense" && !e.deleted && e.receipt, denied)
  return e.receipt
}

function checkJpeg(bytes: ArrayBuffer) {
  const img = new Uint8Array(bytes)
  check(
    img[0] === 255 && img[1] === 216 && img[2] === 255 && img.at(-2) === 255 && img.at(-1) === 217,
    "Choose a valid photo.",
  )
}

const bannerKeys = (ref: string) => ["banners/" + ref, "sources/" + ref]

export async function bannerKey(
  db: D1Database,
  account: string,
  trip: string,
  ref: string,
  original: boolean,
  expedition: string | null,
) {
  check(isPhoto(ref) && !(trip && expedition), denied)
  const visible = expedition
    ? db
        .prepare("SELECT 1 FROM expeditions WHERE id=? AND account=? AND banner=?")
        .bind(expedition, account, ref)
    : db
        .prepare(
          `SELECT 1 FROM members m JOIN trips t ON t.id=m.trip
        WHERE m.trip=? AND m.account=? AND t.deletedAt IS NULL AND t.banner=? AND (?=0 OR t.owner=m.id)`,
        )
        .bind(trip, account, ref, Number(original))
  check(await visible.first(), denied)
  return bannerKeys(ref)[original ? 1 : 0]
}

const cropSchema = z.object({
  zoom: z.number().min(1).max(4),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
})
async function stageBanner(bucket: R2Bucket, files: FormData, ref: string, crop: unknown) {
  const frame = cropSchema.parse(crop)
  const image = files.get("image"),
    source = files.get("source")
  check(
    image instanceof File &&
      source instanceof File &&
      image.type === "image/jpeg" &&
      source.type === "image/jpeg" &&
      image.size <= 1572864 &&
      source.size <= 4194304,
    "Choose a smaller JPEG, PNG or WebP photo.",
  )
  const view = await image.arrayBuffer(),
    original = await source.arrayBuffer()
  checkJpeg(view)
  checkJpeg(original)
  const [key, ownerKey] = bannerKeys(ref)
  const httpMetadata = { contentType: "image/jpeg" }
  await bucket.put(ownerKey, original, { httpMetadata, customMetadata: { crop: JSON.stringify(frame) } })
  await bucket.put(key, view, { httpMetadata })
}

export async function mutate(
  db: D1Database,
  account: string,
  input: unknown,
  bucket?: R2Bucket,
  files?: FormData,
): Promise<Result> {
  const data = z.record(z.unknown()).parse(input)
  const action = required.parse(data.action)
  const id =
    data.requestId && ["expense", "payment", "request"].includes(action)
      ? uuid.parse(data.requestId)
      : crypto.randomUUID()
  check(!files || action === "create" || action === "settings" || action === "expedition", denied)
  if (action === "dismissGuide") {
    await db.prepare("INSERT OR IGNORE INTO guideDismissals(account) VALUES(?)").bind(account).run()
    return { trip: "" }
  }
  async function saveBanner(prior: string | null, save: (next: string | null) => Promise<void>) {
    const banner = z.enum(banners).nullable().optional().parse(data.banner)
    if (data.expectedBanner !== undefined || (isPhoto(prior) && (files || banner !== undefined)))
      check(data.expectedBanner === prior, stale)
    const next = files ? "photo-" + crypto.randomUUID() : banner === undefined ? prior : banner
    const replace = isPhoto(prior) && prior !== next
    if ((files || replace) && !bucket) throw Error("Missing storage")
    try {
      if (files) await stageBanner(bucket!, files, next!, data.crop)
      await save(next)
    } catch (error) {
      if (files) await bucket!.delete(bannerKeys(next!))
      throw error
    }
    if (replace) await bucket!.delete(bannerKeys(prior))
  }
  let expedition: string | null = null
  if ((action === "create" || action === "join") && data.expedition) {
    expedition = uuid.parse(data.expedition)
    check(
      await db
        .prepare("SELECT 1 FROM expeditions WHERE account=? AND id=?")
        .bind(account, expedition)
        .first(),
      denied,
    )
  }
  function writeTrip(member: string, statements: D1PreparedStatement[]) {
    if (expedition)
      statements.push(
        db
          .prepare(
            `UPDATE expeditions SET version=version+1 WHERE id=? AND account=?
      AND EXISTS(SELECT 1 FROM members WHERE id=? AND account=?)`,
          )
          .bind(expedition, account, member, account),
      )
    return db.batch(statements)
  }
  if (action === "create" || action === "settings") {
    const { name, start, end, currency } = settings.parse(data)
    const create = action === "create",
      trip = create ? id : uuid.parse(data.trip)
    const current = create
      ? { owner: crypto.randomUUID(), banner: null }
      : await db
          .prepare(
            `SELECT t.owner,t.banner FROM trips t JOIN members m ON t.owner=m.id AND t.id=m.trip
        WHERE t.id=? AND m.account=? AND t.deletedAt IS NULL`,
          )
          .bind(trip, account)
          .first<{ owner: string; banner: string | null }>()
    check(
      current && (create || data.expectedMember === undefined || data.expectedMember === current.owner),
      denied,
    )
    await saveBanner(current.banner, async (next) => {
      const statements = create
        ? [
            db
              .prepare("INSERT INTO trips(id,owner,name,start,end,currency,banner) VALUES (?,?,?,?,?,?,?)")
              .bind(trip, current.owner, name, start, end, currency, next),
            db
              .prepare("INSERT INTO members(id,account,trip,name,budget,expedition) VALUES (?,?,?,?,?,?)")
              .bind(
                current.owner,
                account,
                trip,
                display.parse(data.display),
                budget(data.budget),
                expedition,
              ),
          ]
        : [
            db
              .prepare(
                "UPDATE trips SET name=?,start=?,end=?,currency=?,banner=?,version=version+1 WHERE id=? AND owner=? AND banner IS ? AND deletedAt IS NULL",
              )
              .bind(name, start, end, currency, next, trip, current.owner, current.banner),
          ]
      const [write] = await writeTrip(current.owner, statements)
      check(write.meta.changes, stale)
    })
    return { trip }
  }
  if (action === "join") {
    const code = uuid.parse(data.code)
    const invite = await db
      .prepare(
        "SELECT m.id,m.trip FROM members m JOIN trips t ON t.id=m.trip WHERE m.invite=? AND m.expires>? AND t.deletedAt IS NULL",
      )
      .bind(code, now())
      .first<{ id: string; trip: string }>()
    check(invite, "This invite is invalid or expired.")
    const { trip } = invite
    const claim = db
      .prepare(
        `UPDATE members SET account=?,name=?,budget=?,expedition=?,invite=NULL,expires=NULL
      WHERE trip=? AND invite=? AND expires>? AND account IS NULL AND EXISTS(SELECT 1 FROM trips WHERE id=members.trip AND deletedAt IS NULL) AND NOT EXISTS(SELECT 1 FROM members WHERE trip=? AND account=?)`,
      )
      .bind(
        account,
        display.parse(data.display),
        budget(data.budget),
        expedition,
        trip,
        code,
        now(),
        trip,
        account,
      )
    const [write] = await writeTrip(invite.id, [claim])
    check(write.meta.changes, "Invite already used or you are already a member.")
    return { trip }
  }
  if (action === "deleteTrip" || action === "restoreTrip") {
    const deleting = action === "deleteTrip"
    const key = uuid.parse(deleting ? data.trip : data.id)
    const version = z.number().int().positive().parse(data.version)
    const owner = await db
      .prepare(
        `
      SELECT t.owner FROM trips t JOIN members m ON m.trip=t.id AND m.id=t.owner
      WHERE m.account=? AND t.id=?`,
      )
      .bind(account, key)
      .first<{ owner: string }>()
    check(
      owner && (!deleting || data.expectedMember === undefined || data.expectedMember === owner.owner),
      denied,
    )
    const match = "id=? AND owner=? AND version=? AND deletedAt IS " + (deleting ? "NULL" : "NOT NULL")
    const args = [key, owner.owner, version]
    // Only a current confirmation can invalidate invitations and refresh linked budgets.
    const writes = [
      db
        .prepare(
          `UPDATE expeditions SET version=version+1
      WHERE id IN (SELECT expedition FROM members WHERE trip=?)
      AND EXISTS(SELECT 1 FROM trips WHERE ${match})`,
        )
        .bind(key, ...args),
    ]
    if (deleting)
      writes.push(
        db
          .prepare(
            `DELETE FROM members WHERE trip=? AND account IS NULL
      AND EXISTS(SELECT 1 FROM trips WHERE ${match})`,
          )
          .bind(key, ...args),
      )
    writes.push(
      db
        .prepare(`UPDATE trips SET deletedAt=?,version=version+1 WHERE ${match}`)
        .bind(deleting ? now() : null, ...args),
    )
    const saved = await db.batch(writes)
    check(saved.at(-1)?.meta.changes, stale)
    return { trip: deleting ? "" : key }
  }
  const managingExpedition = action === "expedition" || action === "removeExpedition"
  const trip = managingExpedition && data.trip === undefined ? "" : uuid.parse(data.trip)
  const me = trip ? await membership(db, account, trip) : null
  if (data.expectedMember !== undefined)
    check(data.expectedMember === me?.id, "Account changed. Return to the original account.")
  if (managingExpedition) {
    const creating = action === "expedition" && data.id === undefined
    const key = creating ? id : uuid.parse(data.id)
    const version = creating ? 1 : z.number().int().parse(data.version)
    const current = creating
      ? { banner: null }
      : await db
          .prepare("SELECT banner FROM expeditions WHERE id=? AND account=? AND version=?")
          .bind(key, account, version)
          .first<{ banner: string | null }>()
    check(current, stale)
    if (action === "removeExpedition") {
      if (isPhoto(current.banner) && !bucket) throw Error("Missing storage")
      const { meta } = await db
        .prepare("DELETE FROM expeditions WHERE account=? AND id=? AND version=?")
        .bind(account, key, version)
        .run()
      check(meta.changes, stale)
      if (isPhoto(current.banner)) await bucket!.delete(bannerKeys(current.banner))
      return { trip }
    }
    const label = name.parse(data.name),
      cap = budget(data.budget)
    const selected = z.array(uuid).parse(data.trips)
    const ids = JSON.stringify(selected)
    const { results } = await db
      .prepare(
        `SELECT m.trip,m.expedition FROM members m JOIN trips t ON m.trip=t.id
          WHERE m.account=? AND t.deletedAt IS NULL AND m.trip IN (SELECT value FROM json_each(?))`,
      )
      .bind(account, ids)
      .all<{ trip: string; expedition: string | null }>()
    check(results.length === selected.length, "Choose only your own trips, once each.")
    const moves = z.record(uuid, uuid).parse(data.moves ?? {})
    const moved = results.filter((t) => t.expedition && t.expedition !== key)
    check(
      moved.every((t) => moves[t.trip] === t.expedition),
      stale,
    )
    await saveBanner(current.banner, async (next) => {
      const save = creating
        ? db
            .prepare("INSERT INTO expeditions(id,account,name,budget,banner) VALUES(?,?,?,?,?)")
            .bind(key, account, label, cap, next)
        : db
            .prepare(
              "UPDATE expeditions SET name=?,budget=?,banner=?,version=version+1 WHERE id=? AND account=? AND version=?",
            )
            .bind(label, cap, next, key, account, version)
      // Guard the whole move with the destination revision, then advance it last on edits.
      const assign = db
        .prepare(
          `
      WITH chosen AS (SELECT value FROM json_each(?))
      UPDATE members SET expedition=CASE WHEN trip IN chosen THEN ? END
      WHERE account=? AND (expedition=? OR trip IN chosen)
        AND EXISTS(SELECT 1 FROM trips WHERE id=members.trip AND deletedAt IS NULL)
        AND EXISTS(SELECT 1 FROM expeditions WHERE id=? AND account=? AND version=?)`,
        )
        .bind(ids, key, account, key, key, account, version)
      const changes = [assign]
      if (moved.length)
        changes.unshift(
          db
            .prepare(
              `
      UPDATE expeditions SET version=version+1 WHERE account=? AND id IN (SELECT value FROM json_each(?))
      AND EXISTS(SELECT 1 FROM expeditions WHERE id=? AND account=? AND version=?)`,
            )
            .bind(account, JSON.stringify(moved.map((t) => t.expedition)), key, account, version),
        )
      if (creating) changes.unshift(save)
      else changes.push(save)
      const writes = await db.batch(changes)
      check(writes[creating ? 0 : writes.length - 1].meta.changes, stale)
    })
    return { trip, id: key }
  }
  check(me, denied)
  const by = me.id
  const isOwner = async () =>
    check(await db.prepare("SELECT 1 FROM trips WHERE id=? AND owner=?").bind(trip, by).first(), denied)
  const people = async () =>
    (
      await db
        .prepare("SELECT id FROM members WHERE trip=? AND account IS NOT NULL")
        .bind(trip)
        .all<{ id: string }>()
    ).results.map((m) => m.id)
  if (action === "invite") {
    await isOwner()
    const code = crypto.randomUUID()
    const { meta } = await db
      .prepare(
        `INSERT INTO members(id,trip,name,budget,invite,expires)
      SELECT ?,?,'',0,?,? WHERE ${activeTrip}
      AND (SELECT count(*) FROM members WHERE trip=? AND (account IS NOT NULL OR expires>?))<?`,
      )
      .bind(id, trip, code, now() + 7 * 86400000, trip, trip, now(), limit)
      .run()
    check(
      meta.changes,
      "Up to " + limit + " travellers including pending invites. Revoke a link to free a place.",
    )
    return { trip, id, code }
  }
  if (action === "revoke") {
    await isOwner()
    await db
      .prepare("DELETE FROM members WHERE trip=? AND id=? AND account IS NULL")
      .bind(trip, uuid.parse(data.id))
      .run()
    return { trip }
  }
  if (action === "budget") {
    await db.prepare("UPDATE members SET budget=? WHERE id=?").bind(budget(data.budget), by).run()
    return { trip }
  }
  if (action === "preferences") {
    const prefs = z
      .object({ people: members, split: z.enum(["Equal", "Shares", "Percent"]), weights: map })
      .parse(data)
    const ids = await people()
    check(
      prefs.people.every((p) => ids.includes(p)),
      denied,
    )
    await db.prepare("UPDATE members SET preferences=? WHERE id=?").bind(JSON.stringify(prefs), by).run()
    return { trip }
  }
  if (action === "deleteGroup") {
    const group = (await visibleGroups(db, trip, by)).find((g) => g.id === data.id)
    check(group && group.creator === by, denied)
    check(data.version === group.version, stale)
    const guard = `${activeTrip} AND EXISTS(SELECT 1 FROM groups WHERE trip=? AND id=? AND version=?)`
    const args = [trip, group.id, group.id, trip, trip, group.id, group.version]
    // Clear grouping even on deleted or recurring bills. The split and its audience stay intact.
    const [, removed] = await db.batch([
      db
        .prepare(
          `UPDATE entries SET data=json_set(data,'$.draft.group',''),version=version+1
        WHERE trip=? AND json_extract(data,'$.draft.group') IN (
          SELECT id FROM groups WHERE trip=entries.trip AND (id=? OR parent=?))
        AND ${guard}`,
        )
        .bind(...args),
      db.prepare(`DELETE FROM groups WHERE trip=? AND (id=? OR parent=?) AND ${guard}`).bind(...args),
    ])
    check(removed.meta.changes, stale)
    return { trip }
  }
  if (action === "group") {
    const parent = uuid.or(z.literal("")).parse(data.parent)
    const groups = await visibleGroups(db, trip, by)
    const stop = groups.find((g) => g.id === parent && !g.parent)
    check(!parent || stop, "Select a stop you can see.")
    const audience = members.nullable().parse(data.audience ?? null)
    if (audience) {
      const allowed = stop?.audience ?? (await people())
      check(
        audience.includes(by) &&
          new Set(audience).size === audience.length &&
          audience.every((p) => allowed.includes(p)),
        "Choose yourself and travellers who can see this stop.",
      )
    }
    const label = name.parse(data.name)
    const access = audience && JSON.stringify(audience)
    if (data.id !== undefined) {
      const group = groups.find((g) => g.id === data.id)
      check(group && group.creator === by && group.parent === parent, denied)
      check(group.version === data.version && data.audience !== undefined, stale)
      const { meta } = await db
        .prepare(
          `UPDATE groups SET name=?,audience=?,version=version+1 WHERE id=? AND trip=? AND version=? AND ${activeTrip}`,
        )
        .bind(label, access, group.id, trip, group.version, trip)
        .run()
      check(meta.changes, stale)
      return { trip, id: group.id }
    }
    const { meta } = await db
      .prepare(
        `INSERT INTO groups(id,trip,parent,name,creator,audience)
        SELECT ?,?,?,?,?,? WHERE ${activeTrip}
        AND (?='' OR EXISTS(SELECT 1 FROM groups WHERE id=? AND trip=? AND version=?))`,
      )
      .bind(id, trip, parent, label, by, access, trip, parent, parent, trip, stop?.version ?? 0)
      .run()
    check(meta.changes, stale)
    return { trip, id }
  }
  const time = now()
  const old = data.id !== undefined ? await entry(db, trip, entryId.parse(data.id), by) : null
  if (old && action !== "comment") check(old.version === data.version, stale)
  if (action === "expense") {
    if (old) check(old.kind === "expense" && old.author === by && !old.deleted, denied)
    const d = draftSchema.parse(data.draft)
    if (d.group || old?.draft.group) {
      const groups = await visibleGroups(db, trip, by)
      if (d.group)
        check(
          groups.some((g) => g.id === d.group),
          "Select a stop or outing you can see.",
        )
      else if (old && !groups.some((g) => g.id === old.draft.group)) d.group = old.draft.group
    }
    if (d.repeat !== "Never") {
      check(
        d.until && d.until >= d.date && d.until < nextDate(d.date, d.repeat, 367),
        "Choose an end date within 366 repeats.",
      )
      check(
        !old || (old.draft.repeat === d.repeat && old.date === d.date),
        "Stop the old series and create a new one to reschedule.",
      )
    }
    let rateDate: string | undefined
    if (d.source === "Live" && d.currency !== "SGD") {
      if (
        old &&
        old.draft.source === "Live" &&
        d.currency === old.draft.currency &&
        d.rate === old.draft.rate
      )
        rateDate = old.draft.rateDate
      else {
        const live = await quote(d.currency)
        check(live.rate === d.rate, "The quote changed. Refresh it or use a manual rate.")
        rateDate = live.date
      }
    }
    const record: Expense = {
      id: old?.id ?? id,
      version: old?.version ?? 1,
      kind: "expense",
      date: d.date,
      author: by,
      draft: { ...d, rateDate },
      ...calculate(d),
      receipt: old?.receipt,
      history: old?.history ?? [],
    }
    const ids = await people(),
      involved = parties(record)
    check(
      involved.includes(by) && involved.every((p) => ids.includes(p)),
      "Include yourself as a payer or participant and use only trip members.",
    )
    const previous = old && parties(old)
    const changed = previous && previous.join() !== involved.join()
    // Freeze each earlier event's audience once, including on bills saved before split editing.
    if (changed) for (const event of record.history) event.audience ??= previous
    record.history.push({
      time,
      by,
      action: changed ? "Changed expense participants" : old ? "Edited expense" : "Added expense",
    })
    if (old) await update(db, trip, record)
    else await insert(db, trip, record)
    return { trip, id: record.id }
  }
  if (action === "payment" || action === "request") {
    const other = uuid.parse(data.to)
    const total = budget(data.amount)
    check(
      total > 0 && total <= 9999999999 && by !== other && (await people()).includes(other),
      "Check the traveller and amount.",
    )
    const sent = action === "payment"
    const paypal =
      !sent && data.paypal
        ? z
            .string()
            .trim()
            .regex(/^[A-Za-z0-9]{1,20}$/, "Enter the PayPal.Me username only.")
            .parse(data.paypal)
        : undefined
    return insertPayment(db, trip, {
      id,
      version: 1,
      kind: "payment",
      author: by,
      date: today(),
      total,
      paypal,
      from: sent ? by : other,
      to: sent ? other : by,
      status: sent ? "pending" : "requested",
      history: [{ time, by, action: sent ? "Reported payment" : "Requested payment" }],
    })
  }
  check(old, denied)
  let label: string
  if (action === "comment") {
    check(!old.deleted, denied)
    old.history.push({ time, by, action: "Commented", text: required.max(500).parse(data.text) })
    check(old.history.length <= 500, "This discussion is full.")
    await update(db, trip, old)
    return { trip }
  }
  if (old.kind === "expense") {
    check(old.author === by, denied)
    if (action === "stop" && !old.deleted && old.draft.repeat !== "Never") {
      old.draft.repeat = "Never"
      label = "Stopped repeats"
    } else {
      check((action === "delete" && !old.deleted) || (action === "restore" && old.deleted), denied)
      old.deleted = action === "delete"
      label = old.deleted ? "Deleted expense" : "Restored expense"
    }
  } else if (action === "confirm" && old.to === by && old.status === "pending") {
    old.status = "confirmed"
    label = "Confirmed payment"
  } else if (action === "sent" && old.from === by && old.status === "requested") {
    old.status = "pending"
    label = "Reported payment"
  } else {
    check(action === "cancel" && (old.status === "pending" || old.status === "requested"), denied)
    old.status = "cancelled"
    label = "Cancelled payment"
  }
  old.history.push({ time, by, action: label })
  await update(db, trip, old)
  return { trip }
}

export async function attachReceipt(
  db: D1Database,
  bucket: R2Bucket,
  account: string,
  trip: string,
  id: string,
  version: number,
  bytes: ArrayBuffer,
) {
  const me = await membership(db, account, trip)
  const e = await entry(db, trip, id, me.id)
  check(e.kind === "expense" && !e.deleted && e.author === me.id && !e.receipt, denied)
  check(e.version === version, stale)
  const start = new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength))
  const matches = (...values: number[]) => values.every((v, i) => start[i] === v)
  const mime = matches(137, 80, 78, 71, 13, 10, 26, 10)
    ? "image/png"
    : matches(255, 216, 255)
      ? "image/jpeg"
      : matches(82, 73, 70, 70) && String.fromCharCode(...start.slice(8)) === "WEBP"
        ? "image/webp"
        : null
  check(mime && bytes.byteLength <= 5 * 1024 * 1024, "Use a PNG, JPEG or WebP image up to 5 MB.")
  const key = crypto.randomUUID()
  await bucket.put(key, bytes, { httpMetadata: { contentType: mime } })
  e.receipt = key
  e.history.push({ time: now(), by: me.id, action: "Attached receipt" })
  try {
    await update(db, trip, e)
  } catch (error) {
    await bucket.delete(key)
    throw error
  }
}

export async function avatarKey(db: D1Database, account: string, trip: string, member: string) {
  const query =
    member === "self"
      ? db.prepare("SELECT photo FROM profiles WHERE account=?").bind(account)
      : db
          .prepare(
            `SELECT p.photo FROM members me JOIN trips t ON t.id=me.trip AND t.deletedAt IS NULL
      JOIN members other ON other.trip=me.trip JOIN profiles p ON p.account=other.account
      WHERE me.account=? AND me.trip=? AND other.id=?`,
          )
          .bind(account, trip, member)
  const row = await query.first<{ photo: string }>()
  check(row, "Picture unavailable.")
  return row.photo
}

export async function saveAvatar(
  db: D1Database,
  bucket: R2Bucket,
  account: string,
  bytes: ArrayBuffer | null,
) {
  const key = "avatars/" + crypto.randomUUID()
  if (bytes) {
    checkJpeg(bytes)
    await bucket.put(key, bytes, { httpMetadata: { contentType: "image/jpeg" } })
  }
  // Read and replace together so simultaneous uploads clean up only the previous object.
  let previous
  try {
    const [before] = await db.batch<{ photo: string }>([
      db.prepare("SELECT photo FROM profiles WHERE account=?").bind(account),
      bytes
        ? db
            .prepare(
              `INSERT INTO profiles(account,photo,version) VALUES(?,?,1)
        ON CONFLICT(account) DO UPDATE SET photo=excluded.photo,version=version+1`,
            )
            .bind(account, key)
        : db.prepare("DELETE FROM profiles WHERE account=?").bind(account),
    ])
    previous = before.results[0]?.photo
  } catch (error) {
    if (bytes) await bucket.delete(key)
    throw error
  }
  if (previous) await bucket.delete(previous)
}
