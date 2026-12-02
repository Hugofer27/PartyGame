import vinylArt from './assets/hot-ghost.webp?url'
import { ghostWardrobe, type GhostLook } from './ghost.ts'

export type VinylMood = 'idle' | 'shove' | 'fall' | 'smirk'

const WIDTH = 267
const HEIGHT = 363
const art = new Image()
art.src = vinylArt

// The ramps keep the highlights and folds of the original vinyl casting.
const colors = [
  [0xae78d8, 0xffe2f6], [0x869d39, 0xf8f5b3], [0xca5b90, 0xffd1df], [0x6478d6, 0xd1eaff],
  [0xcb6943, 0xffd5a4], [0x459d8e, 0xd0ffdf], [0xa449a5, 0xffc0f6], [0xc69333, 0xffec99],
]
const sprites = new Map<string, HTMLCanvasElement>()
const wardrobes = new Map<string, HTMLImageElement>()
let sourcePixels: Uint8ClampedArray | undefined

function wardrobeImage(look: GhostLook) {
  if (!look.hat && !look.extra) return
  const key = `${look.hat}:${look.extra}`
  let image = wardrobes.get(key)
  if (!image) {
    const { accessory, hat } = ghostWardrobe(look)
    const maskEyes = accessory.under
      ? '<path d="M31 55l15-2q-1 12-8 11-5-1-7-9m22-2 15-2q-1 12-8 12-5 0-7-10" fill="#302035"/>' : ''
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="431" viewBox="-26 -68 320 431">
      <g transform="translate(25 -55) scale(2.65)">${accessory.under ?? ''}${maskEyes}${accessory.over ?? ''}${hat}</g></svg>`
    image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    wardrobes.set(key, image)
  }
  return image.complete && image.naturalWidth ? image : undefined
}

/** Feather new skin across the print of the original eyes, eyebrow and mouth. */
function eraseExpression(pixels: Uint8ClampedArray, source: Uint8ClampedArray) {
  for (const [left, top, right, bottom] of [[161, 47, 203, 73], [94, 80, 156, 124], [164, 76, 207, 117], [149, 119, 185, 142]]) {
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const amount = Math.min(1, (x - left) / 6, (right - x) / 6, (y - top) / 5, (bottom - y) / 5)
        const split = (x - left) / (right - left)
        const index = (y * WIDTH + x) * 4
        for (let channel = 0; channel < 3; channel++) {
          const a = source[(y * WIDTH + left) * 4 + channel]
          const b = source[(y * WIDTH + right) * 4 + channel]
          pixels[index + channel] += (a + (b - a) * split - pixels[index + channel]) * amount
        }
      }
    }
  }
}

function recolor(pixels: Uint8ClampedArray, color: number) {
  const [middle, light] = colors[color]
  for (let index = 0; index < pixels.length; index += 4) {
    if (!pixels[index + 3]) continue
    const value = pixels[index] * .213 + pixels[index + 1] * .715 + pixels[index + 2] * .072
    for (let channel = 0; channel < 3; channel++) {
      const shift = (2 - channel) * 8
      const ink = middle >> shift & 255
      const rim = light >> shift & 255
      pixels[index + channel] = value < 167 ? 13 + (ink - 13) * (value / 167) ** 1.29
        : ink + (rim - ink) * (value - 167) / 88
    }
  }
}

function printExpression(context: CanvasRenderingContext2D, mood: VinylMood) {
  const braced = mood === 'shove'
  const falling = mood === 'fall'
  context.fillStyle = context.strokeStyle = '#332139'
  context.lineWidth = 6
  context.lineCap = 'round'
  context.beginPath()
  if (falling) {
    context.moveTo(108, 77); context.quadraticCurveTo(122, 58, 140, 66)
    context.moveTo(173, 66); context.quadraticCurveTo(186, 50, 196, 61)
  } else {
    context.moveTo(107, braced ? 69 : 76); context.quadraticCurveTo(126, 73, 140, braced ? 83 : 72)
    context.moveTo(174, braced ? 75 : 65); context.quadraticCurveTo(184, 64, 195, 61)
  }
  context.stroke()

  for (const [x, y] of [[130, 92], [184, 86]]) {
    context.beginPath()
    if (braced) {
      context.moveTo(x - 15, y + 8); context.quadraticCurveTo(x - 4, y - 3, x + 12, y + 3); context.stroke()
    } else {
      context.ellipse(x, y + (falling ? 7 : 4), falling ? 13 : 17, falling ? 18 : 8, -.14, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#fdf1e4'
      context.beginPath()
      context.ellipse(x + 4, y, 3.7, 4.6, 0, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#332139'
    }
  }

  context.beginPath()
  if (falling) {
    context.ellipse(166, 132, 8, 10, -.12, 0, Math.PI * 2)
    context.fill()
  } else {
    context.moveTo(153, 130)
    context.quadraticCurveTo(165, braced ? 123 : 133, 177, braced ? 127 : 122)
    context.stroke()
  }
}

function sprite(color: number, mood: VinylMood) {
  const key = `${color}:${mood}`
  const cached = sprites.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  context.drawImage(art, 0, 0)
  if (color !== 0 || mood !== 'idle') {
    const { data, width, height } = context.getImageData(0, 0, WIDTH, HEIGHT)
    if (mood !== 'idle') {
      sourcePixels ??= data.slice()
      eraseExpression(data, sourcePixels)
    }
    if (color !== 0) recolor(data, color)
    context.putImageData(new ImageData(data, width, height), 0, 0)
    if (mood !== 'idle') printExpression(context, mood)
  }
  sprites.set(key, canvas)
  return canvas
}

type Pose = { x: number; y: number; width: number; facing: number; lean: number; stretch: number; mood: VinylMood }

/** Paint a customized vinyl figurine, pivoting at its base. */
export function drawVinylGhost(context: CanvasRenderingContext2D, look: GhostLook, pose: Pose) {
  const scale = pose.width / WIDTH
  context.save()
  context.translate(pose.x, pose.y)
  context.rotate(pose.lean)
  context.scale(pose.facing * scale * (1 + pose.stretch), scale * (1 - pose.stretch))
  if (art.complete && art.naturalWidth) {
    context.drawImage(sprite(look.color % colors.length, pose.mood), -WIDTH / 2, -HEIGHT)
    const wardrobe = wardrobeImage(look)
    if (wardrobe) context.drawImage(wardrobe, -WIDTH / 2 - 26, -HEIGHT - 68)
  } else {
    context.fillStyle = `#${colors[look.color % colors.length][0].toString(16)}`
    context.beginPath()
    context.roundRect(-115, -320, 230, 320, [112, 112, 40, 40])
    context.fill()
  }
  context.restore()
}
