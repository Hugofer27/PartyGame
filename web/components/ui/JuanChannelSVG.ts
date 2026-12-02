import { showColors as color } from '../../../tailwind.config.ts'

const faces = {
  picaro: `<path d="M103 118q21-15 43 0m23-4q17-20 34-6" fill="none"/>
    <path d="M101 129q21 10 45 5-7 16-20 14-13-2-19-17m59-1q21 1 37-8-4 18-15 23-13 6-20-12" fill="${color.ghost}"/>
    <path d="M119 137q3 12 8 11 5-1 6-11Zm62-4q1 12 6 12 6-1 7-15Z"/>
    <path d="M127 157q27 15 55-4-16 32-32 26-11-4-23-22Z"/><path d="M146 173q9-6 19-5-9 11-19 5Z" fill="${color.magenta}" stroke="none"/>`,
  burlon: `<path d="M104 118q19-15 36-1m29-2q18-16 33-4M106 137q12-13 28 2m40-2q12-16 27-4" fill="none"/>
    <path d="M125 153q29 12 59-3-8 33-30 32-17-2-29-29Z"/><path d="M144 175q9-12 25-5-12 13-25 5Z" fill="${color.magenta}" stroke="none"/>`,
  sorprendido: `<path d="M107 114q15-14 30-6m34 1q17-13 31 1" fill="none"/>
    <ellipse cx="122" cy="132" rx="10" ry="15"/><ellipse cx="187" cy="130" rx="10" ry="15"/><ellipse cx="154" cy="165" rx="13" ry="16"/>`,
  impaciente: `<path d="m105 117 35 12m31-1 31-14m-95 18 31 3m34 1 30-6m-66 35q17-7 33-3" fill="none"/>
    <path d="M121 135h9q-1 10-5 10t-4-10Zm62-1 9-1q0 11-5 12-4 0-4-11Z"/>`,
  celebrando: `<path d="m105 137 16-15 16 15m35-1 15-17 15 15" fill="none"/>
    <path d="M123 153q30 9 62-4-7 35-31 34-21-2-31-30Z"/><path d="M141 175q11-13 27-4-13 13-27 4Z" fill="${color.magenta}" stroke="none"/>`,
}

export type JuanExpression = keyof typeof faces

export function JuanChannelSVG({ expression = 'picaro' }: { expression?: JuanExpression } = {}) {
  return `<svg class="gh-juan" data-expression="${expression}" aria-hidden="true" viewBox="0 0 320 268">
    <g stroke="${color.ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="162" cy="254" rx="87" ry="8" fill="${color.ink}"/>
      <path d="M129 225q4 16 30 18 16 2 8 9 15-7 3-13-10-5 18-8 14-2 17-10Z" fill="${color.crt}"/>
      <path d="M143 77 122 43 95 39q-8-2 7-17m62 55 30-46 20 4 17-22" fill="none" stroke-width="10"/>
      <path d="M143 77 122 43 95 39q-8-2 7-17m62 55 30-46 20 4 17-22" fill="none" stroke="${color.volt}" stroke-width="4"/>
      <circle cx="104" cy="19" r="7" fill="${color.volt}"/><circle cx="232" cy="12" r="8" fill="${color.volt}"/>
      <path d="M125 77q20-27 56-14 12 4 19 19Z" fill="${color.volt}"/>
      <path d="m98 214 6 22h17l12-21m77-1 13 21h17l4-23" fill="${color.mansion}"/>
      <path d="M99 80 62 95Q47 103 49 122l12 79q2 14 17 20l31 5 62-37Z" fill="${color.mansion}"/>
      <path d="M63 109q8 6 14 27m-12 9q13 15 13 35m9 20q-9 3-16 10" fill="none" stroke="${color.midnight}"/>
      <path d="M98 76q27-9 101 0l62 13q23 4 23 25l-6 77q-2 22-26 27l-141 10q-21 1-25-17L72 114q-5-28 26-38Z" fill="${color.mansion}"/>
      <path d="M101 84q42-11 160 13 18 4 17 19l-6 74q-1 18-24 22l-134 9q-18 1-21-14L79 113q-4-22 22-29Z" fill="${color.magenta}"/>
      <path d="M102 93q36-9 109 3 18 3 18 22l-8 64q-2 15-19 18l-82 6q-18 1-21-14l-14-74q-3-20 17-25Z" fill="${color.midnight}"/>
      <path d="M112 101q35-7 93 3 16 2 16 17l-6 57q-2 13-17 14l-77 6q-13 0-16-12l-12-65q-3-16 19-20Z" fill="${color.ghost}"/>
      <path d="M97 118q5-11 30-13-16 5-24 19Z" fill="${color.crt}" stroke="none"/>
      <path d="M110 186q34 8 93-1l-6 6-75 5q-8 0-12-10Z" fill="${color.crt}" stroke="none"/>
      <g class="gh-juan-face" fill="${color.ink}">${faces[expression]}</g>
      <path d="M240 105q19-1 33 7l-5 77q0 9-10 10l-31 4 9-88q0-7 4-10Z" fill="${color.mansion}"/>
      <circle cx="252" cy="128" r="13" fill="${color.volt}"/>
      <path d="m247 134 11-12m-19 31 24 1m-25 7 24 1m-25 7 24 1m-25 7 23 1"/>
      <circle cx="252" cy="190" r="3.5" fill="${color.ectoplasm}"/>
      <path d="M69 176Q37 207 30 157m245 31q37 33-36 33" fill="none" stroke-width="14"/>
      <path d="M69 176Q37 207 30 157m245 31q37 33-36 33" fill="none" stroke="${color.mansion}" stroke-width="7"/>
      <path d="M20 143q-12-4-13-11-1-8 9-8-4-8 4-12 5-2 16 1-9-14-2-20 7-4 12 9 3 6 11 12 14 10 4 24l-7 11q-11 16-27 8Z" fill="${color.ghost}"/>
      <path d="M15 126q10-1 20 6m-12 11q15 4 27-4m-21 15 11 5 11-9" fill="none"/>
      <path d="M151 208q-22-22-40-16-7 4-4 16 3 18 12 19 13 0 34-12m11-7q20-24 41-20 8 1 6 12-3 22-12 24-12 3-34-9" fill="${color.mansion}"/>
      <path d="M148 206q9-5 19 0l1 11q-10 6-19 0Z" fill="${color.volt}"/>
      <path d="M236 211q1-20-14-23-9-2-24 1-9 2-20 0-8-1-8 6 1 7 14 8l10 2q-4 6-1 12 4 5 10 4 0 11 13 12 7 3 13-2l9 3 8-16Z" fill="${color.ghost}"/>
      <path d="M203 221q-4-7 0-13m13 24q-6-8-2-16m13 14 7-13" fill="none"/>
    </g>
  </svg>`
}
