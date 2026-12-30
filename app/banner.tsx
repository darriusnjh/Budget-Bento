"use client"
import { useEffect, useRef, useState } from "react"
import { Check, ImagePlus, RotateCcw } from "lucide-react"
import { banners, type Banner, type Expedition, type Trip } from "@/lib/model"
import { center, cropRect, isPhoto, pan, type Crop } from "@/lib/banner"
import { jpeg, preparePhoto } from "./photos"
import { bannerUrl } from "./ui"

export type Edit = { source: Blob; bitmap: ImageBitmap; crop: Crop }
type Choice = Expedition["banner"] | Edit
type Kind = "Trip" | "Expedition"
const labels: Record<Banner, string> = {
  japan: "Japan",
  coast: "Coast",
  alpine: "Alps",
  islands: "Islands",
  nordic: "Aurora",
  singapore: "Singapore",
  paris: "Paris",
  dunes: "Dunes",
}

function draw(canvas: HTMLCanvasElement, { bitmap, crop }: Edit) {
  const r = cropRect(bitmap.width, bitmap.height, crop)
  canvas.getContext("2d")!.drawImage(bitmap, r.x, r.y, r.width, r.height, 0, 0, canvas.width, canvas.height)
}

export async function bannerFiles(edit: Edit) {
  const canvas = document.createElement("canvas")
  canvas.width = 1800
  canvas.height = 600
  draw(canvas, edit)
  const form = new FormData()
  form.append("image", await jpeg(canvas, 1572864), "banner.jpg")
  form.append("source", edit.source, "source.jpg")
  return form
}

function CropEditor({ kind, edit, change }: { kind: Kind; edit: Edit; change: (value: Choice) => void }) {
  const { bitmap, crop } = edit
  const preview = useRef<HTMLCanvasElement>(null)
  const start = useRef<{ x: number; y: number; crop: Crop } | undefined>(undefined)
  const area = cropRect(bitmap.width, bitmap.height, crop)
  const update = (c: Crop) => change({ ...edit, crop: c })
  useEffect(() => {
    draw(preview.current!, edit)
  }, [edit])
  function slider(axis: keyof Crop, label: string, disabled = false) {
    return (
      <label className="cropSlider">
        {label}
        <input
          type="range"
          aria-label={label}
          min={axis === "zoom" ? 1 : 0}
          max={axis === "zoom" ? 4 : 100}
          step={axis === "zoom" ? 0.01 : 1}
          value={crop[axis]}
          disabled={disabled}
          onChange={(e) => update({ ...crop, [axis]: e.target.valueAsNumber })}
        />
        <output>{axis === "zoom" ? crop.zoom.toFixed(2) + "×" : Math.round(crop[axis]) + "%"}</output>
      </label>
    )
  }
  return (
    <div className="cropEditor">
      <canvas
        ref={preview}
        width="1080"
        height="360"
        aria-label={kind + " banner crop preview"}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          start.current = { x: e.clientX, y: e.clientY, crop }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const initial = start.current
          if (!initial || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          const { clientWidth, clientHeight } = e.currentTarget
          update(
            pan(
              bitmap.width,
              bitmap.height,
              initial.crop,
              (e.clientX - initial.x) / clientWidth,
              (e.clientY - initial.y) / clientHeight,
            ),
          )
        }}
        onLostPointerCapture={() => {
          start.current = undefined
        }}
      />
      <div className="between">
        <small>Drag the photo or use the sliders.</small>
        <button type="button" className="text" onClick={() => update(center)}>
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
      {slider("zoom", "Zoom")}
      {slider("x", "Horizontal", area.width >= bitmap.width)}
      {slider("y", "Vertical", area.height >= bitmap.height)}
      <small>
        Zoom in to move further.{" "}
        {kind === "Trip" ? "Only the cropped area is shared with your trip." : "Only you can see this photo."}
      </small>
    </div>
  )
}

export function useBannerPicker(kind: Kind, target: Trip | Expedition | undefined, busy: boolean) {
  const [value, change] = useState<Choice>(target?.banner ?? null)
  const [pending, setPending] = useState(false)
  const disabled = pending || busy
  return {
    disabled,
    fields: {
      banner: value === null || (typeof value === "string" && !isPhoto(value)) ? value : undefined,
      expectedBanner: target?.banner,
      photo: typeof value === "object" && value ? value : undefined,
    },
    picker: (
      <BannerPicker
        kind={kind}
        target={target}
        value={value}
        change={change}
        pending={disabled}
        setPending={setPending}
      />
    ),
  }
}

function BannerPicker({
  kind,
  target,
  value,
  change,
  pending,
  setPending,
}: {
  kind: Kind
  target?: Trip | Expedition
  value: Choice
  change: (value: Choice) => void
  pending: boolean
  setPending: (pending: boolean) => void
}) {
  const [error, setError] = useState("")
  const edit = typeof value === "object" ? value : null
  const bitmap = edit?.bitmap
  useEffect(() => () => bitmap?.close(), [bitmap])
  const saved = !!target && isPhoto(target.banner) && target.banner === value
  const custom = !!edit || saved
  async function choose(file?: File) {
    setError("")
    setPending(true)
    try {
      let source: Blob,
        crop = center
      if (file) source = await preparePhoto(file, "banner")
      else {
        const response = await fetch(bannerUrl(target!) + "&source=1", { cache: "no-store" })
        if (!response.ok) throw Error("Couldn’t reopen this photo. Refresh and try again.")
        source = await response.blob()
        crop = JSON.parse(response.headers.get("X-Bento-Crop")!)
      }
      change({ source, bitmap: await createImageBitmap(source), crop })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPending(false)
    }
  }
  const options = (
    <div className="bannerPicker">
      {[null, ...banners].map((b) => (
        <button
          key={b ?? "auto"}
          type="button"
          aria-pressed={value === b}
          onClick={() => {
            setError("")
            change(b)
          }}
        >
          <span className={b ?? "autoBanner"}>{value === b && <Check size={16} />}</span>
          {b ? labels[b] : "Auto"}
        </button>
      ))}
    </div>
  )
  return (
    <fieldset className="bannerField" disabled={pending}>
      <legend>{kind} banner</legend>
      {edit ? (
        <CropEditor kind={kind} edit={edit} change={change} />
      ) : (
        saved && (
          <img
            className="currentBanner"
            alt={"Current " + kind.toLowerCase() + " banner"}
            src={bannerUrl(target)}
          />
        )
      )}
      <div className="actions">
        <label className="outline photoPicker">
          <ImagePlus size={17} />
          {pending ? "Preparing…" : custom ? "Replace photo" : "Upload photo"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void choose(file)
              e.target.value = ""
            }}
          />
        </label>
        {saved && (
          <button className="outline" type="button" onClick={() => choose()}>
            Adjust crop
          </button>
        )}
        {custom && (
          <button
            className="text"
            type="button"
            onClick={() => {
              setError("")
              change(edit ? (target?.banner ?? null) : null)
            }}
          >
            {edit ? "Cancel crop" : "Remove photo"}
          </button>
        )}
      </div>
      {error && (
        <small className="red" role="alert">
          {error}
        </small>
      )}
      {custom ? (
        <details>
          <summary>Choose an illustration instead</summary>
          {options}
        </details>
      ) : (
        <>
          <small>JPEG, PNG or WebP up to 12 MB. You can adjust the crop before saving.</small>
          {options}
        </>
      )}
    </fieldset>
  )
}
