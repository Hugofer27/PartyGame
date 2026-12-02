# JuegoParty

Minijuegos para 2 a 8 personas. Una compu conectada a la tele muestra la sala y las rondas. Cada jugador usa su propio navegador como control.

## Jugar en local

Necesitas Node.js 22.18 o posterior. En PowerShell puedes usar `npm.cmd` si la ejecución de `npm.ps1` está restringida.

```sh
npm ci
npm run dev
```

1. Para probar con varias pestañas de una compu, abre `http://localhost:5173` y crea una sala.
2. Para usar teléfonos, conecta todos los dispositivos a la misma red Wi‑Fi. Desde `localhost` el QR usa la IP de la compu en esa red. Si el sistema pregunta, permite que Node.js acepte conexiones en la red privada.
3. Escanea el QR o abre la dirección de la web y usa el código que muestra la tele. Usa un apodo diferente en cada pestaña. Cada persona puede marcar que está lista.
4. En el lobby, cada persona viste a su fantasma con un gorro y un accesorio. La primera persona conectada puede elegir el juego y arrancar desde su teléfono. Estas opciones también están en la tele. Recargar una pestaña conserva su sesión y el progreso de la sala.

En la galería, marca los minijuegos en el orden en que quieres jugarlos. Pasa el mouse sobre una miniatura o mantenla presionada en el teléfono para ver un clip de cinco segundos. Desde la tele puedes ajustar la cantidad y dificultad de los bots en el lobby y pausar o reanudar una partida en curso.

En el teléfono, el botón de pantalla completa intenta activar el modo horizontal. Si el navegador no admite el giro automático, puedes girar el teléfono a mano. Usa **EN** o **ES** en la esquina superior derecha para cambiar el idioma en cualquier momento.

`npm run dev` inicia Vite en el puerto `5173` y Wrangler en `8787`. Vite reenvía `/api` y WebSocket internamente. Si la compu tiene varias redes, abre la dirección **Network** correcta en la pantalla grande o define `JUEGOPARTY_LAN_HOST` con la IP deseada antes de arrancar Vite. La invitación publicada usa la dirección del sitio.

## Minijuegos

Hay 25 minijuegos clásicos y tres exclusivos de **Brindis**. Elige Brindis en la sala o en el selector de minijuegos para jugar con música propia y un sorbo opcional al quedar en último lugar. Cada ronda reparte hasta 100 puntos por persona. Las reglas y la puntuación están en [docs/minijuegos.md](docs/minijuegos.md).

- **Dibujo a ciegas**. Dibuja la consigna, mira la revelación en la tele y vota por otro dibujo. Entre dos, cada dibujo enviado suma puntos.
- **El infiltrado**. Da una pista en voz alta sobre tu palabra privada y vota por quien creas que recibió la palabra distinta. Para tres o más personas.
- **La trampa del botón**. Toca cuando aparezca un animal con alas. Se puntúan los aciertos y se descuentan los toques en falso.
- **Reloj interno**. Toca cuando creas que pasaron los segundos que pide la tele. El reloj se esconde enseguida.
- **Vistazo**. Cuenta una figura entre muchas que la tele muestra por unos segundos.
- **Pregunta relámpago**. Cinco preguntas de cultura general. Acertar rápido suma más.
- **La mayoría manda**. Elige lo que crees que elegirá el grupo. Para tres o más personas.
- **Palabra rara**. Inventa una definición creíble y busca la real entre todas. Para tres o más personas.
- **Eco**. Repite en el teléfono la secuencia de figuras que muestra la tele.
- **Ponlo en orden**. Ordena cuatro cosas por fecha, tamaño o velocidad.
- **Turbo**. Alterna izquierda y derecha lo más rápido que puedas.
- **A empujones**. Usa el teléfono como joystick y saca a los demás de la pista.
- **Pintarrajo**. Usa el teléfono como joystick y pinta la pista de tu color.
- **La mancha**. Aléjate de quien la tiene y pásala tocando a otra persona. Desde tres jugadores.
- **Granizo**. Esquiva las piedras guiándote por sus sombras en la pista.
- **Baldosas**. Salta los huecos y sigue en pie mientras se cae el piso.
- **El trono**. Ocupa el círculo a solas y empuja a quien intente entrar.
- **Silla libre**. Corre a un cojín cuando cambie la luz. Desde tres jugadores.
- **Canasta**. Atrapa frutas, busca las doradas y esquiva las piedras.
- **Estela**. Guía tu ficha en movimiento y salta para cruzar los rastros.
- **Anzuelo**. Acércate a la sombra de un pez y lanza el anzuelo.
- **Portería propia**. Defiende tu arco y patea hacia el de otra persona.
- **Quemados**. Recoge las pelotas, apunta y lánzalas.
- **¿Más o menos?**. Compara dos datos y acierta si el segundo valor es mayor o menor.
- **Al tanteo**. Envía la estimación más cercana a la respuesta.

La tele pone música y efectos de sonido. Se activan con el primer toque en la tele y se silencian desde la barra superior.

Elige una secuencia desde la galería o usa **Party rápido** para jugar cinco minijuegos distintos al azar con un marcador común. Entre rondas, con dos o más personas conectadas, el grupo puede votar desde el teléfono en «¿Quién del grupo?» y ver el recuento en la tele. Esos votos no afectan el marcador.

En los juegos de acción la tele simula la partida y cada teléfono manda su joystick. En una compu, las flechas o WASD mueven la ficha y la barra espaciadora usa el botón. En Turbo, las flechas izquierda y derecha también cuentan. Las instrucciones y los resultados tienen su propia cuenta regresiva. Desde el marcador final, el anfitrión puede arrancar la revancha de inmediato o volver a la sala para elegir otros juegos. Los dos caminos conservan el código y a los jugadores.

## Publicar

1. Añade el proyecto a un repositorio de GitHub. El flujo de publicación automático usa la rama `main` y admite ejecución manual.
2. Con una cuenta de Cloudflare, ejecuta `npm exec wrangler login` y luego `npm run deploy:server`. Wrangler crea la migración de SQLite y muestra la URL HTTPS del Worker.
3. En el repositorio de GitHub, configura `VITE_API_URL` como variable de Actions con esa URL. En **Settings → Pages**, elige **GitHub Actions** como fuente.
4. Ejecuta **Publicar en GitHub Pages** y abre la URL de Pages. La web usa la ruta relativa del repositorio y los enlaces de sala funcionan con el fragmento `#entrar/CÓDIGO`.

Al confirmar una publicación, comparte el [enlace para abrir JuegoParty](https://hugofer27.github.io/PartyGame/). La esquina inferior izquierda muestra la versión y el identificador corto del commit publicado durante toda la partida.

## Código y comprobaciones

- `web/` contiene las vistas adaptables de la tele y el control. `games.ts` pinta los juegos por pasos y `live.ts` corre la física de los juegos en vivo y el joystick.
- `server/` contiene las reglas y el Worker. Cada sala tiene su Durable Object con SQLite. El servidor valida las acciones, programa los cambios de ronda y reparte por WebSocket la información pública y privada. `minigames.ts` define los juegos por pasos y `content.ts` guarda preguntas, palabras y listas. El joystick se reenvía directo a la tele sin guardarse.
- `shared/` define los mensajes y los límites compartidos.

```sh
npm run check
npm test
npm run build
```
