import type { PlayerView } from '../shared/protocol.ts'
import { PLAYER_INK, ghostSvg, type Mood } from './ghost.ts'

const ICONS = {
  spark: '<path d="M12 2c1 5.4 4.6 9 10 10-5.4 1-9 4.6-10 10-1-5.4-4.6-9-10-10 5.4-1 9-4.6 10-10Z" fill="currentColor" stroke="none"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  tv: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  draw: '<path d="m4 16-.8 4.8L8 20 20 8a2.8 2.8 0 0 0-4-4L4 16Zm10-10 4 4"/>',
  spy: '<path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  trap: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5"/>',
  count: '<circle cx="7" cy="7" r="3"/><path d="m17 4 3.5 6h-7L17 4Z"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="m17 14 1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3L17 14Z"/>',
  quiz: '<circle cx="12" cy="12" r="10"/><path d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.4-1.5 1.2-1.5 2.2v.6M12 18h.01"/>',
  majority: '<path d="M4 20V11m5 9V4m5 16v-7m5 7v-4"/>',
  bluff: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13M9 7h6"/>',
  echo: '<path d="M2 12h2m4-5v10m4-13v16m4-11v6m4-3h2"/>',
  order: '<path d="M10 6h10M10 12h10M10 18h10M4 5h1v3M4 11.5c.5-.6 2-.6 2 .5S4 14 4 14h2M4 17h2l-1 1.5c1 0 1 2-1 1.5"/>',
  turbo: '<path d="M12 22c4 0 7-2.7 7-6.6 0-3.4-2.3-5.6-4.2-7.9-.4 2-1.4 3.3-2.8 3.9.4-3.5-1.2-6.8-4-9.4.2 3.4-3 6.4-3 10.9C5 18.9 8 22 12 22Z"/>',
  sumo: '<circle cx="8" cy="12" r="5"/><circle cx="17.5" cy="12" r="4"/><path d="M13 5.5 14.5 3M13 18.5l1.5 2.5"/>',
  paint: '<rect x="3" y="3" width="15" height="6" rx="2"/><path d="M18 6h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-8v3"/><rect x="10" y="14" width="4" height="7" rx="1"/>',
  tag: '<path d="M3 20 8 9l5 5 7-9M3 12h3m8 7h4"/><circle cx="10" cy="5" r="2"/>',
  hail: '<path d="M6 12a4 4 0 1 1 1-8 5 5 0 0 1 9 2 3 3 0 1 1 2 6Z"/><circle cx="6" cy="17" r="1"/><circle cx="12" cy="20" r="1"/><circle cx="18" cy="16" r="1"/>',
  tiles: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v5l-3 4 5 3-2 6M3 12h6m4 0h8"/>',
  throne: '<path d="M3 7l5 4 4-7 4 7 5-4-2.2 12H5.2L3 7Z"/>',
  chairs: '<path d="M6 15V5h10v7m-10 3h13v4H6m0 0v2m13-2v2"/><circle cx="19" cy="5" r="2"/>',
  basket: '<path d="M3 10h18l-3 10H6L3 10Zm5 0 4-6 4 6m-7 3 1 4m5-4-1 4"/>',
  trail: '<path d="M3 19h7v-5H5V8h10"/><path d="m13 5 4 3-4 3m6 1v7"/>',
  fishing: '<path d="M5 3h8a3 3 0 0 1 3 3v10a4 4 0 0 1-8 0v-4m-3 3 3-3 3 3"/>',
  goal: '<path d="M3 18V6h18v12M7 6v5m5-5v3m5-3v5"/><circle cx="12" cy="16" r="4"/>',
  dodge: '<circle cx="15.5" cy="10" r="5.5"/><path d="M4 8h3m-4 5h5m-2 5h5m2-14 2 6 6 2"/>',
  higher: '<path d="M7 19V5m-4 4 4-4 4 4m6-4v14m-4-4 4 4 4-4"/>',
  estimate: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M7 8h10m-10 5h2m3 0h1m3 0h1M7 17h2m3 0h1m3 0h1"/>',
  bank: '<path d="M3 19h18M5 15l5-5 4 3 5-7m-5 0h5v5"/>',
  hot: '<path d="M4 19V11a8 8 0 0 1 16 0v8l-4-2-4 2-4-2-4 2Z"/><path d="M9 10v1m6-1v1M11 4l2-3"/>',
  cursed: '<path d="M9 3 6 21m12-18-3 18M4 9h17M3 15h17"/>',
  brindis: '<path d="m4 3 7 3-2 6a3.2 3.2 0 0 1-6-2Zm1 10-2 6m-1 0 5 2M20 3l-7 3 2 6a3.2 3.2 0 0 0 6-2Zm-1 10 2 6m1 0-5 2"/>',
  people: '<path d="M15 20H3v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2Zm6 0v-2a4 4 0 0 0-3-4m-2-10a3 3 0 0 1 0 6"/><circle cx="9" cy="7" r="3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exitFull: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  rotate: '<rect x="7" y="3" width="10" height="13" rx="2" transform="rotate(28 12 9.5)"/><path d="M3 15a8 8 0 0 0 15 4m-4 .5 4 .5 1-4"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  play: '<path d="m8 4 13 8-13 8V4Z" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trophy: '<path d="M7 4h10v6a5 5 0 0 1-10 0V4Zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v5m-4 0h8"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  undo: '<path d="m9 5-5 5 5 5m-5-5h11a4 4 0 0 1 0 8h-3"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4V9Z"/><path d="m17 9.5 5 5m0-5-5 5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
}

export type IconName = keyof typeof ICONS

export function icon(name: IconName) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`
}

export function showIcon(name: IconName) {
  return `<svg class="gh-icon" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="#07040F" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><g transform="scale(2)" stroke-width="1.75">${ICONS[name].replaceAll('currentColor', '#07040F').replace(' stroke-width="3"', '')}</g></svg>`
}

export function escape(value: string) {
  return value.replace(/[&<>"']/g, (match) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[match]!))
}

export const PALETTE = ['lilac', 'lime', 'pink', 'blue', 'peach', 'aqua', 'mauve', 'gold']
/** Colores intensos por jugador, en el mismo orden que PALETTE. */
export { PLAYER_INK }
/** El fantasma del jugador. `mood` cambia la cara: contento al ganar, mareado al caer. */
export const avatar = (player: Pick<PlayerView, 'color' | 'hat' | 'extra'>, mood: Mood = 'idle') =>
  `<span class="avatar ${PALETTE[player.color]}" aria-hidden="true">${ghostSvg(player, mood)}</span>`

/** Figuras de Vistazo y Eco: círculo, triángulo, cuadrado y estrella. */
const SHAPE_PATHS = [
  '<circle cx="50" cy="50" r="42"/>',
  '<path d="M50 7 95 88H5Z"/>',
  '<rect x="11" y="11" width="78" height="78" rx="9"/>',
  '<path d="M50 4 61.8 37.6 97 38.2 68.9 59.6 79.1 93.4 50 73.3 20.9 93.4 31.1 59.6 3 38.2 38.2 37.6Z"/>',
]
export const SHAPE_NAMES = ['Círculo', 'Triángulo', 'Cuadrado', 'Estrella']
export const FIGURE_INK = ['#6546da', '#e43e65', '#197862', '#d36717']
export const shape = (kind: number, color = FIGURE_INK[kind], label = '') =>
  `<svg class="figure" viewBox="0 0 100 100" fill="${color}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${SHAPE_PATHS[kind]}</svg>`
