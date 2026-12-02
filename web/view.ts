import { BOT_LEVELS, BRINDIS_EXCLUSIVES, EXTRAS, GAMES, GAME_KEYS, HATS, INK, MAX_PLAYERS, PARTY_ROUNDS, minimumPlayers, modeGames, type BotLevel, type Game, type PlayerView, type Snapshot } from '../shared/protocol.ts'
import landingGameplay from './assets/landing-gameplay.webm?no-inline'
import landingGameplayEnglish from './assets/landing-gameplay-en.webm?no-inline'
import landingPoster from './assets/landing-gameplay.webp?no-inline'
import { hideTimer, hostStep, playerStep } from './games.ts'
import { showColors } from '../tailwind.config.ts'
import { avatar, escape, icon, showIcon } from './ui.ts'
import { fraction, language, t } from './i18n.ts'
import { gameCopy } from './english.ts'
import { roomCopy } from './english-content.ts'
import { BrutalButton } from './components/ui/BrutalButton.ts'
import { BrutalCard } from './components/ui/BrutalCard.ts'
import { GhostAvatarSVG, ghostColors } from './components/ui/GhostAvatarSVG.ts'
import { JuanChannelSVG } from './components/ui/JuanChannelSVG.ts'
import { ReactionBar } from './components/ui/ReactionBar.ts'
import { TimerPill } from './components/ui/TimerPill.ts'
import { moveIcon, shoveIcon, sumoAvatar } from './live-sumo-scene.ts'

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
const timer = (state: Snapshot, shell = false) => {
  if (!state.round?.endsAt || hideTimer(state) || state.phase === 'live') return ''
  const label = t('Tiempo restante', 'Time remaining')
  return shell ? TimerPill(label) : `<span class="timer" data-clock aria-label="${label}">–</span>`
}
const voteCountCopy = (count: number) => t(`${count} ${count === 1 ? 'voto' : 'votos'}`, `${count} ${count === 1 ? 'vote' : 'votes'}`)
const playerStatus = (player: PlayerView) => player.bot ? botLabel(player.bot) : !player.online ? t('Sin conexión', 'Offline') : player.ready ? t('Listo', 'Ready') : t('En línea', 'Online')
const nextRoundCopy = (round: NonNullable<Snapshot['round']>) => round.number === round.total ? t('Se viene el marcador final.', 'The final scoreboard is next.') : t('La siguiente ronda empieza en breve.', 'The next round starts shortly.')
const animalProgress = (id: number, total: number) => t(`Animal ${id + 1} de ${total}`, `Animal ${id + 1} of ${total}`)
const action = (type: string, label: string, after = '', disabled = false) => `<button class="btn btn-primary" data-action="${type}" ${disabled ? 'disabled' : ''}>${label}${after}</button>`
const secondary = (type: string, label: string) => `<button class="btn btn-outline" data-action="${type}">${label}</button>`
const showAction = (type: string, content: string, disabled = false) => BrutalButton(content, { attributes: `data-action="${type}" ${disabled ? 'disabled' : ''}` })
const showSecondary = (type: string, content: string) => BrutalButton(content, { tone: 'light', attributes: `data-action="${type}"` })
const showAvatar = (player: PlayerView, expression: 'idle' | 'happy' = 'idle') => GhostAvatarSVG({
  color: ghostColors[player.color] ?? ghostColors[0], expression, wardrobe: player,
})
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
  return `<a class="brand" href="#inicio" aria-label="${t('The Ghosthouse Show, inicio', 'The Ghosthouse Show, home')}"><span class="brand-mark">${showIcon('tv')}</span><span class="gh-brand-name">The Ghosthouse <b>Show</b></span></a>
    <div class="top-actions${state?.you.role === 'player' ? ' player-tools' : ''}">
    ${home ? `<nav class="home-nav" aria-label="${t('Portada', 'Home')}"><button class="text-button help-link" data-ui="help" data-id="como">${t('Minijuegos', 'Games')}</button><button class="text-button help-link home-how-link" data-ui="help" data-id="como-jugar">${t('Cómo jugar', 'How to play')}</button></nav>` : ''}
    ${state?.you.role === 'host' ? `<button class="text-button pause-toggle" data-action="pause" hidden></button><button class="text-button sound-toggle" data-ui="sound"></button>` : ''}
    ${state?.you.role === 'player' ? `<span class="room-chip">${t('Sala', 'Room')} <strong>${state.code}</strong></span>` : ''}
    ${state ? `<button class="text-button fullscreen${state.you.role === 'player' ? ' player-fullscreen' : ''}" data-ui="fullscreen">${icon('full')} <span>${t('Pantalla completa', 'Fullscreen')}</span></button>` : ''}
    <button class="text-button language-toggle" data-ui="language" aria-label="${t('Cambiar a inglés', 'Switch to Spanish')}"><span aria-hidden="true">${language() === 'en' ? 'ES' : 'EN'}</span></button>
    </div>`
}

const previews = import.meta.glob<string>('./assets/previews/*.gif', { query: '?url', import: 'default', eager: true })
const posters = import.meta.glob<string>('./assets/previews/*.webp', { query: '?url&no-inline', import: 'default', eager: true })
const catalogPosters = import.meta.glob<string>('./assets/catalog/*.webp', { query: '?url&no-inline', import: 'default', eager: true })

function gameTile(game: Game, position?: number) {
  const copy = gameCopy(game)
  const file = `${language() === 'en' ? 'en-' : ''}${game}`
  const poster = posters[`./assets/previews/${file}.webp`]
    ?? catalogPosters[`./assets/catalog/${file}.webp`]
    ?? catalogPosters[`./assets/catalog/${game}.webp`]
  return `<span class="tile-media ${game}">${poster ? `<img class="tile-poster" src="${poster}" alt="" loading="lazy" width="352" height="198" draggable="false">` : `<span class="game-icon ${game}">${position === undefined ? icon(game) : showIcon(game)}</span>`}<span class="preview-layer" data-preview="${previews[`./assets/previews/${file}.gif`] ?? ''}" aria-hidden="true"></span>
    ${position === undefined ? '' : `<span class="tile-check">${position ? `${showIcon('check')} ${position}` : showIcon('plus')}</span>`}</span>
    <span class="tile-copy"><strong>${copy.name}</strong><small>${BRINDIS_EXCLUSIVES.includes(game) ? t('Exclusivo', 'Exclusive') : copy.label} · ${t('desde', 'from')} ${GAMES[game].minPlayers}</small></span>`
}

const landingFilters = ['all', 'action', 'think', 'social'] as const
type LandingFilter = typeof landingFilters[number]
const socialGames: Game[] = ['draw', 'spy', 'majority', 'bluff']
const featuredGames: Game[] = ['tiles', 'draw', 'goal', 'higher', 'spy', 'fishing']
const landingOrder = [...featuredGames, ...GAME_KEYS.filter((game) => !featuredGames.includes(game))]

function landingCategory(game: Game): Exclude<LandingFilter, 'all'> {
  if (socialGames.includes(game)) return 'social'
  return GAMES[game].mode === 'live' || game === 'trap' || game === 'turbo' ? 'action' : 'think'
}

export function filterLandingGames(container: HTMLElement, filter: string) {
  for (const button of container.querySelectorAll<HTMLButtonElement>('[data-ui="game-filter"]')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === filter))
  }
  let visible = 0
  for (const tile of container.querySelectorAll<HTMLElement>('[data-game-category]')) {
    tile.hidden = filter !== 'all' && tile.dataset.gameCategory !== filter
    if (!tile.hidden) visible++
  }
  const status = container.querySelector('[data-game-filter-status]')
  if (status) status.textContent = t(`${visible} minijuegos disponibles`, `${visible} minigames shown`)
}

const roomButton = () => BrutalButton(`${t('Crear una sala', 'Create a room')} ${showIcon('arrow')}`, { attributes: 'data-ui="create"' })

function landingDemo() {
  return `<figure class="landing-demo">
    <figcaption><span>${showIcon('tv')} ${t('Minijuegos en acción', 'Minigames in action')}</span>
      ${BrutalButton(icon('play'), {
        tone: 'light', className: 'gh-icon-button',
        attributes: `data-landing-video-toggle aria-label="${t('Reproducir video', 'Play video')}" hidden`,
      })}</figcaption>
    <video data-landing-video="${t(landingGameplay, landingGameplayEnglish)}" poster="${landingPoster}" width="640" height="360" muted loop playsinline preload="none" aria-hidden="true"></video>
  </figure>`
}

function landingStage() {
  const { midnight, mansion, ink, crt, volt, magenta } = showColors
  return `<figure class="landing-stage">
    <svg class="landing-mansion" viewBox="0 0 540 370" aria-hidden="true">
      <g stroke="${ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="375" cy="113" r="76" fill="${crt}"/>
        <path d="M160 274V154l55-37 42 32v-23L312 51l56 75v23l42-32 55 37v120Z" fill="${midnight}"/>
        <path d="M148 158l67-49 42 30m-9-10 64-86 65 86m-10 10 43-30 67 49M312 43V23l29 9-29 8" fill="none"/>
        <path d="M192 193v-13a11 11 0 0 1 22 0v13Zm220 0v-13a11 11 0 0 1 22 0v13ZM301 119v-10a11 11 0 0 1 22 0v10Z" fill="${volt}"/>
        <path d="M229 226v-13a9 9 0 0 1 18 0v13Zm149 0v-13a9 9 0 0 1 18 0v13Z" fill="${magenta}"/>
        <path d="M81 274h399l32 27H43Z" fill="${mansion}"/>
        <path d="M43 301h469v16H43Z" fill="${midnight}"/>
        <path d="M119 287h303" stroke="${crt}"/>
        <path d="M132 82v20m-10-10h20m304-32v20m-10-10h20" stroke="${crt}"/>
      </g>
    </svg>
    <div class="landing-host">${JuanChannelSVG({ expression: 'burlon' })}</div>
    <div class="landing-spirit landing-spirit--pink">${GhostAvatarSVG({ color: ghostColors[1], expression: 'happy' })}</div>
    <div class="landing-spirit landing-spirit--yellow">${GhostAvatarSVG({ color: ghostColors[2], expression: 'idle' })}</div>
    <figcaption>Juan Channel</figcaption>
  </figure>`
}

export function home(filter: string = 'all') {
  const labels = [t('Todos', 'All games'), t('Acción', 'Action'), t('Ingenio', 'Brain games'), t('Sociales', 'Social')]
  return `<section class="landing-hero" aria-labelledby="welcome">
    <div class="landing-intro">
      <h1 id="welcome"><span class="landing-title-prefix">The</span> <span class="landing-title-name">Ghosthouse</span> <span class="landing-title-accent">Show</span></h1>
      <p>${t('Dibuja, adivina y compite con tus amigos en el show de Juan Channel. Tu tele es el escenario y tu celular es el mando.', 'Draw, guess and compete with friends on Juan Channel’s show. Your TV is the stage and your phone is the controller.')}</p>
      <div class="landing-actions">${roomButton()}<a class="gh-button gh-button--light" href="#entrar">${showIcon('phone')} ${t('Unirme con código', 'Join with a code')}</a></div>
      <ul class="landing-facts" aria-label="${t('Requisitos', 'What you need')}"><li><span>${showIcon('people')}</span> ${t('2–8 jugadores', '2–8 players')}</li><li><span>${showIcon('check')}</span> ${t('Sin instalar nada', 'Nothing to install')}</li></ul>
    </div>
    ${landingStage()}
  </section>
  <section id="como" class="lineup" aria-labelledby="lineup-heading" tabindex="-1">
    <div class="lineup-heading"><div><h2 id="lineup-heading">${GAME_KEYS.length} ${t('minijuegos', 'minigames')}</h2><p>${t('Dibujo, dedos rápidos y una que otra traición.', 'Draw, think fast and betray a friend or two.')}</p></div>
      <div class="landing-filters" role="group" aria-label="${t('Filtrar minijuegos', 'Filter minigames')}">${landingFilters.map((item, index) => BrutalButton(labels[index], { tone: 'dark', attributes: `data-ui="game-filter" data-id="${item}" aria-pressed="${item === filter}" aria-controls="landing-games"` })).join('')}</div>
    </div>
    <span class="sr-only" role="status" data-game-filter-status></span>
    <ul class="gallery" id="landing-games">${landingOrder.map((game) => {
      const category = landingCategory(game)
      const file = `${language() === 'en' ? 'en-' : ''}${game}`
      return `<li class="game-tile" data-game-category="${category}"${previews[`./assets/previews/${file}.gif`] ? ' tabindex="0"' : ''}${filter !== 'all' && category !== filter ? ' hidden' : ''}>${gameTile(game)}</li>`
    }).join('')}</ul>
  </section>
  <section id="como-jugar" class="landing-guide" aria-labelledby="guide-heading" tabindex="-1">
    <div>
      <h2 id="guide-heading">${t('De la tele al juego', 'From the TV to the game')}</h2>
      <ol class="landing-steps">
        <li><span aria-hidden="true">1</span><div><strong>${t('Abre una sala', 'Create a room')}</strong><p>${t('Pon JuegoParty en la tele o en una compu que todos puedan ver.', 'Put JuegoParty on the TV or a computer everyone can see.')}</p></div></li>
        <li><span aria-hidden="true">2</span><div><strong>${t('Escanea el QR', 'Scan the QR code')}</strong><p>${t('Cada jugador se une con su teléfono por QR o con el código en pantalla.', 'Each player joins on their phone using the QR code or the code on screen.')}</p></div></li>
        <li><span aria-hidden="true">3</span><div><strong>${t('Elige cómo jugar', 'Pick how to play')}</strong><p>${t('Juega un minijuego, arma tu lista o deja que Party rápido elija cinco al azar.', 'Choose one minigame, build your own list or let Quick Party pick five at random.')}</p></div></li>
      </ol>
    </div>
    <div class="landing-extras">
      <h2>${t('Haz la fiesta a tu modo', 'Make it your party')}</h2>
      <ul>
        <li><span class="landing-guide-icon">${showIcon('people')}</span><span><strong>${t('Agrega bots a la sala.', 'Add bots to your room.')}</strong> ${t('Elige cuántos y su dificultad.', 'Choose how many and set their difficulty.')}</span></li>
        <li><span class="landing-guide-icon">${showIcon('spark')}</span><span><strong>${t('Viste a tu fantasma.', 'Dress your ghost.')}</strong> ${t('Combina gorros y accesorios para reconocerlo en la tele.', 'Mix hats and accessories so you can spot it on the TV.')}</span></li>
        <li><span class="landing-guide-icon">${showIcon('quiz')}</span><span><strong>${t('¿Quién del grupo?', 'Who in the group?')}</strong> ${t('Vota desde el teléfono entre minijuegos.', 'Vote from your phone between minigames.')}</span></li>
      </ul>
      ${roomButton()}
    </div>
    ${landingDemo()}
  </section>`
}

export function joinForm(code: string) {
  return BrutalCard(`
    <a class="back-link" href="#inicio">${showIcon('back')} ${t('Volver al inicio', 'Back to home')}</a>
    <span class="gh-feature">${showIcon('phone')}</span>
    <h1>${t('Entra a la sala', 'Join the room')}</h1>
    <p>${t('Usa el código de la tele y escoge un apodo.', 'Enter the code from the TV and choose a nickname.')}</p>
    <form id="join-form">
      <label for="room-code">${t('Código de sala', 'Room code')}</label>
      <input id="room-code" name="code" placeholder="ABCDE" maxlength="5" required autocomplete="off" autocapitalize="characters" spellcheck="false" value="${escape(code)}" />
      <label for="nickname">${t('Tu apodo', 'Your nickname')}</label>
      <input id="nickname" name="name" placeholder="${t('Escribe tu apodo', 'Enter your nickname')}" maxlength="36" required autocomplete="nickname" />
      ${BrutalButton(`${t('Entrar', 'Join')} ${showIcon('arrow')}`, { type: 'submit' })}
    </form>
  `, { tone: 'light', className: 'join-panel gh-screen gh-join' })
}

export function waiting() {
  return BrutalCard(`${JuanChannelSVG({ expression: 'impaciente' })}<div><h1>${t('Abriendo la sala…', 'Opening the room…')}</h1>
    <p>${t('Conectando con la partida.', 'Connecting to the game.')}</p>
    <a class="back-link" href="#inicio">${showIcon('back')} ${t('Volver al inicio', 'Back to home')}</a></div>`, {
    className: 'gh-screen gh-await', attributes: 'aria-busy="true"',
  })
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
  const brindis = state.matchMode === 'brindis'
  return `<div class="match-setup">
    <div class="match-mode" role="group" aria-label="${t('Modo de partida', 'Party mode')}">
      ${BrutalButton(`${showIcon('spark')} ${t('Clásico', 'Classic')}`, { tone: 'light', attributes: `data-action="matchMode" data-id="classic" aria-pressed="${!brindis}"` })}
      ${BrutalButton(`${showIcon('brindis')} ${t('Brindis', 'Cheers')}`, { tone: 'light', attributes: `data-action="matchMode" data-id="brindis" aria-pressed="${brindis}"` })}
    </div>
    ${brindis ? `<p class="mode-description">${t('Minijuegos exclusivos y un sorbo opcional al quedar en último lugar. Cualquier bebida cuenta.', 'Exclusive games and an optional sip if you finish last. Any drink counts.')}</p>` : ''}
    <div class="match-heading"><h3>${t('Minijuegos', 'Minigames')}</h3><span class="ready-count">${t(`${ready} de ${connected.length} listos`, `${ready} of ${connected.length} ready`)}</span></div>
    <p class="gallery-help">${t('Marca tus juegos en el orden en que quieran jugarlos.', 'Pick games in the order you want to play them.')}</p>
    ${BrutalButton(`${showIcon(brindis ? 'brindis' : 'spark')}<span>${t('Party rápido', 'Quick Party')}<small>${brindis ? t(`${PARTY_ROUNDS} rondas con al menos un exclusivo`, `${PARTY_ROUNDS} rounds with at least one exclusive`) : t(`${PARTY_ROUNDS} rondas al azar`, `${PARTY_ROUNDS} random rounds`)}</small></span>`, { tone: 'light', className: 'gh-quick', attributes: `data-action="playlist" data-id="party" aria-pressed="${state.playlist === 'party'}"` })}
    <div class="gallery selectable-gallery" data-match-mode="${state.matchMode}" role="group" aria-label="${t('Seleccionar minijuegos', 'Select minigames')}">
      ${modeGames(state.matchMode).map((game) => {
        const position = selected.indexOf(game) + 1
        const disabled = brindis && !position && connected.length < GAMES[game].minPlayers
        return `<button class="game-tile" data-action="selection" data-id="${game}" aria-pressed="${position > 0}" ${disabled ? 'disabled' : ''}>${gameTile(game, position)}</button>`
      }).join('')}
    </div>
    <div class="match-start">${showAction('start', `${empty ? t('Elige un minijuego', 'Select a minigame') : start} ${showIcon('play')}`, Boolean(needed || offline || empty))}${status ? `<p class="start-status">${status}</p>` : ''}</div>
  </div>`
}

function botSettings(state: Snapshot) {
  const bots = state.players.filter(({ bot }) => bot)
  const available = MAX_PLAYERS - (state.players.length - bots.length)
  return `<fieldset class="bot-settings"><legend>${t('Bots', 'Bots')}</legend>
    <label>${t('Cantidad', 'Number')}<select data-bot-count>${Array.from({ length: available + 1 }, (_, count) => `<option value="${count}" ${count === bots.length ? 'selected' : ''}>${count}</option>`).join('')}</select></label>
    <label>${t('Dificultad', 'Difficulty')}<select data-bot-level>${BOT_LEVELS.map((level) => `<option value="${level}" ${level === (state.botDifficulty ?? bots[0]?.bot ?? 'normal') ? 'selected' : ''}>${botLabel(level)}</option>`).join('')}</select></label>
    ${showSecondary('bots', t('Aplicar', 'Apply'))}</fieldset>`
}

function lobbyHost(state: Snapshot, invite: URL | null) {
  const count = state.players.filter((player) => player.online).length
  return `<section class="gh-screen gh-lobby">
    ${BrutalCard(`
      <div class="gh-lobby-hero">
        <h1>The<br>Ghosthouse <span>Show</span></h1>
        <figure class="gh-host-art">${JuanChannelSVG({ expression: count > 1 ? 'burlon' : 'picaro' })}<figcaption>Juan Channel</figcaption></figure>
      </div>
      <div class="gh-tune-in">
        ${invite ? `<div class="qr-wrap" id="room-qr" aria-label="${t('Código QR para entrar', 'QR code to join')}"></div>` : ''}
        <div class="gh-join-meta">
          <h2>${invite ? t('Escanea para jugar', 'Scan to play') : t('Entra con el código', 'Join by code')}</h2>
          <span class="gh-code-label">${t('Código de sala', 'Room code')}</span>
          <strong class="gh-room-code">${state.code}</strong>
          <div class="invite-actions">${invite ? BrutalButton(`${showIcon('copy')} ${t('Copiar enlace', 'Copy link')}`, { tone: 'light', attributes: 'data-ui="copy"' }) : ''}<a class="gh-button gh-button--light" href="#entrar/${state.code}" target="_blank" rel="noopener">${showIcon('phone')} ${t('Abrir control', 'Open controller')}</a></div>
        </div>
      </div>
      ${invite && invite.origin !== location.origin ? `<small class="lan-help">${t('También puedes abrir', 'You can also open')} <a href="${escape(invite.href)}" target="_blank" rel="noopener">${escape(invite.host)}</a> ${t('desde la misma Wi‑Fi.', 'on the same Wi‑Fi network.')}</small>` : ''}
      ${!invite ? `<small class="lan-help">${t('Para mostrar un QR que funcione en otros dispositivos, abre el juego con la dirección de red que aparece en la terminal.', 'Open the network address shown in the terminal to display a QR code other devices can use.')}</small>` : ''}
    `, { tag: 'div', className: 'gh-invite' })}
    ${BrutalCard(`
      <div class="lobby-heading"><div><h2>${t('La sala', 'The room')}</h2>${leaderName(state)}</div><span class="lobby-count">${count}<small> / ${MAX_PLAYERS}</small></span></div>
      <ul class="roster">${state.players.map((player) => `<li id="roster-${player.id}">${showAvatar(player, player.ready ? 'happy' : 'idle')}<span class="player-name">${escape(player.name)}</span><span class="player-status ${player.online && player.ready ? 'is-ready' : ''}">${playerStatus(player)}</span>${BrutalButton(showIcon('close'), { tone: 'light', className: 'gh-icon-button', attributes: `data-action="remove" data-id="${player.id}" aria-label="${t('Quitar a', 'Remove')} ${escape(player.name)}"` })}</li>`).join('')}
      ${state.players.length === 0 ? `<li class="empty-roster">${t('Los jugadores aparecen aquí al entrar.', 'Players appear here when they join.')}</li>` : ''}</ul>
      ${matchSetup(state)}
      ${botSettings(state)}
    `, { tag: 'div', className: 'lobby-roster gh-lobby-roster' })}
  </section>`
}

function leaderName(state: Snapshot) {
  const player = state.players.find(({ id }) => id === state.captainId)
  return player ? `<p><strong>${escape(player.name)}</strong> ${t('dirige desde su celular.', 'is hosting from their phone.')}</p>` : ''
}

function brindisResult(state: Snapshot) {
  const result = state.round?.result?.brindis
  if (!result || result.kind === 'none') return ''
  const host = state.you.role === 'host'
  if (result.kind === 'tie') return host ? `<p class="brindis-result">${t('Empate en último lugar. Se salta el brindis.', 'A tie for last place. Skip this toast.')}</p>` : ''
  if (result.kind !== 'invite' && result.kind !== 'passed') return ''
  if (!host && result.playerId !== state.you.id) return ''
  const player = state.players.find(({ id }) => id === result.playerId)
  if (!player) return ''
  const name = escape(player.name)
  const title = result.kind === 'passed' ? host ? t(`${name} pasó el brindis`, `${name} skipped the toast`) : t('Pasaste el brindis', 'You skipped the toast')
    : host ? t(`Brindis para ${name}`, `A toast for ${name}`) : t('Te toca el brindis', 'It’s your toast')
  return `<div class="brindis-result"><span class="gh-feature">${showIcon('brindis')}</span><div><strong>${title}</strong>
    ${result.kind === 'invite' ? `<p>${host ? t('Un sorbo opcional.', 'An optional sip.') : t('Si quieres, da un sorbo a tu bebida.', 'Take a sip of your drink if you’d like.')}</p>` : ''}</div>
    ${!host && result.kind === 'invite' ? showSecondary('passBrindis', t('Paso', 'Skip')) : ''}</div>`
}

function scoreboard(state: Snapshot) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  const best = ranked[0]?.score ?? 0
  const mood = (player: PlayerView) => best > 0 && player.score === best ? 'happy' : 'idle'
  return `<ol class="scoreboard">${ranked.map((player) => {
    const trap = state.round?.result?.trapStats?.[player.id]
    return `<li>${showAvatar(player, mood(player))}<span class="player-name">${escape(player.name)}${trap ? `<small>${trap.hits} ${trap.hits === 1 ? t('acierto', 'hit') : t('aciertos', 'hits')} · ${trap.misses} ${trap.misses === 1 ? t('toque en falso', 'false tap') : t('toques en falso', 'false taps')}</small>` : ''}</span>${state.round?.result ? `<span class="score-delta">+${state.round.result.points[player.id] ?? 0}</span>` : ''}<strong>${player.score}<small> pts</small></strong></li>`
  }).join('')}</ol>`
}

function drawings(state: Snapshot, controls: boolean) {
  const votes = state.round!.result?.votes
  const top = Math.max(0, ...Object.values(votes ?? {}))
  const entries = state.round!.drawings ?? []
  return `<div class="drawings" data-columns="${Math.max(2, Math.ceil(entries.length / 2))}">${entries.map(({ playerId }, index) => {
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
    return `<div class="spy-reveal">${showAvatar(spy)}<p><strong>${escape(spy.name)}</strong> ${t('era el infiltrado. Las palabras eran', 'was the infiltrator. The words were')} <strong>${escape(roomCopy(usual))}</strong> ${t('y', 'and')} <strong>${escape(roomCopy(secret))}</strong>.</p></div>`
  }
  if (round.game === 'draw' && state.players.length === 2) return `<p>${t('Cada dibujo enviado suma 100 puntos.', 'Each submitted drawing earns 100 points.')}</p>`
  if (round.game === 'draw' && (round.drawings?.length ?? 0) < 2) return `<p>${t('Hacían falta dos dibujos para votar.', 'At least two drawings were needed to vote.')}</p>`
  return ''
}

function finished(state: Snapshot) {
  const host = state.you.role === 'host'
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  const tiers: { rank: number; score: number; players: PlayerView[] }[] = []
  for (const [index, player] of ranked.entries()) {
    const tier = tiers.at(-1)
    if (tier?.score === player.score) tier.players.push(player)
    else if (index < 3) tiers.push({ rank: index + 1, score: player.score, players: [player] })
    else break
  }
  const leaders = tiers[0]?.players ?? []
  const names = escape(new Intl.ListFormat(language()).format(leaders.map(({ name }) => name)))
  const headline = leaders.length === 1 ? t(`¡Ganó ${names}!`, `${names} wins!`) : leaders.length === ranked.length ? t('¡Empate general!', 'Everyone tied!') : t('¡Empate en primer lugar!', 'A tie for first!')
  const places = [t('Primer lugar', 'First place'), t('Segundo lugar', 'Second place'), t('Tercer lugar', 'Third place')]
  return `<section class="gh-screen gh-finish" aria-labelledby="victory-title">
    <div class="gh-reaction-content">
    <div class="gh-finish-heading"><span class="gh-feature gh-crown">${showIcon('throne')}</span><h1 id="victory-title">${headline}</h1>${host ? JuanChannelSVG({ expression: 'celebrando' }) : ''}</div>
    ${host ? '' : `<p class="gh-watch-call">${t('MIRA LA TELE', 'WATCH THE TV')}</p>`}
    <ol class="podium" data-tiers="${tiers.length}" aria-label="${t('Podio final', 'Final podium')}">${tiers.map(({ rank, score, players }) => `
      <li class="podium-place" data-rank="${rank}">
        <div class="podium-contestants">${players.map((player) => `<div class="podium-player">${showAvatar(player, 'happy')}<strong>${escape(player.name)}</strong></div>`).join('')}</div>
        <div class="podium-plinth"><span class="podium-rank"><span class="sr-only">${places[rank - 1]}</span><span aria-hidden="true">${rank}</span></span><strong>${score} <small>pts</small></strong></div>
      </li>`).join('')}</ol>
    <div class="victory-tail">${state.you.canLead ? `<div class="stage-actions">${showAction('again', `${t('Jugar la revancha', 'Play again')} ${showIcon('arrow')}`, state.players.some((player) => !player.online))}${showSecondary('lobby', t('Volver a la sala', 'Back to the room'))}</div>` : `<p>${t('Quien dirige puede arrancar la revancha desde su celular.', 'The host can start a rematch from their phone.')}</p>`}
    <details class="final-scores"><summary>${t('Marcador completo', 'Full scoreboard')}</summary>${scoreboard(state)}</details></div>
    </div>
    ${host ? '' : ReactionBar()}
  </section>`
}

function whoRound(state: Snapshot) {
  const who = state.round!.who!
  const question = escape(who.question[language()])
  const candidates = state.players.filter(({ id }) => who.candidates.includes(id))
  const voting = state.phase === 'whoVote'
  const host = state.you.role === 'host'
  const title = `<p class="eyebrow">${t('Entre rondas', 'Between rounds')}</p><h1>${question}</h1>`
  if (voting && host) return `<div class="stage-center who-stage">${title}<p>${t('Voten desde el teléfono.', 'Vote on your phone.')}</p><p class="round-progress">${icon('people')} <strong data-progress>${fraction(who.answered, candidates.length)}</strong> ${t('votaron', 'voted')}</p></div>`
  if (voting) {
    if (who.ownVote) return `${title}<p role="status">${t('Voto registrado. Mira la tele para el resultado.', 'Vote recorded. Watch the TV for the result.')}</p>`
    if (!who.candidates.includes(state.you.id!)) return `${title}<p>${t('Mira la tele para el resultado.', 'Watch the TV for the result.')}</p>`
    return `${title}<div class="vote-list">${candidates.map((player) => `<button data-action="whoVote" data-id="${player.id}">${avatar(player)}<span>${escape(player.name)}</span></button>`).join('')}</div>`
  }
  const tally = who.tally ?? {}
  const best = Math.max(0, ...Object.values(tally))
  const sorted = [...candidates].sort((a, b) => (tally[b.id] ?? 0) - (tally[a.id] ?? 0))
  const results = !best ? `<p>${t('No hubo votos.', 'Nobody voted.')}</p>`
    : `<ul class="who-results">${sorted.map((player) => {
      const votes = tally[player.id] ?? 0
      return `<li${votes === best ? ' class="who-most-voted"' : ''}>${showAvatar(player, votes === best ? 'happy' : 'idle')}<strong>${escape(player.name)}</strong><span>${votes} ${votes === 1 ? t('voto', 'vote') : t('votos', 'votes')}</span></li>`
    }).join('')}</ul>`
  return `<div class="${host ? 'stage-center ' : ''}who-stage">${title}${results}</div>`
}

function showHeader(state: Snapshot) {
  const round = state.round!
  const heading = round.who ? t('¿Quién del grupo?', 'Who in the group?')
    : `${roundText(state)} <span aria-hidden="true">·</span> ${gameCopy(round.game).name}`
  return `<header class="gh-stage-header"><span>${heading}</span>${timer(state, true)}</header>`
}

function instructions(state: Snapshot) {
  const game = state.round!.game
  const host = state.you.role === 'host'
  if (game === 'sumo' || game === 'higher' || game === 'bluff') {
    const instruction = game === 'sumo' ? t('Empuja a los demás fuera de la pista.', 'Shove everyone else off the platform.')
      : game === 'higher' ? t('Compara el segundo valor con el primero.', 'Compare the second value with the first.')
      : t('Inventa una definición que parezca real.', 'Invent a definition that sounds real.')
    return BrutalCard(`<header class="gh-stage-header"><span>${roundText(state)}</span>${timer(state, true)}</header>
      <div class="gh-intro-layout">
        <div>${JuanChannelSVG({ expression: 'sorprendido' })}</div>
        <article class="gh-rule">
          <h1>${gameCopy(game).name}</h1>
          <p class="gh-intro-instruction">${instruction}</p>
        </article>
      </div>`, { className: 'gh-screen gh-intro gh-game-intro' })
  }
  return BrutalCard(`${showHeader(state)}<div class="gh-intro-layout">
    <div>${JuanChannelSVG({ expression: 'sorprendido' })}</div>
    <article class="gh-rule">
      <span class="gh-feature">${showIcon(game)}</span>
      <h1>${gameCopy(game).name}</h1>
      <p>${roundRule(state)}</p>
      <p class="gh-rule-note">${host ? t('La ronda empieza al terminar la cuenta.', 'The round starts when the countdown ends.')
        : t('Mira la tele cuando termine la cuenta.', 'Watch the TV when the countdown ends.')}</p>
    </article>
  </div>`, { className: 'gh-screen gh-intro' })
}

function watchTV(state: Snapshot, detail: string, after = '') {
  return BrutalCard(`${showHeader(state)}<div class="gh-reaction-content"><div class="gh-watch-layout">
    ${JuanChannelSVG({ expression: 'impaciente' })}
    <div><h1>${t('MIRA LA TELE', 'WATCH THE TV')}</h1>${detail}</div>
  </div>${after}</div>${ReactionBar()}`, { className: 'gh-screen gh-watch' })
}

function roundResults(state: Snapshot) {
  const round = state.round!
  const host = state.you.role === 'host'
  return BrutalCard(`${showHeader(state)}<div class="gh-reaction-content"><div class="gh-result-layout">
    <div class="gh-result-heading">
      ${host ? JuanChannelSVG({ expression: 'celebrando' }) : `<p class="gh-watch-call">${t('MIRA LA TELE', 'WATCH THE TV')}</p>`}
      <h1>${t('Resultado de la ronda', 'Round results')}</h1>
      ${brindisResult(state)}${roundSummary(state)}<p>${nextRoundCopy(round)}</p>
      ${host && round.game === 'draw' && round.drawings?.length ? drawings(state, false) : ''}
    </div>${scoreboard(state)}
  </div></div>${host ? '' : ReactionBar()}`, { className: 'gh-screen gh-results' })
}

function intermissionReveal(state: Snapshot) {
  const host = state.you.role === 'host'
  return BrutalCard(`${showHeader(state)}<div class="gh-reaction-content"><div class="gh-intermission-layout">
    ${host ? JuanChannelSVG({ expression: 'burlon' }) : `<p class="gh-watch-call">${t('MIRA LA TELE', 'WATCH THE TV')}</p>`}
    ${whoRound(state)}
  </div></div>${host ? '' : ReactionBar()}`, { className: 'gh-screen gh-intermission' })
}

function showStepRound(state: Snapshot) {
  const round = state.round!
  const host = state.you.role === 'host'
  const reveal = state.phase === 'reveal'
  const game = gameCopy(round.game).name
  const step = round.game === 'higher' && round.step !== undefined && round.steps
    ? t(`Comparación ${fraction(round.step + 1, round.steps)}`, `Comparison ${fraction(round.step + 1, round.steps)}`) : ''
  const reactions = !host && (state.you.answered || reveal) ? ReactionBar() : ''
  return BrutalCard(`<header class="gh-stage-header">
      <span>${game}${step ? ` <small>${step}</small>` : ''}</span>${timer(state, true)}
    </header><div class="gh-step-content">${host ? hostStep(state) : playerStep(state)}</div>${reactions}`, {
    className: `gh-screen gh-step gh-step-${round.game} ${host ? 'gh-step-tv' : 'gh-step-controller overflow-hidden select-none touch-manipulation'}${reveal ? ' gh-step-reveal' : ''}`,
    attributes: 'aria-labelledby="gh-step-title"',
  })
}

function sumoTV() {
  const name = gameCopy('sumo').name
  const scoreboard = t('Marcador', 'Scoreboard')
  return BrutalCard(`<header class="sumo-tv-header">
      <div><h1 id="sumo-title">${name}</h1><p class="text-ectoplasm">${t('Empuja fuera de la pista', 'Shove them off the platform')}</p></div>
      ${TimerPill(t('Tiempo restante', 'Time remaining'))}
    </header>
    <div class="sumo-tv-body">
      <div class="sumo-arena bg-midnight">
        <canvas id="live-canvas" width="1600" height="900" role="img" aria-label="${t('Pista de', 'Arena for')} ${name}"></canvas>
      </div>
      <aside class="sumo-scores bg-midnight" aria-labelledby="sumo-scores-title">
        <h2 id="sumo-scores-title" class="text-crt">${scoreboard}</h2>
        <ol class="live-legend" id="live-legend"></ol>
      </aside>
    </div>
    <p id="live-event" class="sumo-event text-volt" role="status"></p>`, {
    className: 'gh-screen sumo-tv text-ghost', attributes: 'aria-labelledby="sumo-title"',
  })
}

function sumoController(player: PlayerView) {
  const shove = t('Empuja', 'Shove')
  return BrutalCard(`<header class="sumo-player-header bg-midnight">
      <h1 id="sumo-title">${gameCopy('sumo').name}</h1>
      <div class="sumo-player-identity">${sumoAvatar(player)}<span>${escape(player.name)}</span></div>
    </header>
    <div id="live-pad" class="sumo-pad" data-floating-stick>
      <div class="sumo-move-zone bg-mansion" role="group" aria-label="${t('Mueve con el joystick, las flechas o WASD.', 'Move with the joystick, arrows or WASD.')}">
        <div class="sumo-move-label text-crt">${moveIcon}<span>${t('Mueve', 'Move')}</span></div>
        <div class="sumo-stick stick" aria-hidden="true"><div class="knob"></div></div>
      </div>
      ${BrutalButton(`<span class="sumo-push-face bg-magenta text-ink">${shoveIcon}<span>${shove}</span></span>`, {
        className: 'live-button sumo-push-zone',
        attributes: `aria-label="${shove}. ${t('También con la barra espaciadora.', 'You can also press Space.')}"`,
      })}
    </div>`, {
    className: 'gh-screen sumo-controller h-[100dvh] overflow-hidden select-none touch-manipulation bg-midnight text-ghost',
    attributes: 'aria-labelledby="sumo-title"',
  })
}

function hostRound(state: Snapshot) {
  const round = state.round!
  const game = gameCopy(round.game)
  if (state.phase === 'live' && round.game === 'sumo') return sumoTV()
  let body = ''
  if (state.phase === 'draw') body = `<div class="stage-center"><span class="game-icon draw feature-icon">${icon('draw')}</span><h1>${t('¡A dibujar!', 'Time to draw!')}</h1><p>${escape(roomCopy(round.prompt!))}</p><span class="big-count round-progress">${icon('draw')} <strong data-progress>${fraction(round.drawingCount ?? 0, state.players.length)}</strong> ${t('dibujos enviados', 'drawings submitted')}</span></div>`
  if (state.phase === 'clues') body = `<div class="stage-center"><h1>${t('Den sus pistas', 'Give your clues')}</h1><p>${t('Una pista por persona, en este orden.', 'One clue per player, in this order.')}</p><ol class="clue-order">${round.clueOrder!.map((id) => {
    const player = state.players.find((entry) => entry.id === id)!
    const clue = round.botClues?.[id]
    return `<li>${avatar(player)} ${escape(player.name)}${clue ? `<strong>«${escape(roomCopy(clue))}»</strong>` : ''}</li>`
  }).join('')}</ol>${action('skip', t('Abrir votación', 'Open voting'), icon('arrow'))}</div>`
  if (state.phase === 'trap') body = `<div class="stage-center trap-stage"><strong class="big-count">${animalProgress(round.cue!.id, round.cue!.total)}</strong><div class="trap-ticket"><span class="game-icon trap">${icon('trap')}</span><h1>${escape(roomCopy(round.cue!.label))}</h1></div><p>${t('Toca en tu teléfono si tiene alas.', 'Tap on your phone if it has wings.')}</p></div>`
  if (state.phase === 'vote') body = `<div class="${round.game === 'draw' ? 'draw-gallery-heading' : 'stage-center'}"><h1>${round.game === 'draw' ? t('Elijan su favorito', 'Choose your favorite') : t('¿Quién se infiltró?', 'Who’s the infiltrator?')}</h1><p class="round-progress">${icon(round.game === 'draw' ? 'check' : 'spy')} ${t('Voten desde el teléfono.', 'Vote on your phone.')} <strong data-progress>${fraction(round.voteCount ?? 0, round.eligible ?? 0)} ${t('votos', 'votes')}</strong></p></div>${round.game === 'draw' ? drawings(state, false) : ''}`
  if (state.phase === 'show' || state.phase === 'play' || state.phase === 'reveal') body = hostStep(state)
  if (state.phase === 'live') body = `<div class="live-wrap"><canvas id="live-canvas" width="1600" height="900" role="img" aria-label="${t('Pista de', 'Arena for')} ${game.name}"></canvas><div><ol class="live-legend" id="live-legend" aria-label="${t('Marcador en vivo', 'Live scoreboard')}"></ol></div></div>`
  if (round.who) body = whoRound(state)
  const heading = round.who ? t('¿Quién del grupo?', 'Who in the group?') : `${roundText(state)} <span aria-hidden="true">·</span> ${game.name}`
  return `<section class="stage stage-${state.phase} game-${round.game}"><header class="stage-header"><span>${heading}</span>${timer(state)}</header>${body}</section>`
}

function drawPad(prompt: string) {
  const names = language() === 'es' ? ['Tinta', 'Violeta', 'Rosa', 'Verde', 'Naranja', 'Azul'] : ['Ink', 'Purple', 'Pink', 'Green', 'Orange', 'Blue']
  const undo = t('Deshacer trazo', 'Undo stroke')
  return `<div class="pad"><div class="pad-prompt"><h1>${escape(roomCopy(prompt))}</h1></div>
    <canvas id="pad" width="720" height="450" aria-label="${t('Lienzo para dibujar', 'Drawing canvas')}"></canvas>
    <div class="pad-tools"><div class="pad-controls"><div class="inks" aria-label="${t('Colores', 'Colors')}">${INK.map((color, index) => `<button class="ink" data-ui="ink" data-id="${index}" style="--ink:${color}" aria-label="${names[index]}" aria-pressed="false"></button>`).join('')}</div>
    <div class="pad-edits"><button class="icon-button" data-ui="undo" aria-label="${undo}" title="${undo}">${icon('undo')}</button><button class="text-button" data-ui="clear">${t('Borrar', 'Clear')}</button></div></div>
    <p id="pad-limit" hidden>${t('Llegaste al límite del lienzo. Deshaz un trazo si necesitas espacio.', 'The canvas is full. Undo a stroke to make room.')}</p>
    ${action('draw', t('Enviar dibujo', 'Submit drawing'), icon('arrow'), true)}</div></div>`
}

function playerRound(state: Snapshot) {
  const round = state.round!
  const game = gameCopy(round.game)
  let body = ''
  switch (state.phase) {
    case 'draw':
      if (state.you.submitted) return watchTV(state, `<p role="status">${t('Dibujo enviado.', 'Drawing submitted.')}</p>`)
      body = drawPad(round.prompt!)
      break
    case 'clues': body = `<div class="secret-ticket"><p class="secret-label">${icon('spy')} ${t('Tu palabra secreta', 'Your secret word')}</p><h1 class="secret-word">${escape(roomCopy(state.you.word!))}</h1></div><p>${t('Cuando te toque, da una pista en voz alta sin decir la palabra.', 'On your turn, give a clue aloud without saying the word.')}</p>${state.you.canLead ? secondary('skip', t('Ya dieron sus pistas · Abrir votación', 'Clues are done · Open voting')) : ''}`; break
    case 'trap': body = `<p>${animalProgress(round.cue!.id, round.cue!.total)}</p><h1 class="cue-label">${escape(roomCopy(round.cue!.label))}</h1><p>${t('Toca solo si tiene alas.', 'Tap only if it has wings.')}</p><button class="tap-button" data-action="tap" ${state.you.tapped ? 'disabled' : ''}>${icon(state.you.tapped ? 'check' : 'trap')} ${state.you.tapped ? t('Registrado', 'Recorded') : t('¡Tocar!', 'Tap!')}</button>`; break
    case 'vote': {
      const drawing = round.game === 'draw'
      const choices = drawing ? drawings(state, true)
        : `<div class="vote-list">${state.players.filter(({ id }) => id !== state.you.id).map((player) => `<button data-action="vote" data-id="${player.id}" ${state.you.voted ? 'disabled' : ''}>${state.you.voted ? showAvatar(player) : avatar(player)} <span>${escape(player.name)}</span>${state.you.voted === player.id ? showIcon('check') : ''}</button>`).join('')}</div>`
      if (state.you.voted) return watchTV(state, `<p role="status">${t('Voto registrado.', 'Vote recorded.')}</p>`, choices)
      body = drawing
        ? `<h1>${t('Vota por tu favorito', 'Vote for your favorite')}</h1><p>${t('Elige un dibujo de otra persona.', 'Pick someone else’s drawing.')}</p>${choices}`
        : `<h1>${t('¿Quién se infiltró?', 'Who’s the infiltrator?')}</h1><p>${t('Elige a la persona que tenía una palabra distinta.', 'Pick the person who had a different word.')}</p>${choices}`
      break
    }
    case 'show': case 'play': case 'reveal': {
      body = playerStep(state)
      if (body.startsWith('<div class="sent">')) return watchTV(state, body)
      if (state.phase === 'reveal') return watchTV(state, body)
      break
    }
    case 'live': {
      const me = state.players.find(({ id }) => id === state.you.id)!
      if (round.game === 'sumo') return sumoController(me)
      const move = round.game === 'basket' ? t('Mover a los lados', 'Move sideways') : t('Mover', 'Move')
      const boosts: Partial<Record<Game, [string, string]>> = {
        throne: ['Empujón', 'Shove'], tiles: ['Saltar', 'Jump'], trail: ['Saltar', 'Jump'],
        fishing: ['Lanzar anzuelo', 'Cast'], goal: ['Patear', 'Kick'], dodge: ['Lanzar pelota', 'Throw'],
      }
      const boost = t(...(boosts[round.game] ?? ['Acelerón', 'Boost']))
      body = `<div id="live-pad" class="live-pad">
        <div class="stick-zone"><div class="stick" aria-hidden="true"><div class="knob"></div></div><span class="stick-label">${move}</span></div>
        <p class="live-hint">${avatar(me)} <span>${t('En la tele eres', 'On the TV you are')} ${escape(ghostName(me))}.</span></p>
        <button class="live-button" aria-label="${boost}. ${t('También con la barra espaciadora.', 'You can also press Space.')}">${icon(boosts[round.game] ? round.game : 'turbo')}<span>${boost}</span></button></div>`
      break
    }
    case 'whoVote':
      if (round.who?.ownVote || !round.who?.candidates.includes(state.you.id!)) {
        return watchTV(state, round.who?.ownVote ? `<p role="status">${t('Voto registrado.', 'Vote recorded.')}</p>` : '')
      }
      body = whoRound(state)
      break
  }
  const heading = round.who ? t('¿Quién del grupo?', 'Who in the group?') : `${roundText(state)} <span aria-hidden="true">·</span> ${game.name}`
  return `<section class="control-panel controller-round panel-${state.phase} game-${round.game}"><header class="stage-header"><span>${heading}</span>${timer(state)}</header><p class="rotate-hint">${icon('rotate')} ${t('Gira el teléfono para jugar en horizontal.', 'Turn your phone sideways to play.')}</p>${body}</section>`
}

/** Ropero del teléfono: cada botón muestra tu fantasma con esa prenda puesta. */
function closet(player: PlayerView) {
  const hats = language() === 'es' ? HATS : ENGLISH_HATS
  const extras = language() === 'es' ? EXTRAS : ENGLISH_EXTRAS
  const item = (slot: 'hat' | 'extra', index: number, name: string) => {
    const look = { color: player.color, hat: slot === 'hat' ? index : player.hat, extra: slot === 'extra' ? index : player.extra }
    return `<button class="closet-item" data-action="look" data-id="${slot}:${index}" aria-pressed="${player[slot] === index}" aria-label="${name}" title="${name}">${showAvatar({ ...player, ...look })}</button>`
  }
  return `<section class="closet" aria-labelledby="closet-heading">
    <div class="closet-heading"><h2 id="closet-heading">${t('Viste a tu fantasma', 'Dress your ghost')}</h2>${BrutalButton(`${showIcon('dice')} ${t('Al azar', 'Random')}`, { tone: 'light', attributes: 'data-action="look" data-id="random"' })}</div>
    <p class="closet-label">${t('Gorro', 'Hat')} <strong>${hats[player.hat]}</strong></p>
    <div class="closet-grid" role="group" aria-label="${t('Gorro', 'Hat')}">${hats.map((name, index) => item('hat', index, name)).join('')}</div>
    <p class="closet-label">${t('Accesorio', 'Accessory')} <strong>${extras[player.extra]}</strong></p>
    <div class="closet-grid" role="group" aria-label="${t('Accesorio', 'Accessory')}">${extras.map((name, index) => item('extra', index, name)).join('')}</div>
  </section>`
}

export function roomView(state: Snapshot, invite: URL | null) {
  if (state.phase === 'finished') return finished(state)
  if (state.phase === 'intro') return instructions(state)
  if (state.phase === 'result') return roundResults(state)
  if (state.phase === 'whoReveal') return intermissionReveal(state)
  if ((state.phase === 'play' || state.phase === 'reveal') && (state.round?.game === 'higher' || state.round?.game === 'bluff')) return showStepRound(state)
  if (state.phase === 'lobby') {
    if (state.you.role === 'host') return lobbyHost(state, invite)
    const player = state.players.find(({ id }) => id === state.you.id)!
    const mode = state.you.canLead ? `<p>${t('Puedes elegir y empezar la partida desde aquí.', 'Choose and start the game from here.')}</p>` : `<p>${t('Se va a jugar', 'Up next:')} <strong>${state.matchMode === 'brindis' ? `${t('Brindis', 'Cheers')} · ` : ''}${playlistName(state)}</strong></p>`
    return `<section class="gh-screen gh-controller-lobby">
      ${BrutalCard(`<div class="gh-profile">${showAvatar(player, player.ready ? 'happy' : 'idle')}
        <div><h1>${t(`¡Dentro, ${escape(player.name)}!`, `You’re in, ${escape(player.name)}!`)}</h1>${mode}
        ${BrutalButton(`${showIcon('check')} ${player.ready ? t('Listo', 'Ready') : t('Estoy listo', 'I’m ready')}`, {
          tone: player.ready ? 'light' : 'play', className: 'ready-button',
          attributes: `data-action="ready" aria-pressed="${player.ready}"`,
        })}</div></div>
      <ul class="mini-roster" aria-label="${t('Jugadores en la sala', 'Players in the room')}">${state.players.map((entry) => `<li>${showAvatar(entry, entry.ready ? 'happy' : 'idle')}<span>${escape(entry.name)}</span><small class="${entry.online && entry.ready ? 'is-ready' : ''}">${playerStatus(entry)}</small>${state.you.canLead && !entry.online ? BrutalButton(showIcon('close'), { tone: 'light', className: 'gh-icon-button', attributes: `data-action="remove" data-id="${entry.id}" aria-label="${t('Quitar a', 'Remove')} ${escape(entry.name)}"` }) : ''}</li>`).join('')}</ul>`, { tag: 'div', className: 'gh-controller-profile' })}
      ${BrutalCard(`${state.you.canLead ? matchSetup(state) : leaderName(state)}${closet(player)}`, { tag: 'div', className: 'gh-controller-controls' })}
    </section>`
  }
  return state.you.role === 'host' ? hostRound(state) : playerRound(state)
}
