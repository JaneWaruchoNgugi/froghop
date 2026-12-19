import { useEffect, useRef } from 'react'
import { MULTIPLIERS, formatMoney, formatMult, survivalChance } from '../game/config'
import type { RoundResult } from '../game/useGame'

export type ModalKind = 'history' | 'rules' | 'settings'

type Props = {
  kind: ModalKind
  onClose: () => void
  history: RoundResult[]
  balance: number
  sfx: boolean
  music: boolean
  turbo: boolean
  onSfx: (on: boolean) => void
  onMusic: (on: boolean) => void
  onTurbo: (on: boolean) => void
  onRefill: () => void
  onClearHistory: () => void
  canRefill: boolean
}

const TITLES: Record<ModalKind, string> = { history: 'History', rules: 'Rules', settings: 'Settings' }

export function Modal(p: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(p.onClose)
  close.current = p.onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus()
    }
  }, [])

  return (
    <div className="modal-back" onClick={p.onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={TITLES[p.kind]}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{TITLES[p.kind]}</h2>
          <button type="button" className="close" onClick={p.onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="modal-body">
          {p.kind === 'rules' && <Rules />}
          {p.kind === 'history' && <History items={p.history} onClear={p.onClearHistory} />}
          {p.kind === 'settings' && <Settings {...p} />}
        </div>
      </div>
    </div>
  )
}

function Rules() {
  let reach = 1
  return (
    <>
      <p>
        Pick your bet and press <b>LEAP</b>. The frog jumps to the next lily pad, and each pad it
        lands on raises your multiplier. Press <b>CASH OUT</b> at any time to collect your bet
        times the current multiplier. If the frog misses a pad and falls in the river, the bet is
        lost. Reach the 15th pad to claim the crown at {formatMult(MULTIPLIERS[MULTIPLIERS.length - 1])}.
      </p>
      <p className="muted">
        Space leaps, C cashes out. This is a demo game played with a pretend balance; no real money is
        involved. Over many rounds it returns 97% of stakes.
      </p>
      <div className="ladder">
        {MULTIPLIERS.map((m, i) => {
          reach *= survivalChance(i + 1)
          return (
            <div className="rung" key={m}>
              <span>Pad {i + 1}</span>
              <div className="bar">
                <i style={{ width: `${reach * 100}%` }} />
              </div>
              <b>{formatMult(m)}</b>
              <small>{(reach * 100).toFixed(reach < 0.1 ? 1 : 0)}% reach</small>
            </div>
          )
        })}
      </div>
    </>
  )
}

function History({ items, onClear }: { items: RoundResult[]; onClear: () => void }) {
  if (!items.length) return <p className="muted">No rounds yet. Press LEAP to play your first round.</p>
  const net = items.reduce((s, r) => s + r.payout - r.bet, 0)
  return (
    <>
      <p>
        Last {items.length} rounds, net{' '}
        <b className={net >= 0 ? 'pos' : 'neg'}>
          {net >= 0 ? '+' : '−'}KSh {formatMoney(Math.abs(net))}
        </b>
      </p>
      <div className="hist">
        <div className="hrow head">
          <span>Time</span>
          <span>Bet</span>
          <span>Leaps</span>
          <span>Result</span>
        </div>
        {items.map((r) => (
          <div className="hrow" key={r.id}>
            <span>{new Date(r.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <span>KSh {formatMoney(r.bet)}</span>
            <span>{r.leaps}</span>
            <span className={r.payout > 0 ? 'pos' : 'neg'}>
              {r.outcome === 'lost' ? 'Fell in' : `${formatMult(r.mult)} · KSh ${formatMoney(r.payout)}`}
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="pill" onClick={onClear}>
        Clear history
      </button>
    </>
  )
}

function Toggle({ id, label, on, set }: { id: string; label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="toggle" htmlFor={id}>
      <span>{label}</span>
      <input id={id} type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <i aria-hidden />
    </label>
  )
}

function Settings(p: Props) {
  return (
    <>
      <Toggle id="set-sfx" label="Sound effects" on={p.sfx} set={p.onSfx} />
      <Toggle id="set-music" label="Music" on={p.music} set={p.onMusic} />
      <Toggle id="set-turbo" label="Fast leaps" on={p.turbo} set={p.onTurbo} />
      <div className="refill">
        <span>
          Demo balance: <b>KSh {formatMoney(p.balance, true)}</b>
        </span>
        <button type="button" className="pill" onClick={p.onRefill} disabled={!p.canRefill}>
          Reset to KSh 1,000
        </button>
      </div>
    </>
  )
}
