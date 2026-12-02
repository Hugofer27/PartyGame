# JuegoParty

La pantalla tiene el carácter de un juguete de arcade. El violeta distingue las acciones, el lima destaca el inicio y las cifras importantes, y el fondo lavanda mantiene legibles los nombres, las reglas y los resultados.

Bricolage Grotesque Variable lleva los títulos y los números. DM Sans Variable lleva instrucciones, formularios y etiquetas. En la tele se privilegian tamaños grandes, contraste y espacio entre grupos. El teléfono dedica la mayor parte de la pantalla a la acción de la ronda.

## Portada

The Ghosthouse Show abre con Juan Channel y dos fantasmas frente a la mansión. El fondo es midnight, las superficies son mansion y el botón para crear una sala usa ectoplasm. Unirse con código queda junto a esa acción. Bricolage Grotesque da voz a los títulos y Plus Jakarta Sans al texto y los controles. Debajo, el catálogo permite filtrar por acción, ingenio y juegos sociales antes de explicar cómo entrar por QR o código.

El catálogo y el selector de la sala usan capturas de las vistas reales del juego en `web/assets/previews/` y `web/assets/catalog/`. Las capturas con texto tienen variantes en español e inglés. La guía incluye un video de Pintarrajo, A empujones y Dibujo a ciegas. Se reproduce en silencio mientras está visible. El botón permite reproducirlo o pausarlo. Con movimiento reducido, la imagen fija se muestra al abrir la portada.

## Ilustración original

`web/assets/fiesta.webp` se generó con ImageGen para la portada anterior a partir de la ilustración del control y el concepto de los fantasmas de juguete. La ilustración inicial se conserva en `web/assets/control.webp`. Este fue su prompt.

> Use case: stylized-concept. Create a horizontal 4:3 premium 3D arcade editorial illustration for a Spanish friends party game, no text anywhere. Full-bleed monochrome pale periwinkle studio cyclorama (#d8ccff toward corners), a single large playful unbranded electric purple gamepad floating midair at three-quarter view, slightly rotated diagonally, left D-pad, two expressive raised lime/chartreuse face buttons, small lilac buttons, robust soft-touch plastic toy material, glossy accents and soft art-directed shadows. Surround it with three or four tiny floating sculptural sparks and a lime squiggle around the edges, and a tiny orange accent. Composition centered with entire controller visible, object fills roughly 75% of frame, vivid violet, soft saturation in backdrop, designer-toy product photography, pronounced depth, clean no words no lettering no logo no watermark, no wires, no extra objects beyond accents.

## Fantasmas

Cada jugador es un fantasma de su color: cuerpo claro, contorno intenso, mejillas rosas y brazos cortos. El dibujo está en `web/ghost.ts` como SVG, y el mismo dibujo se usa en la sala, los marcadores, el teléfono y la pista de los juegos en vivo.

- **Ropero**: 12 gorros y 7 accesorios (`HATS` y `EXTRAS` en `shared/protocol.ts`). Cada fantasma llega con un gorro distinto según su color. En el lobby, el teléfono muestra una cuadrícula donde cada botón es tu fantasma con esa prenda puesta.
- **Caras**: normal, contenta (gana la ronda o acaba de sacar a alguien) y mareada (se cae de la pista).
- **En la pista**: el fantasma flota sobre su sombra, mira hacia donde se mueve y lleva su apodo debajo.

## Sonido

Toda la música y los efectos se sintetizan con Web Audio en `web/sound.ts`; no hay archivos de audio. Solo suena la tele.

- **Música**: cinco piezas propias de cuatro compases en bucle. *Lobby* (La menor, 104 bpm, melodía tipo theremin), *Pensar* (Re menor, 92 bpm, para juegos por pasos), *Acción* (Mi menor, 140 bpm, para juegos en vivo), *Resultados* (Do mayor, 112 bpm) y *Final* (la misma a 126 bpm).
- **Efectos**: "buu" al entrar alguien, campanita al marcar listo, tic en los últimos 3 s, salida, revelación, conteo de puntos, fanfarria final, acelerón, choque, lamento de fantasma al caer y silbato de fin.
- **Permiso del navegador**: el audio arranca con el primer toque en la tele. Si la tele se recarga, el botón de la barra superior dice *Activar sonido* hasta que alguien la toque. La preferencia de silencio se guarda en el navegador.

