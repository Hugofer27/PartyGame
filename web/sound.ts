/**
 * Música y efectos de JuegoParty, sintetizados con Web Audio: no hay archivos de audio.
 * Solo suena la tele. Los navegadores piden un toque antes de sonar, así que `unlock()`
 * se llama desde un gesto de la persona.
 */
export type Track = 'lobby' | 'think' | 'action' | 'results' | 'finale' | 'brindis' | 'brindisRush'
export type Effect = 'boo' | 'ready' | 'pop' | 'tick' | 'go' | 'reveal' | 'tally' | 'fanfare' | 'dash' | 'bump' | 'fall' | 'whistle' | 'toast'
export type SoundState = 'on' | 'off' | 'locked'

const STORAGE_KEY = 'juegoparty:sonido'
let ctx: AudioContext | undefined
let master: GainNode
let musicBus: GainNode
let effectBus: GainNode
let noise: AudioBuffer
let enabled = readPreference()
let wanted: Track | null = null
let playing: { track: Track; gain: GainNode; step: number; next: number } | undefined
const listeners = new Set<(state: SoundState) => void>()

function readPreference() {
  try { return localStorage.getItem(STORAGE_KEY) !== 'off' } catch { return true }
}

export function soundState(): SoundState {
  if (!enabled) return 'off'
  return ctx?.state === 'running' ? 'on' : 'locked'
}

export function onSoundChange(listener: (state: SoundState) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const notify = () => { for (const listener of listeners) listener(soundState()) }

/** Crea o reanuda el audio. Debe llamarse dentro de un toque o una tecla. */
export function unlock() {
  if (!enabled || typeof AudioContext === 'undefined') return
  if (!ctx) {
    try { ctx = new AudioContext({ latencyHint: 'interactive' }) } catch { return }
    master = ctx.createGain()
    master.gain.value = 0.8
    master.connect(ctx.destination)
    musicBus = ctx.createGain()
    musicBus.gain.value = 0.5
    musicBus.connect(master)
    effectBus = ctx.createGain()
    effectBus.gain.value = 0.9
    effectBus.connect(master)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1
    ctx.onstatechange = notify
  }
  if (ctx.state !== 'running') ctx.resume().then(() => { startWanted(); notify() }).catch(() => undefined)
  else startWanted()
}

export function setSound(on: boolean) {
  enabled = on
  try { localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off') } catch { /* La preferencia vale solo para esta visita. */ }
  if (on) unlock()
  else { stopMusic(); void ctx?.suspend() }
  notify()
}

const ready = () => enabled && ctx?.state === 'running' && !document.hidden

// ——— Síntesis ———

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const NOTE = /^([A-G])(#|b)?(-?\d)$/
const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
function midiOf(name: string) {
  const match = NOTE.exec(name)
  if (!match) throw new Error(`Nota inválida: ${name}`)
  return 12 * (Number(match[3]) + 1) + SEMITONES[match[1]] + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0)
}

/** `to` desliza la frecuencia durante `slide` segundos (por defecto, toda la nota). */
type ToneOptions = { at: number; freq: number; to?: number; slide?: number; dur: number; wave?: OscillatorType; gain?: number; attack?: number; vibrato?: number; out?: AudioNode }
function tone({ at, freq, to, slide, dur, wave = 'sine', gain = 0.3, attack = 0.008, vibrato = 0, out = effectBus }: ToneOptions) {
  const audio = ctx!
  const osc = audio.createOscillator()
  const env = audio.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(freq, at)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + (slide ?? dur))
  if (vibrato) {
    const lfo = audio.createOscillator()
    const depth = audio.createGain()
    lfo.frequency.value = 5.6
    depth.gain.value = freq * vibrato
    lfo.connect(depth).connect(osc.frequency)
    lfo.start(at + 0.05)
    lfo.stop(at + dur + 0.2)
  }
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(gain, at + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + dur + 0.05)
}

type HissOptions = { at: number; dur: number; filter?: BiquadFilterType; freq: number; to?: number; q?: number; gain?: number; out?: AudioNode }
function hiss({ at, dur, filter = 'bandpass', freq, to, q = 1, gain = 0.2, out = effectBus }: HissOptions) {
  const audio = ctx!
  const source = audio.createBufferSource()
  const shape = audio.createBiquadFilter()
  const env = audio.createGain()
  source.buffer = noise
  shape.type = filter
  shape.frequency.setValueAtTime(freq, at)
  if (to) shape.frequency.exponentialRampToValueAtTime(to, at + dur)
  shape.Q.value = q
  env.gain.setValueAtTime(gain, at)
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  source.connect(shape).connect(env).connect(out)
  source.start(at, Math.random() * 0.5)
  source.stop(at + dur + 0.02)
}

// ——— Efectos ———

const EFFECTS: Record<Effect, (at: number) => void> = {
  // Alguien entra: un "buu" de fantasma que sube.
  boo: (at) => { tone({ at, freq: 300, to: 620, dur: 0.42, gain: 0.22, attack: 0.05, vibrato: 0.02 }); tone({ at: at + 0.16, freq: 620, to: 470, dur: 0.38, gain: 0.12, attack: 0.04, vibrato: 0.025 }) },
  ready: (at) => { tone({ at, freq: hz(84), dur: 0.12, wave: 'triangle', gain: 0.2 }); tone({ at: at + 0.09, freq: hz(91), dur: 0.22, wave: 'triangle', gain: 0.2 }) },
  pop: (at) => tone({ at, freq: 520, to: 1100, dur: 0.09, gain: 0.18 }),
  tick: (at) => { tone({ at, freq: 1250, dur: 0.06, wave: 'triangle', gain: 0.22, attack: 0.002 }); hiss({ at, dur: 0.025, freq: 3000, gain: 0.08 }) },
  go: (at) => { for (const note of [72, 76, 79, 84]) tone({ at, freq: hz(note), dur: 0.42, wave: 'square', gain: 0.06 }); tone({ at, freq: hz(48), dur: 0.3, wave: 'triangle', gain: 0.25 }) },
  reveal: (at) => { hiss({ at, dur: 0.35, freq: 400, to: 4000, q: 2, gain: 0.12 }); tone({ at: at + 0.28, freq: hz(88), dur: 0.7, wave: 'triangle', gain: 0.14 }); tone({ at: at + 0.28, freq: hz(95), dur: 0.7, gain: 0.06 }) },
  tally: (at) => { [79, 83, 86, 91].forEach((note, index) => tone({ at: at + index * 0.07, freq: hz(note), dur: 0.14, wave: 'square', gain: 0.07 })) },
  toast: (at) => {
    tone({ at: at + 0.55, freq: 110, to: 48, dur: 0.22, gain: 0.28 })
    for (const note of [76, 81, 88]) tone({ at: at + 0.55, freq: hz(note), dur: 0.34, wave: 'triangle', gain: 0.12 })
  },
  fanfare: (at) => {
    [72, 76, 79].forEach((note, index) => tone({ at: at + index * 0.13, freq: hz(note), dur: 0.16, wave: 'square', gain: 0.08 }))
    for (const note of [72, 76, 79, 84]) tone({ at: at + 0.42, freq: hz(note), dur: 1.1, wave: 'triangle', gain: 0.12, attack: 0.02 })
    tone({ at: at + 0.42, freq: hz(48), dur: 1.1, wave: 'triangle', gain: 0.22 })
  },
  dash: (at) => hiss({ at, dur: 0.2, freq: 700, to: 3200, q: 3, gain: 0.16 }),
  bump: (at) => { tone({ at, freq: 170, to: 60, dur: 0.14, gain: 0.32, attack: 0.002 }); hiss({ at, dur: 0.05, filter: 'lowpass', freq: 1400, gain: 0.12 }) },
  // Alguien se cae: el lamento de un fantasma que baja.
  fall: (at) => tone({ at, freq: 880, to: 190, dur: 0.75, gain: 0.16, attack: 0.02, vibrato: 0.035 }),
  whistle: (at) => { tone({ at, freq: 2100, dur: 0.5, wave: 'square', gain: 0.035, vibrato: 0.04 }); tone({ at: at + 0.55, freq: 2100, dur: 0.25, wave: 'square', gain: 0.035, vibrato: 0.04 }) },
}

const lastPlayed = new Map<Effect, number>()
/** Toca un efecto. Los repetidos en menos de 60 ms se ignoran para no saturar. */
export function sfx(effect: Effect) {
  if (!ready()) return
  const now = ctx!.currentTime
  if (now - (lastPlayed.get(effect) ?? -1) < 0.06) return
  lastPlayed.set(effect, now)
  EFFECTS[effect](now + 0.01)
}

// ——— Música ———
// Cada voz es una lista de dieciseisavos: una nota la empieza, "-" la alarga y "." es silencio.
// Batería: k bombo, s caja, h platillo.

type Voice = { wave: OscillatorType; gain: number; vibrato?: number; glide?: boolean; notes: string }
type Song = { bpm: number; voices: Voice[]; drums: string }
type Event = { midi: number; length: number }
type Compiled = { bpm: number; steps: number; voices: { voice: Voice; at: (Event | undefined)[] }[]; drums: string[] }

const LOBBY: Song = {
  bpm: 104,
  voices: [
    { wave: 'sine', gain: 0.13, vibrato: 0.012, glide: true, notes: `
      E5 - - - C5 - A4 - B4 - C5 - B4 - G#4 -   A4 - - - . . F4 - A4 - C5 - D5 - C5 -
      E5 - - - G5 - E5 - D5 - C5 - D5 - E5 -   B4 - - - - - . . G#4 - B4 - D5 - - -` },
    { wave: 'triangle', gain: 0.07, notes: `
      A3 . C4 . E4 . C4 . A3 . C4 . E4 . C4 .   F3 . A3 . C4 . A3 . F3 . A3 . C4 . A3 .
      C4 . E4 . G4 . E4 . C4 . E4 . G4 . E4 .   E3 . G#3 . B3 . G#3 . E3 . G#3 . B3 . D4 .` },
    { wave: 'triangle', gain: 0.24, notes: `
      A2 . . . A3 . . . A2 . . . E3 . . .   F2 . . . F3 . . . F2 . . . C3 . . .
      C3 . . . C4 . . . C3 . . . G2 . . .   E2 . . . E3 . . . E2 . . . B2 . . .` },
  ],
  drums: 'k . h . s . h . k . h k s . h .',
}

const THINK: Song = {
  bpm: 92,
  voices: [
    { wave: 'sine', gain: 0.1, vibrato: 0.014, glide: true, notes: `
      A4 - - - - - - - . . . . . . . .   Bb4 - - - - - - - . . . . F4 - - -
      G4 - - - - - - - . . . . Bb4 - - -   A4 - - - - - - - C#5 - - - E5 - - -` },
    { wave: 'sine', gain: 0.08, notes: `
      D4 . F4 . A4 . F4 . D4 . F4 . A4 . D5 .   Bb3 . D4 . F4 . D4 . Bb3 . D4 . F4 . Bb4 .
      G3 . Bb3 . D4 . Bb3 . G3 . Bb3 . D4 . G4 .   A3 . C#4 . E4 . C#4 . A3 . C#4 . E4 . A4 .` },
    { wave: 'triangle', gain: 0.22, notes: `
      D2 - - - - - - - A2 - - - - - - -   Bb2 - - - - - - - F2 - - - - - - -
      G2 - - - - - - - D2 - - - - - - -   A2 - - - - - - - E2 - - - A2 - - -` },
  ],
  drums: 'k . . . h . . . k . . . h . h .',
}

const ACTION: Song = {
  bpm: 140,
  voices: [
    { wave: 'square', gain: 0.05, notes: `
      B4 - . B4 G4 - E4 - . . E4 - F#4 - G4 -   A4 - . A4 G4 - E4 - . . C5 - B4 - A4 -
      F#4 - . F#4 A4 - D5 - . . C5 - B4 - A4 -   B4 - - - D#5 - - - F#5 - - - D#5 - B4 -` },
    { wave: 'square', gain: 0.06, notes: `
      E2 . E2 . E3 . E2 . E2 . E3 . D3 . E3 .   C2 . C2 . C3 . C2 . C2 . C3 . B2 . C3 .
      D2 . D2 . D3 . D2 . D2 . D3 . C3 . D3 .   B1 . B1 . B2 . B1 . B1 . B2 . A2 . F#2 .` },
  ],
  drums: 'k . h . s . h k k . h . s . h h',
}

const RESULTS: Song = {
  bpm: 112,
  voices: [
    { wave: 'triangle', gain: 0.12, notes: `
      E5 - G5 - C6 - - - G5 - E5 - G5 - - -   A5 - - - E5 - C5 - E5 - A5 - G5 - - -
      F5 - A5 - C6 - A5 - G5 - F5 - E5 - - -   D5 - - - G5 - - - B5 - - - D6 - - -` },
    { wave: 'sine', gain: 0.07, notes: `
      C4 . E4 . G4 . E4 . C4 . E4 . G4 . E4 .   A3 . C4 . E4 . C4 . A3 . C4 . E4 . C4 .
      F3 . A3 . C4 . A3 . F3 . A3 . C4 . A3 .   G3 . B3 . D4 . B3 . G3 . B3 . D4 . B3 .` },
    { wave: 'triangle', gain: 0.24, notes: `
      C3 . . . G2 . . . C3 . . . G2 . . .   A2 . . . E2 . . . A2 . . . E2 . . .
      F2 . . . C3 . . . F2 . . . C3 . . .   G2 . . . D3 . . . G2 . . . B2 . . .` },
  ],
  drums: 'k . h . s . h . k . h . s . h h',
}

const BRINDIS: Song = {
  bpm: 155,
  voices: [
    { wave: 'sawtooth', gain: 0.06, notes: `
      . . A4 . . C5 . A4 . . E5 . D5 C5 . .   . . G4 . . A4 . G4 . . D5 . C5 A4 . .
      . . F4 . . A4 . F4 . . C5 . D5 C5 . .   . . E4 . . B4 . E4 G#4 . B4 . E5 - D5 .` },
    { wave: 'triangle', gain: 0.24, notes: `
      A2 . A2 . A2 . A3 . A2 . A2 . A3 . G2 .   G2 . G2 . G2 . G3 . G2 . G2 . A2 . G2 .
      F2 . F2 . F2 . F3 . F2 . F2 . F3 . G2 .   E2 . E2 . E3 . E2 . E2 . B2 . E3 . G#2 .` },
  ],
  drums: 'k . h h k . s h k . h h k h s h',
}

const SONGS: Record<Track, Song> = {
  lobby: LOBBY, think: THINK, action: ACTION, results: RESULTS, finale: { ...RESULTS, bpm: 126 },
  brindis: BRINDIS, brindisRush: { ...BRINDIS, bpm: 174, drums: 'k h h h k h s h k h h h k s h s' },
}
const compiled = new Map<Track, Compiled>()

function compile(song: Song): Compiled {
  const voices = song.voices.map((voice) => {
    const tokens = voice.notes.trim().split(/\s+/)
    const at: (Event | undefined)[] = tokens.map((token, index) => {
      if (token === '.' || token === '-') return undefined
      let length = 1
      while (tokens[index + length] === '-') length++
      return { midi: midiOf(token), length }
    })
    return { voice, at }
  })
  const steps = Math.max(...voices.map(({ at }) => at.length))
  return { bpm: song.bpm, steps, voices, drums: song.drums.trim().split(/\s+/) }
}

function drum(kind: string, at: number, out: AudioNode) {
  if (kind === 'k') tone({ at, freq: 150, to: 45, dur: 0.16, gain: 0.45, attack: 0.002, out })
  if (kind === 's') { hiss({ at, dur: 0.12, freq: 1900, q: 0.8, gain: 0.16, out }); tone({ at, freq: 190, to: 140, dur: 0.08, wave: 'triangle', gain: 0.12, out }) }
  if (kind === 'h') hiss({ at, dur: 0.035, filter: 'highpass', freq: 7000, gain: 0.07, out })
}

const glideFrom = new Map<Voice, number>()

function playStep(song: Compiled, step: number, at: number, out: AudioNode) {
  const sixteenth = 60 / song.bpm / 4
  for (const { voice, at: events } of song.voices) {
    const event = events[step % events.length]
    if (!event) continue
    const freq = hz(event.midi)
    const from = voice.glide ? glideFrom.get(voice) : undefined
    tone({ at, freq: from ?? freq, to: from && from !== freq ? freq : undefined, slide: 0.07, dur: Math.max(0.09, event.length * sixteenth * 0.92), wave: voice.wave, gain: voice.gain, attack: 0.012, vibrato: voice.vibrato, out })
    if (voice.glide) glideFrom.set(voice, freq)
  }
  drum(song.drums[step % song.drums.length], at, out)
}

/** Cambia la música con un fundido. `null` la apaga. */
export function music(track: Track | null) {
  wanted = track
  if (playing?.track === track) return
  stopMusic()
  startWanted()
}

function startWanted() {
  if (!wanted || !ready() || playing?.track === wanted) return
  const audio = ctx!
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(1, audio.currentTime + 0.6)
  gain.connect(musicBus)
  if (!compiled.has(wanted)) compiled.set(wanted, compile(SONGS[wanted]))
  glideFrom.clear()
  playing = { track: wanted, gain, step: 0, next: audio.currentTime + 0.08 }
}

function stopMusic() {
  if (!playing || !ctx) { playing = undefined; return }
  const { gain } = playing
  const now = ctx.currentTime
  gain.gain.cancelScheduledValues(now)
  gain.gain.setValueAtTime(gain.gain.value, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
  setTimeout(() => gain.disconnect(), 700)
  playing = undefined
}

/** Para las pruebas: pasos de cada voz y de la batería en cada canción. */
export function songShapes() {
  return Object.fromEntries((Object.keys(SONGS) as Track[]).map((track) => {
    const song = compile(SONGS[track])
    return [track, { steps: song.steps, voices: song.voices.map(({ at }) => at.length), drums: song.drums.length }]
  }))
}

function schedule() {
  if (!playing || !ready()) return
  const song = compiled.get(playing.track)!
  const sixteenth = 60 / song.bpm / 4
  const now = ctx!.currentTime
  if (playing.next < now - 0.2) playing.next = now + 0.05
  while (playing.next < now + 0.12) {
    playStep(song, playing.step % song.steps, playing.next, playing.gain)
    playing.next += sixteenth
    playing.step++
  }
}

if (typeof document !== 'undefined') {
  setInterval(schedule, 25)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) startWanted()
  })
}
