import { TILES_CAMERA } from './live-diorama.ts'

type Point = { x: number; y: number }
type Glaze = { light: string; middle: string; shade: string; edge: string; clay: string }

const COLLAPSE_MS = 620
const GROUT = 2
const THICKNESS = 22
const GLAZES: Glaze[] = [
  { light: '#afb499', middle: '#929981', shade: '#6c7765', edge: '#c0c4a9', clay: '#454d42' },
  { light: '#c2b69a', middle: '#a79c84', shade: '#827860', edge: '#d6c9a8', clay: '#564a3b' },
  { light: '#9ea99b', middle: '#848f83', shade: '#606f63', edge: '#b3bfab', clay: '#414a46' },
  { light: '#f4c681', middle: '#e1a260', shade: '#b66d3f', edge: '#ffdda0', clay: '#724436' },
  { light: '#f5b073', middle: '#df8252', shade: '#ae5236', edge: '#ffc993', clay: '#703b32' },
]
const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')

function closed(points: Point[]) {
  const path = new Path2D()
  path.moveTo(points[0].x, points[0].y)
  for (const { x, y } of points.slice(1)) path.lineTo(x, y)
  path.closePath()
  return path
}

function face(ctx: CanvasRenderingContext2D, points: Point[], fill: string | CanvasGradient) {
  ctx.fillStyle = fill
  ctx.fill(closed(points))
}

function screenShape(ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, ...points: [number, number][]) {
  face(ctx, points.map(([x, y]) => ({ x, y })), fill)
}

function projectedRect(x: number, y: number, width: number, height: number, z = 0) {
  return [TILES_CAMERA.project(x, y, z), TILES_CAMERA.project(x + width, y, z),
    TILES_CAMERA.project(x + width, y + height, z), TILES_CAMERA.project(x, y + height, z)]
}

function glaze(ctx: CanvasRenderingContext2D, top: number, bottom: number, stops: [number, string][]) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom)
  for (const [position, color] of stops) gradient.addColorStop(position, color)
  return gradient
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number, fill: string | CanvasGradient) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fillStyle = fill
  ctx.fill()
}

function pool(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, inner: string, outer: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, inner)
  light.addColorStop(1, outer)
  ctx.fillStyle = light
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function arch(x: number, y: number, width: number, height: number) {
  const path = new Path2D()
  path.moveTo(x, y + height)
  path.lineTo(x, y + width / 2)
  path.arc(x + width / 2, y + width / 2, width / 2, Math.PI, 0)
  path.lineTo(x + width, y + height)
  path.closePath()
  return path
}

function cellarDoor(ctx: CanvasRenderingContext2D) {
  const shadow = arch(40, 112, 222, 306)
  ctx.fillStyle = '#141823'
  ctx.fill(shadow)
  ctx.strokeStyle = '#363641'
  ctx.lineWidth = 21
  ctx.stroke(shadow)
  ctx.strokeStyle = '#64605d'
  ctx.lineWidth = 2.5
  ctx.stroke(arch(30, 100, 242, 322))
  ctx.save()
  ctx.clip(arch(49, 122, 204, 296))
  ctx.fillStyle = glaze(ctx, 120, 421, [[0, '#14141c'], [0.64, '#22252d'], [1, '#34333b']])
  ctx.fillRect(45, 115, 215, 310)
  // Stairs descend toward the unseen lower passage.
  for (let i = 0; i < 7; i++) {
    const x = 55 - i * 3
    const y = 253 + i * 26
    screenShape(ctx, i % 2 ? '#3b3b41' : '#424145', [x, y], [250, y + 17], [259, y + 29], [x - 5, y + 11])
    screenShape(ctx, '#242630', [x - 5, y + 11], [259, y + 29], [260, y + 43], [x - 6, y + 26])
  }
  ctx.restore()
  ctx.beginPath()
  for (let i = 1; i < 8; i++) {
    const angle = Math.PI + i * Math.PI / 8
    ctx.moveTo(151 + 103 * Math.cos(angle), 225 + 103 * Math.sin(angle))
    ctx.lineTo(151 + 122 * Math.cos(angle), 225 + 122 * Math.sin(angle))
  }
  ctx.strokeStyle = '#292933'
  ctx.lineWidth = 3
  ctx.stroke()
}

function utilityPipe(ctx: CanvasRenderingContext2D, x: number, y: number, tall: boolean) {
  const bottom = y + (tall ? 245 : 87)
  const pipe = new Path2D()
  pipe.moveTo(x, y - 143)
  pipe.lineTo(x, bottom - 22)
  pipe.quadraticCurveTo(x, bottom, x - 24, bottom)
  pipe.lineTo(x - 116, bottom)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#17191e'
  ctx.lineWidth = 25
  ctx.stroke(pipe)
  ctx.strokeStyle = tall ? '#536360' : '#71594b'
  ctx.lineWidth = 18
  ctx.stroke(pipe)
  ctx.save()
  ctx.translate(-4, -3)
  ctx.strokeStyle = tall ? '#718078' : '#8e6f57'
  ctx.lineWidth = 3
  ctx.stroke(pipe)
  ctx.restore()
  for (const bracket of [y + 5, bottom - 40]) {
    pill(ctx, x - 12, bracket, 24, 12, 4, '#333b3a')
    pill(ctx, x - 11, bracket + 1, 21, 2, 1, '#778076')
  }
}

function wallLight(ctx: CanvasRenderingContext2D, x: number, y: number) {
  pool(ctx, x, y + 17, 215, '#ac744b67', '#ac744b00')
  pill(ctx, x - 23, y - 30, 46, 61, 19, '#282029')
  pill(ctx, x - 16, y - 26, 32, 51, 11, glaze(ctx, y - 25, y + 25, [[0, '#b8784b'], [0.43, '#f4c184'], [1, '#81523c']]))
  for (const dx of [-10, 0, 10]) pill(ctx, x + dx - 1.5, y - 24, 3, 47, 1.5, '#634335')
  pill(ctx, x - 22, y - 4, 44, 5, 2, '#4b3633')
  pill(ctx, x - 24, y - 31, 48, 8, 4, '#403135')
  pill(ctx, x - 24, y + 24, 48, 8, 4, '#403135')
}

function cistern(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, .34)
  pool(ctx, 10, 6, 85, '#15121ae6', '#15121a00')
  ctx.restore()

  const steel = ctx.createLinearGradient(x - 55, y, x + 55, y)
  steel.addColorStop(0, '#363b40')
  steel.addColorStop(.35, '#575858')
  steel.addColorStop(.58, '#4a4a4e')
  steel.addColorStop(1, '#272935')
  for (const dx of [-36, 25]) pill(ctx, x + dx, y - 38, 12, 36, 4, '#24242c')
  pill(ctx, x - 57, y - 174, 114, 158, 35, steel)
  ctx.beginPath()
  ctx.ellipse(x, y - 158, 53, 22, 0, 0, 2 * Math.PI)
  ctx.fillStyle = '#65615b'
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(x, y - 161, 45, 15, 0, 0, 2 * Math.PI)
  ctx.fillStyle = '#504f51'
  ctx.fill()
  pill(ctx, x - 9, y - 195, 18, 33, 7, '#42454b')
  pill(ctx, x - 13, y - 194, 26, 10, 4, '#625850')
  for (const dy of [-125, -52]) {
    pill(ctx, x - 58, y + dy, 116, 12, 6, '#303039')
    pill(ctx, x - 55, y + dy + 1, 109, 2.5, 1, '#77736a4d')
  }
  pill(ctx, x - 31, y - 103, 34, 26, 12, '#332d33')
  pill(ctx, x - 28, y - 101, 28, 21, 10, '#837260')
  ctx.beginPath()
  ctx.moveTo(x - 14, y - 89)
  ctx.lineTo(x - 8, y - 95)
  ctx.strokeStyle = '#422f35'
  ctx.lineWidth = 2.5
  ctx.stroke()
}

function frontOfPit(ctx: CanvasRenderingContext2D, left: Point, right: Point, lowerLeft: Point, lowerRight: Point) {
  face(ctx, [left, right, lowerRight, lowerLeft], glaze(ctx, left.y, lowerLeft.y, [
    [0, '#22212a'], [0.23, '#181820'], [0.66, '#17171e'], [1, '#22212a'],
  ]))
  const width = right.x - left.x
  const beam = glaze(ctx, left.y + 20, left.y + 41, [[0, '#42414a'], [0.38, '#33313b'], [1, '#24232d']])
  pill(ctx, left.x, left.y + 20, width, 22, 3, beam)
  pill(ctx, lowerLeft.x, lowerLeft.y - 16, lowerRight.x - lowerLeft.x, 16, 3, '#282631')
  for (let i = 0; i < 7; i++) {
    const x = left.x + (width - 35) * i / 6
    const top = left.y + 30
    const bottom = lowerLeft.y - 13
    pill(ctx, x, top, 35, bottom - top, 2, glaze(ctx, top, bottom, [[0, '#3d3b45'], [0.6, '#32313b'], [1, '#24232c']]))
    screenShape(ctx, '#201f27', [x + 24, top + 2], [x + 37, top - 4], [x + 37, bottom], [x + 24, bottom + 4])
    pill(ctx, x + 3, top + 27, 22, 3, 1, '#24232d')
    pill(ctx, x + 3, top + 57, 22, 3, 1, '#25242e')
  }
}

function cellar(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.fillStyle = glaze(ctx, 0, height, [[0, '#302b37'], [0.5, '#353540'], [1, '#292a32']])
  ctx.fillRect(0, 0, width, height)

  ctx.save()
  ctx.transform(1, 0.018, -0.23, 1, 0, -15)
  for (let row = 0; row < 8; row++) {
    for (let column = -1; column < 16; column++) {
      const x = column * 120 + (row % 2) * 58
      const y = row * 54 + 7
      const colors = ['#42414d', '#47454f', '#44434f', '#4e4951']
      const color = colors[(row * 7 + column + 16) % colors.length]
      pill(ctx, x + 2, y + 2, 116, 51, 8, glaze(ctx, y, y + 53, [[0, color], [0.74, color], [1, '#393843']]))
      pill(ctx, x + 8, y + 4, 104, 2, 1, '#a39a8a18')
      if ((row + column * 2) % 7 === 0) {
        ctx.strokeStyle = '#211f292b'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x + 42, y + 18)
        ctx.lineTo(x + 69, y + 19)
        ctx.lineTo(x + 78, y + 25)
        ctx.stroke()
      }
    }
  }
  ctx.restore()

  const flags = glaze(ctx, 390, height, [[0, '#34353c'], [0.58, '#3c3b41'], [1, '#282631']])
  screenShape(ctx, flags, [0, 421], [1600, 399], [1600, 900], [0, 900])
  ctx.beginPath()
  ctx.moveTo(0, 421)
  ctx.lineTo(1600, 399)
  for (const y of [491, 581, 703, 857]) {
    ctx.moveTo(0, y + 27)
    ctx.lineTo(1600, y)
  }
  for (let x = 85; x < width + 160; x += 173) {
    ctx.moveTo(x + 105, 414)
    ctx.lineTo(x - 100, 900)
  }
  ctx.strokeStyle = '#272730'
  ctx.lineWidth = 3
  ctx.stroke()

  cellarDoor(ctx)
  utilityPipe(ctx, 1505, 18, true)
  utilityPipe(ctx, 1555, 34, false)
  wallLight(ctx, 453, 117)
  wallLight(ctx, 1236, 113)
  pool(ctx, 961, 57, 570, '#647a8421', '#647a8400')
  cistern(ctx, 1480, 734)

  // The cavity is the volume directly beneath the playable plane.
  const lip = projectedRect(0, 0, width, height, -1)
  const bottom = projectedRect(0, 0, width, height, -156)
  face(ctx, lip, '#161820')
  face(ctx, [lip[0], lip[1], bottom[1], bottom[0]], glaze(ctx, lip[0].y, bottom[0].y, [[0, '#292932'], [1, '#12131b']]))
  face(ctx, [lip[0], lip[3], bottom[3], bottom[0]], '#1c1e26')
  face(ctx, [lip[1], lip[2], bottom[2], bottom[1]], '#151720')
  face(ctx, bottom, '#1b1c25')
  frontOfPit(ctx, lip[3], lip[2], bottom[3], bottom[2])

  ctx.save()
  ctx.clip(closed(lip))
  // A distant basin in the dark reads through larger openings in the floor.
  const drain = TILES_CAMERA.project(width * .54, height * .47, -150)
  ctx.translate(drain.x, drain.y)
  ctx.scale(1, 0.48)
  const ring = ctx.createRadialGradient(0, 0, 32, 0, 0, 215)
  ring.addColorStop(0, '#62665d36')
  ring.addColorStop(0.62, '#62665d14')
  ring.addColorStop(1, '#62665d00')
  ctx.fillStyle = ring
  ctx.fillRect(-215, -215, 430, 430)
  for (const r of [37, 51, 72]) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, 2 * Math.PI)
    ctx.strokeStyle = '#7c88742f'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  ctx.restore()

  // Soft vignette stays in the architecture, never on top of the warning colors.
  const vignette = ctx.createRadialGradient(800, 463, 320, 800, 463, 910)
  vignette.addColorStop(0, '#18141d00')
  vignette.addColorStop(0.75, '#18141d28')
  vignette.addColorStop(1, '#151019b3')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, width, height)
}

function crack(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, imminent: boolean) {
  const fracture = new Path2D()
  const line = (points: [number, number][]) => {
    const start = points[0]
    fracture.moveTo(x + start[0] * width, y + start[1] * height)
    for (const [px, py] of points.slice(1)) fracture.lineTo(x + px * width, y + py * height)
  }
  line([[.07, .28], [.31, .40], [.47, .37], [.44, .63], [.59, .68], [.82, .89]])
  line([[.47, .37], [.65, .24], [.80, .26], [.95, .11]])
  line([[.44, .63], [.25, .65], [.17, .84]])
  if (imminent) {
    line([[.31, .40], [.25, .24], [.33, .07]])
    line([[.59, .68], [.76, .58], [.93, .60]])
    line([[.65, .24], [.59, .17], [.65, .05]])
  }
  ctx.save()
  ctx.translate(1.5, 2.5)
  ctx.strokeStyle = '#ffd49f'
  ctx.lineWidth = imminent ? 7 : 6
  ctx.stroke(fracture)
  ctx.restore()
  ctx.strokeStyle = '#673932'
  ctx.lineWidth = imminent ? 6 : 4.5
  ctx.stroke(fracture)
}

function makeGlazedTile(doc: Document, width: number, height: number, color: Glaze, index: number) {
  const [a, b, c, d] = projectedRect(GROUT, GROUT, width - 2 * GROUT, height - 2 * GROUT)
  const offsetX = Math.floor(d.x) - 4
  const offsetY = Math.floor(a.y) - 4
  const canvas = doc.createElement('canvas')
  canvas.width = Math.ceil(b.x - offsetX) + 5
  canvas.height = Math.ceil(c.y - offsetY) + THICKNESS + 5
  const ctx = canvas.getContext('2d')!
  ctx.translate(-offsetX, -offsetY)

  // Clay sides under the glaze. Their front and right edges face the camera.
  const x = GROUT
  const y = GROUT
  const w = width - 2 * GROUT
  const h = height - 2 * GROUT
  const bottom = projectedRect(x, y, w, h, -THICKNESS)
  const lowerTop = new Path2D()
  lowerTop.roundRect(x, y, w, h, 9)
  ctx.save()
  TILES_CAMERA.ground(ctx, -THICKNESS)
  ctx.fillStyle = color.clay
  ctx.fill(lowerTop)
  ctx.restore()
  face(ctx, [b, c, bottom[2], bottom[1]], color.clay)
  face(ctx, [d, c, bottom[2], bottom[3]], glaze(ctx, d.y, bottom[3].y, [
    [0, color.shade], [0.15, color.shade], [0.47, color.clay], [1, '#292730'],
  ]))

  ctx.save()
  TILES_CAMERA.ground(ctx)
  const top = new Path2D()
  top.roundRect(x, y, w, h, 9)
  ctx.fillStyle = color.shade
  ctx.fill(top)
  const inset = new Path2D()
  inset.roundRect(x + 2, y + 2, w - 4, h - 5, 8)
  const ceramic = ctx.createLinearGradient(x + 13, y + 2, x + w * .72, y + h)
  ceramic.addColorStop(0, color.light)
  ceramic.addColorStop(0.52, color.middle)
  ceramic.addColorStop(1, color.shade)
  ctx.fillStyle = ceramic
  ctx.fill(inset)
  ctx.beginPath()
  ctx.moveTo(x + 4, y + h * .63)
  ctx.lineTo(x + 4, y + 12)
  ctx.quadraticCurveTo(x + 4, y + 4, x + 13, y + 4)
  ctx.lineTo(x + w * .7, y + 4)
  ctx.strokeStyle = color.edge
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  ctx.stroke()

  // Sparse pitting gives the matte surface a ceramic finish without hiding its state.
  for (let speck = 0; speck < 23; speck++) {
    const px = x + (0.09 + ((speck * 37 + index * 19) % 79) / 100) * w
    const py = y + (0.11 + ((speck * 23 + index * 43) % 76) / 100) * h
    ctx.fillStyle = speck % 3 ? '#302c2a19' : '#f2e8d72e'
    ctx.beginPath()
    ctx.ellipse(px, py, 0.8 + speck % 3 * .52, 0.8 + speck % 2 * .46, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (index >= 3) crack(ctx, x, y, w, h, index === 4)
  ctx.restore()

  const origin = TILES_CAMERA.project(0, 0)
  return { canvas, x: offsetX - origin.x, y: offsetY - origin.y }
}

export function tilesScene(width: number, height: number, columns: number, rows: number) {
  const cellWidth = width / columns
  const cellHeight = height / rows
  const positions = Array.from({ length: columns * rows }, (_, index) => {
    const worldX = index % columns * cellWidth
    const worldY = Math.floor(index / columns) * cellHeight
    return { ...TILES_CAMERA.project(worldX, worldY), worldX, worldY }
  })
  const clips: Path2D[] = []
  let art: { room: HTMLCanvasElement; slabs: ReturnType<typeof makeGlazedTile>[] } | undefined

  return {
    paint(ctx: CanvasRenderingContext2D, time: number, fallAt: Float64Array) {
      if (!art) {
        const doc = ctx.canvas.ownerDocument
        const room = doc.createElement('canvas')
        room.width = width
        room.height = height
        cellar(room.getContext('2d')!, width, height)
        const slabs = GLAZES.map((color, index) => makeGlazedTile(doc, cellWidth, cellHeight, color, index))
        art = { room, slabs }
      }
      const { room, slabs } = art
      ctx.drawImage(room, 0, 0)

      if (!motion?.matches) {
        const shard = slabs[4]
        for (let i = 0; i < fallAt.length; i++) {
          const age = time - fallAt[i]
          if (age < 0 || age >= COLLAPSE_MS) continue
          const progress = age / COLLAPSE_MS
          const direction = i % 2 ? -1 : 1
          const { worldX, worldY } = positions[i]
          const pivot = TILES_CAMERA.project(worldX + cellWidth * .35 + direction * progress * 22, worldY, -51 - progress * progress * 148)
          ctx.save()
          ctx.globalAlpha = 0.65 * (1 - progress)
          ctx.translate(pivot.x, pivot.y)
          ctx.rotate(direction * (.13 + progress * .71))
          ctx.scale(.83 - progress * .17, .68 - progress * .23)
          ctx.drawImage(shard.canvas, shard.x - cellWidth * .24, shard.y - 19)
          ctx.restore()
        }
      }

      for (let i = 0; i < fallAt.length; i++) {
        const life = fallAt[i] - time
        if (life <= 0) continue
        const index = life === Infinity ? (i + Math.floor(i / columns) * 2) % 3 : life > 360 ? 3 : 4
        const slab = slabs[index]
        const { x, y } = positions[i]
        ctx.drawImage(slab.canvas, x + slab.x, y + slab.y)
      }
    },
    clipHole(ctx: CanvasRenderingContext2D, index: number) {
      const { worldX, worldY } = positions[index]
      clips[index] ??= closed(projectedRect(worldX, worldY, cellWidth, cellHeight))
      ctx.clip(clips[index])
    },
  }
}
