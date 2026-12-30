import { test } from "node:test"
import assert from "node:assert/strict"
import { cropRect, pan, center } from "../lib/banner.ts"

test("banner crops centre wide and portrait photos without stretching", () => {
  assert.deepEqual(cropRect(1200, 800, center), { x: 0, y: 200, width: 1200, height: 400 })
  assert.deepEqual(cropRect(2400, 400, center), { x: 600, y: 0, width: 1200, height: 400 })
  assert.deepEqual(cropRect(600, 1800, center), { x: 0, y: 800, width: 600, height: 200 })
  assert.deepEqual(cropRect(1200, 800, { x: 100, y: 0, zoom: 2 }), { x: 600, y: 0, width: 600, height: 200 })
})

test("drag and zoom keep the full 3:1 frame inside the photo", () => {
  const frame = { x: 50, y: 50, zoom: 2 }
  assert.deepEqual(pan(1200, 800, frame, 0.25, -0.75), { x: 25, y: 75, zoom: 2 })
  assert.deepEqual(pan(1200, 400, center, 0.5, 0.5), center)
  for (const [w, h] of [
    [500, 1200],
    [1500, 500],
    [3000, 410],
  ]) {
    for (const zoom of [1, 1.7, 4])
      for (const delta of [-5, -0.1, 0, 0.3, 9]) {
        const p = pan(w, h, { ...center, zoom }, delta, -delta)
        const r = cropRect(w, h, p)
        assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100)
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 0.0001 && r.y + r.height <= h + 0.0001)
        assert.equal(r.width / r.height, 3)
      }
  }
})
