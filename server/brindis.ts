import { bankValue, BRINDIS_COUNT_COOLDOWN_MS, BRINDIS_COUNT_TARGET, BRINDIS_COUNT_WINDOW_MS, BRINDIS_PASS_MS } from '../shared/protocol.ts'
import { randomInt, shuffle } from './content.ts'
import type { StepGame } from './minigames.ts'

const MANGAS = 3
const HIDDEN_INTRO_MS = 1_500
const REVEAL_MS = 2_600

const bank: StepGame<{ breaks: number[] }> = {
  prepare: () => ({ breaks: Array.from({ length: MANGAS }, () => randomInt(3_800, 8_800)) }),
  steps: () => MANGAS,
  timing: (data, step) => ({ show: HIDDEN_INTRO_MS, play: data.breaks[step], reveal: REVEAL_MS }),
  hiddenTimer: true,
  waitAll: true,
  accept(_data, _step, value, { now, startedAt, previous }) {
    if (value !== 1 || previous !== undefined) return ''
    return { value: bankValue(now - startedAt) }
  },
  score: (_data, step, answers) => answers[step] as Record<string, number>,
  view: (_data, step, _phase, answers) => ({ kind: 'bank', banked: answers[step] as Record<string, number> }),
  bot(_data, step, answers, bots) {
    return bots.filter(({ id }) => answers[step][id] === undefined).map(({ id, color, bot }) => ({
      id, elapsed: { easy: 2_100, normal: 3_050, hard: 3_650 }[bot] + ((color + step) % 3) * 340, value: 1,
    })).sort((a, b) => a.elapsed - b.elapsed)[0]
  },
}

type Hot = { order: string[]; bursts: number[]; holder?: string; heldSince: number; held: Record<string, number>; passes: number }
const hot: StepGame<Hot> = {
  prepare: (ids) => ({
    order: shuffle(ids), bursts: Array.from({ length: MANGAS }, () => randomInt(6_000, 10_500)),
    heldSince: 0, held: {}, passes: 0,
  }),
  steps: () => MANGAS,
  timing: (data, step) => ({ show: HIDDEN_INTRO_MS, play: data.bursts[step], reveal: REVEAL_MS }),
  hiddenTimer: true,
  waitAll: false,
  enter(data, step, _answers, present) {
    const order = data.order.filter((id) => present.includes(id))
    data.holder = order[step % order.length]
    data.heldSince = 0
    data.held = {}
    data.passes = 0
  },
  accept(data, _step, value, { id, now, startedAt, present }) {
    const elapsed = now - startedAt
    if (data.holder !== id || typeof value !== 'string' || value === id || !present.includes(value) || elapsed - data.heldSince < BRINDIS_PASS_MS) return ''
    data.held[id] = (data.held[id] ?? 0) + elapsed - data.heldSince
    data.holder = value
    data.heldSince = elapsed
    return { value: ++data.passes }
  },
  score(data, _step, _answers, ids) {
    return Object.fromEntries(ids.map((id) => [id, id === data.holder ? 0 : Math.min(33, Math.floor((data.held[id] ?? 0) / 210))]))
  },
  view: (data) => ({ kind: 'hot', holder: data.holder, heldSince: data.heldSince }),
  bot(data, step, _answers, bots, present) {
    const holder = bots.find(({ id }) => id === data.holder)
    const targets = present.filter((id) => id !== data.holder)
    if (!holder || !targets.length) return
    const hold = { easy: 2_250, normal: 1_500, hard: 1_100 }[holder.bot]
    return { id: holder.id, elapsed: data.heldSince + hold, value: targets[(data.passes + step + holder.color) % targets.length] }
  },
}

type Cursed = {
  count: number
  turn: number
  scores: Record<string, number>
  last?: { id: string; elapsed: number }
  collision?: [string, string]
}
const cursed: StepGame<Cursed> = {
  prepare: () => ({ count: 0, turn: 0, scores: {} }),
  steps: () => 1,
  timing: () => ({ show: HIDDEN_INTRO_MS, play: 26_000, reveal: 3_500 }),
  waitAll: false,
  accept(data, _step, value, { id, now, startedAt, previous }) {
    const elapsed = now - startedAt
    if (value !== 1 || (typeof previous === 'number' && elapsed - previous < BRINDIS_COUNT_COOLDOWN_MS)) return ''
    const last = data.last
    if (last && elapsed - last.elapsed < BRINDIS_COUNT_WINDOW_MS) {
      if (data.collision) return ''
      data.count--
      data.scores[last.id] -= 2
      data.scores[id] = (data.scores[id] ?? 0) - 1
      data.collision = [last.id, id]
    } else {
      data.count++
      data.collision = undefined
      data.scores[id] = (data.scores[id] ?? 0) + 1
    }
    data.last = { id, elapsed }
    data.turn++
    return { value: elapsed }
  },
  playLimit: (data) => data.count === BRINDIS_COUNT_TARGET ? data.last!.elapsed + BRINDIS_COUNT_WINDOW_MS : undefined,
  score(data, _step, _answers, ids) {
    const closer = data.count === BRINDIS_COUNT_TARGET ? data.last?.id : undefined
    const raw = ids.map((id) => (data.scores[id] ?? 0) + (id === closer ? 3 : 0))
    const floor = Math.min(0, ...raw)
    const spread = Math.max(...raw) - floor
    return Object.fromEntries(ids.map((id, index) => [id, spread ? Math.round(100 * (raw[index] - floor) / spread) : 0]))
  },
  view: (data, _step, phase) => ({
    kind: 'cursed', count: data.count, collision: data.collision,
    closer: phase === 'reveal' && data.count === BRINDIS_COUNT_TARGET ? data.last?.id : undefined,
  }),
  bot(data, step, answers, bots) {
    if (!bots.length || data.count === BRINDIS_COUNT_TARGET) return
    const { id, bot } = bots[data.turn % bots.length]
    const delay = { easy: 1_700, normal: 1_350, hard: 1_150 }[bot]
    const elapsed = Math.max((data.last?.elapsed ?? 0) + delay, Number(answers[step][id] ?? 0) + BRINDIS_COUNT_COOLDOWN_MS)
    return { id, elapsed, value: 1 }
  },
}

export const BRINDIS_STEP_GAMES = { bank, hot, cursed }
