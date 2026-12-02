import { t } from './i18n.ts'
import { icon } from './ui.ts'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let userWantsPlayback: boolean | undefined

export function bindLandingVideo(container: HTMLElement) {
  const video = container.querySelector<HTMLVideoElement>('[data-landing-video]')!
  const button = container.querySelector<HTMLButtonElement>('[data-landing-video-toggle]')!
  if (!video.canPlayType('video/webm; codecs="vp8"')) return

  let inView = true
  let supported = true
  const events = new AbortController()
  const options = { signal: events.signal }

  function updateButton() {
    const playing = !video.paused
    button.innerHTML = icon(playing ? 'pause' : 'play')
    button.setAttribute('aria-label', playing ? t('Pausar video', 'Pause video') : t('Reproducir video', 'Play video'))
  }

  function syncPlayback() {
    if (!supported || !inView || document.hidden || !(userWantsPlayback ?? !reducedMotion.matches)) {
      video.pause()
      return
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.landingVideo!
    void video.play().catch(updateButton)
  }

  button.addEventListener('click', () => {
    userWantsPlayback = video.paused
    syncPlayback()
  }, options)
  video.addEventListener('play', updateButton, options)
  video.addEventListener('pause', updateButton, options)
  video.addEventListener('error', () => {
    supported = false
    button.hidden = true
    video.removeAttribute('src')
    video.load()
  }, options)
  reducedMotion.addEventListener('change', () => {
    userWantsPlayback = undefined
    syncPlayback()
  }, options)
  document.addEventListener('visibilitychange', syncPlayback, options)

  button.hidden = false
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    syncPlayback()
  })
  observer.observe(video)

  return () => {
    events.abort()
    observer.disconnect()
    video.pause()
  }
}
