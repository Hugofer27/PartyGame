type WhoQuestionCategory = 'despistes' | 'chat' | 'fiesta' | 'aventuras' | 'espectaculo' | 'equipo'

type WhoQuestion = Readonly<{
  id: string
  category: WhoQuestionCategory
  es: string
  en: string
}>

/** Preguntas para votar por una persona del grupo entre minijuegos. El id identifica ambas traducciones. */
export const WHO_QUESTIONS: readonly WhoQuestion[] = [
  {
    id: 'saludo-equivocado',
    category: 'despistes',
    es: '¿Quién saludaría con toda confianza a alguien que ni conoce?',
    en: 'Who would wave confidently at a complete stranger?',
  },
  {
    id: 'lentes-puestos',
    category: 'despistes',
    es: '¿Quién buscaría sus lentes mientras los trae puestos?',
    en: 'Who would look for their glasses while wearing them?',
  },
  {
    id: 'chat-equivocado',
    category: 'despistes',
    es: '¿Quién mandaría un chisme al chat donde está la persona del chisme?',
    en: 'Who would send gossip to the group chat with the person it’s about?',
  },
  {
    id: 'ida-por-pan',
    category: 'despistes',
    es: '¿Quién saldría por pan y volvería con todo menos el pan?',
    en: 'Who would go out for bread and come back with everything except bread?',
  },
  {
    id: 'puerta-empujar',
    category: 'despistes',
    es: '¿Quién forcejearía con una puerta antes de leer «jale»?',
    en: 'Who would wrestle with a door before noticing the sign says “pull”?',
  },
  {
    id: 'foto-timer',
    category: 'despistes',
    es: '¿Quién pondría el temporizador de la foto y se quedaría fuera?',
    en: 'Who would set the photo timer and still miss the picture?',
  },
  {
    id: 'aeropuerto-vecino',
    category: 'despistes',
    es: '¿Quién llegaría dos horas antes al aeropuerto equivocado?',
    en: 'Who would get to the wrong airport two hours early?',
  },
  {
    id: 'gracias-igualmente',
    category: 'despistes',
    es: '¿Quién diría «igualmente» cuando le dicen «feliz cumpleaños»?',
    en: 'Who would say “you too” when someone wishes them a happy birthday?',
  },
  {
    id: 'carrito-ajeno',
    category: 'despistes',
    es: '¿Quién se llevaría el carrito de otra persona en el súper?',
    en: 'Who would accidentally walk off with someone else’s shopping cart?',
  },
  {
    id: 'alarma-festivo',
    category: 'despistes',
    es: '¿Quién pondría cinco alarmas y se levantaría temprano en un día festivo?',
    en: 'Who would set five alarms and get up early on a public holiday?',
  },

  {
    id: 'audio-podcast',
    category: 'chat',
    es: '¿Quién mandaría un audio tan largo que merecería su propio podcast?',
    en: 'Who would send a voice note so long it deserves its own podcast?',
  },
  {
    id: 'cien-pestanas',
    category: 'chat',
    es: '¿Quién tendría cien pestañas abiertas y sabría exactamente para qué sirve cada una?',
    en: 'Who would have a hundred tabs open and know exactly what each one is for?',
  },
  {
    id: 'sticker-propio',
    category: 'chat',
    es: '¿Quién haría un sticker de su propia cara para contestar todo?',
    en: 'Who would make a sticker of their own face and use it to reply to everything?',
  },
  {
    id: 'planilla-pizza',
    category: 'chat',
    es: '¿Quién haría una hoja de cálculo para decidir dónde pedir pizza?',
    en: 'Who would make a spreadsheet to decide where to order pizza from?',
  },
  {
    id: 'meme-rescate',
    category: 'chat',
    es: '¿Quién encontraría el meme perfecto en medio de una discusión seria?',
    en: 'Who would find the perfect meme in the middle of a serious debate?',
  },
  {
    id: 'investigacion-menu',
    category: 'chat',
    es: '¿Quién se sabría el menú entero antes de llegar al restaurante?',
    en: 'Who would know the whole menu before getting to the restaurant?',
  },
  {
    id: 'serie-trailer',
    category: 'chat',
    es: '¿Quién tardaría más en elegir una serie que en ver el primer capítulo?',
    en: 'Who would spend longer picking a show than watching the first episode?',
  },
  {
    id: 'una-foto-mas',
    category: 'chat',
    es: '¿Quién diría «una foto más» hasta llenar la galería de todos?',
    en: 'Who would keep saying “one more photo” until everyone’s camera roll is full?',
  },
  {
    id: 'grupo-secreto',
    category: 'chat',
    es: '¿Quién haría otro chat para organizar un plan que ya tiene su propio chat?',
    en: 'Who would start another group chat for a plan that already has its own chat?',
  },
  {
    id: 'video-somos-nosotros',
    category: 'chat',
    es: '¿Quién enviaría un video con «somos nosotros» y acertaría demasiado?',
    en: 'Who would send a video saying “this is us” and be a little too accurate?',
  },

  {
    id: 'karaoke-dueto',
    category: 'fiesta',
    es: '¿Quién se apuntaría a un dueto de karaoke y acabaría cantando las dos partes?',
    en: 'Who would sign up for a karaoke duet and end up singing both parts?',
  },
  {
    id: 'dj-inesperado',
    category: 'fiesta',
    es: '¿Quién pondría una canción que nadie pidió y terminaría con todos cantando?',
    en: 'Who would play a song nobody asked for and get everyone singing along?',
  },
  {
    id: 'despedida-larga',
    category: 'fiesta',
    es: '¿Quién diría «ya me voy» y seguiría en la puerta media hora después?',
    en: 'Who would say “I’m leaving” and still be chatting at the door thirty minutes later?',
  },
  {
    id: 'cocina-reunion',
    category: 'fiesta',
    es: '¿Quién convertiría la cocina en el centro de la fiesta?',
    en: 'Who would turn the kitchen into the center of the party?',
  },
  {
    id: 'silla-guardiana',
    category: 'fiesta',
    es: '¿Quién le guardaría sitio a todo el grupo con una sola chamarra?',
    en: 'Who would save seats for the whole group with a single jacket?',
  },
  {
    id: 'paso-inventado',
    category: 'fiesta',
    es: '¿Quién inventaría un paso de baile y lograría que los demás lo copiaran?',
    en: 'Who would invent a dance move and get everyone else to copy it?',
  },
  {
    id: 'pastel-rescate',
    category: 'fiesta',
    es: '¿Quién aparecería justo cuando alguien corta el pastel?',
    en: 'Who would show up at the exact moment someone cuts the cake?',
  },
  {
    id: 'anfitrion-improvisado',
    category: 'fiesta',
    es: '¿Quién haría de anfitrión aunque la fiesta sea en casa de otra persona?',
    en: 'Who would end up hosting even though the party is at someone else’s place?',
  },
  {
    id: 'apodo-nuevo',
    category: 'fiesta',
    es: '¿Quién pondría un apodo en la fiesta que duraría todo el año?',
    en: 'Who would come up with a nickname at the party that sticks all year?',
  },
  {
    id: 'ultima-ronda',
    category: 'fiesta',
    es: '¿Quién propondría «una última ronda» justo cuando todos se están despidiendo?',
    en: 'Who would suggest “one last round” right as everyone is saying goodbye?',
  },

  {
    id: 'zombis-snacks',
    category: 'aventuras',
    es: '¿Quién se quedaría atrás en un apocalipsis zombi por volver por sus papas?',
    en: 'Who would fall behind in a zombie apocalypse because they went back for their chips?',
  },
  {
    id: 'extraterrestre-tamal',
    category: 'aventuras',
    es: '¿Quién intentaría hacer amistad con un extraterrestre ofreciéndole un tamal?',
    en: 'Who would try to befriend an alien by offering them a tamale?',
  },
  {
    id: 'isla-cafeteria',
    category: 'aventuras',
    es: '¿Quién acabaría abriendo una cafetería en una isla desierta?',
    en: 'Who would end up opening a café on a deserted island?',
  },
  {
    id: 'escape-pista-falsa',
    category: 'aventuras',
    es: '¿Quién se obsesionaría con un florero que ni siquiera es una pista en un escape room?',
    en: 'Who would obsess over a vase that isn’t even a clue in an escape room?',
  },
  {
    id: 'viaje-sin-mapa',
    category: 'aventuras',
    es: '¿Quién tomaría un atajo y terminaría encontrando el mejor lugar del viaje?',
    en: 'Who would take a shortcut and stumble across the best spot of the trip?',
  },
  {
    id: 'fantasma-vecino',
    category: 'aventuras',
    es: '¿Quién le pediría al fantasma de la casa que ya no haga ruido de noche?',
    en: 'Who would ask the house ghost to keep the noise down at night?',
  },
  {
    id: 'tesoro-mercado',
    category: 'aventuras',
    es: '¿Quién compraría un mapa del tesoro en un mercado y se pondría a seguirlo?',
    en: 'Who would buy a treasure map at a market and actually follow it?',
  },
  {
    id: 'viaje-tiempo-comida',
    category: 'aventuras',
    es: '¿Quién viajaría en el tiempo solo para probar su comida favorita por primera vez?',
    en: 'Who would time-travel just to try their favorite food for the first time again?',
  },
  {
    id: 'dragon-mascota',
    category: 'aventuras',
    es: '¿Quién se traería un dragón a casa diciendo que es chiquito y no estorba?',
    en: 'Who would bring home a dragon and insist it’s tiny and won’t take up any space?',
  },
  {
    id: 'campamento-maleta',
    category: 'aventuras',
    es: '¿Quién llevaría una almohada enorme a un campamento de una sola noche?',
    en: 'Who would bring a huge pillow on a one-night camping trip?',
  },

  {
    id: 'anuncio-cuchara',
    category: 'espectaculo',
    es: '¿Quién podría venderte una cuchara en un anuncio de medianoche?',
    en: 'Who could sell you a spoon in a late-night infomercial?',
  },
  {
    id: 'documental-fila',
    category: 'espectaculo',
    es: '¿Quién narraría la fila del súper como si fuera un documental de naturaleza?',
    en: 'Who would narrate the supermarket line like a nature documentary?',
  },
  {
    id: 'cameo-novela',
    category: 'espectaculo',
    es: '¿Quién se robaría la escena en una telenovela con solo una mirada?',
    en: 'Who could steal the scene in a soap opera with one look?',
  },
  {
    id: 'concurso-sandwich',
    category: 'espectaculo',
    es: '¿Quién presentaría un sándwich como si estuviera en la final de un concurso de cocina?',
    en: 'Who would present a sandwich like they were in the final of a cooking show?',
  },
  {
    id: 'entrevista-mascota',
    category: 'espectaculo',
    es: '¿Quién entrevistaría a su mascota y también haría su voz para responder?',
    en: 'Who would interview their pet and do the pet’s voice for the answers?',
  },
  {
    id: 'museo-inventado',
    category: 'espectaculo',
    es: '¿Quién se haría pasar por guía de museo y contaría la historia de un banco?',
    en: 'Who would pretend to be a museum guide and tell you the history of a bench?',
  },
  {
    id: 'villano-discurso',
    category: 'espectaculo',
    es: '¿Quién haría el mejor discurso de villano antes de perder por hablar demasiado?',
    en: 'Who would give the best villain speech, then lose because they talked too long?',
  },
  {
    id: 'pasarela-piyama',
    category: 'espectaculo',
    es: '¿Quién convertiría una salida en pijama en un desfile de moda?',
    en: 'Who would turn going out in pajamas into a fashion show?',
  },
  {
    id: 'estatua-cara',
    category: 'espectaculo',
    es: '¿Quién aguantaría más tiempo sin reírse haciendo de estatua viviente?',
    en: 'Who could stay in character as a living statue the longest without laughing?',
  },
  {
    id: 'doblaje-pelicula',
    category: 'espectaculo',
    es: '¿Quién doblaría una película entera haciendo la voz de todos los personajes?',
    en: 'Who could dub a whole movie by doing every character’s voice?',
  },

  {
    id: 'complice-sorpresa',
    category: 'equipo',
    es: '¿A quién elegirías para organizar una sorpresa sin que se entere nadie?',
    en: 'Who would you pick to organize a surprise without anyone finding out?',
  },
  {
    id: 'problema-cinta',
    category: 'equipo',
    es: '¿Quién resolvería un problema enorme con cinta, tijeras y cinco minutos?',
    en: 'Who would solve a huge problem with tape, scissors and five minutes?',
  },
  {
    id: 'reglas-rapidas',
    category: 'equipo',
    es: '¿Quién explicaría un juego complicado mientras los demás ya están jugando?',
    en: 'Who could explain a complicated game while everyone else is already playing?',
  },
  {
    id: 'negocia-papas',
    category: 'equipo',
    es: '¿Quién negociaría que las últimas papas alcancen para toda la mesa?',
    en: 'Who would negotiate a way to share the last few chips with the whole table?',
  },
  {
    id: 'mediacion-ventana',
    category: 'equipo',
    es: '¿Quién resolvería la discusión por el asiento de la ventana sin un solo drama?',
    en: 'Who would settle the debate over the window seat without any drama?',
  },
  {
    id: 'equipo-trivia',
    category: 'equipo',
    es: '¿A quién escogerías para responder una pregunta absurda de cultura general?',
    en: 'Who would you pick to answer a wildly random trivia question?',
  },
  {
    id: 'plan-b-lluvia',
    category: 'equipo',
    es: '¿Quién improvisaría el mejor plan B si empieza a llover?',
    en: 'Who would come up with the best backup plan if it starts raining?',
  },
  {
    id: 'barra-equipo',
    category: 'equipo',
    es: '¿Quién inventaría una porra para el equipo en menos de un minuto?',
    en: 'Who would come up with a team chant in under a minute?',
  },
  {
    id: 'cumple-recordado',
    category: 'equipo',
    es: '¿Quién se acordaría de todos los cumpleaños sin mirar el calendario?',
    en: 'Who would remember everyone’s birthday without checking the calendar?',
  },
  {
    id: 'segundo-intento',
    category: 'equipo',
    es: '¿Quién sería la primera persona en pedir revancha después de perder por paliza?',
    en: 'Who would be first to ask for a rematch after losing by a mile?',
  },
]
