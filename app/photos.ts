export async function jpeg(canvas: HTMLCanvasElement, maxBytes: number) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.87))
  if (!blob || blob.size > maxBytes) throw Error("Try a smaller photo.")
  return blob
}

// Re-encode locally to honour image orientation and discard camera metadata.
export async function preparePhoto(file: File, use: "avatar" | "banner") {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error("Choose a JPEG, PNG or WebP image up to 12 MB.")
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Couldn’t read this image. Choose another photo.")
  })
  try {
    const { width: w, height: h } = image
    const avatar = use === "avatar"
    const width = avatar ? Math.min(w, h) : w,
      height = avatar ? width : h
    const scale = avatar ? 384 / width : Math.min(1, 2400 / Math.max(w, h))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, (w - width) / 2, (h - height) / 2, width, height, 0, 0, canvas.width, canvas.height)
    const blob = await jpeg(canvas, avatar ? 262144 : 4194304)
    return new File([blob], use + ".jpg", { type: "image/jpeg" })
  } finally {
    image.close()
  }
}
