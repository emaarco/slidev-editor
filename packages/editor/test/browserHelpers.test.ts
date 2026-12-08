import type { IncomingMessage } from 'node:http'
import { describe, expect, it } from 'vitest'
import { isPropText } from '../src/client/dom/propText.ts'
import { resolveAssetUrl } from '../src/client/editors/resolveAssetUrl.ts'
import { requestRefusal } from '../src/server/http/requestRefusal.ts'

describe('resolveAssetUrl', () => {
  const origin = 'http://localhost:3030'
  it('keeps root-relative URLs and adds the base to deck-relative ones', () => {
    expect(resolveAssetUrl('/diagram.bpmn', '/', origin)).toBe('/diagram.bpmn')
    expect(resolveAssetUrl('resources/a/x.excalidraw.svg', '/talk/', origin)).toBe('/talk/resources/a/x.excalidraw.svg')
    expect(resolveAssetUrl('./x.bpmn?v=2', '/', origin)).toBe('/x.bpmn')
  })

  it('accepts same-origin absolute URLs and refuses others', () => {
    expect(resolveAssetUrl('http://localhost:3030/x.bpmn', '/', origin)).toBe('/x.bpmn')
    expect(resolveAssetUrl('https://example.com/x.bpmn', '/', origin)).toBeNull()
    expect(resolveAssetUrl('//example.com/x.bpmn', '/', origin)).toBeNull()
    expect(resolveAssetUrl('data:image/svg+xml,<svg/>', '/', origin)).toBeNull()
  })
})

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

describe('isPropText', () => {
  const figure = {
    element: {} as Element,
    componentName: 'Figure',
    props: { src: 'compose.excalidraw.svg', caption: 'A figure that  shows\nan .excalidraw.svg' },
  }
  it('treats a component prop shown as text as text', () => {
    expect(isPropText(' A figure that shows an .excalidraw.svg ', figure)).toBe(true)
  })
  it('leaves other text in the component to its editor', () => {
    expect(
      isPropText('Hello from a text file.', { ...figure, componentName: 'TextFile', props: { src: '/hello.txt' } }),
    ).toBe(false)
    expect(isPropText('', figure)).toBe(false)
  })
  it('does not apply to plain elements', () => {
    expect(isPropText('compose.excalidraw.svg', { ...figure, componentName: null })).toBe(false)
  })
})
