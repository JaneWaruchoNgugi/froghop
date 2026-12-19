import { useEffect, useState, type CSSProperties } from 'react'
import maskUrl from '../assets/scene-mask.webp'

/**
 * A slow loop of light over the river: day, then golden afternoon, then
 * night with stars and fireflies, then dawn back to day. Only the scene is
 * tinted; the painted panels and controls keep their daytime colours.
 */

export const CYCLE_SECONDS = 240

type Look = {
  /** multiply tint: r, g, b, strength */
  tint: [number, number, number, number]
  /** warm glow from the top of the sky */
  glow: number
  /** how dark it is: stars and fireflies follow this */
  night: number
}

// Points around the loop (0 to 1). Between points the look blends smoothly.
const KEYS: [number, Look][] = [
  [0.0, { tint: [255, 255, 255, 0], glow: 0, night: 0 }], // day
  [0.22, { tint: [255, 255, 255, 0], glow: 0, night: 0 }],
  [0.32, { tint: [255, 180, 105, 0.6], glow: 0.35, night: 0 }], // afternoon
  [0.45, { tint: [255, 150, 90, 0.68], glow: 0.45, night: 0 }],
  [0.55, { tint: [28, 44, 125, 0.84], glow: 0.05, night: 1 }], // night
  [0.8, { tint: [28, 44, 125, 0.84], glow: 0, night: 1 }],
  [0.9, { tint: [255, 200, 190, 0.35], glow: 0.3, night: 0.1 }], // dawn
  [1.0, { tint: [255, 255, 255, 0], glow: 0, night: 0 }],
]

const smooth = (t: number) => t * t * (3 - 2 * t)

export function lookAt(p: number): Look {
  let i = 0
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++
  const [p0, a] = KEYS[i]
  const [p1, b] = KEYS[i + 1]
  const t = smooth(Math.min(1, Math.max(0, (p - p0) / (p1 - p0))))
  const mix = (x: number, y: number) => x + (y - x) * t
  return {
    tint: [0, 1, 2, 3].map((k) => mix(a.tint[k], b.tint[k])) as Look['tint'],
    glow: mix(a.glow, b.glow),
    night: mix(a.night, b.night),
  }
}

// Stars sit in the sky between the panels; fireflies drift over the banks.
const STARS = [
  [610, 300], [700, 325], [760, 292], [905, 315], [980, 290], [1030, 330],
  [560, 340], [1090, 305], [655, 360], [940, 350], [820, 300], [1000, 360],
]
const FLIES = [
  [120, 420], [260, 380], [420, 470], [560, 450], [700, 430], [1280, 420],
  [1420, 470], [1500, 380], [80, 700], [1460, 700], [330, 720], [1180, 690],
]

export function DayCycle() {
  const [p, setP] = useState(0)
  useEffect(() => {
    const start = performance.now()
    const id = window.setInterval(() => {
      setP((((performance.now() - start) / 1000) % CYCLE_SECONDS) / CYCLE_SECONDS)
    }, 250)
    return () => window.clearInterval(id)
  }, [])

  const look = lookAt(p)
  const [r, g, b, k] = look.tint
  // Blend the tint colour toward white by (1 - strength) so multiply stays gentle.
  const c = (v: number) => Math.round(255 - (255 - v) * k)
  const mask: CSSProperties = { WebkitMaskImage: `url(${maskUrl})`, maskImage: `url(${maskUrl})` }

  return (
    <div className="daycycle" aria-hidden>
      <div className="dc-tint" style={{ ...mask, backgroundColor: `rgb(${c(r)}, ${c(g)}, ${c(b)})` }} />
      <div className="dc-glow" style={{ ...mask, opacity: look.glow }} />
      <div className="dc-night" style={{ opacity: look.night }}>
        {STARS.map(([x, y], i) => (
          <i key={`s${i}`} className="star" style={{ left: x, top: y, animationDelay: `${-i * 0.53}s` }} />
        ))}
        {FLIES.map(([x, y], i) => (
          <i key={`f${i}`} className="firefly" style={{ left: x, top: y, animationDelay: `${-i * 0.9}s` }} />
        ))}
      </div>
    </div>
  )
}
