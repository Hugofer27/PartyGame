import { DurableObject } from 'cloudflare:workers'
import { ROOM_CODE, type Role, type Session } from '../shared/protocol.ts'
import { act, advanceTime, authenticate, createRoom, IDLE_MS, joinRoom, nextRoomEvent, restoreRoundTimer, snapshot, type Member, type Room } from './game.ts'

interface Env { ROOMS: DurableObjectNamespace<PartyRoom> }

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const STATE_KEY = 'room'
const JSON_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
}

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: JSON_HEADERS })
}

function error(message: string, status: number) {
  return json({ message }, status)
}

function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (byte) => CODE_CHARS[byte & 31]).join('')
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
}

async function readName(request: Request) {
  if (Number(request.headers.get('Content-Length')) > 512) return
  try {
    const body = await request.text()
    if (body.length > 512) return
    const name = asRecord(JSON.parse(body))?.name
    if (typeof name !== 'string') return
    const clean = name.normalize('NFC').trim().replace(/\s+/gu, ' ')
    if (clean.length && [...clean].length <= 18 && !/[\p{Cc}\p{Cf}]/u.test(clean)) return clean
  } catch { return }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: JSON_HEADERS })
    if (request.method === 'POST' && path === '/api/rooms') {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = newCode()
        const stub = env.ROOMS.getByName(code)
        const response = await stub.fetch(new Request(`https://room.internal/create/${code}`, { method: 'POST' }))
        if (response.status !== 409) return response
      }
      return error('No pudimos reservar un código. Intenta otra vez.', 503)
    }
    const match = path.match(/^\/api\/rooms\/([^/]+)\/(join|socket)$/)
    if (match) {
      const [, code, kind] = match
      if (!ROOM_CODE.test(code)) return error('Revisa el código de la sala.', 400)
      if ((kind === 'join' && request.method === 'POST') || (kind === 'socket' && request.method === 'GET')) {
        return env.ROOMS.getByName(code).fetch(request)
      }
    }
    return error('No encontramos esa dirección.', 404)
  },
} satisfies ExportedHandler<Env>

export class PartyRoom extends DurableObject<Env> {
  private pending: Promise<unknown> = Promise.resolve()

  private run<T>(work: () => Promise<T>): Promise<T> {
    const result = this.pending.then(work)
    this.pending = result.catch(() => undefined)
    return result
  }

  private save(room: Room) {
    return this.ctx.storage.transaction(async (tx) => {
      await tx.put(STATE_KEY, room)
      await tx.setAlarm(nextRoomEvent(room))
    })
  }

  private async load() {
    const room = await this.ctx.storage.get<Room>(STATE_KEY)
    const now = Date.now()
    if (room && room.expiresAt > now) {
      if (restoreRoundTimer(room, now)) await this.save(room)
      return room
    }
    if (room) {
      for (const socket of this.ctx.getWebSockets()) this.reject(socket, 'Esta sala ya caducó.')
      await this.ctx.storage.deleteAlarm()
      await this.ctx.storage.deleteAll()
    }
  }

  private member(socket: WebSocket): Member | undefined {
    return socket.deserializeAttachment() ?? undefined
  }

  private online() {
    const ids = this.ctx.getWebSockets().filter((socket) => socket.readyState === 1).map((socket) => this.member(socket)?.id)
    return new Set(ids.filter((id): id is string => Boolean(id)))
  }

  private send(socket: WebSocket, payload: unknown) {
    if (socket.readyState === 1) {
      try { socket.send(JSON.stringify(payload)) } catch { /* The player disconnected during delivery. */ }
    }
  }

  private reject(socket: WebSocket, message: string) {
    this.send(socket, { type: 'error', message, fatal: true })
    if (socket.readyState === 1) socket.close(4001, 'Sesión inválida')
  }

  private broadcast(room: Room) {
    const online = this.online()
    const now = Date.now()
    for (const socket of this.ctx.getWebSockets()) {
      const member = this.member(socket)
      if (!member) continue
      if (member.id && !room.players.some(({ id }) => id === member.id)) {
        this.reject(socket, 'El anfitrión te quitó de la sala. Puedes volver a entrar.')
      } else {
        this.send(socket, snapshot(room, member, online, now))
      }
    }
  }

  fetch(request: Request) {
    return this.run(async () => {
      const path = new URL(request.url).pathname
      const room = await this.load()
      if (path.startsWith('/create/')) {
        if (room) return error('Código ocupado.', 409)
        const fresh = createRoom(path.split('/')[2], Date.now())
        await this.save(fresh)
        return this.session(fresh, fresh.hostToken, 'host')
      }
      if (path.endsWith('/join')) {
        if (!room) return error('Esa sala no existe o ya caducó. Revisa el código.', 404)
        const name = await readName(request)
        if (!name) return error('Escribe un apodo de 1 a 18 caracteres.', 400)
        const player = joinRoom(room, name)
        if (typeof player === 'string') return error(player, 409)
        room.expiresAt = Date.now() + IDLE_MS
        await this.save(room)
        this.broadcast(room)
        return this.session(room, player.token, 'player')
      }
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return error('Se requiere WebSocket.', 426)
      if (this.ctx.getWebSockets().length >= 40) return error('Hay demasiadas conexiones abiertas para esta sala.', 429)
      const { 0: client, 1: server } = new WebSocketPair()
      this.ctx.acceptWebSocket(server)
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
      return new Response(null, { status: 101, webSocket: client })
    })
  }

  private session(room: Room, token: string, role: Role) {
    return json({ code: room.code, token, role } satisfies Session, 201)
  }

  /** El joystick va directo a la tele: no toca el estado guardado ni espera la cola. */
  private relay(socket: WebSocket, message: string) {
    const member = this.member(socket)
    if (member?.role !== 'player' || !member.id || message.length > 200) return
    let input: Record<string, unknown> | undefined
    try { input = asRecord(JSON.parse(message)) } catch { return }
    const axis = (value: unknown) => Number.isFinite(value) ? Math.max(-100, Math.min(100, Math.round(value as number))) : 0
    const b = Number.isInteger(input?.b) ? (input!.b as number) & 0xffff : 0
    const payload = { type: 'input', id: member.id, x: axis(input?.x), y: axis(input?.y), b }
    for (const target of this.ctx.getWebSockets()) if (this.member(target)?.role === 'host') this.send(target, payload)
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    if (typeof message === 'string' && message.startsWith('{"type":"input"')) { this.relay(socket, message); return }
    return this.run(async () => {
      const room = await this.load()
      if (!room) { this.reject(socket, 'Esta sala ya caducó.'); return }
      if (typeof message !== 'string' || message.length > 32_000) {
        this.send(socket, { type: 'error', message: 'El mensaje es demasiado grande o tiene un formato inválido.' })
        return
      }
      let input: Record<string, unknown> | undefined
      try { input = asRecord(JSON.parse(message)) } catch { /* Returned below. */ }
      if (!input) { this.send(socket, { type: 'error', message: 'Acción inválida.' }); return }

      const now = Date.now()
      const online = this.online()
      let changed = advanceTime(room, now, online)
      const member = this.member(socket)
      if (!member) {
        const identity = input.type === 'auth' ? authenticate(room, input.token) : undefined
        if (identity) { socket.serializeAttachment(identity); changed = true }
        else this.reject(socket, 'Tu acceso a esta sala ya no es válido.')
      } else {
        const problem = act(room, member, input, now, online)
        if (problem) this.send(socket, { type: 'error', message: problem })
        else if (problem === undefined) { room.expiresAt = now + IDLE_MS; changed = true }
      }
      if (changed) {
        await this.save(room)
        this.broadcast(room)
      }
    })
  }

  webSocketClose(socket: WebSocket, code: number) {
    socket.serializeAttachment(null)
    if (socket.readyState === 2) socket.close(code === 1000 ? 1000 : 1011)
    return this.run(async () => {
      const room = await this.load()
      if (room) this.broadcast(room)
    })
  }

  webSocketError(socket: WebSocket) {
    return this.webSocketClose(socket, 1011)
  }

  alarm() {
    return this.run(async () => {
      const room = await this.load()
      if (!room) return
      const changed = advanceTime(room, Date.now(), this.online())
      await this.save(room)
      if (changed) this.broadcast(room)
    })
  }
}
