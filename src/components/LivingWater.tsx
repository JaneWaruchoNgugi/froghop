import { useEffect, useRef } from 'react'

/**
 * Brings the painted river to life. The background art stays where it is;
 * this canvas redraws only the river water (a gentle wobble), masked by
 * colour so rocks, flowers, leaves and the waterfalls stay still.
 */

/** Where the river is in one piece of art, in stage pixels. */
export type WaterArea = {
  width: number
  /** band of the stage the canvas covers */
  top: number
  height: number
  /** the river starts below the far shore */
  waterTop: number
  /** waterfalls (x, y, w, h), kept still */
  falls: number[][]
}

export const WIDE_WATER: WaterArea = {
  width: 1536,
  top: 340,
  height: 440,
  waterTop: 455,
  falls: [
    [826, 355, 120, 135],
    [1140, 350, 135, 140],
  ],
}

export const PHONE_WATER: WaterArea = {
  width: 941,
  top: 800,
  height: 320,
  waterTop: 828,
  falls: [],
}

function dilate(src: Uint8Array, w: number, h: number, r: number) {
  const tmp = new Uint8Array(w * h)
  const out = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (src[y * w + x]) for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) tmp[y * w + k] = 1
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++)
      if (tmp[y * w + x]) for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) out[k * w + x] = 1
  return out
}

function buildMasks(img: HTMLImageElement, area: WaterArea) {
  const { width: STAGE_W, top: TOP, height: H, waterTop: WATER_TOP, falls: FALLS } = area
  const src = document.createElement('canvas')
  src.width = STAGE_W
  src.height = H
  const sctx = src.getContext('2d', { willReadFrequently: true })!
  sctx.drawImage(img, 0, TOP, STAGE_W, H, 0, 0, STAGE_W, H)
  const px = sctx.getImageData(0, 0, STAGE_W, H)
  const water = sctx.createImageData(STAGE_W, H)
  // Mark leaves (green), flowers (pink) and rock (grey) so the water next to them stays still.
  const solid = new Uint8Array(STAGE_W * H)
  for (let k = 0; k < STAGE_W * H; k++) {
    const r = px.data[k * 4]
    const g = px.data[k * 4 + 1]
    const b = px.data[k * 4 + 2]
    const leaf = g > b - 6 && g > r
    const flower = r > b + 10 && r > g + 20
    const rock = Math.abs(r - g) < 22 && Math.abs(g - b) < 22 && r < 175
    if (leaf || flower || rock) solid[k] = 1
  }
  // Grow that area by a few pixels so leaf edges never wobble.
  const near = dilate(solid, STAGE_W, H, 5)
  const inFall = (x: number, y: number) =>
    FALLS.some(([fx, fy, fw, fh]) => x >= fx && x < fx + fw && y + TOP >= fy && y + TOP < fy + fh)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < STAGE_W; x++) {
      const i = (y * STAGE_W + x) * 4
      const r = px.data[i]
      const g = px.data[i + 1]
      const b = px.data[i + 2]
      // Blue or foamy-white water, but not green leaves, pink flowers or grey rock.
      const blue = b - Math.max(r, g * 0.92)
      const foam = r > 185 && g > 200 && b > 215
      if (inFall(x, y)) continue
      if (y + TOP >= WATER_TOP && !near[y * STAGE_W + x]) {
        const a = foam ? 200 : Math.max(0, Math.min(255, (blue - 12) * 9))
        water.data[i + 3] = a
      }
    }
  }
  const toCanvas = (d: ImageData) => {
    const c = document.createElement('canvas')
    c.width = STAGE_W
    c.height = H
    const x = c.getContext('2d')!
    x.putImageData(d, 0, 0)
    // Soften the edges so the moving water blends into the still art.
    const s = document.createElement('canvas')
    s.width = STAGE_W
    s.height = H
    const sx = s.getContext('2d')!
    sx.filter = 'blur(2px)'
    sx.drawImage(c, 0, 0)
    return s
  }
  return { water: toCanvas(water) }
}

export function LivingWater({ src, area }: { src: string; area: WaterArea }) {
  const { width: STAGE_W, top: TOP, height: H, waterTop: WATER_TOP } = area
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const layer = document.createElement('canvas')
    layer.width = STAGE_W
    layer.height = H
    const lctx = layer.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = 0
    let masks: ReturnType<typeof buildMasks> | null = null
    const img = new Image()

    const drawWater = (t: number) => {
      lctx.globalCompositeOperation = 'source-over'
      lctx.clearRect(0, 0, STAGE_W, H)
      // Each thin strip slides sideways on two crossing waves;
      // farther water (higher up) moves less, as in perspective.
      const step = 3
      for (let y = WATER_TOP - TOP - 6; y < H; y += step) {
        const depth = Math.max(0, (y - (WATER_TOP - TOP)) / (H - (WATER_TOP - TOP)))
        const amp = 0.8 + depth * 3.2
        const dx =
          Math.sin(y * 0.11 + t * 2.1) * amp + Math.sin(y * 0.037 - t * 1.25) * amp * 0.7
        const dy = Math.sin(y * 0.06 + t * 1.6) * (0.5 + depth)
        lctx.drawImage(img, 0, TOP + y + dy, STAGE_W, step, dx, y, STAGE_W, step)
      }
      lctx.globalCompositeOperation = 'destination-in'
      lctx.drawImage(masks!.water, 0, 0)
      ctx.drawImage(layer, 0, 0)
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (now - last < 33) return // about 30 fps is plenty for water
      last = now
      const t = now / 1000
      ctx.clearRect(0, 0, STAGE_W, H)
      drawWater(t)
    }

    img.onload = () => {
      masks = buildMasks(img, area)
      if (still) {
        drawWater(0)
      } else raf = requestAnimationFrame(frame)
    }
    img.src = src
    return () => cancelAnimationFrame(raf)
  }, [src, area, STAGE_W, TOP, H, WATER_TOP])

  return <canvas ref={ref} className="living-water" width={STAGE_W} height={H} style={{ top: TOP, width: STAGE_W }} aria-hidden />
}
