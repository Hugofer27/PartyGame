import { escape } from '../../ui.ts'

export function TimerPill(label: string) {
  return `<span class="gh-timer" data-clock aria-label="${escape(label)}">–</span>`
}
