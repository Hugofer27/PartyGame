/** World units stay on the simulation plane. Height is a render-only offset. */
function camera(scaleX: number, scaleY: number, centerY: number) {
  const shear = -0.20
  const left = 800 - 800 * scaleX - 450 * shear
  const top = centerY - 450 * scaleY

  return {
    scaleX, scaleY,
    project(x: number, y: number, z = 0) {
      return { x: left + x * scaleX + y * shear, y: top + y * scaleY - z }
    },
    ground(context: CanvasRenderingContext2D, z = 0) {
      context.transform(scaleX, 0, shear, scaleY, left, top - z)
    },
  }
}

export type DioramaCamera = ReturnType<typeof camera>
export const SUMO_CAMERA = camera(1.32, 0.66, 449)
export const TILES_CAMERA = camera(0.69, 0.54, 468)
