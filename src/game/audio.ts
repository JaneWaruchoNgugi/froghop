// Every sound is synthesised with Web Audio, so the game ships no audio files.

let ctx: AudioContext | null = null
let sfxGain: GainNode | null = null
let musicGain: GainNode | null = null
let musicTimer: number | null = null
let nextNoteTime = 0
let step = 0

function audio(): AudioContext | null {
  if (ctx) return ctx
  try {
    ctx = new AudioContext()
    sfxGain = ctx.createGain()
    sfxGain.gain.value = 0.5
    sfxGain.connect(ctx.destination)
    musicGain = ctx.createGain()
    musicGain.gain.value = 0.16
    musicGain.connect(ctx.destination)
  } catch {
    ctx = null
  }
  return ctx
}

/** Call from a click handler: browsers only start audio after a gesture. */
export function unlockAudio() {
  const c = audio()
  if (c && c.state === 'suspended') c.resume().catch(() => {})
}

let sfxOn = true
export function setSfx(on: boolean) {
  sfxOn = on
}

function tone(
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType = 'sine',
  vol = 0.4,
  endFreq?: number,
  dest: AudioNode | null = sfxGain,
) {
  const c = audio()
  if (!c || !dest) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, start)
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(vol, start + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  o.connect(g).connect(dest)
  o.start(start)
  o.stop(start + dur + 0.05)
}

function noise(start: number, dur: number, freq: number, vol = 0.5) {
  const c = audio()
  if (!c || !sfxGain) return
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(freq, start)
  f.frequency.exponentialRampToValueAtTime(200, start + dur)
  const g = c.createGain()
  g.gain.value = vol
  src.connect(f).connect(g).connect(sfxGain)
  src.start(start)
}

type Sfx = 'leap' | 'land' | 'splash' | 'cash' | 'crown' | 'click' | 'lose'

export function play(name: Sfx) {
  if (!sfxOn) return
  const c = audio()
  if (!c) return
  const t = c.currentTime
  switch (name) {
    case 'click':
      tone(880, t, 0.06, 'triangle', 0.2)
      break
    case 'leap':
      tone(260, t, 0.28, 'square', 0.12, 780)
      tone(520, t + 0.02, 0.22, 'sine', 0.25, 1200)
      break
    case 'land':
      tone(180, t, 0.12, 'sine', 0.5, 90)
      tone(1250, t + 0.03, 0.08, 'sine', 0.15, 1800)
      noise(t, 0.12, 2500, 0.15)
      break
    case 'splash':
      noise(t, 0.7, 4000, 0.7)
      tone(400, t, 0.35, 'sine', 0.3, 80)
      break
    case 'lose':
      ;[392, 330, 262].forEach((f, i) => tone(f, t + 0.25 + i * 0.16, 0.3, 'triangle', 0.25))
      break
    case 'cash':
      ;[1046, 1318, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.07, 0.25, 'triangle', 0.25))
      break
    case 'crown':
      ;[523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
        tone(f, t + i * 0.11, i === 6 ? 0.8 : 0.22, 'square', 0.12),
      )
      break
  }
}

// --- background music: a small marimba loop on a pentatonic scale ---
const MELODY = [0, 2, 4, 7, 4, 2, 9, 7, 4, 2, 0, -1, 2, 4, 2, -1]
const BASS = [0, 0, 5, 5, 3, 3, 4, 4]
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]
const ROOT = 60

function midi(n: number) {
  return 440 * 2 ** ((n - 69) / 12)
}

function scheduleMusic() {
  const c = audio()
  if (!c || !musicGain) return
  const beat = 60 / 112 / 2
  while (nextNoteTime < c.currentTime + 0.25) {
    const m = MELODY[step % MELODY.length]
    if (m >= 0) {
      const f = midi(ROOT + SCALE[m])
      tone(f, nextNoteTime, 0.35, 'sine', 0.35, undefined, musicGain)
      tone(f * 4, nextNoteTime, 0.08, 'sine', 0.05, undefined, musicGain)
    }
    if (step % 2 === 0) {
      const b = BASS[(step / 2) % BASS.length]
      tone(midi(ROOT - 24 + SCALE[b]), nextNoteTime, 0.45, 'triangle', 0.4, undefined, musicGain)
    }
    if (step % 4 === 2) noiseTick(nextNoteTime)
    nextNoteTime += beat
    step++
  }
}

function noiseTick(t: number) {
  const c = audio()
  if (!c || !musicGain) return
  const len = Math.floor(c.sampleRate * 0.04)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 6000
  const g = c.createGain()
  g.gain.value = 0.25
  src.connect(f).connect(g).connect(musicGain)
  src.start(t)
}

export function setMusic(on: boolean) {
  const c = audio()
  if (!c) return
  if (on && musicTimer === null) {
    nextNoteTime = c.currentTime + 0.1
    musicTimer = window.setInterval(scheduleMusic, 60)
  } else if (!on && musicTimer !== null) {
    window.clearInterval(musicTimer)
    musicTimer = null
  }
}
