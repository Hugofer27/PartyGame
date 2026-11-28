import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, advanceTime, authenticate, createRoom, joinRoom, nextRoomEvent, partyOrder, restoreRoundTimer, snapshot, type Room } from '../server/game.ts'
import { EXTRAS, GAMES, GAME_KEYS, HATS, PARTY_ROUNDS, type Game, type StepData } from '../shared/protocol.ts'

const HOST = { role: 'host' } as const
const START = 1_000
const sample = [{ color: 0, points: [[300, 200], [900, 600]] }]

function lobby(names = ['Ada', 'Beto', 'Cruz', 'Dani']) {
  const room = createRoom('ABCDE', START)
  const players = names.map((name) => {
    const player = joinRoom(room, name)
    assert(typeof player !== 'string')
    const identity = authenticate(room, player.token)
    assert(identity?.id)
    return { id: player.id, identity, token: player.token }
  })
  const online = new Set(players.map(({ id }) => id))
  const host = (type: string, now = START, extra: Record<string, unknown> = {}) => act(room, HOST, { type, roundId: room.round?.id, ...extra }, now, online)
  const playerActs = (index: number, input: Record<string, unknown>, now = START + 1) => act(room, players[index].identity, { roundId: room.round?.id, ...input }, now, online)
  const answer = (index: number, value: unknown, now = START + 1) => playerActs(index, { type: 'answer', step: room.round?.step, value }, now)
  return { room, players, online, host, playerActs, answer }
}

function party(game: Game = 'draw', names?: string[]) {
  const pending = lobby(names)
  assert.equal(pending.playerActs(0, { type: 'playlist', playlist: game }), undefined)
  assert.equal(pending.host('start'), undefined)
  assert.equal(pending.host('launch'), undefined)
  return pending
}

/** Avanza las fases con temporizador hasta llegar a la fase pedida. */
function until(room: Room, phase: string) {
  for (let guard = 0; room.phase !== phase; guard++) {
    assert(guard < 50, `No se llegó a ${phase}`)
    assert.equal(advanceTime(room, room.round!.endsAt!), true)
  }
}

const data = <K extends StepData['kind']>(room: Room, member: Parameters<typeof snapshot>[1], online: Set<string>, kind: K) => {
  const view = snapshot(room, member, online, START).round?.data
  assert.equal(view?.kind, kind)
  return view as Extract<StepData, { kind: K }>
}

test('drawing submissions and votes remain private until reveal; a vote can only be counted once', () => {
  const { room, players, online, playerActs } = party()
  assert.match(playerActs(0, { type: 'draw', strokes: [{ color: 0, points: [[-1, 5]] }] })!, /lienzo/)
  assert.equal(playerActs(0, { type: 'draw', strokes: sample }), undefined)
  assert.equal(snapshot(room, HOST, online, START).round?.drawings, undefined)
  assert.match(playerActs(0, { type: 'draw', strokes: sample })!, /Ya enviaste/)
  for (let index = 1; index < players.length; index++) assert.equal(playerActs(index, { type: 'draw', strokes: sample }), undefined)
  assert.equal(room.phase, 'vote')
  assert.equal(snapshot(room, HOST, online, START).round?.drawings?.length, 4)
  assert.match(playerActs(0, { type: 'vote', playerId: players[0].id })!, /otra opción/)
  assert.equal(playerActs(0, { type: 'vote', playerId: players[1].id }), undefined)
  assert.match(playerActs(0, { type: 'vote', playerId: players[2].id })!, /Ya registramos/)
  assert.equal(snapshot(room, HOST, online, START).round?.result, undefined)
  for (let index = 1; index < players.length; index++) assert.equal(playerActs(index, { type: 'vote', playerId: players[0].id }), undefined)
  assert.equal(room.phase, 'result')
  assert.equal(room.players[0].score, 100)
  assert.equal(room.players[1].score, 33)
  assert.equal(advanceTime(room, room.round!.endsAt!), true)
  assert.equal(room.phase, 'finished')
  assert.equal(advanceTime(room, START + 120_000), false)
  assert.equal(room.players[0].score, 100)
})

test('infiltrator roles are delivered privately, and votes only reveal the role at the result', () => {
  const { room, players, online, host, playerActs } = party('spy')
  const hostView = snapshot(room, HOST, online, START)
  assert.equal(hostView.you.word, undefined)
  assert.equal(hostView.round?.result, undefined)
  assert(!JSON.stringify(hostView).includes(room.hostToken))
  const words = players.map(({ identity }) => snapshot(room, identity, online, START).you.word)
  assert.deepEqual([...new Set(words)].map((word) => words.filter((entry) => entry === word).length).sort(), [1, 3])
  const spy = players.findIndex(({ id }) => id === room.round!.spyId)
  assert.equal(host('skip'), undefined)
  players.forEach(({ id }, index) => assert.equal(playerActs(index, { type: 'vote', playerId: index === spy ? players.find((other) => other.id !== id)!.id : players[spy].id }), undefined))
  assert.equal(room.phase, 'result')
  assert.equal(snapshot(room, HOST, online, START).round?.result?.spyId, players[spy].id)
  assert.equal(room.round?.result?.points[players[spy].id], 0)
})

test('reaction uses server deadlines, rejects duplicate and stale taps, and scores accuracy', () => {
  const { room, players, online, playerActs } = party('trap')
  const round = room.round!
  for (const [cueId, cue] of round.cues!.entries()) {
    const view = snapshot(room, players[0].identity, online, round.endsAt! - 1)
    assert.deepEqual(view.round?.cue, { id: cueId, label: cue.label, total: 8 })
    assert.match(playerActs(0, { type: 'tap', cueId: cueId + 1 })!, /disponible/)
    if (cue.target) {
      assert.equal(playerActs(0, { type: 'tap', cueId }), undefined)
      assert.match(playerActs(0, { type: 'tap', cueId })!, /Ya tocaste/)
    }
    if (!cue.target) assert.equal(playerActs(1, { type: 'tap', cueId }), undefined)
    assert.equal(advanceTime(room, round.endsAt! - 1), false)
    assert.equal(advanceTime(room, round.endsAt!), true)
  }
  assert.equal(room.phase, 'result')
  assert.equal(round.result?.points[players[0].id], 100)
  assert.equal(round.result?.points[players[1].id], 0)
})

test('room actions are restricted by role, active player count, and round identity', () => {
  const { room, players, online, playerActs } = party()
  assert.match(playerActs(0, { type: 'next' })!, /disponible/)
  assert.match(playerActs(0, { type: 'draw', roundId: 'old', strokes: sample })!, /disponible/)
  const empty = createRoom('FGHJK', START)
  assert.match(act(empty, HOST, { type: 'start' }, START, online)!, /2 jugadores/)
  assert.equal(authenticate(room, 'unknown'), undefined)
  assert.deepEqual(authenticate(room, players[0].token), players[0].identity)
})

test('the first connected player leads while participants update their own readiness', () => {
  const { room, players, online, playerActs } = lobby()
  assert.equal(snapshot(room, players[0].identity, online, START).you.canLead, true)
  assert.equal(snapshot(room, players[1].identity, online, START).you.canLead, false)
  assert.match(playerActs(1, { type: 'playlist', playlist: 'draw' })!, /disponible/)
  assert.match(playerActs(1, { type: 'start' })!, /disponible/)
  assert.equal(playerActs(1, { type: 'ready', ready: true }), undefined)
  assert.equal(snapshot(room, HOST, online, START).players[1].ready, true)
  online.delete(players[0].id)
  assert.equal(snapshot(room, players[1].identity, online, START).you.canLead, true)
  assert.match(playerActs(1, { type: 'remove', playerId: players[2].id })!, /pantalla grande/)
  assert.equal(playerActs(1, { type: 'remove', playerId: players[0].id }), undefined)
})

test('each ghost starts with its own hat and only its owner can dress it outside a round', () => {
  const { room, players, online, playerActs } = lobby()
  const looks = snapshot(room, HOST, online, START).players.map(({ hat, extra }) => [hat, extra])
  assert.equal(new Set(looks.map(([hat]) => hat)).size, players.length)
  assert(looks.every(([hat, extra]) => hat > 0 && extra === 0))
  assert.equal(playerActs(1, { type: 'look', hat: 3, extra: 2 }), undefined)
  assert.deepEqual(snapshot(room, HOST, online, START).players.map(({ hat, extra }) => [hat, extra])[1], [3, 2])
  assert.equal(playerActs(1, { type: 'look', hat: 3, extra: 2 }), '')
  assert.match(playerActs(1, { type: 'look', hat: HATS.length, extra: 0 })!, /no existe/)
  assert.match(playerActs(1, { type: 'look', hat: 1.5, extra: 0 })!, /no existe/)
  assert.match(playerActs(1, { type: 'look', hat: 1, extra: EXTRAS.length })!, /no existe/)
  assert.match(act(room, HOST, { type: 'look', hat: 1, extra: 1 }, START, online)!, /disponible/)
  assert.equal(playerActs(0, { type: 'playlist', playlist: 'draw' }), undefined)
  assert.equal(act(room, HOST, { type: 'start' }, START, online), undefined)
  assert.match(playerActs(1, { type: 'look', hat: 4, extra: 0 })!, /disponible/)
})

test('party picks five different games that fit the group size', () => {
  for (const count of [2, 3, 8]) {
    const order = partyOrder(count)
    assert.equal(order.length, PARTY_ROUNDS)
    assert.equal(new Set(order).size, PARTY_ROUNDS)
    assert(order.every((game) => GAMES[game].minPlayers <= count))
  }
})

test('two-player party runs every round on its timers and can replay in the same room', () => {
  const { room, playerActs } = lobby(['Ada', 'Beto'])
  assert.equal(playerActs(0, { type: 'playlist', playlist: 'spy' }), undefined)
  assert.match(playerActs(0, { type: 'start' })!, /3 jugadores/)
  assert.equal(playerActs(0, { type: 'playlist', playlist: 'party' }), undefined)
  assert.equal(playerActs(0, { type: 'start' }), undefined)
  assert.equal(room.order.length, PARTY_ROUNDS)
  const first = room.round!.id
  const introEnd = room.round!.endsAt!
  assert.equal(advanceTime(room, introEnd - 1), false)
  assert.equal(advanceTime(room, introEnd), true)
  for (let guard = 0; room.round; guard++) {
    assert(guard < 200)
    assert.equal(advanceTime(room, room.round.endsAt!), true)
    if (room.round && room.round.id !== first) assert.notEqual(room.round.id, first)
  }
  assert.equal(room.phase, 'finished')
  assert.equal(playerActs(0, { type: 'again' }), undefined)
  assert.equal(room.phase, 'intro')
  assert.equal(room.code, 'ABCDE')
  assert.deepEqual(room.players.map(({ score }) => score), [0, 0])
})

test('every minigame finishes on its timers when nobody answers', () => {
  for (const game of GAME_KEYS) {
    const names = ['Ada', 'Beto', 'Cruz']
    const { room } = party(game, names)
    for (let guard = 0; room.phase !== 'finished'; guard++) {
      assert(guard < 100, `${game} no terminó`)
      assert.equal(advanceTime(room, room.round!.endsAt!), true)
    }
    // Sin votos, el infiltrado gana su ronda; en el resto nadie suma sin jugar.
    if (game !== 'spy') assert(room.players.every(({ score }) => score === 0), game)
  }
})

test('a restored room starts its countdown when upgraded from an untimed intro', () => {
  const { room, host } = lobby()
  assert.equal(host('start'), undefined)
  room.round!.endsAt = null
  assert.equal(restoreRoundTimer(room, START), true)
  assert.equal(restoreRoundTimer(room, START + 20), false)
  assert.equal(advanceTime(room, room.round!.endsAt!), true)
  assert.notEqual(room.phase, 'intro')
})

test('quick quiz rewards correct and fast answers, ends early, and ignores stale steps', () => {
  const { room, players, online, answer, playerActs } = party('quiz')
  assert.equal(room.phase, 'play')
  const question = data(room, players[0].identity, online, 'quiz')
  assert.equal(question.correct, undefined)
  const correct = (room.round!.data as { questions: { correct: number }[] }).questions[0].correct
  const now = room.round!.phaseStartedAt!
  assert.equal(answer(0, correct, now), undefined)
  assert.match(answer(0, correct, now)!, /Ya registramos/)
  assert.match(answer(1, 7, now)!, /cuatro opciones/)
  assert.equal(answer(1, correct, now + 6_000), undefined)
  assert.equal(answer(2, (correct + 1) % 4, now), undefined)
  assert.equal(playerActs(3, { type: 'answer', step: 3, value: correct }), '')
  assert.equal(answer(3, (correct + 1) % 4, now), undefined)
  assert.equal(room.phase, 'reveal')
  assert.deepEqual(Object.values(room.round!.stepPoints!), [20, 16, 0, 0])
  assert.equal(data(room, HOST, online, 'quiz').correct, correct)
  until(room, 'result')
  assert.equal(room.round!.result!.points[players[0].id], 20)
})

test('rare word: own definitions cannot be voted, fooling others and finding the real one score', () => {
  const { room, players, online, answer } = party('bluff')
  const real = (room.round!.data as { real: string }).real
  assert.equal(answer(0, 'Un pastel muy dulce de Navidad.'), undefined)
  assert.equal(answer(1, 'Un pastel  muy dulce de navidad'), undefined)
  assert.equal(answer(2, real.toUpperCase()), undefined)
  assert.match(answer(3, 'ab')!, /3 a 90/)
  assert.equal(answer(3, 'Pájaro que canta de noche.'), undefined)
  assert.equal(room.phase, 'play')
  assert.equal(room.round!.step, 1)
  const view = data(room, players[0].identity, online, 'bluff')
  assert.equal(view.options!.length, 3)
  assert(view.own)
  assert.equal(view.real, undefined)
  assert.equal(data(room, players[1].identity, online, 'bluff').own, view.own)
  assert.match(answer(0, view.own!)!, /tuya/)
  const options = (room.round!.data as { options: { id: string; real?: boolean; authors: string[] }[] }).options
  const realId = options.find((option) => option.real)!.id
  const fake3 = options.find((option) => option.authors.includes(players[3].id))!.id
  assert.equal(answer(0, realId), undefined)
  assert.equal(answer(1, fake3), undefined)
  assert.equal(answer(2, view.own!), undefined)
  assert.equal(answer(3, view.own!), undefined)
  assert.equal(room.phase, 'reveal')
  assert.deepEqual(players.map(({ id }) => room.round!.stepPoints![id]), [100, 50, 50, 25])
})

test('glance and echo keep the answer on the big screen during the show phase', () => {
  for (const game of ['count', 'echo'] as const) {
    const { room, players, online } = party(game)
    assert.equal(room.phase, 'show')
    const hostView = snapshot(room, HOST, online, START).round!.data!
    const playerView = snapshot(room, players[0].identity, online, START).round!.data!
    if (hostView.kind === 'count' && playerView.kind === 'count') {
      assert(hostView.figures!.length >= 22)
      assert.equal(playerView.figures, undefined)
      assert.equal(hostView.answer, undefined)
    }
    if (hostView.kind === 'echo' && playerView.kind === 'echo') {
      assert.equal(hostView.sequence!.length, 4)
      assert.equal(playerView.sequence, undefined)
    }
  }
})

test('glance counts exact and near guesses, internal clock scores the error in seconds', () => {
  const glance = party('count')
  until(glance.room, 'play')
  const answer = (glance.room.round!.data as { steps: { answer: number }[] }).steps[0].answer
  ;[answer, answer + 1, answer - 2, answer + 5].forEach((guess, index) => assert.equal(glance.answer(index, guess), undefined))
  assert.deepEqual(Object.values(glance.room.round!.stepPoints!), [25, 15, 8, 0])

  const timing = party('clock')
  until(timing.room, 'play')
  const target = (timing.room.round!.data as { targets: number[] }).targets[0] * 1000
  const started = timing.room.round!.phaseStartedAt!
  assert.equal(timing.answer(0, target, started + target), undefined)
  assert.equal(timing.answer(1, target + 1000, started + target + 1000), undefined)
  assert.equal(timing.answer(2, target + 9000, started + target), undefined)
  assert.equal(timing.answer(3, target - 400, started + target), undefined)
  assert.deepEqual(Object.values(timing.room.round!.stepPoints!), [25, 13, 21, 20])
})

test('turbo counts only rise, are capped by elapsed time, and score against the leader', () => {
  const { room, answer } = party('turbo')
  until(room, 'play')
  const started = room.round!.phaseStartedAt!
  assert.equal(answer(0, 500, started + 1000), undefined)
  assert.equal((room.round!.answers![0] as Record<string, number>)[room.players[0].id], 18)
  assert.equal(answer(0, 10, started + 2000), '')
  assert.equal(answer(0, 60, started + 5000), undefined)
  assert.equal(answer(1, 30, started + 5000), undefined)
  assert.equal(room.phase, 'play')
  until(room, 'reveal')
  assert.deepEqual(Object.values(room.round!.stepPoints!), [100, 50, 0, 0])
})

test('majority scores the biggest group, order rewards positions and a perfect bonus', () => {
  const herd = party('majority')
  ;[0, 0, 0, 1].forEach((pick, index) => assert.equal(herd.answer(index, pick), undefined))
  assert.deepEqual(Object.values(herd.room.round!.stepPoints!), [20, 20, 20, 0])

  const line = party('order')
  const solution = (line.room.round!.data as { sets: { solution: number[] }[] }).sets[0].solution
  const swapped = [solution[1], solution[0], solution[2], solution[3]]
  assert.match(line.answer(0, [0, 0, 1, 2])!, /cuatro/)
  assert.equal(line.answer(0, solution), undefined)
  assert.equal(line.answer(1, swapped), undefined)
  assert.equal(line.answer(2, [...solution].reverse()), undefined)
  assert.equal(line.answer(3, swapped), undefined)
  assert.deepEqual(Object.values(line.room.round!.stepPoints!), [25, 10, 0, 10])
})

test('live games accept a clamped result only from the big screen', () => {
  const { room, players, playerActs, host } = party('sumo')
  assert.equal(room.phase, 'live')
  assert.equal(playerActs(0, { type: 'liveResult', points: { [players[0].id]: 100 } }), '')
  assert.match(host('liveResult', START, { points: { [players[0].id]: 'mucho' } })!, /inválido/)
  assert.equal(host('liveResult', START, { points: { [players[0].id]: 250, [players[1].id]: -3, [players[2].id]: 41.6 } }), undefined)
  assert.equal(room.phase, 'result')
  assert.deepEqual(room.players.map(({ score }) => score), [100, 0, 42, 0])
  assert.equal(playerActs(0, { type: 'input', x: 1, y: 1, b: 0 }), '')
})

test('the TV can pause and resume the current step without spending its time', () => {
  const { room, host, playerActs, answer, online } = party('quiz')
  const round = room.round!
  const initialStart = round.phaseStartedAt!
  const initialEnd = round.endsAt!
  const pause = initialStart + 500
  assert.equal(playerActs(0, { type: 'pause', paused: true }, pause), '')
  assert.equal(host('pause', pause, { paused: true }), undefined)
  assert.equal(nextRoomEvent(room), room.expiresAt)
  assert.equal(advanceTime(room, initialEnd + 10_000, online), false)
  assert.match(answer(0, 0, initialEnd + 10_000)!, /pausa/)
  assert.equal(snapshot(room, HOST, online, initialEnd).round?.pausedAt, pause)

  const resume = initialEnd + 11_000
  assert.equal(host('pause', resume, { paused: false }), undefined)
  assert.equal(round.phaseStartedAt, initialStart + resume - pause)
  assert.equal(nextRoomEvent(room), initialEnd + resume - pause)
  assert.equal(answer(0, 0, resume + 50), undefined)
  assert.equal((round.answers![0][room.players[0].id] as { ms: number }).ms, 550)
})

test('an ordered gallery selection can run all games with configured bots', () => {
  const { room, host, online } = lobby([])
  const games = [...GAME_KEYS].reverse()
  assert.match(host('selection', START, { games: ['quiz', 'quiz'] })!, /disponibles/)
  assert.equal(host('selection', START, { games }), undefined)
  assert.match(host('start')!, /3 jugadores/)
  assert.match(host('bots', START, { count: 9, difficulty: 'hard' })!, /cantidad/)
  assert.equal(host('bots', START, { count: 3, difficulty: 'hard' }), undefined)
  const botRoom = snapshot(room, HOST, online, START)
  assert.equal(botRoom.captainId, undefined)
  assert(botRoom.players.every(({ bot, ready, online }) => bot === 'hard' && ready && online))
  assert.equal(host('start'), undefined)
  assert.deepEqual(room.order, games)

  const completed: Game[] = []
  for (let events = 0; room.phase !== 'finished'; events++) {
    assert(events < 250)
    const now = nextRoomEvent(room)
    if (room.phase === 'result') {
      completed.push(room.round!.game)
      if (room.round!.game === 'draw') assert.equal(Object.keys(room.round!.drawings).length, 3)
      if (room.round!.game === 'quiz') assert(room.round!.answers?.every((answers) => Object.keys(answers).length === 3))
    }
    assert.equal(advanceTime(room, now, online), true)
  }
  assert.deepEqual(completed, games)
})
