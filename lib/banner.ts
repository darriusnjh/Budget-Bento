export type Crop = { x: number; y: number; zoom: number }
export const center: Crop = { x: 50, y: 50, zoom: 1 }

export function cropRect(w: number, h: number, crop: Crop) {
  const width = Math.min(w, h * 3) / crop.zoom
  const height = width / 3
  return { x: ((w - width) * crop.x) / 100, y: ((h - height) * crop.y) / 100, width, height }
}

// Drag distances are fractions of the visible frame, independent of screen size.
export function pan(w: number, h: number, crop: Crop, dx: number, dy: number): Crop {
  const { width, height } = cropRect(w, h, crop)
  const move = (v: number, delta: number, size: number, space: number) =>
    space > 0 ? Math.max(0, Math.min(100, v - (100 * delta * size) / space)) : v
  return { zoom: crop.zoom, x: move(crop.x, dx, width, w - width), y: move(crop.y, dy, height, h - height) }
}

export type PhotoBanner = `photo-${string}`
export function isPhoto(value?: string | null): value is PhotoBanner {
  return !!value?.startsWith("photo-")
}
