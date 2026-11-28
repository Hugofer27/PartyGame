import type { Action, Message, Session } from '../shared/protocol.ts'

const API_BASE = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, '')

export async function enterRoom(code?: string, name?: string): Promise<Session> {
  const path = code ? `/api/rooms/${code}/join` : '/api/rooms'
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      ...(code && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }),
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new Error('No logramos conectar con el servidor. Intenta otra vez.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.token) throw new Error(data?.message ?? 'El servidor de salas no está disponible en este momento.')
  return data
}

export function connect(
  session: Session,
  onMessage: (message: Message) => void,
  onStatus: (status: 'connecting' | 'live' | 'retrying') => void,
) {
  const url = new URL(`${API_BASE}/api/rooms/${session.code}/socket`)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  let socket: WebSocket | undefined
  let attempts = 0
  let stopped = false
  let authenticated = false
  let lastHeard = 0
  let retry: ReturnType<typeof setTimeout>
  let heartbeat: ReturnType<typeof setInterval>
  let deadline: ReturnType<typeof setTimeout>

  function open() {
    onStatus(attempts ? 'retrying' : 'connecting')
    const current = socket = new WebSocket(url)
    authenticated = false
    deadline = setTimeout(() => current.close(), 10_000)

    current.onopen = () => {
      if (stopped || current !== socket) return
      lastHeard = Date.now()
      current.send(JSON.stringify({ type: 'auth', token: session.token }))
      heartbeat = setInterval(() => {
        if (Date.now() - lastHeard > 35_000) current.close()
        else if (current.readyState === WebSocket.OPEN) current.send('ping')
      }, 12_000)
    }

    current.onmessage = (event) => {
      if (stopped || current !== socket) return
      lastHeard = Date.now()
      if (event.data === 'pong') return
      const message = JSON.parse(event.data) as Message
      if (message.type === 'state' && !authenticated) {
        authenticated = true
        attempts = 0
        clearTimeout(deadline)
        onStatus('live')
      }
      if (message.type === 'error' && message.fatal) stopped = true
      onMessage(message)
    }

    current.onclose = (event) => {
      clearInterval(heartbeat)
      clearTimeout(deadline)
      authenticated = false
      if (stopped) return
      if (event.code === 4001) {
        onMessage({ type: 'error', message: 'Tu acceso a esta sala ya no es válido.', fatal: true })
        return
      }
      onStatus('retrying')
      retry = setTimeout(open, Math.min(800 * 2 ** attempts++, 8000))
    }
  }

  open()
  return {
    send(action: Action) {
      if (!authenticated || socket?.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(action))
      return true
    },
    close() {
      stopped = true
      clearTimeout(retry)
      clearTimeout(deadline)
      clearInterval(heartbeat)
      socket?.close(1000)
    },
  }
}
