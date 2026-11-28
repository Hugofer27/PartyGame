# JuegoParty frente a Iron Thumbs

Comparación entre lo que JuegoParty ya tiene (commit `466b474`) y lo que se sabe de Iron Thumbs por su cliente web público (build del 28-11-2026). El detalle técnico de Iron Thumbs y la forma en que se obtuvo están en [ironthumbs-analisis.md](ironthumbs-analisis.md).

Esta comparación sirve para decidir mejoras de arquitectura. No propone copiar juegos, nombres, arte ni código de Iron Thumbs: el contenido de JuegoParty sigue siendo propio.

Cada dato de Iron Thumbs indica cómo se sabe:

- **[leído]**: visto en el código de su cliente.
- **[inferido]**: deducido de ese código.
- **[no verificado]**: depende de su servidor, que no es visible.

Los datos de JuegoParty salen del código del repositorio y llevan su archivo y línea.

## 1. Vista general

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Promesa | Party game en español para amigos: mente, social y algo de acción | "70+ juegos gratis en el navegador de cualquier smart TV", casi todo de acción |
| Pantalla grande | Una compu conectada a la tele (`README.md`) | El navegador de la smart TV, o una compu |
| Jugadores | 2 a 8 (`shared/protocol.ts:1-2`) | 2 a 8, con bots para completar [leído] |
| Minijuegos | 13: 3 clásicos, 8 por pasos y 2 en vivo | 70: 62 todos contra todos, 4 por equipos y 4 en modo cooperativo [leído] |
| Idiomas | Español | 20 [leído] |
| Servidor | Cloudflare Worker con un Durable Object por sala (`wrangler.jsonc`) | Fly.io detrás de Cloudflare [leído] |
| Tiempo real | WebSocket nativo con hibernación | socket.io, solo WebSocket [leído] |
| Quién decide | El servidor en clásicos y por pasos; la tele en los juegos en vivo | La tele en todos los juegos [leído] |
| Motor de los juegos en vivo | Canvas 2D y física propia (`web/live.ts`) | Phaser 4.2.1 en WebGL [leído] |
| Interfaz | TypeScript sin framework, HTML por plantillas (`web/view.ts`) | React + react-router [leído] |
| Frontend publicado en | GitHub Pages con rutas por `#hash` (`web/main.ts:32`) | Dominio propio con rutas reales y portada prerenderizada [leído] |

**En una frase**: JuegoParty es un party game social con un servidor que hace de árbitro. Iron Thumbs es una consola de juegos de acción donde la tele hace de árbitro y el servidor solo retransmite.

## 2. Producto y contenido

### Tipo de juego

| Tipo de entrada | JuegoParty | Iron Thumbs (69 de 70 juegos) |
| --- | --- | --- |
| Joystick, con o sin botón | 2 (A empujones, Pintarrajo) | 34 (`stick` 12, `stick + tap` 21, `stick + pads` 1) |
| Toques (1 o 2 botones) | 2 (Turbo, La trampa del botón) | 15 |
| Dibujo | 1 (Dibujo a ciegas) | 10 |
| Opciones, voto o texto | 6 (Pregunta relámpago, La mayoría manda, Palabra rara, El infiltrado, Ponlo en orden, Eco) | 3 (turnos 2, texto 1) |
| Mantener y soltar | 1 (Reloj interno) | 2 |
| Número | 1 (Vistazo) | — |
| Arrastrar, pellizcar, deslizador | — | 5 |

[Iron Thumbs leído: campo `primitive` del catálogo. JuegoParty: `shared/protocol.ts:24-38`]

**Lectura**: los catálogos casi no se pisan. JuegoParty es fuerte en cabeza y risa social (trivia, mayoría, faroleo, memoria), que en Iron Thumbs es una minoría. Iron Thumbs es fuerte en acción con joystick, donde JuegoParty tiene solo dos juegos. Vale la pena mantener esa diferencia como identidad, en lugar de competir en cantidad de juegos de acción.

### Formatos de partida

| Formato | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Un solo juego | Sí (`playlist` = juego) | Sí (`custom`) [leído] |
| Mezcla al azar | Party rápido: 5 juegos distintos que admiten al grupo (`server/game.ts:264`) | `mix` [leído]; las reglas de la mezcla están en su servidor [no verificado] |
| Equipos | No | 4 juegos, con cambio de equipo y color [leído] |
| Cooperativo | No | Una mazmorra de 3 salas y un jefe [leído] |
| Desempate | No: los empates quedan en el marcador | Ronda de desempate con opción de saltarla [leído] |
| Revancha | Sí, con el mismo código y los mismos jugadores (`server/game.ts:328`) | Sí (`host:restart-game`, volver al lobby) [leído] |

## 3. Arquitectura del servidor

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Unidad de sala | Un Durable Object por código (`server/index.ts:69`) | Una sala fijada a una máquina de Fly; `room:moved` reconecta a otra [inferido] |
| Código de sala | 5 caracteres de un alfabeto de 32 sin letras confusas (`server/index.ts:7`, `:24`) | 4 letras [leído] |
| Estado guardado | Toda la sala en el almacenamiento del DO tras cada cambio (`server/index.ts:78-83`) | [no verificado] |
| Temporizadores | Alarma del DO al siguiente `endsAt` (`server/index.ts:81`, `:224`) | El servidor fija la fase cuando la tele la pide (`host:set-stage`, reenviado cada 2 s) [leído] |
| Concurrencia | Cola propia `run()` que procesa una acción a la vez (`server/index.ts:72-76`) | [no verificado] |
| Conexiones ociosas | Hibernación y `ping`/`pong` automático sin despertar el DO (`server/index.ts:157-158`) | Ping de socket.io [leído] |
| Caducidad | 6 horas sin actividad (`server/game.ts:26`) | [no verificado] |
| Versión nueva del servidor | Sin aviso | La tele recarga sola si cambia la versión y está en el lobby [leído] |

**Lectura**: el modelo de JuegoParty (un DO por sala) resuelve con menos piezas lo que Iron Thumbs hace con máquinas fijas y `room:moved`. Guardar la sala tras cada cambio también hace que una recarga del servidor no borre la partida.

## 4. Sesión, entrada y reconexión

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Crear sala | `POST /api/rooms` devuelve un token de anfitrión (`server/index.ts:48-56`) | `host:create` por socket [leído] |
| Unirse | `POST /api/rooms/:code/join` con apodo validado de 1 a 18 caracteres (`server/index.ts:32-42`) | `player:join` por socket [leído] |
| Identidad | Token UUID en `sessionStorage` por pestaña (`web/main.ts:37`) | `host:reclaim` para recuperar la tele tras una recarga [leído]; lo del teléfono [no verificado] |
| Reintentos | Espera de 800 ms × 2ⁿ, hasta 8 s; corta si no oye nada en 35 s (`web/connection.ts:48-51`, `:79`) | Reconexión de socket.io, más 100–1000 ms al azar tras `room:moved` [leído] |
| Entrar a mitad de partida | No: solo en el lobby (`server/game.ts:64`) | Existe `player:carry-on` [leído]; su efecto exacto [no verificado] |
| Jugador desconectado | No bloquea la ronda; Party no arranca si alguien está fuera (`server/game.ts:273`) | La partida se pausa con motivo "dropped" [leído] |
| Invitación | QR al enlace `#entrar/CÓDIGO` (`web/main.ts:195-205`) | QR con el enlace que manda el servidor (`joinUrl`); el ícono de inicio guardado vuelve a la sala (manifest con `?room=`) [leído] |

## 5. Flujo de una partida

```
JuegoParty:   lobby → intro (8 s) → fases del juego → result (10 s) → siguiente ronda … → finished
Iron Thumbs:  lobby → game-select → instructions → countdown → playing → results … → final
```

| Momento | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Explicar la regla | 8 s de texto en la tele; quien dirige puede adelantar con `launch` (`server/game.ts:22`, `:336`) | Pantalla de instrucciones con una animación del teléfono (`Demo`); espera a que cada humano toque "entendido", con "empezar igual" [leído] |
| Arranque del juego en vivo | Cuenta regresiva de 3 s dentro de la simulación (`LIVE_COUNTDOWN_MS`) | La escena se construye en pausa durante las instrucciones (`prebuild`) y luego hay cuenta regresiva [leído] |
| Quién dirige | La tele o la primera persona conectada, que hace de capitana (`server/game.ts:259`, `:300`) | La tele; el teléfono sirve de control remoto para los menús (`player:remote`) [leído] |
| Pausa | No | Sí, manual o porque alguien se cayó [leído] |
| Resultado de la ronda | 10 s de marcador con puntos | Ranking del juego, cambio de Elo y "mejor en este juego" [leído] |

**Lectura**: las dos ideas de Iron Thumbs que más cambian la experiencia son la animación que muestra cómo se usa el control y el "entendido" de cada persona. Con las dos, la intro dura lo que el grupo necesita y no un tiempo fijo.

## 6. Cómo se define un minijuego

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Juegos por pasos | Interfaz `StepGame` con `prepare`, `steps`, `timing`, `enter`, `accept`, `waitAll`, `score` y `view`, todo en el servidor (`server/minigames.ts:13-24`) | No hay un equivalente separado: todo es una escena en la tele [leído] |
| Juegos en vivo | Código a mano en un archivo: `sumo` y `paint` comparten `update`, `draw` y `points` con `if` por juego (`web/live.ts:125-247`) | Un módulo por juego: `Host` (escena), `Controller` (control) y `Demo` (animación), más una escena base común [leído] |
| Control del teléfono | Un joystick con un botón para todos los juegos en vivo (`web/live.ts:356`) | Cada juego define su propio control [leído] |
| Ficha del juego | `name`, `label`, `minPlayers`, `mode`, `rule` y `duration` (`shared/protocol.ts:22`) | `title`, `primitive`, `tagline`, `howTo[]`, `controlHint`, `emoji`, `minPlayers` y `minHumans` [leído] |

**Lectura**: el contrato `StepGame` de JuegoParty ya está bien separado y probado. Lo que no escala son los juegos en vivo: un tercer juego en `web/live.ts` sumaría otra capa de `if`. El modelo de Iron Thumbs (escena base, más un módulo por juego con su control y su demo) es la referencia para el día en que haya más juegos en vivo.

## 7. Juegos en vivo: simulación y dibujo

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Paso de simulación | Fijo, 1/60 s, hasta 600 pasos por llamada (`web/live.ts:40-42`) | Fijo: 1/120 s en el juego que se revisó; `dt` limitado a 50 ms por cuadro [leído] |
| Reloj de la ronda | Parte del `startedAt` del servidor, así que una tele recargada sigue en el segundo correcto (`web/live.ts:61`) | [no verificado] |
| Estado tras recargar la tele | Las fichas vuelven a la posición inicial (`docs/minijuegos.md`) | [no verificado] |
| Azar | `Math.random` (por ejemplo, el respawn en `web/live.ts:209`) | Generador con semilla [leído] |
| Pestaña en segundo plano | Un vigilante cada 250 ms avanza, dibuja y reporta (`web/live.ts:77-82`) | [no verificado] |
| Dibujo | Canvas 2D de 1600×900 | Phaser WebGL; simulación de 960×540 dibujada al doble [leído] |
| Teles lentas | Sin medición | Mide FPS y GPU; puede recibir video de otro dispositivo [leído] |
| Sonido | No hay | Música por juego, efectos y `AudioContext` de baja latencia [leído] |
| Bots | No | En todos los juegos; corren más rápido si no hay humanos [leído] |

## 8. Red y control del teléfono

### Camino de un movimiento del joystick

```
JuegoParty:   teléfono ──WebSocket──▶ Durable Object (reenvía sin guardar) ──WebSocket──▶ tele
Iron Thumbs:  teléfono ──WebRTC DataChannel (misma red)──▶ tele
              y, si el canal falla:  teléfono ──socket.io──▶ servidor ──▶ tele
```

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Qué viaja | El estado completo del control: `{x, y, b}`, con ejes de −100 a 100 (`shared/protocol.ts:103`) | Eventos por juego: `press`, `tap`, `aim`, `move {dx, dy}`, `vote`… [leído] |
| Botón | `b` es un contador que sube en cada toque, y el cambio de valor dispara la acción (`web/live.ts:387`, `:137`) | Un mensaje por toque, con número de secuencia [leído] |
| Paquetes perdidos | No importan: el siguiente envío trae el estado completo | Cola con confirmación y reenvío por el socket a los 1,5 s [leído] |
| Ritmo de envío | Como mucho cada 45 ms; repite cada 120 ms aunque no haya cambios; deja de reenviar el reposo (`web/live.ts:367-373`, `:408`) | [no verificado] |
| Control sin señal | La ficha se detiene a los 1,5 s (`web/live.ts:19`) | Canal caído a los 6 s; vuelve al socket [leído] |
| Ruta rápida en el servidor | El joystick salta la cola y no toca el almacenamiento (`server/index.ts:167-180`) | No hace falta: va directo entre teléfono y tele [leído] |
| Mensajes de la tele al teléfono | No hay en los juegos en vivo | Canal `ctrl` en los dos sentidos [leído] |

**Lectura**: el diseño de JuegoParty aguanta pérdidas mejor que el de Iron Thumbs, porque siempre manda el estado completo. Por eso no necesita confirmaciones ni reenvíos. La diferencia real es la **distancia**. En JuegoParty cada movimiento va hasta el centro de datos de Cloudflare y vuelve. En Iron Thumbs, con todos en la misma red, no sale de la casa. Si la gente nota retraso en A empujones, esta es la causa.

### Reloj compartido

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Cálculo | `clockOffset = serverTime − Date.now()` con cada estado recibido (`web/main.ts:120`) | 5 pings `time:ping`; se queda el de menor ida y vuelta (`offset = servidor − (envío + recepción) / 2`) [leído] |
| Error esperado | Todo el viaje del mensaje: el reloj local queda atrasado justo esa cantidad | Más o menos la mitad de la ida y vuelta más corta |
| Dónde se nota | Reloj interno: el tiempo enviado es `serverNow − startedAt` (`web/games.ts:292`); el servidor lo acepta hasta `transcurrido + 300 ms` (`server/minigames.ts:42`) | Stop the Timer mide la duración en el teléfono con `performance.now()`, sin depender del reloj [leído] |

**Lectura**: en Reloj interno, si el mensaje que abre la fase llega tarde, el teléfono de esa persona marca un tiempo menor al real. Con una conexión lenta, eso cambia el puntaje. Hay dos arreglos baratos: descontar la latencia en el cálculo del reloj, o medir en el teléfono el tiempo entre que ve el inicio y que toca.

## 9. Puntuación

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Puntos por ronda | Hasta 100 por persona, igual peso para todos los juegos (`server/game.ts:25`) | Ranking `{playerId, score, label}` con empates compartidos [leído] |
| Marcador de la partida | Suma de puntos | [no verificado]: lo calcula su servidor |
| Juegos en vivo | La tele reporta puntos; el servidor solo los acepta de la tele, de la ronda actual y entre 0 y 100 (`server/game.ts:281-313`) | La tele manda `host:game-result` [leído]; la validación [no verificado] |
| Historial | No | Elo por juego y por persona [leído]; dónde se guarda [no verificado] |

**Lectura**: el reparto de 0 a 100 de JuegoParty es más fácil de entender en una sala y evita que un juego pese más que otro. El Elo de Iron Thumbs solo tiene sentido con gente que vuelve a jugar, así que no es prioridad.

## 10. Robustez, privacidad y operación

| Tema | JuegoParty | Iron Thumbs |
| --- | --- | --- |
| Información privada | Cada persona recibe su propia vista: palabra del infiltrado, sus respuestas, dibujos ocultos hasta la revelación (`server/game.ts:381-430`) | [no verificado] |
| Validación de entradas | Tamaño de mensaje, trazos, coordenadas, apodos, rol, ronda y paso (`server/game.ts:241-253`, `:296-379`) | [no verificado] |
| Pruebas | 16 pruebas de reglas con `node --test` (`tests/game.test.ts`) | Ruta `/bench/:game` para medir rendimiento [leído]; pruebas [no verificado] |
| Errores en producción | No hay registro | Sentry, más un beacon propio `POST /e` [leído] |
| Navegadores no compatibles | Sin detección | Página aparte para PlayStation y navegadores viejos [leído] |
| Pantalla del teléfono | Vibración en toques (`web/live.ts:390`) | Vibración, pantalla completa y `wakeLock` para que no se apague [leído] |
| Tele | Pantalla completa (`web/main.ts:350`) | Márgenes de seguridad para teles que recortan los bordes, navegación con el control remoto de la tele [leído] |

## 11. Dónde JuegoParty ya está bien

- **El servidor decide en 11 de 13 juegos**. Con eso no hay trampas posibles desde un teléfono en esos juegos, y sus reglas se pueden probar sin navegador.
- **Un DO por sala** da estado persistente, temporizadores con alarma y conexiones que no gastan mientras esperan, sin servidores que administrar.
- **El joystick tolera pérdidas** sin colas ni reenvíos, porque cada mensaje trae el estado completo y el botón es un contador.
- **La información privada está separada** por persona y tiene pruebas.
- **El catálogo tiene una identidad distinta**: juegos de mente y risa social en español.

## 12. Brechas, en orden

| # | Mejora | Por qué | Costo | Dónde |
| --- | --- | --- | --- | --- |
| 1 | Reloj con medición de latencia: varias muestras y la de menor ida y vuelta | Reloj interno pierde precisión con conexiones lentas; Eco y Turbo dependen del mismo reloj | Bajo | `server/index.ts` (respuesta de ping con hora), `web/main.ts:120` |
| 2 | Mantener la pantalla encendida en el teléfono (`wakeLock`) | Un teléfono que se apaga a mitad de ronda se desconecta | Bajo | `web/main.ts` |
| 3 | Terminar la intro cuando todos tocan "entendido" | La intro deja de durar 8 s fijos | Bajo | `server/game.ts` (`intro`), vista del teléfono |
| 4 | Semilla para el azar de los juegos en vivo | La tele recargada podría rehacer la ronda en lugar de reiniciar posiciones | Bajo | `web/live.ts` |
| 5 | Sonido: cuenta regresiva, golpes y fin de ronda | Hoy la tele está muda; el sonido ayuda a seguir el juego sin mirar | Medio | nuevo `web/sound.ts` |
| 6 | Contrato para juegos en vivo: `setup`, `tick`, `draw`, `handleInput`, `points` y su control | Agregar un tercer juego en vivo sin crecer `web/live.ts` con `if` | Medio | `web/live.ts` separado en módulos |
| 7 | Animación de cómo se usa el control en la intro | Se entiende en segundos, sin leer | Medio | vista de `intro` |
| 8 | Probar en navegadores de smart TV: márgenes, rendimiento, navegación con el control remoto | Sin esto la tele necesita una compu conectada | Medio | `web/styles.css`, `web/view.ts` |
| 9 | Bots en el lobby | Partidas de 2 personas en juegos que piden 3 | Medio a alto: cada juego necesita su lógica de bot | `server/game.ts`, `server/minigames.ts`, `web/live.ts` |
| 10 | Canal WebRTC directo para el joystick, con el WebSocket actual de respaldo | Quita el viaje a Cloudflare en la misma red | Alto | `web/live.ts`, `server/index.ts` (señalización) |
| 11 | Registro de errores en producción | Hoy un fallo en la tele de alguien no deja rastro | Bajo con un servicio externo | `web/main.ts` |

La 10 solo vale la pena si una prueba con gente muestra retraso en A empujones. Las preguntas de `docs/minijuegos.md` ya cubren ese punto.

## 13. Lo que no conviene copiar

- **Video desde otro dispositivo para teles lentas**: es lo más complejo de Iron Thumbs (WebRTC, H.264, sondeo de GPU) y solo importa con decenas de juegos en WebGL.
- **Pasar a Phaser**: con dos juegos en Canvas 2D, un motor completo agrega peso sin resolver nada. Se puede reconsiderar si llegan varios juegos con física o sprites.
- **Que la tele decida en todo**: el árbitro en el servidor es una ventaja de JuegoParty para los juegos por pasos.
- **Competir en cantidad**: 70 juegos de acción es otro producto. La fuerza de JuegoParty son los juegos sociales.
- **Su contenido**: nombres, mecánicas concretas, arte. Cualquier juego nuevo sale del diseño propio de `docs/minijuegos.md`.

## 14. Límites de esta comparación

- Del servidor de Iron Thumbs no se vio nada: puntuación global, validación, reglas de la mezcla, guardado del Elo.
- No se capturó tráfico real ni se midió latencia en ninguno de los dos juegos.
- JuegoParty no se probó todavía con un grupo real (`docs/minijuegos.md:3`), así que las prioridades de la sección 12 son hipótesis.
