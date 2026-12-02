/**
 * Fantasmas de JuegoParty. Cada jugador es un fantasma de su color con un gorro y un accesorio.
 * El mismo SVG sirve para la interfaz y, convertido en imagen, para la pista de los juegos en vivo.
 */
export type GhostLook = { color: number; hat: number; extra: number }
export type Mood = 'idle' | 'happy' | 'ko'

/** Colores intensos por jugador: contorno del fantasma y pintura de los juegos en vivo. */
export const PLAYER_INK = ['#7552f0', '#7fa80f', '#e6457a', '#2f6ee8', '#ec7a3c', '#14a487', '#b24bc9', '#d29a07']
/** Cuerpo claro de cada fantasma, en el mismo orden que PLAYER_INK. */
const BODY = ['#e9e0ff', '#eff7c7', '#ffe3ee', '#e0eaff', '#ffe4d4', '#d6f5ed', '#f6e2f7', '#fdf0c8']
const DARK = '#271947'
const VIEW = '-8 -10 116 124'

const BODY_PATH = 'M17 58A33 33 0 0 1 83 58V94Q74.75 108 66.5 94Q58.25 108 50 94Q41.75 108 33.5 94Q25.25 108 17 94Z'

function eyes(mood: Mood) {
  if (mood === 'happy') return `<path d="M33.5 59q5.5-8 11 0M55.5 59q5.5-8 11 0" fill="none" stroke="${DARK}" stroke-width="3.6" stroke-linecap="round"/>`
  if (mood === 'ko') return `<path d="M34 52l10 10m0-10L34 62M56 52l10 10m0-10L56 62" stroke="${DARK}" stroke-width="3.4" stroke-linecap="round"/>`
  return `<ellipse cx="39" cy="57" rx="5" ry="7" fill="${DARK}"/><ellipse cx="61" cy="57" rx="5" ry="7" fill="${DARK}"/>
    <circle cx="40.9" cy="54.1" r="1.9" fill="#fff"/><circle cx="62.9" cy="54.1" r="1.9" fill="#fff"/>`
}

function mouth(mood: Mood) {
  if (mood === 'happy') return `<path d="M43.5 68.5Q50 79 56.5 68.5Z" fill="${DARK}" stroke="${DARK}" stroke-width="2" stroke-linejoin="round"/>`
  if (mood === 'ko') return `<path d="M43 73q3.5-3.5 7 0t7 0" fill="none" stroke="${DARK}" stroke-width="3" stroke-linecap="round"/>`
  return `<path d="M45 70q5 4.5 10 0" fill="none" stroke="${DARK}" stroke-width="3" stroke-linecap="round"/>`
}

/** Gorros, en el orden de HATS (el 0 es "sin gorro"). */
const HAT_ART: string[] = [
  '',
  // Fiesta
  `<g transform="rotate(14 50 30)"><path d="M37 31 52 -1 63 31Z" fill="#ff5d8f" stroke="#b8325f" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="47" cy="22" r="2.6" fill="#ffd84d"/><circle cx="55" cy="14" r="2.3" fill="#ffd84d"/><circle cx="56" cy="25" r="2.4" fill="#7fe0ff"/><circle cx="51" cy="8" r="1.9" fill="#7fe0ff"/>
    <circle cx="52" cy="-2" r="4.6" fill="#ffd84d" stroke="#c99a1a" stroke-width="1.6"/></g>`,
  // Copa
  `<rect x="34" y="1" width="32" height="28" rx="3" fill="#2b2340"/><rect x="34" y="19" width="32" height="6" fill="#e6457a"/>
    <rect x="25" y="26" width="50" height="7" rx="3.5" fill="#2b2340"/><path d="M38 5v12" stroke="#4a3f66" stroke-width="3" stroke-linecap="round"/>`,
  // Corona
  `<path d="M30 32 32.5 9 42 20 50 4 58 20 67.5 9 70 32Z" fill="#ffc93c" stroke="#b98400" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="50" cy="23" r="3.4" fill="#e6457a"/><circle cx="39.5" cy="26" r="2.3" fill="#2f6ee8"/><circle cx="60.5" cy="26" r="2.3" fill="#14a487"/>`,
  // Lana
  `<path d="M23 40Q23 11 50 11Q77 11 77 40Z" fill="#2f6ee8"/><path d="M33 17v20M42 13v24M50 12v25M58 13v24M67 17v20" stroke="#4f86f0" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="21" y="32" width="58" height="11" rx="5.5" fill="#1d4fb8"/><circle cx="50" cy="9" r="6.5" fill="#fff" stroke="#c9d6f5" stroke-width="2"/>`,
  // Bruja
  `<path d="M35 31C41 19 45 9 51 -3C55 3 61 1 66 5C60 6 57 10 57 15L65 31Z" fill="#3b2a6b" stroke="#22173f" stroke-width="2" stroke-linejoin="round"/>
    <path d="M38 24h24l2.4 6H35.6Z" fill="#a6e05a"/><ellipse cx="50" cy="31" rx="33" ry="6.5" fill="#3b2a6b" stroke="#22173f" stroke-width="2"/>`,
  // Gorra
  `<path d="M27 37Q27 14 50 14Q73 14 73 37Z" fill="#e6457a"/><path d="M50 14v22" stroke="#f0729a" stroke-width="2.2"/>
    <path d="M52 33Q80 29 93 37Q80 43 52 39Z" fill="#b8325f"/><circle cx="50" cy="14" r="2.8" fill="#b8325f"/>`,
  // Moño
  `<g transform="rotate(-14 63 27)"><path d="M63 27 48 16Q43 27 48 38Z" fill="#ff5d8f" stroke="#b8325f" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M63 27 78 16Q83 27 78 38Z" fill="#ff5d8f" stroke="#b8325f" stroke-width="2.2" stroke-linejoin="round"/><circle cx="63" cy="27" r="5" fill="#d93c6f"/></g>`,
  // Flor
  `<g transform="translate(34 30)"><ellipse cx="9" cy="6" rx="7" ry="3.5" fill="#62b84a" transform="rotate(30 9 6)"/>
    <circle cy="-7" r="5.2" fill="#ff9bd0"/><circle cx="6.7" cy="-2.2" r="5.2" fill="#ff9bd0"/><circle cx="4.1" cy="5.7" r="5.2" fill="#ff9bd0"/><circle cx="-4.1" cy="5.7" r="5.2" fill="#ff9bd0"/><circle cx="-6.7" cy="-2.2" r="5.2" fill="#ff9bd0"/>
    <circle r="4.3" fill="#ffd84d" stroke="#d8a51e" stroke-width="1.4"/></g>`,
  // Vikingo
  `<path d="M28 27Q13 21 11 3Q21 14 33 18Z" fill="#f5ecd2" stroke="#ad9a6b" stroke-width="2" stroke-linejoin="round"/>
    <path d="M72 27Q87 21 89 3Q79 14 67 18Z" fill="#f5ecd2" stroke="#ad9a6b" stroke-width="2" stroke-linejoin="round"/>
    <path d="M25 38Q25 12 50 12Q75 12 75 38Z" fill="#a5adbf"/><rect x="23" y="32" width="54" height="8" rx="4" fill="#6f788c"/>
    <circle cx="33" cy="36" r="1.7" fill="#d7dbe4"/><circle cx="50" cy="36" r="1.7" fill="#d7dbe4"/><circle cx="67" cy="36" r="1.7" fill="#d7dbe4"/><path d="M50 13v18" stroke="#8a93a7" stroke-width="3"/>`,
  // Chef
  `<g fill="#fff" stroke="#cfc6e0" stroke-width="2"><circle cx="37" cy="14" r="10"/><circle cx="63" cy="14" r="10"/><circle cx="50" cy="8" r="12"/></g>
    <rect x="31" y="21" width="38" height="12" rx="2.5" fill="#fff" stroke="#cfc6e0" stroke-width="2"/><path d="M40 23v8M50 23v8M60 23v8" stroke="#e4ddf0" stroke-width="2"/>`,
  // Hélice
  `<path d="M30 35Q30 16 50 16Q70 16 70 35Z" fill="#ffd84d"/><path d="M50 16V35H70Q70 16 50 16Z" fill="#14a487"/><path d="M30 35H50V16Q30 16 30 35Z" fill="#ffd84d"/>
    <rect x="48.5" y="5" width="3" height="11" fill="#5b5470"/><ellipse cx="39.5" cy="5" rx="10" ry="3.2" fill="#e6457a"/><ellipse cx="60.5" cy="5" rx="10" ry="3.2" fill="#2f6ee8"/><circle cx="50" cy="5" r="2.6" fill="#5b5470"/>`,
  // Aureola
  `<ellipse cx="50" cy="11" rx="18" ry="5" fill="none" stroke="#fff2b3" stroke-width="9" opacity=".7"/><ellipse cx="50" cy="11" rx="18" ry="5" fill="none" stroke="#ffc93c" stroke-width="4"/>`,
]

/** Accesorios, en el orden de EXTRAS. `under` va bajo los ojos y `over` encima de la cara. */
const EXTRA_ART: { under?: string; over?: string }[] = [
  {},
  // Lentes
  { over: `<g fill="#ffffff40" stroke="${DARK}" stroke-width="2.6"><circle cx="39" cy="57" r="9.5"/><circle cx="61" cy="57" r="9.5"/></g><path d="M48.5 55.5q1.5-2 3 0" fill="none" stroke="${DARK}" stroke-width="2.6"/>` },
  // Lentes oscuros
  { over: `<g fill="#1d1530"><path d="M27 51h22v8q0 7-11 7t-11-7Z"/><path d="M51 51h22v8q0 7-11 7t-11-7Z"/></g><path d="M48 52.5h4" stroke="#1d1530" stroke-width="3"/>
    <path d="M30 55l5-3M54 55l5-3" stroke="#ffffff80" stroke-width="2.2" stroke-linecap="round"/>` },
  // Bigote
  { over: `<path d="M50 66.5C44 61.5 35 62.5 31.5 69.5C37 67.5 42 71.5 50 69C58 71.5 63 67.5 68.5 69.5C65 62.5 56 61.5 50 66.5Z" fill="#5a3b25"/>` },
  // Corbatín
  { over: `<path d="M50 85 38.5 78.5V91.5ZM50 85 61.5 78.5V91.5Z" fill="#e6457a" stroke="#b8325f" stroke-width="1.8" stroke-linejoin="round"/><rect x="46.5" y="81.5" width="7" height="7" rx="2" fill="#b8325f"/>` },
  // Bufanda
  { over: `<path d="M18 79Q50 91 82 79V88Q50 100 18 88Z" fill="#ff7a45"/><path d="M61 87h9l3 19h-10Z" fill="#ff7a45"/>
    <path d="M30 85.5l3-4.5M42 88.5l3-5M54 88.5l3-5M66 85.5l3-4.5M63.5 95h8.5M64 101h8.6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>` },
  // Monóculo
  { over: `<circle cx="61" cy="57" r="9.5" fill="#ffffff40" stroke="#c48a00" stroke-width="2.6"/><path d="M69 62Q77 75 67 86" fill="none" stroke="#c48a00" stroke-width="1.6"/>` },
  // Antifaz
  { under: `<path d="M23 54Q23 46 38 47Q50 49 62 47Q77 46 77 54Q77 65 62 64Q55 63 50 59Q45 63 38 64Q23 65 23 54Z" fill="#5529cf"/>
    <ellipse cx="39" cy="57" rx="8" ry="9.5" fill="#fff"/><ellipse cx="61" cy="57" rx="8" ry="9.5" fill="#fff"/>` },
]

const inkOf = (color: number) => PLAYER_INK[color % PLAYER_INK.length]

export function ghostWardrobe({ hat, extra }: GhostLook) {
  return { accessory: EXTRA_ART[extra] ?? {}, hat: HAT_ART[hat] ?? '' }
}

/** SVG del fantasma. `attrs` permite darle rol, etiqueta o tamaño. */
export function ghostSvg({ color, hat, extra }: GhostLook, mood: Mood = 'idle', attrs = 'aria-hidden="true"') {
  const ink = inkOf(color)
  const body = BODY[color % BODY.length]
  const accessory = EXTRA_ART[extra] ?? {}
  return `<svg class="ghost" viewBox="${VIEW}" ${attrs}>
    <ellipse cx="13" cy="72" rx="6.5" ry="4.6" transform="rotate(-28 13 72)" fill="${body}" stroke="${ink}" stroke-width="3.2"/>
    <ellipse cx="87" cy="72" rx="6.5" ry="4.6" transform="rotate(28 87 72)" fill="${body}" stroke="${ink}" stroke-width="3.2"/>
    <path d="${BODY_PATH}" fill="${body}" stroke="${ink}" stroke-width="3.6" stroke-linejoin="round"/>
    <ellipse cx="36" cy="38" rx="8" ry="5" transform="rotate(-32 36 38)" fill="#fff" opacity=".75"/>
    <ellipse cx="30" cy="68" rx="5" ry="3" fill="#ff8fb3" opacity=".55"/><ellipse cx="70" cy="68" rx="5" ry="3" fill="#ff8fb3" opacity=".55"/>
    ${accessory.under ?? ''}${eyes(mood)}${mouth(mood)}${accessory.over ?? ''}${HAT_ART[hat] ?? ''}
  </svg>`
}

/** Proporción alto / ancho del dibujo, para la pista. */
export const GHOST_ASPECT = 124 / 116
/** Fracción del ancho del dibujo que ocupa el cuerpo (sin brazos ni margen). */
export const GHOST_BODY_SPAN = 66 / 116

const images = new Map<string, HTMLImageElement>()

/** Imagen del fantasma lista para `drawImage`. Devuelve `undefined` mientras todavía carga. */
export function ghostImage(look: GhostLook, mood: Mood = 'idle') {
  const key = `${look.color}:${look.hat}:${look.extra}:${mood}`
  let image = images.get(key)
  if (!image) {
    image = new Image()
    image.decoding = 'async'
    const svg = ghostSvg(look, mood, 'xmlns="http://www.w3.org/2000/svg" width="232" height="248"')
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    images.set(key, image)
  }
  return image.complete && image.naturalWidth ? image : undefined
}
