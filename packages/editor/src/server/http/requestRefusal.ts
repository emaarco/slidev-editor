import type { IncomingMessage } from 'node:http'
import { isLoopbackHost } from '../../shared/loopback.ts'

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/**
 * Why a request may not use the edit endpoints, or null if it may: only a browser on the machine that runs `slidev`,
 * on a page of the deck itself. `slidev --remote` shares the dev server with an audience; they can watch, not write.
 */
export function requestRefusal(request: IncomingMessage, { write }: { write: boolean }): string | null {
  const forwarded = String(request.headers['x-forwarded-for'] ?? '')
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean)
  const loopback = [request.socket.remoteAddress ?? '', ...forwarded].every((address) =>
    LOOPBACK_ADDRESSES.has(address),
  )
  if (!loopback || !isLoopbackHost(hostnameOf(request.headers.host ?? '')))
    return 'Editing is only possible from the computer that runs `slidev`.'
  if (!write) return null

  const origin = request.headers.origin
  if (origin) {
    try {
      if (new URL(origin).host !== request.headers.host) return 'The request comes from another site.'
    } catch {
      return 'The request comes from another site.'
    }
  }
  // JSON only: a form on another site cannot send it without a CORS preflight, which these endpoints never answer.
  if (!request.headers['content-type']?.startsWith('application/json')) return 'Send JSON.'
  return null
}

/** `localhost:3030` → `localhost`, `[::1]:3030` → `[::1]`. */
function hostnameOf(host: string): string {
  return host.replace(/:\d+$/, '')
}
