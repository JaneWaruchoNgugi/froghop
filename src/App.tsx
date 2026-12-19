import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  BET_STEPS,
  CHIPS,
  MAX_CAMERA,
  MAX_CAMERA_TALL,
  MULTIPLIERS,
  STAGE_H,
  STAGE_W,
  TOTAL_LEAPS,
  formatMoney,
  formatMult,
} from './game/config'
import { useGame, type Saved } from './game/useGame'
import { play, setMusic, setSfx, unlockAudio } from './game/audio'
import { Scene } from './components/Scene'
import { LivingWater } from './components/LivingWater'
import { DayCycle } from './components/DayCycle'
import { Modal, type ModalKind } from './components/Modals'
import bgUrl from './assets/background.webp'

const STORE_KEY = 'frogleap.v1'

// Glints of light on open water, in stage pixels.
const SPARKLES = [
  [420, 545], [560, 520], [760, 545], [890, 600], [1210, 520], [1470, 640],
  [330, 690], [700, 690], [1000, 670], [1180, 650], [120, 560], [1320, 610],
]

export function loadSaved(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
  } catch {
    return {}
  }
}

const TALL_W = 900

/** Wide screens get the mockup's landscape stage; tall phone screens get a stacked layout. */
function useLayout() {
  const measure = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    if (h > w * 1.05) {
      const height = Math.max(1520, Math.round((TALL_W * h) / w))
      return { tall: true, width: TALL_W, height, scale: Math.min(w / TALL_W, h / height) }
    }
    return { tall: false, width: STAGE_W, height: STAGE_H, scale: Math.min(w / STAGE_W, h / STAGE_H) }
  }
  const [layout, setLayout] = useState(measure)
  useLayoutEffect(() => {
    const fit = () => setLayout(measure())
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return layout
}

/**
 * A window onto one part of the stage, e.g. just the bet panel. Children keep
 * their stage coordinates; the window crops and scales them, and its edges
 * fade out so cropped jungle blends into the backdrop.
 */
function Slice(props: {
  x: number
  y: number
  w: number
  h: number
  s?: number
  /** oval fade instead of a rectangular one, for shapes with sky around them */
  soft?: boolean
  /** show only the children, not the art behind them */
  bare?: boolean
  children?: ReactNode
}) {
  const { x, y, w, h, s = 1, soft, bare, children } = props
  return (
    <div className="slice" style={{ width: w * s, height: h * s }}>
      <div className={`slice-in${soft ? ' soft' : ''}`} style={{ width: w, height: h, transform: `scale(${s})` }}>
        <div className="world" style={{ left: -x, top: -y, backgroundImage: bare ? undefined : `url(${bgUrl})` }}>
          {children}
        </div>
      </div>
    </div>
  )
}

/** A button drawn with its own slice of the background art, so it can press and glow. */
function ArtButton(props: {
  x: number
  y: number
  w: number
  h: number
  r: number | string
  label: string
  className?: string
  disabled?: boolean
  onClick: () => void
  children?: ReactNode
}) {
  const { x, y, w, h, r, label, className = '', disabled, onClick, children } = props
  const style: CSSProperties = {
    left: x,
    top: y,
    width: w,
    height: h,
    borderRadius: r,
    backgroundImage: `url(${bgUrl})`,
    backgroundPosition: `-${x}px -${y}px`,
  }
  return (
    <button
      type="button"
      className={`art ${className}`}
      style={style}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => {
        unlockAudio()
        onClick()
      }}
    >
      {children}
    </button>
  )
}

export default function App({ saved }: { saved: Saved }) {
  const layout = useLayout()
  const { tall } = layout
  const game = useGame(saved, tall ? MAX_CAMERA_TALL : MAX_CAMERA)
  const { g, balance, history, turbo, setTurbo, speed } = game
  const [bet, setBet] = useState(saved.bet)
  const [sfx, setSfxOn] = useState(saved.sfx)
  const [music, setMusicOn] = useState(saved.music)
  const [modal, setModal] = useState<ModalKind | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Persist between visits and across page reloads.
  useEffect(() => {
    const data: Saved = { balance, bet, history, sfx, music, turbo }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data))
    } catch {
      /* storage may be unavailable */
    }
    window.claude?.hot?.snapshot?.(() => data)
  }, [balance, bet, history, sfx, music, turbo])

  useEffect(() => setSfx(sfx), [sfx])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200)
  }, [])

  const inRound = g.phase !== 'ready'
  const canBet = !inRound
  const canLeap = g.phase === 'ready' || g.phase === 'idle'
  const canCash = g.phase === 'idle' && g.pad >= 1
  const currentMult = g.pad > 0 ? MULTIPLIERS[g.pad - 1] : 1
  const nextMult = g.pad < TOTAL_LEAPS ? MULTIPLIERS[g.pad] : null
  const stake = inRound ? g.roundBet : bet
  const cashValue = Math.round(stake * currentMult * 100) / 100

  const startMusicOnce = useCallback(() => {
    if (music) setMusic(true)
  }, [music])

  const doLeap = useCallback(() => {
    unlockAudio()
    startMusicOnce()
    const err = game.leap(bet)
    if (err) {
      showToast(err)
      setModal(null)
    }
  }, [game, bet, showToast, startMusicOnce])

  const doCash = useCallback(() => {
    unlockAudio()
    game.cashOut()
  }, [game])

  const changeBet = (dir: 1 | -1) => {
    play('click')
    const i = BET_STEPS.findIndex((v) => v >= bet)
    const idx = i === -1 ? BET_STEPS.length - 1 : BET_STEPS[i] === bet ? i + dir : dir > 0 ? i : i - 1
    setBet(BET_STEPS[Math.max(0, Math.min(BET_STEPS.length - 1, idx))])
  }

  const toggleMusic = () => {
    const on = !music
    setMusicOn(on)
    setMusic(on)
  }

  const toggleFullscreen = () => {
    const d = document as Document
    const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.()
    Promise.resolve(p).catch(() => showToast('Full screen is not available here'))
  }

  // Keyboard: Space to leap, C to cash out.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (canLeap) doLeap()
      } else if (e.key.toLowerCase() === 'c' && canCash) doCash()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, canLeap, canCash, doLeap, doCash])

  const result = g.result
  // Centre of the visible river: the whole stage when wide, the cropped view when tall.
  const midX = tall ? 710 : STAGE_W / 2

  const scene = (
    <>
      <LivingWater src={bgUrl} />
      <div className="water-shimmer" />
      <div className="mist" style={{ left: 886, top: 482 }} />
      <div className="mist" style={{ left: 1208, top: 480, animationDelay: '-1.7s' }} />
      {SPARKLES.map(([x, y], i) => (
        <i key={i} className="sparkle" style={{ left: x, top: y, animationDelay: `${-i * 0.37}s` }} />
      ))}
      <Scene g={g} speed={speed} tall={tall} />
      <DayCycle />
      {result && (
        <div className={`banner ${result.outcome}`} key={result.id} role="status" style={{ left: midX }}>
          {result.outcome === 'lost' ? (
            <>
              <div className="banner-title">SPLASH!</div>
              <div className="banner-sub">The frog fell in. Lost KSh {formatMoney(result.bet)}</div>
            </>
          ) : (
            <>
              <div className="banner-title">{result.outcome === 'crown' ? 'CROWN WIN!' : 'CASHED OUT'}</div>
              <div className="banner-amt">KSh {formatMoney(result.payout)}</div>
              <div className="banner-sub">
                {result.leaps} leaps at {formatMult(result.mult)}
              </div>
            </>
          )}
        </div>
      )}
      {toast && (
        <div className="toast" role="alert" style={{ left: midX }}>
          {toast}
        </div>
      )}
    </>
  )

  const balanceHud = (
    <div className="hud hud-balance" aria-label="Balance">
      <span className="ksh">KSh</span>
      <span className="gold">{formatMoney(balance, true)}</span>
    </div>
  )

  const progressHud = (
    <div className="hud hud-progress" aria-label="Jump progress">
      <div className="progress-num">
        {g.pad} / {TOTAL_LEAPS}
      </div>
      <div className="dots">
        {Array.from({ length: TOTAL_LEAPS }, (_, i) => (
          <span key={i} className={i < g.pad ? 'on' : i === g.pad && inRound ? 'cur' : ''} />
        ))}
      </div>
    </div>
  )

  const multHud = (
    <div className="hud hud-mult" aria-label="Current multiplier">
      <span className="gold big" key={currentMult}>
        {formatMult(currentMult)}
      </span>
    </div>
  )

  const nextHud = (
    <div className="hud hud-next" aria-label="Next leap pays">
      <span className="lime">{nextMult ? formatMult(nextMult) : 'MAX'}</span>
    </div>
  )

  const icons = (
    <>
      <ArtButton x={1096} y={13} w={86} h={86} r="50%" label={sfx ? 'Mute sounds' : 'Unmute sounds'} className={sfx ? '' : 'off'} onClick={() => setSfxOn(!sfx)} />
      <ArtButton x={1204} y={13} w={86} h={86} r="50%" label={music ? 'Stop music' : 'Play music'} className={music ? '' : 'off'} onClick={toggleMusic} />
      <ArtButton x={1314} y={13} w={86} h={86} r="50%" label="How to play" onClick={() => setModal('rules')} />
      <ArtButton x={1422} y={13} w={86} h={86} r="50%" label="Full screen" onClick={toggleFullscreen} />
    </>
  )

  const betPanel = (
    <>
      <div className="hud hud-bet" aria-label="Your bet">
        KSh {formatMoney(stake)}
      </div>
      <ArtButton x={89} y={786} w={72} h={72} r="50%" label="Lower bet" disabled={!canBet} onClick={() => changeBet(-1)} />
      <ArtButton x={532} y={786} w={72} h={72} r="50%" label="Raise bet" disabled={!canBet} onClick={() => changeBet(1)} />
      {CHIPS.map((c, i) => (
        <ArtButton
          key={c}
          x={[82, 219, 357, 497][i]}
          y={862}
          w={[119, 120, 120, 120][i]}
          h={55}
          r={8}
          label={`Bet ${c}`}
          className={`chip${bet === c ? ' sel' : ''}`}
          disabled={!canBet}
          onClick={() => {
            play('click')
            setBet(c)
          }}
        >
          {c}
        </ArtButton>
      ))}
    </>
  )

  const cashButton = (
    <ArtButton x={681} y={786} w={396} h={136} r={22} label="Cash out" className={`cash${canCash ? ' ready' : ''}`} disabled={!canCash} onClick={doCash}>
      <span className="cash-title">CASH OUT</span>
      <span className="cash-amt">KSh {formatMoney(cashValue)}</span>
    </ArtButton>
  )

  const leapButton = (
    <ArtButton x={1137} y={782} w={325} h={145} r={24} label="Leap" className={`leap${canLeap ? ' ready' : ''}`} disabled={!canLeap} onClick={doLeap} />
  )

  const tabs = (
    <>
      <ArtButton x={188} y={948} w={384} h={62} r={18} label="History" className="tab" onClick={() => setModal('history')} />
      <ArtButton x={590} y={948} w={370} h={62} r={18} label="Rules" className="tab" onClick={() => setModal('rules')} />
      <ArtButton x={977} y={948} w={370} h={62} r={18} label="Settings" className="tab" onClick={() => setModal('settings')} />
    </>
  )

  return (
    <div className="viewport" style={{ backgroundImage: `url(${bgUrl})` }}>
      <div
        className={`stage${tall ? ' tall' : ''}`}
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(-50%, -50%) scale(${layout.scale})`,
          backgroundImage: tall ? undefined : `url(${bgUrl})`,
        }}
      >
        {tall ? (
          <>
            <div className="row">
              <Slice x={105} y={0} w={400} h={168} s={0.78} soft />
              <Slice x={535} y={0} w={470} h={118} s={0.95} soft>
                {balanceHud}
              </Slice>
            </div>
            <Slice x={1088} y={6} w={428} h={100} s={0.95} bare>
              {icons}
            </Slice>
            <Slice x={552} y={118} w={440} h={142} s={1.1}>
              {multHud}
            </Slice>
            <div className="row">
              <Slice x={78} y={152} w={468} h={142} s={0.93}>
                {progressHud}
              </Slice>
              <Slice x={1032} y={140} w={452} h={132} s={0.93}>
                {nextHud}
              </Slice>
            </div>
            <Slice x={260} y={290} w={900} h={480}>
              {scene}
            </Slice>
            <Slice x={24} y={754} w={636} h={188} s={1.3}>
              {betPanel}
            </Slice>
            <div className="row">
              <Slice x={672} y={776} w={414} h={154} s={1.1}>
                {cashButton}
              </Slice>
              <Slice x={1126} y={772} w={346} h={162} s={1.1}>
                {leapButton}
              </Slice>
            </div>
            <Slice x={180} y={940} w={1176} h={78} s={0.75}>
              {tabs}
            </Slice>
          </>
        ) : (
          <>
            {scene}
            {balanceHud}
            {progressHud}
            {multHud}
            {nextHud}
            {icons}
            {betPanel}
            {cashButton}
            {leapButton}
            {tabs}
          </>
        )}

        {modal && (
          <Modal
            kind={modal}
            onClose={() => setModal(null)}
            history={history}
            balance={balance}
            sfx={sfx}
            music={music}
            turbo={turbo}
            onSfx={setSfxOn}
            onMusic={(on) => {
              setMusicOn(on)
              setMusic(on)
            }}
            onTurbo={setTurbo}
            onRefill={() => {
              game.refill()
              showToast('Demo balance reset to KSh 1,000.00')
            }}
            onClearHistory={game.clearHistory}
            canRefill={!inRound}
          />
        )}
      </div>
    </div>
  )
}
