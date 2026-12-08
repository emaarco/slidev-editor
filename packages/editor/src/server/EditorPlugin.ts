import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { ROUTES } from '../shared/protocol.ts'
import { readJsonBody, replyJson } from './http/json.ts'
import { parseTextCommit, parseTextTarget } from './http/requestParsers.ts'
import { requestRefusal } from './http/requestRefusal.ts'
import type { SlidevDeck } from './SlidevDeck.ts'
import { DeckSources } from './text/DeckSources.ts'
import { TextEditService } from './text/TextEditService.ts'

export const PLUGIN_NAME = 'slidev-addon-editor'

/**
 * The dev-server side of the addon: text resolve and commit. Registered only for `slidev dev` (see
 * `setup/vite-plugins.ts`); a built or exported deck has none of it.
 */
export function editorPlugin(deck: SlidevDeck): Plugin {
  return {
    name: PLUGIN_NAME,
    apply: 'serve',
    configureServer(server) {
      const routes = new EditRoutes(server.config.base, new TextEditService(new DeckSources(deck), deck.userRoot))
      server.middlewares.use((request, response, next) => {
        routes.handle(request, response, next).catch((error: unknown) => {
          server.config.logger.error(`[slidev-addon-editor] ${String(error)}`)
          replyJson(response, 500, {
            ok: false,
            reason: 'invalid-request',
            message: 'The dev server could not complete the edit.',
          })
        })
      })
    },
  }
}

class EditRoutes {
  constructor(
    private readonly base: string,
    private readonly text: TextEditService,
  ) {}

  async handle(request: IncomingMessage, response: ServerResponse, next: () => void): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://deck')
    const route = Object.entries(ROUTES).find(([, path]) => url.pathname === `${this.base}${path}`)?.[0] as
      keyof typeof ROUTES | undefined
    if (!route) return next()

    const isWrite = request.method === 'POST'
    const refusal = requestRefusal(request, { write: isWrite })
    if (refusal) return replyJson(response, 403, { ok: false, reason: 'forbidden', message: refusal })
    if (!isWrite) return replyJson(response, 405, { ok: false, reason: 'invalid-request', message: 'Use POST.' })

    const body = await readJsonBody(request)
    if (route === 'textResolve') {
      const target = parseTextTarget(body)
      return target ? replyJson(response, 200, await this.text.resolve(target)) : EditRoutes.invalid(response)
    }
    const commit = parseTextCommit(body)
    return commit ? replyJson(response, 200, await this.text.commit(commit)) : EditRoutes.invalid(response)
  }

  private static invalid(response: ServerResponse): void {
    replyJson(response, 400, {
      ok: false,
      reason: 'invalid-request',
      message: 'The request is not a valid edit request.',
    })
  }
}
