type Comparison = {
  metric: string
  items: readonly [readonly [name: string, value: number], readonly [name: string, value: number]]
}

export const HIGHER_PAIRS: readonly Comparison[] = [
  // NASA planetary fact sheets: https://nssdc.gsfc.nasa.gov/planetary/factsheet/
  { metric: 'Diámetro ecuatorial (km)', items: [['Tierra', 12_756], ['Marte', 6_792]] },
  { metric: 'Órbita alrededor del Sol (días terrestres, redondeados)', items: [['Venus', 225], ['Marte', 687]] },
  { metric: 'Diámetro ecuatorial (km)', items: [['Júpiter', 142_984], ['Saturno', 120_536]] },
  // PubChem periodic table: https://pubchem.ncbi.nlm.nih.gov/periodic-table/
  { metric: 'Número atómico', items: [['Oxígeno', 8], ['Neón', 10]] },
  { metric: 'Número atómico', items: [['Plata', 47], ['Oro', 79]] },
  { metric: 'Número de cartas', items: [['Baraja francesa sin comodines', 52], ['Baraja española sin ochos ni nueves', 40]] },
  { metric: 'Número de teclas', items: [['Piano estándar', 88], ['Piano de cuatro octavas completas (de do a do)', 49]] },
  { metric: 'Número de pares posibles', items: [['Dos dados de seis caras distintos', 36], ['Dos monedas distintas', 4]] },
  { metric: 'Número de días en un año no bisiesto', items: [['Febrero', 28], ['Abril', 30]] },
  { metric: 'Longitud (metros, redondeados)', items: [['Milla terrestre internacional', 1_609], ['Milla náutica', 1_852]] },
]

export const ESTIMATE_QUESTIONS: readonly { question: string; answer: number }[] = [
  { question: '¿Cuántos segundos hay en 24 horas?', answer: 86_400 },
  { question: '¿Cuántos minutos hay en una semana?', answer: 10_080 },
  { question: '¿Cuántas teclas tiene un piano estándar?', answer: 88 },
  { question: '¿Cuántas casillas individuales tiene un tablero de ajedrez?', answer: 64 },
  { question: '¿Cuántos metros se corren en un maratón oficial?', answer: 42_195 },
  { question: '¿En qué año aterrizó por primera vez una misión tripulada en la Luna?', answer: 1_969 },
  { question: '¿A cuántos kilómetros está la Luna de la Tierra en promedio (redondea a la centena)?', answer: 384_400 },
  { question: '¿Cuántos huesos tiene un esqueleto humano adulto típico?', answer: 206 },
  { question: '¿Cuántos metros hay en una milla náutica?', answer: 1_852 },
  { question: '¿Cuántos segundos dura un partido de fútbol de 90 minutos?', answer: 5_400 },
  { question: '¿Cuántas caras cuadradas hay en total en ocho cubos separados?', answer: 48 },
  { question: '¿A cuántos grados Fahrenheit hierve el agua a presión atmosférica estándar?', answer: 212 },
]
