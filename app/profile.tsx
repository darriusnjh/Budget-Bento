"use client"
import { useEffect, useState } from "react"
import { Avatar, useApp } from "./ui"

import { preparePhoto } from "./photos"

export default function ProfileForm() {
  const { profile, save, busy } = useApp()
  const [photo, setPhoto] = useState<File | null>()
  const [preview, setPreview] = useState("")
  const [error, setError] = useState("")
  const [reading, setReading] = useState(false)
  useEffect(() => {
    if (!photo) {
      setPreview("")
      return
    }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  async function choose(file?: File) {
    if (!file) return
    setReading(true)
    setError("")
    try {
      setPhoto(await preparePhoto(file, "avatar"))
    } catch (e) {
      setError(
        e instanceof DOMException ? "Couldn't read this image. Choose another photo." : (e as Error).message,
      )
    } finally {
      setReading(false)
    }
  }
  return (
    <div className="form">
      <div className="profilePreview">
        {preview ? (
          <img src={preview} alt="New profile picture" />
        ) : (
          <Avatar member={photo === null ? { ...profile, avatar: undefined } : profile} />
        )}
        <h3>{profile.name}</h3>
      </div>
      <p>Your picture is visible to people who share a trip with you. It applies to all your trips.</p>
      <label className="outline photoPicker">
        {photo || profile.avatar ? "Choose another picture" : "Choose a profile picture"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy || reading}
          onChange={(ev) => {
            choose(ev.target.files?.[0])
            ev.target.value = ""
          }}
        />
      </label>
      <small>JPEG, PNG or WebP up to 12 MB. The centre square is used.</small>
      {error && (
        <small role="alert" className="red">
          {error}
        </small>
      )}
      {(photo || (profile.avatar && photo !== null)) && (
        <button
          className="text"
          disabled={busy || reading}
          onClick={() => {
            setError("")
            setPhoto(profile.avatar ? null : undefined)
          }}
        >
          Remove picture
        </button>
      )}
      <button
        className="primary"
        disabled={busy || reading || photo === undefined || !!error}
        onClick={() => save({ action: "profile" }, photo ?? undefined)}
      >
        {reading ? "Preparing photo…" : photo === null ? "Save initials" : "Save picture"}
      </button>
    </div>
  )
}
