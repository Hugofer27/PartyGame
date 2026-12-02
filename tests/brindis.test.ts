import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, advanceTime, createRoom, joinRoom, nextRoomEvent, partyOrder, snapshot } from '../server/game.ts'
import { bankValue, BRINDIS_COUNT_TARGET, BRINDIS_COUNT_WINDOW_MS, BRINDIS_EXCLUSIVES, BRINDIS_PASS_MS, GAMES, modeGames, type Game } from '../shared/protocol.ts'

const HOST = { role: 'host' } as const
const START = 1_000

function lobby(names = ['Ada', 'Beto', 'Cruz']) {
  const room = createRoom('ABCDE', START)
  const ids = names.map((name) => {
    const player = joinRoom(room, name)
    assert(typeof player !== 'string')
    return player.id
  })
  const online = new Set(ids)
  const host = (type: string, fields = {}, now = START) => act(room, HOST, { type, roundId: room.round?.id, ...fields }, now, online)
  const player = (id: string, type: string, fields = {}, now = START) => act(room, { role: 'player', id }, { type, roundId: room.round?.id, ...fields }, now, online)
  const answer = (id: string, value: unknown, elapsed: number) => player(id, 'answer', { step: room.round!.step, value }, room.round!.phaseStartedAt! + elapsed)
  const view = () => snapshot(room, HOST, online, START)
  const advance = () => assert.equal(advanceTime(room, room.round!.endsAt!, online), true)
  const start = (game: Game) => {
    assert.equal(host('matchMode', { mode: 'brindis' }), undefined)
    assert.equal(host('playlist', { playlist: game }), undefined)
    assert.equal(host('start'), undefined)
    assert.equal(host('launch'), undefined)
    if (room.phase === 'show') advance()
  }
  return { room, ids, online, host, player, answer, view, advance, start }
}

test('the host and captain share mode changes and Quick Party always includes an eligible exclusive', () => {
  const { room, ids: [captain, guest], host, player, view } = lobby(['Ada', 'Beto'])
  assert.equal(view().matchMode, 'classic')
  assert.equal(host('playlist', { playlist: 'bank' }), 'Elige un minijuego disponible.')
  assert.equal(host('selection', { games: ['draw', 'sumo'] }), undefined)
  assert.equal(player(guest, 'matchMode', { mode: 'brindis' }), 'Esa acción ya no está disponible.')
  assert.equal(player(captain, 'matchMode', { mode: 'brindis' }), undefined)
  assert.equal(view().matchMode, 'brindis')
  assert.deepEqual(view().selection, ['sumo'])
  assert.equal(host('selection', { games: ['draw'] }), 'Elige minijuegos disponibles.')
  assert.equal(host('selection', { games: ['hot'] }), undefined)
  assert.match(host('start')!, /3 jugadores/)
  assert.equal(host('matchMode', { mode: 'classic' }), undefined)
  assert.equal(room.playlist, 'party')
  for (let count = 2; count <= 8; count++) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const games = partyOrder(count, 'brindis')
      assert.equal(new Set(games).size, 5)
      assert(games.every((game) => modeGames('brindis').includes(game) && GAMES[game].minPlayers <= count))
      assert(games.some((game) => BRINDIS_EXCLUSIVES.includes(game)))
    }
  }
})

test('only the unique online human in last place can skip the toast and Brindis advances directly', () => {
  const { room, ids: [ada, beto, cruz], host, player, advance, view } = lobby()
  host('matchMode', { mode: 'brindis' })
  host('selection', { games: ['sumo', 'hail'] })
  host('start')
  host('launch')
  assert.equal(host('liveResult', { points: { [ada]: 56, [beto]: 20, [cruz]: 90 } }), undefined)
  assert.deepEqual(view().round?.result?.brindis, { kind: 'invite', playerId: beto })
  assert.equal(player(ada, 'passBrindis'), '')
  assert.equal(player(beto, 'passBrindis'), undefined)
  assert.equal(player(beto, 'passBrindis'), '')
  assert.deepEqual(view().round?.result?.brindis, { kind: 'passed', playerId: beto })
  advance()
  assert.equal(room.phase, 'intro')
  host('launch')
  assert.equal(host('liveResult', { points: { [ada]: 5, [beto]: 44, [cruz]: 5 } }), undefined)
  assert.deepEqual(view().round?.result?.brindis, { kind: 'tie' })
})

test('an offline last-place player or a bot produces no toast', () => {
  const { room, ids: [ada, beto], online, host, start, view, advance } = lobby(['Ada', 'Beto'])
  host('bots', { count: 1, difficulty: 'normal' })
  const bot = room.players.find(({ bot }) => bot)!.id
  start('sumo')
  online.delete(beto)
  host('liveResult', { points: { [ada]: 90, [beto]: 0, [bot]: 10 } })
  assert.deepEqual(view().round?.result?.brindis, { kind: 'none' })
  online.add(beto)
  advance()
  host('again')
  host('launch')
  host('liveResult', { points: { [ada]: 90, [beto]: 10, [bot]: 0 } })
  assert.deepEqual(view().round?.result?.brindis, { kind: 'none' })
})

test('Cash Out hides the break time, banks once using server time and gives zero after a break', () => {
  const { room, ids: [ada, beto], start, view, answer, advance } = lobby(['Ada', 'Beto'])
  start('bank')
  assert.equal(view().round?.endsAt, null)
  assert.equal(answer(ada, 1, 1_300), undefined)
  assert.equal(answer(ada, 1, 2_600), '')
  assert.equal(answer(beto, 1, room.round!.endsAt! - room.round!.phaseStartedAt!), '')
  advance()
  assert.deepEqual(view().round?.stepPoints, { [ada]: bankValue(1_300), [beto]: 0 })
  advance()
  assert.equal(room.phase, 'show')
  advance()
  assert.equal(answer(ada, 1, 800), undefined)
  assert.equal(answer(beto, 1, 1_400), undefined)
  assert.equal(room.phase, 'reveal')
})

test('Hot Ghost only accepts passes from the current holder to connected players and burns the holder’s score', () => {
  const { ids, online, start, view, answer, advance } = lobby()
  start('hot')
  assert.equal(view().round?.endsAt, null)
  const data = view().round?.data
  assert(data?.kind === 'hot' && data.holder)
  const [receiver, offline] = ids.filter((id) => id !== data.holder)
  online.delete(offline)
  assert.equal(answer(receiver, data.holder, BRINDIS_PASS_MS + 30), '')
  assert.equal(answer(data.holder, receiver, BRINDIS_PASS_MS - 1), '')
  assert.equal(answer(data.holder, offline, 800), '')
  assert.equal(answer(data.holder, receiver, 1_050), undefined)
  assert.equal(answer(receiver, data.holder, 2_100), undefined)
  advance()
  assert.equal(view().round?.stepPoints?.[data.holder], 0)
  assert.equal(view().round?.stepPoints?.[receiver], 5)
})

test('Cursed Count rolls back a colliding last tap and awards the closing bonus after the window', () => {
  const { room, ids: [ada, beto, cruz], start, answer, view, advance } = lobby()
  start('cursed')
  const originalEnd = room.round!.endsAt
  assert.equal(answer(ada, 1, 100), undefined)
  assert.equal(answer(beto, 1, 200), undefined)
  assert.deepEqual(view().round?.data, { kind: 'cursed', count: 0, collision: [ada, beto], closer: undefined })
  assert.equal(answer(cruz, 1, 300), '')
  assert.equal(answer(beto, 1, 800), '')
  for (let i = 0; i < BRINDIS_COUNT_TARGET; i++) assert.equal(answer(ada, 1, 2_000 + i * 1_150), undefined)
  assert.equal(room.round!.endsAt, room.round!.phaseStartedAt! + 2_000 + 11 * 1_150 + BRINDIS_COUNT_WINDOW_MS)
  assert.equal(answer(beto, 1, 14_750), undefined)
  assert.equal(room.round!.endsAt, originalEnd)
  assert.equal(answer(cruz, 1, 15_200), undefined)
  advance()
  assert.deepEqual(view().round?.data, { kind: 'cursed', count: 12, collision: undefined, closer: cruz })
  assert.equal(view().round?.stepPoints?.[ada], 100)
  assert(view().round!.stepPoints![cruz] > view().round!.stepPoints![beto])
})

test('bots take scheduled turns in all three exclusives and finish within bounded events', () => {
  const { room, online, host } = lobby([])
  host('bots', { count: 3, difficulty: 'normal' })
  host('matchMode', { mode: 'brindis' })
  host('selection', { games: BRINDIS_EXCLUSIVES })
  host('start')
  const completed: Game[] = []
  for (let events = 0; room.phase !== 'finished'; events++) {
    assert(events < 100)
    if (room.phase === 'result') {
      completed.push(room.round!.game)
      assert(Object.values(room.round!.result!.points).some((points) => points > 0))
    }
    assert.equal(advanceTime(room, nextRoomEvent(room), online), true)
  }
  assert.deepEqual(completed, BRINDIS_EXCLUSIVES)
})
