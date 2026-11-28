import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/dm-sans'
import './styles.css'
import './games.css'
import QRCode from 'qrcode'
import { EXTRAS, HATS, ROOM_CODE, gameMode, type Action, type Phase, type Playlist, type Role, type Session, type Snapshot } from '../shared/protocol.ts'
import { connect, enterRoom } from './connection.ts'
import { bindPad, paint, type Draft } from './drawing.ts'
import { handlePress, handleUi, patchHost, playerFrame, tick } from './games.ts'
import { mountHost, mountPad, onInput, stopLive, unmountPad } from './live.ts'
import { music, onSoundChange, setSound, sfx, soundState, unlock, type Effect, type Track } from './sound.ts'
import { home, icon, joinForm, roomView, topbar, waiting } from './view.ts'

declare const __JUEGOPARTY_LAN_HOST__: string

const root = document.querySelector<HTMLElement>('#contenido')!
const header = document.querySelector<HTMLElement>('#topbar')!
const network = document.querySelector<HTMLElement>('#connection')!
const notice = document.querySelector<HTMLElement>('#notice')!
let state: Snapshot | null = null
let live: ReturnType<typeof connect> | undefined
let currentRoute = ''
let lastFrame = ''
let clockOffset = 0
let feedbackTimer: ReturnType<typeof setTimeout>
let pendingTimer: ReturnType<typeof setTimeout>
let pendingButton: HTMLButtonElement | undefined
let draft: Draft | undefined
let pad: ReturnType<typeof bindPad> | undefined
let draftKey = ''
let lastTick = ''
let soundWasLocked = false

function go(path: string) {
  window.location.hash = path
  navigate()
}

function read(key: string): string | null {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function write(key: string, value?: unknown) {
  try {
    if (value === undefined) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, JSON.stringify(value))
  } catch { /* The tab can still play when browser storage is unavailable. */ }
}

const keyFor = (role: Role, code: string) => `juegoparty:${role}:${code}`
const tabSessions = new Map<string, Session>()

function remember(session: Session) {
  const key = keyFor(session.role, session.code)
  tabSessions.set(key, session)
  write(key, session)
  go(`${session.role === 'host' ? 'tele' : 'jugar'}/${session.code}`)
}

function showNotice(message: string) {
  clearTimeout(feedbackTimer)
  notice.textContent = message
  notice.hidden = false
  feedbackTimer = setTimeout(() => { notice.hidden = true }, 6500)
}

function reconnectStatus(status: 'connecting' | 'live' | 'retrying') {
  network.hidden = status === 'live'
  network.textContent = status === 'retrying' ? 'Se perdió la conexión. Intentando volver a la sala…' : 'Conectando…'
  root.classList.toggle('reconnecting', status !== 'live')
}

function navigate() {
  const path = location.hash.slice(1) || 'inicio'
  if (path === currentRoute) return
  currentRoute = path
  music(null)
  live?.close()
  live = undefined
  state = null
  lastFrame = ''
  delete root.dataset.session
  delete root.dataset.phase
  draft = undefined
  pad = undefined
  draftKey = ''
  releaseButton()
  stopLive()
  unmountPad()
  reconnectStatus('live')
  notice.hidden = true
  window.scrollTo(0, 0)
  const [page, rawCode = ''] = path.split('/')
  const code = rawCode.toUpperCase()
  const validCode = ROOM_CODE.test(code)
  const lobbyLink = page === 'entrar'
  if (page === 'tele' || page === 'jugar') {
    const role = page === 'tele' ? 'host' : 'player'
    const key = keyFor(role, code)
    const saved = read(key)
    let session = tabSessions.get(key)
    if (!session && saved) {
      try { session = JSON.parse(saved) } catch { write(key) }
    }
    if (!validCode || !session?.token || session.role !== role || session.code !== code) {
      go(role === 'host' ? 'inicio' : `entrar/${code}`)
      return
    }
    document.body.dataset.view = page
    header.innerHTML = topbar(null, false)
    root.innerHTML = waiting()
    live = connect(session, (message) => {
      if (message.type === 'input') { onInput(message); return }
      releaseButton()
      if (message.type === 'error') {
        if (message.fatal) {
          tabSessions.delete(key)
          write(key)
          go(role === 'host' ? 'inicio' : `entrar/${code}`)
        }
        showNotice(message.message)
        return
      }
      clockOffset = message.serverTime - Date.now()
      if (message.you.role === 'host') soundCues(state, message)
      state = message
      if (draftKey && (message.phase !== 'draw' || message.you.submitted || `${message.code}:${message.round?.id}:${message.you.id}` !== draftKey)) {
        write(`dibujo:${draftKey}`)
        draftKey = ''
        draft = undefined
        pad = undefined
      }
      renderRoom(message)
    }, reconnectStatus)
    return
  }
  document.body.dataset.view = lobbyLink ? 'entrar' : 'inicio'
  header.innerHTML = topbar(null, !lobbyLink)
  root.innerHTML = lobbyLink ? joinForm(validCode ? code : '') : home()
  if (lobbyLink) root.querySelector<HTMLElement>(validCode ? '#nickname' : '#room-code')?.focus()
}

function frameKey(snapshot: Snapshot) {
  const { serverTime: _time, ...rest } = snapshot
  const step = snapshot.phase === 'show' || snapshot.phase === 'play' || snapshot.phase === 'reveal'
  if (snapshot.phase === 'live') return `live:${snapshot.round?.id}:${snapshot.you.role}`
  if (snapshot.you.role === 'player' && step) return playerFrame(snapshot)
  if (snapshot.you.role === 'host' && snapshot.phase === 'play' && snapshot.round?.data?.kind === 'turbo') return `turbo-host:${snapshot.round.id}`
  if (snapshot.you.role === 'player' && snapshot.phase === 'draw') return `draw:${snapshot.round?.id}:${snapshot.you.submitted}`
  if (snapshot.you.role === 'player' && snapshot.phase === 'trap') return `trap:${snapshot.round?.id}:${snapshot.round?.cue?.id}:${snapshot.you.tapped}`
  if (snapshot.you.role === 'host' && snapshot.phase === 'trap') return `trap-host:${snapshot.round?.id}:${snapshot.round?.cue?.id}`
  if (snapshot.you.role === 'player' && snapshot.phase === 'vote') return `vote:${snapshot.round?.id}:${snapshot.you.voted}`
  return JSON.stringify(rest)
}

function renderRoom(snapshot: Snapshot) {
  const frame = frameKey(snapshot)
  if (frame === lastFrame) {
    if (snapshot.you.role === 'host') patchHost(root, snapshot)
    updateClock()
    return
  }
  const phaseChanged = root.dataset.phase !== snapshot.phase
  const previous = root.querySelector<HTMLElement>(':focus')
  const replacement = previous?.dataset.action && `[data-action="${previous.dataset.action}"]${previous.dataset.id ? `[data-id="${previous.dataset.id}"]` : ''}`
  if (root.dataset.session !== currentRoute) {
    header.innerHTML = topbar(snapshot, false)
    root.dataset.session = currentRoute
    paintSoundButton()
  }
  root.dataset.phase = snapshot.phase
  const invite = snapshot.you.role === 'host' && snapshot.phase === 'lobby' ? inviteUrl(snapshot.code) : null
  root.innerHTML = roomView(snapshot, invite)
  lastFrame = frame
  if (phaseChanged && snapshot.you.role === 'player') window.scrollTo(0, 0)
  if (replacement && !phaseChanged) root.querySelector<HTMLElement>(replacement)?.focus({ preventScroll: true })
  else if (phaseChanged && previous) root.focus({ preventScroll: true })

  const qr = root.querySelector('#room-qr')
  if (qr && invite) showQR(qr, invite.href)
  for (const element of root.querySelectorAll<HTMLCanvasElement>('canvas[data-drawing]')) {
    const drawing = snapshot.round?.drawings?.find(({ playerId }) => playerId === element.dataset.drawing)
    if (drawing) paint(element, drawing.strokes)
  }

  const canvas = root.querySelector<HTMLCanvasElement>('#pad')
  if (canvas) {
    draftKey = `${snapshot.code}:${snapshot.round!.id}:${snapshot.you.id}`
    if (!draft) {
      try { draft = JSON.parse(read(`dibujo:${draftKey}`) ?? 'null') ?? undefined } catch { /* Start with a clean canvas. */ }
    }
    draft ??= { strokes: [], color: 0 }
    pad = bindPad(canvas, draft, updatePad)
    updatePad()
  }
  mountLive(snapshot)
  updateClock()
}

function inviteUrl(code: string) {
  const link = new URL(`#entrar/${code}`, location.href)
  if (/(^|\.)localhost$/i.test(link.hostname) || /^(127\.|0\.0\.0\.0$|\[::1\]$)/.test(link.hostname)) {
    if (!import.meta.env.DEV || !__JUEGOPARTY_LAN_HOST__) return null
    link.hostname = __JUEGOPARTY_LAN_HOST__
  }
  return link
}

const qrCache = new Map<string, Promise<string>>()
function showQR(container: Element, link: string) {
  if (!qrCache.has(link)) qrCache.set(link, QRCode.toDataURL(link, { margin: 4, width: 440, color: { dark: '#211634', light: '#ffffff' } }))
  qrCache.get(link)!.then((src) => {
    if (!container.isConnected) return
    const img = new Image()
    img.alt = 'Escanea este QR para abrir la sala'
    img.width = img.height = 440
    img.src = src
    container.append(img)
  }).catch(() => { container.textContent = 'También puedes entrar con el código.' })
}

function updatePad() {
  if (!draft) return
  write(`dibujo:${draftKey}`, draft)
  for (const ink of root.querySelectorAll<HTMLButtonElement>('.ink')) ink.setAttribute('aria-pressed', String(Number(ink.dataset.id) === draft.color))
  root.querySelector<HTMLButtonElement>('[data-action="draw"]')!.disabled = !draft.strokes.length || Boolean(pendingButton)
  root.querySelector<HTMLElement>('#pad-limit')!.hidden = !pad?.full
}

function updateClock() {
  const clock = root.querySelector<HTMLElement>('[data-clock]')
  const end = state?.round?.endsAt
  if (!clock || !end) return
  const seconds = Math.max(0, Math.ceil((end - Date.now() - clockOffset) / 1000))
  const text = `${seconds} s`
  if (clock.textContent !== text) clock.textContent = text
  clock.classList.toggle('urgent', seconds <= 5 && ['draw', 'clues', 'vote', 'play'].includes(state!.phase))
  const tick = `${state!.round!.id}:${state!.phase}:${state!.round!.step ?? ''}:${seconds}`
  if (state!.you.role === 'host' && seconds > 0 && seconds <= 3 && tick !== lastTick && ['intro', 'draw', 'clues', 'vote', 'play'].includes(state!.phase)) {
    lastTick = tick
    sfx('tick')
  }
}

// ——— Sonido de la tele ———

function trackFor(snapshot: Snapshot): Track {
  switch (snapshot.phase) {
    case 'lobby': return 'lobby'
    case 'finished': return 'finale'
    case 'result': return 'results'
    case 'live': return 'action'
    case 'intro': return gameMode(snapshot.round!.game) === 'live' ? 'action' : 'think'
    default: return 'think'
  }
}

const PHASE_CUES: Partial<Record<Phase, Effect>> = { intro: 'reveal', show: 'reveal', reveal: 'reveal', play: 'go', draw: 'go', clues: 'go', trap: 'go', vote: 'go', result: 'tally', finished: 'fanfare' }
const progress = (snapshot: Snapshot) => (snapshot.round?.answered ?? 0) + (snapshot.round?.voteCount ?? 0) + (snapshot.round?.drawingCount ?? 0)

/** Elige la música y los efectos comparando el estado anterior de la sala con el nuevo. */
function soundCues(previous: Snapshot | null, next: Snapshot) {
  music(trackFor(next))
  if (!previous || previous.code !== next.code) return
  if (previous.phase !== next.phase || previous.round?.id !== next.round?.id || previous.round?.step !== next.round?.step) {
    const cue = PHASE_CUES[next.phase]
    if (cue) sfx(cue)
    return
  }
  if (next.phase === 'lobby') {
    const readyCount = (snapshot: Snapshot) => snapshot.players.filter(({ ready }) => ready).length
    const restyled = next.players.some((player) => {
      const before = previous.players.find(({ id }) => id === player.id)
      return before && (before.hat !== player.hat || before.extra !== player.extra)
    })
    if (next.players.length > previous.players.length) sfx('boo')
    else if (readyCount(next) > readyCount(previous)) sfx('ready')
    else if (restyled) sfx('pop')
    return
  }
  if (progress(next) > progress(previous) || (next.phase === 'trap' && next.round?.cue?.id !== previous.round?.cue?.id)) sfx('pop')
}

function paintSoundButton() {
  const button = header.querySelector<HTMLButtonElement>('[data-ui="sound"]')
  if (!button) return
  const status = soundState()
  const label = status === 'off' ? 'Sin sonido' : status === 'locked' ? 'Activar sonido' : 'Sonido'
  button.setAttribute('aria-pressed', String(status === 'on'))
  button.setAttribute('aria-label', status === 'on' ? 'Sonido activado. Tocar para silenciar.' : label)
  button.innerHTML = `${icon(status === 'off' ? 'mute' : 'sound')} <span>${label}</span>`
}
onSoundChange(paintSoundButton)

/** El audio solo arranca tras un gesto: la tele lo habilita con su primer toque o tecla. */
for (const type of ['pointerdown', 'keydown'] as const) {
  document.addEventListener(type, () => {
    soundWasLocked = soundState() === 'locked'
    if (document.body.dataset.view === 'tele' || document.body.dataset.view === 'inicio') unlock()
  }, { capture: true })
}

async function openRoom(button: HTMLButtonElement, code?: string, name?: string) {
  button.disabled = true
  const from = currentRoute
  try {
    const session = await enterRoom(code, name)
    if (from === currentRoute) remember(session)
  } catch (error) {
    if (from === currentRoute) showNotice((error as Error).message)
  } finally { button.disabled = false }
}

function releaseButton() {
  clearTimeout(pendingTimer)
  if (pendingButton) pendingButton.disabled = false
  pendingButton = undefined
}

function sendAction(button: HTMLButtonElement) {
  if (!state || pendingButton) return
  const roundId = state.round?.id ?? ''
  const type = button.dataset.action!
  const playerId = button.dataset.id ?? ''
  let action: Action
  switch (type) {
    case 'start': case 'again': case 'lobby': action = { type }; break
    case 'playlist': action = { type, playlist: playerId as Playlist }; break
    case 'ready': action = { type, ready: !state.players.find(({ id }) => id === state!.you.id)?.ready }; break
    case 'remove': action = { type, playerId }; break
    case 'look': {
      const me = state.players.find(({ id }) => id === state!.you.id)
      if (!me) return
      const [slot, raw] = playerId.split(':')
      const value = Number(raw)
      const look = playerId === 'random'
        ? { hat: 1 + Math.floor(Math.random() * (HATS.length - 1)), extra: Math.floor(Math.random() * EXTRAS.length) }
        : { hat: slot === 'hat' ? value : me.hat, extra: slot === 'extra' ? value : me.extra }
      if (look.hat === me.hat && look.extra === me.extra) return
      action = { type, ...look }
      break
    }
    case 'launch': case 'skip': case 'next': action = { type, roundId }; break
    case 'vote': action = { type, roundId, playerId }; break
    case 'tap': action = { type, roundId, cueId: state.round!.cue!.id }; break
    case 'answer': action = { type, roundId, step: state.round?.step ?? 0, value: state.round?.data?.kind === 'bluff' ? playerId : Number(playerId) }; break
    case 'draw': if (!draft?.strokes.length) return; action = { type, roundId, strokes: draft.strokes }; break
    default: return
  }
  if (live?.send(action)) {
    pendingButton = button
    button.disabled = true
    pendingTimer = setTimeout(releaseButton, 2500)
  } else {
    showNotice('Estamos volviendo a conectar. Intenta en un momento.')
  }
}

function sendAnswer(value: unknown) {
  if (!state?.round) return false
  return Boolean(live?.send({ type: 'answer', roundId: state.round.id, step: state.round.step ?? 0, value }))
}

function submitAnswer(value: unknown) {
  const sent = sendAnswer(value)
  if (!sent) showNotice('Estamos volviendo a conectar. Intenta en un momento.')
  return sent
}

/** Monta la pista en la tele o el joystick en el teléfono durante los juegos en vivo. */
function mountLive(snapshot: Snapshot) {
  if (snapshot.phase !== 'live') { stopLive(); unmountPad(); return }
  const roundId = snapshot.round!.id
  const canvas = root.querySelector<HTMLCanvasElement>('#live-canvas')
  if (canvas) mountHost(canvas, snapshot, clockOffset, (points) => Boolean(live?.send({ type: 'liveResult', roundId, points })))
  const control = root.querySelector<HTMLElement>('#live-pad')
  if (control) mountPad(control, (input) => Boolean(live?.send(input)))
}

document.addEventListener('pointerdown', (event) => {
  const target = (event.target as Element).closest<HTMLButtonElement>('[data-press]')
  if (!target || target.disabled || !state) return
  event.preventDefault()
  handlePress(target.dataset.press!, target.dataset.id, state, submitAnswer, Date.now() + clockOffset, root)
})

document.addEventListener('keydown', (event) => {
  if (!state || state.you.role !== 'player' || state.phase !== 'play' || event.repeat) return
  const kind = state.round?.data?.kind
  const now = Date.now() + clockOffset
  if (kind === 'turbo' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault()
    handlePress('turbo', event.key === 'ArrowLeft' ? '0' : '1', state, submitAnswer, now, root)
  }
  if (kind === 'clock' && (event.code === 'Space' || event.key === 'Enter') && root.querySelector('[data-press="clock"]')) {
    event.preventDefault()
    handlePress('clock', undefined, state, submitAnswer, now, root)
  }
})

async function copyInvite(code: string) {
  const invite = inviteUrl(code)
  if (!invite) return
  const url = invite.href
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(url)
    else {
      const input = document.createElement('textarea')
      input.value = url
      input.className = 'copy-field'
      document.body.append(input)
      input.select()
      const copied = document.execCommand('copy')
      input.remove()
      if (!copied) throw new Error()
    }
    showNotice('Enlace copiado.')
  } catch { showNotice(`Comparte el código de sala ${code}.`) }
}

document.addEventListener('click', (event) => {
  const target = (event.target as Element).closest<HTMLElement>('[data-ui], [data-action], .skip-link')
  if (!target) return
  if (target.classList.contains('skip-link')) { event.preventDefault(); root.focus(); return }
  if (target instanceof HTMLButtonElement && target.dataset.action) { sendAction(target); return }
  switch (target.dataset.ui) {
    case 'create': void openRoom(target as HTMLButtonElement); break
    case 'help': document.getElementById('como')?.focus(); break
    case 'copy': if (state) void copyInvite(state.code); break
    case 'sound':
      if (soundWasLocked) unlock()
      else setSound(soundState() === 'off')
      soundWasLocked = false
      paintSoundButton()
      break
    case 'fullscreen': {
      const task = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
      if (task) task.catch(() => showNotice('Puedes usar el modo de pantalla completa de tu navegador.'))
      else showNotice('Puedes usar el modo de pantalla completa de tu navegador.')
      break
    }
    case 'ink': if (draft) { draft.color = Number(target.dataset.id); updatePad() }; break
    case 'undo': pad?.undo(); break
    case 'clear': pad?.clear(); break
    default:
      if (state && target.dataset.ui && handleUi(target.dataset.ui, target.dataset.id, state, submitAnswer, root)) {
        lastFrame = ''
        renderRoom(state)
      }
  }
})

document.addEventListener('submit', (event) => {
  if (!(event.target instanceof HTMLFormElement) || event.target.id !== 'join-form') return
  event.preventDefault()
  const form = event.target
  const values = new FormData(form)
  const code = String(values.get('code')).trim().toUpperCase()
  const name = String(values.get('name')).trim()
  if (!ROOM_CODE.test(code)) { showNotice('Revisa el código de cinco caracteres que aparece en la tele.'); return }
  if (!name || [...name].length > 18) { showNotice('Escribe un apodo de 1 a 18 caracteres.'); return }
  const saved = tabSessions.get(keyFor('player', code)) ?? read(keyFor('player', code))
  if (saved) go(`jugar/${code}`)
  else void openRoom(form.querySelector('button')!, code, name)
})

window.addEventListener('hashchange', navigate)
window.setInterval(() => {
  updateClock()
  tick(state, root, (value) => sendAnswer(value), Date.now() + clockOffset)
}, 100)
navigate()
