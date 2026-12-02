import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/space-mono/700.css'
import './styles.css'
import './games.css'
import './controller.css'
import './victory.css'
import './landing.css'
import './index.css'
import './previews.ts'
import QRCode from 'qrcode'
import { BRINDIS_RUSH_MS, EXTRAS, HATS, LIVE_COUNTDOWN_MS, ROOM_CODE, gameMode, liveDuration, type Action, type BotLevel, type Game, type MatchMode, type Phase, type Playlist, type Role, type Session, type Snapshot } from '../shared/protocol.ts'
import { connect, enterRoom } from './connection.ts'
import { bindPad, paint, type Draft } from './drawing.ts'
import { handlePress, handleUi, patchHost, playerFrame, tick } from './games.ts'
import { mountHost, mountPad, onInput, stopLive, suspendPad, syncLivePause, unmountPad } from './live.ts'
import { music, onSoundChange, setSound, sfx, soundState, unlock, type Effect, type Track } from './sound.ts'
import { filterLandingGames, home, joinForm, roomView, topbar, waiting } from './view.ts'
import { changeLanguage, fraction, t } from './i18n.ts'
import { noticeCopy } from './english.ts'
import { bindLandingVideo } from './landing-video.ts'
import { showColors } from '../tailwind.config.ts'
import { showIcon } from './ui.ts'
import { ChannelGlitchTransition } from './components/ui/ChannelGlitchTransition.ts'
import { previewReaction, showReactionSticker } from './components/ui/ReactionBar.ts'

declare const __JUEGOPARTY_LAN_HOST__: string
declare const __JUEGOPARTY_VERSION__: string
declare const __JUEGOPARTY_REVISION__: string

const root = document.querySelector<HTMLElement>('#contenido')!
const header = document.querySelector<HTMLElement>('#topbar')!
const network = document.querySelector<HTMLElement>('#connection')!
const notice = document.querySelector<HTMLElement>('#notice')!
const pauseStatus = document.querySelector<HTMLElement>('#pause-status')!
const releaseVersion = document.querySelector<HTMLElement>('#release-version')!
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!
const landingThemeColor = themeColor.content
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
let creatingRoom = false
let unbindLandingVideo: (() => void) | undefined

function renderHome(filter?: string) {
  unbindLandingVideo?.()
  root.innerHTML = home(filter)
  unbindLandingVideo = bindLandingVideo(root)
}

function paintShowTheme(active: boolean) {
  document.body.classList.toggle('ghosthouse-view', active)
  themeColor.content = active ? showColors.midnight : landingThemeColor
}

function paintPageLanguage() {
  document.title = t('The Ghosthouse Show · Minijuegos para amigos', 'The Ghosthouse Show · Minigames for friends')
  document.querySelector('.skip-link')!.textContent = t('Saltar al contenido', 'Skip to content')
  releaseVersion.textContent = `${t('Versión', 'Version')} ${__JUEGOPARTY_VERSION__} · ${__JUEGOPARTY_REVISION__ || 'local'}`
}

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
  notice.dataset.message = message
  notice.textContent = noticeCopy(message)
  notice.hidden = false
  feedbackTimer = setTimeout(() => { notice.hidden = true }, 6500)
}

function reconnectStatus(status: 'connecting' | 'live' | 'retrying') {
  network.hidden = status === 'live'
  network.dataset.status = status
  network.textContent = status === 'retrying' ? t('Se perdió la conexión. Intentando volver a la sala…', 'Connection lost. Rejoining the room…') : t('Conectando…', 'Connecting…')
  root.classList.toggle('reconnecting', status !== 'live')
}

function navigate() {
  const path = location.hash.slice(1) || 'inicio'
  if (path === currentRoute) return
  if (currentRoute.startsWith('jugar/') && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  currentRoute = path
  unbindLandingVideo?.()
  unbindLandingVideo = undefined
  music(null)
  live?.close()
  live = undefined
  state = null
  lastFrame = ''
  delete root.dataset.session
  delete root.dataset.phase
  root.inert = false
  pauseStatus.hidden = true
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
  paintShowTheme(true)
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
      const previous = state
      if (message.you.role === 'host') soundCues(previous, message)
      state = message
      if (draftKey && (message.phase !== 'draw' || message.you.submitted || `${message.code}:${message.round?.id}:${message.you.id}` !== draftKey)) {
        write(`dibujo:${draftKey}`)
        draftKey = ''
        draft = undefined
        pad = undefined
      }
      renderRoom(message)
      roomFeedback(previous, message)
    }, reconnectStatus)
    return
  }
  document.body.dataset.view = lobbyLink ? 'entrar' : 'inicio'
  header.innerHTML = topbar(null, !lobbyLink)
  if (lobbyLink) root.innerHTML = joinForm(validCode ? code : '')
  else renderHome()
  if (lobbyLink) root.querySelector<HTMLElement>(validCode ? '#nickname' : '#room-code')?.focus()
}

function frameKey(snapshot: Snapshot) {
  const { serverTime: _time, ...rest } = snapshot
  const step = snapshot.phase === 'show' || snapshot.phase === 'play' || snapshot.phase === 'reveal'
  if (snapshot.phase === 'live') return `live:${snapshot.round?.id}:${snapshot.you.role}`
  if (snapshot.phase === 'whoVote') return `who:${snapshot.round?.id}:${snapshot.you.role}:${snapshot.round?.who?.ownVote ?? ''}`
  if (snapshot.you.role === 'player' && step) return playerFrame(snapshot)
  if (snapshot.you.role === 'host' && snapshot.phase === 'play') {
    const round = snapshot.round!
    const data = round.data
    const update = data?.kind === 'hot' ? JSON.stringify([data.holder, snapshot.players.map(({ id, name, color, online }) => [id, name, color, online])])
      : data?.kind === 'cursed' ? `${data.count}:${data.collision?.join(',')}` : ''
    return `play-host:${round.id}:${round.step}:${update}`
  }
  if (snapshot.you.role === 'player' && snapshot.phase === 'draw') return `draw:${snapshot.round?.id}:${snapshot.you.submitted}`
  if (snapshot.you.role === 'player' && snapshot.phase === 'trap') return `trap:${snapshot.round?.id}:${snapshot.round?.cue?.id}:${snapshot.you.tapped}`
  if (snapshot.you.role === 'host' && snapshot.phase === 'trap') return `trap-host:${snapshot.round?.id}:${snapshot.round?.cue?.id}`
  if (snapshot.you.role === 'player' && snapshot.phase === 'vote') return `vote:${snapshot.round?.id}:${snapshot.you.voted}`
  if (snapshot.you.role === 'host' && (snapshot.phase === 'draw' || snapshot.phase === 'vote')) return `${snapshot.phase}-host:${snapshot.round!.id}`
  return JSON.stringify(rest)
}

function renderRoom(snapshot: Snapshot) {
  const paused = snapshot.round?.pausedAt !== undefined
  const blocked = paused && snapshot.you.role === 'player'
  if (blocked && !root.inert) suspendPad()
  root.inert = blocked
  pauseStatus.hidden = !paused
  pauseStatus.textContent = paused
    ? snapshot.you.role === 'host' ? t('Partida en pausa', 'Game paused') : t('Partida en pausa. La tele puede reanudarla.', 'Game paused. The TV can resume it.')
    : ''
  paintPauseButton(snapshot)
  if (snapshot.phase === 'live') syncLivePause(snapshot)
  const frame = frameKey(snapshot)
  if (frame === lastFrame) {
    if (snapshot.you.role === 'host') {
      patchHost(root, snapshot)
      const progress = root.querySelector<HTMLElement>('[data-progress]')
      const round = snapshot.round
      if (progress && round) {
        const text = snapshot.phase === 'draw' ? fraction(round.drawingCount ?? 0, snapshot.players.length)
          : snapshot.phase === 'vote' ? `${fraction(round.voteCount ?? 0, round.eligible ?? 0)} ${t('votos', 'votes')}`
            : round.who ? fraction(round.who.answered, round.who.candidates.length) : fraction(round.answered ?? 0, round.expected ?? 0)
        if (progress.textContent !== text) progress.textContent = text
      }
    }
    updateClock()
    return
  }
  const phaseChanged = root.dataset.phase !== snapshot.phase
  if (phaseChanged && snapshot.you.role === 'player' && document.fullscreenElement && usesAdaptiveController(snapshot)) {
    screen.orientation?.unlock?.()
  }
  const wasShow = document.body.classList.contains('ghosthouse-view')
  const gallery = !phaseChanged && root.querySelector<HTMLElement>('.selectable-gallery')
  const galleryOffset = gallery ? gallery.scrollTop : 0
  const previous = root.querySelector<HTMLElement>(':focus')
  const focusKind = previous?.dataset.action ? 'action' : previous?.dataset.ui ? 'ui' : undefined
  const replacement = focusKind && `[data-${focusKind}="${previous!.dataset[focusKind]}"]${previous!.dataset.id ? `[data-id="${previous!.dataset.id}"]` : ''}`
  if (root.dataset.session !== currentRoute) {
    header.innerHTML = topbar(snapshot, false)
    root.dataset.session = currentRoute
    paintSoundButton()
    paintFullscreenButton()
    paintPauseButton(snapshot)
  }
  root.dataset.phase = snapshot.phase
  const invite = snapshot.you.role === 'host' && snapshot.phase === 'lobby' ? inviteUrl(snapshot.code) : null
  root.innerHTML = roomView(snapshot, invite)
  const isShow = root.firstElementChild?.classList.contains('gh-screen') ?? false
  paintShowTheme(isShow)
  lastFrame = frame
  if (phaseChanged && snapshot.you.role === 'host') ChannelGlitchTransition()
  if (snapshot.you.role === 'player' && (phaseChanged || wasShow !== isShow)) {
    root.scrollTop = 0
    window.scrollTo(0, 0)
  }
  if (gallery) {
    const nextGallery = root.querySelector<HTMLElement>('.selectable-gallery')
    if (nextGallery && nextGallery.dataset.matchMode === gallery.dataset.matchMode) nextGallery.scrollTop = galleryOffset
  }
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

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
let progressMotion: Animation | undefined

function roomFeedback(previous: Snapshot | null, next: Snapshot) {
  const changedBeat = !previous || previous.code !== next.code || previous.phase !== next.phase
    || previous.round?.id !== next.round?.id || previous.round?.step !== next.round?.step
    || previous.round?.cue?.id !== next.round?.cue?.id
  const recorded = next.you.role === 'player' && (
    (next.phase === 'draw' && next.you.submitted && !previous?.you.submitted)
    || (next.phase === 'vote' && next.you.voted && !previous?.you.voted)
    || (next.phase === 'whoVote' && next.round?.who?.ownVote && !previous?.round?.who?.ownVote)
    || (next.phase === 'trap' && next.you.tapped && !previous?.you.tapped)
    || (next.phase === 'play' && next.you.answered && !previous?.you.answered)
  )
  if (changedBeat || recorded) root.firstElementChild?.setAttribute('data-beat', '')
  if (changedBeat || !previous || next.you.role !== 'host' || reducedMotion.matches) return
  if (progress(next) > progress(previous)) {
    progressMotion?.cancel()
    progressMotion = root.querySelector('[data-progress]')?.animate(
      [{ scale: 1.15, backgroundColor: '#e5fa73' }, { scale: 1, backgroundColor: 'transparent' }],
      { duration: 330, easing: 'cubic-bezier(.16, 1, .3, 1)' },
    )
  }
  if (next.phase === 'lobby') {
    for (const player of next.players) {
      const before = previous.players.find(({ id }) => id === player.id)
      if (!before || (player.ready && !before.ready)) document.getElementById(`roster-${player.id}`)?.setAttribute('data-arrival', '')
    }
  }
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
  if (!qrCache.has(link)) qrCache.set(link, QRCode.toDataURL(link, { margin: 4, width: 440, color: { dark: showColors.ink, light: showColors.ghost } }))
  qrCache.get(link)!.then((src) => {
    if (!container.isConnected) return
    const img = new Image()
    img.alt = t('Escanea este QR para abrir la sala', 'Scan this QR code to open the room')
    img.width = img.height = 440
    img.src = src
    container.append(img)
  }).catch(() => { container.textContent = t('También puedes entrar con el código.', 'You can also join with the room code.') })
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
  const round = state?.round
  const sumo = state?.phase === 'live' && round?.game === 'sumo' && round.startedAt !== undefined
  const duration = sumo ? liveDuration(round.game) : Infinity
  const end = sumo ? round.startedAt! + LIVE_COUNTDOWN_MS + duration : round?.endsAt
  if (!clock || !end) return
  const remaining = end - (round?.pausedAt ?? Date.now() + clockOffset)
  const seconds = Math.max(0, Math.ceil(Math.min(remaining, duration) / 1000))
  const text = `${seconds} s`
  if (clock.textContent !== text) clock.textContent = text
  clock.classList.toggle('urgent', seconds <= 5 && (clock.classList.contains('gh-timer') || ['draw', 'clues', 'vote', 'play', 'whoVote'].includes(state!.phase)))
  const tick = `${state!.round!.id}:${state!.phase}:${state!.round!.step ?? ''}:${seconds}`
  if (state!.round?.pausedAt === undefined && state!.you.role === 'host' && seconds > 0 && seconds <= 3 && tick !== lastTick && ['intro', 'draw', 'clues', 'vote', 'play', 'whoVote'].includes(state!.phase)) {
    lastTick = tick
    sfx('tick')
  }
}

// ——— Sonido de la tele ———

function trackFor(snapshot: Snapshot, now = snapshot.serverTime): Track | null {
  if (snapshot.matchMode === 'brindis') {
    if (snapshot.phase === 'result') return null
    if (snapshot.phase === 'finished') return 'finale'
    const rush = snapshot.phase === 'play' && snapshot.round?.data?.kind === 'hot' && now - snapshot.round.startedAt! >= BRINDIS_RUSH_MS
    return rush ? 'brindisRush' : 'brindis'
  }
  switch (snapshot.phase) {
    case 'lobby': return 'lobby'
    case 'finished': return 'finale'
    case 'result': case 'whoReveal': return 'results'
    case 'live': return 'action'
    case 'intro': return gameMode(snapshot.round!.game) === 'live' ? 'action' : 'think'
    default: return 'think'
  }
}

const PHASE_CUES: Partial<Record<Phase, Effect>> = { intro: 'reveal', show: 'reveal', reveal: 'reveal', play: 'go', draw: 'go', clues: 'go', trap: 'go', vote: 'go', result: 'tally', whoVote: 'go', whoReveal: 'tally', finished: 'fanfare' }
const progress = (snapshot: Snapshot) => (snapshot.round?.answered ?? 0) + (snapshot.round?.voteCount ?? 0) + (snapshot.round?.drawingCount ?? 0) + (snapshot.round?.who?.answered ?? 0)

/** Elige la música y los efectos comparando el estado anterior de la sala con el nuevo. */
function soundCues(previous: Snapshot | null, next: Snapshot) {
  music(next.round?.pausedAt === undefined ? trackFor(next) : null)
  if (!previous || previous.code !== next.code) return
  if (previous.phase !== next.phase || previous.round?.id !== next.round?.id || previous.round?.step !== next.round?.step) {
    if (next.matchMode === 'brindis' && next.phase === 'result') {
      sfx('toast')
      return
    }
    const cue = PHASE_CUES[next.phase]
    if (cue) sfx(cue)
    return
  }
  const before = previous.round?.data
  const after = next.round?.data
  if (next.phase === 'play' && after?.kind === 'hot' && before?.kind === 'hot' && after.holder !== before.holder) sfx('dash')
  if (next.phase === 'play' && after?.kind === 'cursed' && before?.kind === 'cursed' && after.count !== before.count) sfx(after.collision ? 'bump' : 'pop')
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
  const label = status === 'off' ? t('Sin sonido', 'Muted') : status === 'locked' ? t('Activar sonido', 'Enable sound') : t('Sonido', 'Sound')
  button.setAttribute('aria-pressed', String(status === 'on'))
  button.setAttribute('aria-label', status === 'on' ? t('Sonido activado. Tocar para silenciar.', 'Sound on. Tap to mute.') : label)
  button.innerHTML = `${showIcon(status === 'off' ? 'mute' : 'sound')} <span>${label}</span>`
}
onSoundChange(paintSoundButton)

function paintFullscreenButton() {
  const button = header.querySelector<HTMLButtonElement>('[data-ui="fullscreen"]')
  if (!button) return
  const active = Boolean(document.fullscreenElement)
  const label = active ? t('Salir de pantalla completa', 'Exit fullscreen') : t('Pantalla completa', 'Fullscreen')
  button.setAttribute('aria-label', label)
  button.innerHTML = `${showIcon(active ? 'exitFull' : 'full')} <span>${label}</span>`
}
document.addEventListener('fullscreenchange', paintFullscreenButton)

function usesAdaptiveController(snapshot: Snapshot | null) {
  const game = snapshot?.round?.game
  return game === 'sumo' || game === 'higher' || game === 'bluff'
}

function paintPauseButton(snapshot: Snapshot) {
  const button = header.querySelector<HTMLButtonElement>('[data-action="pause"]')
  if (!button) return
  const paused = snapshot.round?.pausedAt !== undefined
  button.hidden = !snapshot.round
  const label = paused ? t('Reanudar', 'Resume') : t('Pausa', 'Pause')
  button.setAttribute('aria-label', label)
  button.innerHTML = `${showIcon(paused ? 'play' : 'pause')} <span>${label}</span>`
}

async function toggleFullscreen() {
  const player = document.body.dataset.view === 'jugar'
  const touch = matchMedia('(pointer: coarse)').matches
  const route = currentRoute
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    showNotice(player && touch && !usesAdaptiveController(state) ? 'La pantalla completa no está disponible aquí. Gira el teléfono para jugar en horizontal.' : 'Puedes usar el modo de pantalla completa de tu navegador.')
    return
  }
  if (!player) return
  if (route !== currentRoute) {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {})
    return
  }
  if (touch && !usesAdaptiveController(state)) {
    const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: 'landscape') => Promise<void> }
    await orientation?.lock?.('landscape').catch(() => {})
  }
}

/** El audio solo arranca tras un gesto: la tele lo habilita con su primer toque o tecla. */
for (const type of ['pointerdown', 'keydown'] as const) {
  document.addEventListener(type, () => {
    soundWasLocked = soundState() === 'locked'
    if (document.body.dataset.view === 'tele' || document.body.dataset.view === 'inicio') unlock()
  }, { capture: true })
}

async function openRoom(button: HTMLButtonElement, code?: string, name?: string) {
  if (!code && creatingRoom) return
  if (!code) creatingRoom = true
  button.disabled = true
  const from = currentRoute
  try {
    const session = await enterRoom(code, name)
    if (from === currentRoute) remember(session)
  } catch (error) {
    if (from === currentRoute) showNotice((error as Error).message)
  } finally {
    if (!code) creatingRoom = false
    button.disabled = false
  }
}

function releaseButton() {
  clearTimeout(pendingTimer)
  if (pendingButton) {
    pendingButton.disabled = false
    pendingButton.classList.remove('is-pending')
  }
  pendingButton = undefined
}

function sendAction(button: HTMLButtonElement, type = button.dataset.action!) {
  if (!state || pendingButton) return
  const roundId = state.round?.id ?? ''
  const playerId = button.dataset.id ?? ''
  let action: Action
  switch (type) {
    case 'start': case 'again': case 'lobby': action = { type }; break
    case 'pause': action = { type, roundId, paused: state.round?.pausedAt === undefined }; break
    case 'playlist': action = { type, playlist: playerId as Playlist }; break
    case 'matchMode': action = { type, mode: playerId as MatchMode }; break
    case 'selection': {
      const game = playerId as Game
      const selected = state.playlist === 'custom' ? state.selection ?? [] : state.playlist === 'party' ? [] : [state.playlist]
      action = { type, games: selected.includes(game) ? selected.filter((id) => id !== game) : [...selected, game] }
      break
    }
    case 'bots': {
      const form = button.closest('.bot-settings')!
      action = { type, count: Number(form.querySelector<HTMLSelectElement>('[data-bot-count]')!.value),
        difficulty: form.querySelector<HTMLSelectElement>('[data-bot-level]')!.value as BotLevel }
      break
    }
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
    case 'launch': case 'skip': case 'next': case 'passBrindis': action = { type, roundId }; break
    case 'vote': case 'whoVote': action = { type, roundId, playerId }; break
    case 'tap': action = { type, roundId, cueId: state.round!.cue!.id }; break
    case 'answer': {
      const kind = state.round?.data?.kind
      action = { type, roundId, step: state.round?.step ?? 0, value: kind === 'bluff' || kind === 'hot' ? playerId : Number(playerId) }
      break
    }
    case 'definition': {
      if (state.phase !== 'play' || state.you.answered || state.round?.data?.kind !== 'bluff' || state.round.data.stage !== 'write') return
      const field = button.form?.querySelector<HTMLTextAreaElement>('#bluff-text')
      if (!field) return
      const value = field.value.trim()
      const length = [...value.replace(/\s+/gu, ' ')].length
      if (length < 3 || length > 90) {
        field.setCustomValidity(t('Escribe una definición de 3 a 90 caracteres.', 'Enter a definition of 3 to 90 characters.'))
        field.reportValidity()
        return
      }
      action = { type: 'answer', roundId, step: state.round.step ?? 0, value }
      break
    }
    case 'draw': if (!draft?.strokes.length) return; action = { type, roundId, strokes: draft.strokes }; break
    default: return
  }
  if (live?.send(action)) {
    if (type === 'definition' || button.classList.contains('gh-step-choice')) {
      button.classList.add('is-pending')
      if (typeof navigator.vibrate === 'function') navigator.vibrate(30)
    }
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
  if (control) mountPad(control, roundId, (input) => Boolean(live?.send(input)), () => state?.round?.pausedAt !== undefined)
}

document.addEventListener('pointerdown', (event) => {
  const target = (event.target as Element).closest<HTMLButtonElement>('[data-press]')
  if (!target || target.disabled || !state || state.round?.pausedAt !== undefined) return
  event.preventDefault()
  handlePress(target.dataset.press!, target.dataset.id, state, submitAnswer, Date.now() + clockOffset, root)
})

document.addEventListener('keydown', (event) => {
  if (!state || state.you.role !== 'player' || state.phase !== 'play' || state.round?.pausedAt !== undefined || event.repeat) return
  const kind = state.round?.data?.kind
  const now = Date.now() + clockOffset
  if (kind === 'turbo' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault()
    handlePress('turbo', event.key === 'ArrowLeft' ? '0' : '1', state, submitAnswer, now, root)
  }
  if (kind === 'clock' && (event.code === 'Space' || event.key === 'Enter') && root.querySelector('[data-press="clock"]')) {
    if (event.target instanceof Element && event.target.closest('button:not([data-press]), a, input, textarea, select')) return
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
    case 'language': {
      const form = root.querySelector<HTMLFormElement>('#join-form')
      const fields = form ? new FormData(form) : undefined
      const definition = root.querySelector<HTMLTextAreaElement>('#bluff-text')?.value
      changeLanguage()
      paintPageLanguage()
      reconnectStatus((network.dataset.status as 'connecting' | 'live' | 'retrying') ?? 'live')
      if (!notice.hidden && notice.dataset.message) notice.textContent = noticeCopy(notice.dataset.message)
      header.innerHTML = topbar(state, document.body.dataset.view === 'inicio')
      paintSoundButton()
      paintFullscreenButton()
      if (state) {
        lastFrame = ''
        renderRoom(state)
      } else if (form && fields) {
        root.innerHTML = joinForm(String(fields.get('code') ?? ''))
        root.querySelector<HTMLInputElement>('#nickname')!.value = String(fields.get('name') ?? '')
      } else {
        const filter = root.querySelector<HTMLElement>('[data-ui="game-filter"][aria-pressed="true"]')?.dataset.id
        if (document.body.dataset.view === 'inicio') renderHome(filter)
        else root.innerHTML = waiting()
      }
      if (definition !== undefined) {
        const textarea = root.querySelector<HTMLTextAreaElement>('#bluff-text')
        if (textarea) textarea.value = definition
      }
      document.querySelector<HTMLElement>('[data-ui="language"]')?.focus()
      break
    }
    case 'create': void openRoom(target as HTMLButtonElement); break
    case 'help': {
      const section = document.getElementById(target.dataset.id ?? 'como')
      section?.focus({ preventScroll: true })
      section?.scrollIntoView({ block: 'start' })
      break
    }
    case 'game-filter': filterLandingGames(root, target.dataset.id ?? 'all'); break
    case 'copy': if (state) void copyInvite(state.code); break
    case 'reaction':
      previewReaction(target, (kind) => {
        showReactionSticker(root, kind)
        root.dispatchEvent(new CustomEvent('ghosthouse:reaction', { detail: kind, bubbles: true }))
      })
      break
    case 'sound':
      if (soundWasLocked) unlock()
      else setSound(soundState() === 'off')
      soundWasLocked = false
      paintSoundButton()
      break
    case 'fullscreen': void toggleFullscreen(); break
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
  if (event.target instanceof HTMLFormElement && event.target.id === 'bluff-form') {
    event.preventDefault()
    const button = event.submitter ?? event.target.querySelector('button[type="submit"]')
    if (button instanceof HTMLButtonElement) sendAction(button, 'definition')
    return
  }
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

document.addEventListener('input', (event) => {
  if (event.target instanceof HTMLTextAreaElement && event.target.id === 'bluff-text') event.target.setCustomValidity('')
})

window.addEventListener('hashchange', navigate)
window.setInterval(() => {
  updateClock()
  const now = state?.round?.pausedAt ?? Date.now() + clockOffset
  tick(state, root, (value) => sendAnswer(value), now)
  if (state?.you.role === 'host' && state.phase === 'play' && state.round?.pausedAt === undefined && state.round?.data?.kind === 'hot') music(trackFor(state, now))
}, 100)
paintPageLanguage()
navigate()
