import { LIVE_COUNTDOWN_MS, liveDuration, type BotLevel, type Game, type LiveInput, type PlayerView, type Snapshot } from '../shared/protocol.ts'
import { GHOST_ASPECT, GHOST_BODY_SPAN, ghostImage, type Mood } from './ghost.ts'
import { sfx } from './sound.ts'
import { t as gameText } from './i18n.ts'
import { PLAYER_INK, avatar, escape } from './ui.ts'
import type { PartyBody, PartyGame } from './live-party-core.ts'
import { partyGamesA, TILE_JUMP } from './live-party-a.ts'
import { partyGamesB } from './live-party-b.ts'
import { SUMO_CAMERA, TILES_CAMERA, type DioramaCamera } from './live-diorama.ts'
import { drawVinylGhost, type VinylMood } from './live-ghost.ts'
import { drawSumoScene, sumoAvatar, sumoAvatarImage, sumoEffectImage } from './live-sumo-scene.ts'
import { showColors } from '../tailwind.config.ts'

/**
 * Juegos en vivo: cada teléfono manda su joystick, el servidor lo reenvía a la tele y la tele
 * corre la física. Al terminar, la tele reporta los puntos de la ronda.
 */
const W = 1600
const H = 900
const ACCEL = 1900
const FRICTION = 3
const DASH = 950
const DASH_COOLDOWN = 1200
const SUMO = { cx: W / 2, cy: H / 2, radius: 400, body: 42, respawn: 2000, ghost: 1200, credit: 3000 }
const PAINT = { cols: 40, rows: 22, body: 32 }

type Input = { x: number; y: number; b: number; at: number }
/** Si un teléfono deja de mandar señal, su ficha se detiene. */
const STALE_MS = 1500
type Body = {
  id: string; name: string; color: number; index: number; hat: number; extra: number
  x: number; y: number; vx: number; vy: number; r: number
  /** Hacia dónde mira el fantasma (1 derecha, -1 izquierda) y hasta cuándo festeja. */
  facing: number; cheerUntil: number
  lastB: number; dashAt: number
  hitAt?: number; paintAt?: number
  bot?: BotLevel; goal?: { x: number; y: number; until: number }
  outAt?: number; ghostUntil?: number; lastHit?: { by: string; at: number }
  kos: number; falls: number
}
type Effect = { kind: 'impact' | 'paint' | 'fall' | 'return'; x: number; y: number; at: number; color: string }
type Sim = {
  roundId: string; game: Game; start: number; duration: number; serverStart: number; pausedAt?: number
  bodies: Body[]; grid: Int8Array; ended: boolean; reported: boolean; lastReport: number
  /** Último segundo de la cuenta regresiva que sonó. */
  cue: number
  /** Milisegundos de ronda que ya simuló la física (paso fijo). */
  simTime: number; drawnAt: number; legendAt: number
  canvas?: HTMLCanvasElement; legend?: HTMLElement | null
  effects: Effect[]; event?: { fallen: string; pusher?: string }
  shakeAt?: number; shake?: Animation
  party?: { game: PartyGame; bodies: PartyBody[]; botButtonAt: number[] }
  finalPoints?: Record<string, number>
  report: (points: Record<string, number>) => boolean
}

const inputs = new Map<string, Input>()
let sim: Sim | undefined
let frame = 0
let watchdog: ReturnType<typeof setInterval> | undefined
const STEP_MS = 1000 / 60
/** Tope de pasos por llamada para no congelar la tele al volver de segundo plano. */
const MAX_STEPS = 600
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const partyGames = { ...partyGamesA, ...partyGamesB }

export function onInput(message: { id: string; x: number; y: number; b: number }) {
  inputs.set(message.id, { x: message.x / 100, y: message.y / 100, b: message.b, at: Date.now() })
}

function spawn(game: Game, players: PlayerView[]): Body[] {
  return players.map((player, index) => {
    const angle = (index / players.length) * Math.PI * 2 - Math.PI / 2
    const body = { id: player.id, name: player.name, color: player.color, hat: player.hat, extra: player.extra, bot: player.bot, index, vx: 0, vy: 0, facing: index % 2 ? -1 : 1, cheerUntil: 0, lastB: inputs.get(player.id)?.b ?? 0, dashAt: -Infinity, kos: 0, falls: 0 }
    if (game === 'sumo') return { ...body, r: SUMO.body, x: SUMO.cx + Math.cos(angle) * SUMO.radius * 0.6, y: SUMO.cy + Math.sin(angle) * SUMO.radius * 0.6 }
    return { ...body, r: PAINT.body, x: W / 2 + Math.cos(angle) * 520, y: H / 2 + Math.sin(angle) * 300 }
  })
}

export function mountHost(canvas: HTMLCanvasElement, state: Snapshot, clockOffset: number, report: Sim['report']) {
  const round = state.round!
  if (sim?.roundId !== round.id) {
    sim = {
      roundId: round.id, game: round.game, start: round.startedAt! - clockOffset, serverStart: round.startedAt!, duration: liveDuration(round.game),
      bodies: spawn(round.game, state.players), grid: new Int8Array(PAINT.cols * PAINT.rows).fill(-1),
      ended: false, reported: false, lastReport: 0, cue: Infinity, simTime: 0, drawnAt: 0, legendAt: 0, effects: [], report,
    }
    const factory = partyGames[round.game]
    if (factory) {
      const bodies = sim.bodies.map((body): PartyBody => ({
        id: body.id, index: body.index, color: PLAYER_INK[body.color], x: body.x, y: body.y,
        vx: 0, vy: 0, r: body.r, active: true, moveX: 0, moveY: 0, button: false,
        cooldownUntil: 0, statusUntil: 0, jumpUntil: 0,
      }))
      let seed = parseInt(round.id.slice(0, 8), 16) || 1
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4294967296
      }
      const game = factory({ width: W, height: H, duration: sim.duration, bodies, random })
      for (const { index, x, y, r } of bodies) Object.assign(sim.bodies[index], { x, y, r })
      sim.party = { game, bodies, botButtonAt: bodies.map(() => 0) }
    }
  }
  sim.canvas = canvas
  sim.legend = document.getElementById('live-legend')
  sim.report = report
  syncLivePause(state)
  for (const body of sim.bodies) {
    const player = state.players.find(({ id }) => id === body.id)
    if (player) Object.assign(body, { name: player.name, hat: player.hat, extra: player.extra })
  }
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(loop)
  // Si la pestaña queda en segundo plano no hay cuadros: el vigilante avanza, dibuja y reporta igual.
  clearInterval(watchdog)
  watchdog = setInterval(() => {
    if (!sim) return
    const now = Date.now()
    advance(sim, now)
    if (now - sim.drawnAt > 400 && sim.canvas?.isConnected) paint(sim, now)
  }, 250)
}

export function syncLivePause(state: Snapshot) {
  if (!sim || sim.roundId !== state.round?.id) return
  const serverStart = state.round.startedAt!
  sim.start += serverStart - sim.serverStart
  sim.serverStart = serverStart
  sim.pausedAt = state.round.pausedAt === undefined ? undefined : sim.start + state.round.pausedAt - serverStart
}

export function stopLive() {
  cancelAnimationFrame(frame)
  clearInterval(watchdog)
  sim = undefined
  inputs.clear()
}

function loop() {
  if (!sim?.canvas?.isConnected) return
  const now = Date.now()
  advance(sim, now)
  paint(sim, now)
  frame = requestAnimationFrame(loop)
}

function advance(world: Sim, now: number) {
  const end = LIVE_COUNTDOWN_MS + world.duration
  const target = Math.min((world.pausedAt ?? now) - world.start, end)
  let steps = 0
  while (!world.ended && world.simTime + STEP_MS <= target && steps < MAX_STEPS) {
    world.simTime += STEP_MS
    if (world.simTime >= LIVE_COUNTDOWN_MS) update(world, STEP_MS / 1000, world.simTime)
    steps++
    if (world.party?.game.finished?.()) world.ended = true
  }
  if (steps === MAX_STEPS) world.simTime = Math.max(world.simTime, target)
  cueSounds(world)
  if (world.pausedAt === undefined && (world.ended || now - world.start >= end)) {
    if (!world.finalPoints) {
      world.finalPoints = points(world)
      sfx('whistle')
    }
    world.ended = true
    if (!world.reported || now - world.lastReport > 1500) {
      world.lastReport = now
      world.reported = world.report(world.finalPoints) || world.reported
    }
  }
}

/** Cuenta regresiva con sonido: tic en 3, 2 y 1, salida al empezar y tic en los últimos 5 s. */
function cueSounds(world: Sim) {
  const t = world.simTime
  const second = t < LIVE_COUNTDOWN_MS ? Math.ceil((LIVE_COUNTDOWN_MS - t) / 1000) : -Math.ceil((LIVE_COUNTDOWN_MS + world.duration - t) / 1000)
  if (second === world.cue) return
  const first = world.cue === Infinity
  world.cue = second
  if (first && t > LIVE_COUNTDOWN_MS + 1000) return
  if (second > 0) sfx('tick')
  else if (second === -Math.ceil(world.duration / 1000)) sfx('go')
  else if (second >= -5 && second < 0) sfx('tick')
}

function paint(world: Sim, now: number) {
  world.drawnAt = now
  draw(world, Math.max(world.simTime, Math.min((world.pausedAt ?? now) - world.start, LIVE_COUNTDOWN_MS)))
  if (now - world.legendAt > 300) { world.legendAt = now; legend(world) }
}

const BOT_DRIVE = {
  easy: { speed: .56, reach: 1_350, dash: 4_800, lead: 0.04 },
  normal: { speed: .81, reach: 820, dash: 2_800, lead: 0.13 },
  hard: { speed: 1, reach: 370, dash: 1_650, lead: 0.25 },
}

function botDrive(world: Sim, body: Body, t: number) {
  const skill = BOT_DRIVE[body.bot!]
  if (!body.goal || body.goal.until <= t) {
    let target: { x: number; y: number } = { x: W / 2, y: H / 2 }
    if (world.game === 'sumo') {
      const nearEdge = Math.hypot(body.x - SUMO.cx, body.y - SUMO.cy) > SUMO.radius * .76
      if (!nearEdge) {
        let closest = Infinity
        for (const rival of world.bodies) {
          if (rival === body || rival.outAt !== undefined) continue
          const distance = Math.hypot(rival.x - body.x, rival.y - body.y)
          if (distance < closest) {
            closest = distance
            target = { x: rival.x + rival.vx * skill.lead, y: rival.y + rival.vy * skill.lead }
          }
        }
        const radial = Math.hypot(target.x - SUMO.cx, target.y - SUMO.cy)
        if (radial > SUMO.radius * .82) {
          target = { x: SUMO.cx + (target.x - SUMO.cx) * SUMO.radius * .82 / radial, y: SUMO.cy + (target.y - SUMO.cy) * SUMO.radius * .82 / radial }
        }
      }
    } else {
      for (let attempt = 0; attempt < 10; attempt++) {
        const column = 2 + Math.floor(Math.random() * (PAINT.cols - 4))
        const row = 2 + Math.floor(Math.random() * (PAINT.rows - 4))
        if (world.grid[row * PAINT.cols + column] === body.index) continue
        target = { x: (column + .5) * W / PAINT.cols, y: (row + .5) * H / PAINT.rows }
        break
      }
    }
    body.goal = { ...target, until: t + skill.reach + body.index * 17 }
  }
  const dx = body.goal.x - body.x
  const dy = body.goal.y - body.y
  const distance = Math.hypot(dx, dy)
  const scale = skill.speed / Math.max(100, distance)
  const dash = t > LIVE_COUNTDOWN_MS + skill.dash && t - body.dashAt >= skill.dash
    && (world.game === 'sumo' ? distance > 75 && distance < 175 && Math.hypot(body.x - SUMO.cx, body.y - SUMO.cy) < 220 : distance > 190)
  return { x: dx * scale, y: dy * scale, b: body.lastB + Number(dash) }
}

function update(world: Sim, dt: number, t: number) {
  if (world.party) {
    updateParty(world, world.party, dt, t - LIVE_COUNTDOWN_MS)
    return
  }
  for (const body of world.bodies) {
    if (body.outAt !== undefined) {
      if (t - body.outAt >= SUMO.respawn) respawn(world, body, t)
      continue
    }
    const received = inputs.get(body.id)
    const input = body.bot ? botDrive(world, body, t)
      : received && Date.now() - received.at < STALE_MS ? received : { x: 0, y: 0, b: received?.b ?? body.lastB }
    const length = Math.hypot(input.x, input.y)
    const scale = length > 1 ? 1 / length : 1
    body.vx += input.x * scale * ACCEL * dt
    body.vy += input.y * scale * ACCEL * dt
    if (input.b !== body.lastB) {
      body.lastB = input.b
      if (t - body.dashAt >= DASH_COOLDOWN) {
        body.dashAt = t
        sfx('dash')
        const speed = Math.hypot(body.vx, body.vy)
        const [dx, dy] = length > 0.15 ? [input.x / length, input.y / length] : speed > 1 ? [body.vx / speed, body.vy / speed] : [0, -1]
        body.vx += dx * DASH
        body.vy += dy * DASH
      }
    }
    const damping = Math.exp(-FRICTION * dt)
    body.vx *= damping
    body.vy *= damping
    body.x += body.vx * dt
    body.y += body.vy * dt
    if (Math.abs(body.vx) > 40) body.facing = Math.sign(body.vx)
  }
  collide(world, t)
  if (world.game === 'sumo') {
    for (const body of world.bodies) {
      if (body.outAt !== undefined) continue
      if (Math.hypot(body.x - SUMO.cx, body.y - SUMO.cy) > SUMO.radius) {
        body.outAt = t
        body.falls++
        sfx('fall')
        const hit = body.lastHit
        const pusher = hit && hit.by !== body.id && t - hit.at <= SUMO.credit ? world.bodies.find(({ id }) => id === hit.by) : undefined
        if (pusher) { pusher.kos++; pusher.cheerUntil = t + 1200 }
        world.event = { fallen: body.name, pusher: pusher?.name }
        addEffect(world, { kind: 'fall', x: body.x, y: body.y, at: t, color: PLAYER_INK[body.color] })
        body.lastHit = undefined
      }
    }
  } else {
    for (const body of world.bodies) {
      if (body.x < body.r) { body.x = body.r; body.vx = Math.abs(body.vx) * 0.6 }
      if (body.x > W - body.r) { body.x = W - body.r; body.vx = -Math.abs(body.vx) * 0.6 }
      if (body.y < body.r) { body.y = body.r; body.vy = Math.abs(body.vy) * 0.6 }
      if (body.y > H - body.r) { body.y = H - body.r; body.vy = -Math.abs(body.vy) * 0.6 }
      paintUnder(world, body, t)
    }
  }
}

function updateParty(world: Sim, party: NonNullable<Sim['party']>, dt: number, time: number) {
  const now = Date.now()
  for (const body of party.bodies) {
    const player = world.bodies[body.index]
    if (player.bot) {
      const input = party.game.bot?.(body, time)
      const tuning = BOT_DRIVE[player.bot]
      body.moveX = (input?.x ?? 0) * tuning.speed
      body.moveY = (input?.y ?? 0) * tuning.speed
      body.button = Boolean(input?.button && time >= party.botButtonAt[body.index] && time >= body.cooldownUntil)
      if (body.button) party.botButtonAt[body.index] = time + tuning.dash / 3
    } else {
      const input = inputs.get(body.id)
      const fresh = input && now - input.at < STALE_MS
      body.moveX = fresh ? input.x : 0
      body.moveY = fresh ? input.y : 0
      body.button = Boolean(fresh && input.b !== player.lastB)
      if (input) player.lastB = input.b
    }
    const magnitude = Math.hypot(body.moveX, body.moveY)
    if (magnitude > 1) {
      body.moveX /= magnitude
      body.moveY /= magnitude
    }
  }
  const before = party.bodies.map(({ active, cooldownUntil }) => ({ active, cooldownUntil }))
  party.game.update(dt, time)
  for (const body of party.bodies) {
    const player = world.bodies[body.index]
    const previous = before[body.index]
    if (previous.active && !body.active) {
      player.outAt = time + LIVE_COUNTDOWN_MS
      sfx('fall')
    }
    if (body.button && body.cooldownUntil > previous.cooldownUntil) sfx('dash')
    if (body.statusUntil > time) player.ghostUntil = body.statusUntil + LIVE_COUNTDOWN_MS
    else player.ghostUntil = undefined
    if (Math.abs(body.vx) > 40) player.facing = Math.sign(body.vx)
    Object.assign(player, { x: body.x, y: body.y, r: body.r, vx: body.vx, vy: body.vy })
  }
}

function collide(world: Sim, t: number) {
  const active = world.bodies.filter((body) => body.outAt === undefined && !(body.ghostUntil && t < body.ghostUntil))
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i]
      const b = active[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distance = Math.hypot(dx, dy) || 0.01
      const overlap = a.r + b.r - distance
      if (overlap <= 0) continue
      const nx = dx / distance
      const ny = dy / distance
      a.x -= nx * overlap / 2
      a.y -= ny * overlap / 2
      b.x += nx * overlap / 2
      b.y += ny * overlap / 2
      const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (approach <= 0) continue
      const impulse = approach * 0.95 + 140
      if (approach > 260) {
        sfx('bump')
        a.hitAt = b.hitAt = t
        addEffect(world, { kind: 'impact', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, at: t, color: '#d2eb42' })
      }
      a.vx -= nx * impulse
      a.vy -= ny * impulse
      b.vx += nx * impulse
      b.vy += ny * impulse
      a.lastHit = { by: b.id, at: t }
      b.lastHit = { by: a.id, at: t }
    }
  }
}

function respawn(world: Sim, body: Body, t: number) {
  let best = { x: SUMO.cx, y: SUMO.cy, gap: -1 }
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = Math.random() * Math.PI * 2
    const distance = Math.random() * SUMO.radius * 0.45
    const x = SUMO.cx + Math.cos(angle) * distance
    const y = SUMO.cy + Math.sin(angle) * distance
    const gap = Math.min(Infinity, ...world.bodies.filter((other) => other !== body && other.outAt === undefined).map((other) => Math.hypot(other.x - x, other.y - y)))
    if (gap > best.gap) best = { x, y, gap }
  }
  Object.assign(body, { x: best.x, y: best.y, vx: 0, vy: 0, outAt: undefined, ghostUntil: t + SUMO.ghost })
  addEffect(world, { kind: 'return', x: body.x, y: body.y, at: t, color: PLAYER_INK[body.color] })
  sfx('pop')
}

function paintUnder(world: Sim, body: Body, t: number) {
  const cellW = W / PAINT.cols
  const cellH = H / PAINT.rows
  const reach = body.r + 6
  const fromCol = Math.max(0, Math.floor((body.x - reach) / cellW))
  const toCol = Math.min(PAINT.cols - 1, Math.floor((body.x + reach) / cellW))
  const fromRow = Math.max(0, Math.floor((body.y - reach) / cellH))
  const toRow = Math.min(PAINT.rows - 1, Math.floor((body.y + reach) / cellH))
  for (let row = fromRow; row <= toRow; row++) {
    for (let col = fromCol; col <= toCol; col++) {
      const x = (col + 0.5) * cellW
      const y = (row + 0.5) * cellH
      const index = row * PAINT.cols + col
      if (world.grid[index] === body.index || Math.hypot(x - body.x, y - body.y) > reach) continue
      world.grid[index] = body.index
      if (t - (body.paintAt ?? -Infinity) >= 115) {
        body.paintAt = t
        addEffect(world, { kind: 'paint', x, y, at: t, color: PLAYER_INK[body.color] })
      }
    }
  }
}

const cells = (world: Sim, body: Body) => world.grid.reduce((sum, owner) => sum + (owner === body.index ? 1 : 0), 0)

function points(world: Sim): Record<string, number> {
  if (world.party) return world.party.game.points(Math.max(0, world.simTime - LIVE_COUNTDOWN_MS))
  if (world.game === 'sumo') {
    // Sacar vale el doble que caerse. Puntos relativos al mejor balance, con +1 para no dejar en 0 al segundo de dos.
    const nets = world.bodies.map((body) => 2 * body.kos - body.falls)
    const low = Math.min(...nets)
    const high = Math.max(...nets)
    return Object.fromEntries(world.bodies.map((body, index) => [body.id, Math.round(100 * (nets[index] - low + 1) / (high - low + 1))]))
  }
  const counts = world.bodies.map((body) => cells(world, body))
  const best = Math.max(1, ...counts)
  return Object.fromEntries(world.bodies.map((body, index) => [body.id, Math.round(100 * counts[index] / best)]))
}

function legend(world: Sim) {
  if (!world.legend) return
  const total = world.grid.length
  const rows = world.bodies.map((body) => {
    const stat = world.party
      ? world.party.game.stat(world.party.bodies[body.index], Math.max(0, world.simTime - LIVE_COUNTDOWN_MS))
      : world.game === 'sumo'
      ? `${body.kos} ${body.kos === 1 ? gameText('sacada', 'knockout') : gameText('sacadas', 'knockouts')} · ${body.falls} ${body.falls === 1 ? gameText('caída', 'fall') : gameText('caídas', 'falls')}`
      : `${Math.round(100 * cells(world, body) / total)} %`
    const portrait = world.game === 'sumo'
      ? sumoAvatar(body, body.outAt !== undefined ? 'ko' : world.simTime < body.cheerUntil ? 'happy' : 'idle')
      : avatar(body)
    return `<li>${portrait}<span class="player-name">${escape(body.name)}</span><small>${escape(stat)}</small></li>`
  }).join('')
  if (world.legend.innerHTML !== rows) world.legend.innerHTML = rows
  const event = document.getElementById('live-event')
  if (event && world.event) {
    const { fallen, pusher } = world.event
    const message = pusher ? gameText(`${pusher} sacó a ${fallen}.`, `${pusher} knocked out ${fallen}.`) : gameText(`${fallen} cayó de la pista.`, `${fallen} fell off the platform.`)
    if (event.textContent !== message) event.textContent = message
  }
}

function addEffect(world: Sim, effect: Effect) {
  if (world.effects.length >= 32) world.effects.shift()
  world.effects.push(effect)
  if (world.game === 'sumo' && (effect.kind === 'impact' || effect.kind === 'fall')) world.shakeAt = effect.at
}

function drawEffects(context: CanvasRenderingContext2D, world: Sim, t: number, underPlayers: boolean) {
  for (const effect of world.effects) {
    if ((effect.kind === 'paint') !== underPlayers) continue
    const age = Math.min(1, (t - effect.at) / 420)
    const motion = reducedMotion.matches ? 0.4 : age
    context.globalAlpha = 1 - age
    context.strokeStyle = context.fillStyle = effect.color
    context.lineWidth = 5
    context.beginPath()
    if (effect.kind === 'impact') {
      for (let point = 0; point < 16; point++) {
        const angle = point * Math.PI / 8
        const radius = (point % 2 ? 13 : 39) * (0.8 + motion * 0.65)
        context.lineTo(effect.x + Math.cos(angle) * radius, effect.y + Math.sin(angle) * radius)
      }
      context.closePath()
      context.fill()
      context.strokeStyle = '#563599'
      context.stroke()
    } else if (effect.kind === 'paint') {
      for (let drop = 0; drop < 5; drop++) {
        const angle = drop * Math.PI * 2 / 5 + effect.x
        const distance = 12 + (15 + drop * 3) * motion
        const x = effect.x + Math.cos(angle) * distance
        const y = effect.y + Math.sin(angle) * distance
        context.moveTo(x + 7, y)
        context.arc(x, y, 7 - drop * 0.75, 0, 2 * Math.PI)
      }
      context.fill()
    } else {
      context.arc(effect.x, effect.y, 18 + motion * 76, 0, 2 * Math.PI)
      context.stroke()
    }
  }
  context.globalAlpha = 1
}

function draw(world: Sim, t: number) {
  const context = world.canvas!.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, W, H)
  const partyTime = Math.max(0, t - LIVE_COUNTDOWN_MS)
  const camera = world.game === 'sumo' ? SUMO_CAMERA : world.game === 'tiles' ? TILES_CAMERA : undefined
  if (world.party) {
    context.save()
    world.party.game.draw(context, partyTime)
    context.restore()
  } else if (world.game === 'sumo') {
    drawSumoScene(context, SUMO)
  } else {
    const cellW = W / PAINT.cols
    const cellH = H / PAINT.rows
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, W, H)
    for (let index = 0; index < world.grid.length; index++) {
      const owner = world.grid[index]
      if (owner < 0) continue
      context.fillStyle = PLAYER_INK[world.bodies[owner].color] + 'cc'
      context.fillRect((index % PAINT.cols) * cellW, Math.floor(index / PAINT.cols) * cellH, cellW + 0.5, cellH + 0.5)
    }
    context.strokeStyle = '#ece6fa'
    context.lineWidth = 1
    for (let col = 1; col < PAINT.cols; col++) { context.beginPath(); context.moveTo(col * cellW, 0); context.lineTo(col * cellW, H); context.stroke() }
    for (let row = 1; row < PAINT.rows; row++) { context.beginPath(); context.moveTo(0, row * cellH); context.lineTo(W, row * cellH); context.stroke() }
  }

  world.effects = world.effects.filter(({ at }) => t - at < 420)
  if (world.shakeAt !== undefined) {
    const fresh = t - world.shakeAt < 150
    world.shakeAt = undefined
    if (fresh && !reducedMotion.matches && !document.hidden) {
      world.shake?.cancel()
      world.shake = world.canvas!.animate([
        { transform: 'translate(0, 0)' },
        { transform: 'translate(-5px, 3px)' },
        { transform: 'translate(4px, -2px)' },
        { transform: 'translate(-2px, 1px)' },
        { transform: 'translate(0, 0)' },
      ], 150)
    }
  }
  if (camera) drawDioramaActors(context, camera, world, t, partyTime)
  else drawFlatActors(context, world, t, partyTime)

  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const remaining = Math.max(0, Math.ceil((LIVE_COUNTDOWN_MS + world.duration - t) / 1000))
  if (t >= LIVE_COUNTDOWN_MS && world.game !== 'sumo') {
    context.font = '800 54px "Bricolage Grotesque Variable", sans-serif'
    if ((world.party || camera) && !world.ended) {
      context.fillStyle = camera ? '#211b20ed' : '#271947e8'
      context.beginPath()
      context.roundRect(W - 135, 22, 110, 77, camera ? 16 : 24)
      context.fill()
    }
    context.fillStyle = camera ? '#fff0d6' : world.party ? '#ffffff' : '#271947'
    context.fillText(world.ended ? '' : `${remaining}`, W - 80, 62)
  }
  const overlay = t < LIVE_COUNTDOWN_MS ? String(Math.ceil((LIVE_COUNTDOWN_MS - t) / 1000)) : t < LIVE_COUNTDOWN_MS + 700 ? gameText('¡Ya!', 'Go!') : world.ended ? gameText('¡Tiempo!', 'Time!') : ''
  if (overlay) {
    const sumo = world.game === 'sumo'
    context.fillStyle = sumo ? showColors.ink : camera ? '#211b20ea' : '#271947cc'
    context.beginPath()
    if (camera) {
      const width = overlay.length > 3 ? 264 : 150
      context.roundRect((W - width) / 2, sumo ? 49 : 22, width, sumo ? 96 : 80, 17)
    } else context.roundRect(W / 2 - 260, H / 2 - 110, 520, 220, 36)
    context.fill()
    context.fillStyle = sumo ? showColors.volt : camera ? '#fff0d6' : '#e5fa73'
    context.font = `850 ${sumo ? 65 : camera ? 52 : 150}px "Bricolage Grotesque Variable", sans-serif`
    context.fillText(overlay, W / 2, sumo ? 97 : camera ? 63 : H / 2 + 8)
  }
}

function drawFlatActors(context: CanvasRenderingContext2D, world: Sim, t: number, partyTime: number) {
  drawEffects(context, world, t, true)
  const final = world.finalPoints
  const best = final ? Math.max(...Object.values(final)) : 0
  const winners = final ? new Set(Object.keys(final).filter((id) => final[id] === best)) : undefined
  for (const body of world.bodies) {
    let scale = 1
    let alpha = 1
    if (body.outAt !== undefined) {
      const fall = (t - body.outAt) / 600
      if (fall >= 1) continue
      if (!reducedMotion.matches) scale = 1 - fall * 0.8
      alpha = 1 - fall
    }
    if (body.ghostUntil && t < body.ghostUntil) alpha = reducedMotion.matches ? 0.72 : 0.5 + 0.27 * Math.abs(Math.sin(t / 135))
    const mood: Mood = body.outAt !== undefined ? 'ko' : t < body.cheerUntil || winners?.has(body.id) ? 'happy' : 'idle'
    context.globalAlpha = alpha
    const dash = Math.max(0, 1 - (t - body.dashAt) / 260)
    const speed = Math.hypot(body.vx, body.vy)
    if (dash > 0 && speed > 1 && !reducedMotion.matches) {
      const dx = body.vx / speed
      const dy = body.vy / speed
      context.lineCap = 'round'
      context.lineWidth = 5
      context.strokeStyle = PLAYER_INK[body.color]
      context.beginPath()
      for (const offset of [-16, 16]) {
        context.moveTo(body.x - dx * body.r - dy * offset, body.y - dy * body.r + dx * offset)
        context.lineTo(body.x - dx * (body.r + 120 * dash) - dy * offset, body.y - dy * (body.r + 120 * dash) + dx * offset)
      }
      context.stroke()
    }
    const jumping = (world.party?.bodies[body.index].jumpUntil ?? 0) > partyTime
    drawGhost(context, body, jumping && !reducedMotion.matches ? scale * 1.23 : scale, mood, t, dash)
    if (body.outAt === undefined) nameTag(context, body)
    context.globalAlpha = 1
  }
  drawEffects(context, world, t, false)
}

function drawDioramaActors(context: CanvasRenderingContext2D, camera: DioramaCamera, world: Sim, t: number, partyTime: number) {
  const sumo = world.game === 'sumo'
  const tileGame = world.game === 'tiles' ? world.party?.game : undefined
  const gentle = reducedMotion.matches
  const best = world.finalPoints && Math.max(...Object.values(world.finalPoints))
  const actors = world.bodies.flatMap((body) => {
    const fall = body.outAt === undefined ? -1 : (t - body.outAt) / 520
    if (fall >= 1) return []
    const falling = fall >= 0
    const jumpUntil = world.party?.bodies[body.index].jumpUntil ?? 0
    const jump = !falling && jumpUntil > partyTime ? Math.sin(Math.PI * (jumpUntil - partyTime) / TILE_JUMP) : 0
    const dashing = Math.max(0, 1 - (t - body.dashAt) / 220)
    const hit = Math.max(body.hitAt ?? -Infinity, body.lastHit?.at ?? -Infinity)
    const bracing = Math.max(0, 1 - (t - hit) / 185)
    const victorious = world.finalPoints?.[body.id] === best && best !== undefined
    const mood: VinylMood = falling ? 'fall' : dashing > 0 || bracing > 0 ? 'shove' : t < body.cheerUntil || victorious ? 'smirk' : 'idle'
    const drift = falling && sumo && !gentle ? fall * 0.096 : 0
    const x = body.x + body.vx * drift
    const y = body.y + body.vy * drift
    const height = gentle ? 1 + jump * 16 : 7 + jump * 59 - (falling ? 190 * fall ** 1.45 : 0)
    const alpha = falling ? 1 - Math.max(0, (fall - .26) / .74)
      : body.ghostUntil && t < body.ghostUntil ? .73 : 1
    const covered = tileGame?.tileSupported?.(body.x, body.y, partyTime) ?? !falling
    return [{ body, x, y, fall, falling, jump, height, alpha, mood, dashing, bracing, covered }]
  }).sort((a, b) => Number(b.falling) - Number(a.falling) || a.y - b.y)

  for (const actor of actors) {
    const { x, y, covered, jump, fall, falling, body, alpha } = actor
    context.save()
    if (falling && !tileGame && y < SUMO.cy) clipBehindSumoDeck(context, camera)
    if (tileGame && !covered) tileGame.clipTileHole?.(context, body.x, body.y)
    const lower = !covered
    context.globalAlpha = alpha * (lower ? .25 : .86 - jump * .44)
    camera.ground(context, lower ? -(falling ? 105 + fall * 37 : 105) : 0)
    const radius = body.r * (lower ? 1.24 : 0.9 + jump * .25)
    context.translate(x, y)
    context.scale(1, .75)
    if (sumo) {
      context.globalAlpha = lower ? alpha : 1
      context.fillStyle = showColors.ink
      context.beginPath()
      context.ellipse(4, 8, radius, radius * .66, 0, 0, 2 * Math.PI)
      context.fill()
    } else {
      const shadow = context.createRadialGradient(0, 1, 0, 0, 1, radius)
      shadow.addColorStop(0, '#21131ac7')
      shadow.addColorStop(.42, '#20121a9e')
      shadow.addColorStop(1, '#20121a00')
      context.fillStyle = shadow
      context.fillRect(-radius, -radius, radius * 2, radius * 2 + 1)
    }
    context.restore()
  }

  if (sumo) {
    for (const effect of world.effects) {
      if (effect.kind !== 'impact' && effect.kind !== 'fall') continue
      const age = (t - effect.at) / 310
      if (age >= 1) continue
      const sprite = sumoEffectImage(effect.kind)
      if (!sprite) continue
      const point = camera.project(effect.x, effect.y)
      const size = gentle ? 82 : 73 + age * 54
      context.save()
      context.globalAlpha = 1 - age
      context.drawImage(sprite, point.x - size / 2, point.y - size, size, size)
      context.restore()
    }
  }

  for (const { body, x, y, height, fall, falling, alpha, mood, dashing, bracing } of actors) {
    const point = camera.project(x, y, height)
    const width = body.r * (sumo ? 2.65 : 2.15) * (falling ? 1 - fall * .37 : 1)
    const move = camera.project(x + body.vx, y + body.vy)
    const ground = camera.project(x, y)
    const lean = Math.max(-1, Math.min(1, (move.x - ground.x) / 600))
    context.save()
    if (falling && !tileGame && y < SUMO.cy) clipBehindSumoDeck(context, camera)
    if (falling && height < -38) tileGame?.clipTileHole?.(context, body.x, body.y)
    context.globalAlpha = alpha
    context.imageSmoothingQuality = 'high'
    if (sumo) {
      const sprite = sumoAvatarImage(body, falling ? 'ko' : mood === 'idle' ? 'idle' : 'happy')
      if (sprite) {
        const height = width * 120 / 110
        context.translate(point.x, point.y)
        if (!gentle) context.rotate(lean * .25 + (falling ? .45 * fall * body.facing : 0))
        context.drawImage(sprite, -width / 2, -height * .92, width, height)
      }
    } else {
      drawVinylGhost(context, body, {
        x: point.x, y: point.y, width, facing: body.facing,
        lean: gentle ? 0 : lean * (.14 + dashing * .15) + (falling ? .45 * fall * body.facing : 0),
        stretch: gentle ? 0 : dashing * .13 + bracing * .12,
        mood,
      })
    }
    context.restore()
    if (falling) continue
    const name = Array.from(body.name).slice(0, 10).join('')
    context.font = `800 ${sumo ? 34 : 25}px "Bricolage Grotesque Variable", sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.lineJoin = 'round'
    context.lineWidth = 7
    context.strokeStyle = sumo ? showColors.ink : '#221621'
    context.fillStyle = sumo ? showColors.ghost : '#fff5e8'
    context.strokeText(name, ground.x, ground.y + 19)
    context.fillText(name, ground.x, ground.y + 19)
  }
}

function clipBehindSumoDeck(context: CanvasRenderingContext2D, camera: DioramaCamera) {
  context.beginPath()
  context.rect(0, 0, W, H)
  context.save()
  camera.ground(context)
  context.moveTo(SUMO.cx + SUMO.radius, SUMO.cy)
  context.arc(SUMO.cx, SUMO.cy, SUMO.radius, 0, Math.PI * 2)
  context.restore()
  context.clip('evenodd')
}

/** Dibuja el fantasma flotando sobre su sombra. El cuerpo coincide con el círculo de la física. */
function drawGhost(context: CanvasRenderingContext2D, body: Body, scale: number, mood: Mood, t: number, dash: number) {
  const r = body.r * scale
  context.fillStyle = 'rgba(39, 25, 71, .16)'
  context.beginPath()
  context.ellipse(body.x, body.y + r * 1.42, r * 0.8, r * 0.22, 0, 0, Math.PI * 2)
  context.fill()
  const image = ghostImage(body, mood)
  if (!image) {
    context.beginPath()
    context.arc(body.x, body.y, r, 0, Math.PI * 2)
    context.fillStyle = PLAYER_INK[body.color]
    context.fill()
    return
  }
  const width = (2.2 * body.r) / GHOST_BODY_SPAN
  const height = width * GHOST_ASPECT
  const bob = reducedMotion.matches ? 0 : Math.sin(t / 260 + body.index * 1.7) * body.r * 0.09
  const impact = Math.max(0, 1 - (t - (body.hitAt ?? -Infinity)) / 155)
  const stretch = reducedMotion.matches ? 0 : dash * 0.18 - impact * 0.24
  context.save()
  context.translate(body.x, body.y + bob)
  context.scale(body.facing * scale * (1 + stretch), scale * (1 - stretch))
  context.drawImage(image, -width / 2, -height * 0.59, width, height)
  context.restore()
}

function nameTag(context: CanvasRenderingContext2D, body: Body) {
  const name = Array.from(body.name).slice(0, 10).join('')
  context.font = '800 24px "Bricolage Grotesque Variable", sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineJoin = 'round'
  context.lineWidth = 6
  context.strokeStyle = '#ffffff'
  context.strokeText(name, body.x, body.y + body.r * 1.85)
  context.fillStyle = PLAYER_INK[body.color]
  context.fillText(name, body.x, body.y + body.r * 1.85)
}

// ——— Teléfono: joystick y botón ———
let detachPad: (() => void) | undefined
let resetPad: (() => void) | undefined
let padRound = ''
let buttonSequence = 0

export function mountPad(pad: HTMLElement, roundId: string, send: (input: LiveInput) => boolean, paused: () => boolean) {
  detachPad?.()
  if (padRound !== roundId) { padRound = roundId; buttonSequence = 0 }
  const stick = pad.querySelector<HTMLElement>('.stick')!
  const knob = pad.querySelector<HTMLElement>('.knob')!
  const button = pad.querySelector<HTMLButtonElement>('.live-button')!
  const floatingZone = pad.hasAttribute('data-floating-stick') ? pad.querySelector<HTMLElement>('.sumo-move-zone') : null
  const pointerZone = floatingZone ?? stick
  const current = { x: 0, y: 0, b: buttonSequence }
  const keys = new Set<string>()
  let pointer: number | null = null
  let originX = 0
  let originY = 0
  let sentAt = 0
  let sentKey = ''

  const flush = (force = false) => {
    const key = `${current.x},${current.y},${current.b}`
    const now = Date.now()
    if (!force && key === sentKey && (now - sentAt < 400 || (current.x === 0 && current.y === 0))) return
    if (!force && now - sentAt < 45) return
    if (send({ type: 'input', ...current })) { sentAt = now; sentKey = key }
  }
  const setVector = (x: number, y: number) => {
    const length = Math.hypot(x, y)
    const scale = length > 1 ? 1 / length : 1
    current.x = Math.round(x * scale * 100)
    current.y = Math.round(y * scale * 100)
    knob.style.transform = `translate(${x * scale * 50}%, ${y * scale * 50}%)`
  }
  const fromPointer = (event: PointerEvent) => {
    if (floatingZone) {
      const reach = stick.offsetWidth * .4
      setVector((event.clientX - originX) / reach, (event.clientY - originY) / reach)
      return
    }
    const rect = stick.getBoundingClientRect()
    const radius = rect.width / 2
    setVector((event.clientX - rect.left - radius) / (radius * 0.8), (event.clientY - rect.top - radius) / (radius * 0.8))
  }
  const press = () => {
    buttonSequence = (buttonSequence + 1) & 0xffff
    current.b = buttonSequence
    button.classList.add('is-pressed')
    setTimeout(() => button.classList.remove('is-pressed'), 140)
    if (typeof navigator.vibrate === 'function') navigator.vibrate(floatingZone ? 30 : 15)
    flush(true)
  }
  const fromKeys = () => {
    const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
    const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)
    setVector(x, y)
  }

  const reset = () => {
    if (pointer !== null && pointerZone.hasPointerCapture(pointer)) pointerZone.releasePointerCapture(pointer)
    pointer = null
    stick.classList.remove('is-tracking')
    keys.clear()
    setVector(0, 0)
    flush(true)
  }
  const down = (event: PointerEvent) => {
    if (paused() || pointer !== null || event.button !== 0) return
    pointer = event.pointerId
    pointerZone.setPointerCapture(event.pointerId)
    if (floatingZone) {
      const bounds = floatingZone.getBoundingClientRect()
      originX = event.clientX
      originY = event.clientY
      stick.style.left = `${originX - bounds.left}px`
      stick.style.top = `${originY - bounds.top}px`
      stick.classList.add('is-tracking')
      if (typeof navigator.vibrate === 'function') navigator.vibrate(30)
    }
    fromPointer(event)
    flush()
  }
  const move = (event: PointerEvent) => { if (event.pointerId === pointer) { fromPointer(event); flush() } }
  const up = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    pointer = null
    stick.classList.remove('is-tracking')
    setVector(0, 0)
    flush(true)
  }
  const buttonDown = (event: PointerEvent) => { if (event.button === 0 && !paused()) { event.preventDefault(); press() } }
  const click = (event: MouseEvent) => { if (!event.detail && !paused()) press() }
  const keyDown = (event: KeyboardEvent) => {
    if (paused() || (event.target instanceof Element && event.target.closest('button, a, input, textarea, select'))) return
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) press(); return }
    if (/^(Arrow|Key[WASD])/.test(event.code)) { event.preventDefault(); keys.add(event.code); fromKeys(); flush() }
  }
  const keyUp = (event: KeyboardEvent) => { if (keys.delete(event.code)) { fromKeys(); flush(true) } }
  const keepAlive = setInterval(() => flush(), 120)

  pointerZone.addEventListener('pointerdown', down)
  pointerZone.addEventListener('pointermove', move)
  pointerZone.addEventListener('pointerup', up)
  pointerZone.addEventListener('pointercancel', up)
  pointerZone.addEventListener('lostpointercapture', up)
  button.addEventListener('pointerdown', buttonDown)
  button.addEventListener('click', click)
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', reset)
  if (floatingZone) window.addEventListener('resize', reset)
  resetPad = reset
  detachPad = () => {
    reset()
    clearInterval(keepAlive)
    window.removeEventListener('keydown', keyDown)
    window.removeEventListener('keyup', keyUp)
    window.removeEventListener('blur', reset)
    if (floatingZone) window.removeEventListener('resize', reset)
    resetPad = undefined
    detachPad = undefined
  }
}

export function suspendPad() { resetPad?.() }

export function unmountPad() {
  detachPad?.()
}
