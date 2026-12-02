type Options = {
  tone?: 'play' | 'light' | 'dark'
  className?: string
  attributes?: string
  type?: 'button' | 'submit'
}

export function BrutalButton(content: string, { tone = 'play', className = '', attributes = '', type = 'button' }: Options = {}) {
  return `<button type="${type}" class="gh-button gh-button--${tone} ${className}" ${attributes}>${content}</button>`
}
