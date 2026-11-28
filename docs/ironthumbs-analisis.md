# Iron Thumbs: análisis técnico del cliente

Estudio del cliente web público de https://ironthumbs.com (build del 28-11-2026), hecho para aprender patrones de arquitectura para JuegoParty. Solo se leyó el código que el sitio envía a cualquier navegador. No se ejecutó su código, no se mandaron mensajes al servidor y no se copió código, arte ni nombres. Lo que sigue son ideas de diseño, no material para reutilizar.

Cada dato indica cómo se sabe:

- **[leído]**: visto en el código del bundle.
- **[inferido]**: deducido del código, sin confirmar en tráfico real.

## 1. Pila técnica

| Capa | Qué usa | Evidencia |
| --- | --- | --- |
| Interfaz | React + react-router, empaquetado con Vite, sin source maps públicos | `index-DDGli1B3.js` (2,8 MB), `.map` da 404 [leído] |
| Motor de juego | **Phaser 4.2.1** (WebGL) | `VERSION: "4.2.1"` en `registry-*.js` [leído] |
| Física | Propia por juego, con al menos una librería de steffe.se (autor de p2.js y cannon.js) | URL en `registry-*.js:25969` [inferido] |
| Red en tiempo real | socket.io solo por WebSocket (`transports: ["websocket"]`) | `index:8102` [leído] |
| Entrada de baja latencia | WebRTC DataChannel P2P teléfono ↔ tele, con STUN de Google | `registry:321`, `registry:631` [leído] |
| Servidor | Fly.io detrás de Cloudflare | cabeceras `via: 1.1 fly.io`, `server: cloudflare` [leído] |
| Telemetría | Sentry, más un beacon propio `POST /e` | `index:8514`, `index:12179` [leído] |
| SEO | Portada prerenderizada en 20 idiomas (`/es/`, `/ja/`…) | comentarios del HTML [leído] |

El código está separado en chunks que se cargan según la ruta: `HostRoom` (tele), `Controller` (teléfono), `GameRunner`, `RenderHost` y `registry`. Este último pesa 3,7 MB y trae todos los juegos.

## 2. Rutas y salas

- Rutas: `/host/:code` (tele), `/play/:code` (teléfono), `/room/:code?` (pantalla para unirse), `/j/:code` (enlace corto que redirige a `/room`), `/render/:code` (dispositivo que renderiza) y `/bench/:game` (prueba de rendimiento) [leído, `index:12315`].
- El código de sala tiene **4 letras**: `/^\/(?:host|play|room|render|j)\/([A-Za-z]{4})/` [leído, `index:8091`].
- El código viaja en el handshake de socket.io (`query: { room }`). Si el servidor responde `room:moved`, el cliente se desconecta y se reconecta tras 100–1000 ms aleatorios [leído, `index:8106`]. Esto apunta a salas fijadas a una máquina concreta de Fly, con el código de sala como clave de enrutado [inferido].
- `server:build` informa la versión del servidor. Si cambia y la sala está en el lobby, la tele recarga la página sola [leído, `index:8108` y `index:8139`].
- El manifest PWA lleva `?room=XXXX`, así que el icono que el teléfono guarda en la pantalla de inicio vuelve a esa sala [leído, HTML].

## 3. Ciclo de una partida

```
fase de sala:  lobby → game-select → in-game → final
fase de juego:          instructions → countdown → playing → results
```

[leído: comparaciones de `phase` y `stage` en `Controller`, `HostRoom` y `GameRunner`]

- **Modos**: `ffa` (todos contra todos, 62 juegos), `teams` (4 juegos de equipos) y `coop` (una "mazmorra" de 3 salas y un jefe final) [leído, `index:6122–6129`].
- **Selección**: `host:select-games(lista, "mix" | "custom")` [leído, `HostRoom:236`].
- **Instrucciones**: la tele espera a que cada humano toque "entendido" (`ackIds`) y tiene un botón "empezar igual" (`host:force-ready`). Luego reenvía `host:set-stage "countdown"` cada 2 s hasta que el servidor la acepta [leído, `GameRunner:283`].
- **Prebuild**: la escena del siguiente juego se construye en pausa durante las instrucciones, y así el arranque no tarda [leído, `stage === "prebuild"`].
- **Desempate**: hay rondas de desempate (`tiebreak`) y la opción de saltarlas (`host:skip-tiebreak`) [leído].
- **Pausa**: si se cae un jugador, la partida se pausa con un motivo (`reason === "dropped"`). Con el botón atrás del mando de la tele se pausa a mano [leído, `GameRunner:229`, `:295`].
- **Rating**: cada jugador tiene un Elo por juego, que se muestra como `after` con su delta, y al final se ve "mejor en X" [leído, `GameRunner:100–160`].

## 4. Contrato de un juego

Cada juego es un módulo con tres exportaciones [leído, `registry:39454`, y el mapa `id → módulo` en `registry:67740`]:

| Exportación | Dónde corre | Qué hace |
| --- | --- | --- |
| `Host` | tele | Escena Phaser que simula, dibuja y decide quién gana |
| `Controller` | teléfono | Componente React con `send(msg)` y `onCtrl(cb)` |
| `Demo` | tele | Animación que muestra cómo se sostiene el teléfono y qué tocar |

Además, un catálogo con `id`, `title`, `primitive`, `tagline`, `howTo[]`, `controlHint`, `emoji` y, a veces, `minPlayers` / `minHumans` [leído, `index:6121`].

La escena base (`class zt extends Phaser.Scene`, `registry:38489`) define:

- `init({ players, sendCtrl, onFinish, onInput })`: jugadores (con `isBot`), un canal tele → teléfono y la suscripción a la entrada.
- `setup()`, `tick(dt)`, `render(dt)` y `handleInput(playerId, msg)`, que cada juego implementa.
- `update()` limita `dt` a 50 ms. Si solo quedan bots, corre **varios ticks por frame** para que una partida sin humanos termine rápido [leído].
- `finish(result, { text, color, revealMs })` muestra un cartel y llama `onFinish` después de `revealMs` [leído].
- Utilidades comunes: `flash`, `shake`, `banner`, `confetti`, `startRoundTimer` y zonas seguras de overscan para tele (`overscanX/Y`, `viewLeft`…) [leído].

**Resultado**: un arreglo `{ playerId, score, label }` que un helper ordena y al que asigna `rank`, con empates compartidos. Ejemplo de Flappy: `score = tubos × 1000 + tiempo × 10` [leído, `end()` de Flappy, `registry:39621`].

**Simulación**: paso fijo (`1/120` en Flappy), RNG con semilla (tipo mulberry32) y un mundo de simulación separado del render [leído, Flappy `HV`/`VV`].

**Medición local**: en "Stop the Timer" el teléfono mide con `performance.now()` cuánto se sostuvo el botón y manda `{ type: "release", heldMs }`. La latencia de red no afecta la precisión [leído, `TV`].

### Entradas por tipo (69 de 70 juegos)

| Primitiva | Juegos |
| --- | --- |
| stick + tap | 21 |
| stick | 12 |
| draw | 9 |
| 2 taps | 9 |
| 1 tap | 6 |
| drag + tap | 3 |
| turn based / hold-release | 2 cada uno |
| text, pinch, slider + pedals, stick + pads, draw + text | 1 cada uno |

Los mensajes del teléfono son **semánticos y pequeños**: `hello`, `act`, `jump`, `tap`, `aim`, `pick`, `vote`, `throw`, `move {dx, dy}`… No viaja estado crudo de los dedos [leído].

## 5. Red: lo más interesante

### 5.1 Entrada por P2P con respaldo

1. El teléfono abre un `RTCPeerConnection` con un DataChannel `"input"` ordenado, y la señalización pasa por el socket (`p2p:signal`) [leído, `registry:631`].
2. Cada entrada lleva un número de secuencia `q` y queda en cola hasta que la tele la confirma en el `pong` (`a`) [leído, `registry:650`].
3. Si el canal no abre en 6 s, no responde en 6 s o una entrada lleva 1,5 s sin confirmar, el teléfono **reenvía la cola por el socket** (`player:input`, con `r: 1`) [leído, `Q8` en `registry:565`, constantes en `registry:489`].
4. Ping por el canal cada 500 ms, midiendo RTT [leído].
5. La tele también manda mensajes `ctrl` al teléfono por el mismo canal [leído].
6. Se reporta `p2p:stat` (éxito, motivo del fallo y tipo de red) para medir cuántos usuarios logran P2P [leído].

### 5.2 Reloj sincronizado

`time:ping` se repite 5 veces, se elige la muestra de menor RTT y `offset = servidor − (envío + recepción) / 2` [leído, `index:8155`]. Es la base para cuentas regresivas y medición justa en los juegos de reflejos.

### 5.3 Render en otro dispositivo para teles lentas

- La tele mide su propio rendimiento (`ph.perf.probefps`, `verdict`, `renderer`, `scale`) y avisa `host:slow` con FPS, GPU y user agent [leído, `index:12321`, `HostRoom:1042`].
- Otro dispositivo abre `/render/:code`, corre el juego, captura el canvas con `canvas.captureStream(30)` y lo manda a la tele por **WebRTC en H.264, hasta 12 Mbps** [leído, `RenderHost`, `registry:321`, `registry:400–416`].
- La tele solo reproduce el `<video>`, y los sonidos llegan como eventos (`render:sfx`) para no comprimir audio [leído].

### 5.4 Otros detalles

- El teléfono sirve también de **control remoto** de la tele (`player:remote` → `remote:input`) para navegar los menús [leído].
- Hay bots en el lobby (`host:add-bot`) y cada escena los programa, con 106 menciones de `isBot` en `registry` [leído].
- APIs del dispositivo: `navigator.vibrate`, `requestFullscreen` y `wakeLock` [leído].
- Las PlayStation y los navegadores viejos reciben `old-browser.js` en lugar de la app [leído, HTML].

## 6. Comparación con JuegoParty

La comparación completa, con citas al código de JuegoParty y las mejoras en orden, está en [comparacion-ironthumbs.md](comparacion-ironthumbs.md). Esta tabla es el resumen.

| Tema | Iron Thumbs | JuegoParty hoy | Idea para llevar |
| --- | --- | --- | --- |
| Servidor | socket.io en Fly, sala fijada a una máquina | Durable Object de Cloudflare por sala (`server/index.ts`) | Ya equivalente: un DO es una sala fijada sin `room:moved` |
| Autoridad | La tele decide en todos los juegos y el server solo retransmite | El server decide en `classic`/`step`, la tele en `live` | Mantener: la autoridad del server en juegos por pasos evita trampas sin costo |
| Latencia del joystick | P2P DataChannel con respaldo por socket | teléfono → DO → tele, sin predicción (`docs/minijuegos.md`) | **La mejora de mayor impacto** si el joystick se siente lento: canal WebRTC con la señalización por el DO y la vía actual de respaldo |
| Entradas perdidas | Secuencia + confirmación + reenvío | — | Numerar las entradas de los juegos `live` |
| Reflejos | El teléfono mide el tiempo local (`heldMs`) | Ya mide en el teléfono: Reloj interno manda `serverNow − startedAt` (`web/games.ts:292`) | Bien encaminado; la precisión depende de la fila siguiente |
| Reloj | `time:ping` de 5 muestras, se queda la de menor RTT | `clockOffset = serverTime − Date.now()` con una sola muestra, sin descontar la latencia (`web/main.ts:120`) | Descontar medio RTT y quedarse con la mejor de varias muestras; barato de agregar al DO |
| Simulación | Paso fijo, RNG con semilla, sim separada del render | Paso fijo de 1/60 | Agregar semilla: la tele puede rehacer la ronda tras una recarga |
| Arranque | Prebuild de la escena durante las instrucciones | Intro de 8 s | Precargar el juego `live` durante la intro |
| Instrucciones | Cada humano confirma, más "empezar igual" | Intro con tiempo fijo | Opcional: terminar la intro cuando todos confirman |
| Bots | En todos los juegos, a más velocidad si no hay humanos | Bots para pruebas en el navegador | Permitir bots en el lobby para partidas de 2 |
| Teles lentas | Sondeo de rendimiento y render remoto por video | — | No vale la pena todavía: es el subsistema más complejo |
| Puntuación | Ranking por juego y Elo por juego | 0–100 por ronda | Lo nuestro es más simple y parejo; el Elo por juego es un extra para después |

## 7. Lo que no se verificó

- No se capturó tráfico real. Los nombres de eventos salen del código, pero no se vieron los payloads del servidor ni su lógica.
- El servidor de Iron Thumbs no es visible. La puntuación global, la validación de resultados y la elección de juegos con `mix` ocurren allí.
- El formato exacto de `move {dx, dy}` (cuantización y frecuencia de envío) no se confirmó.
- Hace falta confirmar en red que Fly usa `room:moved` para mover salas entre regiones.

## Reproducir

Los bundles se bajaron a una carpeta temporal aislada y se reformatearon con el `esbuild` del proyecto, sin ejecutarlos. Las búsquedas se hicieron con `grep` sobre `.emit("…")`, `.on("…")`, `phase ===` y `RTCPeerConnection`. Los números de línea corresponden a esa salida reformateada de la build `index-DDGli1B3.js` / `registry-CTZOr2fk.js`, y cambian con cada deploy de Iron Thumbs.
