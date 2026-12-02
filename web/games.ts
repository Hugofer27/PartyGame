import { bankValue, BRINDIS_COUNT_COOLDOWN_MS, BRINDIS_COUNT_TARGET, BRINDIS_PASS_MS, ECHO_BEAT_MS, ECHO_LEAD_MS, type Figure, type PlayerView, type Snapshot, type StepData } from '../shared/protocol.ts'
import { FIGURE_INK, PALETTE, SHAPE_NAMES, avatar, escape, icon, shape, showIcon } from './ui.ts'
import { fraction, language, t } from './i18n.ts'
import { roomCopy } from './english-content.ts'
import { numberStepCopy } from './number-step-copy.ts'
import hotGhostArt from './assets/hot-ghost.webp?url'
import { showColors } from '../tailwind.config.ts'
import { BrutalButton } from './components/ui/BrutalButton.ts'
import { GhostAvatarSVG } from './components/ui/GhostAvatarSVG.ts'
import { JuanChannelSVG } from './components/ui/JuanChannelSVG.ts'
import type { GhostLook } from './ghost.ts'

type Kind = StepData['kind']
type Data<K extends Kind> = Extract<StepData, { kind: K }>
type Submit = (value: unknown) => boolean

const LETTERS = ['A', 'B', 'C', 'D']
const COUNT_TELL = ['Cuenta los círculos', 'Cuenta los triángulos', 'Cuenta los cuadrados', 'Cuenta las estrellas']
const COUNT_ASK = ['¿Cuántos círculos había?', '¿Cuántos triángulos había?', '¿Cuántos cuadrados había?', '¿Cuántas estrellas había?']
const ENGLISH_SHAPES = ['circles', 'triangles', 'squares', 'stars']
const shapeName = (kind: number) => t(SHAPE_NAMES[kind], ['Circle', 'Triangle', 'Square', 'Star'][kind])
const tellCount = (kind: number) => t(COUNT_TELL[kind], `Count the ${ENGLISH_SHAPES[kind]}`)
const askCount = (kind: number) => t(COUNT_ASK[kind], `How many ${ENGLISH_SHAPES[kind]} were there?`)
/** Color neutro para la figura que se pide: cuentan todas, sin importar su color. */
const TARGET_INK = '#271947'
const UNITS: Partial<Record<Kind, string>> = { clock: 'Intento', count: 'Vistazo', quiz: 'Pregunta', majority: 'Pregunta', echo: 'Nivel', order: 'Lista', higher: 'Comparación', estimate: 'Pregunta', bank: 'Manga', hot: 'Manga' }
const ENGLISH_UNITS: Partial<Record<Kind, string>> = { clock: 'Attempt', count: 'Glance', quiz: 'Question', majority: 'Question', echo: 'Level', order: 'List', higher: 'Comparison', estimate: 'Question', bank: 'Heat', hot: 'Heat' }

// ——— Estado local del teléfono para el paso actual ———
type Local = { key: string; digits: string; seq: number[]; order: number[]; taps: number; last: number; sent: number; lastSend: number; pressed: boolean }
let local: Local = fresh('')
function fresh(key: string): Local {
  return { key, digits: '', seq: [], order: [], taps: 0, last: -1, sent: 0, lastSend: 0, pressed: false }
}
function localFor(state: Snapshot) {
  const key = `${state.round?.id}:${state.round?.step}`
  if (local.key !== key) local = fresh(key)
  return local
}

// ——— Piezas comunes ———
const find = (state: Snapshot, id: string) => state.players.find((player) => player.id === id)
const label = (state: Snapshot) => {
  const round = state.round!
  const unit = (language() === 'es' ? UNITS : ENGLISH_UNITS)[round.data!.kind]
  return unit && round.steps! > 1 ? `${unit} ${fraction(round.step! + 1, round.steps!)}` : ''
}
const eyebrow = (text: string) => text ? `<p class="eyebrow">${text}</p>` : ''
const center = (body: string, extra = '') => `<div class="stage-center ${extra}">${body}</div>`
const answered = (state: Snapshot, noun = t('respondieron', 'answered')) => `<p class="answered round-progress">${icon('people')} <strong data-progress>${fraction(state.round!.answered ?? 0, state.round!.expected ?? 0)}</strong> ${noun}</p>`
const mine = (state: Snapshot) => state.round?.stepPoints?.[state.you.id!] ?? 0
const copy = (text: string) => escape(roomCopy(text))
const numberCopy = (text: string) => escape(numberStepCopy(text))
const noAnswer = () => t('No respondió', 'No answer')
const avatars = (state: Snapshot, ids: string[], portrait = avatar) => ids.length ? `<span class="pickers">${ids.map((id) => find(state, id)).filter(Boolean).map((player) => portrait(player!)).join('')}</span>` : ''

function scoreCards(state: Snapshot, detail?: (player: PlayerView) => string, portrait = avatar) {
  const points = state.round?.stepPoints ?? {}
  const ranked = [...state.players].sort((a, b) => (points[b.id] ?? 0) - (points[a.id] ?? 0))
  return `<ol class="score-cards">${ranked.map((player) => `<li>${portrait(player)}<span class="player-name">${escape(player.name)}${detail ? `<small>${detail(player)}</small>` : ''}</span><strong class="score-delta">+${points[player.id] ?? 0}</strong></li>`).join('')}</ol>`
}

function sent(title: string, detail = t('Mira la tele.', 'Watch the TV.')) {
  return `<div class="sent"><span class="game-icon draw feature-icon">${icon('check')}</span><h1>${title}</h1><p>${detail}</p></div>`
}

function revealCard(state: Snapshot, headline: string, detail = '') {
  const points = mine(state)
  return `<div class="reveal-card">${eyebrow(label(state))}<h1>${headline}</h1><strong class="points-big${points > 0 ? ' earned' : ''}">+${points}<small> pts</small></strong>${detail ? `<div class="reveal-detail">${detail}</div>` : ''}</div>`
}

function field(figures: Figure[], highlight?: number) {
  return `<div class="figure-field">${figures.map(([x, y, kind, color]) => `<span class="fig ${highlight === undefined ? '' : kind === highlight ? 'is-target' : 'is-dim'}" style="left:${x / 10}%;top:${y / 10}%">${shape(kind, FIGURE_INK[color])}</span>`).join('')}</div>`
}

function questionHeading(question: string, kind: 'quiz' | 'majority' | 'order', step: string) {
  return `<div class="question-heading"><span class="question-art game-icon ${kind}" aria-hidden="true">${icon(kind)}<i></i><i></i></span><div>${eyebrow(step)}<h1 class="question">${copy(question)}</h1></div></div>`
}

function optionMark(index: number) {
  return `<span class="option-mark option-mark-${index}"><span>${LETTERS[index]}</span>${shape(index, 'currentColor')}</span>`
}

function optionGrid(options: string[], decorate?: (index: number) => { className: string; tally?: number; share?: number; after: string }) {
  return `<ol class="option-grid">${options.map((option, index) => {
    const extra = decorate?.(index)
    return `<li class="option ${extra?.className ?? ''}">
      ${optionMark(index)}<span class="option-text">${copy(option)}</span>
      ${extra?.className === 'is-correct' ? `<span class="reveal-mark">${icon('check')}<span class="sr-only">${extra.tally === undefined ? t('Respuesta correcta', 'Correct answer') : t('Opción más votada', 'Most popular choice')}</span></span>` : ''}
      ${extra?.tally === undefined ? '' : `<span class="tally" aria-label="${extra.tally} ${t('votos', 'votes')}">${extra.tally}</span><span class="vote-meter" aria-hidden="true"><i style="--vote-share:${extra.share}%"></i></span>`}
      ${extra?.after ?? ''}</li>`
  }).join('')}</ol>`
}

function choices(options: { id: string; text: string; note?: string; disabled?: boolean }[], letters = true) {
  return `<div class="choice-list">${options.map((option, index) => `<button data-action="answer" data-id="${escape(option.id)}" ${option.disabled ? 'disabled' : ''}>${letters ? optionMark(index) : `<span class="letter">${index + 1}</span>`}<span>${copy(option.text)}${option.note ? ` <small>${option.note}</small>` : ''}</span></button>`).join('')}</div>`
}

const decimal = (value: number, digits: number) => language() === 'es' ? value.toFixed(digits).replace('.', ',') : value.toFixed(digits)
const seconds = (ms: number) => `${decimal(ms / 1000, 2)} s`
const wholeNumber = (value: number) => new Intl.NumberFormat(language()).format(value)
const direction = (pick: number) => pick === 1 ? t('Más', 'Higher') : t('Menos', 'Lower')
const pickersOf = (picks: Record<string, number | null> | undefined, index: number) => Object.entries(picks ?? {}).filter(([, pick]) => pick === index).map(([id]) => id)

const stepColors = [showColors.ectoplasm, showColors.magenta, showColors.volt, showColors.crt, showColors.ghost, showColors.ectoplasm, showColors.magenta, showColors.ghost] as const
const stepAvatar = (player: GhostLook) => GhostAvatarSVG({ color: stepColors[player.color] ?? showColors.ghost, wardrobe: player }).replaceAll(showColors.spark, showColors.volt)
const stepHeading = (title: string, instruction = '') => `<div class="gh-step-heading"><h1 id="gh-step-title">${title}</h1>${instruction ? `<p class="text-ectoplasm">${instruction}</p>` : ''}</div>`
const stepProgress = (state: Snapshot, noun = t('respondieron', 'answered')) => `<p class="gh-step-progress text-crt">${showIcon('people')} <strong data-progress>${fraction(state.round!.answered ?? 0, state.round!.expected ?? 0)}</strong> ${noun}</p>`
const stepStatus = (text: string) => `<p class="gh-step-status text-ectoplasm" role="status">${showIcon('check')} ${text}</p>`

function stepOutcome(state: Snapshot, title: string, detail: string) {
  return `<div class="gh-step-outcome">${stepHeading(title)}<strong class="gh-step-points bg-volt text-ink">+${mine(state)} <small>pts</small></strong><p>${detail}</p></div>`
}

function directionIcon(value: number) {
  const arrow = 'M24 5 43 24H32v18H16V24H5Z'
  return `<svg aria-hidden="true" viewBox="0 0 48 48"><g stroke="${showColors.ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${value === 0 ? 'transform="rotate(180 24 24)"' : ''}>
    <path d="${arrow}" fill="${showColors.ink}" transform="translate(1 2)"/>
    <path d="${arrow}" fill="${showColors.ghost}"/>
  </g></svg>`
}

function stepChoice(content: string, id: string, { chosen = false, disabled = false } = {}) {
  return BrutalButton(`${content}${chosen ? `<span class="gh-choice-confirm">${showIcon('check')}</span>` : ''}`, {
    tone: 'light', className: `gh-step-choice${chosen ? ' is-chosen' : ''}`,
    attributes: `data-action="answer" data-id="${escape(id)}" aria-pressed="${chosen}" ${disabled ? 'disabled' : ''}`,
  })
}

function hostHigher(state: Snapshot, data: Data<'higher'>) {
  const { correct, first, firstValue, second, secondValue } = data
  const cards = `<dl class="gh-compare-board">
    <div class="gh-compare-item bg-ghost text-ink"><dt>${numberCopy(first)}</dt><dd>${wholeNumber(firstValue)}</dd></div>
    <div class="gh-compare-item ${correct === undefined ? 'bg-volt' : 'bg-ectoplasm'} text-ink">
      <dt>${numberCopy(second)}</dt><dd>${secondValue === undefined ? `<span aria-label="${t('Valor oculto', 'Hidden value')}">?</span>` : wholeNumber(secondValue)}
      ${correct === undefined ? '' : `<span class="gh-compare-verdict">${directionIcon(correct)}${direction(correct)}</span>`}</dd>
    </div></dl>`
  const progress = correct === undefined ? stepProgress(state) : scoreCards(state, (player) => {
    const picked = data.picks?.[player.id]
    return picked == null ? noAnswer() : direction(picked)
  }, stepAvatar)
  return `${stepHeading(numberCopy(data.metric), correct === undefined ? t('Compara el segundo valor con el primero.', 'Compare the second value with the first.') : '')}${cards}${progress}`
}

function playerHigher(state: Snapshot, data: Data<'higher'>) {
  const pick = state.you.answer as number | undefined
  if (state.phase === 'play') {
    const buttons = [0, 1].map((value) => stepChoice(`<span class="gh-direction-mark bg-ghost">${directionIcon(value)}</span><span>${direction(value)}</span>`, String(value), {
      chosen: state.you.answered && value === pick, disabled: state.you.answered,
    })).join('')
    return `${stepHeading(numberCopy(data.second), t('Elige si tiene más o menos.', 'Choose higher or lower.'))}
      <div class="gh-compare-reference bg-midnight"><span>${numberCopy(data.metric)}<strong>${numberCopy(data.first)}</strong></span><b class="text-volt">${wholeNumber(data.firstValue)}</b></div>
      <div class="gh-step-choices gh-direction-choices" role="group" aria-labelledby="gh-step-title">${buttons}</div>
      ${state.you.answered && pick !== undefined ? stepStatus(`${t('Elegiste', 'You chose')} ${direction(pick)}`) : ''}`
  }
  const actual = data.secondValue === undefined ? '' : `${numberCopy(data.second)} · ${wholeNumber(data.secondValue)} · ${direction(data.correct!)}`
  const bonus = mine(state) === 20 ? `<br>${t('+4 por acertar las seis', '+4 for getting all six right')}` : ''
  const result = pick === undefined ? noAnswer() : pick === data.correct ? t('¡Correcto!', 'Correct!') : t('Casi…', 'Not quite…')
  return stepOutcome(state, result, `${actual}${bonus}`)
}

function definitionMark(index: number) {
  const tones = ['bg-crt', 'bg-volt', 'bg-magenta', 'bg-ectoplasm']
  return `<span class="gh-definition-mark ${tones[index % tones.length]} text-ink">${index + 1}</span>`
}

function hostBluff(state: Snapshot, data: Data<'bluff'>) {
  const word = copy(data.word)
  if (data.stage === 'write') {
    return `<div class="gh-word-write">${JuanChannelSVG()}<div>
      ${stepHeading(word, t('Inventa una definición que parezca real.', 'Invent a definition that sounds real.'))}
      ${stepProgress(state, t('definiciones enviadas', 'definitions submitted'))}</div></div>`
  }
  const reveal = state.phase === 'reveal'
  const entries = (data.options ?? []).map((option, index) => {
    const real = reveal && option.id === data.real
    const authors = (data.authors?.[option.id] ?? []).map((id) => escape(find(state, id)?.name ?? '')).filter(Boolean)
    const madeUp = authors.length ? t(`Inventada por ${new Intl.ListFormat(language()).format(authors)}`, `Written by ${new Intl.ListFormat(language()).format(authors)}`) : ''
    const votes = Object.keys(data.votes ?? {}).filter((id) => data.votes?.[id] === option.id)
    return `<li class="gh-definition ${real ? 'is-real bg-ectoplasm' : 'bg-ghost'} text-ink">
      ${definitionMark(index)}<div>${copy(option.text)}${reveal ? `<small>${real ? t('Definición real', 'Real definition') : madeUp}</small>${avatars(state, votes, stepAvatar)}` : ''}</div>
    </li>`
  }).join('')
  const matched = (data.matched ?? []).map((id) => escape(find(state, id)?.name ?? '')).filter(Boolean)
  const note = matched.length ? `<p>${new Intl.ListFormat(language()).format(matched)} ${t(matched.length === 1 ? 'escribió la definición real.' : 'escribieron la definición real.', 'wrote the real definition.')}</p>` : ''
  return `${stepHeading(word, reveal ? '' : t('Vota por la definición real.', 'Vote for the real definition.'))}
    <div class="gh-word-board${reveal ? ' is-reveal' : ''}"><ol class="gh-definitions">${entries}</ol>
    ${reveal ? `<div class="gh-word-scores">${scoreCards(state, undefined, stepAvatar)}${note}</div>` : ''}</div>
    ${reveal ? '' : stepProgress(state, t('votaron', 'voted'))}`
}

function playerBluff(state: Snapshot, data: Data<'bluff'>) {
  const word = copy(data.word)
  if (data.stage === 'write') {
    if (state.you.answered) return `<div class="gh-step-outcome">${stepHeading(word)}${stepStatus(t('Definición enviada', 'Definition submitted'))}<p>${t('Espera a que todos terminen.', 'Wait for everyone to finish.')}</p></div>`
    return `${stepHeading(word, t('Inventa una definición que parezca real.', 'Invent a definition that sounds real.'))}
      <form class="gh-word-form" id="bluff-form">
        <label for="bluff-text">${t('Tu definición', 'Your definition')}</label>
        <textarea id="bluff-text" class="bg-ghost text-ink" name="definition" minlength="3" maxlength="90" rows="3" required placeholder="${t('Persona que…', 'Someone who…')}" aria-describedby="bluff-limit"></textarea>
        <small id="bluff-limit">${t('De 3 a 90 caracteres', '3 to 90 characters')}</small>
        ${BrutalButton(`${t('Enviar definición', 'Submit definition')} ${showIcon('arrow')}`, { type: 'submit' })}
      </form>`
  }
  const options = data.options ?? []
  if (state.phase === 'play') {
    const choice = state.you.answer
    return `${stepHeading(word, t('Vota por la definición real.', 'Vote for the real definition.'))}
      ${state.you.answered ? stepStatus(t('Voto registrado', 'Vote recorded')) : ''}
      <div class="gh-step-choices gh-definition-choices" role="group" aria-labelledby="gh-step-title">${options.map((option, index) => {
        const own = option.id === data.own
        return stepChoice(`${definitionMark(index)}<span>${copy(option.text)}${own ? `<small>${t('Tu definición', 'Your definition')}</small>` : ''}</span>`, option.id, {
          chosen: state.you.answered && option.id === choice, disabled: state.you.answered || own,
        })
      }).join('')}</div>`
  }
  const real = options.find((option) => option.id === data.real)
  const fooled = data.own ? Object.values(data.votes ?? {}).filter((pick) => pick === data.own).length : 0
  const found = data.votes?.[state.you.id!] === data.real
  const title = found ? t('¡La encontraste!', 'You found it!') : data.matched?.includes(state.you.id!) ? t('¡Sabías la real!', 'You knew it!') : t('Te engañaron', 'You were fooled')
  return stepOutcome(state, title, `${t('La definición real', 'The real definition')}: «${copy(real?.text ?? '')}»${fooled ? `<br>${t(`Engañaste a ${fooled}`, `You fooled ${fooled}`)}` : ''}`)
}

function lanes(state: Snapshot, counts: Record<string, number>) {
  const best = Math.max(40, ...Object.values(counts))
  return `<ul class="lanes">${state.players.map((player) => {
    const taps = counts[player.id] ?? 0
    return `<li data-lane="${player.id}">${avatar(player)}<span class="player-name">${escape(player.name)}</span><span class="lane"><span class="lane-fill ${PALETTE[player.color]}" style="width:${Math.min(100, 100 * taps / best)}%"></span></span><strong data-count>${taps}</strong></li>`
  }).join('')}</ul>`
}

const getReady = () => t('¡Prepárate!', 'Get ready!')
const bankCounter = (state: Snapshot) => `<strong class="brindis-counter" data-bank-value>${bankValue(state.serverTime - state.round!.startedAt!)}</strong>`
const countCounter = (count: number) => `<strong class="brindis-counter">${count}<small> / ${BRINDIS_COUNT_TARGET}</small></strong>`
const readyAt = (state: Snapshot, elapsed: number) => {
  const next = state.round!.startedAt! + elapsed
  return state.serverTime < next ? `disabled data-ready-at="${next}"` : ''
}

function collisionCopy(state: Snapshot, pair: [string, string]) {
  const [first, second] = pair.map((id) => escape(find(state, id)?.name ?? ''))
  return t(`¡Choque! ${first} y ${second} pierden un punto.`, `Collision! ${first} and ${second} lose a point.`)
}

function countOutcome(state: Snapshot, data: Data<'cursed'>) {
  const closer = data.closer && find(state, data.closer)
  return closer ? t(`${escape(closer.name)} cerró la cuenta. +3 de bono.`, `${escape(closer.name)} closed the count. +3 bonus.`) : t('Se acabó el tiempo.', 'Time’s up.')
}

function hotStage(state: Snapshot, data: Data<'hot'>) {
  const show = state.phase === 'show'
  const reveal = state.phase === 'reveal'
  const holder = show ? undefined : state.players.find((player) => player.id === data.holder)
  const name = escape(holder?.name ?? '')
  const message = show ? t('Retén al fantasma para sumar. Pásalo antes de que estalle.', 'Hold the ghost to score. Pass it before it bursts.')
    : reveal ? (holder ? t(`¡Le estalló a ${name}!`, `It burst on ${name}!`) : t('¡Estalló!', 'It burst!'))
    : !holder ? t('Esperando el pase…', 'Waiting for a pass…')
    : holder.online ? t(`${name} tiene al fantasma.`, `${name} is holding the ghost.`)
    : t(`Esperando a que vuelva ${name}.`, `Waiting for ${name} to reconnect.`)
  const points = state.round?.stepPoints ?? {}
  const guests = state.players.map((player) => {
    const holding = player.id === holder?.id
    return `<li class="hot-guest ${PALETTE[player.color] ?? 'lilac'}${player.online ? '' : ' is-offline'}${reveal && holding ? ' is-burst' : ''}">
      <div class="hot-figure" aria-hidden="true">
        ${holding ? (reveal ? '<span class="hot-pop"></span>' : `<img class="hot-token" src="${hotGhostArt}" alt="">`) : ''}
        <img class="hot-character" src="${hotGhostArt}" alt="">
      </div>
      <div class="hot-name"><span>${escape(player.name)}</span>${reveal ? `<strong>+${points[player.id] ?? 0}</strong>` : ''}</div>
    </li>`
  }).join('')
  return `<div class="hot-kitchen"><div class="hot-heading">${eyebrow(label(state))}<h1>GhostHouse</h1><p role="status">${message}</p></div>
    <ul class="hot-guests${state.players.length > 4 ? ' hot-guests-many' : ''}" aria-label="${t('Jugadores', 'Players')}">${guests}</ul></div>`
}

// ——— Tele ———
export function hostStep(state: Snapshot): string {
  const round = state.round!
  const data = round.data!
  const phase = state.phase
  switch (data.kind) {
    case 'clock': {
      if (phase === 'show') return center(`${eyebrow(label(state))}<h1>${t('Toquen a los', 'Tap at')} <span class="hl">${data.target}</span> ${t('segundos', 'seconds')}</h1><p>${t('Cuenten en su cabeza. El reloj se esconde enseguida.', 'Count in your head. The clock will hide shortly.')}</p>`)
      if (phase === 'play') return center(`${eyebrow(t(`Meta: ${data.target} segundos`, `Target: ${data.target} seconds`))}<div class="stopwatch" data-stopwatch="${round.startedAt}" aria-hidden="true">${decimal(0, 1)}</div>${answered(state, t('ya tocaron', 'have tapped'))}`, 'clock-stage')
      const target = data.target * 1000
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>${t('Meta', 'Target')}: ${data.target} s</h1><p>${t('Gana quien queda más cerca.', 'The closest time wins.')}</p></div>${scoreCards(state, (player) => {
        const time = data.times?.[player.id]
        if (time == null) return t('No tocó', 'Didn’t tap')
        const diff = (time - target) / 1000
        return `${seconds(time)} · ${diff >= 0 ? '+' : '−'}${decimal(Math.abs(diff), 2)}`
      })}</div>`
    }
    case 'count': {
      if (phase === 'show') return `<div class="count-stage">${eyebrow(label(state))}<div class="count-target">${shape(data.shape, TARGET_INK)}<span>${tellCount(data.shape)} <small>${t('de cualquier color', 'of any color')}</small></span></div>${field(data.figures ?? [])}</div>`
      if (phase === 'play') return center(`<div class="big-figure">${shape(data.shape, TARGET_INK)}</div><h1>${askCount(data.shape)}</h1><p>${t('Escriban el número en su teléfono.', 'Enter the number on your phone.')}</p>${answered(state)}`)
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>${t('Había', 'There were')} <span class="hl">${data.answer}</span></h1>${field(data.figures ?? [], data.shape)}</div>${scoreCards(state, (player) => data.guesses?.[player.id] == null ? noAnswer() : t(`Dijo ${data.guesses[player.id]}`, `Guessed ${data.guesses[player.id]}`))}</div>`
    }
    case 'quiz': {
      const grid = optionGrid(data.options, phase === 'reveal' ? (index) => ({ className: index === data.correct ? 'is-correct' : 'is-dim', after: avatars(state, pickersOf(data.picks, index)) }) : undefined)
      return `<div class="question-stage">${questionHeading(data.question, 'quiz', label(state))}${grid}${phase === 'play' ? answered(state) : scoreCards(state)}</div>`
    }
    case 'majority': {
      const top = Math.max(...(data.tally ?? [0]))
      const total = data.tally?.reduce((sum, votes) => sum + votes, 0) ?? 0
      const grid = optionGrid(data.options, phase === 'reveal' ? (index) => ({
        className: data.tally![index] === top && top >= 2 ? 'is-correct' : 'is-dim',
        tally: data.tally![index],
        share: total ? Math.round(data.tally![index] * 100 / total) : 0,
        after: avatars(state, pickersOf(data.picks, index)),
      }) : undefined)
      const note = phase === 'reveal' && top < 2 ? `<p>${t('Nadie coincidió. Esta vez no hay puntos.', 'Nobody matched. No points this time.')}</p>` : ''
      return `<div class="question-stage">${questionHeading(data.question, 'majority', label(state))}${grid}${note}${phase === 'play' ? answered(state, t('votaron', 'voted')) : scoreCards(state)}</div>`
    }
    case 'bluff': return hostBluff(state, data)
    case 'echo': {
      if (phase === 'show') return center(`${eyebrow(`${label(state)} · ${data.length} ${t('figuras', 'shapes')}`)}<div class="echo-screen" data-sequence="${(data.sequence ?? []).join(',')}" data-started="${round.startedAt}"></div><p class="echo-progress" data-echo-progress>${t('Atentos…', 'Watch closely…')}</p>`)
      if (phase === 'play') return center(`<h1>${t('¡Repítanla!', 'Repeat it!')}</h1><p>${t(`${data.length} figuras, en el mismo orden.`, `${data.length} shapes in the same order.`)}</p>${answered(state)}`)
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>${t('La secuencia', 'The sequence')}</h1><div class="echo-row">${(data.sequence ?? []).map((kind) => shape(kind)).join('')}</div></div>${scoreCards(state, (player) => {
        const result = data.results?.[player.id]
        return result == null ? noAnswer() : result === data.length ? t('¡Completa!', 'Complete!') : t(`Acertó ${fraction(result, data.length)}`, `Got ${fraction(result, data.length)} right`)
      })}</div>`
    }
    case 'order': {
      if (phase === 'play') return `<div class="question-stage">${questionHeading(data.prompt, 'order', label(state))}<ul class="order-cards">${data.items.map((item) => `<li>${copy(item)}</li>`).join('')}</ul>${answered(state)}</div>`
      return `<div class="question-stage">${questionHeading(data.prompt, 'order', label(state))}<ol class="order-solution">${(data.solution ?? []).map((index, position) => `<li><span class="letter">${position + 1}</span><span>${copy(data.items[index])}</span><small>${copy(data.values![index])}</small></li>`).join('')}</ol>${scoreCards(state, (player) => {
        const result = data.results?.[player.id]
        return result == null ? noAnswer() : `${fraction(result, data.items.length)} ${t('en su lugar', 'in the right place')}`
      })}</div>`
    }
    case 'higher': return hostHigher(state, data)
    case 'estimate': {
      if (data.answer === undefined) return center(`${eyebrow(label(state))}<h1>${numberCopy(data.question)}</h1>${answered(state)}`)
      const answer = data.answer
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1><span class="hl">${wholeNumber(answer)}</span></h1><p>${numberCopy(data.question)}</p></div>${scoreCards(state, (player) => {
        const guess = data.guesses?.[player.id]
        if (guess == null) return noAnswer()
        if (guess === answer) return t('Exacto', 'Exact')
        const distance = wholeNumber(Math.abs(guess - answer))
        return t(`${wholeNumber(guess)} · diferencia de ${distance}`, `${wholeNumber(guess)} · off by ${distance}`)
      })}</div>`
    }
    case 'turbo': {
      if (phase === 'show') return center(`<h1>${t('¡Prepárense!', 'Get ready!')}</h1><p>${t('Alternen izquierda y derecha lo más rápido que puedan.', 'Alternate left and right as fast as you can.')}</p><div class="turbo-hint">${icon('back')}${icon('arrow')}</div>`)
      return `<div class="turbo-stage">${lanes(state, data.counts)}${phase === 'reveal' ? scoreCards(state) : ''}</div>`
    }
    case 'bank': {
      if (phase === 'show') return center(`${eyebrow(label(state))}<h1>${getReady()}</h1><p>${t('Guarden sus puntos antes de que se rompa el contador.', 'Bank your points before the counter breaks.')}</p>`)
      if (phase === 'play') return center(`${eyebrow(label(state))}<h1>${t('¿Te plantas?', 'Will you cash out?')}</h1>${bankCounter(state)}${answered(state, t('se plantaron', 'cashed out'))}`)
      const title = Object.keys(data.banked).length === state.players.length ? t('Todos se plantaron', 'Everyone cashed out') : t('¡Se rompió el contador!', 'The counter broke!')
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>${title}</h1></div>${scoreCards(state)}</div>`
    }
    case 'hot': return hotStage(state, data)
    case 'cursed': {
      if (phase === 'show') return center(`<h1>${getReady()}</h1><p>${t('Suban la cuenta de uno en uno. Eviten tocar al mismo tiempo.', 'Count up one at a time. Avoid tapping together.')}</p>`)
      if (phase === 'reveal') return `<div class="reveal-grid"><div>${countCounter(data.count)}<h1>${countOutcome(state, data)}</h1></div>${scoreCards(state)}</div>`
      return center(`<h1>${t('Cuenta maldita', 'Cursed Count')}</h1>${countCounter(data.count)}<p class="brindis-count-status${data.collision ? ' is-collision' : ''}">${data.collision ? collisionCopy(state, data.collision) : t('Un toque a la vez.', 'One tap at a time.')}</p>`)
    }
  }
}

/** Actualiza la tele sin rehacer el DOM cuando solo cambian los contadores de Turbo. */
export function patchHost(root: HTMLElement, state: Snapshot) {
  const data = state.round?.data
  const stopwatch = root.querySelector<HTMLElement>('[data-stopwatch]')
  if (stopwatch) stopwatch.dataset.stopwatch = String(state.round?.startedAt)
  if (data?.kind !== 'turbo') return
  const best = Math.max(40, ...Object.values(data.counts))
  for (const lane of root.querySelectorAll<HTMLElement>('[data-lane]')) {
    const taps = data.counts[lane.dataset.lane!] ?? 0
    lane.querySelector<HTMLElement>('.lane-fill')!.style.width = `${Math.min(100, 100 * taps / best)}%`
    lane.querySelector<HTMLElement>('[data-count]')!.textContent = String(taps)
  }
}

// ——— Teléfono ———
function numberEntry(heading: string, value: string, estimate = false) {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => `<button data-ui="digit" data-id="${digit}">${digit}</button>`).join('')
  const size = estimate ? ' style="font-size:clamp(1.4rem, 6vw, 3rem)"' : ''
  return `<div class="count-entry"><div><h1>${heading}</h1><output class="digits"${size}>${value || '–'}</output></div>
    <div class="keypad">${digits}<button data-ui="backspace" aria-label="${t('Borrar', 'Delete')}">${icon('back')}</button><button data-ui="digit" data-id="0">0</button><button class="is-send" data-ui="number-submit" aria-label="${t('Enviar', 'Submit')}" ${value ? '' : 'disabled'}>${icon('check')}</button></div></div>`
}

function echoPad(disabled: boolean) {
  return `<div class="echo-pad">${[0, 1, 2, 3].map((kind) => `<button data-ui="echo" data-id="${kind}" aria-label="${shapeName(kind)}" ${disabled ? 'disabled' : ''}>${shape(kind)}</button>`).join('')}</div>`
}

export function playerStep(state: Snapshot): string {
  const round = state.round!
  const data = round.data!
  const phase = state.phase
  const me = localFor(state)
  const id = state.you.id!
  const done = state.you.answered
  switch (data.kind) {
    case 'bank': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>${getReady()}</h1><p>${t('Plántate antes de que se rompa el contador.', 'Cash out before the counter breaks.')}</p>`
      if (phase === 'reveal') return revealCard(state, done ? t('¡Puntos guardados!', 'Points banked!') : t('Se rompió el contador', 'The counter broke'))
      return done ? sent(t(`Guardaste ${data.banked[id]} puntos`, `You banked ${data.banked[id]} points`))
        : `${eyebrow(label(state))}${bankCounter(state)}<button class="tap-button brindis-tap" data-action="answer" data-id="1">${icon('bank')} ${t('Me planto', 'Cash out')}</button>`
    }
    case 'hot': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>${getReady()}</h1><p>${t('Mira quién recibe al fantasma.', 'See who gets the ghost.')}</p>`
      if (phase === 'reveal') return revealCard(state, data.holder === id ? t('¡Te estalló!', 'It burst on you!') : t('Fin de la manga', 'Heat over'))
      const holder = data.holder && find(state, data.holder)
      if (data.holder !== id) return `${eyebrow(label(state))}<span class="game-icon hot feature-icon">${icon('hot')}</span><h1>${holder ? escape(holder.name) : t('Fantasma caliente', 'Hot Ghost')}</h1><p>${t('Prepárate por si te lo pasan.', 'Get ready in case they pass it to you.')}</p>`
      const targets = state.players.filter((player) => player.online && player.id !== id)
      const ready = readyAt(state, data.heldSince + BRINDIS_PASS_MS)
      return `${eyebrow(label(state))}<h1>${t('¡Tienes al fantasma!', 'You have the ghost!')}</h1><p>${t('Elige a quién pasárselo.', 'Choose who to pass it to.')}</p>
        <div class="vote-list brindis-targets">${targets.map((player) => `<button data-action="answer" data-id="${player.id}" ${ready}>${avatar(player)}<span>${escape(player.name)}</span></button>`).join('')}</div>`
    }
    case 'cursed': {
      if (phase === 'show') return `<h1>${getReady()}</h1><p>${t('Evita tocar al mismo tiempo que otra persona.', 'Avoid tapping at the same time as someone else.')}</p>`
      if (phase === 'reveal') return revealCard(state, countOutcome(state, data))
      const ready = typeof state.you.answer === 'number' ? readyAt(state, state.you.answer + BRINDIS_COUNT_COOLDOWN_MS) : ''
      return `${countCounter(data.count)}<p class="brindis-count-status" role="status">${data.collision ? collisionCopy(state, data.collision) : t('Un toque a la vez.', 'One tap at a time.')}</p>
        <button class="tap-button brindis-tap" data-action="answer" data-id="1" ${ready}>${icon('plus')} ${t('Sumar uno', 'Add one')}</button>`
    }
    case 'clock': {
      const target = t(`Meta: ${data.target} s`, `Target: ${data.target} s`)
      if (phase === 'show') return `${eyebrow(label(state))}<h1>${target}</h1><p>${t('Mira la tele. Cuando arranque el reloj, cuenta y toca.', 'Watch the TV. Count once the clock starts, then tap.')}</p><button class="press-button" disabled>${t('Espera…', 'Wait…')}</button>`
      if (phase === 'play') return done ? sent(t('Toque registrado', 'Tap recorded'), t('Espera a los demás.', 'Wait for the others.')) : `${eyebrow(label(state))}<h1>${target}</h1><p>${t(`Toca cuando creas que pasaron ${data.target} segundos.`, `Tap when you think ${data.target} seconds have passed.`)}</p><button class="press-button" data-press="clock">${icon('clock')} ${t('¡Ahora!', 'Now!')}</button>`
      const time = data.times?.[id]
      const diff = time == null ? '' : decimal(Math.abs(time / 1000 - data.target), 2)
      return revealCard(state, time == null ? t('No tocaste', 'You didn’t tap') : seconds(time),
        time == null ? '' : t(`La meta era ${data.target} s. Te ${time > data.target * 1000 ? 'pasaste' : 'faltaron'} ${diff} s.`, `The target was ${data.target} s. You were ${diff} s ${time > data.target * 1000 ? 'late' : 'early'}.`))
    }
    case 'count': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>${tellCount(data.shape)}</h1><div class="big-figure">${shape(data.shape, TARGET_INK)}</div><p>${t('De cualquier color. ¡Mira la tele!', 'Any color counts. Watch the TV!')}</p>`
      if (phase === 'play') {
        if (done) return sent(t(`Dijiste ${state.you.answer}`, `You guessed ${state.you.answer}`))
        return numberEntry(askCount(data.shape), me.digits)
      }
      const guess = data.guesses?.[id]
      return revealCard(state, t(`Había ${data.answer}`, `There were ${data.answer}`), guess == null ? t('No respondiste.', 'You didn’t answer.') : t(`Dijiste ${guess}.`, `You guessed ${guess}.`))
    }
    case 'quiz': {
      const answer = state.you.answer as { pick: number } | undefined
      if (phase === 'play') return done ? sent(`${t('Elegiste', 'You chose')} ${LETTERS[answer!.pick]}`, copy(data.options[answer!.pick])) : `${questionHeading(data.question, 'quiz', label(state))}${choices(data.options.map((text, index) => ({ id: String(index), text })))}`
      const right = answer?.pick === data.correct
      return revealCard(state, answer === undefined ? noAnswer() : right ? t('¡Correcto!', 'Correct!') : t('Casi…', 'Not quite…'), right ? '' : `${t('Era', 'It was')} ${LETTERS[data.correct!]}: ${copy(data.options[data.correct!])}`)
    }
    case 'majority': {
      const pick = state.you.answer as number | undefined
      if (phase === 'play') return done ? sent(`${t('Elegiste', 'You chose')} ${copy(data.options[pick!])}`) : `${questionHeading(data.question, 'majority', label(state))}${choices(data.options.map((text, index) => ({ id: String(index), text })))}`
      const top = Math.max(...data.tally!)
      const leaders = data.options.filter((_, index) => data.tally![index] === top).map(copy)
      return revealCard(state, mine(state) ? t('¡Con la mayoría!', 'You matched the majority!') : pick === undefined ? noAnswer() : t('Te fuiste por otro lado', 'You picked differently'), top < 2 ? t('Nadie coincidió.', 'Nobody matched.') : `${t('Lo más votado', 'Most popular')}: ${new Intl.ListFormat(language(), { type: 'disjunction' }).format(leaders)}.`)
    }
    case 'bluff': return playerBluff(state, data)
    case 'echo': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>${t('Memoriza', 'Memorize')}</h1><p>${t('Mira la secuencia en la tele.', 'Watch the sequence on the TV.')}</p>${echoPad(true)}`
      if (phase === 'play') {
        if (done) return sent(t('Secuencia enviada', 'Sequence submitted'))
        const dots = Array.from({ length: data.length }, (_, index) => index < me.seq.length ? shape(me.seq[index]) : '<span class="dot"></span>').join('')
        return `<h1>${t('Repite la secuencia', 'Repeat the sequence')}</h1><div class="echo-dots" aria-label="${fraction(me.seq.length, data.length)}">${dots}</div>${echoPad(false)}<button class="text-button" data-ui="echo-undo" ${me.seq.length ? '' : 'disabled'}>${icon('undo')} ${t('Deshacer', 'Undo')}</button>`
      }
      const result = data.results?.[id]
      return revealCard(state, result == null ? noAnswer() : result === data.length ? t('¡Completa!', 'Complete!') : fraction(result, data.length), `<span class="echo-row">${(data.sequence ?? []).map((kind) => shape(kind)).join('')}</span>`)
    }
    case 'order': {
      if (phase === 'play') {
        if (done) return sent(t('Orden enviado', 'Order submitted'))
        const complete = me.order.length === data.items.length
        return `${questionHeading(data.prompt, 'order', label(state))}<p>${t('Toca en orden. Toca otra vez para quitar.', 'Tap in order. Tap again to undo a choice.')}</p>
          <div class="order-list">${data.items.map((item, index) => {
            const position = me.order.indexOf(index)
            return `<button data-ui="order-pick" data-id="${index}" aria-pressed="${position >= 0}"><span class="letter">${position >= 0 ? position + 1 : ''}</span><span>${copy(item)}</span></button>`
          }).join('')}</div>
          <div class="button-row"><button class="btn btn-outline" data-ui="order-reset" ${me.order.length ? '' : 'disabled'}>${t('Reiniciar', 'Reset')}</button><button class="btn btn-primary" data-ui="order-submit" ${complete ? '' : 'disabled'}>${t('Enviar orden', 'Submit order')}</button></div>`
      }
      const result = data.results?.[id]
      return revealCard(state, result == null ? noAnswer() : `${fraction(result, data.items.length)} ${t('en su lugar', 'in the right place')}`, `<ol class="mini-order">${(data.solution ?? []).map((index) => `<li>${copy(data.items[index])} <small>${copy(data.values![index])}</small></li>`).join('')}</ol>`)
    }
    case 'higher': return playerHigher(state, data)
    case 'estimate': {
      const guess = state.you.answer as number | undefined
      if (phase === 'play') {
        if (done && guess !== undefined) return sent(t(`Dijiste ${wholeNumber(guess)}`, `You guessed ${wholeNumber(guess)}`))
        return numberEntry(numberCopy(data.question), me.digits, true)
      }
      if (data.answer === undefined) return `<h1>${numberCopy(data.question)}</h1>`
      const answer = wholeNumber(data.answer)
      return revealCard(state, guess === data.answer ? t('¡Exacto!', 'Exactly right!') : answer,
        guess === undefined ? noAnswer() : guess === data.answer ? answer : t(`Dijiste ${wholeNumber(guess)}.`, `You guessed ${wholeNumber(guess)}.`))
    }
    case 'turbo': {
      const pad = (disabled: boolean) => `<div class="turbo-pad">${[0, 1].map((side) => `<button ${disabled ? 'disabled' : `data-press="turbo" data-id="${side}"`} aria-label="${side ? t('Derecha', 'Right') : t('Izquierda', 'Left')}">${icon(side ? 'arrow' : 'back')}</button>`).join('')}</div>`
      if (phase === 'show') return `<h1>${t('¡Prepárate!', 'Get ready!')}</h1><p>${t('Alterna izquierda y derecha.', 'Alternate left and right.')}</p>${pad(true)}`
      if (phase === 'play') return `<p class="eyebrow">${t('Alterna izquierda y derecha', 'Alternate left and right')}</p><strong class="turbo-count" data-turbo-count>${me.taps}</strong>${pad(false)}`
      return revealCard(state, `${data.counts[id] ?? 0} ${t('toques', 'taps')}`, t('Puntos según el récord de la ronda.', 'Points are based on the round’s top count.'))
    }
  }
}

/** La pantalla del teléfono solo se rehace cuando cambia el paso o la propia respuesta. */
export function playerFrame(state: Snapshot) {
  const round = state.round!
  const data = round.data
  if (state.phase === 'play' && data?.kind === 'hot') return `hot:${round.id}:${round.step}:${round.startedAt}:${data.holder}:${data.heldSince}:${state.players.filter(({ online }) => online).map(({ id }) => id).join(',')}`
  if (state.phase === 'play' && data?.kind === 'cursed') return `cursed:${round.id}:${round.startedAt}:${data.count}:${data.collision?.join(',')}:${state.you.answer ?? ''}`
  const watchAnswer = state.phase === 'play' && data?.kind !== 'turbo'
  return `step:${round.id}:${state.phase}:${round.step}:${watchAnswer ? state.you.answered : ''}`
}

/** Acciones locales del teléfono. Devuelve true si hay que volver a pintar. */
export function handleUi(action: string, value: string | undefined, state: Snapshot, submit: Submit, root: HTMLElement): boolean {
  if (state.phase !== 'play' || state.you.answered || !state.round?.data) return false
  const me = localFor(state)
  const data = state.round.data
  switch (action) {
    case 'digit':
      if (data.kind === 'count') me.digits = String(Number(`${me.digits}${value}`.slice(-2)))
      else if (data.kind === 'estimate' && me.digits.length < 7) me.digits = String(Number(`${me.digits}${value}`))
      else return false
      return true
    case 'backspace': me.digits = me.digits.slice(0, -1); return true
    case 'number-submit': if (me.digits) submit(Number(me.digits)); return false
    case 'echo': {
      if (data.kind !== 'echo' || me.seq.length >= data.length) return false
      me.seq.push(Number(value))
      navigator.vibrate?.(10)
      if (me.seq.length === data.length) submit([...me.seq])
      return true
    }
    case 'echo-undo': me.seq.pop(); return true
    case 'order-pick': {
      const index = Number(value)
      const position = me.order.indexOf(index)
      if (position >= 0) me.order.splice(position, 1)
      else me.order.push(index)
      return true
    }
    case 'order-reset': me.order = []; return true
    case 'order-submit': if (data.kind === 'order' && me.order.length === data.items.length) submit([...me.order]); return false
  }
  return false
}

/** Toques que necesitan precisión (pointerdown) en lugar de click. */
export function handlePress(action: string, value: string | undefined, state: Snapshot, submit: Submit, serverNow: number, root: HTMLElement) {
  if (state.phase !== 'play' || !state.round?.data) return
  const me = localFor(state)
  if (action === 'clock' && !state.you.answered && !me.pressed) {
    me.pressed = submit(serverNow - state.round.startedAt!)
    root.querySelector('.press-button')?.classList.add('is-pressed')
    navigator.vibrate?.(30)
  }
  if (action === 'turbo') {
    const side = Number(value)
    if (side === me.last || serverNow >= state.round.endsAt! - 250) return
    me.last = side
    me.taps++
    const counter = root.querySelector<HTMLElement>('[data-turbo-count]')
    if (counter) {
      counter.textContent = String(me.taps)
      counter.dataset.side = String(side)
    }
  }
}

/** Se llama cada 100 ms: animaciones de la tele y envío agrupado de los toques de Turbo. */
export function tick(state: Snapshot | null, root: HTMLElement, submit: Submit, serverNow: number) {
  const counter = root.querySelector<HTMLElement>('[data-bank-value]')
  if (counter && state?.round?.startedAt !== undefined) {
    const text = String(bankValue(serverNow - state.round.startedAt))
    if (counter.textContent !== text) counter.textContent = text
  }
  if (state?.round?.pausedAt === undefined) for (const button of root.querySelectorAll<HTMLButtonElement>('[data-ready-at]')) {
    if (serverNow >= Number(button.dataset.readyAt)) {
      delete button.dataset.readyAt
      button.disabled = false
    }
  }
  const stopwatch = root.querySelector<HTMLElement>('[data-stopwatch]')
  if (stopwatch) {
    const elapsed = serverNow - Number(stopwatch.dataset.stopwatch)
    const text = elapsed < 1500 ? decimal(Math.max(0, elapsed) / 1000, 1) : t('¿?', '?')
    if (stopwatch.textContent !== text) stopwatch.textContent = text
    stopwatch.classList.toggle('is-hidden', elapsed >= 1500)
  }
  const screen = root.querySelector<HTMLElement>('[data-sequence]')
  if (screen) {
    const sequence = screen.dataset.sequence!.split(',').filter(Boolean).map(Number)
    const elapsed = serverNow - Number(screen.dataset.started) - ECHO_LEAD_MS
    const index = Math.floor(elapsed / ECHO_BEAT_MS)
    const visible = elapsed >= 0 && index < sequence.length && elapsed % ECHO_BEAT_MS < ECHO_BEAT_MS - 160
    const key = visible ? `${index}` : ''
    if (screen.dataset.showing !== key) {
      screen.dataset.showing = key
      screen.innerHTML = visible ? shape(sequence[index], undefined, shapeName(sequence[index])) : ''
      const progress = root.querySelector('[data-echo-progress]')
      if (progress && elapsed >= 0) progress.textContent = fraction(Math.min(sequence.length, index + 1), sequence.length)
    }
  }
  if (state?.you.role === 'player' && state.phase === 'play' && state.round?.pausedAt === undefined && state.round?.data?.kind === 'turbo') {
    const me = localFor(state)
    const closing = serverNow > state.round.endsAt! - 450
    if (me.taps > me.sent && (closing || serverNow - me.lastSend > 250) && serverNow < state.round.endsAt! - 150 && submit(me.taps)) {
      me.sent = me.taps
      me.lastSend = serverNow
    }
  }
}

export const hideTimer = (state: Snapshot) => state.phase === 'play' && state.round?.data?.kind === 'clock'
