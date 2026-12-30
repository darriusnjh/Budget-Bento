"use client"
import { useEffect, useState } from "react"
import { Avatar, useApp } from "./ui"

async function squarePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error("Choose a JPEG, PNG or WebP image up to 12 MB.")
  const image = await createImageBitmap(file)
  try {
    const side = Math.min(image.width, image.height)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 384
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, 384, 384)
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 384, 384)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.87))
    if (!blob || blob.size > 262144) throw Error("Try a smaller photo.")
    return new File([blob], "avatar.jpg", { type: "image/jpeg" })
  } finally {
    image.close()
  }
}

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
      setPhoto(await squarePhoto(file))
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
