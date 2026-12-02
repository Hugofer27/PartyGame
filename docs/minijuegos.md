# Minijuegos de JuegoParty

Especificación de los 25 minijuegos clásicos y los tres exclusivos de Brindis. Describe reglas, entradas, puntuación y valores de ajuste. Los valores numéricos son hipótesis pendientes de validar con un grupo real.

## Promesa para el grupo

Una tele reúne a todos y cada teléfono es un control. Cada ronda se entiende en los 8 segundos de la intro y dura entre 1 y 2 minutos. Se alternan juegos de reflejos, de cabeza y de risa social, para que nadie domine todo el Party.

## Estructura común

- **Ronda**: intro (8 s, se lee la regla) → juego → resultado (10 s, marcador).
- **Puntos**: cada ronda reparte hasta **100 puntos por persona**. Así todos los minijuegos pesan lo mismo en el marcador.
- **Party rápido**: 5 minijuegos distintos al azar entre los que admiten al número de personas conectadas.
- **Entre rondas en Clásico**: con al menos dos personas conectadas, se elige una pregunta «¿Quién del grupo?» sin repetirla en la partida. Cada persona puede votar una vez, incluso por sí misma. La votación dura hasta 12 s, el recuento se ve durante 5 s y el marcador no cambia.
- **Juegos por pasos** (`step`): cada paso pasa por *show* (solo mira la tele), *play* (responden los teléfonos) y *reveal* (la tele explica quién sumó). Si toda la gente conectada ya respondió, el paso termina antes.
- **Juegos en vivo** (`live`): el teléfono es un joystick con un botón. La tele corre la física y al final reporta los puntos. El servidor acepta el resultado solo de la tele y lo limita a 0–100.

## Resumen

Los doce minijuegos nuevos se detallan en [Ideas de minijuegos](ideas-20-minijuegos.md#resumen).

| Juego | Tipo | Desde | Entrada en el teléfono | Decisión principal | Puntos por ronda |
| --- | --- | --- | --- | --- | --- |
| Dibujo a ciegas | clásico | 2 | Lienzo y voto | Qué dibujar y a quién votar | Votos recibidos |
| El infiltrado | clásico | 3 | Voto | Qué pista dar y a quién acusar | 100 al bando ganador |
| La trampa del botón | clásico | 2 | Botón | Tocar o contenerse | 25 por acierto neto |
| Reloj interno | pasos ×4 | 2 | Botón grande | Cuándo tocar sin ver el reloj | Hasta 25 por intento |
| Vistazo | pasos ×4 | 2 | Teclado numérico | Cuántas figuras había | 25 / 15 / 8 |
| Pregunta relámpago | pasos ×5 | 2 | 4 opciones | Responder rápido o asegurar | Hasta 20 por pregunta |
| La mayoría manda | pasos ×5 | 3 | 2–3 opciones | Qué elegirá el grupo | 20 por coincidir |
| Palabra rara | pasos ×2 | 3 | Texto y voto | Qué definición engaña mejor | 50 + 25 por engaño |
| Eco | pasos ×4 | 2 | 4 figuras | Recordar la secuencia | Hasta 25 por nivel |
| Ponlo en orden | pasos ×4 | 2 | Tocar en orden | Qué va primero | 5 por posición + 5 |
| Turbo | pasos ×1 | 2 | Dos botones | Alternar sin fallar | Relativo al récord |
| A empujones | en vivo | 2 | Joystick + empujón | Atacar o cuidar el borde | Relativo al mejor balance |
| Pintarrajo | en vivo | 2 | Joystick + acelerón | Dónde pintar y a quién tapar | Relativo a quien más pinta |

## Juegos por pasos

### Reloj interno

- **Regla**: la tele pide entre 4 y 10 segundos. El cronómetro se muestra 1,5 s y luego se oculta. Cada persona toca una vez.
- **Medición**: el teléfono calcula el tiempo con el reloj del servidor. El servidor lo acepta hasta 300 ms por encima de su propia medición.
- **Puntos**: `max(0, 25 − 12,5 × error en segundos)`. Un error de 0,2 s da 23 puntos; un error de 2 s, 0.
- **Ajuste**: 4 intentos de 4 a 10 s. Duración de *play*: meta + 4 s.
- **Por observar**: si la latencia de red se nota en la tabla y si 1,5 s de cronómetro visible basta para sincronizar el ritmo.

### Vistazo

- **Regla**: la tele muestra entre 22 y 34 figuras durante 4,5 s (−0,4 s por paso). Se cuenta una figura de cualquier color.
- **Puntos**: exacto 25, a uno 15, a dos 8.
- **Por observar**: si se confunde forma con color (la figura pedida se muestra en tono neutro para evitarlo).

### Pregunta relámpago

- **Regla**: 5 preguntas de 4 opciones, 12 s cada una.
- **Puntos**: acierto 12 + hasta 8 por rapidez (lineal sobre los 12 s).
- **Contenido**: 34 preguntas de cultura general en `server/content.ts`. La primera opción es la correcta y el servidor baraja.

### La mayoría manda

- **Regla**: 5 preguntas de opinión. Se elige lo que se cree que elegirá el grupo.
- **Puntos**: 20 a quienes eligieron la opción más votada. Hay empate si varias opciones tienen el máximo. Si nadie coincide, nadie suma.
- **Desde 3**: con 2 personas la regla se reduce a "coincidir o no".

### Palabra rara

- **Regla**: 75 s para escribir una definición falsa de una palabra poco usada. Después, 30 s para votar la real entre todas. No se puede votar la propia.
- **Puntos**: 50 por encontrar la real, 25 por cada persona engañada, 50 si alguien escribe la definición real sin querer. Tope de 100.
- **Detalles**: las definiciones iguales se agrupan. Todas reciben mayúscula inicial y punto final, para que el formato no delate a las inventadas.

### Eco

- **Regla**: la tele muestra una secuencia de figuras (750 ms cada una). Se repite tocando las figuras del teléfono. Largos 4, 5, 6 y 7.
- **Puntos**: secuencia completa 25; si no, 3 por cada figura correcta desde el inicio.
- **Accesibilidad**: cada figura combina forma y color, así no depende solo del color.

### Ponlo en orden

- **Regla**: 4 listas de 4 elementos (fechas, tamaños, velocidades). Se tocan en orden y se envía.
- **Puntos**: 5 por posición correcta y 5 extra si el orden es perfecto.
- **Contenido**: 11 listas con su dato real, que se muestra en el reveal.

### Turbo

- **Regla**: 10 s alternando izquierda y derecha. Repetir lado no cuenta.
- **Puntos**: `100 × toques / récord de la ronda`.
- **Antitrampa**: el servidor limita a 15 toques por segundo transcurrido y nunca baja un conteo.

## Juegos en vivo

### A empujones

- **Regla**: pista circular. El joystick acelera la ficha y el botón da un empujón (enfriamiento 1,2 s). Quien sale de la pista reaparece a los 2 s, medio transparente durante 1,2 s.
- **Crédito**: si tocaste a alguien en los 3 s antes de su caída, la sacada es tuya.
- **Puntos**: balance = 2 × sacadas − caídas. El mejor balance recibe 100; el resto, proporcional con un margen de +1.
- **Por observar**: si las caídas solas (sin rival cerca) frustran a quien recién aprende.

### Pintarrajo

- **Regla**: cuadrícula de 40 × 22. La ficha pinta lo que pisa y puede pintar encima de otros colores. El botón da un acelerón.
- **Puntos**: `100 × casillas propias / casillas de quien más pintó`.

### Riesgos de los juegos en vivo

- La latencia del joystick depende de la red: va teléfono → servidor → tele sin guardar estado, pero no hay predicción.
- La física avanza con paso fijo de 1/60 s. Si la pestaña de la tele queda en segundo plano, un vigilante sigue avanzando la ronda y reporta los puntos.
- Si la tele se recarga a mitad de ronda, la simulación vuelve a empezar desde la posición inicial con el tiempo restante.

## Brindis

La tele y el teléfono de quien dirige la sala comparten la elección de modo. El catálogo de Brindis reúne A empujones, Granizo, Baldosas, Turbo, La trampa del botón, La mancha, Silla libre y La mayoría manda, además de los tres juegos de esta sección. Party rápido sortea cinco juegos distintos que admiten al grupo y reserva al menos un lugar para un exclusivo.

La intro dura seis segundos y la siguiente ronda empieza después del resultado. El último lugar se decide con los puntos de la ronda. Si queda una sola persona conectada en último lugar, puede dar un sorbo de su bebida o tocar «Paso». En caso de empate en último lugar se salta el brindis.

| Exclusivo | Jugadores | Regla y puntuación |
| --- | --- | --- |
| Me planto | 2–8 | Tres mangas. El contador suma un punto cada 260 ms hasta 33. La persona guarda el valor al tocar «Me planto». El contador se rompe en un momento aleatorio y quien siga jugando recibe cero en esa manga. |
| Fantasma caliente | 3–8 | Tres mangas. Quien tiene al fantasma elige a quién pasarlo. Se suma un punto por cada 210 ms que lo haya retenido antes de pasar, hasta 33 por manga. Quien lo tenga cuando estalle pierde los puntos de la manga. |
| Cuenta maldita | 3–8 | Suban de cero a doce en 26 s. Un toque limpio suma un punto. Dos toques separados por menos de 350 ms se anulan y descuentan un punto a cada persona. Cerrar la cuenta suma tres puntos extra. El resultado se lleva a la escala de 0 a 100 de la ronda. |

## Preguntas para la primera prueba con gente

1. ¿Alguien no entendió qué hacer después de la intro? ¿En qué juego?
2. ¿Qué juegos pidieron repetir y cuáles saltarían?
3. Reloj interno, Vistazo y Eco: ¿la mitad del grupo suma algo en cada paso? Si no, ajustar tiempos.
4. Palabra rara: ¿las definiciones reales se reconocen enseguida por el estilo? Si pasa, cambiar palabras.
5. A empujones: ¿las sacadas se sienten merecidas? ¿El empujón es demasiado fuerte?
6. ¿Cuánto dura de verdad un Party de 5 rondas con 4 y con 8 personas?
