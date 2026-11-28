import { distance } from './live-party-core.ts'

export type Point = { x: number; y: number }

export function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string, stroke?: string, width = 3) {
  context.beginPath()
  context.arc(x, y, radius, 0, 2 * Math.PI)
  context.fillStyle = fill
  context.fill()
  if (stroke) {
    context.strokeStyle = stroke
    context.lineWidth = width
    context.stroke()
  }
}

export function aim(from: Point, to: Point, slowdown = 1) {
  const length = Math.max(slowdown, distance(from, to))
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}

export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export function turnAngle(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}
