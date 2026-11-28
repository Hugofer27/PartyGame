import { t } from './i18n.ts'
import { aim, circle, clamp, turnAngle, type Point } from './live-party-b-geometry.ts'
import { balancePoints, boundBody, bumpBodies, distance, moveBody, type PartyBody, type PartyGameFactory } from './live-party-core.ts'

const TAU = Math.PI * 2

function playerDirection(body: PartyBody, facing: Map<string, Point>) {
  const magnitude = Math.hypot(body.moveX, body.moveY)
  if (magnitude > 0.12) facing.set(body.id, { x: body.moveX / magnitude, y: body.moveY / magnitude })
  return facing.get(body.id)!
}

type Football = Point & { vx: number; vy: number; last?: PartyBody; ready: number; index: number }
type Goal = { owner: PartyBody; angle: number; marker: Point; flashUntil: number }

export const makeGoal: PartyGameFactory = (world) => {
  const { width, height, bodies, random } = world
  const center = { x: width / 2, y: height / 2 }
  const radius = Math.min(height / 2 - 50, width / 2 - 100)
  const ballRadius = 23
  const halfGoal = Math.PI * 0.77 / bodies.length
  const facing = new Map<string, Point>()
  const records = new Map(bodies.map(({ id }) => [id, { goals: 0, conceded: 0 }]))
  const goals: Goal[] = []
  const balls: Football[] = []
  const twoBalls = bodies.length >= 5

  for (const body of bodies) {
    const angle = body.index / bodies.length * TAU - Math.PI / 2
    const x = Math.cos(angle)
    const y = Math.sin(angle)
    body.r = 34
    body.x = center.x + x * radius * 0.68
    body.y = center.y + y * radius * 0.68
    facing.set(body.id, { x: -x, y: -y })
    goals.push({ owner: body, angle, marker: { x: center.x + x * radius, y: center.y + y * radius }, flashUntil: 0 })
  }

  function resetBall(ball: Football, ready: number) {
    const offset = twoBalls ? (ball.index === 0 ? -88 : 88) : 0
    const angle = random() * TAU
    Object.assign(ball, { x: center.x + offset, y: center.y, vx: Math.cos(angle) * 55, vy: Math.sin(angle) * 55, ready, last: undefined })
  }

  for (let index = 0; index < (twoBalls ? 2 : 1); index++) {
    const ball = { x: 0, y: 0, vx: 0, vy: 0, ready: 0, index }
    resetBall(ball, 0)
    balls.push(ball)
  }

  function stayInField(body: PartyBody) {
    if (distance(body, center) <= radius - body.r - 4) return
    const normal = aim(center, body)
    body.x = center.x + normal.x * (radius - body.r - 4)
    body.y = center.y + normal.y * (radius - body.r - 4)
    const outward = Math.max(0, body.vx * normal.x + body.vy * normal.y)
    body.vx -= outward * normal.x
    body.vy -= outward * normal.y
  }

  function moveBall(ball: Football, dt: number, time: number) {
    if (time < ball.ready) return
    const friction = Math.exp(-0.93 * dt)
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    ball.vx *= friction
    ball.vy *= friction
    for (const body of bodies) {
      if (distance(body, ball) >= body.r + ballRadius) continue
      const normal = distance(body, ball) < 1 ? facing.get(body.id)! : aim(body, ball)
      ball.x = body.x + normal.x * (body.r + ballRadius + 0.5)
      ball.y = body.y + normal.y * (body.r + ballRadius + 0.5)
      const closing = Math.max(0, (body.vx - ball.vx) * normal.x + (body.vy - ball.vy) * normal.y)
      ball.vx += normal.x * (closing * 1.31 + 15)
      ball.vy += normal.y * (closing * 1.31 + 15)
      ball.last = body
    }
    for (const body of bodies) {
      if (!body.button || time < body.cooldownUntil || distance(body, ball) > body.r + ballRadius + 27) continue
      const direction = facing.get(body.id)!
      const relative = aim(body, ball)
      if (direction.x * relative.x + direction.y * relative.y < 0.24) continue
      body.cooldownUntil = time + 1_000
      ball.vx = direction.x * 1_000
      ball.vy = direction.y * 1_000
      ball.last = body
    }
    if (distance(ball, center) <= radius - ballRadius) return
    const angle = Math.atan2(ball.y - center.y, ball.x - center.x)
    const goal = goals.find((entry) => Math.abs(turnAngle(angle - entry.angle)) < halfGoal)
    if (goal) {
      if (distance(ball, center) <= radius + ballRadius * 0.15) return
      goal.flashUntil = time + 780
      records.get(goal.owner.id)!.conceded++
      if (ball.last && ball.last !== goal.owner) records.get(ball.last.id)!.goals++
      resetBall(ball, time + 570)
      return
    }
    const normal = aim(center, ball)
    ball.x = center.x + normal.x * (radius - ballRadius - 1)
    ball.y = center.y + normal.y * (radius - ballRadius - 1)
    const outward = Math.max(0, ball.vx * normal.x + ball.vy * normal.y)
    ball.vx -= outward * normal.x * 1.75
    ball.vy -= outward * normal.y * 1.75
  }

  function separateBalls() {
    if (balls.length < 2) return
    const [a, b] = balls
    const gap = distance(a, b)
    if (gap >= ballRadius * 2) return
    const normal = gap > 0 ? aim(a, b) : { x: 1, y: 0 }
    const push = ballRadius - gap * 0.5
    a.x -= normal.x * push
    a.y -= normal.y * push
    b.x += normal.x * push
    b.y += normal.y * push
    const transfer = Math.max(0, (a.vx - b.vx) * normal.x + (a.vy - b.vy) * normal.y)
    a.vx -= transfer * normal.x
    a.vy -= transfer * normal.y
    b.vx += transfer * normal.x
    b.vy += transfer * normal.y
  }

  return {
    update(dt, time) {
      for (const body of bodies) {
        playerDirection(body, facing)
        moveBody(body, dt, 350)
      }
      bumpBodies(bodies)
      for (const body of bodies) stayInField(body)
      for (const ball of balls) moveBall(ball, dt, time)
      if (balls.every((ball) => ball.ready <= time)) separateBalls()
    },
    draw(context, time) {
      context.fillStyle = '#cbd9ad'
      context.fillRect(0, 0, width, height)
      circle(context, center.x, center.y, radius + 17, '#9cb58c', '#41645a', 5)
      circle(context, center.x, center.y, radius, '#e7efd1', '#36554b', 8)
      circle(context, center.x, center.y, 120, '#e0eac4', '#a1b48c', 5)
      circle(context, center.x, center.y, 9, '#9eb48c')
      for (const goal of goals) {
        const { angle, owner } = goal
        const flash = time < goal.flashUntil
        context.lineCap = 'butt'
        context.lineWidth = flash ? 39 : 28
        context.strokeStyle = '#354d48'
        context.beginPath()
        context.arc(center.x, center.y, radius, angle - halfGoal, angle + halfGoal)
        context.stroke()
        context.lineWidth = flash ? 30 : 19
        context.strokeStyle = flash ? '#fff3b8' : owner.color
        context.stroke()
        const radial = radius * 0.89
        circle(context, center.x + Math.cos(angle) * radial, center.y + Math.sin(angle) * radial, 15, owner.color, '#344b49', 5)
        for (const edge of [-halfGoal, halfGoal]) {
          const x = center.x + Math.cos(angle + edge) * radius
          const y = center.y + Math.sin(angle + edge) * radius
          circle(context, x, y, 8, '#fcf9e8', '#344b49', 3)
        }
      }
      for (const ball of balls) {
        const respawn = Math.max(0, ball.ready - time)
        context.globalAlpha = respawn ? 1 - respawn / 760 : 1
        circle(context, ball.x + 2, ball.y + 6, ballRadius + 2, '#36554b33')
        circle(context, ball.x, ball.y, ballRadius, '#fff8ea', '#323947', 4)
        if (ball.last) circle(context, ball.x, ball.y, ballRadius + 5, '#0000', ball.last.color, 5)
        context.fillStyle = '#394052'
        context.beginPath()
        for (let i = 0; i < 5; i++) {
          const angle = i * TAU / 5 + ball.x / 55
          context.lineTo(ball.x + Math.cos(angle) * 10, ball.y + Math.sin(angle) * 10)
        }
        context.closePath()
        context.fill()
      }
      context.globalAlpha = 1
    },
    stat(body) {
      const { goals, conceded } = records.get(body.id)!
      return t(`${goals} a favor · ${conceded} en contra`, `${goals} scored · ${conceded} conceded`)
    },
    points() {
      return balancePoints(bodies, (body) => {
        const { goals, conceded } = records.get(body.id)!
        return goals - conceded
      })
    },
    bot(body, time) {
      const ball = balls.reduce((nearest, entry) => distance(body, entry) < distance(body, nearest) ? entry : nearest)
      const home = goals[body.index]
      const enemyGoals = goals.filter(({ owner }) => owner !== body)
      const target = enemyGoals.reduce((best, goal) => distance(ball, goal.marker) < distance(ball, best.marker) ? goal : best)
      const attack = aim(ball, target.marker)
      const behind = { x: ball.x - attack.x * (body.r + ballRadius + 7), y: ball.y - attack.y * (body.r + ballRadius + 7) }
      const reach = body.r + ballRadius + 15
      if (distance(ball, body) < reach) {
        const fromBody = aim(body, ball)
        if (attack.x * fromBody.x + attack.y * fromBody.y > 0.46) {
          return { ...attack, button: time >= body.cooldownUntil }
        }
      }
      if (distance(ball, home.marker) < 130) return aim(body, ball, 14)
      return aim(body, behind, 18)
    },
  }
}

type DodgeBall = Point & { vx: number; vy: number; holder?: PartyBody; thrower?: PartyBody; releaseAt: number; pickupAt: number }

export const makeDodge: PartyGameFactory = (world) => {
  const { width, height, bodies, random } = world
  const ballRadius = 24
  const balls: DodgeBall[] = []
  const facing = new Map<string, Point>()
  const holding = new Map<string, DodgeBall>()
  const records = new Map(bodies.map(({ id }) => [id, { hits: 0, burns: 0 }]))
  const flashes = new Map<string, number>()

  for (const body of bodies) {
    body.r = 33
    facing.set(body.id, aim(body, { x: width / 2, y: height / 2 }))
  }
  for (let i = 0; i < Math.ceil(bodies.length / 2); i++) {
    const x = width / 2 + Math.cos(i * TAU / Math.ceil(bodies.length / 2)) * (bodies.length > 2 ? 147 : 0)
    const y = height / 2 + Math.sin(i * TAU / Math.ceil(bodies.length / 2)) * 140
    balls.push({ x, y, vx: 0, vy: 0, releaseAt: 0, pickupAt: 0 })
  }

  function putDown(ball: DodgeBall, time: number) {
    ball.thrower = undefined
    ball.vx = ball.vy = 0
    ball.x = clamp(ball.x, 75, width - 75)
    ball.y = clamp(ball.y, 89, height - 75)
    ball.pickupAt = time + 320
  }

  function updateBall(ball: DodgeBall, dt: number, time: number) {
    if (ball.holder) {
      const body = ball.holder
      const direction = facing.get(body.id)!
      ball.x = body.x + direction.x * (body.r + 11)
      ball.y = body.y + direction.y * (body.r + 11)
      if (body.button && time >= body.statusUntil && Math.hypot(direction.x, direction.y) > 0) {
        ball.holder = undefined
        ball.thrower = body
        ball.vx = direction.x * 930
        ball.vy = direction.y * 930
        ball.releaseAt = time
        body.cooldownUntil = time + 390
        holding.delete(body.id)
      }
      return
    }
    if (ball.thrower) {
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
      const hit = bodies.find((body) => body !== ball.thrower && time >= body.statusUntil && distance(ball, body) < ballRadius + body.r)
      if (hit) {
        records.get(ball.thrower.id)!.hits++
        records.get(hit.id)!.burns++
        hit.statusUntil = time + 2_000
        flashes.set(hit.id, time + 440)
        putDown(ball, time)
      } else if (ball.x < ballRadius || ball.x > width - ballRadius || ball.y < ballRadius || ball.y > height - ballRadius || time - ball.releaseAt >= 1_330) {
        putDown(ball, time)
      }
      return
    }
    if (time < ball.pickupAt) return
    let carrier: PartyBody | undefined
    let gap = ballRadius + 40
    for (const body of bodies) {
      const separation = distance(ball, body)
      if (!holding.has(body.id) && separation < body.r + ballRadius && separation < gap) {
        carrier = body
        gap = separation
      }
    }
    if (carrier) {
      ball.holder = carrier
      holding.set(carrier.id, ball)
    }
  }

  return {
    update(dt, time) {
      for (const body of bodies) {
        playerDirection(body, facing)
        moveBody(body, dt, 365)
      }
      bumpBodies(bodies, 0.31)
      for (const body of bodies) boundBody(world, body)
      for (const ball of balls) updateBall(ball, dt, time)
    },
    draw(context, time) {
      context.fillStyle = '#eeccbf'
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#fae4ce'
      context.fillRect(43, 56, width - 86, height - 99)
      context.strokeStyle = '#ba7971'
      context.lineWidth = 6
      context.strokeRect(43, 56, width - 86, height - 99)
      context.lineWidth = 4
      context.setLineDash([16, 19])
      context.beginPath()
      context.moveTo(width / 2, 58)
      context.lineTo(width / 2, height - 44)
      context.stroke()
      context.setLineDash([])
      circle(context, width / 2, height / 2, 152, '#f5d9c3', '#c0907a', 4)
      for (const ball of balls) {
        if (ball.thrower) {
          const direction = aim({ x: 0, y: 0 }, { x: ball.vx, y: ball.vy })
          context.lineCap = 'round'
          context.strokeStyle = ball.thrower.color
          context.lineWidth = 10
          context.beginPath()
          context.moveTo(ball.x, ball.y)
          context.lineTo(ball.x - direction.x * 88, ball.y - direction.y * 88)
          context.stroke()
        }
        if (ball.holder) {
          const { x, y } = ball.holder
          const direction = facing.get(ball.holder.id)!
          const tip = { x: x + direction.x * 96, y: y + direction.y * 96 }
          context.strokeStyle = ball.holder.color
          context.lineWidth = 6
          context.beginPath()
          context.moveTo(x + direction.x * 52, y + direction.y * 52)
          context.lineTo(tip.x, tip.y)
          context.stroke()
          context.fillStyle = '#632f47'
          context.beginPath()
          context.moveTo(tip.x + direction.x * 10, tip.y + direction.y * 10)
          context.lineTo(tip.x - direction.x * 3 - direction.y * 12, tip.y - direction.y * 3 + direction.x * 12)
          context.lineTo(tip.x - direction.x * 3 + direction.y * 12, tip.y - direction.y * 3 - direction.x * 12)
          context.closePath()
          context.fill()
        }
        const size = ball.holder ? ballRadius * 0.71 : ballRadius
        circle(context, ball.x, ball.y, size, '#dc5750', '#632f47', 4)
        context.strokeStyle = '#fef2d6'
        context.lineWidth = 4
        context.beginPath()
        context.arc(ball.x, ball.y, size * 0.57, -2.62, -0.94)
        context.stroke()
      }
      for (const body of bodies) {
        if (time >= body.statusUntil) continue
        const flash = Math.max(0, (flashes.get(body.id)! - time) / 440)
        circle(context, body.x, body.y, 47 + flash * 25, '#ffe0af45', '#a4414b', 7)
        const x = body.x + 42
        const y = body.y - 40
        context.strokeStyle = '#a4414b'
        context.lineWidth = 7
        context.beginPath()
        context.moveTo(x - 7, y - 7)
        context.lineTo(x + 7, y + 7)
        context.moveTo(x + 7, y - 7)
        context.lineTo(x - 7, y + 7)
        context.stroke()
      }
    },
    stat(body, time) {
      const { hits, burns } = records.get(body.id)!
      if (time < body.statusUntil) return t(`Quemado · ${hits} / ${burns}`, `Tagged · ${hits} / ${burns}`)
      if (holding.has(body.id)) return t(`Con pelota · ${hits} / ${burns}`, `Has ball · ${hits} / ${burns}`)
      return t(`${hits} aciertos · ${burns} recibidos`, `${hits} hits · ${burns} taken`)
    },
    points() {
      return balancePoints(bodies, (body) => {
        const { hits, burns } = records.get(body.id)!
        return 2 * hits - burns
      })
    },
    bot(body, time) {
      for (const ball of balls) {
        if (!ball.thrower || ball.thrower === body || time < body.statusUntil) continue
        const velocity = { x: ball.vx, y: ball.vy }
        const speedSq = ball.vx ** 2 + ball.vy ** 2
        const arrival = ((body.x - ball.x) * ball.vx + (body.y - ball.y) * ball.vy) / speedSq
        if (arrival <= 0 || arrival > 0.36) continue
        const crossing = { x: ball.x + ball.vx * arrival, y: ball.y + ball.vy * arrival }
        if (distance(body, crossing) > body.r + ballRadius + 22) continue
        const velocityDirection = aim({ x: 0, y: 0 }, velocity)
        const side = (body.x - crossing.x) * -velocityDirection.y + (body.y - crossing.y) * velocityDirection.x
        const sign = side === 0 ? (random() < 0.5 ? -1 : 1) : Math.sign(side)
        return { x: -velocityDirection.y * sign, y: velocityDirection.x * sign }
      }
      if (holding.has(body.id)) {
        const opponents = bodies.filter((rival) => rival !== body && time >= rival.statusUntil)
        const target = opponents.reduce<PartyBody | undefined>((best, other) => !best || distance(body, other) < distance(body, best) ? other : best, undefined)
        if (target) {
          const gap = distance(body, target)
          const lead = gap / 1_050
          const direction = aim(body, { x: target.x + target.vx * lead, y: target.y + target.vy * lead })
          return { ...direction, button: gap < 435 && time >= body.statusUntil && time >= body.cooldownUntil }
        }
      }
      const ball = balls.reduce<DodgeBall | undefined>((best, other) => {
        if (other.holder || other.thrower) return best
        return !best || distance(body, other) < distance(body, best) ? other : best
      }, undefined)
      if (ball) return aim(body, ball, 32)
      const angle = time / 2_400 + body.index * TAU / bodies.length
      return aim(body, { x: width / 2 + Math.cos(angle) * 500, y: height / 2 + Math.sin(angle) * 265 }, 30)
    },
  }
}
