import { LIVE_COUNTDOWN_MS, liveDuration, type Game, type LiveInput, type PlayerView, type Snapshot } from '../shared/protocol.ts'
import { GHOST_ASPECT, GHOST_BODY_SPAN, ghostImage, type Mood } from './ghost.ts'
import { sfx } from './sound.ts'
import { PLAYER_INK, avatar, escape } from './ui.ts'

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
  outAt?: number; ghostUntil?: number; lastHit?: { by: string; at: number }
  kos: number; falls: number
}
type Sim = {
  roundId: string; game: Game; start: number; duration: number
  bodies: Body[]; grid: Int8Array; ended: boolean; reported: boolean; lastReport: number
  /** Último segundo de la cuenta regresiva que sonó. */
  cue: number
  /** Milisegundos de ronda que ya simuló la física (paso fijo). */
  simTime: number; drawnAt: number; legendAt: number
  canvas?: HTMLCanvasElement; legend?: HTMLElement | null
  report: (points: Record<string, number>) => boolean
}

const inputs = new Map<string, Input>()
let sim: Sim | undefined
let frame = 0
let watchdog: ReturnType<typeof setInterval> | undefined
const STEP_MS = 1000 / 60
/** Tope de pasos por llamada para no congelar la tele al volver de segundo plano. */
const MAX_STEPS = 600

export function onInput(message: { id: string; x: number; y: number; b: number }) {
  inputs.set(message.id, { x: message.x / 100, y: message.y / 100, b: message.b, at: Date.now() })
}

function spawn(game: Game, players: PlayerView[]): Body[] {
  return players.map((player, index) => {
    const angle = (index / players.length) * Math.PI * 2 - Math.PI / 2
    const body = { id: player.id, name: player.name, color: player.color, hat: player.hat, extra: player.extra, index, vx: 0, vy: 0, facing: index % 2 ? -1 : 1, cheerUntil: 0, lastB: inputs.get(player.id)?.b ?? 0, dashAt: -Infinity, kos: 0, falls: 0 }
    if (game === 'sumo') return { ...body, r: SUMO.body, x: SUMO.cx + Math.cos(angle) * SUMO.radius * 0.6, y: SUMO.cy + Math.sin(angle) * SUMO.radius * 0.6 }
    return { ...body, r: PAINT.body, x: W / 2 + Math.cos(angle) * 520, y: H / 2 + Math.sin(angle) * 300 }
  })
}

export function mountHost(canvas: HTMLCanvasElement, state: Snapshot, clockOffset: number, report: Sim['report']) {
  const round = state.round!
  if (sim?.roundId !== round.id) {
    sim = {
      roundId: round.id, game: round.game, start: round.startedAt! - clockOffset, duration: liveDuration(round.game),
      bodies: spawn(round.game, state.players), grid: new Int8Array(PAINT.cols * PAINT.rows).fill(-1),
      ended: false, reported: false, lastReport: 0, cue: Infinity, simTime: 0, drawnAt: 0, legendAt: 0, report,
    }
  }
  sim.canvas = canvas
  sim.legend = document.getElementById('live-legend')
  sim.report = report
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
  const target = Math.min(now - world.start, end)
  let steps = 0
  while (world.simTime + STEP_MS <= target && steps < MAX_STEPS) {
    world.simTime += STEP_MS
    if (world.simTime >= LIVE_COUNTDOWN_MS) update(world, STEP_MS / 1000, world.simTime)
    steps++
  }
  if (steps === MAX_STEPS) world.simTime = Math.max(world.simTime, target)
  cueSounds(world)
  if (now - world.start >= end) {
    if (!world.ended) sfx('whistle')
    world.ended = true
    if (!world.reported || now - world.lastReport > 1500) {
      world.lastReport = now
      world.reported = world.report(points(world)) || world.reported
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
  draw(world, Math.max(world.simTime, Math.min(now - world.start, LIVE_COUNTDOWN_MS)))
  if (now - world.legendAt > 300) { world.legendAt = now; legend(world) }
}

function update(world: Sim, dt: number, t: number) {
  for (const body of world.bodies) {
    if (body.outAt !== undefined) {
      if (t - body.outAt >= SUMO.respawn) respawn(world, body, t)
      continue
    }
    const received = inputs.get(body.id)
    const input = received && Date.now() - received.at < STALE_MS ? received : { x: 0, y: 0, b: received?.b ?? body.lastB }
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
        body.lastHit = undefined
      }
    }
  } else {
    for (const body of world.bodies) {
      if (body.x < body.r) { body.x = body.r; body.vx = Math.abs(body.vx) * 0.6 }
      if (body.x > W - body.r) { body.x = W - body.r; body.vx = -Math.abs(body.vx) * 0.6 }
      if (body.y < body.r) { body.y = body.r; body.vy = Math.abs(body.vy) * 0.6 }
      if (body.y > H - body.r) { body.y = H - body.r; body.vy = -Math.abs(body.vy) * 0.6 }
      paintUnder(world, body)
    }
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
      if (approach > 260) sfx('bump')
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
  sfx('pop')
}

function paintUnder(world: Sim, body: Body) {
  const cellW = W / PAINT.cols
  const cellH = H / PAINT.rows
  const reach = body.r + 6
  const fromCol = Math.max(0, Math.floor((body.x - reach) / cellW))
  const toCol = Math.min(PAINT.cols - 1, Math.floor((body.x + reach) / cellW))
  const fromRow = Math.max(0, Math.floor((body.y - reach) / cellH))
  const toRow = Math.min(PAINT.rows - 1, Math.floor((body.y + reach) / cellH))
  for (let row = fromRow; row <= toRow; row++) {
    for (let col = fromCol; col <= toCol; col++) {
      if (Math.hypot((col + 0.5) * cellW - body.x, (row + 0.5) * cellH - body.y) <= reach) world.grid[row * PAINT.cols + col] = body.index
    }
  }
}

const cells = (world: Sim, body: Body) => world.grid.reduce((sum, owner) => sum + (owner === body.index ? 1 : 0), 0)

function points(world: Sim): Record<string, number> {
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
    const stat = world.game === 'sumo'
      ? `${body.kos} ${body.kos === 1 ? 'sacada' : 'sacadas'} · ${body.falls} ${body.falls === 1 ? 'caída' : 'caídas'}`
      : `${Math.round(100 * cells(world, body) / total)} %`
    return `<li>${avatar(body)}<span class="player-name">${escape(body.name)}</span><small>${stat}</small></li>`
  }).join('')
  if (world.legend.innerHTML !== rows) world.legend.innerHTML = rows
}

function draw(world: Sim, t: number) {
  const context = world.canvas!.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, W, H)
  if (world.game === 'sumo') {
    context.fillStyle = '#e4d9fb'
    context.fillRect(0, 0, W, H)
    context.beginPath()
    context.arc(SUMO.cx, SUMO.cy, SUMO.radius, 0, Math.PI * 2)
    context.fillStyle = '#ffffff'
    context.fill()
    context.lineWidth = 14
    context.strokeStyle = '#5529cf'
    context.stroke()
    context.beginPath()
    context.setLineDash([18, 16])
    context.arc(SUMO.cx, SUMO.cy, SUMO.radius * 0.45, 0, Math.PI * 2)
    context.lineWidth = 4
    context.strokeStyle = '#d6c8f5'
    context.stroke()
    context.setLineDash([])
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

  const final = world.ended ? points(world) : undefined
  const best = final ? Math.max(...Object.values(final)) : 0
  const winners = final ? new Set(Object.keys(final).filter((id) => final[id] === best)) : undefined
  for (const body of world.bodies) {
    let scale = 1
    let alpha = 1
    if (body.outAt !== undefined) {
      const fall = (t - body.outAt) / 600
      if (fall >= 1) continue
      scale = 1 - fall * 0.8
      alpha = 1 - fall
    }
    if (body.ghostUntil && t < body.ghostUntil) alpha = 0.45 + 0.35 * Math.abs(Math.sin(t / 90))
    const mood: Mood = body.outAt !== undefined ? 'ko' : t < body.cheerUntil || winners?.has(body.id) ? 'happy' : 'idle'
    context.globalAlpha = alpha
    drawGhost(context, body, scale, mood, t)
    if (t - body.dashAt < 250) {
      context.beginPath()
      context.arc(body.x, body.y, body.r * scale + 14, 0, Math.PI * 2)
      context.lineWidth = 5
      context.strokeStyle = PLAYER_INK[body.color]
      context.stroke()
    }
    if (body.outAt === undefined) nameTag(context, body)
    context.globalAlpha = 1
  }

  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const remaining = Math.max(0, Math.ceil((LIVE_COUNTDOWN_MS + world.duration - t) / 1000))
  if (t >= LIVE_COUNTDOWN_MS) {
    context.fillStyle = '#271947'
    context.font = '800 54px "Bricolage Grotesque Variable", sans-serif'
    context.fillText(world.ended ? '' : `${remaining}`, W - 80, 62)
  }
  const overlay = t < LIVE_COUNTDOWN_MS ? String(Math.ceil((LIVE_COUNTDOWN_MS - t) / 1000)) : t < LIVE_COUNTDOWN_MS + 700 ? '¡Ya!' : world.ended ? '¡Tiempo!' : ''
  if (overlay) {
    context.fillStyle = '#271947cc'
    context.beginPath()
    context.roundRect(W / 2 - 260, H / 2 - 110, 520, 220, 36)
    context.fill()
    context.fillStyle = '#e5fa73'
    context.font = '850 150px "Bricolage Grotesque Variable", sans-serif'
    context.fillText(overlay, W / 2, H / 2 + 8)
  }
}

/** Dibuja el fantasma flotando sobre su sombra. El cuerpo coincide con el círculo de la física. */
function drawGhost(context: CanvasRenderingContext2D, body: Body, scale: number, mood: Mood, t: number) {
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
  const bob = Math.sin(t / 260 + body.index * 1.7) * body.r * 0.09
  context.save()
  context.translate(body.x, body.y + bob)
  context.scale(body.facing * scale, scale)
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

export function mountPad(pad: HTMLElement, send: (input: LiveInput) => boolean) {
  detachPad?.()
  const stick = pad.querySelector<HTMLElement>('.stick')!
  const knob = pad.querySelector<HTMLElement>('.knob')!
  const button = pad.querySelector<HTMLButtonElement>('.live-button')!
  const current = { x: 0, y: 0, b: 0 }
  const keys = new Set<string>()
  let pointer: number | null = null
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
    const rect = stick.getBoundingClientRect()
    const radius = rect.width / 2
    setVector((event.clientX - rect.left - radius) / (radius * 0.8), (event.clientY - rect.top - radius) / (radius * 0.8))
  }
  const press = () => {
    current.b = (current.b + 1) & 0xffff
    button.classList.add('is-pressed')
    setTimeout(() => button.classList.remove('is-pressed'), 140)
    navigator.vibrate?.(15)
    flush(true)
  }
  const fromKeys = () => {
    const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
    const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)
    setVector(x, y)
  }

  const down = (event: PointerEvent) => { pointer = event.pointerId; stick.setPointerCapture(event.pointerId); fromPointer(event); flush() }
  const move = (event: PointerEvent) => { if (event.pointerId === pointer) { fromPointer(event); flush() } }
  const up = (event: PointerEvent) => { if (event.pointerId !== pointer) return; pointer = null; setVector(0, 0); flush(true) }
  const buttonDown = (event: PointerEvent) => { event.preventDefault(); press() }
  const keyDown = (event: KeyboardEvent) => {
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) press(); return }
    if (/^(Arrow|Key[WASD])/.test(event.code)) { event.preventDefault(); keys.add(event.code); fromKeys(); flush() }
  }
  const keyUp = (event: KeyboardEvent) => { if (keys.delete(event.code)) { fromKeys(); flush(true) } }
  const keepAlive = setInterval(() => flush(), 120)

  stick.addEventListener('pointerdown', down)
  stick.addEventListener('pointermove', move)
  stick.addEventListener('pointerup', up)
  stick.addEventListener('pointercancel', up)
  button.addEventListener('pointerdown', buttonDown)
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  detachPad = () => {
    clearInterval(keepAlive)
    window.removeEventListener('keydown', keyDown)
    window.removeEventListener('keyup', keyUp)
    detachPad = undefined
  }
}

export function unmountPad() {
  detachPad?.()
}
