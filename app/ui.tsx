"use client"
import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from "react"
import { BedDouble, BusFront, Camera, Ellipsis, Plane, ShoppingBag, Utensils, X } from "lucide-react"
import {
  type State,
  type Overview,
  type Category,
  type Expedition,
  type Person,
  type Trip,
  tripBanner,
} from "@/lib/model"
import { isPhoto } from "@/lib/banner"
import type { Edit } from "./banner"
import type { Transfer } from "@/lib/ledger"
import type { Transaction } from "@/lib/report"
import { currencies } from "@/lib/rates"

export type Tab = "Expeditions" | "Overview" | "Expenses" | "Itinerary" | "Settle up" | "Reports" | "Activity"
export type ModalName =
  | "Add expense"
  | "Edit expense"
  | "Expense details"
  | "My budget"
  | "New expedition"
  | "Edit expedition"
  | "Delete expedition"
  | "Delete trip"
  | "Deleted trips"
  | "Delete stop"
  | "Delete outing"
  | "New trip"
  | "Join trip"
  | "Travellers"
  | "Trip settings"
  | "Switch trip"
  | "Menu"
  | "Add stop"
  | "Add outing"
  | "Edit stop"
  | "Edit outing"
  | "My profile"
  | "Payment"
  | "Record payment"
  | "Request payment"
  | "Delete expense"
  | "Duplicate expense"
export type Dialog = {
  title: ModalName
  id?: string
  group?: string
  transfer?: Transfer
  code?: string
  transaction?: Transaction
}
export type Command = { action: string; photo?: Edit; [key: string]: unknown }
export type Context = {
  s: State
  overview: Overview
  profile: Person
  busy: boolean
  offline: boolean
  display: string
  accountLink: string
  tab: Tab
  expedition?: Expedition
  go: (tab: Tab, expedition?: string) => void
  open: (title: ModalName, params?: Omit<Dialog, "title">) => void
  save: (data: Command, receipt?: File) => Promise<void>
  selectTrip: (id: string) => void
  close: () => void
  invite: string
}
export const App = createContext<Context | null>(null)
export const useApp = () => useContext(App)!
export const money = (cents: number) =>
  (cents < 0 ? "−" : "") +
  "S$" +
  (Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const shortDate = (d: string, year = false) =>
  d
    ? new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: year ? "numeric" : undefined,
      })
    : ""
export const tripDates = ({ start, end }: Trip) =>
  [shortDate(start, !end || start.slice(0, 4) !== end.slice(0, 4)), shortDate(end, true)]
    .filter(Boolean)
    .join(" – ")
export function person(s: State, id: string, self = true) {
  return self && s.me.id === id ? "You" : (s.members.find((m) => m.id === id)?.name ?? "Traveller")
}
export function groupName(s: State, id: string) {
  const g = s.groups.find((x) => x.id === id)
  return g?.parent ? s.groups.find((x) => x.id === g.parent)?.name + " / " + g.name : (g?.name ?? "")
}
export const bannerUrl = (target: Trip | Expedition) =>
  "/api?" + ("owner" in target ? "trip" : "expedition") + "=" + target.id + "&banner=" + target.banner
export function TripThumb({ trip }: { trip: Trip }) {
  return isPhoto(trip.banner) ? (
    <img className="thumb" alt="" src={bannerUrl(trip)} />
  ) : (
    <span className={"thumb " + tripBanner(trip)} />
  )
}
export function Avatar({ member }: { member: Person }) {
  const { s } = useApp()
  return (
    <span
      aria-hidden="true"
      title={member.name}
      className={"avatar tint" + ((s?.members.findIndex((m) => m.id === member.id) ?? 0) % 5)}
    >
      {member.name
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
      {member.avatar && (
        <img
          key={member.avatar}
          alt=""
          src={
            s
              ? "/api?trip=" + s.trip.id + "&avatar=" + member.id + "&v=" + member.avatar
              : "/api?avatar=self&v=" + member.avatar
          }
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      )}
    </span>
  )
}
export const colors: Record<string, string> = {
  Food: "#ef7044",
  Transport: "#618ce5",
  Accommodation: "#4eae99",
  Activities: "#a17be3",
  Shopping: "#eba843",
  Flights: "#428caa",
  Other: "#9a9da6",
}
const icons = {
  Food: Utensils,
  Transport: BusFront,
  Accommodation: BedDouble,
  Activities: Camera,
  Shopping: ShoppingBag,
  Flights: Plane,
  Other: Ellipsis,
}
export function CategoryIcon({ name }: { name: Category }) {
  const Icon = icons[name]
  return (
    <span className="category" style={{ background: colors[name] + "1e", color: colors[name] }}>
      <Icon size={21} />
    </span>
  )
}
export function Logo() {
  return (
    <div className="logo">
      <img alt="" src="/favicon.svg" width="34" height="34" />
      Budget Bento
    </div>
  )
}
export function Modal({
  title,
  children,
  close,
  busy,
  error,
}: {
  title: string
  children: ReactNode
  close: () => void
  busy: boolean
  error: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-name"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <header>
        <h2 id="dialog-name">{title}</h2>
        <button className="icon" aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      <div className="content">{children}</div>
      {error && (
        <div role="alert" className="alert">
          {error}
        </div>
      )}
    </dialog>
  )
}
const popular = [
  "SGD",
  "EUR",
  "JPY",
  "USD",
  "GBP",
  "MYR",
  "THB",
  "KRW",
  "TWD",
  "CNY",
  "IDR",
  "AUD",
  "HKD",
  "VND",
]
const names = new Intl.DisplayNames("en", { type: "currency" })
export function Currency({ value, change }: { value: string; change: (v: string) => void }) {
  return (
    <select name="currency" aria-label="Currency" value={value} onChange={(e) => change(e.target.value)}>
      {[...popular, ...currencies.filter((c) => !popular.includes(c))].map((c) => (
        <option key={c} value={c}>
          {c} · {names.of(c)}
        </option>
      ))}
    </select>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
export async function api<T>(url: string, init?: RequestInit) {
  const res = await fetch("/api" + url, { ...init, cache: "no-store" })
  if (res.status === 401) throw new Error("Your session expired. Sign in again.")
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw new Error("Connection lost. Refresh and try again.")
  const data = (await res.json()) as T & { error?: string }
  if (!res.ok) throw new Error(data.error || "Please try again.")
  return data as T
}
