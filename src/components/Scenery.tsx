import { useEffect, useRef, useState, type CSSProperties } from 'react'
import autumnUrl from '../assets/scene-autumn.webp'
import frostUrl from '../assets/scene-frost.webp'
import crystalUrl from '../assets/scene-crystal.webp'
import phoneAutumnUrl from '../assets/phone-scene-autumn.webp'
import phoneFrostUrl from '../assets/phone-scene-frost.webp'
import phoneCrystalUrl from '../assets/phone-scene-crystal.webp'

/**
 * The river changes scenery as the multiplier climbs: the jungle first, then
 * autumn from 3x, frost from 6x and a violet twilight from 15x. Each scene
 * sweeps in over the last one and has its own drifting particles. A new round
 * starts back in the jungle.
 */

type SceneId = 'jungle' | 'autumn' | 'frost' | 'crystal'

export const SCENES: { id: SceneId; from: number; name: string; art?: string; phoneArt?: string }[] = [
  { id: 'jungle', from: 1, name: 'Jungle River' },
  { id: 'autumn', from: 3, name: 'Autumn Falls', art: autumnUrl, phoneArt: phoneAutumnUrl },
  { id: 'frost', from: 6, name: 'Frost Lagoon', art: frostUrl, phoneArt: phoneFrostUrl },
  { id: 'crystal', from: 15, name: 'Crystal Twilight', art: crystalUrl, phoneArt: phoneCrystalUrl },
]

export function sceneFor(mult: number) {
  let i = 0
  while (i < SCENES.length - 1 && mult >= SCENES[i + 1].from) i++
  return i
}

const PARTICLES = 26
// Fixed pseudo-random numbers so particles keep their places between renders.
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}

function Particles({ id }: { id: SceneId }) {
  return (
    <div className={`particles p-${id}`}>
      {Array.from({ length: PARTICLES }, (_, i) => {
        const style = {
          left: `${rand(i, 1) * 100}%`,
          '--dur': `${7 + rand(i, 2) * 7}s`,
          '--size': `${0.6 + rand(i, 3) * 0.8}`,
          '--sway': `${(rand(i, 4) - 0.5) * 220}px`,
          '--spin': `${(rand(i, 5) - 0.5) * 900}deg`,
          animationDelay: `${-rand(i, 6) * 14}s`,
        } as CSSProperties
        return <i key={i} style={style} />
      })}
    </div>
  )
}

export function Scenery({ mult, midX, tall }: { mult: number; midX: number; tall: boolean }) {
  const index = sceneFor(mult)
  const [label, setLabel] = useState<{ key: number; name: string } | null>(null)
  const last = useRef(index)

  useEffect(() => {
    if (index > last.current) {
      setLabel({ key: Date.now(), name: SCENES[index].name })
      const t = window.setTimeout(() => setLabel(null), 2600)
      last.current = index
      return () => window.clearTimeout(t)
    }
    last.current = index
  }, [index])

  return (
    <>
      <div className="scenery" aria-hidden>
        {SCENES.slice(1).map((s, k) => (
          <div
            key={s.id}
            className={`scenery-layer${k + 1 <= index ? ' on' : ''}`}
            style={{ backgroundImage: `url(${tall ? s.phoneArt : s.art})` }}
          />
        ))}
      </div>
      <Particles key={SCENES[index].id} id={SCENES[index].id} />
      {label && (
        <div className="scene-name" key={label.key} style={{ left: midX }} role="status">
          {label.name}
        </div>
      )}
    </>
  )
}
