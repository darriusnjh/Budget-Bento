"use client"
import { useEffect, useRef, useState } from "react"
import {
  Activity as History,
  ArrowLeftRight,
  CalendarDays,
  ChartPie,
  ChevronsUpDown,
  Ellipsis,
  LayoutGrid,
  Link2,
  LogIn,
  LogOut,
  Map as MapIcon,
  Moon,
  Sun,
  Camera,
  Plus,
  ReceiptText,
  Settings2,
  UserPlus,
  UsersRound,
} from "lucide-react"
import { sample } from "@/lib/sample"
import { tripBanner, type State, type Draft } from "@/lib/model"
import {
  App,
  Avatar,
  Logo,
  Modal,
  api,
  shortDate,
  useApp,
  type Command,
  type Dialog,
  type ModalName,
  type Tab,
} from "./ui"
import { Activity, Expenses, Itinerary, Overview, Reports, Settle } from "./views"
import { DialogBody, TripForm } from "./dialogs"
import { preview } from "./preview"

const sections = {
  Overview: [LayoutGrid, Overview],
  Expenses: [ReceiptText, Expenses],
  Itinerary: [MapIcon, Itinerary],
  "Settle up": [ArrowLeftRight, Settle],
  Reports: [ChartPie, Reports],
  Activity: [History, Activity],
} as const
function ThemeSwitch() {
  function toggle() {
    const html = document.documentElement
    const theme = html.dataset.theme === "dark" ? "light" : "dark"
    html.dataset.theme = theme
    try {
      localStorage.setItem("bento-theme", theme)
    } catch {
      /* Private browsing may block local storage. */
    }
  }
  return (
    <button
      className="icon theme"
      onClick={toggle}
      title="Toggle light and dark mode"
      aria-label="Toggle light and dark mode"
    >
      <Sun className="sun" />
      <Moon className="moon" />
    </button>
  )
}
function Nav() {
  const { tab, s, go, guest, accountLink, open } = useApp()
  return (
    <>
      <button className="switch" onClick={() => open("Switch trip")} aria-label="Switch trip">
        <span className={"thumb " + tripBanner(s.trip)} />
        <span>
          <b>{s.trip.name}</b>
          <small>{guest ? "Sample trip" : "Switch trip"}</small>
        </span>
        <ChevronsUpDown size={17} />
      </button>
      <nav aria-label="Trip">
        {(Object.keys(sections) as Tab[]).map((key) => {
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
        {guest ? (
          <a target="_top" className="outline login" href={accountLink}>
            <LogIn size={17} />
            Sign in
          </a>
        ) : (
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
        )}
      </div>
    </>
  )
}

function Workspace() {
  const { s, open, tab, go, guest, accountLink } = useApp()
  const { start, end, name } = s.trip
  const Page = sections[tab][1]
  const when = [shortDate(start, !end || start.slice(0, 4) !== end.slice(0, 4)), shortDate(end, true)]
    .filter(Boolean)
    .join(" – ")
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
          {guest ? (
            <a href={accountLink} target="_top" className="text">
              Sign in
            </a>
          ) : (
            <button onClick={() => open("Switch trip")} className="text">
              Switch trip
            </button>
          )}
        </div>
        <header className="top">
          <div>
            <div className="headline">
              <h1>{tab === "Overview" ? name : tab}</h1>
              {guest && <span className="badge">Sample trip</span>}
            </div>
            <div className="meta">
              {tab === "Overview" && when ? (
                <span>
                  <CalendarDays size={16} />
                  {when}
                </span>
              ) : (
                <button onClick={() => open("Switch trip")}>
                  {tab === "Overview" ? "Switch trip" : name}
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
        <button className="fab" aria-label="Add expense" onClick={() => open("Add expense")}>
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
  const { accountLink, open, profile } = useApp()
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
      <div className="panel">
        <div className="cover coast" />
        <div className="intro">
          <h1>{join ? "Join a trip" : "Plan your first trip"}</h1>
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

type Props = { signed: boolean; display: string; accountLink: string }
export default function Dashboard({ signed, display, accountLink }: Props) {
  const guest = !signed
  const [avatar, setAvatar] = useState<number>()
  const [s, setState] = useState<State | null>(() => (guest ? sample() : null))
  const [tab, setTab] = useState<Tab>("Overview")
  const [loading, setLoading] = useState(signed),
    [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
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
    sessionStorage.removeItem("bento-join")
  }
  function go(key: Tab) {
    close()
    setTab(key)
    window.scrollTo({ top: 0 })
  }
  function open(title: ModalName, params: Omit<Dialog, "title"> = {}) {
    setInvite("")
    setError("")
    requestId.current = crypto.randomUUID()
    if (guest && ["New trip", "Join trip", "My profile", "Record payment", "Request payment"].includes(title))
      title = "Sign in"
    setDialog({ title, ...params })
  }
  async function load(id = "", quiet = false) {
    const n = ++seq.current
    const data = await api<State & { avatar?: number }>(id ? "?trip=" + encodeURIComponent(id) : "")
    if (n !== seq.current) return
    setState(data.trip ? data : null)
    setAvatar(data.avatar)
    if (!quiet) setLoading(false)
  }
  function selectTrip(id: string) {
    if (offline) {
      setError("Reconnect before switching trips.")
      return
    }
    go("Overview")
    if (guest) return
    setLoading(true)
    load(id).catch((e) => {
      setError(e.message)
      setLoading(false)
    })
  }
  useEffect(() => {
    const fromLink = new URLSearchParams(location.hash.slice(1)).get("join")
    if (fromLink) {
      sessionStorage.setItem("bento-join", fromLink)
      history.replaceState(null, "", location.pathname)
    }
    const code = sessionStorage.getItem("bento-join")
    if (code) open("Join trip", { code })
    if (signed)
      load().catch((e) => {
        setLoading(false)
        setError(e.message)
      })
  }, [signed])
  useEffect(() => {
    if (!s || guest || dialog || busy || loading || offline) return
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
  }, [s?.trip.id, guest, dialog, busy, loading, offline])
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
    if (guest) return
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
  }, [guest, queue, s?.trip.id])
  async function save(cmd: Command, file?: File) {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError("")
    let written = false
    try {
      if (guest && s) {
        setState(preview(s, cmd))
        setToast("Sample updated. Changes reset on refresh.")
        close()
        return
      }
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
      const post = (body: Command) =>
        api<{ trip: string; id?: string; code?: string }>("", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Bento": "1" },
          body: JSON.stringify({ trip: s?.trip.id, expectedMember: s?.me.id, ...body }),
        })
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
      else if (["join", "create"].includes(cmd.action)) go("Overview")
      else close()
      setToast(
        notice ||
          (
            {
              expense: "Expense saved",
              budget: "Budget updated",
              payment: "Payment awaiting confirmation",
              request: "Payment requested",
              join: "Joined trip",
              create: "Trip created",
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
        profile: s?.me ?? { id: "self", name: display || "Me", avatar },
        tab,
        guest,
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
