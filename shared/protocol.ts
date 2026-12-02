export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 8
export const ROOM_CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/
export const INK = ['#211b37', '#6546da', '#e43e65', '#197862', '#d36717', '#2064b3'] as const
export const STROKE_LIMIT = 64
export const POINT_LIMIT = 2000
export const PARTY_ROUNDS = 5
export const LIVE_COUNTDOWN_MS = 3_000
export const LIVE_GRACE_MS = 4_000
export const SHAPES = ['círculos', 'triángulos', 'cuadrados', 'estrellas'] as const
/** Eco: pausa inicial y duración de cada figura en la tele. */
export const ECHO_LEAD_MS = 900
export const ECHO_BEAT_MS = 750
export const BRINDIS_COUNT_TARGET = 12
export const BRINDIS_COUNT_WINDOW_MS = 350
export const BRINDIS_COUNT_COOLDOWN_MS = 1_100
export const BRINDIS_PASS_MS = 450
export const BRINDIS_RUSH_MS = 4_000
export const bankValue = (elapsed: number) => Math.min(33, 1 + Math.floor(Math.max(0, elapsed) / 260))

/**
 * `classic`: reglas propias en server/game.ts.
 * `step`: pasos con fases show → play → reveal (server/minigames.ts).
 * `live`: la tele simula la acción en tiempo real y el teléfono manda el joystick.
 */
export type GameMode = 'classic' | 'step' | 'live'
type GameInfo = { name: string; label: string; minPlayers: number; mode: GameMode; rule: string; duration?: number }

export const GAMES = {
  draw: { name: 'Dibujo a ciegas', label: 'Dibujo', minPlayers: 2, mode: 'classic', rule: 'Dibuja la consigna de tu teléfono. La tele revela los dibujos y luego todos votan por su favorito.' },
  spy: { name: 'El infiltrado', label: 'Deducción', minPlayers: 3, mode: 'classic', rule: 'Cada quien da una pista en voz alta sin decir su palabra. Una persona tiene una palabra distinta. Voten para encontrarla.' },
  trap: { name: 'La trampa del botón', label: 'Reacción', minPlayers: 2, mode: 'classic', rule: 'Toca cuando aparezca un animal con alas. Un acierto suma y un toque en falso resta. La velocidad no desempata.' },
  clock: { name: 'Reloj interno', label: 'Tiempo', minPlayers: 2, mode: 'step', rule: 'La tele pide un número de segundos. Cuando arranque el reloj, cuenta en tu cabeza y toca justo a tiempo. El reloj se esconde enseguida.' },
  count: { name: 'Vistazo', label: 'Percepción', minPlayers: 2, mode: 'step', rule: 'La tele muestra un montón de figuras por unos segundos. Cuenta las que te pidan y escribe el número en tu teléfono.' },
  quiz: { name: 'Pregunta relámpago', label: 'Cultura', minPlayers: 2, mode: 'step', rule: 'Cinco preguntas con cuatro opciones. Acertar suma y responder rápido suma más.' },
  majority: { name: 'La mayoría manda', label: 'Social', minPlayers: 3, mode: 'step', rule: 'No hay respuestas correctas. Elige lo que crees que elegirá el grupo. Si coincides con la opción más votada, sumas.' },
  bluff: { name: 'Palabra rara', label: 'Ingenio', minPlayers: 3, mode: 'step', rule: 'Inventa una definición creíble para una palabra rara. Luego busca la real entre todas. Sumas si la encuentras y por cada persona que caiga en la tuya.' },
  echo: { name: 'Eco', label: 'Memoria', minPlayers: 2, mode: 'step', rule: 'Mira la secuencia de figuras en la tele y repítela en tu teléfono. Cada nivel es más largo.' },
  order: { name: 'Ponlo en orden', label: 'Orden', minPlayers: 2, mode: 'step', rule: 'Toca las cuatro opciones en el orden que pide la tele. Cada posición correcta suma y el orden perfecto da un bono.' },
  turbo: { name: 'Turbo', label: 'Velocidad', minPlayers: 2, mode: 'step', rule: 'Alterna los botones izquierdo y derecho lo más rápido que puedas. Tocar dos veces el mismo lado no cuenta.' },
  sumo: { name: 'A empujones', label: 'Acción', minPlayers: 2, mode: 'live', duration: 45_000, rule: 'Mueve tu ficha con el joystick y saca a los demás de la pista. El botón da un empujón. Sacar a alguien suma y caerte resta.' },
  paint: { name: 'Pintarrajo', label: 'Acción', minPlayers: 2, mode: 'live', duration: 40_000, rule: 'Recorre la pista con el joystick para pintarla de tu color. Puedes pintar encima de los demás. El botón da un acelerón.' },
  tag: { name: 'La mancha', label: 'Persecución', minPlayers: 3, mode: 'live', duration: 45_000, rule: 'Huye de quien tiene la mancha. Pásala tocando a otra persona cuando la recibas. Usa el acelerón para escapar o alcanzar.' },
  hail: { name: 'Granizo', label: 'Esquiva', minPlayers: 2, mode: 'live', duration: 45_000, rule: 'Aléjate de las sombras antes de que caiga el granizo. Cada golpe te congela por un momento. Usa el acelerón para esquivar.' },
  tiles: { name: 'Baldosas', label: 'Supervivencia', minPlayers: 2, mode: 'live', duration: 50_000, rule: 'Las baldosas se agrietan al pisarlas y se caen enseguida. Salta por encima de los huecos y aguanta hasta el final.' },
  throne: { name: 'El trono', label: 'Territorio', minPlayers: 2, mode: 'live', duration: 48_000, rule: 'Suma tiempo cuando estés a solas dentro del círculo. Usa el empujón para ganar sitio. El círculo se mueve cada ocho segundos.' },
  chairs: { name: 'Silla libre', label: 'Reflejos', minPlayers: 3, mode: 'live', duration: 60_000, rule: 'Muévete con la luz verde. Cuando se ponga roja, corre a un cojín libre. Quien se quede sin sitio sale.' },
  basket: { name: 'Canasta', label: 'Recolección', minPlayers: 2, mode: 'live', duration: 45_000, rule: 'Mueve la canasta de lado a lado. Atrapa fruta, busca las doradas y esquiva las piedras. Usa el acelerón para llegar a tiempo.' },
  trail: { name: 'Estela', label: 'Supervivencia', minPlayers: 2, mode: 'live', duration: 55_000, rule: 'Avanzas sin parar. Gira para evitar las paredes y las estelas, incluida la tuya. Usa el salto para cruzar un rastro.' },
  fishing: { name: 'Anzuelo', label: 'Precisión', minPlayers: 2, mode: 'live', duration: 45_000, rule: 'Lleva el bote sobre la sombra de un pez y lanza el anzuelo. Si el pez sigue debajo, lo capturas. Los grandes valen más.' },
  goal: { name: 'Portería propia', label: 'Deporte', minPlayers: 2, mode: 'live', duration: 50_000, rule: 'Defiende tu arco y patea la pelota hacia los demás. Sumas por el último toque antes de un gol y pierdes un punto si entra en tu portería.' },
  dodge: { name: 'Quemados', label: 'Puntería', minPlayers: 2, mode: 'live', duration: 45_000, rule: 'Recoge una pelota, apunta con el joystick y lánzala. Sumas por acertar y pierdes puntos si te queman.' },
  higher: { name: '¿Más o menos?', label: 'Cultura', minPlayers: 2, mode: 'step', rule: 'Compara los dos datos que muestra la tele. Adivina si el segundo número es mayor o menor. Acertar los seis da un bono.' },
  estimate: { name: 'Al tanteo', label: 'Estimación', minPlayers: 2, mode: 'step', rule: 'Escribe tu estimación en el teléfono. Cuanto más te acerques a la respuesta, más puntos sumas.' },
  bank: { name: 'Me planto', label: 'Riesgo', minPlayers: 2, mode: 'step', rule: 'El contador sube hasta que se rompe. Toca «Me planto» para guardar tus puntos. Si se rompe antes, sacas cero en esa manga.' },
  hot: { name: 'Fantasma caliente', label: 'Pases', minPlayers: 3, mode: 'step', rule: 'Retén al fantasma para sumar puntos y pásalo a tiempo. Si estalla contigo, pierdes tus puntos de esa manga.' },
  cursed: { name: 'Cuenta maldita', label: 'Coordinación', minPlayers: 3, mode: 'step', rule: 'Toca para contar hasta 12. Si dos tocan casi a la vez, ambos pierden un punto. Cada toque limpio suma uno y cerrar la cuenta da un bono.' },
} as const satisfies Record<string, GameInfo>

export type Game = keyof typeof GAMES
export type Playlist = 'party' | 'custom' | Game
export type MatchMode = 'classic' | 'brindis'
export const BOT_LEVELS = ['easy', 'normal', 'hard'] as const
export type BotLevel = typeof BOT_LEVELS[number]
export const BRINDIS_EXCLUSIVES: readonly Game[] = ['bank', 'hot', 'cursed']
export const GAME_KEYS = (Object.keys(GAMES) as Game[]).filter((game) => !BRINDIS_EXCLUSIVES.includes(game))
const BRINDIS_GAMES: readonly Game[] = ['sumo', 'hail', 'tiles', 'turbo', 'trap', 'tag', 'chairs', 'majority', ...BRINDIS_EXCLUSIVES]
export const modeGames = (mode: MatchMode) => mode === 'brindis' ? BRINDIS_GAMES : GAME_KEYS
export const gameMode = (game: Game): GameMode => GAMES[game].mode
export const liveDuration = (game: Game) => (GAMES[game] as GameInfo).duration ?? 0

export const minimumPlayers = (playlist: Playlist, selection: Game[] = []) => playlist === 'party' ? MIN_PLAYERS
  : playlist === 'custom' ? Math.max(MIN_PLAYERS, ...selection.map((game) => GAMES[game].minPlayers))
    : GAMES[playlist].minPlayers

/** Ropero del fantasma: el índice 0 de cada lista es "sin nada". */
export const HATS = ['Sin gorro', 'Fiesta', 'Copa', 'Corona', 'Lana', 'Bruja', 'Gorra', 'Moño', 'Flor', 'Vikingo', 'Chef', 'Hélice', 'Aureola'] as const
export const EXTRAS = ['Nada', 'Lentes', 'Lentes oscuros', 'Bigote', 'Corbatín', 'Bufanda', 'Monóculo', 'Antifaz'] as const
export type Look = { hat: number; extra: number }

export type Phase = 'lobby' | 'intro' | 'draw' | 'clues' | 'trap' | 'vote' | 'show' | 'play' | 'reveal' | 'live' | 'result' | 'whoVote' | 'whoReveal' | 'finished'
export type Role = 'host' | 'player'
export type Point = [number, number]
export type Stroke = { color: number; points: Point[] }
export type Drawing = { playerId: string; strokes: Stroke[] }
export type PlayerView = { id: string; name: string; color: number; score: number; online: boolean; ready: boolean; bot?: BotLevel } & Look
export type Session = { code: string; token: string; role: Role }

/** Figura de Vistazo: posición 0–1000, figura y color. */
export type Figure = [x: number, y: number, shape: number, color: number]

export type StepData =
  | { kind: 'clock'; target: number; times?: Record<string, number | null> }
  | { kind: 'count'; shape: number; figures?: Figure[]; answer?: number; guesses?: Record<string, number | null> }
  | { kind: 'quiz'; question: string; options: string[]; correct?: number; picks?: Record<string, number | null> }
  | { kind: 'majority'; question: string; options: string[]; tally?: number[]; picks?: Record<string, number | null> }
  | { kind: 'bluff'; stage: 'write' | 'vote'; word: string; options?: { id: string; text: string }[]; own?: string; real?: string; authors?: Record<string, string[]>; votes?: Record<string, string>; matched?: string[] }
  | { kind: 'echo'; length: number; sequence?: number[]; results?: Record<string, number | null> }
  | { kind: 'order'; prompt: string; items: string[]; solution?: number[]; values?: string[]; results?: Record<string, number | null> }
  | { kind: 'turbo'; counts: Record<string, number> }
  | { kind: 'higher'; metric: string; first: string; second: string; firstValue: number; secondValue?: number; correct?: 0 | 1; picks?: Record<string, number | null> }
  | { kind: 'estimate'; question: string; answer?: number; guesses?: Record<string, number | null> }
  | { kind: 'bank'; banked: Record<string, number> }
  | { kind: 'hot'; holder?: string; heldSince: number }
  | { kind: 'cursed'; count: number; collision?: [string, string]; closer?: string }

export type BrindisResult = { kind: 'tie' | 'none' } | { kind: 'invite' | 'passed'; playerId: string }

export type WhoView = {
  question: { es: string; en: string }
  candidates: string[]
  answered: number
  ownVote?: string
  tally?: Record<string, number>
}

export type RoundView = {
  id: string
  game: Game
  number: number
  total: number
  endsAt: number | null
  startedAt?: number
  pausedAt?: number
  prompt?: string
  drawingCount?: number
  drawings?: Drawing[]
  clueOrder?: string[]
  botClues?: Record<string, string>
  cue?: { id: number; label: string; total: number }
  voteCount?: number
  eligible?: number
  step?: number
  steps?: number
  data?: StepData
  answered?: number
  expected?: number
  stepPoints?: Record<string, number>
  who?: WhoView
  result?: { points: Record<string, number>; votes?: Record<string, number>; spyId?: string; words?: string[]; trapStats?: Record<string, { hits: number; misses: number }>; brindis?: BrindisResult }
}

export type Snapshot = {
  type: 'state'
  serverTime: number
  code: string
  phase: Phase
  playlist: Playlist
  matchMode: MatchMode
  selection?: Game[]
  botDifficulty?: BotLevel
  captainId?: string
  players: PlayerView[]
  round: RoundView | null
  you: { role: Role; id?: string; canLead: boolean; word?: string; submitted?: boolean; voted?: string; tapped?: boolean; answered?: boolean; answer?: unknown }
}

export type LiveInput = { type: 'input'; x: number; y: number; b: number }

export type Action =
  | { type: 'start' | 'again' | 'lobby' }
  | { type: 'pause'; roundId: string; paused: boolean }
  | { type: 'selection'; games: Game[] }
  | { type: 'bots'; count: number; difficulty: BotLevel }
  | { type: 'ready'; ready: boolean }
  | ({ type: 'look' } & Look)
  | { type: 'playlist'; playlist: Playlist }
  | { type: 'matchMode'; mode: MatchMode }
  | { type: 'passBrindis'; roundId: string }
  | { type: 'remove'; playerId: string }
  | { type: 'launch' | 'skip' | 'next'; roundId: string }
  | { type: 'draw'; roundId: string; strokes: Stroke[] }
  | { type: 'vote'; roundId: string; playerId: string }
  | { type: 'whoVote'; roundId: string; playerId: string }
  | { type: 'tap'; roundId: string; cueId: number }
  | { type: 'answer'; roundId: string; step: number; value: unknown }
  | { type: 'liveResult'; roundId: string; points: Record<string, number> }
  | LiveInput

export type Message =
  | Snapshot
  | { type: 'error'; message: string; fatal?: boolean }
  | { type: 'input'; id: string; x: number; y: number; b: number }
