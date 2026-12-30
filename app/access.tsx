"use client"
import { useEffect, useState } from "react"
import { LockKeyhole, Moon, Sun } from "lucide-react"

export function ThemeSwitch() {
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

// Keep invitation codes in this tab and out of sign-in URLs.
export function inviteCode() {
  const code = new URLSearchParams(location.hash.slice(1)).get("join")
  try {
    if (code) {
      sessionStorage.setItem("bento-join", code)
      history.replaceState(null, "", location.pathname)
    }
    return sessionStorage.getItem("bento-join")
  } catch {
    return code
  }
}

export default function SignIn({ href }: { href: string }) {
  const [invited, setInvited] = useState(false)
  useEffect(() => {
    setInvited(!!inviteCode())
  }, [])
  return (
    <main className="signIn">
      <ThemeSwitch />
      <section className="panel">
        <img
          className="signInArt"
          src="/sign-in-dinner.webp"
          alt="A bento dinner overlooking Singapore’s waterfront"
          width="1350"
          height="450"
        />
        <img className="appMark" src="/favicon.svg" width="62" height="62" alt="" />
        <div className="signInText">
          <h1>Budget Bento</h1>
          <p>
            {invited
              ? "You’ve been invited to a trip. Sign in to join your group."
              : "Track your travel budget and split expenses with friends."}
          </p>
          <a href={href} target="_top" className="primary">
            Sign in with ChatGPT
          </a>
          <small className="inline">
            <LockKeyhole size={14} />
            Trips are invite-only
          </small>
        </div>
      </section>
    </main>
  )
}
