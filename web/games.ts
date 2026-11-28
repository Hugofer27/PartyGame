import { ECHO_BEAT_MS, ECHO_LEAD_MS, type Figure, type PlayerView, type Snapshot, type StepData } from '../shared/protocol.ts'
import { FIGURE_INK, PALETTE, SHAPE_NAMES, avatar, escape, icon, shape } from './ui.ts'

type Kind = StepData['kind']
type Data<K extends Kind> = Extract<StepData, { kind: K }>
type Submit = (value: unknown) => boolean

const LETTERS = ['A', 'B', 'C', 'D']
const COUNT_TELL = ['Cuenta los círculos', 'Cuenta los triángulos', 'Cuenta los cuadrados', 'Cuenta las estrellas']
const COUNT_ASK = ['¿Cuántos círculos había?', '¿Cuántos triángulos había?', '¿Cuántos cuadrados había?', '¿Cuántas estrellas había?']
/** Color neutro para la figura que se pide: cuentan todas, sin importar su color. */
const TARGET_INK = '#271947'
const UNITS: Partial<Record<Kind, string>> = { clock: 'Intento', count: 'Vistazo', quiz: 'Pregunta', majority: 'Pregunta', echo: 'Nivel', order: 'Lista' }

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
  const unit = UNITS[round.data!.kind]
  return unit && round.steps! > 1 ? `${unit} ${round.step! + 1} de ${round.steps}` : ''
}
const eyebrow = (text: string) => text ? `<p class="eyebrow">${text}</p>` : ''
const center = (body: string, extra = '') => `<div class="stage-center ${extra}">${body}</div>`
const answered = (state: Snapshot, noun = 'respondieron') => `<p class="answered">${icon('people')} <strong>${state.round!.answered ?? 0} de ${state.round!.expected ?? 0}</strong> ${noun}</p>`
const mine = (state: Snapshot) => state.round?.stepPoints?.[state.you.id!] ?? 0
const avatars = (state: Snapshot, ids: string[]) => ids.length ? `<span class="pickers">${ids.map((id) => find(state, id)).filter(Boolean).map((player) => avatar(player!)).join('')}</span>` : ''

function scoreCards(state: Snapshot, detail?: (player: PlayerView) => string) {
  const points = state.round?.stepPoints ?? {}
  const ranked = [...state.players].sort((a, b) => (points[b.id] ?? 0) - (points[a.id] ?? 0))
  return `<ol class="score-cards">${ranked.map((player) => `<li>${avatar(player)}<span class="player-name">${escape(player.name)}${detail ? `<small>${detail(player)}</small>` : ''}</span><strong class="score-delta">+${points[player.id] ?? 0}</strong></li>`).join('')}</ol>`
}

function sent(title: string, detail = 'Mira la tele.') {
  return `<div class="sent"><span class="game-icon draw feature-icon">${icon('check')}</span><h1>${title}</h1><p>${detail}</p></div>`
}

function revealCard(state: Snapshot, headline: string, detail = '') {
  return `<div class="reveal-card">${eyebrow(label(state))}<h1>${headline}</h1><strong class="points-big">+${mine(state)}<small> pts</small></strong>${detail ? `<p>${detail}</p>` : ''}</div>`
}

function field(figures: Figure[], highlight?: number) {
  return `<div class="figure-field">${figures.map(([x, y, kind, color]) => `<span class="fig ${highlight === undefined ? '' : kind === highlight ? 'is-target' : 'is-dim'}" style="left:${x / 10}%;top:${y / 10}%">${shape(kind, FIGURE_INK[color])}</span>`).join('')}</div>`
}

function optionGrid(options: string[], decorate?: (index: number) => { className?: string; after?: string }) {
  return `<ol class="option-grid">${options.map((option, index) => {
    const extra = decorate?.(index) ?? {}
    return `<li class="option ${extra.className ?? ''}"><span class="letter">${LETTERS[index]}</span><span class="option-text">${escape(option)}</span>${extra.after ?? ''}</li>`
  }).join('')}</ol>`
}

function choices(options: { id: string; text: string; note?: string; disabled?: boolean }[], letters = true) {
  return `<div class="choice-list">${options.map((option, index) => `<button data-action="answer" data-id="${escape(option.id)}" ${option.disabled ? 'disabled' : ''}><span class="letter">${letters ? LETTERS[index] : index + 1}</span><span>${escape(option.text)}${option.note ? ` <small>${option.note}</small>` : ''}</span></button>`).join('')}</div>`
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`
const pickersOf = (picks: Record<string, number | null> | undefined, index: number) => Object.entries(picks ?? {}).filter(([, pick]) => pick === index).map(([id]) => id)

function lanes(state: Snapshot, counts: Record<string, number>) {
  const best = Math.max(40, ...Object.values(counts))
  return `<ul class="lanes">${state.players.map((player) => {
    const taps = counts[player.id] ?? 0
    return `<li data-lane="${player.id}">${avatar(player)}<span class="player-name">${escape(player.name)}</span><span class="lane"><span class="lane-fill ${PALETTE[player.color]}" style="width:${Math.min(100, 100 * taps / best)}%"></span></span><strong data-count>${taps}</strong></li>`
  }).join('')}</ul>`
}

// ——— Tele ———
export function hostStep(state: Snapshot): string {
  const round = state.round!
  const data = round.data!
  const phase = state.phase
  switch (data.kind) {
    case 'clock': {
      if (phase === 'show') return center(`${eyebrow(label(state))}<h1>Toquen a los <span class="hl">${data.target}</span> segundos</h1><p>Cuenten en su cabeza. El reloj se esconde enseguida.</p>`)
      if (phase === 'play') return center(`${eyebrow(`Meta: ${data.target} segundos`)}<div class="stopwatch" data-stopwatch="${round.startedAt}" aria-hidden="true">0,0</div>${answered(state, 'ya tocaron')}`, 'clock-stage')
      const target = data.target * 1000
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>Meta: ${data.target} s</h1><p>Gana quien queda más cerca.</p></div>${scoreCards(state, (player) => {
        const time = data.times?.[player.id]
        if (time == null) return 'No tocó'
        const diff = (time - target) / 1000
        return `${seconds(time)} · ${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(2).replace('.', ',')}`
      })}</div>`
    }
    case 'count': {
      if (phase === 'show') return `<div class="count-stage">${eyebrow(label(state))}<div class="count-target">${shape(data.shape, TARGET_INK)}<span>${COUNT_TELL[data.shape]} <small>de cualquier color</small></span></div>${field(data.figures ?? [])}</div>`
      if (phase === 'play') return center(`<div class="big-figure">${shape(data.shape, TARGET_INK)}</div><h1>${COUNT_ASK[data.shape]}</h1><p>Escriban el número en su teléfono.</p>${answered(state)}`)
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>Había <span class="hl">${data.answer}</span></h1>${field(data.figures ?? [], data.shape)}</div>${scoreCards(state, (player) => data.guesses?.[player.id] == null ? 'No respondió' : `Dijo ${data.guesses[player.id]}`)}</div>`
    }
    case 'quiz': {
      const grid = optionGrid(data.options, phase === 'reveal' ? (index) => ({ className: index === data.correct ? 'is-correct' : 'is-dim', after: avatars(state, pickersOf(data.picks, index)) }) : undefined)
      return `<div class="question-stage">${eyebrow(label(state))}<h1>${escape(data.question)}</h1>${grid}${phase === 'play' ? answered(state) : scoreCards(state)}</div>`
    }
    case 'majority': {
      const top = Math.max(...(data.tally ?? [0]))
      const grid = optionGrid(data.options, phase === 'reveal' ? (index) => ({
        className: data.tally![index] === top && top >= 2 ? 'is-correct' : 'is-dim',
        after: `<span class="tally">${data.tally![index]}</span>${avatars(state, pickersOf(data.picks, index))}`,
      }) : undefined)
      const note = phase === 'reveal' && top < 2 ? '<p>Nadie coincidió. Esta vez no hay puntos.</p>' : ''
      return `<div class="question-stage">${eyebrow(label(state))}<h1>${escape(data.question)}</h1>${grid}${note}${phase === 'play' ? answered(state, 'votaron') : scoreCards(state)}</div>`
    }
    case 'bluff': {
      if (data.stage === 'write') return center(`${eyebrow('Palabra rara')}<h1 class="rare-word">${escape(data.word)}</h1><p>¿Qué significa? Escriban en su teléfono una definición que parezca real.</p>${answered(state, 'definiciones listas')}`)
      const options = data.options ?? []
      if (phase === 'play') return `<div class="question-stage">${eyebrow('¿Cuál es la definición real?')}<h1 class="rare-word">${escape(data.word)}</h1><ol class="definition-list">${options.map((option, index) => `<li><span class="letter">${index + 1}</span><span>${escape(option.text)}</span></li>`).join('')}</ol>${answered(state, 'votaron')}</div>`
      const matched = (data.matched ?? []).map((id) => escape(find(state, id)?.name ?? '')).filter(Boolean)
      return `<div class="question-stage">${eyebrow('La definición real de')}<h1 class="rare-word">${escape(data.word)}</h1><ol class="definition-list">${options.map((option, index) => {
        const real = option.id === data.real
        const authors = (data.authors?.[option.id] ?? []).map((id) => escape(find(state, id)?.name ?? '')).join(', ')
        const voters = Object.entries(data.votes ?? {}).filter(([, pick]) => pick === option.id).map(([id]) => id)
        return `<li class="${real ? 'is-correct' : ''}"><span class="letter">${index + 1}</span><span>${escape(option.text)}<small>${real ? 'Definición real' : `La inventó ${authors}`}</small></span>${avatars(state, voters)}</li>`
      }).join('')}</ol>${matched.length ? `<p>${new Intl.ListFormat('es').format(matched)} ${matched.length === 1 ? 'escribió' : 'escribieron'} la definición real.</p>` : ''}${scoreCards(state)}</div>`
    }
    case 'echo': {
      if (phase === 'show') return center(`${eyebrow(`${label(state)} · ${data.length} figuras`)}<div class="echo-screen" data-sequence="${(data.sequence ?? []).join(',')}" data-started="${round.startedAt}"></div><p class="echo-progress" data-echo-progress>Atentos…</p>`)
      if (phase === 'play') return center(`<h1>¡Repítanla!</h1><p>${data.length} figuras, en el mismo orden.</p>${answered(state)}`)
      return `<div class="reveal-grid"><div>${eyebrow(label(state))}<h1>La secuencia</h1><div class="echo-row">${(data.sequence ?? []).map((kind) => shape(kind)).join('')}</div></div>${scoreCards(state, (player) => {
        const result = data.results?.[player.id]
        return result == null ? 'No respondió' : result === data.length ? '¡Completa!' : `Acertó ${result} de ${data.length}`
      })}</div>`
    }
    case 'order': {
      if (phase === 'play') return `<div class="question-stage">${eyebrow(label(state))}<h1>${escape(data.prompt)}</h1><ul class="order-cards">${data.items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>${answered(state)}</div>`
      return `<div class="question-stage">${eyebrow(label(state))}<h1>${escape(data.prompt)}</h1><ol class="order-solution">${(data.solution ?? []).map((index, position) => `<li><span class="letter">${position + 1}</span><span>${escape(data.items[index])}</span><small>${escape(data.values![index])}</small></li>`).join('')}</ol>${scoreCards(state, (player) => {
        const result = data.results?.[player.id]
        return result == null ? 'No respondió' : `${result} de ${data.items.length} en su lugar`
      })}</div>`
    }
    case 'turbo': {
      if (phase === 'show') return center(`<h1>¡Prepárense!</h1><p>Alternen izquierda y derecha lo más rápido que puedan.</p><div class="turbo-hint">${icon('back')}${icon('arrow')}</div>`)
      return `<div class="turbo-stage">${lanes(state, data.counts)}${phase === 'reveal' ? scoreCards(state) : ''}</div>`
    }
  }
}

/** Actualiza la tele sin rehacer el DOM cuando solo cambian los contadores de Turbo. */
export function patchHost(root: HTMLElement, state: Snapshot) {
  const data = state.round?.data
  if (data?.kind !== 'turbo') return
  const best = Math.max(40, ...Object.values(data.counts))
  for (const lane of root.querySelectorAll<HTMLElement>('[data-lane]')) {
    const taps = data.counts[lane.dataset.lane!] ?? 0
    lane.querySelector<HTMLElement>('.lane-fill')!.style.width = `${Math.min(100, 100 * taps / best)}%`
    lane.querySelector<HTMLElement>('[data-count]')!.textContent = String(taps)
  }
}

// ——— Teléfono ———
function echoPad(disabled: boolean) {
  return `<div class="echo-pad">${[0, 1, 2, 3].map((kind) => `<button data-ui="echo" data-id="${kind}" aria-label="${SHAPE_NAMES[kind]}" ${disabled ? 'disabled' : ''}>${shape(kind)}</button>`).join('')}</div>`
}

export function playerStep(state: Snapshot): string {
  const round = state.round!
  const data = round.data!
  const phase = state.phase
  const me = localFor(state)
  const id = state.you.id!
  const done = state.you.answered
  switch (data.kind) {
    case 'clock': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>Meta: ${data.target} s</h1><p>Mira la tele. Cuando arranque el reloj, cuenta y toca.</p><button class="press-button" disabled>Espera…</button>`
      if (phase === 'play') return done ? sent('Toque registrado', 'Espera a los demás.') : `${eyebrow(label(state))}<h1>Meta: ${data.target} s</h1><p>Toca cuando creas que pasaron ${data.target} segundos.</p><button class="press-button" data-press="clock">${icon('clock')} ¡Ahora!</button>`
      const time = data.times?.[id]
      return revealCard(state, time == null ? 'No tocaste' : seconds(time), time == null ? '' : `La meta era ${data.target} s. Te ${time > data.target * 1000 ? 'pasaste' : 'faltaron'} ${Math.abs(time / 1000 - data.target).toFixed(2).replace('.', ',')} s.`)
    }
    case 'count': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>${COUNT_TELL[data.shape]}</h1><div class="big-figure">${shape(data.shape, TARGET_INK)}</div><p>De cualquier color. ¡Mira la tele!</p>`
      if (phase === 'play') {
        if (done) return sent(`Dijiste ${state.you.answer}`)
        const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => `<button data-ui="digit" data-id="${digit}">${digit}</button>`).join('')
        return `<h1>${COUNT_ASK[data.shape]}</h1><output class="digits" data-digits>${me.digits || '–'}</output>
          <div class="keypad">${digits}<button data-ui="backspace" aria-label="Borrar">${icon('back')}</button><button data-ui="digit" data-id="0">0</button><button class="is-send" data-ui="count-submit" aria-label="Enviar" ${me.digits ? '' : 'disabled'}>${icon('check')}</button></div>`
      }
      const guess = data.guesses?.[id]
      return revealCard(state, `Había ${data.answer}`, guess == null ? 'No respondiste.' : `Dijiste ${guess}.`)
    }
    case 'quiz': {
      const answer = state.you.answer as { pick: number } | undefined
      if (phase === 'play') return done ? sent(`Elegiste ${LETTERS[answer!.pick]}`, escape(data.options[answer!.pick])) : `${eyebrow(label(state))}<h1 class="question">${escape(data.question)}</h1>${choices(data.options.map((text, index) => ({ id: String(index), text })))}`
      const right = answer?.pick === data.correct
      return revealCard(state, answer === undefined ? 'Sin respuesta' : right ? '¡Correcto!' : 'Casi…', right ? '' : `Era ${LETTERS[data.correct!]}: ${escape(data.options[data.correct!])}`)
    }
    case 'majority': {
      const pick = state.you.answer as number | undefined
      if (phase === 'play') return done ? sent(`Elegiste ${escape(data.options[pick!])}`) : `${eyebrow(label(state))}<h1 class="question">${escape(data.question)}</h1>${choices(data.options.map((text, index) => ({ id: String(index), text })))}`
      const top = Math.max(...data.tally!)
      const leaders = data.options.filter((_, index) => data.tally![index] === top).map(escape)
      return revealCard(state, mine(state) ? '¡Con la mayoría!' : pick === undefined ? 'Sin respuesta' : 'Te fuiste por otro lado', top < 2 ? 'Nadie coincidió.' : `Lo más votado: ${new Intl.ListFormat('es', { type: 'disjunction' }).format(leaders)}.`)
    }
    case 'bluff': {
      if (data.stage === 'write') return done ? sent('Definición enviada', 'Espera a que todos terminen.') : `${eyebrow('Palabra rara')}<h1 class="rare-word">${escape(data.word)}</h1><p>Inventa una definición que parezca real.</p><label class="sr-only" for="bluff-text">Tu definición</label><textarea id="bluff-text" maxlength="90" rows="3" placeholder="Persona que…"></textarea><button class="btn btn-primary wide" data-ui="bluff-submit">Enviar definición ${icon('arrow')}</button>`
      const options = data.options ?? []
      if (phase === 'play') return done ? sent('Voto registrado') : `<h1 class="rare-word">${escape(data.word)}</h1><p>¿Cuál es la definición real?</p>${choices(options.map((option) => ({ id: option.id, text: option.text, disabled: option.id === data.own, note: option.id === data.own ? '(tuya)' : '' })), false)}`
      const real = options.find((option) => option.id === data.real)
      const fooled = data.own ? Object.values(data.votes ?? {}).filter((pick) => pick === data.own).length : 0
      const found = data.votes?.[id] === data.real
      return revealCard(state, found ? '¡La encontraste!' : data.matched?.includes(id) ? '¡Sabías la real!' : 'Te engañaron', `La real: «${escape(real?.text ?? '')}»${fooled ? ` · Engañaste a ${fooled}` : ''}`)
    }
    case 'echo': {
      if (phase === 'show') return `${eyebrow(label(state))}<h1>Memoriza</h1><p>Mira la secuencia en la tele.</p>${echoPad(true)}`
      if (phase === 'play') {
        if (done) return sent('Secuencia enviada')
        const dots = Array.from({ length: data.length }, (_, index) => index < me.seq.length ? shape(me.seq[index]) : '<span class="dot"></span>').join('')
        return `<h1>Repite la secuencia</h1><div class="echo-dots" aria-label="${me.seq.length} de ${data.length}">${dots}</div>${echoPad(false)}<button class="text-button" data-ui="echo-undo" ${me.seq.length ? '' : 'disabled'}>${icon('undo')} Deshacer</button>`
      }
      const result = data.results?.[id]
      return revealCard(state, result == null ? 'Sin respuesta' : result === data.length ? '¡Completa!' : `${result} de ${data.length}`, `<span class="echo-row">${(data.sequence ?? []).map((kind) => shape(kind)).join('')}</span>`)
    }
    case 'order': {
      if (phase === 'play') {
        if (done) return sent('Orden enviado')
        const complete = me.order.length === data.items.length
        return `${eyebrow(label(state))}<h1 class="question">${escape(data.prompt)}</h1><p>Toca en orden. Toca otra vez para quitar.</p>
          <div class="order-list">${data.items.map((item, index) => {
            const position = me.order.indexOf(index)
            return `<button data-ui="order-pick" data-id="${index}" aria-pressed="${position >= 0}"><span class="letter">${position >= 0 ? position + 1 : ''}</span><span>${escape(item)}</span></button>`
          }).join('')}</div>
          <div class="button-row"><button class="btn btn-outline" data-ui="order-reset" ${me.order.length ? '' : 'disabled'}>Reiniciar</button><button class="btn btn-primary" data-ui="order-submit" ${complete ? '' : 'disabled'}>Enviar orden</button></div>`
      }
      const result = data.results?.[id]
      return revealCard(state, result == null ? 'Sin respuesta' : `${result} de ${data.items.length} en su lugar`, `<ol class="mini-order">${(data.solution ?? []).map((index) => `<li>${escape(data.items[index])} <small>${escape(data.values![index])}</small></li>`).join('')}</ol>`)
    }
    case 'turbo': {
      if (phase === 'show') return `<h1>¡Prepárate!</h1><p>Alterna izquierda y derecha.</p><div class="turbo-pad"><button disabled aria-label="Izquierda">${icon('back')}</button><button disabled aria-label="Derecha">${icon('arrow')}</button></div>`
      if (phase === 'play') return `<p class="eyebrow">Alterna izquierda y derecha</p><strong class="turbo-count" data-turbo-count>${me.taps}</strong><div class="turbo-pad"><button data-press="turbo" data-id="0" aria-label="Izquierda">${icon('back')}</button><button data-press="turbo" data-id="1" aria-label="Derecha">${icon('arrow')}</button></div>`
      return revealCard(state, `${data.counts[id] ?? 0} toques`, 'Puntos según el récord de la ronda.')
    }
  }
}

/** La pantalla del teléfono solo se rehace cuando cambia el paso o la propia respuesta. */
export function playerFrame(state: Snapshot) {
  const round = state.round!
  const watchAnswer = state.phase === 'play' && round.data?.kind !== 'turbo'
  return `step:${round.id}:${state.phase}:${round.step}:${watchAnswer ? state.you.answered : ''}`
}

/** Acciones locales del teléfono. Devuelve true si hay que volver a pintar. */
export function handleUi(action: string, value: string | undefined, state: Snapshot, submit: Submit, root: HTMLElement): boolean {
  if (state.phase !== 'play' || state.you.answered || !state.round?.data) return false
  const me = localFor(state)
  const data = state.round.data
  switch (action) {
    case 'digit': me.digits = String(Number(`${me.digits}${value}`.slice(-2))); return true
    case 'backspace': me.digits = me.digits.slice(0, -1); return true
    case 'count-submit': if (me.digits) submit(Number(me.digits)); return false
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
    case 'bluff-submit': {
      const text = root.querySelector<HTMLTextAreaElement>('#bluff-text')?.value.trim() ?? ''
      if ([...text].length >= 3) submit(text)
      return false
    }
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
    const counter = root.querySelector('[data-turbo-count]')
    if (counter) counter.textContent = String(me.taps)
  }
}

/** Se llama cada 100 ms: animaciones de la tele y envío agrupado de los toques de Turbo. */
export function tick(state: Snapshot | null, root: HTMLElement, submit: Submit, serverNow: number) {
  const stopwatch = root.querySelector<HTMLElement>('[data-stopwatch]')
  if (stopwatch) {
    const elapsed = serverNow - Number(stopwatch.dataset.stopwatch)
    const text = elapsed < 1500 ? (Math.max(0, elapsed) / 1000).toFixed(1).replace('.', ',') : '¿?'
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
      screen.innerHTML = visible ? shape(sequence[index], undefined, SHAPE_NAMES[sequence[index]]) : ''
      const progress = root.querySelector('[data-echo-progress]')
      if (progress && elapsed >= 0) progress.textContent = `${Math.min(sequence.length, index + 1)} de ${sequence.length}`
    }
  }
  if (state?.you.role === 'player' && state.phase === 'play' && state.round?.data?.kind === 'turbo') {
    const me = localFor(state)
    const closing = serverNow > state.round.endsAt! - 450
    if (me.taps > me.sent && (closing || serverNow - me.lastSend > 250) && serverNow < state.round.endsAt! - 150 && submit(me.taps)) {
      me.sent = me.taps
      me.lastSend = serverNow
    }
  }
}

export const hideTimer = (state: Snapshot) => state.phase === 'play' && state.round?.data?.kind === 'clock'
