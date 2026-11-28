import { makeDodge, makeGoal } from './live-party-b-ball.ts'
import { aim, circle, clamp, type Point } from './live-party-b-geometry.ts'
import { makeTrail } from './live-party-b-trail.ts'
import { boundBody, bumpBodies, dash, distance, moveBody, ratioPoints, type PartyBody, type PartyGameFactory } from './live-party-core.ts'

const fruitColors = { fruit: '#f05768', gold: '#ffce47', stone: '#676073' } as const
const fruitValues = { fruit: 1, gold: 3, stone: -2 } as const
type Fruit = Point & { kind: keyof typeof fruitValues; speed: number }

function drawFruit(context: CanvasRenderingContext2D, item: Fruit) {
  const { x, y, kind } = item
  if (kind === 'stone') {
    context.fillStyle = fruitColors.stone
    context.strokeStyle = '#332c40'
    context.lineWidth = 4
    context.beginPath()
    context.moveTo(x - 23, y + 7)
    context.lineTo(x - 13, y - 15)
    context.lineTo(x + 9, y - 18)
    context.lineTo(x + 23, y - 1)
    context.lineTo(x + 18, y + 16)
    context.lineTo(x - 14, y + 17)
    context.closePath()
    context.fill()
    context.stroke()
    context.strokeStyle = '#bfb4c5'
    context.beginPath()
    context.moveTo(x + 9, y - 15)
    context.lineTo(x - 3, y - 1)
    context.lineTo(x + 5, y + 5)
    context.stroke()
    return
  }
  if (kind === 'gold') circle(context, x, y, 33, '#ffeeb780')
  circle(context, x, y, 20, fruitColors[kind], kind === 'gold' ? '#a76116' : '#93263e', 4)
  context.fillStyle = '#32775b'
  context.beginPath()
  context.ellipse(x + 8, y - 22, 12, 5, -0.52, 0, 2 * Math.PI)
  context.fill()
  circle(context, x - 6, y - 5, 4, '#fff6df')
}

const makeBasket: PartyGameFactory = (world) => {
  const { width, height, bodies, random } = world
  const rail = height - 137
  const fruit: Fruit[] = []
  const scores = new Map(bodies.map(({ id }) => [id, 0]))
  const feedback = new Map<string, { value: number; until: number }>()
  let nextFruit = 100

  for (const body of bodies) {
    body.r = 42
    body.x = width * (body.index + 1) / (bodies.length + 1)
    body.y = rail
  }

  function placeBaskets() {
    const ordered = [...bodies].sort((a, b) => a.x - b.x)
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < ordered.length; i++) {
        const left = ordered[i - 1]
        const right = ordered[i]
        const overlap = left.r + right.r - (right.x - left.x)
        if (overlap <= 0) continue
        left.x -= overlap * 0.5
        right.x += overlap * 0.5
        if (left.vx > right.vx) {
          const contactSpeed = (left.vx + right.vx) * 0.5
          left.vx = right.vx = contactSpeed
        }
      }
      for (const body of ordered) body.x = clamp(body.x, body.r + 16, width - body.r - 16)
    }
  }

  return {
    update(dt, time) {
      for (const body of bodies) {
        body.moveY = body.vy = 0
        if (time >= body.statusUntil) {
          moveBody(body, dt, 385)
          dash(body, time, 1_450, 790)
          body.y = rail
          body.vy = 0
        } else body.vx = 0
      }
      placeBaskets()

      if (time >= nextFruit) {
        const roll = random()
        fruit.push({ x: 75 + random() * (width - 150), y: -36, kind: roll < 0.18 ? 'stone' : roll < 0.33 ? 'gold' : 'fruit', speed: 265 + random() * 120 })
        nextFruit = time + Math.max(260, 700 - bodies.length * 48) + random() * 150
      }
      for (let i = fruit.length - 1; i >= 0; i--) {
        const item = fruit[i]
        item.y += item.speed * dt
        if (item.y < rail - 37) continue
        let catcher: PartyBody | undefined
        let gap = 57
        for (const body of bodies) {
          const separation = Math.abs(body.x - item.x)
          if (separation < gap && item.y < rail + 20) {
            gap = separation
            catcher = body
          }
        }
        if (catcher) {
          const value = fruitValues[item.kind]
          scores.set(catcher.id, scores.get(catcher.id)! + value)
          feedback.set(catcher.id, { value, until: time + 800 })
          if (item.kind === 'stone') {
            catcher.statusUntil = time + 1_000
            catcher.vx = 0
          }
          fruit.splice(i, 1)
        } else if (item.y > height + 40) fruit.splice(i, 1)
      }
    },
    draw(context, time) {
      context.fillStyle = '#f8e0c6'
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#e9ae85'
      context.fillRect(0, rail + 46, width, height - rail - 46)
      context.fillStyle = '#9e5243'
      context.fillRect(0, rail + 46, width, 7)
      context.strokeStyle = '#ba866f55'
      context.lineWidth = 3
      for (let x = 100; x < width; x += 140) {
        context.beginPath()
        context.moveTo(x, 130)
        context.lineTo(x, rail - 68)
        context.stroke()
      }
      for (const item of fruit) drawFruit(context, item)
      for (const body of bodies) {
        const { x, y, color, statusUntil } = body
        context.beginPath()
        context.moveTo(x - 52, y + 14)
        context.lineTo(x + 52, y + 14)
        context.lineTo(x + 39, y + 47)
        context.lineTo(x - 39, y + 47)
        context.closePath()
        context.fillStyle = color
        context.fill()
        context.lineWidth = 5
        context.strokeStyle = '#4b2b36'
        context.stroke()
        const latest = feedback.get(body.id)
        if (latest && latest.until > time) {
          context.textAlign = 'center'
          context.font = '800 38px "Bricolage Grotesque Variable", sans-serif'
          context.fillStyle = latest.value < 0 ? '#823044' : '#226246'
          context.fillText(`${latest.value > 0 ? '+' : ''}${latest.value}`, x, y - 64 - (800 - latest.until + time) * 0.05)
        }
        if (statusUntil > time) circle(context, x, y, 52, '#fff4bd28', '#8e473a', 5)
      }
    },
    stat(body) { return `${scores.get(body.id)} pts` },
    points() { return ratioPoints(bodies, (body) => scores.get(body.id)!) },
    bot(body, time) {
      const rocks = fruit.filter(({ kind, y }) => kind === 'stone' && y > rail - 160 && y < rail + 30)
      let target = width * (body.index + 1) / (bodies.length + 1)
      let priority = -Infinity
      for (const item of fruit) {
        if (item.kind === 'stone' || item.y > rail - 30) continue
        const landing = (rail - item.y) / item.speed
        const requiredSpeed = Math.abs(item.x - body.x) / Math.max(0.1, landing)
        if (requiredSpeed > 580 || rocks.some((rock) => Math.abs(rock.x - item.x) < 95)) continue
        const value = fruitValues[item.kind] * 1.25 - requiredSpeed / 300 - landing * 0.55
        if (value > priority) { priority = value; target = item.x }
      }
      if (rocks.some((rock) => Math.abs(rock.x - target) < 82)) target = body.x < width / 2 ? body.x + 130 : body.x - 130
      const offset = target - body.x
      return { x: clamp(offset / 65, -1, 1), y: 0, button: Math.abs(offset) > 185 && time >= body.cooldownUntil }
    },
  }
}

type Fish = Point & { vx: number; vy: number; kind: 'small' | 'medium' | 'large'; phase: number }
type Cast = { until: number; fish?: Fish }
const fishValue = { small: 1, medium: 2, large: 5 } as const
const fishSize = { small: 20, medium: 33, large: 51 } as const
const CAST_RANGE = { small: 52, medium: 59, large: 65 } as const

const makeFishing: PartyGameFactory = (world) => {
  const { width, height, bodies, random } = world
  const pond = { x: 60, y: 82, right: width - 60, bottom: height - 60 }
  const scores = new Map(bodies.map(({ id }) => [id, 0]))
  const casts = new Map<string, Cast>()
  const catches = new Map<string, { value: number; until: number }>()
  const fish: Fish[] = []

  function spawnFish(kind?: Fish['kind']) {
    const roll = random()
    kind ??= roll < 0.075 ? 'large' : roll < 0.33 ? 'medium' : 'small'
    const speed = kind === 'large' ? 185 : kind === 'medium' ? 125 : 80
    const angle = random() * Math.PI * 2
    fish.push({
      x: pond.x + 45 + random() * (pond.right - pond.x - 90),
      y: pond.y + 40 + random() * (pond.bottom - pond.y - 80),
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      kind, phase: random() * 2 * Math.PI,
    })
  }

  for (let i = 0; i < 13 + bodies.length; i++) spawnFish(i === 0 ? 'large' : undefined)
  for (const body of bodies) body.r = 36

  function closestFish(body: PartyBody) {
    return fish.reduce<Fish | undefined>((best, item) => {
      const gap = distance(body, item)
      return gap <= CAST_RANGE[item.kind] && (!best || gap < distance(body, best)) ? item : best
    }, undefined)
  }

  return {
    update(dt, time) {
      for (const item of fish) {
        item.x += item.vx * dt
        item.y += item.vy * dt
        if (item.x <= pond.x + 30 || item.x >= pond.right - 30) item.vx *= -1
        if (item.y <= pond.y + 25 || item.y >= pond.bottom - 25) item.vy *= -1
        item.x = clamp(item.x, pond.x + 30, pond.right - 30)
        item.y = clamp(item.y, pond.y + 25, pond.bottom - 25)
      }
      for (const body of bodies) moveBody(body, dt, 290)
      bumpBodies(bodies, 0.25)
      for (const body of bodies) {
        boundBody(world, body)
        body.x = clamp(body.x, pond.x + body.r, pond.right - body.r)
        body.y = clamp(body.y, pond.y + body.r, pond.bottom - body.r)
        if (body.button && time >= body.cooldownUntil) {
          body.cooldownUntil = time + 1_000
          casts.set(body.id, { until: time + 400, fish: closestFish(body) })
        }
      }
      const successful = new Map<Fish, PartyBody>()
      for (const body of bodies) {
        const cast = casts.get(body.id)
        if (!cast) continue
        const prey = cast.fish
        if (prey && (!fish.includes(prey) || distance(body, prey) > CAST_RANGE[prey.kind])) cast.fish = undefined
        if (time < cast.until) continue
        casts.delete(body.id)
        const caught = cast.fish
        if (!caught) continue
        const contender = successful.get(caught)
        if (!contender || distance(body, caught) < distance(contender, caught)) successful.set(caught, body)
      }
      for (const [caught, catcher] of successful) {
        const value = fishValue[caught.kind]
        scores.set(catcher.id, scores.get(catcher.id)! + value)
        catches.set(catcher.id, { value, until: time + 850 })
        fish.splice(fish.indexOf(caught), 1)
        spawnFish()
      }
    },
    draw(context, time) {
      context.fillStyle = '#d7e5bf'
      context.fillRect(0, 0, width, height)
      context.fillStyle = '#81c7cb'
      context.strokeStyle = '#447c73'
      context.lineWidth = 9
      context.beginPath()
      context.roundRect(pond.x, pond.y, pond.right - pond.x, pond.bottom - pond.y, 80)
      context.fill()
      context.stroke()

      context.strokeStyle = '#c8f0e699'
      context.lineWidth = 3
      for (let y = 150; y < pond.bottom - 26; y += 94) {
        for (let x = 117 + (y % 2) * 25; x < pond.right - 55; x += 145) {
          context.beginPath()
          context.moveTo(x, y)
          context.quadraticCurveTo(x + 18, y + 8, x + 38, y)
          context.stroke()
        }
      }
      for (const item of fish) {
        const size = fishSize[item.kind]
        context.save()
        context.translate(item.x, item.y)
        context.rotate(Math.atan2(item.vy, item.vx))
        context.fillStyle = item.kind === 'large' ? '#174d61' : item.kind === 'medium' ? '#2b6273' : '#3c7182'
        context.beginPath()
        context.ellipse(0, 0, size * 0.63, size * 0.34, 0, 0, 2 * Math.PI)
        context.fill()
        context.beginPath()
        context.moveTo(-size * 0.40, 0)
        context.lineTo(-size, -size * 0.33)
        context.lineTo(-size * 0.88, Math.sin(time / 110 + item.phase) * size * 0.36 + size * 0.26)
        context.closePath()
        context.fill()
        context.restore()
      }
      for (const body of bodies) {
        const { x, y } = body
        const cast = casts.get(body.id)
        if (cast) {
          const progress = clamp(1 - (cast.until - time) / 400, 0, 1)
          circle(context, x, y, 40 + progress * 39, '#d5fff12a', cast.fish ? '#fffad6' : '#2e6979', 5)
        }
        context.fillStyle = body.color
        context.strokeStyle = '#31586f'
        context.lineWidth = 5
        context.beginPath()
        context.ellipse(x, y + 14, 43, 28, 0, 0, 2 * Math.PI)
        context.fill()
        context.stroke()
        const latest = catches.get(body.id)
        if (latest && latest.until > time) {
          context.textAlign = 'center'
          context.font = '800 38px "Bricolage Grotesque Variable", sans-serif'
          context.fillStyle = '#205161'
          context.fillText(`+${latest.value}`, x, y - 64 - (850 - latest.until + time) * 0.055)
        }
      }
    },
    stat(body) { return `${scores.get(body.id)} pts` },
    points() { return ratioPoints(bodies, (body) => scores.get(body.id)!) },
    bot(body, time) {
      const hooked = casts.get(body.id)?.fish
      const target = hooked ?? fish.reduce((best, item) => {
        const cost = (fish: Fish) => distance(body, fish) / Math.sqrt(fishValue[fish.kind])
        return cost(item) < cost(best) ? item : best
      })
      const chase = { x: target.x + target.vx * 0.27, y: target.y + target.vy * 0.27 }
      return { ...aim(body, chase, 55), button: !hooked && time >= body.cooldownUntil && distance(body, target) < CAST_RANGE[target.kind] * 0.7 }
    },
  }
}

export const partyGamesB: Record<string, PartyGameFactory> = {
  basket: makeBasket,
  trail: makeTrail,
  fishing: makeFishing,
  goal: makeGoal,
  dodge: makeDodge,
}
