import { showColors as color } from '../../../tailwind.config.ts'
import { t } from '../../i18n.ts'
import { escape } from '../../ui.ts'
import { BrutalButton } from './BrutalButton.ts'

const reactions = {
  laugh: {
    label: ['Carcajada', 'Laugh'],
    art: `<circle cx="24" cy="24" r="17" fill="${color.volt}"/><path d="m13 20 4-4 4 4m6 0 4-4 4 4M15 25h18c-1 15-17 15-18 0Z" fill="${color.ink}"/><path d="M20 34q4-5 9 0" stroke="${color.magenta}"/>`,
  },
  boo: {
    label: ['Tomate', 'Boo'],
    art: `<path d="M24 17C9 7 3 22 9 33c6 11 24 11 30 0 6-11 0-26-15-16Z" fill="${color.danger}"/><path d="m24 17-10-6 7 1 2-8 4 8 9 1-9 4 2 5Z" fill="${color.ectoplasm}"/><path d="M13 25q0-6 5-7" stroke="${color.ghost}"/>`,
  },
  fire: {
    label: ['Aplauso', 'Applause'],
    art: `<path d="M25 4c0 7-10 10-8 20-2-1-4-4-5-7-9 11-5 25 11 26 12 1 20-7 17-20-1-4-3-7-5-9 0 8-4 9-4 9 1-8-2-15-6-19Z" fill="${color.spark}"/><path d="M24 26c-1 5-7 6-7 11 1 8 14 8 15 0 0-5-4-6-8-11Z" fill="${color.volt}"/>`,
  },
  shock: {
    label: ['Impactado', 'Shocked'],
    art: `<path d="M7 24a17 17 0 0 1 34 0v9l-6-3-4 8-7-4-7 4-4-8-6 3Z" fill="${color.crt}"/><path d="m13 18 5-2m12 0 5 2m-18 4v2m14-2v2" fill="none"/><ellipse cx="24" cy="28" rx="3" ry="4" fill="${color.ink}"/>`,
  },
} satisfies Record<string, { label: [string, string]; art: string }>

export type Reaction = keyof typeof reactions

function reactionSVG(kind: Reaction) {
  return `<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="${color.ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${reactions[kind].art}</svg>`
}

export function ReactionBar() {
  return `<div class="gh-reactions" role="group" aria-label="${t('Reacciones rápidas', 'Quick reactions')}">
    ${(Object.keys(reactions) as Reaction[]).map((kind) => {
      const label = escape(t(...reactions[kind].label))
      return BrutalButton(`${reactionSVG(kind)}<span>${label}</span>`, {
        tone: 'light', className: 'gh-reaction', attributes: `data-ui="reaction" data-id="${kind}"`,
      })
    }).join('')}
    <p class="sr-only" data-reaction-status role="status"></p>
  </div>`
}

export function previewReaction(button: HTMLElement, onReaction: (kind: Reaction) => void) {
  const key = button.dataset.id ?? ''
  if (!Object.hasOwn(reactions, key)) return
  const kind = key as Reaction
  const label = t(...reactions[kind].label)
  const status = button.parentElement?.querySelector('[data-reaction-status]')
  if (status) status.textContent = label
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    button.getAnimations().forEach((animation) => animation.cancel())
    button.animate([{ scale: '1' }, { scale: '1.08 .86' }, { scale: '1' }], { duration: 240 })
  }
  onReaction(kind)
}

export function showReactionSticker(stage: HTMLElement, kind: Reaction) {
  stage.querySelector('.gh-reaction-sticker')?.remove()
  const sticker = document.createElement('span')
  sticker.className = 'gh-reaction-sticker'
  sticker.setAttribute('aria-hidden', 'true')
  sticker.innerHTML = reactionSVG(kind)
  stage.append(sticker)
  sticker.addEventListener('animationend', () => sticker.remove(), { once: true })
}
