import { showColors as palette } from '../../../tailwind.config.ts'
import { ghostWardrobe, type GhostLook } from '../../ghost.ts'

export const ghostColors = [
  palette.ectoplasm, palette.magenta, palette.volt, palette.crt,
  '#FF7A00', '#B57BFF', '#FF4D6D', palette.ghost,
] as const

const faces = {
  idle: '<path d="M39 53v7m22-7v7m-16 9q5 5 10 0" fill="none"/>',
  happy: '<path d="M33.5 59q5.5-8 11 0m11 0q5.5-8 11 0" fill="none"/><path d="M42 67q8 3 16 0-1 10-8 10-5 0-8-10Z"/>',
  ko: '<path d="m34 52 10 10m0-10L34 62m22-10 10 10m0-10L56 62M44 72q3-5 6 0t6 0" fill="none"/>',
}

const wardrobeColors: Record<string, string> = {
  ff5d8f: palette.magenta, b8325f: palette.ink, ffd84d: palette.volt, '7fe0ff': palette.crt,
  c99a1a: palette.ink, '2b2340': palette.mansion, e6457a: palette.magenta, '4a3f66': palette.ghost,
  ffc93c: palette.volt, b98400: palette.ink, '2f6ee8': palette.crt, '14a487': palette.ectoplasm,
  '4f86f0': palette.mansion, '1d4fb8': palette.mansion, fff: palette.ghost, c9d6f5: palette.ink,
  '3b2a6b': palette.mansion, '22173f': palette.ink, a6e05a: palette.ectoplasm, f0729a: palette.ghost,
  d93c6f: palette.ink, '62b84a': palette.ectoplasm, ff9bd0: palette.magenta, d8a51e: palette.volt,
  f5ecd2: palette.ghost, ad9a6b: palette.ink, a5adbf: palette.crt,
  '6f788c': palette.mansion, d7dbe4: palette.ghost, '8a93a7': palette.ink, cfc6e0: palette.ink,
  e4ddf0: palette.ink, '5b5470': palette.ink, fff2b3: palette.volt, '271947': palette.ink,
  ffffff40: 'none', '1d1530': palette.ink, ffffff80: palette.ghost, '5a3b25': palette.ink,
  ff7a45: palette.spark, c48a00: palette.ink, '5529cf': palette.mansion,
}

function recolor(art = '') {
  return art.replace(/#([0-9a-f]+)/gi, (_, hex: string) => wardrobeColors[hex.toLowerCase()] ?? palette.ink)
}

type Options = { color: typeof ghostColors[number]; expression?: keyof typeof faces; wardrobe?: GhostLook }

export function GhostAvatarSVG({ color, expression = 'idle', wardrobe }: Options) {
  const { hat, accessory } = wardrobe ? ghostWardrobe(wardrobe) : { hat: '', accessory: {} }
  return `<svg class="gh-avatar" aria-hidden="true" viewBox="-5 -10 110 120">
    <g stroke="${palette.ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M17 62C17 39 27 26 50 26s33 13 33 36c0 10 4 17 8 22 5 8-3 14-12 10l-8-5c-4 16-16 18-21 7-8 11-20 7-25-6l-8 5C7 99 2 92 8 85c6-6 9-15 9-23Z" fill="${color}"/>
      <path d="M82 63q2 16 9 21c5 8-3 14-12 10l-8-5c-4 16-16 18-21 7-8 11-20 7-25-6l-8 5Q7 100 6 91q7-1 15-9l7-9q6 17 17 14l6-5q7 14 17 3l3-7q10 7 11-15Z" fill="${palette.ink}" opacity=".17" stroke="none"/>
      <path d="M27 49q4-9 13-11" fill="none" stroke="${palette.ghost}"/>
      ${recolor(accessory.under)}<g fill="${palette.ink}">${faces[expression]}</g>${recolor(accessory.over)}${recolor(hat)}
    </g>
  </svg>`
}
