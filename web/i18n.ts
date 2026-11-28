export type Language = 'es' | 'en'
let current: Language = 'es'
try { if (localStorage.getItem('juegoparty:idioma') === 'en') current = 'en' } catch { /* Storage may be unavailable. */ }
document.documentElement.lang = current

export const language = () => current
export const t = (spanish: string, english: string) => current === 'en' ? english : spanish
export const fraction = (count: number, total: number) => t(`${count} de ${total}`, `${count} of ${total}`)

export function changeLanguage() {
  current = current === 'es' ? 'en' : 'es'
  document.documentElement.lang = current
  try { localStorage.setItem('juegoparty:idioma', current) } catch { /* The current page still updates. */ }
}
