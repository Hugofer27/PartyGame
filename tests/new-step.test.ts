import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, advanceTime, createRoom, joinRoom, snapshot, type Member } from '../server/game.ts'
import { ESTIMATE_QUESTIONS, HIGHER_PAIRS } from '../server/number-content.ts'
import type { Game } from '../shared/protocol.ts'

const HOST = { role: 'host' } as const
const START = 1_000

function start(game: Game, size: number) {
  const room = createRoom('ABCDE', START)
  const players = Array.from({ length: size }, (_, index) => {
    const player = joinRoom(room, `Jugador ${index + 1}`)
    assert(typeof player !== 'string')
    return { role: 'player' as const, id: player.id }
  })
  const online = new Set(players.map(({ id }) => id))
  assert.equal(act(room, players[0], { type: 'playlist', playlist: game }, START, online), undefined)
  assert.equal(act(room, HOST, { type: 'start' }, START, online), undefined)
  assert.equal(act(room, HOST, { type: 'launch', roundId: room.round!.id }, START, online), undefined)
  const advance = () => assert.equal(advanceTime(room, room.round!.endsAt!, online), true)
  const view = (player: Member = HOST) => snapshot(room, player, online, START).round!
  const answer = (index: number, value: unknown) => act(room, players[index], {
    type: 'answer', roundId: room.round!.id, step: room.round!.step, value,
  }, room.round!.phaseStartedAt! + 1, online)
  return { room, players, view, answer, advance }
}

test('higher keeps the second number private and awards a four-point perfect-round bonus', () => {
  const { room, players, view, answer, advance } = start('higher', 2)
  const comparisons = new Set<string>()
  for (let step = 0; step < 6; step++) {
    assert.equal(room.phase, 'play')
    assert.equal(view().steps, 6)
    const comparison = view().data
    assert(comparison?.kind === 'higher')
    assert.equal(comparison.secondValue, undefined)
    assert.equal(comparison.correct, undefined)
    const phone = view(players[1]).data
    assert(phone?.kind === 'higher')
    assert.equal(phone.secondValue, undefined)
    const pair = HIGHER_PAIRS.find(({ items }) => items.some(([item]) => item === comparison.first) && items.some(([item]) => item === comparison.second))!
    assert(pair)
    comparisons.add(pair.items[0][0])
    const secondValue = pair.items.find(([item]) => item === comparison.second)![1]
    const correct = secondValue > comparison.firstValue ? 1 : 0
    assert.match(answer(0, 2)!, /opciones/)
    assert.equal(answer(0, correct), undefined)
    assert.match(answer(0, 1 - correct)!, /registramos/)
    assert.equal(answer(1, step === 0 ? 1 - correct : correct), undefined)
    assert.equal(room.phase, 'reveal')
    const revealed = view().data
    assert(revealed?.kind === 'higher')
    assert.equal(revealed.secondValue, secondValue)
    assert.equal(revealed.correct, correct)
    assert.deepEqual(view().stepPoints, { [players[0].id]: step === 5 ? 20 : 16, [players[1].id]: step === 0 ? 0 : 16 })
    advance()
  }
  assert.equal(comparisons.size, 6)
  assert.equal(room.phase, 'result')
  assert.deepEqual(view().result!.points, { [players[0].id]: 100, [players[1].id]: 80 })
})

test('estimate scores every valid guess, assigns equal points to tied distances, and ignores missing answers', () => {
  const { room, players, view, answer, advance } = start('estimate', 8)
  const questions = new Set<string>()
  const steps = [
    { offsets: [0, -1, 1, 4, 5, 6, 7], scores: [20, 14, 14, 5, 5, 5, 5, 0] },
    { offsets: [1, 2, 3, 4, 5, 6, 7, 8], scores: [20, 14, 10, 5, 5, 5, 5, 5] },
    { offsets: [0, 0, -1, 3, 4, 5, 6, 7], scores: [20, 20, 10, 5, 5, 5, 5, 5] },
    { offsets: [], scores: [0, 0, 0, 0, 0, 0, 0, 0] },
    { offsets: [], scores: [0, 0, 0, 0, 0, 0, 0, 0] },
  ]
  for (const { offsets, scores } of steps) {
    assert.equal(room.phase, 'play')
    assert.equal(view().steps, 5)
    const question = view().data
    assert(question?.kind === 'estimate')
    assert.equal(question.answer, undefined)
    const phone = view(players[1]).data
    assert(phone?.kind === 'estimate')
    assert.equal(phone.guesses, undefined)
    questions.add(question.question)
    const actual = ESTIMATE_QUESTIONS.find((entry) => entry.question === question.question)!.answer
    for (const invalid of ['0', -1, 1.5, 10_000_000, Infinity]) assert.match(answer(0, invalid)!, /entero/)
    offsets.forEach((offset, index) => assert.equal(answer(index, actual + offset), undefined))
    if (offsets.length < players.length) advance()
    assert.equal(room.phase, 'reveal')
    const revealed = view().data
    assert(revealed?.kind === 'estimate')
    assert.equal(revealed.answer, actual)
    assert.deepEqual(revealed.guesses, Object.fromEntries(offsets.map((offset, index) => [players[index].id, actual + offset])))
    assert.deepEqual(view().stepPoints, Object.fromEntries(players.map(({ id }, index) => [id, scores[index]])))
    advance()
  }
  assert.equal(questions.size, 5)
  assert.equal(room.phase, 'result')
})
