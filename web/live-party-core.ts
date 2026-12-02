export type PartyBody = {
  id: string
  index: number
  color: string
  x: number
  y: number
  vx: number
  vy: number
  r: number
  active: boolean
  moveX: number
  moveY: number
  button: boolean
  cooldownUntil: number
  statusUntil: number
  jumpUntil: number
}

export type PartyWorld = {
  width: number
  height: number
  duration: number
  bodies: PartyBody[]
  random: () => number
}

export type PartyGame = {
  update(dt: number, time: number): void
  draw(ctx: CanvasRenderingContext2D, time: number): void
  stat(body: PartyBody, time: number): string
  points(time: number): Record<string, number>
  finished?(): boolean
  bot?(body: PartyBody, time: number): { x: number; y: number; button?: boolean }
  tileSupported?(x: number, y: number, time: number): boolean
  clipTileHole?(context: CanvasRenderingContext2D, x: number, y: number): void
}

export type PartyGameFactory = (world: PartyWorld) => PartyGame
type Position = { x: number; y: number }

export function distance(a: Position, b: Position) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function moveBody(body: PartyBody, dt: number, speed = 360, boost = 1) {
  const mix = 1 - Math.exp(-8 * dt)
  body.vx += (body.moveX * speed * boost - body.vx) * mix
  body.vy += (body.moveY * speed * boost - body.vy) * mix
  body.x += body.vx * dt
  body.y += body.vy * dt
}

export function boundBody(world: PartyWorld, body: PartyBody) {
  const x = Math.max(body.r, Math.min(world.width - body.r, body.x))
  const y = Math.max(body.r, Math.min(world.height - body.r, body.y))
  if (x !== body.x) body.vx = 0
  if (y !== body.y) body.vy = 0
  body.x = x
  body.y = y
}

export function bumpBodies(bodies: PartyBody[], strength = 0.4) {
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]
    if (!a.active) continue
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]
      if (!b.active) continue
      const gap = distance(a, b)
      const overlap = a.r + b.r - gap
      if (overlap <= 0) continue
      const x = gap ? (b.x - a.x) / gap : 1
      const y = gap ? (b.y - a.y) / gap : 0
      a.x -= x * overlap / 2
      a.y -= y * overlap / 2
      b.x += x * overlap / 2
      b.y += y * overlap / 2
      const closing = (a.vx - b.vx) * x + (a.vy - b.vy) * y
      const impulse = Math.max(0, closing) * strength
      a.vx -= x * impulse
      a.vy -= y * impulse
      b.vx += x * impulse
      b.vy += y * impulse
    }
  }
}

export function dash(body: PartyBody, time: number, cooldown = 1500, speed = 710): boolean {
  if (!body.button || time < body.cooldownUntil) return false
  const intent = Math.hypot(body.moveX, body.moveY)
  const magnitude = intent > 0.02 ? intent : Math.hypot(body.vx, body.vy)
  if (magnitude < 0.02) return false
  body.vx = (intent > 0.02 ? body.moveX : body.vx) / magnitude * speed
  body.vy = (intent > 0.02 ? body.moveY : body.vy) / magnitude * speed
  body.cooldownUntil = time + cooldown
  return true
}

export function rankPoints(bodies: PartyBody[], ranks: ReadonlyMap<string, number>): Record<string, number> {
  const order = bodies.map(({ id }) => ranks.get(id) ?? Infinity).sort((a, b) => a - b)
  return Object.fromEntries(bodies.map(({ id }) => {
    const rank = ranks.get(id) ?? Infinity
    return [id, Math.round(100 * order.lastIndexOf(rank) / Math.max(1, order.length - 1))]
  }))
}

export function ratioPoints(bodies: PartyBody[], value: (body: PartyBody) => number): Record<string, number> {
  const values = bodies.map(value)
  const highest = Math.max(0, ...values)
  return Object.fromEntries(bodies.map(({ id }, index) => [id, highest ? Math.round(100 * Math.max(0, values[index]) / highest) : 0]))
}

export function balancePoints(bodies: PartyBody[], value: (body: PartyBody) => number): Record<string, number> {
  const values = bodies.map(value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  return Object.fromEntries(bodies.map(({ id }, index) => [id, Math.round(100 * (values[index] - low + 1) / (high - low + 1))]))
}
