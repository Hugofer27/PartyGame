import { t } from './i18n.ts'
import {
  boundBody, bumpBodies, dash, distance, moveBody, rankPoints, ratioPoints,
  type PartyBody, type PartyGameFactory, type PartyWorld,
} from './live-party-core.ts'

type Position = { x: number; y: number }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} s`

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
}

function arena(ctx: CanvasRenderingContext2D, world: PartyWorld, floor: string, markings: string) {
  ctx.fillStyle = floor
  ctx.fillRect(0, 0, world.width, world.height)
  ctx.fillStyle = markings
  ctx.beginPath()
  for (let y = 30; y < world.height; y += 60) {
    for (let x = 20; x < world.width; x += 60) {
      ctx.moveTo(x + 2.2, y)
      ctx.arc(x, y, 2.2, 0, Math.PI * 2)
    }
  }
  ctx.fill()
}

function stop(body: PartyBody) {
  body.vx = 0
  body.vy = 0
}

function go(body: PartyBody, target: Position, button = false, settleDistance = 45) {
  const length = Math.max(settleDistance, distance(body, target))
  return { x: (target.x - body.x) / length, y: (target.y - body.y) / length, button }
}

function inside(world: PartyWorld, target: Position, padding: number) {
  return { x: clamp(target.x, padding, world.width - padding), y: clamp(target.y, padding, world.height - padding) }
}

function closest<T extends Position>(origin: Position, candidates: T[]): T | undefined {
  let best: T | undefined
  let minimum = Infinity
  for (const candidate of candidates) {
    const gap = distance(origin, candidate)
    if (gap < minimum) { best = candidate; minimum = gap }
  }
  return best
}

function eliminate(body: PartyBody, ranks: Map<string, number>, time: number) {
  ranks.set(body.id, time)
  body.active = false
  stop(body)
}

const tag: PartyGameFactory = (world) => {
  const held = new Map<string, number>()
  let carrier = world.bodies[Math.floor(world.random() * world.bodies.length)]
  let previous: PartyBody | undefined
  let receivedAt = -Infinity
  let elapsed = 0

  return {
    update(dt, time) {
      const sinceUpdate = time - elapsed
      elapsed = time
      if (carrier) held.set(carrier.id, (held.get(carrier.id) ?? 0) + sinceUpdate)
      for (const body of world.bodies) {
        dash(body, time, body === carrier ? 1000 : 1500)
        moveBody(body, dt, 365)
        boundBody(world, body)
      }
      if (carrier) {
        const touching = world.bodies.filter((body) => body !== carrier
          && (body !== previous || time >= receivedAt + 1000)
          && distance(body, carrier) <= body.r + carrier.r)
        const next = closest(carrier, touching)
        if (next) { previous = carrier; carrier = next; receivedAt = time }
      }
      bumpBodies(world.bodies, 0.28)
      for (const body of world.bodies) boundBody(world, body)
    },
    draw(ctx, time) {
      arena(ctx, world, '#e9deff', '#baa9e2')
      if (!carrier) return
      const radius = carrier.r + 18
      circle(ctx, carrier.x, carrier.y, radius + 6 * (1 + Math.sin(time / 170)))
      ctx.fillStyle = '#d9ef56'
      ctx.fill()
      ctx.strokeStyle = '#462091'
      ctx.lineWidth = 7
      ctx.stroke()
      if (time < receivedAt + 1000) {
        ctx.beginPath()
        ctx.arc(carrier.x, carrier.y, radius + 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - (time - receivedAt) / 1000))
        ctx.strokeStyle = '#462091'
        ctx.lineWidth = 5
        ctx.stroke()
      }
    },
    stat(body) {
      return body === carrier ? t('Tiene la mancha', 'It') : seconds(elapsed - (held.get(body.id) ?? 0))
    },
    points() {
      return ratioPoints(world.bodies, (body) => elapsed - (held.get(body.id) ?? 0))
    },
    bot(body, time) {
      const rival = body === carrier ? closest(body, world.bodies.filter((other) => other !== body
        && (other !== previous || time >= receivedAt + 1000))) : carrier
      if (!rival) return { x: 0, y: 0 }
      const gap = distance(body, rival)
      if (body === carrier) {
        return go(body, { x: rival.x + rival.vx * 0.16, y: rival.y + rival.vy * 0.16 }, gap > 100 && gap < 440)
      }
      const angle = Math.atan2(body.y - rival.y, body.x - rival.x)
      const away = inside(world, { x: body.x + 310 * Math.cos(angle), y: body.y + 310 * Math.sin(angle) }, 95)
      if (distance(body, away) > 115) return go(body, away, gap < 260)
      const side = Math.sin(body.index * 2) < 0 ? -1 : 1
      const lateral = inside(world, { x: body.x - 340 * Math.sin(angle) * side, y: body.y + 340 * Math.cos(angle) * side }, 110)
      return go(body, lateral, gap < 210)
    },
  }
}

type Stone = Position & { r: number; impact: number; landed: boolean }
const HAIL_WARNING = 1200

const hail: PartyGameFactory = (world) => {
  const stones: Stone[] = []
  const hits = new Map<string, number>()
  let nextWave = 650

  return {
    update(dt, time) {
      if (time >= nextWave) {
        const pressure = time / world.duration
        const count = 1 + Math.floor(pressure * 4)
        const targets = world.bodies.filter((body) => time >= body.statusUntil)
        const target = targets[Math.floor(world.random() * targets.length)]
        const focus = target && { x: target.x + target.vx * 0.32, y: target.y + target.vy * 0.32 }
        const angle = pressure >= 0.5 ? world.random() * Math.PI * 2 : 0
        for (let i = 0; i < count; i++) {
          const r = 67 + world.random() * 30
          let aim = { x: world.random() * world.width, y: world.random() * world.height }
          if (focus && i === 0) aim = focus
          if (focus && i >= 1 && i <= 2 && pressure >= 0.5) {
            const offset = angle + (i - 1) * Math.PI * 0.7
            aim = { x: focus.x + 130 * Math.cos(offset), y: focus.y + 130 * Math.sin(offset) }
          }
          const spot = inside(world, aim, r / 2)
          stones.push({ ...spot, r, impact: time + HAIL_WARNING + i * 105, landed: false })
        }
        nextWave = time + 1250 - 540 * pressure
      }
      for (const body of world.bodies) {
        if (time < body.statusUntil) continue
        dash(body, time)
        moveBody(body, dt)
        boundBody(world, body)
      }
      for (const stone of stones) {
        if (stone.landed || time < stone.impact) continue
        stone.landed = true
        for (const body of world.bodies) {
          if (distance(body, stone) > stone.r + body.r * 0.55) continue
          hits.set(body.id, (hits.get(body.id) ?? 0) + 1)
          body.statusUntil = time + 1500
          stop(body)
        }
      }
      for (let i = stones.length - 1; i >= 0; i--) {
        if (time > stones[i].impact + 300) stones.splice(i, 1)
      }
    },
    draw(ctx, time) {
      arena(ctx, world, '#cedff9', '#88a8ca')
      for (const stone of stones) {
        const remaining = stone.impact - time
        if (remaining > HAIL_WARNING) continue
        circle(ctx, stone.x, stone.y, stone.r)
        if (remaining > 0) {
          const warning = 1 - remaining / HAIL_WARNING
          ctx.fillStyle = `rgba(50, 33, 120, ${0.25 + warning * 0.35})`
          ctx.fill()
          ctx.strokeStyle = remaining < 300 ? '#68278d' : '#2b285a'
          ctx.lineWidth = remaining < 300 ? 10 : 6
          ctx.stroke()
          circle(ctx, stone.x, stone.y, stone.r * warning)
          ctx.fillStyle = '#ffffffb3'
          ctx.fill()
        } else {
          ctx.fillStyle = `rgba(251, 254, 255, ${Math.max(0, 1 + remaining / 300)})`
          ctx.fill()
        }
      }
    },
    stat(body, time) {
      const count = hits.get(body.id) ?? 0
      if (time < body.statusUntil) return t(`Congelado · ${count}`, `Frozen · ${count}`)
      return count === 1 ? t('1 golpe', '1 hit') : t(`${count} golpes`, `${count} hits`)
    },
    points() {
      const blows = world.bodies.map((body) => hits.get(body.id) ?? 0)
      const minimum = Math.min(...blows)
      return Object.fromEntries(world.bodies.map((body, i) => [body.id, Math.round(100 * (minimum + 1) / (blows[i] + 1))]))
    },
    bot(body, time) {
      const reactionWindow = 260 + (body.index % 5) * 37
      const danger = stones.filter((stone) => stone.impact > time && stone.impact - time <= reactionWindow
        && distance(stone, body) < stone.r + body.r + 90)
      if (!danger.length) {
        const angle = body.index * Math.PI * 2 / world.bodies.length + time / 2300
        return go(body, { x: world.width * 0.5 + 320 * Math.cos(angle), y: world.height * 0.5 + 225 * Math.sin(angle) }, false, 320)
      }
      let best: Position = body
      let clearance = -Infinity
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6 + body.index * 0.11
        const candidate = inside(world, { x: body.x + Math.cos(angle) * 190, y: body.y + Math.sin(angle) * 190 }, body.r)
        const gap = Math.min(...danger.map((stone) => distance(candidate, stone) - stone.r))
        if (gap > clearance) { best = candidate; clearance = gap }
      }
      return go(body, best, danger.some((stone) => stone.impact - time < 255 && distance(body, stone) < stone.r + body.r))
    },
  }
}

const COLUMNS = 12
const ROWS = 7
const TILE_BREAK = 800
const TILE_JUMP = 500
const CARDINAL_MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const tiles: PartyGameFactory = (world) => {
  const width = world.width / COLUMNS
  const height = world.height / ROWS
  const fallAt = new Float64Array(COLUMNS * ROWS).fill(Infinity)
  const ranks = new Map<string, number>()
  const goals = new Map<string, { index: number; jump: boolean }>()
  const cellAt = (x: number, y: number) => clamp(Math.floor(y / height), 0, ROWS - 1) * COLUMNS
    + clamp(Math.floor(x / width), 0, COLUMNS - 1)
  const center = (index: number) => ({ x: (index % COLUMNS + 0.5) * width, y: (Math.floor(index / COLUMNS) + 0.5) * height })
  const remaining = () => world.bodies.length - ranks.size
  for (const body of world.bodies) Object.assign(body, center(cellAt(body.x, body.y)))

  return {
    update(dt, time) {
      for (const body of world.bodies) {
        if (!body.active) continue
        if (body.button && time >= body.cooldownUntil) {
          body.jumpUntil = time + TILE_JUMP
          body.cooldownUntil = time + 2000
        }
        moveBody(body, dt, 440, time < body.jumpUntil ? 1.15 : 1)
        boundBody(world, body)
        if (time < body.jumpUntil) continue
        const tile = cellAt(body.x, body.y)
        if (time >= fallAt[tile]) eliminate(body, ranks, time)
        else if (fallAt[tile] === Infinity) fallAt[tile] = time + TILE_BREAK
      }
    },
    draw(ctx, time) {
      arena(ctx, world, '#302048', '#564274')
      for (let i = 0; i < fallAt.length; i++) {
        const left = i % COLUMNS * width + 4
        const top = Math.floor(i / COLUMNS) * height + 4
        const life = fallAt[i] - time
        if (life <= 0) continue
        ctx.beginPath()
        ctx.roundRect(left, top, width - 8, height - 8, 12)
        ctx.fillStyle = life === Infinity ? i % 2 ? '#e5d6ff' : '#cdb7f0' : life > 360 ? '#ffd273' : '#fb935e'
        ctx.fill()
        if (life === Infinity) continue
        ctx.beginPath()
        ctx.moveTo(left + width * 0.12, top + height * 0.3)
        ctx.lineTo(left + width * 0.43, top + height * 0.46)
        ctx.lineTo(left + width * 0.29, top + height * 0.68)
        ctx.lineTo(left + width * 0.74, top + height * 0.77)
        ctx.moveTo(left + width * 0.43, top + height * 0.46)
        ctx.lineTo(left + width * 0.81, top + height * 0.25)
        ctx.strokeStyle = '#5e293d'
        ctx.lineWidth = 6
        ctx.stroke()
      }
    },
    stat(body) { return body.active ? t('En pie', 'Standing') : t('Fuera', 'Out') },
    points() { return rankPoints(world.bodies, ranks) },
    finished() { return remaining() <= 1 },
    bot(body, time) {
      if (!body.active) return { x: 0, y: 0 }
      const current = cellAt(body.x, body.y)
      const goal = goals.get(body.id)
      if (goal && current !== goal.index && fallAt[goal.index] > time + 200) {
        return go(body, center(goal.index), goal.jump && time >= body.cooldownUntil)
      }
      if (time < body.jumpUntil) return { x: 0, y: 0 }
      if (fallAt[current] > time + 445) return go(body, center(current))
      const column = current % COLUMNS
      const row = Math.floor(current / COLUMNS)
      let best: { index: number; jump: boolean } | undefined
      let bestRank = -Infinity
      for (const [dx, dy] of CARDINAL_MOVES) {
        let crossedHole = false
        for (let stride = 1; stride <= 2; stride++) {
          const x = column + dx * stride
          const y = row + dy * stride
          if (x < 0 || x >= COLUMNS || y < 0 || y >= ROWS) break
          const index = y * COLUMNS + x
          const target = center(index)
          const travel = distance(body, target) / 0.38
          const jump = crossedHole && time >= body.cooldownUntil && travel < 570
          if (fallAt[index] <= time + travel + 240) { crossedHole = true; continue }
          if (crossedHole && !jump) break
          if (stride > 1 && !jump) break
          const isolation = Math.min(240, ...world.bodies.filter((other) => other !== body && other.active).map((other) => distance(other, target)))
          let exits = 0
          for (const [stepX, stepY] of CARDINAL_MOVES) {
            const neighborX = x + stepX
            const neighborY = y + stepY
            if (neighborX < 0 || neighborX >= COLUMNS || neighborY < 0 || neighborY >= ROWS) continue
            if (fallAt[neighborY * COLUMNS + neighborX] > time + travel + 750) exits++
          }
          const rank = exits * 1.2 + isolation / 80 - Number(jump) * 2 + world.random() * 0.7
          if (rank > bestRank) { best = { index, jump }; bestRank = rank }
        }
      }
      if (!best) return { x: 0, y: 0, button: time >= body.cooldownUntil && time > fallAt[current] - 150 }
      goals.set(body.id, best)
      return go(body, center(best.index), best.jump)
    },
  }
}

const THRONE_RADIUS = 158
const THRONE_TURN = 8000

const throne: PartyGameFactory = (world) => {
  const held = new Map<string, number>()
  let marker: Position = { x: world.width * 0.5, y: world.height * 0.5 }
  let nextTurn = THRONE_TURN
  let occupants: PartyBody[] = []

  return {
    update(dt, time) {
      if (time >= nextTurn) {
        let next = { x: world.width * (marker.x < world.width * 0.5 ? 0.71 : 0.29), y: world.height * 0.5 }
        for (let i = 0; i < 9; i++) {
          const candidate = inside(world, { x: world.random() * world.width, y: world.random() * world.height }, THRONE_RADIUS + 40)
          if (distance(marker, candidate) < THRONE_RADIUS * 2.6) continue
          next = candidate
          break
        }
        marker = next
        nextTurn += THRONE_TURN
      }
      for (const body of world.bodies) {
        dash(body, time, 1200, 950)
        moveBody(body, dt, 360)
        boundBody(world, body)
      }
      bumpBodies(world.bodies, 1)
      for (const body of world.bodies) boundBody(world, body)
      occupants = world.bodies.filter((body) => distance(body, marker) <= THRONE_RADIUS)
      if (occupants.length === 1) {
        const id = occupants[0].id
        held.set(id, (held.get(id) ?? 0) + dt * 1000)
      }
    },
    draw(ctx, time) {
      arena(ctx, world, '#ead9f2', '#bda0cb')
      const color = occupants.length === 1 ? occupants[0].color : '#583686'
      circle(ctx, marker.x, marker.y, THRONE_RADIUS)
      ctx.fillStyle = occupants.length > 1 ? '#f5abc6' : '#e4f07a'
      ctx.fill()
      ctx.lineWidth = 10
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(marker.x, marker.y, THRONE_RADIUS + 15, -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * clamp((nextTurn - time) / THRONE_TURN, 0, 1))
      ctx.lineWidth = 8
      ctx.strokeStyle = '#3c284d'
      ctx.stroke()
      ctx.fillStyle = '#321c44'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '700 34px "Bricolage Grotesque Variable", sans-serif'
      ctx.fillText(occupants.length > 1 ? t('En disputa', 'Contested') : t('El trono', 'The throne'), marker.x, marker.y - 85)
    },
    stat(body) { return seconds(held.get(body.id) ?? 0) },
    points() { return ratioPoints(world.bodies, (body) => held.get(body.id) ?? 0) },
    bot(body, time) {
      const rival = closest(body, occupants.filter((other) => other !== body))
      if (!rival) return go(body, marker, distance(body, marker) > 430)
      const gap = distance(body, rival)
      const angle = Math.atan2(rival.y - marker.y, rival.x - marker.x)
      const pushFrom = { x: rival.x - 120 * Math.cos(angle), y: rival.y - 120 * Math.sin(angle) }
      if (gap < 195 && time >= body.cooldownUntil && distance(body, pushFrom) < 105) return go(body, rival, true)
      return go(body, pushFrom)
    },
  }
}

type Cushion = Position & { sitter?: PartyBody }
const CUSHION_RADIUS = 54
const CHAIR_RUSH = 4200

const chairs: PartyGameFactory = (world) => {
  let cushions: Cushion[] = []
  let turnEnds = 2600 + world.random() * 900
  let rushing = false
  const ranks = new Map<string, number>()
  const seated = new Set<string>()
  const remaining = () => world.bodies.length - ranks.size

  function placeCushion(active: PartyBody[]) {
    let best = { x: world.width / 2, y: world.height / 2 }
    let bestSpace = -Infinity
    function consider(candidate: Position) {
      const seatSpace = Math.min(...cushions.map((cushion) => distance(candidate, cushion)))
      if (seatSpace < CUSHION_RADIUS * 2.3) return
      const space = Math.min(seatSpace, ...active.map((body) => distance(candidate, body) + 38))
      if (space > bestSpace) { best = candidate; bestSpace = space }
    }
    for (let attempt = 0; attempt < 22 && bestSpace < 225; attempt++) {
      consider({ x: 90 + world.random() * (world.width - 180), y: 145 + world.random() * (world.height - 240) })
    }
    if (bestSpace === -Infinity) {
      for (const y of [0.25, 0.52, 0.8]) {
        for (const x of [0.18, 0.5, 0.82]) consider({ x: world.width * x, y: world.height * y })
      }
    }
    return best
  }

  function switchLight(time: number) {
    if (rushing) {
      if (seated.size > 0) {
        for (const body of world.bodies) {
          if (body.active && !seated.has(body.id)) eliminate(body, ranks, time)
        }
      }
      cushions = []
      seated.clear()
      turnEnds = time + 2100 + world.random() * 1400
    } else {
      const active = world.bodies.filter((body) => body.active)
      for (let i = 0; i < active.length - 1; i++) {
        cushions.push(placeCushion(active))
      }
      turnEnds = time + CHAIR_RUSH
    }
    rushing = !rushing
  }

  return {
    update(dt, time) {
      if (time >= turnEnds) switchLight(time)
      for (const body of world.bodies) {
        if (!body.active || seated.has(body.id)) continue
        dash(body, time)
        moveBody(body, dt, 370)
        boundBody(world, body)
      }
      if (!rushing) { bumpBodies(world.bodies, 0.16); return }
      for (const cushion of cushions) {
        if (cushion.sitter) continue
        const claimant = closest(cushion, world.bodies.filter((body) => body.active && !seated.has(body.id)))
        if (!claimant || distance(cushion, claimant) > CUSHION_RADIUS) continue
        cushion.sitter = claimant
        seated.add(claimant.id)
        Object.assign(claimant, { x: cushion.x, y: cushion.y })
        stop(claimant)
      }
      if (cushions.every((cushion) => cushion.sitter)) switchLight(time)
    },
    draw(ctx, time) {
      arena(ctx, world, rushing ? '#f7d9e6' : '#deefd8', rushing ? '#cb8aa8' : '#88ac92')
      for (const cushion of cushions) {
        ctx.beginPath()
        ctx.roundRect(cushion.x - CUSHION_RADIUS, cushion.y - CUSHION_RADIUS * 0.78, CUSHION_RADIUS * 2, CUSHION_RADIUS * 1.56, 27)
        ctx.fillStyle = cushion.sitter?.color ?? '#f6d74c'
        ctx.fill()
        ctx.strokeStyle = '#52234c'
        ctx.lineWidth = 7
        ctx.stroke()
        if (cushion.sitter) continue
        circle(ctx, cushion.x, cushion.y, 18)
        ctx.strokeStyle = '#52234c'
        ctx.lineWidth = 5
        ctx.stroke()
      }
      const center = world.width / 2
      ctx.beginPath()
      ctx.roundRect(center - 220, 21, 440, 67, 26)
      ctx.fillStyle = rushing ? '#9b2444' : '#165b47'
      ctx.fill()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '700 31px "Bricolage Grotesque Variable", sans-serif'
      ctx.fillStyle = '#fff'
      const remainingTime = Math.max(0, Math.ceil((turnEnds - time) / 1000))
      ctx.fillText(rushing ? t(`¡A sentarse! · ${remainingTime} s`, `Find a seat! · ${remainingTime} s`)
        : t('Muévanse', 'Keep moving'), center, 55)
    },
    stat(body) {
      if (!body.active) return t('Fuera', 'Out')
      return seated.has(body.id) ? t('A salvo', 'Safe') : t('En pista', 'Playing')
    },
    points() { return rankPoints(world.bodies, ranks) },
    finished() { return remaining() <= 1 },
    bot(body, time) {
      if (!body.active || seated.has(body.id)) return { x: 0, y: 0 }
      const cushion = closest(body, cushions.filter(({ sitter }) => !sitter))
      if (cushion) return go(body, cushion, distance(body, cushion) > 185)
      const angle = time / 1250 + body.index * Math.PI * 2 / world.bodies.length
      return go(body, { x: world.width / 2 + 390 * Math.cos(angle), y: world.height / 2 + 240 * Math.sin(angle) })
    },
  }
}

export const partyGamesA: Record<string, PartyGameFactory> = { tag, hail, tiles, throne, chairs }
