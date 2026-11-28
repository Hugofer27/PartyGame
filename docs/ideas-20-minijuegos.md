# 20 ideas de minijuegos para JuegoParty

**Estado**: propuesta sin probar. Son ideas sencillas para rehacer a mano. No forman parte del juego publicado ni reemplazan [minijuegos.md](minijuegos.md), que describe los 13 juegos actuales.

Son 10 juegos de acción con joystick y 10 juegos sociales o de cabeza, para equilibrar un catálogo que hoy tiene solo 2 de acción. La mayoría parte de géneros clásicos de patio, de feria o de party games: la mancha, las sillas musicales, el trile, la subasta. Varios de esos géneros también aparecen en Iron Thumbs y en otros juegos del estilo. Las reglas, los nombres y los valores de esta lista son propios.

Todas siguen las reglas comunes de JuegoParty:

- Cada ronda reparte **hasta 100 puntos por persona**.
- La ronda arranca con la intro de 8 s.
- Los juegos de acción usan el control que ya existe: un joystick y un botón (`web/live.ts`). Así no hace falta diseñar controles nuevos.
- Los juegos sociales caben en la interfaz `StepGame` (`server/minigames.ts`), con fases *show → play → reveal*.

Los números son hipótesis de ajuste para el primer prototipo.

## Resumen

| # | Juego | Tipo | Desde | Género | Teléfono | Costo |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | La mancha | en vivo | 3 | Juego de atrapar | Joystick + acelerón | Bajo |
| 2 | Granizo | en vivo | 2 | Esquivar | Joystick + acelerón | Bajo |
| 3 | Baldosas | en vivo | 2 | Suelo que se cae | Joystick + salto | Medio |
| 4 | El trono | en vivo | 2 | Rey de la colina | Joystick + empujón | Bajo |
| 5 | Silla libre | en vivo | 3 | Sillas musicales | Joystick + acelerón | Medio |
| 6 | Canasta | en vivo | 2 | Atrapar lo que cae | Joystick + acelerón | Bajo |
| 7 | Estela | en vivo | 2 | Serpiente con rastro | Joystick + salto | Medio |
| 8 | Anzuelo | en vivo | 2 | Pesca | Joystick + lanzar | Medio |
| 9 | Portería propia | en vivo | 2 | Fútbol de mesa | Joystick + patada | Medio |
| 10 | Quemados | en vivo | 2 | Quemados (dodgeball) | Joystick + lanzar | Medio |
| 11 | ¿Más o menos? | pasos ×6 | 2 | Mayor o menor | 2 botones | Bajo |
| 12 | Al tanteo | pasos ×5 | 2 | Estimación | Teclado numérico | Bajo |
| 13 | Trile | pasos ×4 | 2 | Juego de los vasos | 3 botones | Bajo |
| 14 | Emojigrama | pasos ×5 | 2 | Adivinanza con emojis | 4 opciones | Bajo |
| 15 | Subasta a ciegas | pasos ×5 | 3 | Subasta | Teclado numérico | Bajo |
| 16 | Zoom | pasos ×5 | 2 | Adivinar de cerca | 4 opciones | Bajo |
| 17 | Detective | pasos ×5 | 2 | Encontrar al distinto | Cuadrícula para tocar | Medio |
| 18 | En la frente | pasos ×4 | 3 | Póker indio | 2 botones | Medio |
| 19 | ¿Me conoces? | pasos × personas (máx. 5) | 3 | Adivinar al amigo | 4 opciones | Bajo |
| 20 | Teléfono descompuesto | pasos ×3 + voto | 4 | Teléfono descompuesto | Texto, dibujo y voto | Alto |

## Juegos en vivo

Todos duran entre 40 y 60 s. Al final, la tele reporta los puntos, como en A empujones.

### 1. La mancha

- **Regla**: una persona al azar empieza con la mancha. Si toca a otra, se la pasa. Quien recibe la mancha no puede devolverla en 1 s.
- **Botón**: acelerón, con 1,5 s de espera. Quien tiene la mancha espera solo 1 s.
- **Decisión**: huir lejos o quedarse cerca para provocar; a quién perseguir.
- **Puntos**: `100 × segundos sin mancha / segundos sin mancha de quien más tuvo`.
- **Qué probar**: si con 3 personas la mancha cambia de dueño lo suficiente. Si no cambia, achicar la pista.

### 2. Granizo

- **Regla**: caen piedras de granizo. Cada una marca su sombra en el piso 1,2 s antes de caer. Si te golpea, quedas congelado 1,5 s. Cada vez caen más piedras.
- **Botón**: acelerón para salir de una sombra.
- **Decisión**: dónde pararse y cuándo gastar el acelerón.
- **Puntos**: el que recibió menos golpes saca 100; el resto, `100 × (mínimo + 1) / (golpes + 1)`.
- **Qué probar**: que la sombra se lea en la tele desde el sillón.

### 3. Baldosas

- **Regla**: el piso es una cuadrícula de 12 × 7 baldosas. Una baldosa se agrieta al pisarla y cae 0,8 s después. Quien cae, sale. Gana la última persona en pie. Dura hasta 60 s.
- **Botón**: salto de 0,5 s que cruza un hueco, con 2 s de espera.
- **Decisión**: moverse sin quemar el piso que vas a necesitar.
- **Puntos**: por orden de salida, de forma lineal. La última persona en pie saca 100.
- **Qué probar**: si con 8 personas el piso desaparece antes de 15 s. Si pasa, agrandar la cuadrícula según cuántos jueguen.

### 4. El trono

- **Regla**: aparece un círculo que cambia de lugar cada 8 s. Cada segundo que pasas **sola o solo** dentro del círculo suma. Si hay dos o más dentro, no suma nadie.
- **Botón**: empujón, igual que en A empujones.
- **Decisión**: pelear el círculo o esperar a que se muevan los demás.
- **Puntos**: `100 × segundos propios / segundos de quien más sumó`.
- **Qué probar**: si la regla de "solo dentro" se entiende en la intro.

### 5. Silla libre

- **Regla**: mientras la luz está verde, todos caminan. Cuando se pone roja, aparecen cojines en lugares al azar, uno menos que la cantidad de personas. Quien no alcanza un cojín, sale. Se repite hasta que queda una persona.
- **Botón**: acelerón.
- **Decisión**: quedarse al centro o en las orillas; gastar el acelerón pronto o guardarlo.
- **Puntos**: por orden de salida, de forma lineal.
- **Qué probar**: si la señal sin sonido se nota bien. Este juego mejora mucho con música (mejora 5 de [comparacion-ironthumbs.md](comparacion-ironthumbs.md)).

### 6. Canasta

- **Regla**: cada quien lleva una canasta por el fondo de la pantalla. Caen frutas que suman 1, frutas doradas que suman 3 y piedras que restan 2 y aturden 1 s. Las canastas chocan entre sí.
- **Botón**: acelerón lateral.
- **Decisión**: ir por la dorada o asegurar las frutas comunes; bloquear a otra persona.
- **Puntos**: `100 × puntaje propio / mejor puntaje`, sin bajar de 0.
- **Qué probar**: si con 8 canastas hay espacio. Si no, usar dos pisos.

### 7. Estela

- **Regla**: cada ficha avanza sin parar y deja un rastro fijo. El joystick elige la dirección. Quien choca con un rastro o con la pared, sale.
- **Botón**: salto que cruza un rastro, con 3 s de espera.
- **Decisión**: encerrar a otras personas sin encerrarte.
- **Puntos**: por orden de salida, de forma lineal. Dura hasta 60 s.
- **Qué probar**: si girar con joystick analógico se siente preciso. Si no, limitar a 8 direcciones.

### 8. Anzuelo

- **Regla**: cada quien lleva un bote sobre un estanque. Bajo el agua nadan sombras de peces chicos (1 punto), medianos (2) y grandes (5, raros y rápidos). El botón lanza el anzuelo: si hay un pez justo debajo durante 0,4 s, lo atrapas.
- **Botón**: lanzar, con 1 s de espera.
- **Decisión**: perseguir al grande o pescar varios chicos; tapar a otro bote.
- **Puntos**: `100 × puntaje propio / mejor puntaje`.
- **Qué probar**: si la ventana de 0,4 s es justa con la latencia actual del joystick.

### 9. Portería propia

- **Regla**: pista redonda. La pared se divide en una portería por persona. Hay una pelota; con 5 o más personas, dos. Las fichas empujan la pelota al chocarla. Si entra en tu portería, pierdes un punto. Si la tocaste por última vez y entra en otra portería, ganas uno.
- **Botón**: patada en la dirección del joystick, con 1 s de espera.
- **Decisión**: defender tu arco o salir a atacar.
- **Puntos**: balance = goles − goles recibidos, repartido igual que en A empujones: `100 × (balance − mínimo + 1) / (máximo − mínimo + 1)`.
- **Qué probar**: que se vea de quién es cada portería. Pintar cada tramo de pared del color de su dueño.

### 10. Quemados

- **Regla**: aparecen pelotas en el piso. Al pasar por encima de una, la recoges. El botón la lanza en la dirección del joystick. Si le das a alguien, queda quemado 2 s y no puede lanzar.
- **Botón**: lanzar.
- **Decisión**: guardar la pelota para un tiro seguro o lanzar ya.
- **Puntos**: balance = 2 × aciertos − veces quemado, repartido igual que en Portería propia.
- **Qué probar**: si hace falta que el tiro apunte solo hacia la persona más cercana para que se pueda jugar desde el teléfono.

## Juegos sociales y de cabeza

### 11. ¿Más o menos?

- **Regla**: la tele muestra una cosa con su número ("Altura de la Torre Eiffel: 330 m") y otra sin número ("Altura del Ángel de la Independencia"). En el teléfono: **Más** o **Menos**. 6 pasos de 10 s.
- **Decisión**: confiar en lo que sabes o en la intuición.
- **Puntos**: 16 por acierto y 4 de bono si aciertas los 6.
- **Contenido**: unos 60 pares en `server/content.ts`.
- **Qué probar**: que los pares no sean ni obvios ni imposibles.

### 12. Al tanteo

- **Regla**: una pregunta con respuesta numérica ("¿Cuántos huesos tiene el cuerpo humano?"). Cada quien escribe un número. 5 pasos de 20 s.
- **Decisión**: cuánto arriesgar al estimar.
- **Puntos por paso**: la respuesta más cercana del grupo saca 20, la segunda 14, la tercera 10 y el resto 5 si respondió. Una respuesta exacta siempre saca 20. Al usar el orden y no la distancia, sirve igual para preguntas de 10 que de 10 millones.
- **Qué probar**: si 20 s alcanzan para escribir números grandes.

### 13. Trile

- **Regla**: la tele esconde una pelota bajo uno de 3 vasos y los mezcla. En el teléfono hay 3 botones. 4 pasos, cada uno más rápido: 6, 9, 12 y 15 cambios. El último paso usa 4 vasos.
- **Decisión**: seguir la pelota con la vista o adivinar.
- **Puntos**: 25 por acierto.
- **Qué probar**: la velocidad. Si todos aciertan el paso 4, es lento; si nadie acierta el paso 2, es rápido.

### 14. Emojigrama

- **Regla**: la tele muestra una frase en emojis (un refrán, una película, una canción) y el teléfono 4 opciones. 5 pasos de 15 s.
- **Decisión**: responder rápido o esperar a estar seguro.
- **Puntos**: el acierto vale 20 al principio y baja hasta 8 al final del tiempo. Equivocarse da 0.
- **Contenido**: unas 40 frases propias, por ejemplo 🦐😴🌊 para "Camarón que se duerme se lo lleva la corriente".
- **Qué probar**: que las frases se entiendan en todo el grupo y no solo en una generación.

### 15. Subasta a ciegas

- **Regla**: cada quien tiene 100 monedas para toda la ronda. Se rematan 5 cofres, uno por paso. La tele da una pista del valor ("vale entre 10 y 50") y cada quien ofrece en secreto. La oferta más alta paga y se lleva el cofre; si hay empate, nadie se lo lleva. Al final se revela el valor real.
- **Decisión**: cuánto gastar ahora y cuánto guardar.
- **Puntos**: balance = valor ganado + monedas sin gastar − 100. Se reparte `100 × (balance − mínimo + 1) / (máximo − mínimo + 1)`.
- **Qué probar**: si alguien gana siempre sin ofrecer nada. Si pasa, bajar el valor de las monedas que sobran.

### 16. Zoom

- **Regla**: la tele muestra un emoji o un dibujo muy de cerca y se aleja poco a poco durante 10 s. El teléfono tiene 4 opciones, y cada quien responde una sola vez. 5 pasos.
- **Decisión**: arriesgar temprano para sumar más o esperar a verlo bien.
- **Puntos**: el acierto vale 20 si responde en el primer segundo y baja hasta 5 al final. Equivocarse da 0.
- **Costo bajo**: se puede hacer con emojis a gran tamaño, sin arte nuevo.
- **Qué probar**: que el primer cuadro no sea imposible de adivinar.

### 17. Detective

- **Regla**: el teléfono muestra una cuadrícula de 5 × 5 emojis donde uno es distinto (😀 entre 😃). Hay que tocar el distinto. Tocar uno equivocado bloquea 3 s. 5 pasos, cada vez más parecidos.
- **Decisión**: buscar rápido o con cuidado.
- **Puntos por paso**: la primera persona en encontrarlo saca 20, la segunda 16, y así bajando hasta 8.
- **Qué probar**: que los pares de emojis se distingan en pantallas chicas.

### 18. En la frente

- **Regla**: cada quien recibe un número del 1 al 20. **Cada teléfono muestra los números de los demás, pero no el propio.** Se puede hablar y farolear en voz alta. Luego cada quien elige **Voy** (creo que el mío es el más alto) o **Paso**. 4 pasos.
- **Decisión**: leer las caras y los comentarios de los demás.
- **Puntos por paso**: Voy y tienes el más alto: 25. Voy y no lo tienes: 0. Paso: 8.
- **Encaje**: la vista por persona del servidor ya oculta datos privados (`server/game.ts:381`).
- **Qué probar**: si con 3 personas hay suficiente información para decidir.

### 19. ¿Me conoces?

- **Regla**: en cada paso, una persona es la protagonista. La tele hace una pregunta sobre sus gustos con 4 opciones ("¿Qué prefiere un domingo: playa, montaña, ciudad o sofá?"). La protagonista responde en secreto y el resto adivina.
- **Decisión**: para quien adivina, qué tan bien conoce a la persona. Para la protagonista, responder con la verdad conviene.
- **Puntos**: los pasos reparten 100 en partes iguales. Quien adivina saca la parte completa. La protagonista saca esa parte multiplicada por la fracción de aciertos del grupo.
- **Qué probar**: si funciona entre personas que se acaban de conocer.

### 20. Teléfono descompuesto

- **Regla**: primero, cada quien escribe una frase corta. Luego cada quien dibuja la frase que le tocó del vecino. Después, cada quien escribe qué cree que muestra el dibujo que le tocó. La tele revela cada cadena de principio a fin y todos votan su favorita.
- **Decisión**: dibujar claro o dibujar gracioso.
- **Puntos**: 40 por participar en todas las etapas, más 60 repartidos según los votos recibidos.
- **Encaje**: reutiliza el lienzo de Dibujo a ciegas (`web/drawing.ts`) y el hook `enter` de `StepGame` para repartir lo del paso anterior.
- **Qué probar**: cuánto dura la revelación con 8 personas. Si se alarga, mostrar solo 4 cadenas.

## Orden sugerido para construirlos

1. **Sociales baratos**: ¿Más o menos?, Al tanteo, Trile, Emojigrama y Subasta a ciegas. Solo necesitan `StepGame`, contenido y controles que ya existen o casi: dos botones, teclado numérico y opciones.
2. **Separar los juegos en vivo en módulos**, antes de sumar más. Hoy `web/live.ts` mezcla A empujones y Pintarrajo con `if` (mejora 6 de [comparacion-ironthumbs.md](comparacion-ironthumbs.md)).
3. **Acción con la física actual**: Portería propia, El trono, La mancha, Granizo y Canasta. Reutilizan fichas, choques y acelerón de A empujones.
4. **Sociales con más trabajo**: Zoom, Detective, En la frente, ¿Me conoces? y Teléfono descompuesto.
5. **Acción con reglas nuevas**: Baldosas, Estela, Anzuelo, Quemados y Silla libre. Silla libre conviene después de agregar sonido.

Con 33 juegos, Party rápido podría sacar 5 de acción seguidos. Conviene que `partyOrder` (`server/game.ts:264`) alterne acción y cabeza.

## Preguntas abiertas

- ¿El grupo prefiere rondas de acción cortas (40 s) o largas (60 s)?
- ¿Los juegos con eliminación (Baldosas, Estela, Silla libre) dejan a alguien aburrido mucho tiempo? Una opción es que quien sale siga jugando como "fantasma" que molesta sin sumar.
- ¿Hace falta un modo por equipos para Portería propia y Quemados, o funcionan bien todos contra todos?
