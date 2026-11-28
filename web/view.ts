import { BOT_LEVELS, EXTRAS, GAMES, GAME_KEYS, HATS, INK, MAX_PLAYERS, PARTY_ROUNDS, minimumPlayers, type BotLevel, type Game, type PlayerView, type Snapshot } from '../shared/protocol.ts'
import control from './assets/control.webp'
import { hideTimer, hostStep, playerStep } from './games.ts'
import { ghostSvg } from './ghost.ts'
import { avatar, escape, icon } from './ui.ts'
import { fraction, language, t } from './i18n.ts'
import { gameCopy } from './english.ts'
import { roomCopy } from './english-content.ts'

declare const __JUEGOPARTY_VERSION__: string
declare const __JUEGOPARTY_REVISION__: string

const COLOR_NAMES = ['lila', 'lima', 'rosa', 'azul', 'durazno', 'turquesa', 'malva', 'dorado']
const ENGLISH_COLORS = ['lilac', 'lime', 'pink', 'blue', 'peach', 'turquoise', 'mauve', 'gold']
const ENGLISH_HATS = ['No hat', 'Party hat', 'Top hat', 'Crown', 'Beanie', 'Witch hat', 'Cap', 'Bow', 'Flower', 'Viking helmet', 'Chef hat', 'Propeller hat', 'Halo']
const ENGLISH_EXTRAS = ['None', 'Glasses', 'Sunglasses', 'Mustache', 'Bow tie', 'Scarf', 'Monocle', 'Mask']
/** Cómo reconocer tu fantasma en la tele. */
function ghostName(player: PlayerView) {
  const es = `el fantasma ${COLOR_NAMES[player.color]}${player.hat ? ` con ${HATS[player.hat].toLowerCase()}` : ''}`
  const en = `the ${ENGLISH_COLORS[player.color]} ghost${player.hat ? ` with the ${ENGLISH_HATS[player.hat].toLowerCase()}` : ''}`
  return t(es, en)
}

export { escape, icon }

const roundText = (state: Snapshot) => t(`Ronda ${state.round!.number} de ${state.round!.total}`, `Round ${state.round!.number} of ${state.round!.total}`)
const timer = (state: Snapshot) => state.round?.endsAt && !hideTimer(state) && state.phase !== 'live' ? `<span class="timer" data-clock aria-label="${t('Tiempo restante', 'Time remaining')}">–</span>` : ''
const voteCountCopy = (count: number) => t(`${count} ${count === 1 ? 'voto' : 'votos'}`, `${count} ${count === 1 ? 'vote' : 'votes'}`)
const playerStatus = (player: PlayerView) => player.bot ? botLabel(player.bot) : !player.online ? t('Sin conexión', 'Offline') : player.ready ? t('Listo', 'Ready') : t('En línea', 'Online')
const nextRoundCopy = (round: NonNullable<Snapshot['round']>) => round.number === round.total ? t('Se viene el marcador final.', 'The final scoreboard is next.') : t('La siguiente ronda empieza en breve.', 'The next round starts shortly.')
const animalProgress = (id: number, total: number) => t(`Animal ${id + 1} de ${total}`, `Animal ${id + 1} of ${total}`)
const action = (type: string, label: string, after = '', disabled = false) => `<button class="btn btn-primary" data-action="${type}" ${disabled ? 'disabled' : ''}>${label}${after}</button>`
const secondary = (type: string, label: string) => `<button class="btn btn-outline" data-action="${type}">${label}</button>`
const playlistName = (state: Snapshot) => state.playlist === 'party' ? t('Party rápido', 'Quick Party')
  : state.playlist === 'custom' ? t(`${state.selection?.length ?? 0} minijuegos elegidos`, `${state.selection?.length ?? 0} minigames selected`)
    : gameCopy(state.playlist).name
const botLabel = (bot: BotLevel) => ({ easy: t('Fácil', 'Easy'), normal: t('Normal', 'Normal'), hard: t('Difícil', 'Hard') })[bot]

function roundRule(state: Snapshot) {
  const game = state.round!.game
  if (game === 'draw' && state.players.length === 2) return t('Dibuja la consigna del teléfono y envíala. La tele revela los dos dibujos. Cada dibujo enviado suma 100 puntos.', 'Draw the prompt on your phone and send it. The TV reveals both drawings. Each submitted drawing earns 100 points.')
  return gameCopy(game).rule
}

export function topbar(state: Snapshot | null, home: boolean) {
  return `<a class="brand" href="#inicio" aria-label="${t('JuegoParty, inicio', 'JuegoParty, home')}"><span class="brand-mark">${icon('spark')}</span>Juego<span>Party</span></a>
    <div class="top-actions${state?.you.role === 'player' ? ' player-tools' : ''}">
    ${home ? `<button class="text-button help-link" data-ui="help">${t('Ver minijuegos', 'See minigames')}</button>` : ''}
    ${state?.you.role === 'host' ? `<button class="text-button pause-toggle" data-action="pause" hidden></button><button class="text-button sound-toggle" data-ui="sound"></button>` : ''}
    ${state?.you.role === 'player' ? `<span class="room-chip">${t('Sala', 'Room')} <strong>${state.code}</strong></span>` : ''}
    ${state ? `<button class="text-button fullscreen${state.you.role === 'player' ? ' player-fullscreen' : ''}" data-ui="fullscreen">${icon('full')} <span>${t('Pantalla completa', 'Fullscreen')}</span></button>` : ''}
    <button class="text-button language-toggle" data-ui="language" aria-label="${t('Cambiar a inglés', 'Switch to Spanish')}"><span aria-hidden="true">${language() === 'en' ? 'ES' : 'EN'}</span></button>
    </div>`
}

const previews = import.meta.glob<string>('./assets/previews/*.gif', { query: '?url', import: 'default', eager: true })

function gameTile(game: Game, position?: number) {
  const copy = gameCopy(game)
  const file = `${language() === 'en' ? 'en-' : ''}${game}.gif`
  return `<span class="tile-media ${game}"><span class="game-icon ${game}">${icon(game)}</span><span class="preview-layer" data-preview="${previews[`./assets/previews/${file}`] ?? ''}" aria-hidden="true"></span>
    ${position === undefined ? '' : `<span class="tile-check">${position ? `${icon('check')} ${position}` : icon('plus')}</span>`}</span>
    <span class="tile-copy"><strong>${copy.name}</strong><small>${copy.label} · ${t('desde', 'from')} ${GAMES[game].minPlayers}</small></span>`
}

export function home() {
  return `<section class="hero" aria-labelledby="welcome">
    <div class="hero-body">
      <h1 id="welcome">${t('La fiesta<br />empieza <em>aquí.</em>', 'The party<br />starts <em>here.</em>')}</h1>
      <p>${t('Enciende la tele. Junta a tus amigos. Sus teléfonos son los controles.', 'Turn on the TV and get your friends together. Their phones are the controllers.')}</p>
      <div class="hero-actions">
        <button class="btn btn-primary" data-ui="create">${icon('tv')} ${t('Crear una sala', 'Create a room')} ${icon('arrow')}</button>
        <a class="btn btn-outline" href="#entrar">${icon('phone')} ${t('Unirme con código', 'Join with a code')}</a>
      </div>
      <span class="hero-meta">
        ${icon('people')} ${t('2–8 jugadores', '2–8 players')} <span aria-hidden="true">·</span> ${t('Desde el navegador', 'In your browser')}
        <span class="release-version">${t('Versión', 'Version')} ${__JUEGOPARTY_VERSION__} · ${__JUEGOPARTY_REVISION__ || 'local'}</span>
      </span>
    </div>
    <div class="hero-art"><img src="${control}" alt="" width="1448" height="1086" fetchpriority="high" /></div>
  </section>
  <section id="como" class="lineup" aria-labelledby="lineup-heading" tabindex="-1">
    <div class="lineup-heading"><h2 id="lineup-heading">${GAME_KEYS.length} ${t('minijuegos', 'minigames')}</h2><p>${t(`Elige tus favoritos o juega ${PARTY_ROUNDS} rondas al azar.`, `Pick your favorites or play ${PARTY_ROUNDS} random rounds.`)}</p></div>
    <ul class="gallery">${GAME_KEYS.map((game) => `<li class="game-tile" tabindex="0">${gameTile(game)}</li>`).join('')}</ul>
  </section>`
}

export function joinForm(code: string) {
  return `<section class="join-panel">
    <a class="back-link" href="#inicio">${icon('back')} ${t('Volver al inicio', 'Back to home')}</a>
    <span class="game-icon spy feature-icon" aria-hidden="true">${icon('phone')}</span>
    <h1>${t('Entra a la sala', 'Join the room')}</h1>
    <p>${t('Usa el código de la tele y escoge un apodo.', 'Enter the code from the TV and choose a nickname.')}</p>
    <form id="join-form">
      <label for="room-code">${t('Código de sala', 'Room code')}</label>
      <input id="room-code" name="code" placeholder="ABCDE" maxlength="5" required autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escape(code)}" />
      <label for="nickname">${t('Tu apodo', 'Your nickname')}</label>
      <input id="nickname" name="name" placeholder="${t('Escribe tu apodo', 'Enter your nickname')}" maxlength="36" required autocomplete="nickname" />
      <button class="btn btn-primary" type="submit">${t('Entrar', 'Join')} ${icon('arrow')}</button>
    </form>
  </section>`
}

export function waiting() {
  return `<section class="join-panel" aria-busy="true"><h1>${t('Abriendo la sala…', 'Opening the room…')}</h1><p>${t('Conectando con la partida.', 'Connecting to the game.')}</p><a class="back-link" href="#inicio">${t('Volver al inicio', 'Back to home')}</a></section>`
}

function matchSetup(state: Snapshot) {
  const connected = state.players.filter((player) => player.online)
  const ready = connected.filter((player) => player.ready).length
  const selected = state.playlist === 'custom' ? state.selection ?? [] : state.playlist === 'party' ? [] : [state.playlist]
  const needed = Math.max(0, minimumPlayers(state.playlist, selected) - connected.length)
  const offline = connected.length < state.players.length
  const status = needed ? (needed === 1 ? t('Falta una persona conectada.', 'One more player is needed.') : t(`Faltan ${needed} personas conectadas.`, `${needed} more players are needed.`))
    : offline ? t('Hay jugadores desconectados. Espera o quítalos de la sala.', 'Some players are offline. Wait for them or remove them from the room.') : ''
  const empty = state.playlist === 'custom' && selected.length === 0
  const start = state.playlist === 'party' ? t('Jugar Party rápido', 'Play Quick Party') : t(`Jugar ${selected.length} ${selected.length === 1 ? 'minijuego' : 'minijuegos'}`, `Play ${selected.length} ${selected.length === 1 ? 'minigame' : 'minigames'}`)
  return `<div class="match-setup">
    <div class="match-heading"><h3>${t('Minijuegos', 'Minigames')}</h3><span class="ready-count">${t(`${ready} de ${connected.length} listos`, `${ready} of ${connected.length} ready`)}</span></div>
    <p class="gallery-help">${t('Marca tus juegos en orden. Mantén presionado para verlos en acción.', 'Pick your games in order. Press and hold to see them in action.')}</p>
    <button class="game-choice quick-party" data-action="playlist" data-id="party" aria-pressed="${state.playlist === 'party'}">${icon('spark')}<span>${t('Party rápido', 'Quick Party')}<small>${t(`${PARTY_ROUNDS} rondas al azar`, `${PARTY_ROUNDS} random rounds`)}</small></span></button>
    <div class="gallery selectable-gallery" role="group" aria-label="${t('Seleccionar minijuegos', 'Select minigames')}">
      ${GAME_KEYS.map((game) => {
        const position = selected.indexOf(game) + 1
        return `<button class="game-tile" data-action="selection" data-id="${game}" aria-pressed="${position > 0}">${gameTile(game, position)}</button>`
      }).join('')}
    </div>
    <div class="match-start">${action('start', empty ? t('Elige un minijuego', 'Select a minigame') : start, icon('play'), Boolean(needed || offline || empty))}${status ? `<p class="start-status">${status}</p>` : ''}</div>
  </div>`
}

function botSettings(state: Snapshot) {
  const bots = state.players.filter(({ bot }) => bot)
  const available = MAX_PLAYERS - (state.players.length - bots.length)
  return `<fieldset class="bot-settings"><legend>${t('Bots', 'Bots')}</legend>
    <label>${t('Cantidad', 'Number')}<select data-bot-count>${Array.from({ length: available + 1 }, (_, count) => `<option value="${count}" ${count === bots.length ? 'selected' : ''}>${count}</option>`).join('')}</select></label>
    <label>${t('Dificultad', 'Difficulty')}<select data-bot-level>${BOT_LEVELS.map((level) => `<option value="${level}" ${level === (state.botDifficulty ?? bots[0]?.bot ?? 'normal') ? 'selected' : ''}>${botLabel(level)}</option>`).join('')}</select></label>
    ${secondary('bots', t('Aplicar', 'Apply'))}</fieldset>`
}

function lobbyHost(state: Snapshot, invite: URL | null) {
  const count = state.players.filter((player) => player.online).length
  return `<section class="lobby-grid">
    <div class="invite">
      <h1>${invite ? t('Escanea para jugar', 'Scan to play') : t('Código de la sala', 'Room code')}</h1>
      ${invite ? `<p>${t('Abre la cámara de tu teléfono.', 'Open your phone’s camera.')}</p><div class="qr-wrap" id="room-qr" aria-label="${t('Código QR para entrar', 'QR code to join')}"></div><p>${t('O entra con el código', 'Or join with the code')}</p>` : ''}
      <strong class="invite-code">${state.code}</strong>
      <div class="invite-actions">${invite ? `<button class="btn btn-on-purple" data-ui="copy">${icon('copy')} ${t('Copiar enlace', 'Copy link')}</button>` : ''}<a class="btn btn-on-purple" href="#entrar/${state.code}" target="_blank" rel="noopener">${icon('phone')} ${t('Abrir control', 'Open controller')}</a></div>
      ${invite && invite.origin !== location.origin ? `<small class="lan-help">${t('También puedes abrir', 'You can also open')} <a href="${escape(invite.href)}" target="_blank" rel="noopener">${escape(invite.host)}</a> ${t('desde la misma Wi‑Fi.', 'on the same Wi‑Fi network.')}</small>` : ''}
      ${!invite ? `<small class="lan-help">${t('Para mostrar un QR que funcione en otros dispositivos, abre el juego con la dirección de red que aparece en la terminal.', 'Open the network address shown in the terminal to display a QR code other devices can use.')}</small>` : ''}
    </div>
    <div class="lobby-roster">
      <div class="lobby-heading"><div><h2>${t('La sala', 'The room')}</h2>${leaderName(state)}</div><span class="lobby-count">${count}<small> / ${MAX_PLAYERS}</small></span></div>
      <ul class="roster">${state.players.map((player) => `<li id="roster-${player.id}">${avatar(player, player.ready ? 'happy' : 'idle')}<span class="player-name">${escape(player.name)}</span><span class="player-status ${player.online && player.ready ? 'is-ready' : ''}">${playerStatus(player)}</span><button class="icon-button" data-action="remove" data-id="${player.id}" aria-label="${t('Quitar a', 'Remove')} ${escape(player.name)}" title="${t('Quitar jugador', 'Remove player')}">${icon('close')}</button></li>`).join('')}
      ${state.players.length === 0 ? `<li class="empty-roster">${t('Los jugadores aparecen aquí al entrar.', 'Players appear here when they join.')}</li>` : ''}</ul>
      ${botSettings(state)}
      ${matchSetup(state)}
    </div>
  </section>`
}

function leaderName(state: Snapshot) {
  const player = state.players.find(({ id }) => id === state.captainId)
  return player ? `<p><strong>${escape(player.name)}</strong> ${t('dirige desde su celular.', 'is hosting from their phone.')}</p>` : ''
}

function scoreboard(state: Snapshot) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  const best = ranked[0]?.score ?? 0
  const mood = (player: PlayerView) => best > 0 && player.score === best ? 'happy' : 'idle'
  return `<ol class="scoreboard">${ranked.map((player) => {
    const trap = state.round?.result?.trapStats?.[player.id]
    return `<li>${avatar(player, mood(player))}<span class="player-name">${escape(player.name)}${trap ? `<small>${trap.hits} ${trap.hits === 1 ? t('acierto', 'hit') : t('aciertos', 'hits')} · ${trap.misses} ${trap.misses === 1 ? t('toque en falso', 'false tap') : t('toques en falso', 'false taps')}</small>` : ''}</span>${state.round?.result ? `<span class="score-delta">+${state.round.result.points[player.id] ?? 0}</span>` : ''}<strong>${player.score}<small> pts</small></strong></li>`
  }).join('')}</ol>`
}

function drawings(state: Snapshot, controls: boolean) {
  const votes = state.round!.result?.votes
  const top = Math.max(0, ...Object.values(votes ?? {}))
  return `<div class="drawings">${(state.round!.drawings ?? []).map(({ playerId }, index) => {
    const player = state.players.find(({ id }) => id === playerId)!
    const voted = state.you.voted === playerId
    const own = state.you.id === playerId
    const voteCount = state.round?.result?.votes?.[playerId] ?? 0
    const drawing = t(`Dibujo ${index + 1}`, `Drawing ${index + 1}`)
    const canvas = `<canvas width="360" height="225" data-drawing="${playerId}" role="img" aria-label="${drawing}"></canvas>`
    if (controls) return `<button class="drawing-option" data-action="vote" data-id="${playerId}" ${own || state.you.voted ? 'disabled' : ''}>${canvas}<span>${own ? t('Tu dibujo', 'Your drawing') : voted ? t(`Votaste por el dibujo ${index + 1}`, `You picked drawing ${index + 1}`) : t(`Votar por el dibujo ${index + 1}`, `Vote for drawing ${index + 1}`)}</span></button>`
    const favorite = top > 0 && voteCount === top
    return `<figure class="drawing-option${favorite ? ' is-favorite' : ''}">${canvas}<figcaption>${favorite ? icon('trophy') : ''} ${state.phase === 'result' ? `${escape(player.name)} · ${voteCountCopy(voteCount)}` : drawing}</figcaption></figure>`
  }).join('')}</div>`
}

function roundSummary(state: Snapshot) {
  const round = state.round!
  if (round.game === 'spy' && round.result?.spyId) {
    const spy = state.players.find(({ id }) => id === round.result!.spyId)!
    const [usual, secret] = round.result.words!
    return `<div class="spy-reveal">${avatar(spy)}<p><strong>${escape(spy.name)}</strong> ${t('era el infiltrado. Las palabras eran', 'was the infiltrator. The words were')} <strong>${escape(roomCopy(usual))}</strong> ${t('y', 'and')} <strong>${escape(roomCopy(secret))}</strong>.</p></div>`
  }
  if (round.game === 'draw' && state.players.length === 2) return `<p>${t('Cada dibujo enviado suma 100 puntos.', 'Each submitted drawing earns 100 points.')}</p>`
  if (round.game === 'draw' && (round.drawings?.length ?? 0) < 2) return `<p>${t('Hacían falta dos dibujos para votar.', 'At least two drawings were needed to vote.')}</p>`
  return ''
}

function finished(state: Snapshot) {
  const max = Math.max(...state.players.map(({ score }) => score))
  const leaders = state.players.filter(({ score }) => score === max)
  const names = escape(new Intl.ListFormat(language()).format(leaders.map(({ name }) => name)))
  const headline = leaders.length === 1 ? t(`¡Ganó ${names}!`, `${names} wins!`) : leaders.length === state.players.length ? t('¡Empate general!', 'Everyone tied!') : t('¡Tenemos un empate!', 'It’s a tie!')
  return `<section class="stage finish"><div class="stage-center"><span class="game-icon draw feature-icon">${icon('trophy')}</span><h1>${headline}</h1>${leaders.length > 1 && leaders.length < state.players.length ? `<p>${names} ${t('comparten el primer lugar.', 'share first place.')}</p>` : ''}
    ${state.you.canLead ? `<div class="stage-actions">${action('again', t('Jugar la revancha', 'Play again'), icon('arrow'), state.players.some((player) => !player.online))}${secondary('lobby', t('Volver a la sala', 'Back to the room'))}</div>` : `<p>${t('Quien dirige puede arrancar la revancha desde su celular.', 'The host can start a rematch from their phone.')}</p>`}</div>${scoreboard(state)}</section>`
}

function hostRound(state: Snapshot) {
  const round = state.round!
  const game = gameCopy(round.game)
  let body = ''
  if (state.phase === 'intro') body = `<div class="stage-center"><span class="game-icon ${round.game} feature-icon">${icon(round.game)}</span><h1>${game.name}</h1><p>${roundRule(state)}</p><div class="countdown">${t('Empieza en', 'Starts in')} ${timer(state)}</div></div>`
  if (state.phase === 'draw') body = `<div class="stage-center"><span class="game-icon draw feature-icon">${icon('draw')}</span><h1>${t('¡A dibujar!', 'Time to draw!')}</h1><p>${escape(roomCopy(round.prompt!))}</p><span class="big-count round-progress">${icon('draw')} <strong data-progress>${fraction(round.drawingCount ?? 0, state.players.length)}</strong> ${t('dibujos enviados', 'drawings submitted')}</span></div>`
  if (state.phase === 'clues') body = `<div class="stage-center"><h1>${t('Den sus pistas', 'Give your clues')}</h1><p>${t('Una pista por persona, en este orden.', 'One clue per player, in this order.')}</p><ol class="clue-order">${round.clueOrder!.map((id) => {
    const player = state.players.find((entry) => entry.id === id)!
    const clue = round.botClues?.[id]
    return `<li>${avatar(player)} ${escape(player.name)}${clue ? `<strong>«${escape(roomCopy(clue))}»</strong>` : ''}</li>`
  }).join('')}</ol>${action('skip', t('Abrir votación', 'Open voting'), icon('arrow'))}</div>`
  if (state.phase === 'trap') body = `<div class="stage-center trap-stage"><strong class="big-count">${animalProgress(round.cue!.id, round.cue!.total)}</strong><div class="trap-ticket"><span class="game-icon trap">${icon('trap')}</span><h1>${escape(roomCopy(round.cue!.label))}</h1></div><p>${t('Toca en tu teléfono si tiene alas.', 'Tap on your phone if it has wings.')}</p></div>`
  if (state.phase === 'vote') body = `<div class="stage-center"><h1>${round.game === 'draw' ? t('Elijan su favorito', 'Choose your favorite') : t('¿Quién se infiltró?', 'Who’s the infiltrator?')}</h1><p class="round-progress">${icon(round.game === 'draw' ? 'check' : 'spy')} ${t('Voten desde el teléfono.', 'Vote on your phone.')} <strong data-progress>${fraction(round.voteCount ?? 0, round.eligible ?? 0)} ${t('votos', 'votes')}</strong></p></div>${round.game === 'draw' ? drawings(state, false) : ''}`
  if (state.phase === 'show' || state.phase === 'play' || state.phase === 'reveal') body = hostStep(state)
  if (state.phase === 'live') body = `<div class="live-wrap"><canvas id="live-canvas" width="1600" height="900" role="img" aria-label="${t('Pista de', 'Arena for')} ${game.name}"></canvas><div><ol class="live-legend" id="live-legend" aria-label="${t('Marcador en vivo', 'Live scoreboard')}"></ol>${round.game === 'sumo' ? '<p id="live-event" class="live-event" role="status"></p>' : ''}</div></div>`
  if (state.phase === 'result') body = `<div class="result-grid"><div><h1>${t('Resultado de la ronda', 'Round results')}</h1>${roundSummary(state)}<p>${nextRoundCopy(round)}</p></div>${scoreboard(state)}</div>${round.game === 'draw' && round.drawings!.length ? drawings(state, false) : ''}`
  return `<section class="stage stage-${state.phase} game-${round.game}"><header class="stage-header"><span>${roundText(state)} <span aria-hidden="true">·</span> ${game.name}</span>${state.phase === 'intro' ? '' : timer(state)}</header>${body}</section>`
}

function drawPad() {
  const names = language() === 'es' ? ['Tinta', 'Violeta', 'Rosa', 'Verde', 'Naranja', 'Azul'] : ['Ink', 'Purple', 'Pink', 'Green', 'Orange', 'Blue']
  const undo = t('Deshacer trazo', 'Undo stroke')
  return `<div class="pad"><canvas id="pad" width="720" height="450" aria-label="${t('Lienzo para dibujar', 'Drawing canvas')}"></canvas>
    <div class="pad-tools"><div class="pad-controls"><div class="inks" aria-label="${t('Colores', 'Colors')}">${INK.map((color, index) => `<button class="ink" data-ui="ink" data-id="${index}" style="--ink:${color}" aria-label="${names[index]}" aria-pressed="false"></button>`).join('')}</div>
    <button class="icon-button" data-ui="undo" aria-label="${undo}" title="${undo}">${icon('undo')}</button><button class="text-button" data-ui="clear">${t('Borrar', 'Clear')}</button></div>
    <p id="pad-limit" hidden>${t('Llegaste al límite del lienzo. Deshaz un trazo si necesitas espacio.', 'The canvas is full. Undo a stroke to make room.')}</p>
    ${action('draw', t('Enviar dibujo', 'Submit drawing'), icon('arrow'), true)}</div></div>`
}

function playerRound(state: Snapshot) {
  const round = state.round!
  const game = gameCopy(round.game)
  let body = ''
  switch (state.phase) {
    case 'intro': body = `<span class="game-icon ${round.game} feature-icon">${icon(round.game)}</span><h1>${game.name}</h1><p>${roundRule(state)}</p><p class="subtle">${t('La ronda empieza al terminar la cuenta.', 'The round starts when the countdown ends.')}</p>`; break
    case 'draw': body = state.you.submitted
      ? `<span class="game-icon draw feature-icon">${icon('check')}</span><h1>${t('Dibujo enviado', 'Drawing submitted')}</h1><p>${t('Mira la tele para la revelación.', 'Watch the TV for the reveal.')}</p>`
      : `<h1>${escape(roomCopy(round.prompt!))}</h1><p>${t('Dibuja la consigna y envíala antes de que se acabe el tiempo.', 'Draw the prompt and submit it before time runs out.')}</p>${drawPad()}`; break
    case 'clues': body = `<div class="secret-ticket"><p class="secret-label">${icon('spy')} ${t('Tu palabra secreta', 'Your secret word')}</p><h1 class="secret-word">${escape(roomCopy(state.you.word!))}</h1></div><p>${t('Cuando te toque, da una pista en voz alta sin decir la palabra.', 'On your turn, give a clue aloud without saying the word.')}</p>${state.you.canLead ? secondary('skip', t('Ya dieron sus pistas · Abrir votación', 'Clues are done · Open voting')) : ''}`; break
    case 'trap': body = `<p>${animalProgress(round.cue!.id, round.cue!.total)}</p><h1 class="cue-label">${escape(roomCopy(round.cue!.label))}</h1><p>${t('Toca solo si tiene alas.', 'Tap only if it has wings.')}</p><button class="tap-button" data-action="tap" ${state.you.tapped ? 'disabled' : ''}>${icon(state.you.tapped ? 'check' : 'trap')} ${state.you.tapped ? t('Registrado', 'Recorded') : t('¡Tocar!', 'Tap!')}</button>`; break
    case 'vote': body = round.game === 'draw'
      ? `<h1>${t('Vota por tu favorito', 'Vote for your favorite')}</h1><p>${state.you.voted ? t('Voto registrado. Mira la tele para el resultado.', 'Vote recorded. Watch the TV for the result.') : t('Elige un dibujo de otra persona.', 'Pick someone else’s drawing.')}</p>${drawings(state, true)}`
      : `<h1>${t('¿Quién se infiltró?', 'Who’s the infiltrator?')}</h1><p>${state.you.voted ? t('Voto registrado. Mira la tele para el resultado.', 'Vote recorded. Watch the TV for the result.') : t('Elige a la persona que tenía una palabra distinta.', 'Pick the person who had a different word.')}</p>
        <div class="vote-list">${state.players.filter(({ id }) => id !== state.you.id).map((player) => `<button data-action="vote" data-id="${player.id}" ${state.you.voted ? 'disabled' : ''}>${avatar(player)} <span>${escape(player.name)}</span>${state.you.voted === player.id ? icon('check') : ''}</button>`).join('')}</div>`; break
    case 'show': case 'play': case 'reveal': body = playerStep(state); break
    case 'live': {
      const me = state.players.find(({ id }) => id === state.you.id)!
      const boost = round.game === 'sumo' ? t('Empujón', 'Shove') : t('Acelerón', 'Boost')
      body = `<div id="live-pad" class="live-pad">
        <div class="stick-zone"><div class="stick" aria-hidden="true"><div class="knob"></div></div><span class="stick-label">${t('Mover', 'Move')}</span></div>
        <p class="live-hint">${avatar(me)} <span>${t('En la tele eres', 'On the TV you are')} ${escape(ghostName(me))}.</span></p>
        <button class="live-button" aria-label="${boost}. ${t('También con la barra espaciadora.', 'You can also press Space.')}">${icon(round.game === 'sumo' ? 'sumo' : 'turbo')}<span>${boost}</span></button></div>`
      break
    }
    case 'result': body = `<h1>${t('Resultado de la ronda', 'Round results')}</h1>${roundSummary(state)}${scoreboard(state)}<p class="subtle">${nextRoundCopy(round)}</p>`; break
  }
  return `<section class="control-panel controller-round panel-${state.phase} game-${round.game}"><header class="stage-header"><span>${roundText(state)} <span aria-hidden="true">·</span> ${game.name}</span>${timer(state)}</header><p class="rotate-hint">${icon('rotate')} ${t('Gira el teléfono para jugar en horizontal.', 'Turn your phone sideways to play.')}</p>${body}</section>`
}

/** Ropero del teléfono: cada botón muestra tu fantasma con esa prenda puesta. */
function closet(player: PlayerView) {
  const hats = language() === 'es' ? HATS : ENGLISH_HATS
  const extras = language() === 'es' ? EXTRAS : ENGLISH_EXTRAS
  const item = (slot: 'hat' | 'extra', index: number, name: string) => {
    const look = { color: player.color, hat: slot === 'hat' ? index : player.hat, extra: slot === 'extra' ? index : player.extra }
    return `<button class="closet-item" data-action="look" data-id="${slot}:${index}" aria-pressed="${player[slot] === index}" aria-label="${name}" title="${name}">${ghostSvg(look)}</button>`
  }
  return `<section class="closet" aria-labelledby="closet-heading">
    <div class="closet-heading"><h2 id="closet-heading">${t('Viste a tu fantasma', 'Dress your ghost')}</h2><button class="text-button" data-action="look" data-id="random">${icon('dice')} ${t('Al azar', 'Random')}</button></div>
    <p class="closet-label">${t('Gorro', 'Hat')} <strong>${hats[player.hat]}</strong></p>
    <div class="closet-grid" role="group" aria-label="${t('Gorro', 'Hat')}">${hats.map((name, index) => item('hat', index, name)).join('')}</div>
    <p class="closet-label">${t('Accesorio', 'Accessory')} <strong>${extras[player.extra]}</strong></p>
    <div class="closet-grid" role="group" aria-label="${t('Accesorio', 'Accessory')}">${extras.map((name, index) => item('extra', index, name)).join('')}</div>
  </section>`
}

export function roomView(state: Snapshot, invite: URL | null) {
  if (state.phase === 'finished') return finished(state)
  if (state.phase === 'lobby') {
    if (state.you.role === 'host') return lobbyHost(state, invite)
    const player = state.players.find(({ id }) => id === state.you.id)!
    const mode = state.you.canLead ? `<p>${t('Puedes elegir y empezar la partida desde aquí.', 'Choose and start the game from here.')}</p>` : `<p>${t('Se va a jugar', 'Up next:')} <strong>${playlistName(state)}</strong></p>`
    return `<section class="control-panel waiting-player"><div class="ghost-hero">${avatar(player, player.ready ? 'happy' : 'idle')}</div><h1>${t(`¡Dentro, ${escape(player.name)}!`, `You’re in, ${escape(player.name)}!`)}</h1>${mode}
      ${closet(player)}
      <button class="btn ${player.ready ? 'btn-outline' : 'btn-primary'} ready-button" data-action="ready" aria-pressed="${player.ready}">${icon('check')} ${player.ready ? t('Listo · Cambiar estado', 'Ready · Change status') : t('Estoy listo', 'I’m ready')}</button>
      <ul class="mini-roster" aria-label="${t('Jugadores en la sala', 'Players in the room')}">${state.players.map((entry) => `<li>${avatar(entry)}<span>${escape(entry.name)}</span><small class="${entry.online && entry.ready ? 'is-ready' : ''}">${playerStatus(entry)}</small>${state.you.canLead && !entry.online ? `<button class="icon-button" data-action="remove" data-id="${entry.id}" aria-label="${t('Quitar a', 'Remove')} ${escape(entry.name)}">${icon('close')}</button>` : ''}</li>`).join('')}</ul>
      ${state.you.canLead ? matchSetup(state) : leaderName(state)}</section>`
  }
  return state.you.role === 'host' ? hostRound(state) : playerRound(state)
}
