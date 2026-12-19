// Stage is authored at the mockup's native size and scaled to fit the window.
export const STAGE_W = 1536
export const STAGE_H = 1024

/** Payout multiplier for landing on pad n (pad 1 is index 0). Pad 15 holds the crown. */
export const MULTIPLIERS = [
  1.05, 1.25, 1.5, 1.85, 2.3, 2.9, 3.7, 4.8, 6.2, 8.2, 11, 15, 21, 30, 50,
]
export const TOTAL_LEAPS = MULTIPLIERS.length

/** Share of each stake returned to players over time. */
export const RTP = 0.97

/** Chance that the leap onto pad n succeeds (n starts at 1). */
export function survivalChance(n: number): number {
  const prev = n <= 1 ? 1 : MULTIPLIERS[n - 2]
  const next = MULTIPLIERS[n - 1]
  const base = (prev / next) * (n === 1 ? RTP : 1)
  return Math.min(base, 0.99)
}

export const START_BALANCE = 1000
export const BET_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500]
export const CHIPS = [1, 10, 50, 100]

export type Point = { x: number; y: number; s: number }

/**
 * Where the frog stands on each on-screen pad, matching the mockup.
 * Index 0 is the pad under the frog; -1 and 4 are just off screen.
 */
export type Slots = Record<number, Point>

export const SLOTS: Slots = {
  [-1]: { x: -230, y: 650, s: 1.06 },
  0: { x: 195, y: 620, s: 1 },
  1: { x: 637, y: 600, s: 0.93 },
  2: { x: 1052, y: 570, s: 0.87 },
  3: { x: 1387, y: 545, s: 0.84 },
  4: { x: 1720, y: 525, s: 0.8 },
}

/** Phone (portrait) stage: the size of the phone mockup art. */
export const PHONE_W = 941
export const PHONE_H = 1671

/** Phone layout: the pads sit where the phone mockup paints them. */
export const SLOTS_PHONE: Slots = {
  [-1]: { x: -190, y: 962, s: 1.15 },
  0: { x: 160, y: 936, s: 1.08 },
  1: { x: 462, y: 950, s: 0.88 },
  2: { x: 690, y: 900, s: 0.8 },
  3: { x: 830, y: 856, s: 0.74 },
  4: { x: 1010, y: 828, s: 0.68 },
}

/** Position for a fractional slot index, e.g. 1.5 is halfway between slots 1 and 2. */
export function slotAt(r: number, slots: Slots = SLOTS): Point {
  const c = Math.max(-1, Math.min(4, r))
  const a = Math.min(3, Math.floor(c))
  const t = c - a
  const p = slots[a]
  const q = slots[a + 1]
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, s: p.s + (q.s - p.s) * t }
}

/** The camera stops once the crown pad reaches the last visible slot. */
export const MAX_CAMERA = TOTAL_LEAPS - 3

export const TIMING = {
  jump: 640,
  land: 300,
  slide: 480,
  fall: 900,
  sink: 1100,
  result: 1700,
}

export function formatMoney(v: number, forceCents = false): string {
  const cents = forceCents || Math.round(v * 100) % 100 !== 0
  return v.toLocaleString('en-US', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: 2,
  })
}

export function formatMult(v: number): string {
  return `${v.toFixed(2)}x`
}

export function randomUnit(): number {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return a[0] / 2 ** 32
}
