const tileAt = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLElement>('.game-tile') : null
let active: HTMLElement | null = null
let touch: { id: number; x: number; y: number; tile: HTMLElement; timer: number; held: boolean } | undefined
let linger: number | undefined
let hover: number | undefined
let suppressClick: { tile: HTMLElement; until: number } | undefined

function hidePreview() {
  active?.querySelector('[data-preview] img')?.remove()
  if (active) delete active.dataset.previewing
  active = null
}

function showPreview(tile: HTMLElement) {
  clearTimeout(linger)
  if (active === tile) return
  hidePreview()
  const layer = tile.querySelector<HTMLElement>('[data-preview]')
  if (!layer?.dataset.preview) return
  const image = new Image()
  image.alt = ''
  image.draggable = false
  image.addEventListener('load', () => { if (image.isConnected && active === tile) tile.dataset.previewing = '' }, { once: true })
  image.addEventListener('error', () => { if (image.isConnected && active === tile) hidePreview() }, { once: true })
  active = tile
  image.src = layer.dataset.preview
  layer.append(image)
}

document.addEventListener('pointerover', (event) => {
  const tile = tileAt(event.target)
  if (!tile || event.pointerType !== 'mouse' || tile === tileAt(event.relatedTarget)) return
  clearTimeout(hover)
  hover = window.setTimeout(() => showPreview(tile), 160)
})
document.addEventListener('pointerout', (event) => {
  const tile = tileAt(event.target)
  if (!tile || event.pointerType !== 'mouse' || tile === tileAt(event.relatedTarget)) return
  clearTimeout(hover)
  if (active === tile) hidePreview()
})
document.addEventListener('focusin', (event) => {
  const tile = tileAt(event.target)
  if (tile?.matches(':focus-visible')) showPreview(tile)
})
document.addEventListener('focusout', (event) => { if (tileAt(event.target) === active) hidePreview() })
document.addEventListener('pointerdown', (event) => {
  const tile = tileAt(event.target)
  if (!tile?.querySelector('[data-preview]:not([data-preview=""])') || !event.isPrimary || event.pointerType === 'mouse') return
  const timer = window.setTimeout(() => {
    if (!touch) return
    touch.held = true
    showPreview(tile)
  }, 360)
  touch = { id: event.pointerId, x: event.clientX, y: event.clientY, tile, timer, held: false }
})
document.addEventListener('pointermove', (event) => {
  if (touch?.id !== event.pointerId || Math.hypot(event.clientX - touch.x, event.clientY - touch.y) <= 10) return
  clearTimeout(touch.timer)
})
for (const type of ['pointerup', 'pointercancel'] as const) {
  document.addEventListener(type, (event) => {
    if (touch?.id !== event.pointerId) return
    clearTimeout(touch.timer)
    if (touch.held) {
      suppressClick = { tile: touch.tile, until: performance.now() + 600 }
      linger = window.setTimeout(hidePreview, 5000)
    }
    touch = undefined
  })
}
document.addEventListener('click', (event) => {
  if (suppressClick && performance.now() < suppressClick.until && tileAt(event.target) === suppressClick.tile) {
    event.preventDefault()
    event.stopImmediatePropagation()
    suppressClick = undefined
  }
}, { capture: true })
document.addEventListener('contextmenu', (event) => { if (tileAt(event.target) && matchMedia('(pointer: coarse)').matches) event.preventDefault() })
