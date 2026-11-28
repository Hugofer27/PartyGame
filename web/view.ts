import { EXTRAS, GAMES, GAME_KEYS, HATS, INK, MAX_PLAYERS, PARTY_ROUNDS, minimumPlayers, type PlayerView, type Playlist, type Snapshot } from '../shared/protocol.ts'
import control from './assets/control.webp'
import { hideTimer, hostStep, playerStep } from './games.ts'
import { ghostSvg } from './ghost.ts'
import { avatar, escape, icon } from './ui.ts'

const COLOR_NAMES = ['lila', 'lima', 'rosa', 'azul', 'durazno', 'turquesa', 'malva', 'dorado']
/** Cómo reconocer tu fantasma en la tele. */
export const ghostName = (player: PlayerView) => player.hat ? `el fantasma ${COLOR_NAMES[player.color]} con ${HATS[player.hat].toLowerCase()}` : `el fantasma ${COLOR_NAMES[player.color]}`

export { escape, icon }

const roundText = (state: Snapshot) => `Ronda ${state.round!.number} de ${state.round!.total}`
const timer = (state: Snapshot) => state.round?.endsAt && !hideTimer(state) && state.phase !== 'live' ? '<span class="timer" data-clock aria-label="Tiempo restante">–</span>' : ''
const action = (type: string, label: string, after = '', disabled = false) => `<button class="btn btn-primary" data-action="${type}" ${disabled ? 'disabled' : ''}>${label}${after}</button>`
const secondary = (type: string, label: string) => `<button class="btn btn-outline" data-action="${type}">${label}</button>`
const playlistName = (playlist: Playlist) => playlist === 'party' ? 'Party rápido' : GAMES[playlist].name

function roundRule(state: Snapshot) {
  const game = state.round!.game
  if (game === 'draw' && state.players.length === 2) return 'Dibuja la consigna del teléfono y envíala. La tele revela los dos dibujos. Cada dibujo enviado suma 100 puntos.'
  return GAMES[game].rule
}

export function topbar(state: Snapshot | null, home: boolean) {
  return `<a class="brand" href="#inicio" aria-label="JuegoParty, inicio"><span class="brand-mark">${icon('spark')}</span>Juego<span>Party</span></a>
    ${home ? '<button class="text-button help-link" data-ui="help">Ver minijuegos</button>' : ''}
    ${state?.you.role === 'host' ? `<span class="top-actions"><button class="text-button sound-toggle" data-ui="sound"></button><button class="text-button fullscreen" data-ui="fullscreen" aria-label="Alternar pantalla completa">${icon('full')} <span>Pantalla completa</span></button></span>` : ''}
    ${state?.you.role === 'player' ? `<span class="room-chip">Sala <strong>${state.code}</strong></span>` : ''}`
}

export function home() {
  return `<section class="hero" aria-labelledby="welcome">
    <div class="hero-body">
      <h1 id="welcome">La fiesta<br />empieza <em>aquí.</em></h1>
      <p>Enciende la tele. Junta a tus amigos. Sus teléfonos son los controles.</p>
      <div class="hero-actions">
        <button class="btn btn-primary" data-ui="create">${icon('tv')} Crear una sala ${icon('arrow')}</button>
        <a class="btn btn-outline" href="#entrar">${icon('phone')} Unirme con código</a>
      </div>
      <span class="hero-meta">${icon('people')} 2–8 jugadores <span aria-hidden="true">·</span> Desde el navegador</span>
    </div>
    <div class="hero-art"><img src="${control}" alt="" width="1448" height="1086" fetchpriority="high" /></div>
  </section>
  <section id="como" class="lineup" aria-labelledby="lineup-heading" tabindex="-1">
    <div class="lineup-heading"><h2 id="lineup-heading">${GAME_KEYS.length} minijuegos</h2><p>Elige uno o arma un Party rápido de ${PARTY_ROUNDS} rondas.</p></div>
    <ul>${GAME_KEYS.map((key) => `<li><span class="game-icon ${key}">${icon(key)}</span><span><strong>${GAMES[key].name}</strong><small>${GAMES[key].label} · desde ${GAMES[key].minPlayers}</small></span></li>`).join('')}</ul>
  </section>`
}

export function joinForm(code: string) {
  return `<section class="join-panel">
    <a class="back-link" href="#inicio">${icon('back')} Volver al inicio</a>
    <span class="game-icon spy feature-icon" aria-hidden="true">${icon('phone')}</span>
    <h1>Entra a la sala</h1>
    <p>Usa el código de la tele y escoge un apodo.</p>
    <form id="join-form">
      <label for="room-code">Código de sala</label>
      <input id="room-code" name="code" placeholder="ABCDE" maxlength="5" required autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escape(code)}" />
      <label for="nickname">Tu apodo</label>
      <input id="nickname" name="name" placeholder="Escribe tu apodo" maxlength="36" required autocomplete="nickname" />
      <button class="btn btn-primary" type="submit">Entrar ${icon('arrow')}</button>
    </form>
  </section>`
}

export function waiting() {
  return '<section class="join-panel" aria-busy="true"><h1>Abriendo la sala…</h1><p>Conectando con la partida.</p><a class="back-link" href="#inicio">Volver al inicio</a></section>'
}

function matchSetup(state: Snapshot) {
  const connected = state.players.filter((player) => player.online)
  const ready = connected.filter((player) => player.ready).length
  const needed = Math.max(0, minimumPlayers(state.playlist) - connected.length)
  const offline = connected.length < state.players.length
  const status = needed ? (needed === 1 ? 'Falta una persona conectada.' : `Faltan ${needed} personas conectadas.`)
    : offline ? 'Hay jugadores desconectados. Espera o quítalos de la sala.' : ''
  const choices: Playlist[] = ['party', ...GAME_KEYS]
  return `<div class="match-setup">
    <div class="match-heading"><h3>Elige qué jugar</h3><span class="ready-count">${ready} de ${connected.length} listos</span></div>
    <div class="game-options" role="group" aria-label="Tipo de partida">
      ${choices.map((choice) => `<button class="game-choice" data-action="playlist" data-id="${choice}" aria-pressed="${state.playlist === choice}">${icon(choice === 'party' ? 'spark' : choice)}<span>${playlistName(choice)}<small>${choice === 'party' ? `${PARTY_ROUNDS} rondas al azar` : `${GAMES[choice].label} · desde ${GAMES[choice].minPlayers}`}</small></span></button>`).join('')}
    </div>
    ${action('start', 'Empezar partida', icon('arrow'), Boolean(needed || offline))}${status ? `<p class="start-status">${status}</p>` : ''}
  </div>`
}

function lobbyHost(state: Snapshot, invite: URL | null) {
  const count = state.players.filter((player) => player.online).length
  return `<section class="lobby-grid">
    <div class="invite">
      <h1>${invite ? 'Escanea para jugar' : 'Código de la sala'}</h1>
      ${invite ? '<p>Abre la cámara de tu teléfono.</p><div class="qr-wrap" id="room-qr" aria-label="Código QR para entrar"></div><p>O entra con el código</p>' : ''}
      <strong class="invite-code">${state.code}</strong>
      <div class="invite-actions">${invite ? `<button class="btn btn-on-purple" data-ui="copy">${icon('copy')} Copiar enlace</button>` : ''}<a class="btn btn-on-purple" href="#entrar/${state.code}" target="_blank" rel="noopener">${icon('phone')} Abrir control</a></div>
      ${invite && invite.origin !== location.origin ? `<small class="lan-help">También puedes abrir <a href="${escape(invite.href)}" target="_blank" rel="noopener">${escape(invite.host)}</a> desde la misma Wi‑Fi.</small>` : ''}
      ${!invite ? '<small class="lan-help">Para mostrar un QR que funcione en otros dispositivos, abre el juego con la dirección de red que aparece en la terminal.</small>' : ''}
    </div>
    <div class="lobby-roster">
      <div class="lobby-heading"><div><h2>La sala</h2>${leaderName(state)}</div><span class="count">${count}<small> / ${MAX_PLAYERS}</small></span></div>
      <ul class="roster">${state.players.map((player) => `<li>${avatar(player)}<span class="player-name">${escape(player.name)}</span><span class="player-status ${player.online && player.ready ? 'is-ready' : ''}">${player.online ? (player.ready ? 'Listo' : 'En línea') : 'Sin conexión'}</span><button class="icon-button" data-action="remove" data-id="${player.id}" aria-label="Quitar a ${escape(player.name)}" title="Quitar jugador">${icon('close')}</button></li>`).join('')}
      ${state.players.length === 0 ? '<li class="empty-roster">Los jugadores aparecen aquí al entrar.</li>' : ''}</ul>
      ${matchSetup(state)}
    </div>
  </section>`
}

function leaderName(state: Snapshot) {
  const player = state.players.find(({ id }) => id === state.captainId)
  return player ? `<p><strong>${escape(player.name)}</strong> dirige desde su celular.</p>` : ''
}

function scoreboard(state: Snapshot) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  const best = ranked[0]?.score ?? 0
  const mood = (player: PlayerView) => best > 0 && player.score === best ? 'happy' : 'idle'
  return `<ol class="scoreboard">${ranked.map((player) => `<li>${avatar(player, mood(player))}<span class="player-name">${escape(player.name)}</span>${state.round?.result ? `<span class="score-delta">+${state.round.result.points[player.id] ?? 0}</span>` : ''}<strong>${player.score}<small> pts</small></strong></li>`).join('')}</ol>`
}

function drawings(state: Snapshot, controls: boolean) {
  return `<div class="drawings">${(state.round!.drawings ?? []).map(({ playerId }, index) => {
    const player = state.players.find(({ id }) => id === playerId)!
    const voted = state.you.voted === playerId
    const own = state.you.id === playerId
    const voteCount = state.round?.result?.votes?.[playerId] ?? 0
    const canvas = `<canvas width="360" height="225" data-drawing="${playerId}" role="img" aria-label="Dibujo ${index + 1}"></canvas>`
    if (controls) return `<button class="drawing-option" data-action="vote" data-id="${playerId}" ${own || state.you.voted ? 'disabled' : ''}>${canvas}<span>${own ? 'Tu dibujo' : voted ? `Votaste por el dibujo ${index + 1}` : `Votar por el dibujo ${index + 1}`}</span></button>`
    return `<figure class="drawing-option">${canvas}<figcaption>${state.phase === 'result' ? `${escape(player.name)} · ${voteCount} ${voteCount === 1 ? 'voto' : 'votos'}` : `Dibujo ${index + 1}`}</figcaption></figure>`
  }).join('')}</div>`
}

function roundSummary(state: Snapshot) {
  const round = state.round!
  if (round.game === 'spy' && round.result?.spyId) {
    const spy = state.players.find(({ id }) => id === round.result!.spyId)!
    const [usual, secret] = round.result.words!
    return `<p><strong>${escape(spy.name)}</strong> era el infiltrado. Las palabras eran <strong>${escape(usual)}</strong> y <strong>${escape(secret)}</strong>.</p>`
  }
  if (round.game === 'draw' && state.players.length === 2) return '<p>Cada dibujo enviado suma 100 puntos.</p>'
  if (round.game === 'draw' && (round.drawings?.length ?? 0) < 2) return '<p>Hacían falta dos dibujos para votar.</p>'
  return ''
}

function finished(state: Snapshot) {
  const max = Math.max(...state.players.map(({ score }) => score))
  const leaders = state.players.filter(({ score }) => score === max)
  const names = new Intl.ListFormat('es').format(leaders.map(({ name }) => name))
  const headline = leaders.length === 1 ? `¡Ganó ${escape(names)}!` : leaders.length === state.players.length ? '¡Empate general!' : '¡Tenemos un empate!'
  return `<section class="stage finish"><div class="stage-center"><span class="game-icon draw feature-icon">${icon('trophy')}</span><h1>${headline}</h1>${leaders.length > 1 && leaders.length < state.players.length ? `<p>${escape(names)} comparten el primer lugar.</p>` : ''}
    ${state.you.canLead ? `<div class="stage-actions">${action('again', 'Jugar la revancha', icon('arrow'), state.players.some((player) => !player.online))}${secondary('lobby', 'Volver a la sala')}</div>` : '<p>Quien dirige puede arrancar la revancha desde su celular.</p>'}</div>${scoreboard(state)}</section>`
}

function hostRound(state: Snapshot) {
  const round = state.round!
  const game = GAMES[round.game]
  let body = ''
  if (state.phase === 'intro') body = `<div class="stage-center"><span class="game-icon ${round.game} feature-icon">${icon(round.game)}</span><h1>${game.name}</h1><p>${roundRule(state)}</p><div class="countdown">Empieza en ${timer(state)}</div></div>`
  if (state.phase === 'draw') body = `<div class="stage-center"><span class="game-icon draw feature-icon">${icon('draw')}</span><h1>¡A dibujar!</h1><p>${escape(round.prompt!)}</p><span class="big-count">${round.drawingCount} de ${state.players.length} dibujos enviados</span></div>`
  if (state.phase === 'clues') body = `<div class="stage-center"><h1>Den sus pistas</h1><p>Una pista por persona, en este orden.</p><ol class="clue-order">${round.clueOrder!.map((id) => {
    const player = state.players.find((entry) => entry.id === id)!
    return `<li>${avatar(player)} ${escape(player.name)}</li>`
  }).join('')}</ol>${action('skip', 'Abrir votación', icon('arrow'))}</div>`
  if (state.phase === 'trap') body = `<div class="stage-center trap-stage"><strong class="big-count">Animal ${round.cue!.id + 1} de ${round.cue!.total}</strong><h1>${escape(round.cue!.label)}</h1><p>Toca en tu teléfono si tiene alas.</p></div>`
  if (state.phase === 'vote') body = `<div class="stage-center"><h1>${round.game === 'draw' ? 'Elijan su favorito' : '¿Quién se infiltró?'}</h1><p>Voten desde el teléfono. <strong>${round.voteCount} de ${round.eligible} votos.</strong></p></div>${round.game === 'draw' ? drawings(state, false) : ''}`
  if (state.phase === 'show' || state.phase === 'play' || state.phase === 'reveal') body = hostStep(state)
  if (state.phase === 'live') body = `<div class="live-wrap"><canvas id="live-canvas" width="1600" height="900" role="img" aria-label="Pista de ${game.name}"></canvas><ol class="live-legend" id="live-legend" aria-label="Marcador en vivo"></ol></div>`
  if (state.phase === 'result') body = `<div class="result-grid"><div><h1>Resultado de la ronda</h1>${roundSummary(state)}<p>${round.number === round.total ? 'Se viene el marcador final.' : 'La siguiente ronda empieza en breve.'}</p></div>${scoreboard(state)}</div>${round.game === 'draw' && round.drawings!.length ? drawings(state, false) : ''}`
  return `<section class="stage stage-${state.phase} game-${round.game}"><header class="stage-header"><span>${roundText(state)} <span aria-hidden="true">·</span> ${game.name}</span>${state.phase === 'intro' ? '' : timer(state)}</header>${body}</section>`
}

function drawPad() {
  const names = ['Tinta', 'Violeta', 'Rosa', 'Verde', 'Naranja', 'Azul']
  return `<div class="pad"><canvas id="pad" width="720" height="450" aria-label="Lienzo para dibujar"></canvas>
    <div class="pad-controls"><div class="inks" aria-label="Colores">${INK.map((color, index) => `<button class="ink" data-ui="ink" data-id="${index}" style="--ink:${color}" aria-label="${names[index]}" aria-pressed="false"></button>`).join('')}</div>
    <button class="icon-button" data-ui="undo" aria-label="Deshacer trazo" title="Deshacer trazo">${icon('undo')}</button><button class="text-button" data-ui="clear">Borrar</button></div>
    <p id="pad-limit" hidden>Llegaste al límite del lienzo. Deshaz un trazo si necesitas espacio.</p>
    ${action('draw', 'Enviar dibujo', icon('arrow'), true)}</div>`
}

function playerRound(state: Snapshot) {
  const round = state.round!
  const game = GAMES[round.game]
  let body = ''
  switch (state.phase) {
    case 'intro': body = `<span class="game-icon ${round.game} feature-icon">${icon(round.game)}</span><h1>${game.name}</h1><p>${roundRule(state)}</p><p class="subtle">La ronda empieza al terminar la cuenta.</p>`; break
    case 'draw': body = state.you.submitted
      ? `<span class="game-icon draw feature-icon">${icon('check')}</span><h1>Dibujo enviado</h1><p>Mira la tele para la revelación.</p>`
      : `<h1>${escape(round.prompt!)}</h1><p>Dibuja la consigna y envíala antes de que se acabe el tiempo.</p>${drawPad()}`; break
    case 'clues': body = `<p class="secret-label">Tu palabra secreta</p><h1 class="secret-word">${escape(state.you.word!)}</h1><p>Cuando te toque, da una pista en voz alta sin decir la palabra.</p>${state.you.canLead ? secondary('skip', 'Ya dieron sus pistas · Abrir votación') : ''}`; break
    case 'trap': body = `<p>Animal ${round.cue!.id + 1} de ${round.cue!.total}</p><h1 class="cue-label">${escape(round.cue!.label)}</h1><p>Toca solo si tiene alas.</p><button class="tap-button" data-action="tap" ${state.you.tapped ? 'disabled' : ''}>${state.you.tapped ? icon('check') + ' Registrado' : icon('trap') + ' ¡Tocar!'}</button>`; break
    case 'vote': body = round.game === 'draw'
      ? `<h1>Vota por tu favorito</h1>${state.you.voted ? '<p>Voto registrado. Mira la tele para el resultado.</p>' : '<p>Elige un dibujo de otra persona.</p>'}${drawings(state, true)}`
      : `<h1>¿Quién se infiltró?</h1>${state.you.voted ? '<p>Voto registrado. Mira la tele para el resultado.</p>' : '<p>Elige a la persona que tenía una palabra distinta.</p>'}
        <div class="vote-list">${state.players.filter(({ id }) => id !== state.you.id).map((player) => `<button data-action="vote" data-id="${player.id}" ${state.you.voted ? 'disabled' : ''}>${avatar(player)} <span>${escape(player.name)}</span>${state.you.voted === player.id ? icon('check') : ''}</button>`).join('')}</div>`; break
    case 'show': case 'play': case 'reveal': body = playerStep(state); break
    case 'live': {
      const me = state.players.find(({ id }) => id === state.you.id)!
      body = `<p class="live-hint">${avatar(me)} <span>Mira la tele: eres ${escape(ghostName(me))}.</span></p>
        <div id="live-pad" class="live-pad"><div class="stick" aria-label="Joystick. También puedes usar las flechas."><div class="knob"></div></div>
        <button class="live-button" aria-label="${round.game === 'sumo' ? 'Empujón' : 'Acelerón'}. También con la barra espaciadora.">${icon(round.game === 'sumo' ? 'sumo' : 'turbo')}<span>${round.game === 'sumo' ? 'Empujón' : 'Acelerón'}</span></button></div>`
      break
    }
    case 'result': body = `<h1>Resultado de la ronda</h1>${roundSummary(state)}${scoreboard(state)}<p class="subtle">${round.number === round.total ? 'Se viene el marcador final.' : 'La siguiente ronda empieza en breve.'}</p>`; break
  }
  return `<section class="control-panel panel-${state.phase} game-${round.game}"><header class="stage-header"><span>${roundText(state)} <span aria-hidden="true">·</span> ${game.label}</span>${timer(state)}</header>${body}</section>`
}

/** Ropero del teléfono: cada botón muestra tu fantasma con esa prenda puesta. */
function closet(player: PlayerView) {
  const item = (slot: 'hat' | 'extra', index: number, name: string) => {
    const look = { color: player.color, hat: slot === 'hat' ? index : player.hat, extra: slot === 'extra' ? index : player.extra }
    return `<button class="closet-item" data-action="look" data-id="${slot}:${index}" aria-pressed="${player[slot] === index}" aria-label="${name}" title="${name}">${ghostSvg(look)}</button>`
  }
  return `<section class="closet" aria-labelledby="closet-heading">
    <div class="closet-heading"><h2 id="closet-heading">Viste a tu fantasma</h2><button class="text-button" data-action="look" data-id="random">${icon('dice')} Al azar</button></div>
    <p class="closet-label">Gorro <strong>${HATS[player.hat]}</strong></p>
    <div class="closet-grid" role="group" aria-label="Gorro">${HATS.map((name, index) => item('hat', index, name)).join('')}</div>
    <p class="closet-label">Accesorio <strong>${EXTRAS[player.extra]}</strong></p>
    <div class="closet-grid" role="group" aria-label="Accesorio">${EXTRAS.map((name, index) => item('extra', index, name)).join('')}</div>
  </section>`
}

export function roomView(state: Snapshot, invite: URL | null) {
  if (state.phase === 'finished') return finished(state)
  if (state.phase === 'lobby') {
    if (state.you.role === 'host') return lobbyHost(state, invite)
    const player = state.players.find(({ id }) => id === state.you.id)!
    const mode = state.you.canLead ? '<p>Puedes elegir y empezar la partida desde aquí.</p>' : `<p>Se va a jugar <strong>${playlistName(state.playlist)}</strong>.</p>`
    return `<section class="control-panel waiting-player"><div class="ghost-hero">${avatar(player, player.ready ? 'happy' : 'idle')}</div><h1>¡Dentro, ${escape(player.name)}!</h1>${mode}
      ${closet(player)}
      <button class="btn ${player.ready ? 'btn-outline' : 'btn-primary'} ready-button" data-action="ready" aria-pressed="${player.ready}">${icon('check')} ${player.ready ? 'Listo · Cambiar estado' : 'Estoy listo'}</button>
      <ul class="mini-roster" aria-label="Jugadores en la sala">${state.players.map((entry) => `<li>${avatar(entry)}<span>${escape(entry.name)}</span><small class="${entry.online && entry.ready ? 'is-ready' : ''}">${entry.online ? (entry.ready ? 'Listo' : 'En línea') : 'Sin conexión'}</small>${state.you.canLead && !entry.online ? `<button class="icon-button" data-action="remove" data-id="${entry.id}" aria-label="Quitar a ${escape(entry.name)}">${icon('close')}</button>` : ''}</li>`).join('')}</ul>
      ${state.you.canLead ? matchSetup(state) : leaderName(state)}</section>`
  }
  return state.you.role === 'host' ? hostRound(state) : playerRound(state)
}
