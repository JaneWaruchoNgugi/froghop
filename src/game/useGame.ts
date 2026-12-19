import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MULTIPLIERS,
  START_BALANCE,
  TIMING,
  TOTAL_LEAPS,
  randomUnit,
  survivalChance,
} from './config'
import { play } from './audio'

export type Phase =
  | 'ready' // no round running, bet can change
  | 'idle' // frog sitting on a pad mid-round
  | 'jump' // successful leap in the air
  | 'land'
  | 'slide' // camera follows the frog
  | 'fall' // failed leap in the air
  | 'sink'
  | 'cashout'
  | 'crown'
  | 'lost'

export type RoundResult = {
  id: number
  time: number
  bet: number
  leaps: number
  mult: number
  payout: number
  outcome: 'cashout' | 'crown' | 'lost'
}

export type Saved = {
  balance: number
  bet: number
  history: RoundResult[]
  sfx: boolean
  music: boolean
  turbo: boolean
}

export const DEFAULT_SAVE: Saved = {
  balance: START_BALANCE,
  bet: 100,
  history: [],
  sfx: true,
  music: true,
  turbo: false,
}

export type GameState = {
  phase: Phase
  phaseStart: number
  pad: number
  camFrom: number
  camTo: number
  roundBet: number
  round: number
  result: RoundResult | null
}

const initial = (): GameState => ({
  phase: 'ready',
  phaseStart: performance.now(),
  pad: 0,
  camFrom: 0,
  camTo: 0,
  roundBet: 0,
  round: 0,
  result: null,
})

export function useGame(saved: Saved, maxCamera: number) {
  const [g, setG] = useState<GameState>(initial)
  const [balance, setBalance] = useState(saved.balance)
  const [history, setHistory] = useState<RoundResult[]>(saved.history)
  const [turbo, setTurbo] = useState(saved.turbo)
  const speed = turbo ? 0.55 : 1
  const dur = useCallback((ms: number) => ms * speed, [speed])

  const go = useCallback((patch: Partial<GameState>) => {
    setG((s) => ({ ...s, ...patch, phaseStart: performance.now() }))
  }, [])

  const finish = useCallback(
    (s: GameState, outcome: RoundResult['outcome']) => {
      const mult = s.pad > 0 ? MULTIPLIERS[s.pad - 1] : 0
      const payout = outcome === 'lost' ? 0 : Math.round(s.roundBet * mult * 100) / 100
      const result: RoundResult = {
        id: Date.now(),
        time: Date.now(),
        bet: s.roundBet,
        leaps: s.pad,
        mult: outcome === 'lost' ? 0 : mult,
        payout,
        outcome,
      }
      if (payout > 0) setBalance((b) => Math.round((b + payout) * 100) / 100)
      setHistory((h) => [result, ...h].slice(0, 50))
      return result
    },
    [],
  )

  // Advance timed phases.
  const gRef = useRef(g)
  gRef.current = g
  const maxCam = useRef(maxCamera)
  maxCam.current = maxCamera
  useEffect(() => {
    const s = g
    let ms = 0
    let next: (() => void) | null = null
    switch (s.phase) {
      case 'jump':
        ms = dur(TIMING.jump)
        next = () => {
          play('land')
          go({ phase: 'land', pad: s.pad + 1 })
        }
        break
      case 'land':
        ms = dur(TIMING.land)
        next = () => {
          if (s.pad >= TOTAL_LEAPS) {
            play('crown')
            const result = finish(s, 'crown')
            go({ phase: 'crown', result })
            return
          }
          const camTo = Math.min(s.pad, maxCam.current)
          if (camTo !== s.camTo) go({ phase: 'slide', camFrom: s.camTo, camTo })
          else go({ phase: 'idle' })
        }
        break
      case 'slide':
        ms = dur(TIMING.slide)
        next = () => go({ phase: 'idle' })
        break
      case 'fall':
        ms = dur(TIMING.fall)
        next = () => {
          play('splash')
          go({ phase: 'sink' })
        }
        break
      case 'sink':
        ms = dur(TIMING.sink)
        next = () => {
          play('lose')
          const result = finish(s, 'lost')
          go({ phase: 'lost', result })
        }
        break
      case 'cashout':
      case 'crown':
      case 'lost':
        ms = TIMING.result + (s.phase === 'crown' ? 1200 : 0)
        next = () =>
          setG((cur) => ({ ...initial(), round: cur.round + 1, result: null }))
        break
    }
    if (!next) return
    const t = window.setTimeout(next, ms)
    return () => window.clearTimeout(t)
  }, [g.phase, g.phaseStart])

  const leap = useCallback(
    (bet: number): string | null => {
      const s = gRef.current
      if (s.phase !== 'ready' && s.phase !== 'idle') return null
      let roundBet = s.roundBet
      if (s.phase === 'ready') {
        if (bet > balance) return 'Not enough balance for this bet'
        roundBet = bet
        setBalance((b) => Math.round((b - bet) * 100) / 100)
      }
      const safe = randomUnit() < survivalChance(s.pad + 1)
      play('leap')
      go({ phase: safe ? 'jump' : 'fall', roundBet })
      return null
    },
    [balance, go],
  )

  const cashOut = useCallback(() => {
    const s = gRef.current
    if (s.phase !== 'idle' || s.pad < 1) return
    play('cash')
    const result = finish(s, 'cashout')
    go({ phase: 'cashout', result })
  }, [finish, go])

  const refill = useCallback(() => setBalance(START_BALANCE), [])
  const clearHistory = useCallback(() => setHistory([]), [])

  return { g, balance, history, turbo, setTurbo, speed, leap, cashOut, refill, clearHistory }
}
