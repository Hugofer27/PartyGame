export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))

/** Pregunta relámpago. La primera opción es la correcta; el servidor las baraja. */
export const QUIZ: [question: string, correct: string, ...wrong: string[]][] = [
  ['¿Cuál es el planeta más grande del sistema solar?', 'Júpiter', 'Saturno', 'Neptuno', 'La Tierra'],
  ['¿Cuántos lados tiene un hexágono?', '6', '5', '7', '8'],
  ['¿Qué gas absorben las plantas para hacer la fotosíntesis?', 'Dióxido de carbono', 'Oxígeno', 'Nitrógeno', 'Helio'],
  ['¿En qué continente está Egipto?', 'África', 'Asia', 'Europa', 'Oceanía'],
  ['¿Cuál es el océano más grande?', 'Pacífico', 'Atlántico', 'Índico', 'Ártico'],
  ['¿Quién pintó la Mona Lisa?', 'Leonardo da Vinci', 'Miguel Ángel', 'Rafael', 'Botticelli'],
  ['¿Cuál es el símbolo químico del oro?', 'Au', 'Ag', 'Or', 'Go'],
  ['¿Cuántos jugadores por equipo hay en la cancha en un partido de fútbol?', '11', '9', '10', '12'],
  ['¿Cuál es el animal más grande que existe?', 'Ballena azul', 'Elefante africano', 'Tiburón ballena', 'Jirafa'],
  ['¿Cuál es la capital de Japón?', 'Tokio', 'Kioto', 'Osaka', 'Seúl'],
  ['¿Cuántos huesos tiene una persona adulta?', '206', '186', '226', '306'],
  ['¿Cuántas teclas tiene un piano estándar?', '88', '76', '92', '100'],
  ['¿Cuál es el país más grande del mundo por superficie?', 'Rusia', 'Canadá', 'China', 'Estados Unidos'],
  ['¿En qué año llegó el ser humano a la Luna?', '1969', '1959', '1972', '1981'],
  ['¿Qué idioma tiene más hablantes nativos?', 'Chino mandarín', 'Español', 'Inglés', 'Hindi'],
  ['¿Qué río atraviesa Londres?', 'Támesis', 'Sena', 'Danubio', 'Rin'],
  ['¿Cuántos corazones tiene un pulpo?', '3', '1', '2', '8'],
  ['¿Cuál es el hueso más largo del cuerpo humano?', 'Fémur', 'Tibia', 'Húmero', 'Peroné'],
  ['¿Qué planeta es conocido como el planeta rojo?', 'Marte', 'Venus', 'Mercurio', 'Júpiter'],
  ['¿En qué país está Machu Picchu?', 'Perú', 'Bolivia', 'Ecuador', 'Chile'],
  ['¿Cuál es el elemento más abundante en el universo?', 'Hidrógeno', 'Helio', 'Oxígeno', 'Carbono'],
  ['¿Quién escribió «Cien años de soledad»?', 'Gabriel García Márquez', 'Mario Vargas Llosa', 'Julio Cortázar', 'Pablo Neruda'],
  ['¿Cuántos minutos tiene un día?', '1440', '1240', '1340', '1540'],
  ['¿Cuál es el animal terrestre más rápido?', 'Guepardo', 'León', 'Caballo', 'Gacela'],
  ['¿Qué vitamina produce la piel con la luz del sol?', 'Vitamina D', 'Vitamina A', 'Vitamina C', 'Vitamina B12'],
  ['¿Cuál es la montaña más alta sobre el nivel del mar?', 'Everest', 'K2', 'Aconcagua', 'Kilimanjaro'],
  ['¿Cuál es la capital de Australia?', 'Canberra', 'Sídney', 'Melbourne', 'Perth'],
  ['¿En qué país nacieron los Juegos Olímpicos de la Antigüedad?', 'Grecia', 'Italia', 'Egipto', 'Turquía'],
  ['¿Cuál es el órgano más grande del cuerpo humano?', 'La piel', 'El hígado', 'Los pulmones', 'El intestino'],
  ['¿Cuál es la moneda de Japón?', 'Yen', 'Won', 'Yuan', 'Rupia'],
  ['¿Quién propuso la teoría de la relatividad?', 'Albert Einstein', 'Isaac Newton', 'Galileo Galilei', 'Nikola Tesla'],
  ['¿Cuántos días tiene un año bisiesto?', '366', '365', '364', '367'],
  ['¿Qué instrumento mide la presión atmosférica?', 'Barómetro', 'Termómetro', 'Higrómetro', 'Sismógrafo'],
  ['¿Cuál es el desierto cálido más grande del mundo?', 'Sahara', 'Atacama', 'Gobi', 'Kalahari'],
]

/** La mayoría manda: preguntas de opinión, sin respuesta correcta. */
export const MAJORITY: [question: string, ...options: string[]][] = [
  ['¿Pizza con piña?', 'Sí, por favor', 'Jamás'],
  ['¿Qué superpoder elegirías?', 'Volar', 'Ser invisible', 'Leer mentes'],
  ['¿Vacaciones en la playa o en la montaña?', 'Playa', 'Montaña'],
  ['¿Perros o gatos?', 'Perros', 'Gatos'],
  ['¿Desayuno dulce o salado?', 'Dulce', 'Salado'],
  ['¿Madrugar o trasnochar?', 'Madrugar', 'Trasnochar'],
  ['Te regalan un día libre sorpresa. ¿Qué haces?', 'Dormir', 'Salir con amigos', 'Maratón de series'],
  ['¿Cómo te comes una galleta?', 'De un bocado', 'A mordiscos', 'Remojada en leche'],
  ['¿Viajar al pasado o al futuro?', 'Al pasado', 'Al futuro'],
  ['¿Qué es peor?', 'Calcetines mojados', 'Arena en la ropa', 'Un pelo en la comida'],
  ['¿Cómo duermes mejor?', 'Boca arriba', 'De lado', 'Boca abajo'],
  ['¿Te bañas de mañana o de noche?', 'De mañana', 'De noche'],
  ['¿Cómo prefieres que te contacten?', 'Llamada', 'Audio', 'Mensaje de texto'],
  ['¿Película en casa o en el cine?', 'En casa', 'En el cine'],
  ['¿Qué mascota exótica tendrías?', 'Perezoso', 'Pingüino', 'Capibara'],
  ['¿Papas fritas con qué?', 'Cátsup', 'Mayonesa', 'Nada'],
  ['¿Tacos o hamburguesa?', 'Tacos', 'Hamburguesa'],
  ['¿Qué te cuesta más?', 'Un día sin celular', 'Una semana sin azúcar'],
  ['En una fiesta tú eres quien…', 'Baila', 'Platica', 'Cuida la comida'],
  ['¿Frío o calor?', 'Frío', 'Calor'],
  ['¿Música mientras trabajas?', 'Siempre', 'Nunca', 'Depende'],
  ['¿Cuál es la mejor parte del pastel?', 'El betún', 'El pan', 'El relleno'],
]

/** Palabra rara: palabras poco usadas del español con su definición real. */
export const RARE_WORDS: [word: string, definition: string][] = [
  ['Gaznápiro', 'Persona simplona, torpe y que se queda embobada con cualquier cosa.'],
  ['Zascandil', 'Persona inquieta y enredadora que va de un lado a otro sin hacer nada útil.'],
  ['Cuchipanda', 'Comida que comparten varias personas entre risas y alegría.'],
  ['Batiburrillo', 'Mezcla desordenada de cosas que no tienen relación entre sí.'],
  ['Mequetrefe', 'Persona entrometida, bulliciosa y de poco provecho.'],
  ['Perendengue', 'Adorno de poco valor; también, un arete.'],
  ['Soponcio', 'Desmayo o congoja repentina.'],
  ['Barrunto', 'Sospecha o presentimiento de que algo va a pasar.'],
  ['Fámulo', 'Criado o sirviente.'],
  ['Morrocotudo', 'De mucha importancia, tamaño o dificultad.'],
  ['Lechuguino', 'Joven que se arregla mucho y presume de elegante.'],
  ['Zarandajas', 'Cosas menudas, sin valor o de poca importancia.'],
  ['Pelagatos', 'Persona sin posición social ni económica.'],
  ['Ataraxia', 'Estado de calma total del ánimo, sin preocupaciones.'],
  ['Abuhado', 'Hinchado o abotagado.'],
  ['Pandiculación', 'Acción de estirarse a la vez que se bosteza, como al despertar.'],
  ['Bonhomía', 'Afabilidad, sencillez y bondad en el carácter.'],
  ['Gualdrapa', 'Cobertura larga que cubre y adorna las ancas de un caballo.'],
  ['Chafarrinón', 'Mancha o borrón que afea una cosa.'],
  ['Arrebol', 'Color rojo de las nubes cuando las ilumina el sol.'],
  ['Ósculo', 'Beso.'],
  ['Tiquismiquis', 'Persona que se fija demasiado en detalles sin importancia.'],
  ['Petricor', 'Olor que deja la lluvia al caer sobre la tierra seca.'],
  ['Bigardo', 'Persona alta y corpulenta.'],
]

/** Ponlo en orden: cada lista ya viene en el orden correcto, con el dato que se revela. */
export const ORDER_SETS: [prompt: string, ...items: [label: string, value: string][]][] = [
  ['Del invento más antiguo al más reciente', ['Imprenta de Gutenberg', 'c. 1440'], ['Teléfono', '1876'], ['Avión de los hermanos Wright', '1903'], ['Teléfono celular', '1973']],
  ['Del planeta más grande al más pequeño', ['Júpiter', '≈ 143 000 km'], ['Neptuno', '≈ 49 500 km'], ['La Tierra', '≈ 12 700 km'], ['Marte', '≈ 6 800 km']],
  ['Del animal más pesado al más ligero', ['Ballena azul', 'hasta 150 t'], ['Elefante africano', 'hasta 6 t'], ['Caballo', '≈ 500 kg'], ['Gallina', '≈ 2 kg']],
  ['Del país con más habitantes al que tiene menos', ['India', '≈ 1440 millones'], ['Estados Unidos', '≈ 340 millones'], ['México', '≈ 130 millones'], ['España', '≈ 48 millones']],
  ['De la construcción más alta a la más baja', ['Burj Khalifa', '828 m'], ['Torre Eiffel', '330 m'], ['Gran Pirámide de Guiza', '≈ 139 m'], ['Torre del Big Ben', '96 m']],
  ['Del suceso más antiguo al más reciente', ['Pirámides de Guiza', '≈ 2560 a. C.'], ['Caída de Roma de Occidente', '476'], ['Colón llega a América', '1492'], ['Llegada a la Luna', '1969']],
  ['De lo que salió primero a lo que salió después', ['Google', '1998'], ['YouTube', '2005'], ['iPhone', '2007'], ['WhatsApp', '2009']],
  ['De lo más pequeño a lo más grande', ['Átomo', '≈ 0,1 nm'], ['Glóbulo rojo', '≈ 7 µm'], ['Hormiga', '≈ 5 mm'], ['Elefante', '≈ 3 m de alto']],
  ['De lo más caliente a lo más frío', ['Superficie del Sol', '≈ 5500 °C'], ['Lava', '≈ 1100 °C'], ['Agua hirviendo', '100 °C'], ['Hielo', '0 °C']],
  ['Del más rápido al más lento', ['Guepardo', '≈ 110 km/h'], ['Caballo', '≈ 70 km/h'], ['Usain Bolt', '≈ 44 km/h'], ['Tortuga terrestre', '< 1 km/h']],
  ['Del suceso más antiguo al más reciente', ['Fundación de Tenochtitlan', '1325'], ['Inicio de la Independencia de México', '1810'], ['Inicio de la Revolución mexicana', '1910'], ['Juegos Olímpicos de México', '1968']],
]
