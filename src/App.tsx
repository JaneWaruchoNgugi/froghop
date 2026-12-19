import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  BET_STEPS,
  CHIPS,
  MAX_CAMERA,
  MULTIPLIERS,
  PHONE_H,
  PHONE_W,
  STAGE_H,
  STAGE_W,
  TOTAL_LEAPS,
  formatMoney,
  formatMult,
} from './game/config'
import { useGame, type Saved } from './game/useGame'
import { play, setMusic, setSfx, unlockAudio } from './game/audio'
import { Scene } from './components/Scene'
import { LivingWater, PHONE_WATER, WIDE_WATER } from './components/LivingWater'
import { Scenery } from './components/Scenery'
import { Modal, type ModalKind } from './components/Modals'
import bgUrl from './assets/background.webp'
import phoneBgUrl from './assets/phone-bg.webp'

const STORE_KEY = 'frogleap.v1'

// Glints of light on open water, in stage pixels.
const SPARKLES = [
  [420, 545], [560, 520], [760, 545], [890, 600], [1210, 520], [1470, 640],
  [330, 690], [700, 690], [1000, 670], [1180, 650], [120, 560], [1320, 610],
]
const PHONE_SPARKLES = [
  [330, 880], [560, 872], [250, 1012], [520, 1062], [800, 990], [130, 1060], [620, 1010], [880, 935],
]

/**
 * Where each button sits in each piece of art (x, y, w, h). The phone art is
 * Charles's portrait mockup; the wide art is the landscape mockup.
 */
type Box = [number, number, number, number]
const WIDE = {
  icons: [[1096, 13, 86, 86], [1204, 13, 86, 86], [1314, 13, 86, 86], [1422, 13, 86, 86]] as Box[],
  minus: [89, 786, 72, 72] as Box,
  plus: [532, 786, 72, 72] as Box,
  chips: [[82, 862, 119, 55], [219, 862, 120, 55], [357, 862, 120, 55], [497, 862, 120, 55]] as Box[],
  chipR: 8,
  cash: [681, 786, 396, 136] as Box,
  hop: [1137, 782, 325, 145] as Box,
  tabs: [[188, 948, 384, 62], [590, 948, 370, 62], [977, 948, 370, 62]] as Box[],
  tabR: 18,
}
const PHONE: typeof WIDE = {
  icons: [[445, 154, 93, 93], [566, 154, 93, 93], [687, 154, 93, 93], [808, 154, 93, 93]],
  minus: [102, 1147, 97, 97],
  plus: [742, 1147, 97, 97],
  chips: [[85, 1255, 171, 71], [285, 1255, 173, 71], [485, 1255, 174, 71], [688, 1255, 173, 71]],
  chipR: 12,
  cash: [38, 1368, 462, 168],
  hop: [538, 1368, 376, 168],
  tabs: [[28, 1566, 288, 82], [324, 1566, 298, 82], [630, 1566, 284, 82]],
  tabR: 16,
}

export function loadSaved(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
  } catch {
    return {}
  }
}

/** Wide screens get the landscape mockup's stage; tall phone screens get the portrait one. */
function useLayout() {
  const measure = () => {
    const w = window.innerWidth
    const h = window.innerHeight
    if (h > w * 1.05) return { tall: true, width: PHONE_W, height: PHONE_H, scale: Math.min(w / PHONE_W, h / PHONE_H) }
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

/** A button drawn with its own slice of the background art, so it can press and glow. */
function ArtButton(props: {
  box: Box
  art: string
  r: number | string
  label: string
  className?: string
  disabled?: boolean
  onClick: () => void
  children?: ReactNode
}) {
  const { box, art, r, label, className = '', disabled, onClick, children } = props
  const [x, y, w, h] = box
  const style: CSSProperties = {
    left: x,
    top: y,
    width: w,
    height: h,
    borderRadius: r,
    backgroundImage: `url(${art})`,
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
  const game = useGame(saved, MAX_CAMERA)
  const art = tall ? phoneBgUrl : bgUrl
  const L = tall ? PHONE : WIDE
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
  const midX = (tall ? PHONE_W : STAGE_W) / 2

  const scene = (
    <>
      <LivingWater src={art} area={tall ? PHONE_WATER : WIDE_WATER} />
      <Scenery mult={currentMult} midX={midX} tall={tall} />
      <div className="water-shimmer" />
      {(tall ? PHONE_SPARKLES : SPARKLES).map(([x, y], i) => (
        <i key={i} className="sparkle" style={{ left: x, top: y, animationDelay: `${-i * 0.37}s` }} />
      ))}
      <Scene g={g} speed={speed} tall={tall} />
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
      <ArtButton box={L.icons[0]} art={art} r="50%" label={sfx ? 'Mute sounds' : 'Unmute sounds'} className={sfx ? '' : 'off'} onClick={() => setSfxOn(!sfx)} />
      <ArtButton box={L.icons[1]} art={art} r="50%" label={music ? 'Stop music' : 'Play music'} className={music ? '' : 'off'} onClick={toggleMusic} />
      <ArtButton box={L.icons[2]} art={art} r="50%" label="How to play" onClick={() => setModal('rules')} />
      <ArtButton box={L.icons[3]} art={art} r="50%" label="Full screen" onClick={toggleFullscreen} />
    </>
  )

  const betPanel = (
    <>
      <div className="hud hud-bet" aria-label="Your bet">
        KSh {formatMoney(stake)}
      </div>
      <ArtButton box={L.minus} art={art} r="50%" label="Lower bet" disabled={!canBet} onClick={() => changeBet(-1)} />
      <ArtButton box={L.plus} art={art} r="50%" label="Raise bet" disabled={!canBet} onClick={() => changeBet(1)} />
      {CHIPS.map((c, i) => (
        <ArtButton
          key={c}
          box={L.chips[i]}
          art={art}
          r={L.chipR}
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
    <ArtButton box={L.cash} art={art} r={22} label="Cash out" className={`cash${canCash ? ' ready' : ''}`} disabled={!canCash} onClick={doCash}>
      <span className="cash-title">CASH OUT</span>
      <span className="cash-amt">KSh {formatMoney(cashValue)}</span>
    </ArtButton>
  )

  const leapButton = (
    <ArtButton box={L.hop} art={art} r={24} label="Hop" className={`leap${canLeap ? ' ready' : ''}`} disabled={!canLeap} onClick={doLeap} />
  )

  const tabs = (
    <>
      <ArtButton box={L.tabs[0]} art={art} r={L.tabR} label="History" className="tab" onClick={() => setModal('history')} />
      <ArtButton box={L.tabs[1]} art={art} r={L.tabR} label="Rules" className="tab" onClick={() => setModal('rules')} />
      <ArtButton box={L.tabs[2]} art={art} r={L.tabR} label="Settings" className="tab" onClick={() => setModal('settings')} />
    </>
  )

  return (
    <div className="viewport" style={{ backgroundImage: `url(${art})` }}>
      <div
        className={`stage${tall ? ' phone' : ''}`}
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(-50%, -50%) scale(${layout.scale})`,
          backgroundImage: `url(${art})`,
        }}
      >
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
