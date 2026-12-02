import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import packageInfo from './package.json' with { type: 'json' }

function lanHost() {
  const override = process.env.JUEGOPARTY_LAN_HOST
  if (override && isIPv4(override)) return override

  const candidates = Object.entries(networkInterfaces()).flatMap(([name, addresses]) => {
    if (/vethernet|vbox|vmnet|docker|tailscale|wireguard|vpn|loopback/i.test(name)) return []
    return (addresses ?? [])
      .filter(({ family, internal, address }) => family === 'IPv4' && !internal && !address.startsWith('169.254.'))
      .map(({ address }) => ({ name, address }))
  })
  return candidates.find(({ name }) => /wi-?fi|wlan|wireless/i.test(name))?.address ?? candidates[0]?.address ?? ''
}

export default defineConfig(({ command }) => ({
  base: './',
  plugins: [tailwindcss()],
  define: {
    __JUEGOPARTY_LAN_HOST__: JSON.stringify(command === 'serve' ? lanHost() : ''),
    __JUEGOPARTY_VERSION__: JSON.stringify(packageInfo.version),
    __JUEGOPARTY_REVISION__: JSON.stringify(command === 'build' ? process.env.GITHUB_SHA?.slice(0, 7) ?? '' : ''),
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } },
  },
}))
