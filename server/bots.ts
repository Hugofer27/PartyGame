import type { BotLevel, Point, StepData, Stroke } from '../shared/protocol.ts'
import { randomInt } from './content.ts'

const LEVEL = {
  easy: { accuracy: .34, error: 2600, taps: 4 },
  normal: { accuracy: .64, error: 1300, taps: 7 },
  hard: { accuracy: .88, error: 550, taps: 11 },
}
const pick = <T>(items: T[]) => items[randomInt(0, items.length - 1)]

export function botTaps(level: BotLevel, target: boolean) {
  return Math.random() < (target ? LEVEL[level].accuracy : (1 - LEVEL[level].accuracy) * .45)
}

export function botAnswer(data: StepData, level: BotLevel, id: string, elapsed: number, color: number): unknown {
  const { accuracy, error, taps } = LEVEL[level]
  const accurate = () => Math.random() < accuracy
  switch (data.kind) {
    case 'clock': return data.target * 1000 + randomInt(-error, error)
    case 'count': return Math.max(0, data.answer! + (accurate() ? 0 : pick([-4, -3, -2, -1, 1, 2, 3, 4])))
    case 'quiz': return accurate() ? data.correct : pick(data.options.map((_, i) => i).filter((i) => i !== data.correct))
    case 'majority': return accurate() ? 0 : randomInt(0, data.options.length - 1)
    case 'bluff': {
      if (data.stage === 'write') {
        return [
          'Persona que se ríe antes de entender el chiste.',
          'Instrumento pequeño que sirve para medir el viento.',
          'Ruido que hace la puerta al cerrarse muy despacio.',
          'Manera de caminar con pasos cortos y muy rápidos.',
          'Sombrero de tela ligera que se usa durante la cosecha.',
          'Reunión que empieza al atardecer y acaba con música.',
          'Huella que dejan los pájaros sobre arena mojada.',
          'Costumbre de guardar objetos que ya no se usan.',
        ][color]
      }
      const available = data.options?.filter(({ id: option }) => option !== data.own && !(data.authors?.[option] ?? []).includes(id)) ?? []
      return accurate() ? data.real : pick(available)?.id
    }
    case 'echo': return data.sequence!.map((shape) => accurate() ? shape : (shape + randomInt(1, 3)) % 4)
    case 'order': {
      const value = [...data.solution!]
      for (let i = value.length - 1; i > 0; i--) {
        if (accurate()) continue
        const j = randomInt(0, i - 1)
        ;[value[i], value[j]] = [value[j], value[i]]
      }
      return value
    }
    case 'turbo': return Math.floor(elapsed * (taps + color * .16) / 1000)
    case 'higher': return accurate() ? data.correct : 1 - data.correct!
    case 'estimate': {
      const answer = data.answer!
      const spread = Math.max(1, Math.round(answer * error / 2_000))
      const distance = randomInt(1, spread)
      return Math.max(0, answer + pick([-distance, distance]))
    }
  }
}

export function botDrawing(color: number, level: BotLevel, prompt = ''): Stroke[] {
  const offset = (color % 3 - 1) * 45
  const circle = (x: number, y: number, r: number): Point[] => Array.from({ length: 23 }, (_, i) => {
    const angle = i * Math.PI / 11
    return [Math.round(x + Math.cos(angle) * r), Math.round(y + Math.sin(angle) * r)]
  })
  const stroke = (points: Point[], ink = color % 5 + 1): Stroke => ({ color: ink, points })
  const box: Point[] = [[280, 390], [720, 390], [740, 710], [260, 710], [280, 390]]
  const animal = [[205, 540], [250, 370], [385, 355], [450, 485], [610, 525], [775, 481], [725, 590], [585, 637], [555, 765], [480, 765], [460, 630], [315, 607], [290, 755], [220, 755], [205, 540]] satisfies Point[]
  const outline = prompt.includes('tostadora') || prompt.includes('cactus') ? box
    : prompt.includes('pulpo') || prompt.includes('dinosaurio') || prompt.includes('tortuga') || prompt.includes('vaquita') || prompt.includes('rana') || prompt.includes('perro') ? animal
      : [[285, 735], [300, 443], [342, 317], [432, 261], [550, 270], [654, 372], [690, 735], [607, 671], [523, 747], [438, 679], [358, 742], [285, 735]] satisfies Point[]
  const art = [stroke(outline.map(([x, y]) => [x + offset, y])), stroke(circle(380 + offset, 456, 21), 0)]
  if (level !== 'easy') art.push(stroke(circle(538 + offset, 456, 21), 0), stroke([[415 + offset, 540], [454 + offset, 579], [506 + offset, 540]], 0))
  if (level === 'hard') art.push(stroke([[740, 342], [795, 235], [834, 358], [717, 292], [849, 284], [740, 342]], 4))
  return art
}

export const BOT_CLUES: Record<string, string> = {
  boda: 'anillos', graduación: 'diploma', metro: 'estación', autobús: 'parada',
  helado: 'frío', malteada: 'vaso', volcán: 'lava', montaña: 'cumbre',
  biblioteca: 'silencio', librería: 'estantes', sombrero: 'sombra', casco: 'protección',
  mago: 'truco', payaso: 'risas', río: 'corriente', canal: 'cauce',
}
