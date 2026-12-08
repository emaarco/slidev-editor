import type { IncomingMessage } from 'node:http'
import { describe, expect, it } from 'vitest'
import { requestRefusal } from '../src/server/http/requestRefusal.ts'

function request(headers: Record<string, string>, remoteAddress = '127.0.0.1'): IncomingMessage {
  return { headers, socket: { remoteAddress } } as unknown as IncomingMessage
}

describe('requestRefusal', () => {
  const json = { host: 'localhost:3030', origin: 'http://localhost:3030', 'content-type': 'application/json' }

  it('lets a JSON write from the deck on this machine through', () => {
    expect(requestRefusal(request(json), { write: true })).toBeNull()
    expect(
      requestRefusal(request({ ...json, host: 'my-talk.localhost', origin: 'https://my-talk.localhost' }), {
        write: true,
      }),
    ).toBeNull()
  })

  it('refuses other machines, even behind a forwarding proxy', () => {
    expect(requestRefusal(request(json, '192.168.1.20'), { write: false })).toMatch(/computer that runs/)
    expect(requestRefusal(request({ ...json, 'x-forwarded-for': '203.0.113.5' }), { write: false })).toMatch(
      /computer that runs/,
    )
  })

  it('refuses a rebound host name, another origin and non-JSON writes', () => {
    expect(requestRefusal(request({ ...json, host: 'evil.example:3030' }), { write: false })).toMatch(
      /computer that runs/,
    )
    expect(requestRefusal(request({ ...json, origin: 'http://evil.example' }), { write: true })).toMatch(/another site/)
    expect(requestRefusal(request({ ...json, 'content-type': 'text/plain' }), { write: true })).toBe('Send JSON.')
  })
})

describe('isLoopbackHost', () => {
  it('accepts names that always mean this machine and nothing else', async () => {
    const { isLoopbackHost } = await import('../src/shared/loopback.ts')
    for (const host of ['localhost', '127.0.0.1', '[::1]', 'my-talk.localhost'])
      expect(isLoopbackHost(host), host).toBe(true)
    for (const host of ['192.168.1.20', 'evil.example', 'localhost.evil.example'])
      expect(isLoopbackHost(host), host).toBe(false)
  })
})
