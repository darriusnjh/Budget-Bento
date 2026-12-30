"use client"
import { useEffect, useRef, useState } from "react"
import {
  Activity as History,
  ArrowLeftRight,
  CalendarDays,
  ChartPie,
  ChevronsUpDown,
  Compass,
  Ellipsis,
  LayoutGrid,
  Link2,
  LogOut,
  Map as MapIcon,
  Camera,
  Plus,
  ReceiptText,
  Settings2,
  UserPlus,
  UsersRound,
} from "lucide-react"
import { ThemeSwitch, inviteCode } from "./access"
import { HelpLink, QuickTour } from "./guide"
import { type State, type Draft, type Overview as TripOverview } from "@/lib/model"
import { bannerFiles } from "./banner"
import {
  App,
  Avatar,
  TripThumb,
  Logo,
  Modal,
  api,
  tripDates,
  useApp,
  type Command,
  type Dialog,
  type ModalName,
  type Tab,
} from "./ui"
import { Activity, Expeditions, Expenses, Itinerary, Overview, Reports, Settle } from "./views"
import { DialogBody, TripForm, DeletedTripsLink } from "./dialogs"

const sections = {
  Overview: [LayoutGrid, Overview],
  Expenses: [ReceiptText, Expenses],
  Itinerary: [MapIcon, Itinerary],
  "Settle up": [ArrowLeftRight, Settle],
  Reports: [ChartPie, Reports],
  Activity: [History, Activity],
} as const
function Nav() {
  const { tab, s, go, accountLink, open } = useApp()
  return (
    <>
      <nav aria-label="Travel" className="travelNav">
        <button aria-current={tab === "Expeditions" ? "page" : undefined} onClick={() => go("Expeditions")}>
          <Compass /> Expeditions
        </button>
      </nav>
      <button className="switch" onClick={() => open("Switch trip")} aria-label="Switch trip">
        <TripThumb trip={s.trip} />
        <span>
          <b>{s.trip.name}</b>
          <small>Switch trip</small>
        </span>
        <ChevronsUpDown size={17} />
      </button>
      <nav aria-label="Trip">
        {(Object.keys(sections) as (keyof typeof sections)[]).map((key) => {
          const Icon = sections[key][0]
          return (
            <button key={key} aria-current={tab === key ? "page" : undefined} onClick={() => go(key)}>
              <Icon />
              {key}
            </button>
          )
        })}
      </nav>
      <nav className="secondary" aria-label="Manage">
        <button onClick={() => open("Travellers")}>
          <UsersRound />
          Travellers
        </button>
        {s.trip.owner === s.me.id && (
          <button onClick={() => open("Trip settings")}>
            <Settings2 />
            Trip settings
          </button>
        )}
        <HelpLink />
      </nav>
      <div className="lower">
        <nav>
          <button onClick={() => open("New trip")}>
            <Plus />
            New trip
          </button>
          <button onClick={() => open("Join trip")}>
            <Link2 />
            Join trip
          </button>
        </nav>
        <div className="account">
          <button
            className="inline profileLink"
            onClick={() => open("My profile")}
            aria-label="My profile"
            title="My profile"
          >
            <Avatar member={s.me} />
            <b>{s.me.name}</b>
            <Camera size={16} />
          </button>
          <a aria-label="Sign out" title="Sign out" className="icon" href={accountLink} target="_top">
            <LogOut size={18} />
          </a>
        </div>
      </div>
    </>
  )
}

function TripHeader() {
  const { s, open, tab, go, expedition } = useApp()
  const when = tripDates(s.trip)
  return (
    <header className="top">
      <div>
        {tab === "Overview" && expedition && (
          <button className="inline parentLink" onClick={() => go("Expeditions", expedition.id)}>
            <Compass size={16} />
            {expedition.name}
          </button>
        )}
        <div className="headline">
          <h1>{tab === "Overview" ? s.trip.name : tab}</h1>
        </div>
        <div className="meta">
          {tab === "Overview" && when ? (
            <span>
              <CalendarDays size={16} />
              {when}
            </span>
          ) : (
            <button onClick={() => open("Switch trip")}>
              {tab === "Overview" ? "Switch trip" : s.trip.name}
            </button>
          )}
          <button onClick={() => open("Travellers")}>
            <UsersRound size={16} />
            {s.members.length} traveller{s.members.length !== 1 ? "s" : ""}
          </button>
        </div>
      </div>
      <div className="topRight">
        <ThemeSwitch />
        <button className="faces" onClick={() => open("Travellers")} aria-label="Travellers and invites">
          {s.members.slice(0, 4).map((m) => (
            <Avatar key={m.id} member={m} />
          ))}
          {s.members.length > 4 && <span className="avatar">+{s.members.length - 4}</span>}
          {s.trip.owner === s.me.id && (
            <span className="avatar addPerson">
              <UserPlus size={16} />
            </span>
          )}
        </button>
        <button className="primary add" onClick={() => open("Add expense")}>
          <Plus size={19} />
          Add expense
        </button>
      </div>
    </header>
  )
}

function Workspace() {
  const { open, tab, go } = useApp()
  const Page = tab === "Expeditions" ? Expeditions : sections[tab][1]
  const add = tab === "Expeditions" ? "New trip" : "Add expense"
  return (
    <>
      <aside>
        <Logo />
        <Nav />
      </aside>
      <main>
        <div className="mobileTop">
          <Logo />
          <ThemeSwitch />
          <button onClick={() => open("Switch trip")} className="text">
            Switch trip
          </button>
        </div>
        {tab !== "Expeditions" && <TripHeader />}
        <Page />
      </main>
      <nav className="mobileNav" aria-label="Mobile">
        <button aria-current={tab === "Overview" ? "page" : undefined} onClick={() => go("Overview")}>
          <LayoutGrid />
          Overview
        </button>
        <button aria-current={tab === "Expenses" ? "page" : undefined} onClick={() => go("Expenses")}>
          <ReceiptText />
          Expenses
        </button>
        <button className="fab" aria-label={add} onClick={() => open(add)}>
          <Plus />
        </button>
        <button aria-current={tab === "Settle up" ? "page" : undefined} onClick={() => go("Settle up")}>
          <ArrowLeftRight />
          Settle up
        </button>
        <button onClick={() => open("Menu")}>
          <Ellipsis />
          More
        </button>
      </nav>
    </>
  )
}

function Welcome() {
  const { accountLink, open, profile, overview } = useApp()
  const returning = overview.deletedTrips.length > 0 || overview.expeditions.length > 0
  const [join, set] = useState(false)
  return (
    <div className="welcome">
      <div className="between">
        <Logo />
        <ThemeSwitch />
        <button onClick={() => open("My profile")} aria-label="My profile" title="My profile">
          <Avatar member={profile} />
        </button>
        <a href={accountLink} className="text" target="_top">
          Sign out
        </a>
      </div>
      {returning && (
        <section className="panel">
          <div className="intro stack">
            <DeletedTripsLink />
            {overview.expeditions.length > 0 && (
              <>
                <h2>Your expeditions</h2>
                {overview.expeditions.map((e) => (
                  <button
                    className="personRow"
                    key={e.id}
                    onClick={() => open("Edit expedition", { id: e.id })}
                  >
                    <Compass size={18} />
                    <span>{e.name}</span>
                    <b>Edit</b>
                  </button>
                ))}
              </>
            )}
          </div>
        </section>
      )}
      <div className="panel">
        <div className="cover coast" />
        <div className="intro">
          <div className="between">
            <h1>{join ? "Join a trip" : returning ? "Plan a trip" : "Plan your first trip"}</h1>
            <HelpLink />
          </div>
          <p>
            {join
              ? "Enter the single-use link shared by the trip organiser."
              : "Choose a spending currency for new expenses. Everyone sets a private budget in SGD."}
          </p>
          <TripForm key={join ? "join" : "create"} mode={join ? "Join trip" : "New trip"} />
          <button className="text" onClick={() => set(!join)}>
            {join ? "Create a trip instead" : "Have an invite? Join a trip"}
          </button>
        </div>
      </div>
    </div>
  )
}

type Props = { display: string; accountLink: string }
export default function Dashboard({ display, accountLink }: Props) {
  const [avatar, setAvatar] = useState<number>()
  const [overview, setState] = useState<TripOverview | State>({
    trips: [],
    expeditions: [],
    deletedTrips: [],
  })
  const s = "trip" in overview ? overview : null
  const [tab, setTab] = useState<Tab>("Overview")
  const [expeditionId, setExpeditionId] = useState<string>()
  const expedition =
    s?.expeditions.find((e) => e.id === (expeditionId ?? s.trip.expedition)) ??
    (tab === "Expeditions" ? s?.expeditions[0] : undefined)
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [guide, setGuide] = useState(false)
  const [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [invite, setInvite] = useState("")
  const [offline, setOffline] = useState(false)
  const [queue, setQueue] = useState<
    { requestId: string; trip: string; expectedMember: string; draft: Draft }[]
  >([])
  const seq = useRef(0)
  const working = useRef(false)
  const requestId = useRef("")
  function close() {
    setDialog(null)
    setError("")
    setInvite("")
    try {
      sessionStorage.removeItem("bento-join")
    } catch {
      /* Storage may be disabled. */
    }
  }
  function go(key: Tab, id?: string) {
    close()
    setExpeditionId(id)
    setTab(key)
    window.scrollTo({ top: 0 })
  }
  function open(title: ModalName, params: Omit<Dialog, "title"> = {}) {
    setInvite("")
    setError("")
    requestId.current = crypto.randomUUID()
    setDialog({ title, ...params })
  }
  function dismissGuide() {
    setGuide(false)
    if (s) return
    api("", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", "X-Bento": "1" },
      body: JSON.stringify({ action: "dismissGuide" }),
    }).catch(() => setToast("Couldn’t save your preference. The tour may appear again next time."))
  }
  async function load(id = "", quiet = false) {
    const n = ++seq.current
    const data = await api<(State | TripOverview) & { avatar?: number }>(
      id ? "?trip=" + encodeURIComponent(id) : "",
    )
    if (n !== seq.current) return
    if (id && (!("trip" in data) || data.trip.id !== id)) {
      go("Overview")
      setToast("The organiser deleted this trip.")
    }
    if (data.showGuide) setGuide(true)
    setState(data)
    setAvatar(data.avatar)
    if (!quiet) setLoading(false)
  }
  function selectTrip(id: string) {
    if (offline) {
      setError("Reconnect before switching trips.")
      return
    }
    go("Overview")
    setLoading(true)
    load(id).catch((e) => {
      setError(e.message)
      setLoading(false)
    })
  }
  useEffect(() => {
    const code = inviteCode()
    if (code) open("Join trip", { code })
    load().catch((e) => {
      setLoading(false)
      setError(e.message)
    })
  }, [])
  useEffect(() => {
    if (!s || dialog || busy || loading || offline) return
    const refresh = () => {
      if (document.visibilityState === "visible")
        load(s.trip.id, true).catch(() => setToast("Couldn’t sync. Check your connection."))
    }
    const clock = setInterval(refresh, 45000)
    window.addEventListener("focus", refresh)
    return () => {
      clearInterval(clock)
      window.removeEventListener("focus", refresh)
    }
  }, [s?.trip.id, dialog, busy, loading, offline])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(""), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  async function syncQueue() {
    if (!queue.length || working.current || !navigator.onLine) return
    working.current = true
    setBusy(true)
    try {
      for (const item of queue) {
        await api("", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Bento": "1" },
          body: JSON.stringify({ ...item, action: "expense" }),
        })
        setQueue((q) => q.filter((x) => x.requestId !== item.requestId))
      }
      if (s) await load(s.trip.id, true)
      setToast("Queued expenses synced")
    } catch (e) {
      setToast("Couldn’t sync. " + (e as Error).message)
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    const network = () => {
      setOffline(!navigator.onLine)
      if (navigator.onLine) void syncQueue()
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    setOffline(!navigator.onLine)
    window.addEventListener("online", network)
    window.addEventListener("offline", network)
    if (queue.length) window.addEventListener("beforeunload", warn)
    return () => {
      window.removeEventListener("online", network)
      window.removeEventListener("offline", network)
      window.removeEventListener("beforeunload", warn)
    }
  }, [queue, s?.trip.id])
  async function save(cmd: Command, file?: File) {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError("")
    let written = false
    try {
      if (offline && s) {
        if (cmd.action !== "expense" || cmd.id || file) throw Error("Reconnect to save this change.")
        setQueue((q) => [
          ...q,
          {
            trip: s.trip.id,
            expectedMember: s.me.id,
            draft: cmd.draft as Draft,
            requestId: requestId.current,
          },
        ])
        close()
        return
      }
      if (cmd.action === "profile") {
        await api("?avatar=self" + (file ? "" : "&remove=1"), {
          method: "POST",
          headers: { "X-Bento": "1" },
          body: file,
        })
        written = true
        await load(s?.trip.id)
        close()
        setToast(file ? "Picture updated" : "Picture removed")
        return
      }
      if (file && file.size > 5242880) throw Error("Receipts must be 5 MB or less.")
      const post = async ({ photo, ...body }: Command) => {
        const data = JSON.stringify({
          trip: s?.trip.id,
          expectedMember: s?.me.id,
          ...body,
          crop: photo?.crop,
        })
        const form = photo ? await bannerFiles(photo) : null
        if (form) form.append("data", data)
        return api<{ trip: string; id?: string; code?: string }>(form ? "?banner=upload" : "", {
          method: "POST",
          headers: form ? { "X-Bento": "1" } : { "Content-Type": "application/json", "X-Bento": "1" },
          body: form ?? data,
        })
      }
      const result = await post({ ...cmd, requestId: requestId.current })
      written = true
      let notice = ""
      if (file) {
        const version = Number(cmd.version ?? 0) + 1
        try {
          await api("?trip=" + result.trip + "&receipt=" + result.id + "&version=" + version, {
            method: "POST",
            headers: { "X-Bento": "1" },
            body: file,
          })
        } catch {
          notice = "Expense saved. Receipt upload failed. Edit the bill to retry."
        }
      }
      if (cmd.remember) {
        const draft = cmd.draft as { people: string[]; weights: Record<string, string>; split: string }
        try {
          await post({
            action: "preferences",
            people: draft.people,
            weights: draft.weights,
            split: draft.split,
          })
        } catch {
          notice += " Expense saved. Default split couldn’t be saved."
        }
      }
      await load(result.trip)
      if (result.code) setInvite(location.origin + "/#join=" + result.code)
      else if (cmd.action === "revoke") setInvite("")
      else if (["join", "create", "deleteTrip", "restoreTrip"].includes(cmd.action)) go("Overview")
      else if (cmd.action === "expedition") go("Expeditions", result.id)
      else if (cmd.action === "removeExpedition") go("Expeditions")
      else close()
      setToast(
        notice ||
          (
            {
              expense: "Expense saved",
              budget: "Budget updated",
              expedition: "Expedition saved",
              removeExpedition: "Expedition deleted. Your trips are unchanged.",
              deleteTrip: "Trip deleted. You can restore it in Deleted trips.",
              restoreTrip: "Trip restored",
              deleteGroup: "Itinerary updated. Expenses are unchanged.",
              payment: "Payment awaiting confirmation",
              request: "Payment requested",
              join: "Joined trip",
              create: "Trip created",
              settings: "Trip updated",
              confirm: "Payment confirmed",
            } as Record<string, string>
          )[cmd.action] ||
          "",
      )
    } catch (e) {
      if (written) {
        close()
        setError("Saved, but the latest changes couldn’t load. Refresh before making more changes.")
      } else setError((e as Error).message || "Couldn’t save. Check your connection.")
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  return (
    <App.Provider
      value={{
        s: s!,
        overview,
        profile: s?.me ?? { id: "self", name: display || "Me", avatar },
        tab,
        expedition,
        offline,
        go,
        open,
        close,
        selectTrip,
        busy,
        save,
        display,
        accountLink,
        invite,
      }}
    >
      {(offline || queue.length > 0) && (
        <div role="status" className="offline">
          {offline ? "Offline · " : ""}
          {queue.length
            ? "Keep this tab open · " + queue.length + " awaiting sync"
            : "New expenses will sync when you reconnect."}
          {!offline && (
            <button className="text" disabled={busy} onClick={syncQueue}>
              Sync now
            </button>
          )}
        </div>
      )}
      {loading ? (
        <div className="loading">
          <Logo />
          Loading your trips…
        </div>
      ) : s ? (
        <Workspace />
      ) : (
        <Welcome />
      )}
      {guide && !dialog && !loading && !busy && <QuickTour close={dismissGuide} joined={!!s} />}
      {dialog && !loading && (
        <Modal key={dialog.title} title={dialog.title} close={close} busy={busy} error={error}>
          {dialog.title === "Menu" ? <Nav /> : <DialogBody dialog={dialog} />}
        </Modal>
      )}
      {!dialog && (error || toast) && (
        <div className="toast" role={error ? "alert" : "status"}>
          {error || toast}
          {error && (
            <button className="text" onClick={() => location.reload()}>
              Refresh
            </button>
          )}
        </div>
      )}
    </App.Provider>
  )
}
