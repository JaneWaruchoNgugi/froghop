import { useEffect, useState, type CSSProperties } from 'react'
import { MULTIPLIERS, PHONE_H, PHONE_W, SLOTS, SLOTS_PHONE, STAGE_H, STAGE_W, TIMING, TOTAL_LEAPS, formatMult, slotAt as slotIn, type Point } from '../game/config'
import type { GameState } from '../game/useGame'
import atlasUrl from '../assets/frog.webp'
import atlas from '../assets/frog.json'
import padUrl from '../assets/pad.webp'
import crownPadUrl from '../assets/pad-crown.webp'
import crownUrl from '../assets/crown.webp'

type Anim = keyof typeof atlas.anims
const [CW, CH] = atlas.cell
const FOOT_X = CW / 2
const FOOT_Y = CH - 8
const FROG_SCALE = 0.92

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))

function useNow() {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    let id = 0
    const tick = (t: number) => {
      setNow(t)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  return now
}

type FrogPose = { x: number; y: number; s: number; anim: Anim; frame: number; opacity: number; sunk?: number }

function frogPose(g: GameState, now: number, cam: number, speed: number, slotAt: (r: number) => Point): FrogPose {
  const el = now - g.phaseStart
  const here = slotAt(g.pad - cam)
  const loop = (anim: Anim, fps: number) => Math.floor((el / 1000) * fps) % atlas.anims[anim].frames
  const once = (anim: Anim, p: number) =>
    Math.min(atlas.anims[anim].frames - 1, Math.floor(p * atlas.anims[anim].frames))
  switch (g.phase) {
    case 'jump': {
      const p = clamp01(el / (TIMING.jump * speed))
      const to = slotAt(g.pad + 1 - cam)
      const t = ease(p)
      const lift = Math.sin(Math.PI * p) * 200
      const frame = p < 0.1 ? 0 : p > 0.9 ? 4 : 1 + Math.min(2, Math.floor(((p - 0.1) / 0.8) * 3))
      return {
        x: here.x + (to.x - here.x) * t,
        y: here.y + (to.y - here.y) * t - lift,
        s: here.s + (to.s - here.s) * t,
        anim: 'jump',
        frame,
        opacity: 1,
      }
    }
    case 'fall': {
      const p = clamp01(el / (TIMING.fall * speed))
      const to = slotAt(g.pad + 0.55 - cam)
      const x = here.x + (to.x - here.x) * p
      // Up in an arc, then a drop below the waterline.
      const y = here.y + (to.y + 60 - here.y) * p - Math.sin(Math.PI * Math.min(1, p * 1.35)) * 170
      if (p < 0.4) return { x, y, s: here.s, anim: 'jump', frame: 1 + Math.floor(p * 5), opacity: 1 }
      return { x, y, s: here.s, anim: 'fall', frame: p < 0.7 ? 0 : 1, opacity: 1 }
    }
    case 'sink': {
      const p = clamp01(el / (TIMING.sink * speed))
      const to = slotAt(g.pad + 0.55 - cam)
      return {
        x: to.x,
        y: to.y + 60 + p * 90,
        s: here.s,
        anim: 'die',
        frame: once('die', p),
        opacity: 1 - p * p,
        sunk: 30 + p * 110,
      }
    }
    case 'land': {
      const p = clamp01(el / (TIMING.land * speed))
      return { ...here, anim: 'land', frame: once('land', p), opacity: 1 }
    }
    case 'cashout':
    case 'crown':
      return { ...here, anim: 'win', frame: loop('win', 9), opacity: 1 }
    case 'lost':
      return { ...here, anim: 'idle', frame: 0, opacity: 0 }
    default:
      return { ...here, anim: 'idle', frame: loop('idle', 5), opacity: 1 }
  }
}

type PadProps = { i: number; at: Point; now: number; next: boolean; cleared: boolean; crownTaken: boolean }

function Pad({ i, at, now, next, cleared, crownTaken }: PadProps) {
  const crown = i === TOTAL_LEAPS
  const w = crown ? 285 : 340
  const ax = crown ? 142 : 170
  const ay = crown ? 52 : 50
  return (
    <div
      className={`pad${next ? ' next' : ''}${cleared ? ' cleared' : ''}`}
      style={{
        transform: `translate(${at.x - ax * at.s}px, ${at.y - ay * at.s}px) scale(${at.s})`,
        width: w,
        zIndex: Math.round(at.y),
      }}
    >
      <span className="pad-ring" style={{ animationDelay: `${-(i % 4) * 0.8}s` }} />
      <img src={crown ? crownPadUrl : padUrl} alt="" draggable={false} />
      {crown && !crownTaken && (
        <img
          className="crown"
          src={crownUrl}
          alt="Crown"
          draggable={false}
          style={{ transform: `translateY(${Math.sin(now / 400) * 5}px)` }}
        />
      )}
      {i > 0 && <div className="plaque">{formatMult(MULTIPLIERS[i - 1])}</div>}
    </div>
  )
}

export function Scene({ g, speed, tall }: { g: GameState; speed: number; tall: boolean }) {
  const slots = tall ? SLOTS_PHONE : SLOTS
  // The phone mockup paints a bigger frog relative to its pads.
  const frogScale = tall ? FROG_SCALE * 1.05 : FROG_SCALE
  const slotAt = (r: number) => slotIn(r, slots)
  const now = useNow()
  const el = now - g.phaseStart
  const cam =
    g.phase === 'slide'
      ? g.camFrom + (g.camTo - g.camFrom) * ease(clamp01(el / (TIMING.slide * speed)))
      : g.camTo

  const pads: number[] = []
  for (let i = 0; i <= TOTAL_LEAPS; i++) if (i - cam > -1.3 && i - cam < 4.3) pads.push(i)

  const frog = frogPose(g, now, cam, speed, slotAt)
  const fs = frog.s * frogScale
  const anim = atlas.anims[frog.anim]

  const from = slotAt(g.pad - cam)
  const to = slotAt(g.pad + 1 - cam)
  const showTrail = g.phase === 'jump'
  const splashAt = slotAt(g.pad + 0.55 - cam)

  return (
    <div className="scene" key={g.round}>
      {pads.map((i) => (
        <Pad
          key={i}
          i={i}
          at={slotAt(i - cam)}
          now={now}
          next={(g.phase === 'idle' || g.phase === 'ready') && i === g.pad + 1}
          cleared={i > 0 && i <= g.pad && g.phase !== 'ready'}
          crownTaken={g.phase === 'crown'}
        />
      ))}

      {showTrail && (
        <svg className="trail" viewBox={tall ? `0 0 ${PHONE_W} ${PHONE_H}` : `0 0 ${STAGE_W} ${STAGE_H}`} style={{ zIndex: 2000 }}>
          <defs>
            <linearGradient id="trailGrad" x1="0" x2="1">
              <stop offset="0" stopColor="#c8ff9a" stopOpacity="0" />
              <stop offset="1" stopColor="#e9ffd0" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <path
            d={`M ${from.x} ${from.y - 20} Q ${(from.x + to.x) / 2} ${Math.min(from.y, to.y) - 400} ${to.x} ${to.y - 20}`}
            pathLength={1}
            strokeDasharray={`${clamp01(el / (TIMING.jump * speed))} 1`}
          />
        </svg>
      )}

      {(g.phase === 'land' || g.phase === 'slide' || g.phase === 'idle') && g.pad > 0 && (
        <div
          key={`r${g.pad}`}
          className="ripple"
          style={{ left: frog.x, top: frog.y, zIndex: Math.round(frog.y) - 1 }}
        />
      )}

      {(g.phase === 'sink' || g.phase === 'lost') && (
        <div className="splash" style={{ left: splashAt.x, top: splashAt.y + 34 }}>
          {Array.from({ length: 12 }, (_, k) => (
            <i key={k} style={{ '--a': `${k * 30}deg`, '--d': `${60 + (k % 3) * 25}px` } as CSSProperties} />
          ))}
        </div>
      )}

      <div
        className="frog"
        aria-hidden
        style={{
          width: CW,
          height: CH,
          backgroundImage: `url(${atlasUrl})`,
          backgroundPosition: `-${frog.frame * CW}px -${anim.row * CH}px`,
          transform: `translate(${frog.x - FOOT_X * fs}px, ${frog.y - FOOT_Y * fs}px) scale(${fs})`,
          opacity: frog.opacity,
          clipPath: frog.sunk ? `inset(0 0 ${frog.sunk}px 0)` : undefined,
          zIndex: g.phase === 'sink' ? 1 : 2100,
        }}
      />

      {g.phase === 'crown' && (
        <img
          className="crown worn"
          src={crownUrl}
          alt="Crown"
          style={{
            left: frog.x - 50,
            top: frog.y - 245 * fs - 70 + Math.sin(now / 300) * 4,
            transform: `scale(${Math.min(1, el / 400)})`,
          }}
        />
      )}
    </div>
  )
}
