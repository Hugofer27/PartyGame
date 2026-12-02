type Options = {
  tone?: 'dark' | 'light'
  className?: string
  attributes?: string
  tag?: 'section' | 'article' | 'div'
}

export function BrutalCard(content: string, { tone = 'dark', className = '', attributes = '', tag = 'section' }: Options = {}) {
  return `<${tag} class="gh-card gh-card--${tone} ${className}" ${attributes}>${content}</${tag}>`
}
