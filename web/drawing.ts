import { INK, POINT_LIMIT, STROKE_LIMIT, type Point, type Stroke } from '../shared/protocol.ts'

export function paint(canvas: HTMLCanvasElement, strokes: Stroke[]) {
  const context = canvas.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, canvas.width, canvas.height)
  const x = (point: Point) => point[0] * canvas.width / 1000
  const y = (point: Point) => point[1] * canvas.height / 1000
  for (const { color, points } of strokes) {
    context.fillStyle = context.strokeStyle = INK[color]
    context.lineWidth = canvas.width / 110
    context.lineCap = context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(x(points[0]), y(points[0]))
    if (points.length === 1) {
      context.arc(x(points[0]), y(points[0]), context.lineWidth / 2, 0, 2 * Math.PI)
      context.fill()
    } else {
      for (const point of points.slice(1)) context.lineTo(x(point), y(point))
      context.stroke()
    }
  }
}

export type Draft = { strokes: Stroke[]; color: number }

export function bindPad(canvas: HTMLCanvasElement, draft: Draft, onChange: () => void) {
  let pointer: number | null = null
  let pointCount = draft.strokes.reduce((sum, stroke) => sum + stroke.points.length, 0)
  const redraw = () => paint(canvas, draft.strokes)
  const coordinates = (event: PointerEvent): Point => {
    const rect = canvas.getBoundingClientRect()
    const normalize = (value: number) => Math.min(1000, Math.max(0, Math.round(value * 1000)))
    return [normalize((event.clientX - rect.left) / rect.width), normalize((event.clientY - rect.top) / rect.height)]
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null || pointCount >= POINT_LIMIT || draft.strokes.length >= STROKE_LIMIT) return
    canvas.setPointerCapture(event.pointerId)
    pointer = event.pointerId
    draft.strokes.push({ color: draft.color, points: [coordinates(event)] })
    pointCount++
    redraw()
    onChange()
  })
  canvas.addEventListener('pointermove', (event) => {
    if (pointer !== event.pointerId || pointCount >= POINT_LIMIT) return
    const points = draft.strokes.at(-1)!.points
    const point = coordinates(event)
    const last = points.at(-1)!
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 6) return
    points.push(point)
    pointCount++
    redraw()
    if (pointCount === POINT_LIMIT) onChange()
  })
  const stop = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return
    pointer = null
    onChange()
  }
  canvas.addEventListener('pointerup', stop)
  canvas.addEventListener('pointercancel', stop)
  canvas.addEventListener('lostpointercapture', stop)
  redraw()
  return {
    undo() {
      if (pointer !== null) return
      pointCount -= draft.strokes.pop()?.points.length ?? 0
      redraw()
      onChange()
    },
    clear() {
      if (pointer !== null) return
      draft.strokes.length = 0
      pointCount = 0
      redraw()
      onChange()
    },
    get full() { return pointCount >= POINT_LIMIT || draft.strokes.length >= STROKE_LIMIT },
  }
}
