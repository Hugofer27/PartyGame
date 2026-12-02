export const showColors = {
  midnight: '#120B24',
  mansion: '#211640',
  ghost: '#F4F1FF',
  ink: '#07040F',
  ectoplasm: '#39FF88',
  magenta: '#FF2E93',
  volt: '#FFE600',
  crt: '#00E5FF',
  success: '#2EE578',
  danger: '#FF3B5C',
  spark: '#FF9F1C',
} as const

export default {
  theme: {
    extend: {
      colors: showColors,
      fontFamily: {
        display: ['Bricolage Grotesque', 'Bricolage Grotesque Variable', 'sans-serif'],
        sans: ['Plus Jakarta Sans', 'Plus Jakarta Sans Variable', 'sans-serif'],
        mono: ['Space Mono', 'monospace'],
      },
    },
  },
}
