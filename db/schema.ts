import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core"

export const trips = sqliteTable("trips", {
  id: text().primaryKey(),
  owner: text().notNull(),
  name: text().notNull(),
  start: text().notNull(),
  end: text().notNull(),
  deletedAt: integer(),
  version: integer().notNull().default(1),
  currency: text().notNull(),
  banner: text(),
})
const trip = () =>
  text("trip")
    .notNull()
    .references(() => trips.id)

export const expeditions = sqliteTable(
  "expeditions",
  {
    id: text().primaryKey(),
    account: text().notNull(),
    name: text().notNull(),
    budget: integer().notNull(),
    banner: text(),
    version: integer().notNull().default(1),
  },
  (t) => [index("account_expeditions").on(t.account)],
)

export const members = sqliteTable(
  "members",
  {
    id: text().primaryKey(),
    trip: trip(),
    account: text(),
    expedition: text().references(() => expeditions.id, { onDelete: "set null" }),
    name: text().notNull(),
    budget: integer().notNull(),
    invite: text().unique(),
    expires: integer(),
    preferences: text().notNull().default("{}"),
  },
  (t) => [uniqueIndex("account_trip").on(t.account, t.trip), index("trip_people").on(t.trip)],
)

export const groups = sqliteTable(
  "groups",
  {
    id: text().primaryKey(),
    trip: trip(),
    name: text().notNull(),
    parent: text().notNull(),
    creator: text(),
    audience: text(),
    version: integer().notNull().default(1),
  },
  (t) => [index("trip_groups").on(t.trip)],
)

export const guideDismissals = sqliteTable("guideDismissals", {
  account: text().primaryKey(),
})

export const profiles = sqliteTable("profiles", {
  account: text().primaryKey(),
  photo: text().notNull(),
  version: integer().notNull(),
})

export const entries = sqliteTable(
  "entries",
  {
    id: text().primaryKey(),
    trip: trip(),
    version: integer().notNull(),
    data: text().notNull(),
  },
  (t) => [index("trip_entries").on(t.trip)],
)
