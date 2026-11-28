import {
  EXTRAS, GAMES, GAME_KEYS, HATS, INK, LIVE_COUNTDOWN_MS, LIVE_GRACE_MS, MAX_PLAYERS, PARTY_ROUNDS, POINT_LIMIT, STROKE_LIMIT, gameMode, liveDuration, minimumPlayers,
  type Game, type Phase, type Playlist, type Role, type RoundView, type Snapshot, type Stroke,
} from '../shared/protocol.ts'
import { shuffle } from './content.ts'
import { STEP_GAMES, type Answers, type StepGame } from './minigames.ts'

const PROMPTS = [
  'Un fantasma haciendo fila en el banco', 'Una tostadora que quiere ser DJ',
  'Un pulpo intentando ponerse una chamarra', 'Un cactus en una cita a ciegas',
  'Un dinosaurio huyendo de una abeja', 'Una tortuga tarde al trabajo',
  'Un elote en una montaña rusa', 'Una vaquita tomando el sol en la Luna',
  'Una rana vendiendo zapatos', 'Un perro que dirige una orquesta',
]
const WORDS = [
  ['boda', 'graduación'], ['metro', 'autobús'], ['helado', 'malteada'], ['volcán', 'montaña'],
  ['biblioteca', 'librería'], ['sombrero', 'casco'], ['mago', 'payaso'], ['río', 'canal'],
]
const TARGETS = ['Loro', 'Mariposa', 'Murciélago', 'Búho', 'Libélula', 'Colibrí', 'Pato', 'Abeja']
const DECOYS = ['Cocodrilo', 'Gato', 'Delfín', 'Cangrejo', 'Caracol', 'Tortuga', 'Tigre', 'Pulpo']
const CUE_MS = 2300
const INTRO_MS = 8_000
const RESULT_MS = 10_000
/** Puntos máximos que reparte una ronda por persona. */
const ROUND_POINTS = 100
export const IDLE_MS = 6 * 60 * 60 * 1000

/** `hat` y `extra` son opcionales para leer salas guardadas antes del ropero. */
type Player = { id: string; name: string; color: number; score: number; token: string; ready?: boolean; hat?: number; extra?: number }
export type Member = { role: Role; id?: string }
type Round = {
  id: string
  game: Game
  endsAt: number | null
  prompt?: string
  drawings: Record<string, Stroke[]>
  votes: Record<string, string>
  spyId?: string
  words?: string[]
  clueOrder?: string[]
  cues?: { label: string; target: boolean }[]
  cueId: number
  taps: Record<string, number[]>
  /** Minijuegos por pasos y en vivo. */
  step?: number
  data?: unknown
  answers?: Answers[]
  totals?: Record<string, number>
  stepPoints?: Record<string, number>
  phaseStartedAt?: number
  livePoints?: Record<string, number>
  result?: NonNullable<RoundView['result']>
}
export type Room = {
  code: string; hostToken: string; players: Player[]; phase: Phase; order: Game[];
  roundIndex: number; round: Round | null; matches: number; expiresAt: number;
  playlist?: Playlist;
}

export function createRoom(code: string, now: number): Room {
  return { code, hostToken: crypto.randomUUID(), players: [], phase: 'lobby', playlist: 'party', order: [], roundIndex: 0, round: null, matches: 0, expiresAt: now + IDLE_MS }
}

export function joinRoom(room: Room, name: string): Player | string {
  if (room.phase !== 'lobby') return 'La partida ya empezó. Puedes entrar cuando vuelvan al lobby.'
  if (room.players.length >= MAX_PLAYERS) return 'Esta sala ya tiene ocho jugadores.'
  if (room.players.some((player) => player.name.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'))) return 'Ese apodo ya está en la sala. Prueba otro.'
  const color = Array.from({ length: MAX_PLAYERS }, (_, index) => index).find((index) => room.players.every((player) => player.color !== index))!
  // Cada fantasma llega con un gorro distinto según su color; luego puede cambiarlo.
  const player = { id: crypto.randomUUID(), token: crypto.randomUUID(), name, color, score: 0, hat: 1 + (color % (HATS.length - 1)), extra: 0 }
  room.players.push(player)
  return player
}

export function authenticate(room: Room, token: unknown): Member | undefined {
  if (typeof token !== 'string' || token.length !== 36) return
  if (room.hostToken === token) return { role: 'host' }
  const player = room.players.find((entry) => entry.token === token)
  if (player) return { role: 'player', id: player.id }
}

const ids = (room: Room) => room.players.map(({ id }) => id)
const stepGame = (round: Round): StepGame<unknown> | undefined => STEP_GAMES[round.game]

function prepareRound(room: Room, now: number) {
  const game = room.order[room.roundIndex]
  const round: Round = { id: crypto.randomUUID(), game, endsAt: now + INTRO_MS, drawings: {}, votes: {}, cueId: 0, taps: {} }
  if (game === 'draw') round.prompt = shuffle(PROMPTS)[0]
  if (game === 'spy') {
    round.clueOrder = shuffle(room.players.map(({ id }) => id))
    round.spyId = shuffle(round.clueOrder)[0]
    round.words = shuffle(shuffle(WORDS)[0])
  }
  if (game === 'trap') {
    round.cues = shuffle([
      ...shuffle(TARGETS).slice(0, 4).map((label) => ({ label, target: true })),
      ...shuffle(DECOYS).slice(0, 4).map((label) => ({ label, target: false })),
    ])
  }
  const module = stepGame(round)
  if (module) {
    round.data = module.prepare(ids(room))
    round.step = 0
    round.answers = []
    round.totals = Object.fromEntries(ids(room).map((id) => [id, 0]))
  }
  room.round = round
  room.phase = 'intro'
}

function begin(room: Room, round: Round, now: number) {
  if (stepGame(round)) { enterStep(room, round, 0, now); return }
  if (gameMode(round.game) === 'live') {
    room.phase = 'live'
    round.phaseStartedAt = now
    round.endsAt = now + LIVE_COUNTDOWN_MS + liveDuration(round.game) + LIVE_GRACE_MS
    return
  }
  room.phase = { draw: 'draw', spy: 'clues', trap: 'trap' }[round.game as 'draw' | 'spy' | 'trap'] as Phase
  round.endsAt = now + { draw: 45_000, spy: 60_000, trap: CUE_MS }[round.game as 'draw' | 'spy' | 'trap']
}

function enterStep(room: Room, round: Round, step: number, now: number) {
  const module = stepGame(round)!
  round.step = step
  round.answers![step] ??= {}
  delete round.stepPoints
  const { show } = module.timing(round.data, step)
  if (show > 0) {
    room.phase = 'show'
    round.phaseStartedAt = now
    round.endsAt = now + show
  } else startPlay(room, round, now)
}

function startPlay(room: Room, round: Round, now: number) {
  const module = stepGame(round)!
  module.enter?.(round.data, round.step!, round.answers!)
  room.phase = 'play'
  round.phaseStartedAt = now
  round.endsAt = now + module.timing(round.data, round.step!).play
}

function endPlay(room: Room, round: Round, now: number) {
  const module = stepGame(round)!
  const step = round.step!
  const earned = module.score(round.data, step, round.answers!, ids(room))
  round.stepPoints = Object.fromEntries(ids(room).map((id) => [id, earned[id] ?? 0]))
  for (const id of ids(room)) round.totals![id] = (round.totals![id] ?? 0) + round.stepPoints[id]
  const { reveal } = module.timing(round.data, step)
  if (reveal > 0) {
    room.phase = 'reveal'
    round.phaseStartedAt = now
    round.endsAt = now + reveal
  } else nextStep(room, round, now)
}

function nextStep(room: Room, round: Round, now: number) {
  const module = stepGame(round)!
  if (round.step! + 1 < module.steps(round.data)) enterStep(room, round, round.step! + 1, now)
  else finish(room, round, now)
}

function finish(room: Room, round: Round, now: number) {
  const points: Record<string, number> = Object.fromEntries(room.players.map(({ id }) => [id, 0]))
  const votes: Record<string, number> = {}
  for (const id of Object.values(round.votes)) votes[id] = (votes[id] ?? 0) + 1

  if (round.game === 'draw') {
    for (const id of Object.keys(round.drawings)) {
      points[id] = room.players.length === 2 ? ROUND_POINTS : Math.round(ROUND_POINTS * (votes[id] ?? 0) / (room.players.length - 1))
    }
  }
  if (round.game === 'spy' && round.spyId) {
    const highest = Math.max(0, ...Object.values(votes))
    const leaders = Object.keys(votes).filter((id) => votes[id] === highest)
    if (leaders.length === 1 && leaders[0] === round.spyId) {
      for (const [voterId, targetId] of Object.entries(round.votes)) if (targetId === round.spyId) points[voterId] = ROUND_POINTS
    } else {
      points[round.spyId] = ROUND_POINTS
    }
  }
  if (round.game === 'trap') {
    for (const { id } of room.players) {
      const net = (round.taps[id] ?? []).reduce((score, cue) => score + (round.cues![cue].target ? 1 : -1), 0)
      points[id] = Math.round(ROUND_POINTS * Math.max(0, net) / 4)
    }
  }
  if (round.totals) for (const id of Object.keys(points)) points[id] = round.totals[id] ?? 0
  if (gameMode(round.game) === 'live') for (const id of Object.keys(points)) points[id] = round.livePoints?.[id] ?? 0

  for (const player of room.players) player.score += points[player.id]
  const classicVotes = round.game === 'draw' || round.game === 'spy'
  round.result = { points, ...(classicVotes && { votes }), spyId: round.spyId, words: round.words }
  round.endsAt = now + RESULT_MS
  room.phase = 'result'
}

export function advanceTime(room: Room, now: number): boolean {
  const round = room.round
  if (!round?.endsAt || now < round.endsAt) return false
  advancePhase(room, round, now)
  return true
}

export function restoreRoundTimer(room: Room, now: number): boolean {
  if (!room.round || room.round.endsAt !== null) return false
  if (room.phase === 'intro') room.round.endsAt = now + INTRO_MS
  else if (room.phase === 'result') room.round.endsAt = now + RESULT_MS
  else return false
  return true
}

function advancePhase(room: Room, round: Round, now: number) {
  if (room.phase === 'intro') { begin(room, round, now); return }
  if (room.phase === 'result') {
    room.roundIndex++
    if (room.roundIndex < room.order.length) prepareRound(room, now)
    else { room.phase = 'finished'; room.round = null }
    return
  }
  if (room.phase === 'show') { startPlay(room, round, now); return }
  if (room.phase === 'play') { endPlay(room, round, now); return }
  if (room.phase === 'reveal') { nextStep(room, round, now); return }
  if (room.phase === 'live') { finish(room, round, now); return }
  if (room.phase === 'draw' || room.phase === 'clues') {
    if (room.phase === 'draw' && (room.players.length === 2 || Object.keys(round.drawings).length < 2)) {
      finish(room, round, now)
    } else {
      room.phase = 'vote'
      round.endsAt = now + 25_000
    }
    return
  }
  if (room.phase === 'trap' && round.cueId + 1 < round.cues!.length) {
    round.cueId++
    round.endsAt = now + CUE_MS
    return
  }
  finish(room, round, now)
}

function validStrokes(value: unknown): value is Stroke[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > STROKE_LIMIT) return false
  let count = 0
  for (const stroke of value) {
    if (!stroke || !Number.isInteger(stroke.color) || stroke.color < 0 || stroke.color >= INK.length || !Array.isArray(stroke.points) || !stroke.points.length) return false
    count += stroke.points.length
    if (count > POINT_LIMIT) return false
    for (const point of stroke.points) {
      if (!Array.isArray(point) || point.length !== 2 || !point.every((coordinate) => Number.isInteger(coordinate) && coordinate >= 0 && coordinate <= 1000)) return false
    }
  }
  return true
}

function canVote(round: Round, id: string) {
  return round.game === 'spy' || Object.keys(round.drawings).some((candidate) => candidate !== id)
}

function captain(room: Room, online: Set<string>) {
  return room.players.find(({ id }) => online.has(id))?.id
}

/** Party rápido: cinco minijuegos distintos al azar entre los que admiten a este grupo. */
export function partyOrder(count: number): Game[] {
  return shuffle(GAME_KEYS.filter((game) => count >= GAMES[game].minPlayers)).slice(0, PARTY_ROUNDS)
}

function startMatch(room: Room, now: number, online: Set<string>) {
  const playlist = room.playlist ?? 'party'
  const count = room.players.filter(({ id }) => online.has(id)).length
  const minimum = minimumPlayers(playlist)
  if (count < minimum) return `Se necesitan ${minimum} jugadores conectados para empezar.`
  if (room.players.some(({ id }) => !online.has(id))) return 'Espera a los jugadores desconectados o quítalos del lobby.'
  room.order = playlist === 'party' ? partyOrder(count) : [playlist]
  room.matches++
  room.roundIndex = 0
  for (const player of room.players) { player.score = 0; player.ready = false }
  prepareRound(room, now)
}

function validLivePoints(room: Room, value: unknown): Record<string, number> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const points: Record<string, number> = {}
  for (const { id } of room.players) {
    const entry = (value as Record<string, unknown>)[id] ?? 0
    if (!Number.isFinite(entry)) return
    points[id] = Math.round(Math.min(ROUND_POINTS, Math.max(0, entry as number)))
  }
  return points
}

/**
 * Aplica una acción. Devuelve un mensaje para la persona, `undefined` si cambió la sala,
 * o una cadena vacía si la acción llegó tarde y se ignora sin avisar.
 */
export function act(room: Room, member: Member, input: Record<string, unknown>, now: number, online: Set<string>): string | undefined {
  const { type, roundId, playerId } = input
  const round = room.round
  const id = member.id
  const canLead = member.role === 'host' || Boolean(id && id === captain(room, online))
  if (type === 'input') return ''
  if (type === 'ready' && room.phase === 'lobby' && id && typeof input.ready === 'boolean') {
    const player = room.players.find((entry) => entry.id === id)
    if (player) { player.ready = input.ready; return }
  }
  if (type === 'look' && id && (room.phase === 'lobby' || room.phase === 'finished')) {
    const player = room.players.find((entry) => entry.id === id)
    const { hat, extra } = input
    const valid = (value: unknown, length: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < length
    if (!player || !valid(hat, HATS.length) || !valid(extra, EXTRAS.length)) return 'Ese accesorio no existe.'
    if (player.hat === hat && player.extra === extra) return ''
    player.hat = hat
    player.extra = extra
    return
  }
  if (type === 'liveResult') {
    if (member.role !== 'host' || room.phase !== 'live' || !round || roundId !== round.id) return ''
    const points = validLivePoints(room, input.points)
    if (!points) return 'Resultado inválido.'
    round.livePoints = points
    finish(room, round, now)
    return
  }
  if (canLead) {
    if (type === 'start' && room.phase === 'lobby') return startMatch(room, now, online)
    if (type === 'playlist' && room.phase === 'lobby') {
      const playlist = input.playlist
      if (playlist !== 'party' && !GAME_KEYS.some((game) => game === playlist)) return 'Elige un minijuego disponible.'
      room.playlist = playlist as Playlist
      return
    }
    if (type === 'remove' && room.phase === 'lobby') {
      if (typeof playerId !== 'string' || !room.players.some(({ id }) => id === playerId)) return 'Ese jugador ya salió.'
      if (member.role !== 'host' && online.has(playerId)) return 'Solo la pantalla grande puede quitar a un jugador conectado.'
      room.players = room.players.filter(({ id }) => id !== playerId)
      return
    }
    if (type === 'again' && room.phase === 'finished') return startMatch(room, now, online)
    if (type === 'lobby' && room.phase === 'finished') {
      room.phase = 'lobby'
      room.round = null
      for (const player of room.players) { player.score = 0; player.ready = false }
      return
    }
    if (round && roundId === round.id) {
      if (type === 'launch' && room.phase === 'intro') { advancePhase(room, round, now); return }
      if (type === 'skip' && room.phase === 'clues') { advancePhase(room, round, now); return }
      if (type === 'next' && (room.phase === 'result' || room.phase === 'reveal')) { advancePhase(room, round, now); return }
    }
  }

  if (id && round && roundId === round.id && room.players.some((player) => player.id === id)) {
    if (type === 'answer') {
      const module = stepGame(round)
      const step = round.step
      if (!module || room.phase !== 'play' || step === undefined || input.step !== step) return ''
      const answers = round.answers![step]
      const accepted = module.accept(round.data, step, input.value, { id, now, startedAt: round.phaseStartedAt!, previous: answers[id] })
      if (typeof accepted === 'string') return accepted
      if (accepted.value === answers[id]) return ''
      answers[id] = accepted.value
      const present = room.players.filter((player) => online.has(player.id))
      if (module.waitAll && present.every((player) => answers[player.id] !== undefined)) endPlay(room, round, now)
      return
    }
    if (type === 'draw' && room.phase === 'draw') {
      if (round.drawings[id]) return 'Ya enviaste tu dibujo.'
      if (!validStrokes(input.strokes)) return 'Haz al menos un trazo y respeta el límite del lienzo.'
      round.drawings[id] = input.strokes.map(({ color, points }) => ({ color, points }))
      if (Object.keys(round.drawings).length === room.players.length) advancePhase(room, round, now)
      return
    }
    if (type === 'vote' && room.phase === 'vote') {
      if (round.votes[id]) return 'Ya registramos tu voto.'
      if (typeof playerId !== 'string' || id === playerId || !room.players.some((player) => player.id === playerId) || (round.game === 'draw' && !round.drawings[playerId])) return 'Elige otra opción para votar.'
      round.votes[id] = playerId
      if (room.players.filter((player) => canVote(round, player.id)).every((player) => round.votes[player.id])) finish(room, round, now)
      return
    }
    if (type === 'tap' && room.phase === 'trap' && input.cueId === round.cueId) {
      const taps = round.taps[id] ??= []
      if (taps.includes(round.cueId)) return 'Ya tocaste para este animal.'
      taps.push(round.cueId)
      return
    }
  }
  if (type === 'answer') return ''
  return 'Esa acción ya no está disponible.'
}

export function snapshot(room: Room, member: Member, online: Set<string>, now: number): Snapshot {
  const { id, role } = member
  const { round, phase } = room
  const captainId = captain(room, online)
  const state: Snapshot = {
    type: 'state', serverTime: now, code: room.code, phase, playlist: room.playlist ?? 'party', captainId, round: null,
    you: { role, id, canLead: role === 'host' || Boolean(id && id === captainId) },
    players: room.players.map((player) => ({ id: player.id, name: player.name, color: player.color, score: player.score, online: online.has(player.id), ready: Boolean(player.ready), hat: player.hat ?? 0, extra: player.extra ?? 0 })),
  }
  if (!round) return state

  const view: RoundView = { id: round.id, game: round.game, number: room.roundIndex + 1, total: room.order.length, endsAt: round.endsAt }
  if (round.game === 'draw') {
    if (phase === 'draw' || phase === 'vote' || phase === 'result') view.prompt = round.prompt
    if (phase === 'draw') view.drawingCount = Object.keys(round.drawings).length
    if (phase === 'vote' || phase === 'result') view.drawings = Object.entries(round.drawings).map(([playerId, strokes]) => ({ playerId, strokes }))
  }
  if (round.game === 'spy' && phase === 'clues') view.clueOrder = round.clueOrder
  if (round.game === 'spy' && (phase === 'clues' || phase === 'vote') && id) state.you.word = round.words![id === round.spyId ? 1 : 0]
  if (phase === 'vote') {
    view.voteCount = Object.keys(round.votes).length
    view.eligible = room.players.filter((player) => canVote(round, player.id)).length
  }
  if (phase === 'trap') view.cue = { id: round.cueId, label: round.cues![round.cueId].label, total: round.cues!.length }
  const module = stepGame(round)
  if (module && (phase === 'show' || phase === 'play' || phase === 'reveal')) {
    const step = round.step!
    const answers = round.answers![step] ?? {}
    view.step = step
    view.steps = module.steps(round.data)
    view.startedAt = round.phaseStartedAt
    view.data = module.view(round.data, step, phase, round.answers!, id, role === 'host')
    view.expected = room.players.filter((player) => online.has(player.id)).length
    view.answered = room.players.filter((player) => online.has(player.id) && answers[player.id] !== undefined).length
    if (phase === 'reveal') view.stepPoints = round.stepPoints
    if (id) {
      state.you.answered = answers[id] !== undefined
      state.you.answer = answers[id]
    }
  }
  if (phase === 'live') view.startedAt = round.phaseStartedAt
  if (phase === 'result') view.result = round.result
  if (id) {
    state.you.submitted = Boolean(round.drawings[id])
    state.you.voted = round.votes[id]
    state.you.tapped = round.taps[id]?.includes(round.cueId)
  }
  state.round = view
  return state
}
