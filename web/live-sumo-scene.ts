import { showColors as color } from '../tailwind.config.ts'
import { GhostAvatarSVG } from './components/ui/GhostAvatarSVG.ts'
import { type GhostLook } from './ghost.ts'
import { SUMO_CAMERA } from './live-diorama.ts'

type Arena = { cx: number; cy: number; radius: number }
type Expression = 'idle' | 'happy' | 'ko'
const playerColors = [color.ectoplasm, color.magenta, color.volt, color.crt, color.ghost, color.ectoplasm, color.magenta, color.ghost] as const

export function sumoAvatar(look: GhostLook, expression: Expression = 'idle') {
  return GhostAvatarSVG({ color: playerColors[look.color] ?? playerColors[0], expression, wardrobe: look })
    .replaceAll(color.spark, color.volt)
}

function sprite(svg: string) {
  const image = new Image()
  image.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  return image
}

function prop(viewBox: string, shapes: string) {
  return `<svg aria-hidden="true" viewBox="${viewBox}"><g stroke="${color.ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${shapes}</g></svg>`
}

export const shoveIcon = prop('0 0 64 64', `
  <path d="M34 10 58 31 34 53V40H18V24h16Z" fill="${color.ink}" transform="translate(2 3)"/>
  <path d="M34 10 58 31 34 53V40H18V24h16Z" fill="${color.volt}"/>
  <path d="M6 20h10M4 32h6m-4 12h10" fill="none"/>
`)

export const moveIcon = prop('0 0 64 64', `
  <path d="M32 3 43 15h-7v13h13v-7l12 11-12 11v-7H36v13h7L32 61 21 49h7V36H15v7L3 32l12-11v7h13V15h-7Z" fill="${color.crt}"/>
  <circle cx="34" cy="35" r="10" fill="${color.ink}"/>
  <circle cx="32" cy="32" r="10" fill="${color.ectoplasm}"/>
`)

function stageArt({ cx, cy, radius }: Arena) {
  const center = SUMO_CAMERA.project(cx, cy)
  const south = SUMO_CAMERA.project(cx, cy + 1)
  const shear = south.x - center.x
  const matrix = (depth: number) => `matrix(${SUMO_CAMERA.scaleX} 0 ${shear} ${SUMO_CAMERA.scaleY} ${center.x} ${center.y + depth})`
  const marks = Array.from({ length: 12 }, (_, index) => {
    const angle = index * 30
    return `<path d="M${radius - 27} 0h18" transform="rotate(${angle})" stroke="${color.ink}" vector-effect="non-scaling-stroke"/>`
  }).join('')
  return prop('0 0 1600 900', `
    <path d="M0 0h1600v900H0Z" fill="${color.midnight}" stroke="none"/>
    <path d="M0 174h1600v522H0Z" fill="${color.mansion}"/>
    <path d="M0 152h1600M0 718h1600" stroke="${color.ink}"/>
    <path d="M60 98h62m-62 0v46m1480-46h-62m62 0v46M60 802h62m-62 0v-46m1480 46h-62m62 0v-46" fill="none" stroke="${color.crt}"/>
    <path d="M142 421v56m-28-28h56m1288-28v56m-28-28h56" fill="none" stroke="${color.magenta}"/>
    <circle r="${radius}" transform="${matrix(63)} translate(21 0)" fill="${color.ink}"/>
    <circle r="${radius}" transform="${matrix(36)}" fill="${color.magenta}" vector-effect="non-scaling-stroke"/>
    <circle r="${radius}" transform="${matrix(0)}" fill="${color.crt}" vector-effect="non-scaling-stroke"/>
    <g transform="${matrix(0)}">
      <circle r="${radius - 37}" fill="${color.mansion}" vector-effect="non-scaling-stroke"/>
      <circle r="142" fill="none" stroke="${color.midnight}" vector-effect="non-scaling-stroke"/>
      <path d="M-44 0h88M0-44v88" stroke="${color.midnight}" vector-effect="non-scaling-stroke"/>
      ${marks}
    </g>
  `)
}

let stage: { key: string; image: HTMLImageElement } | undefined
const avatars = new Map<string, HTMLImageElement>()

export function drawSumoScene(context: CanvasRenderingContext2D, arena: Arena) {
  const key = `${arena.cx}:${arena.cy}:${arena.radius}`
  if (stage?.key !== key) stage = { key, image: sprite(stageArt(arena)) }
  if (stage.image.complete && stage.image.naturalWidth) context.drawImage(stage.image, 0, 0, 1600, 900)
}

export function sumoAvatarImage(look: GhostLook, expression: Expression) {
  const key = `${look.color}:${look.hat}:${look.extra}:${expression}`
  let image = avatars.get(key)
  if (!image) {
    image = sprite(sumoAvatar(look, expression))
    if (avatars.size >= 72) avatars.clear()
    avatars.set(key, image)
  }
  return image.complete && image.naturalWidth ? image : undefined
}

let impact: HTMLImageElement | undefined
let fall: HTMLImageElement | undefined

export function sumoEffectImage(kind: 'impact' | 'fall') {
  if (kind === 'impact') impact ??= sprite(prop('0 0 80 80', `
    <path d="m40 5 8 23 26-3-16 16 13 18-24-3-7 18-8-18-22 3 12-18L7 25l25 3Z" fill="${color.ink}" transform="translate(2 3)"/>
    <path d="m40 5 8 23 26-3-16 16 13 18-24-3-7 18-8-18-22 3 12-18L7 25l25 3Z" fill="${color.volt}"/>
  `))
  else fall ??= sprite(prop('0 0 80 80', `
    <path d="m15 26 25 19 25-19v15L40 60 15 41Zm0-20 25 19L65 6v14L40 39 15 20Z" fill="${color.ink}" transform="translate(3 4)"/>
    <path d="m15 26 25 19 25-19v15L40 60 15 41Zm0-20 25 19L65 6v14L40 39 15 20Z" fill="${color.magenta}"/>
  `))
  const image = kind === 'impact' ? impact! : fall!
  return image.complete && image.naturalWidth ? image : undefined
}
