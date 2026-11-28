import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, advanceTime, createRoom, joinRoom, snapshot, type Member } from '../server/game.ts'
import type { Game } from '../shared/protocol.ts'

const HOST = { role: 'host' } as const
const START = 1_000

function party(games: Game[], humans: number, bots: number) {
  const room = createRoom('ABCDE', START)
  let now = START
  const players = Array.from({ length: humans }, (_, index) => {
    const player = joinRoom(room, `Jugador ${index + 1}`)
    assert(typeof player !== 'string')
    return { role: 'player' as const, id: player.id }
  })
  const online = new Set(players.map(({ id }) => id))
  const action = (input: Record<string, unknown>, member: Member = HOST, at = now) => {
    now = at
    return act(room, member, { roundId: room.round?.id, ...input }, now, online)
  }
  assert.equal(action({ type: 'bots', count: bots, difficulty: 'easy' }), undefined)
  assert.equal(action({ type: 'selection', games }), undefined)
  assert.equal(action({ type: 'start' }), undefined)
  const view = (member: Member = HOST) => snapshot(room, member, online, now)
  const finishRound = (points: Record<string, number> = {}) => {
    assert.equal(room.phase, 'intro')
    assert.equal(action({ type: 'launch' }), undefined)
    assert.equal(room.phase, 'live')
    assert.equal(action({ type: 'liveResult', points }), undefined)
    assert.equal(room.phase, 'result')
  }
  const advance = () => {
    now = room.round!.endsAt!
    assert.equal(advanceTime(room, now, online), true)
  }
  return { room, players, online, action, view, finishRound, advance }
}

test('the who interlude counts one vote per online human, reveals only afterward, and leaves scores unchanged', () => {
  const { room, players, online, action, view, finishRound, advance } = party(['sumo', 'paint', 'dodge'], 3, 1)
  const [ada, beto, cruz] = players
  const bot = room.players.find((player) => player.bot)!
  finishRound({ [ada.id]: 30, [beto.id]: 10 })
  online.delete(cruz.id)
  const score = view().players.map(({ score }) => score)
  const resultAt = room.round!.endsAt!
  advance()
  assert.equal(room.phase, 'whoVote')
  const deadline = room.round!.endsAt!
  assert.equal(deadline - resultAt, 12_000)
  const beforeVote = view().round!.who!
  assert.deepEqual(beforeVote.candidates, [ada.id, beto.id])
  assert(beforeVote.question.es && beforeVote.question.en)
  assert.equal(beforeVote.tally, undefined)
  assert.match(action({ type: 'whoVote', playerId: bot.id }, ada, resultAt + 1)!, /opciones/)
  assert.equal(action({ type: 'whoVote', playerId: beto.id }, cruz, resultAt + 1), '')
  assert.equal(action({ type: 'whoVote', playerId: ada.id }, ada, resultAt + 2), undefined)
  assert.equal(action({ type: 'whoVote', playerId: beto.id }, ada, resultAt + 3), '')
  assert.equal(view().round!.who!.answered, 1)
  assert.equal(view().round!.who!.ownVote, undefined)
  assert.equal(view(ada).round!.who!.ownVote, ada.id)
  assert.equal(view(beto).round!.who!.ownVote, undefined)
  assert.equal(view().round!.who!.tally, undefined)
  assert.equal(advanceTime(room, deadline - 1, online), false)

  advance()
  assert.equal(room.phase, 'whoReveal')
  assert.equal(room.round!.endsAt! - deadline, 5_000)
  assert.deepEqual(view().round!.who!.tally, { [ada.id]: 1, [beto.id]: 0 })
  assert.deepEqual(view().players.map(({ score }) => score), score)
  advance()
  assert.equal(room.round?.game, 'paint')

  finishRound()
  advance()
  const next = view().round!.who!
  assert.notDeepEqual(next.question, beforeVote.question)
  const nextVoteAt = room.round!.endsAt! - 12_000
  assert.equal(action({ type: 'whoVote', playerId: beto.id }, ada, nextVoteAt + 1), undefined)
  assert.equal(action({ type: 'whoVote', playerId: ada.id }, beto, nextVoteAt + 2), undefined)
  assert.equal(room.phase, 'whoReveal')
  assert.deepEqual(view().round!.who!.tally, { [ada.id]: 1, [beto.id]: 1 })
  advance()

  finishRound()
  advance()
  assert.equal(room.phase, 'finished')
  assert.equal(view().round, null)
  assert.deepEqual(view().players.map(({ score }) => score), score)
})

test('the who interlude is skipped with one online human playing with bots', () => {
  const { room, finishRound, advance } = party(['sumo', 'paint'], 1, 2)
  finishRound()
  advance()
  assert.equal(room.phase, 'intro')
  assert.equal(room.round?.game, 'paint')
  assert.equal(room.round?.who, undefined)
})
