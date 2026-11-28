import { GAMES, type Game } from '../shared/protocol.ts'
import { language } from './i18n.ts'

const ENGLISH_GAMES: Record<Game, { name: string; label: string; rule: string }> = {
  draw: { name: 'Blind Drawing', label: 'Drawing', rule: 'Draw the prompt on your phone. The TV reveals the drawings, then everyone votes for their favorite.' },
  spy: { name: 'The Infiltrator', label: 'Deduction', rule: 'Take turns giving a clue without saying your word. One player has a different word. Vote to find them.' },
  trap: { name: 'Button Trap', label: 'Reaction', rule: 'Tap when an animal with wings appears. Correct taps add to your score and false taps subtract from it. Speed does not break ties.' },
  clock: { name: 'Inner Clock', label: 'Timing', rule: 'The TV gives you a time in seconds. Count in your head once the clock starts and tap at the right moment. The clock is hidden soon after it starts.' },
  count: { name: 'Quick Glance', label: 'Perception', rule: 'The TV shows a field of shapes for a few seconds. Count the requested shape and enter the number on your phone.' },
  quiz: { name: 'Lightning Trivia', label: 'Trivia', rule: 'Five questions with four choices each. Correct answers score points, and faster answers earn more.' },
  majority: { name: 'Majority Rules', label: 'Social', rule: 'Guess what the group will pick. Match the most popular option to score points.' },
  bluff: { name: 'Rare Word', label: 'Bluffing', rule: 'Invent a believable definition for a rare word, then find the real one. Score for guessing right and for each person who picks your bluff.' },
  echo: { name: 'Echo', label: 'Memory', rule: 'Watch the sequence of shapes on the TV and repeat it on your phone. It gets longer each level.' },
  order: { name: 'Put It in Order', label: 'Ordering', rule: 'Tap the four items in the order shown on the TV. Each correct position scores, with a bonus for a perfect order.' },
  turbo: { name: 'Turbo', label: 'Speed', rule: 'Alternate the left and right buttons as fast as you can. Tapping the same side twice will not count.' },
  sumo: { name: 'Shove Off', label: 'Action', rule: 'Use the joystick to move and knock other players off the platform. Tap the boost button to shove. You gain points for knockouts and lose points for falling.' },
  paint: { name: 'Paint Party', label: 'Action', rule: 'Move with the joystick to paint the board in your color. You can paint over other players’ tiles. Tap the button for a boost.' },
}

export const gameCopy = (game: Game) => language() === 'en' ? ENGLISH_GAMES[game] : GAMES[game]

const ENGLISH_NOTICES = new Map(Object.entries({
  "No pudimos reservar un código. Intenta otra vez.": "Could not reserve a room code. Try again.",
  "Revisa el código de la sala.": "Check the room code.",
  "No encontramos esa dirección.": "That address was not found.",
  "Esta sala ya caducó.": "This room has expired.",
  "El anfitrión te quitó de la sala. Puedes volver a entrar.": "The host removed you from the room. You can rejoin.",
  "Código ocupado.": "That code is already in use.",
  "Esa sala no existe o ya caducó. Revisa el código.": "That room does not exist or has expired. Check the code.",
  "Escribe un apodo de 1 a 18 caracteres.": "Enter a nickname from 1 to 18 characters.",
  "Se requiere WebSocket.": "A WebSocket connection is required.",
  "Hay demasiadas conexiones abiertas para esta sala.": "Too many connections are open for this room.",
  "El mensaje es demasiado grande o tiene un formato inválido.": "The message is too large or has an invalid format.",
  "Acción inválida.": "Invalid action.",
  "Tu acceso a esta sala ya no es válido.": "Your access to this room is no longer valid.",
  "No pudimos leer tu tiempo.": "Could not read your time.",
  "Escribe un número del 0 al 99.": "Enter a number from 0 to 99.",
  "Elige una de las cuatro opciones.": "Choose one of the four options.",
  "Elige una de las opciones.": "Choose one of the options.",
  "Escribe una definición.": "Write a definition.",
  "Escribe una definición de 3 a 90 caracteres.": "Write a definition from 3 to 90 characters.",
  "Elige una de las definiciones.": "Choose one of the definitions.",
  "Esa definición es tuya. Elige otra.": "That definition is yours. Choose another one.",
  "Ordena las cuatro opciones.": "Put the four options in order.",
  "No pudimos leer tus toques.": "Could not read your taps.",
  "La partida ya empezó. Puedes entrar cuando vuelvan al lobby.": "The game has started. You can join when the group returns to the lobby.",
  "Esta sala ya tiene ocho jugadores.": "This room already has eight players.",
  "Ese apodo ya está en la sala. Prueba otro.": "That nickname is taken. Try another one.",
  "Selecciona al menos un minijuego.": "Select at least one minigame.",
  "Espera a los jugadores desconectados o quítalos del lobby.": "Wait for offline players or remove them from the lobby.",
  "La partida está en pausa.": "The game is paused.",
  "Ese accesorio no existe.": "That accessory does not exist.",
  "Resultado inválido.": "Invalid result.",
  "Elige un minijuego disponible.": "Choose an available minigame.",
  "Elige minijuegos disponibles.": "Choose available minigames.",
  "Revisa la cantidad y la dificultad de los bots.": "Check the number and difficulty of the bots.",
  "Ese jugador ya salió.": "That player has already left.",
  "Solo la pantalla grande puede quitar a un jugador conectado.": "Only the TV can remove a connected player.",
  "Ya enviaste tu dibujo.": "You already submitted your drawing.",
  "Haz al menos un trazo y respeta el límite del lienzo.": "Draw at least one stroke and stay within the canvas limit.",
  "Ya registramos tu voto.": "Your vote is already recorded.",
  "Elige otra opción para votar.": "Choose another option to vote for.",
  "Ya tocaste para este animal.": "You already tapped for this animal.",
  "Esa acción ya no está disponible.": "That action is no longer available.",
  "Ya registramos tu respuesta.": "Your answer is already recorded.",
  "Ya tocaste en este intento.": "You already tapped on this attempt.",
  "Ya enviaste un número.": "You already submitted a number.",
  "Ya elegiste una opción.": "You already chose an option.",
  "La secuencia no es válida.": "That sequence is invalid.",
  "No logramos conectar con el servidor. Intenta otra vez.": "Could not reach the server. Try again.",
  "El servidor de salas no está disponible en este momento.": "The room server is currently unavailable.",
  "La pantalla completa no está disponible aquí. Gira el teléfono para jugar en horizontal.": "Fullscreen is unavailable here. Turn your phone sideways to play.",
  "Puedes usar el modo de pantalla completa de tu navegador.": "You can use your browser’s fullscreen mode.",
  "Estamos volviendo a conectar. Intenta en un momento.": "Reconnecting. Try again in a moment.",
  "Enlace copiado.": "Link copied.",
  "Revisa el código de cinco caracteres que aparece en la tele.": "Check the five-character code shown on the TV."
}))

export function noticeCopy(message: string) {
  if (language() === 'es') return message
  const known = ENGLISH_NOTICES.get(message)
  if (known) return known
  const needed = message.match(/^Se necesitan (\d+) jugadores conectados para empezar\.$/)
  if (needed) return `At least ${needed[1]} connected players are needed to start.`
  const room = message.match(/^Comparte el código de sala ([A-Z0-9]+)\.$/)
  return room ? `Share room code ${room[1]}.` : message
}
