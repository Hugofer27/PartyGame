import { showColors as color } from '../../../tailwind.config.ts'

const faces = {
  picaro: '<path d="M84 105q8-8 16 0m29 1q5-5 11-1M96 124q21 12 41-5" fill="none"/><path d="m81 93 16-4m32 3 12 4" fill="none"/>',
  burlon: '<path d="M82 104q9-9 17 0m29 0q8-9 16 0" fill="none"/><path d="M93 120q22 10 47-2-7 31-29 22-10-3-18-20Z"/><path d="M106 137q11-13 23 0" fill="' + color.magenta + '"/>',
  sorprendido: '<ellipse cx="91" cy="104" rx="6" ry="9"/><ellipse cx="135" cy="104" rx="6" ry="9"/><ellipse cx="114" cy="127" rx="10" ry="12"/><path d="m84 89 13-4m32 0 13 4" fill="none"/>',
  impaciente: '<path d="m81 95 21 7m23 0 21-7m-63 10h16m30 0h16m-38 23 17-3" fill="none"/>',
  celebrando: '<path d="m82 106 10-9 10 9m24 0 10-9 10 9" fill="none"/><path d="M94 120q20 6 41 0-1 20-20 22-14 0-21-22Z"/><path d="M104 139q9-12 23-2" fill="' + color.magenta + '"/>',
}

export type JuanExpression = keyof typeof faces

export function JuanChannelSVG({ expression = 'picaro' }: { expression?: JuanExpression } = {}) {
  const scanlines = Array.from({ length: 10 }, (_, index) => `M56 ${79 + index * 8}h117`).join('')
  return `<svg class="gh-juan" data-expression="${expression}" aria-hidden="true" viewBox="0 0 282 220">
    <g stroke="${color.ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M126 58 99 22m26 35 44-42" fill="none" stroke="${color.ghost}"/>
      <circle cx="99" cy="22" r="6" fill="${color.magenta}"/>
      <circle cx="169" cy="15" r="6" fill="${color.volt}"/>
      <path d="M99 59q10-18 41-14l16 13" fill="${color.mansion}"/>
      <path d="m64 177-7 19h17l14-16m107-2 10 18h17l-5-20" fill="${color.mansion}"/>
      <path d="M41 69 64 53q8-6 21-6h137q17 0 25 14l11 17v78q0 9-7 15l-25 13Z" fill="${color.magenta}"/>
      <path d="M223 68 244 56q4 3 14 22v78q0 9-7 15l-25 13Z" fill="${color.mansion}"/>
      <rect x="35" y="60" width="201" height="125" rx="25" fill="${color.ghost}"/>
      <path d="M48 156q0 18 19 18h142q13 0 17-15v8q-6 18-23 18H64q-14 0-22-12Z" fill="${color.crt}" stroke="none"/>
      <rect x="49" y="71" width="132" height="94" rx="19" fill="${color.mansion}"/>
      <rect x="55" y="77" width="120" height="82" rx="16" fill="${color.crt}"/>
      <path d="${scanlines}" fill="none" stroke="${color.ink}" stroke-width="1" opacity=".16"/>
      <path d="M72 140q13-9 12-25c-2-19 10-31 29-31 18 0 33 11 32 30-1 11 5 21 12 25-8 8-19 6-24 0-5 10-18 11-25 2-11 10-26 8-36-1Z" fill="${color.ectoplasm}"/>
      <path d="M73 140q10 0 18-8 5 10 15 1 11 9 22 0 10 8 22 2l7 4q-12 12-24 0-11 16-25 2-17 16-35-1Z" fill="${color.success}" stroke="none"/>
      <g class="gh-juan-face" fill="${color.ink}">${faces[expression]}</g>
      <path d="m62 105 10-14m-8 22 4-5" stroke="${color.ghost}"/>
      <circle cx="206" cy="87" r="12" fill="${color.volt}"/>
      <path d="m202 92 8-10"/>
      <circle cx="206" cy="115" r="10" fill="${color.magenta}"/>
      <path d="m201 113 10 4m-17 19h24m-24 7h24m-24 7h24"/>
      <circle cx="206" cy="165" r="3.5" fill="${color.ectoplasm}"/>
      <path d="M19 85q2 12 13 14-11 3-13 14-3-11-14-14 11-2 14-14Z" fill="${color.volt}"/>
      <path d="M263 126q1 8 10 10-9 3-10 11-2-8-10-11 8-2 10-10Z" fill="${color.crt}"/>
    </g>
  </svg>`
}
