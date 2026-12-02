import { showColors as color } from '../../../tailwind.config.ts'

const bands = [color.ghost, color.crt, color.mansion, color.magenta, color.ink]

export function ChannelGlitchTransition() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  document.querySelector('.gh-channel-glitch')?.remove()
  const overlay = document.createElement('div')
  overlay.className = 'gh-channel-glitch'
  overlay.setAttribute('aria-hidden', 'true')
  overlay.innerHTML = `<svg viewBox="0 0 320 180" preserveAspectRatio="none">
    <g>${Array.from({ length: 32 }, (_, index) => {
      const y = (index * 53) % 180
      const x = (index * 67) % 320 - 90
      return `<rect x="${x}" y="${y}" width="${30 + (index * 73) % 225}" height="${1 + index % 5}" fill="${bands[index % bands.length]}"/>`
    }).join('')}</g>
  </svg>`
  document.body.append(overlay)
  overlay.addEventListener('animationend', () => overlay.remove(), { once: true })
}
