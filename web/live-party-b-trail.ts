import { t } from './i18n.ts'
import { circle, clamp, turnAngle, type Point } from './live-party-b-geometry.ts'
import { distance, rankPoints, type PartyBody, type PartyGameFactory } from './live-party-core.ts'

type TrailNode = Point & { owner: string; time: number }
type Trail = { angle: number; nodes: TrailNode[]; path?: Path2D; drawn: number; exitTime?: number }

const CELL = 40
const MARGIN = 48
const SPEED = 315
const TURN_RATE = 7.2
const COLLISION = 27
const JUMP_TIME = 350

export const makeTrail: PartyGameFactory = (world) => {
  const { width, height, bodies } = world
  const cx = width / 2
  const cy = height / 2
  const trails = new Map<string, Trail>()
  const field = new Map<number, TrailNode[]>()
  const cols = Math.ceil(width / CELL)
  let active = bodies.length

  function mark(body: PartyBody, time: number) {
    const node: TrailNode = { x: body.x, y: body.y, owner: body.id, time }
    trails.get(body.id)!.nodes.push(node)
    const key = Math.floor(node.y / CELL) * cols + Math.floor(node.x / CELL)
    const bucket = field.get(key)
    if (bucket) bucket.push(node)
    else field.set(key, [node])
  }

  for (const body of bodies) {
    const angle = body.index / bodies.length * Math.PI * 2 - Math.PI / 2
    body.r = 24
    body.x = cx + Math.cos(angle) * (width / 2 - 190)
    body.y = cy + Math.sin(angle) * (height / 2 - 145)
    trails.set(body.id, { angle: Math.atan2(cy - body.y, cx - body.x) + 0.55, nodes: [], drawn: 0 })
    mark(body, 0)
  }

  function touchesWall({ x, y }: Point, radius: number) {
    return x - radius <= MARGIN || x + radius >= width - MARGIN || y - radius <= MARGIN || y + radius >= height - MARGIN
  }

  function touchesTrail(point: Point, owner: string, time: number) {
    const col = Math.floor(point.x / CELL)
    const row = Math.floor(point.y / CELL)
    for (let y = row - 1; y <= row + 1; y++) {
      for (let x = col - 1; x <= col + 1; x++) {
        const bucket = field.get(y * cols + x)
        if (!bucket) continue
        for (const node of bucket) {
          if (node.owner === owner && time - node.time < 150) continue
          if (distance(point, node) < COLLISION) return true
        }
      }
    }
    return false
  }

  return {
    update(dt, time) {
      const heads = bodies.filter(({ active }) => active)
      for (const body of heads) {
        const trail = trails.get(body.id)!
        if (Math.hypot(body.moveX, body.moveY) > 0.16) {
          const angle = Math.atan2(body.moveY, body.moveX)
          const step = TURN_RATE * dt
          trail.angle += clamp(turnAngle(angle - trail.angle), -step, step)
        }
        if (body.button && time >= body.cooldownUntil) {
          body.jumpUntil = time + JUMP_TIME
          body.cooldownUntil = time + 3_000
        }
        body.vx = Math.cos(trail.angle) * SPEED
        body.vy = Math.sin(trail.angle) * SPEED
        body.x += body.vx * dt
        body.y += body.vy * dt
      }

      const collisions = new Set(heads.filter((body) => touchesWall(body, body.r) || body.jumpUntil <= time && touchesTrail(body, body.id, time)))
      for (let i = 0; i < heads.length; i++) {
        const first = heads[i]
        if (first.jumpUntil > time) continue
        for (let j = i + 1; j < heads.length; j++) {
          const second = heads[j]
          if (second.jumpUntil <= time && distance(first, second) < first.r + second.r - 9) {
            collisions.add(first)
            collisions.add(second)
          }
        }
      }
      for (const body of heads) {
        const trail = trails.get(body.id)!
        if (collisions.has(body)) {
          trail.exitTime = time
          body.active = false
          active--
        } else if (distance(body, trail.nodes[trail.nodes.length - 1]) >= 9) mark(body, time)
      }
    },
    draw(context, time) {
      context.fillStyle = '#d8c8f2'
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#f5effc'
      context.fillRect(MARGIN, MARGIN, width - MARGIN * 2, height - MARGIN * 2)
      context.strokeStyle = '#ac94c855'
      context.lineWidth = 2
      context.beginPath()
      for (let x = MARGIN + 58; x < width - MARGIN; x += 58) {
        context.moveTo(x, MARGIN)
        context.lineTo(x, height - MARGIN)
      }
      for (let y = MARGIN + 58; y < height - MARGIN; y += 58) {
        context.moveTo(MARGIN, y)
        context.lineTo(width - MARGIN, y)
      }
      context.stroke()
      context.lineWidth = 9
      context.strokeStyle = '#65527d'
      context.strokeRect(MARGIN, MARGIN, width - MARGIN * 2, height - MARGIN * 2)

      context.lineJoin = context.lineCap = 'round'
      for (const body of bodies) {
        const trail = trails.get(body.id)!
        trail.path ??= new Path2D()
        for (; trail.drawn < trail.nodes.length; trail.drawn++) {
          const { x, y } = trail.nodes[trail.drawn]
          if (trail.drawn === 0) trail.path.moveTo(x, y)
          else trail.path.lineTo(x, y)
        }
        context.lineWidth = 17
        context.strokeStyle = '#423553'
        context.stroke(trail.path)
        context.lineWidth = 10
        context.strokeStyle = body.color
        context.stroke(trail.path)
        if (body.active && body.jumpUntil > time) circle(context, body.x, body.y, body.r + 17, '#f9eaff90', body.color, 5)
        if (trail.exitTime !== undefined && time - trail.exitTime < 500) {
          circle(context, body.x, body.y, 20 + (time - trail.exitTime) * 0.1, '#f6def45a', body.color, 6)
        }
      }
    },
    stat(body) { return body.active ? t('En pista', 'In play') : t('Fuera', 'Out') },
    points() { return rankPoints(bodies, new Map(bodies.map(({ id }) => [id, trails.get(id)!.exitTime ?? world.duration + 1]))) },
    finished() { return active <= 1 },
    bot(body, time) {
      const trail = trails.get(body.id)!
      let direction = trail.angle
      let best = -Infinity
      let jump = false
      const canJump = time >= body.cooldownUntil
      for (const turn of [0, -0.23, 0.23, -0.5, 0.5, -0.83, 0.83, -1.2, 1.2]) {
        const angle = trail.angle + turn
        let clearance = 0
        let jumpable = false
        for (let gap = 32; gap <= 256; gap += 32) {
          const position = { x: body.x + Math.cos(angle) * gap, y: body.y + Math.sin(angle) * gap }
          if (touchesWall(position, body.r + 12)) break
          if (touchesTrail(position, body.id, time)) {
            if (canJump && gap < SPEED * JUMP_TIME / 1_000 - COLLISION) jumpable = true
            else break
          }
          clearance = gap
        }
        const score = clearance - Math.abs(turn) * 55 - (jumpable ? 58 : 0)
        if (score > best) {
          best = score
          direction = angle
          jump = jumpable
        }
      }
      return { x: Math.cos(direction), y: Math.sin(direction), button: jump }
    },
  }
}
