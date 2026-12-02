import { ECHO_BEAT_MS, ECHO_LEAD_MS, type Figure, type Game, type Phase, type StepData } from '../shared/protocol.ts'
import { MAJORITY, ORDER_SETS, QUIZ, RARE_WORDS, randomInt, shuffle } from './content.ts'
import { ESTIMATE_QUESTIONS, HIGHER_PAIRS } from './number-content.ts'
import { BRINDIS_STEP_GAMES } from './brindis.ts'
import type { BotLevel } from '../shared/protocol.ts'

export type Answers = Record<string, unknown>
export type Timing = { show: number; play: number; reveal: number }
type Accept = { value: unknown } | string
type AcceptInfo = { id: string; now: number; startedAt: number; previous: unknown; present: string[] }
type StepBot = { id: string; color: number; bot: BotLevel }

/**
 * Un minijuego por pasos. Cada paso pasa por show (solo la tele mira), play (los teléfonos
 * responden) y reveal (la tele explica el resultado). Una duración de 0 salta esa fase.
 */
export interface StepGame<D> {
  prepare(ids: string[]): D
  steps(data: D): number
  timing(data: D, step: number): Timing
  /** Se llama al empezar play. Sirve para preparar opciones que dependen de pasos anteriores. */
  enter?(data: D, step: number, answers: Answers[], present: string[]): void
  accept(data: D, step: number, value: unknown, info: AcceptInfo): Accept
  /** Termina play en cuanto responde toda la gente conectada. */
  waitAll: boolean
  /** Límite de play en milisegundos desde su inicio, si cambia al responder. */
  playLimit?(data: D, step: number): number | undefined
  hiddenTimer?: boolean
  bot?(data: D, step: number, answers: Answers[], bots: StepBot[], present: string[]): { id: string; elapsed: number; value: unknown } | undefined
  score(data: D, step: number, answers: Answers[], ids: string[]): Record<string, number>
  view(data: D, step: number, phase: Phase, answers: Answers[], viewer: string | undefined, host: boolean): StepData
}

const once = (previous: unknown, message = 'Ya registramos tu respuesta.') => previous !== undefined ? message : undefined
const isIndex = (value: unknown, length: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < length
const byPlayer = <T>(ids: string[], answers: Answers, map: (value: unknown) => T | null) =>
  Object.fromEntries(ids.map((id) => [id, answers[id] === undefined ? null : map(answers[id])]))
const idsOf = (answers: Answers) => Object.keys(answers)

// ——— Reloj interno ———
type Clock = { targets: number[] }
const clock: StepGame<Clock> = {
  prepare: () => ({ targets: shuffle([4, 5, 6, 7, 8, 9, 10]).slice(0, 4) }),
  steps: () => 4,
  timing: (data, step) => ({ show: 3_000, play: data.targets[step] * 1000 + 4_000, reveal: 4_500 }),
  accept(_data, _step, value, { now, startedAt, previous }) {
    const repeated = once(previous, 'Ya tocaste en este intento.')
    if (repeated) return repeated
    if (typeof value !== 'number' || !Number.isFinite(value)) return 'No pudimos leer tu tiempo.'
    return { value: Math.round(Math.min(Math.max(0, value), now - startedAt + 300)) }
  },
  waitAll: true,
  score(data, step, answers) {
    const target = data.targets[step] * 1000
    return Object.fromEntries(idsOf(answers[step]).map((id) => {
      const error = Math.abs((answers[step][id] as number) - target) / 1000
      return [id, Math.max(0, Math.round(25 - 12.5 * error))]
    }))
  },
  view: (data, step, phase, answers, _viewer, _host) => ({
    kind: 'clock',
    target: data.targets[step],
    ...(phase === 'reveal' && { times: Object.fromEntries(Object.entries(answers[step]).map(([id, ms]) => [id, ms as number])) }),
  }),
}

// ——— Vistazo ———
type CountStep = { shape: number; figures: Figure[]; answer: number }
function figures(step: number): CountStep {
  const cols = 10
  const rows = 6
  const total = 22 + step * 4
  const shape = randomInt(0, 3)
  const answer = Math.min(total - 6, randomInt(5, 9) + step * 2)
  const cells = shuffle(Array.from({ length: cols * rows }, (_, index) => index)).slice(0, total)
  const shapes = shuffle([
    ...Array.from({ length: answer }, () => shape),
    ...Array.from({ length: total - answer }, () => [0, 1, 2, 3].filter((other) => other !== shape)[randomInt(0, 2)]),
  ])
  const list = cells.map((cell, index): Figure => [
    Math.round(((cell % cols) + 0.22 + Math.random() * 0.56) * 1000 / cols),
    Math.round((Math.floor(cell / cols) + 0.22 + Math.random() * 0.56) * 1000 / rows),
    shapes[index],
    randomInt(0, 3),
  ])
  return { shape, figures: list, answer }
}
const count: StepGame<{ steps: CountStep[] }> = {
  prepare: () => ({ steps: [0, 1, 2, 3].map(figures) }),
  steps: () => 4,
  timing: (_data, step) => ({ show: 4_500 - step * 400, play: 15_000, reveal: 5_000 }),
  accept(_data, _step, value, { previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 99) return 'Escribe un número del 0 al 99.'
    return { value }
  },
  waitAll: true,
  score(data, step, answers) {
    const answer = data.steps[step].answer
    return Object.fromEntries(idsOf(answers[step]).map((id) => {
      const miss = Math.abs((answers[step][id] as number) - answer)
      return [id, [25, 15, 8][miss] ?? 0]
    }))
  },
  view(data, step, phase, answers, _viewer, host) {
    const current = data.steps[step]
    return {
      kind: 'count',
      shape: current.shape,
      ...(((phase === 'show' && host) || phase === 'reveal') && { figures: current.figures }),
      ...(phase === 'reveal' && { answer: current.answer, guesses: Object.fromEntries(Object.entries(answers[step]).map(([id, guess]) => [id, guess as number])) }),
    }
  },
}

// ——— Pregunta relámpago ———
type QuizQuestion = { question: string; options: string[]; correct: number }
const QUIZ_MS = 12_000
const quiz: StepGame<{ questions: QuizQuestion[] }> = {
  prepare: () => ({
    questions: shuffle(QUIZ).slice(0, 5).map(([question, ...answers]) => {
      const options = shuffle(answers)
      return { question, options, correct: options.indexOf(answers[0]) }
    }),
  }),
  steps: () => 5,
  timing: () => ({ show: 0, play: QUIZ_MS, reveal: 4_000 }),
  accept(_data, _step, value, { now, startedAt, previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    if (!isIndex(value, 4)) return 'Elige una de las cuatro opciones.'
    return { value: { pick: value, ms: now - startedAt } }
  },
  waitAll: true,
  score(data, step, answers) {
    const { correct } = data.questions[step]
    return Object.fromEntries(idsOf(answers[step]).map((id) => {
      const { pick, ms } = answers[step][id] as { pick: number; ms: number }
      return [id, pick === correct ? 12 + Math.round(8 * Math.max(0, 1 - ms / QUIZ_MS)) : 0]
    }))
  },
  view(data, step, phase, answers) {
    const { question, options, correct } = data.questions[step]
    return {
      kind: 'quiz', question, options,
      ...(phase === 'reveal' && { correct, picks: Object.fromEntries(Object.entries(answers[step]).map(([id, answer]) => [id, (answer as { pick: number }).pick])) }),
    }
  },
}

// ——— La mayoría manda ———
type MajorityQuestion = { question: string; options: string[] }
function tally(question: MajorityQuestion, answers: Answers) {
  const counts = question.options.map(() => 0)
  for (const pick of Object.values(answers)) counts[pick as number]++
  return counts
}
const majority: StepGame<{ questions: MajorityQuestion[] }> = {
  prepare: () => ({ questions: shuffle(MAJORITY).slice(0, 5).map(([question, ...options]) => ({ question, options })) }),
  steps: () => 5,
  timing: () => ({ show: 0, play: 12_000, reveal: 5_000 }),
  accept(data, step, value, { previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    if (!isIndex(value, data.questions[step].options.length)) return 'Elige una de las opciones.'
    return { value }
  },
  waitAll: true,
  score(data, step, answers) {
    const counts = tally(data.questions[step], answers[step])
    const top = Math.max(...counts)
    if (top < 2) return {}
    return Object.fromEntries(idsOf(answers[step]).map((id) => [id, counts[answers[step][id] as number] === top ? 20 : 0]))
  },
  view(data, step, phase, answers) {
    const question = data.questions[step]
    return {
      kind: 'majority', ...question,
      ...(phase === 'reveal' && { tally: tally(question, answers[step]), picks: answers[step] as Record<string, number> }),
    }
  },
}

// ——— Palabra rara ———
type BluffOption = { id: string; text: string; authors: string[]; real?: boolean }
type Bluff = { word: string; real: string; options: BluffOption[]; matched: string[] }
const simplify = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Mayúscula inicial y punto final, como las definiciones reales, para que el formato no delate a las inventadas. */
const tidy = (text: string) => {
  const clean = text.normalize('NFC').replace(/\s+/gu, ' ').trim()
  const capital = clean.charAt(0).toLocaleUpperCase('es') + clean.slice(1)
  return /[.!?…]$/u.test(capital) ? capital : `${capital}.`
}
const optionId = () => crypto.randomUUID().slice(0, 8)
const bluff: StepGame<Bluff> = {
  prepare() {
    const [word, real] = shuffle(RARE_WORDS)[0]
    return { word, real, options: [], matched: [] }
  },
  steps: () => 2,
  timing: (_data, step) => step === 0 ? { show: 0, play: 75_000, reveal: 0 } : { show: 0, play: 30_000, reveal: 10_000 },
  enter(data, step, answers) {
    if (step !== 1) return
    const real = simplify(data.real)
    const groups = new Map<string, BluffOption>()
    for (const [id, text] of Object.entries(answers[0]) as [string, string][]) {
      const key = simplify(text)
      if (key === real) { data.matched.push(id); continue }
      const group = groups.get(key)
      if (group) group.authors.push(id)
      else groups.set(key, { id: optionId(), text, authors: [id] })
    }
    data.options = shuffle([{ id: optionId(), text: data.real, authors: [], real: true }, ...groups.values()])
  },
  accept(data, step, value, { id, previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    if (step === 0) {
      if (typeof value !== 'string') return 'Escribe una definición.'
      const typed = value.replace(/\s+/gu, ' ').trim()
      if ([...typed].length < 3 || [...typed].length > 90 || /[\p{Cc}\p{Cf}]/u.test(typed)) return 'Escribe una definición de 3 a 90 caracteres.'
      return { value: tidy(typed) }
    }
    const option = data.options.find((entry) => entry.id === value)
    if (!option) return 'Elige una de las definiciones.'
    if (option.authors.includes(id)) return 'Esa definición es tuya. Elige otra.'
    return { value: option.id }
  },
  waitAll: true,
  score(data, step, answers, ids) {
    if (step === 0) return {}
    const points: Record<string, number> = Object.fromEntries(ids.map((id) => [id, data.matched.includes(id) ? 50 : 0]))
    for (const [voter, pick] of Object.entries(answers[1])) {
      const option = data.options.find((entry) => entry.id === pick)!
      if (option.real) points[voter] += 50
      for (const author of option.authors) points[author] += 25
    }
    for (const id of ids) points[id] = Math.min(100, points[id])
    return points
  },
  view(data, step, phase, answers, viewer) {
    if (step === 0) return { kind: 'bluff', stage: 'write', word: data.word }
    const own = data.options.find((option) => viewer && option.authors.includes(viewer))?.id
    return {
      kind: 'bluff', stage: 'vote', word: data.word,
      options: data.options.map(({ id, text }) => ({ id, text })),
      ...(own && { own }),
      ...(phase === 'reveal' && {
        real: data.options.find((option) => option.real)!.id,
        authors: Object.fromEntries(data.options.map((option) => [option.id, option.authors])),
        votes: answers[1] as Record<string, string>,
        matched: data.matched,
      }),
    }
  },
}

// ——— Eco ———
const ECHO_LENGTHS = [4, 5, 6, 7]
function sequence(length: number) {
  const list: number[] = []
  while (list.length < length) {
    const next = randomInt(0, 3)
    if (list.length >= 2 && list.at(-1) === next && list.at(-2) === next) continue
    list.push(next)
  }
  return list
}
const prefix = (answer: number[], solution: number[]) => {
  let index = 0
  while (index < solution.length && answer[index] === solution[index]) index++
  return index
}
const echo: StepGame<{ sequences: number[][] }> = {
  prepare: () => ({ sequences: ECHO_LENGTHS.map(sequence) }),
  steps: () => ECHO_LENGTHS.length,
  timing: (data, step) => ({ show: ECHO_LEAD_MS + data.sequences[step].length * ECHO_BEAT_MS, play: 5_000 + data.sequences[step].length * 900, reveal: 3_500 }),
  accept(data, step, value, { previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    const length = data.sequences[step].length
    if (!Array.isArray(value) || value.length !== length || !value.every((item) => isIndex(item, 4))) return `Toca ${length} figuras.`
    return { value }
  },
  waitAll: true,
  score(data, step, answers) {
    const solution = data.sequences[step]
    return Object.fromEntries(idsOf(answers[step]).map((id) => {
      const matched = prefix(answers[step][id] as number[], solution)
      return [id, matched === solution.length ? 25 : matched * 3]
    }))
  },
  view(data, step, phase, answers, _viewer, host) {
    const solution = data.sequences[step]
    return {
      kind: 'echo', length: solution.length,
      ...(((phase === 'show' && host) || phase === 'reveal') && { sequence: solution }),
      ...(phase === 'reveal' && { results: Object.fromEntries(Object.entries(answers[step]).map(([id, answer]) => [id, prefix(answer as number[], solution)])) }),
    }
  },
}

// ——— Ponlo en orden ———
type OrderSet = { prompt: string; items: string[]; values: string[]; solution: number[] }
const correctPositions = (answer: number[], solution: number[]) => solution.filter((item, index) => answer[index] === item).length
const order: StepGame<{ sets: OrderSet[] }> = {
  prepare: () => ({
    sets: shuffle(ORDER_SETS).slice(0, 4).map(([prompt, ...entries]) => {
      const display = shuffle(entries.map((_, index) => index))
      return {
        prompt,
        items: display.map((index) => entries[index][0]),
        values: display.map((index) => entries[index][1]),
        solution: entries.map((_, index) => display.indexOf(index)),
      }
    }),
  }),
  steps: () => 4,
  timing: () => ({ show: 0, play: 25_000, reveal: 6_000 }),
  accept(data, step, value, { previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    const size = data.sets[step].items.length
    if (!Array.isArray(value) || value.length !== size || new Set(value).size !== size || !value.every((item) => isIndex(item, size))) return 'Ordena las cuatro opciones.'
    return { value }
  },
  waitAll: true,
  score(data, step, answers) {
    const { solution } = data.sets[step]
    return Object.fromEntries(idsOf(answers[step]).map((id) => {
      const hits = correctPositions(answers[step][id] as number[], solution)
      return [id, hits * 5 + (hits === solution.length ? 5 : 0)]
    }))
  },
  view(data, step, phase, answers) {
    const { prompt, items, values, solution } = data.sets[step]
    return {
      kind: 'order', prompt, items,
      ...(phase === 'reveal' && { solution, values, results: Object.fromEntries(Object.entries(answers[step]).map(([id, answer]) => [id, correctPositions(answer as number[], solution)])) }),
    }
  },
}

// ——— Turbo ———
export const TURBO_RATE = 15
const turbo: StepGame<Record<string, never>> = {
  prepare: () => ({}),
  steps: () => 1,
  timing: () => ({ show: 3_000, play: 10_000, reveal: 6_000 }),
  accept(_data, _step, value, { now, startedAt, previous }) {
    if (!Number.isInteger(value) || (value as number) < 0) return 'No pudimos leer tus toques.'
    const cap = Math.floor((now - startedAt) / 1000 * TURBO_RATE) + 3
    return { value: Math.max(Number(previous ?? 0), Math.min(value as number, cap)) }
  },
  waitAll: false,
  score(_data, step, answers) {
    const counts = answers[step] as Record<string, number>
    const best = Math.max(0, ...Object.values(counts))
    return best ? Object.fromEntries(Object.entries(counts).map(([id, taps]) => [id, Math.round(100 * taps / best)])) : {}
  },
  view: (_data, step, _phase, answers) => ({ kind: 'turbo', counts: { ...(answers[step] as Record<string, number>) } }),
}

// ——— ¿Más o menos? ———
type HigherComparison = {
  metric: string; first: string; firstValue: number; second: string; secondValue: number; correct: 0 | 1
}
const HIGHER_STEPS = 6
const higher: StepGame<{ comparisons: HigherComparison[] }> = {
  prepare: () => ({
    comparisons: shuffle(HIGHER_PAIRS).slice(0, HIGHER_STEPS).map(({ metric, items }) => {
      const [[first, firstValue], [second, secondValue]] = shuffle(items)
      return { metric, first, firstValue, second, secondValue, correct: secondValue > firstValue ? 1 : 0 }
    }),
  }),
  steps: () => HIGHER_STEPS,
  timing: () => ({ show: 0, play: 12_000, reveal: 5_000 }),
  accept(_data, _step, value, { previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    return isIndex(value, 2) ? { value } : 'Elige una de las opciones.'
  },
  waitAll: true,
  score(data, step, answers) {
    return Object.fromEntries(idsOf(answers[step]).map((id) => {
      if (answers[step][id] !== data.comparisons[step].correct) return [id, 0]
      const perfect = step === HIGHER_STEPS - 1 && data.comparisons.every(({ correct }, index) => answers[index][id] === correct)
      return [id, perfect ? 20 : 16]
    }))
  },
  view(data, step, phase, answers) {
    const { metric, first, firstValue, second, secondValue, correct } = data.comparisons[step]
    return {
      kind: 'higher', metric, first, firstValue, second,
      ...(phase === 'reveal' && { secondValue, correct, picks: answers[step] as Record<string, number> }),
    }
  },
}

// ——— Al tanteo ———
const ESTIMATE_STEPS = 5
const estimate: StepGame<{ questions: { question: string; answer: number }[] }> = {
  prepare: () => ({ questions: shuffle(ESTIMATE_QUESTIONS).slice(0, ESTIMATE_STEPS) }),
  steps: () => ESTIMATE_STEPS,
  timing: () => ({ show: 0, play: 18_000, reveal: 6_000 }),
  accept(_data, _step, value, { previous }) {
    const repeated = once(previous)
    if (repeated) return repeated
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 9_999_999) return 'Escribe un número entero del 0 al 9999999.'
    return { value }
  },
  waitAll: true,
  score(data, step, answers) {
    const { answer } = data.questions[step]
    const ranked = Object.entries(answers[step]).map(([id, guess]) => ({ id, distance: Math.abs((guess as number) - answer) }))
      .sort((a, b) => a.distance - b.distance)
    const points = [20, 14, 10]
    let place = 0
    return Object.fromEntries(ranked.map(({ id, distance }, index) => {
      if (index === 0 || distance !== ranked[index - 1].distance) place = index
      return [id, points[place] ?? 5]
    }))
  },
  view(data, step, phase, answers) {
    const { question, answer } = data.questions[step]
    return {
      kind: 'estimate', question,
      ...(phase === 'reveal' && { answer, guesses: answers[step] as Record<string, number> }),
    }
  },
}

export const STEP_GAMES: Partial<Record<Game, StepGame<any>>> = { clock, count, quiz, majority, bluff, echo, order, turbo, higher, estimate, ...BRINDIS_STEP_GAMES }
