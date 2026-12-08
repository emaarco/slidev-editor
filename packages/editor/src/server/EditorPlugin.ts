import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { ROUTES } from '../shared/protocol.ts'
import { AssetMapping, type AssetMappingConfig } from './assets/AssetMapping.ts'
import { AssetPolicy } from './assets/AssetPolicy.ts'
import { AssetStore } from './assets/AssetStore.ts'
import { readJsonBody, replyJson } from './http/json.ts'
import { parseAssetWrite, parseTextCommit, parseTextTarget } from './http/requestParsers.ts'
import { requestRefusal } from './http/requestRefusal.ts'
import type { SlidevDeck } from './SlidevDeck.ts'
import { DeckSources } from './text/DeckSources.ts'
import { TextEditService } from './text/TextEditService.ts'

export const PLUGIN_NAME = 'slidev-addon-editor'

/** What other Vite plugins (editor addons) may call on this one, found by `PLUGIN_NAME` in the resolved config. */
export interface EditorPluginApi {
  /** Allows editors to read and write files with these extensions (e.g. `.bpmn`). `owner` names the addon. */
  allowAssetExtensions(owner: string, extensions: readonly string[]): void
}

/** The deck's `editorAddon:` headmatter. */
interface HeadmatterConfig {
  readonly assets?: readonly AssetMappingConfig[]
}

/**
 * The dev-server side of the addon: text resolve and commit, and asset read and write for editors. Registered only
 * for `slidev dev` (see `setup/vite-plugins.ts`); a built or exported deck has none of it.
 */
export function editorPlugin(deck: SlidevDeck): Plugin & { api: EditorPluginApi } {
  let policy: AssetPolicy | null = null
  const pending: [string, readonly string[]][] = []

  return {
    name: PLUGIN_NAME,
    apply: 'serve',
    api: {
      allowAssetExtensions(owner, extensions) {
        if (policy) policy.allow(owner, extensions)
        else pending.push([owner, extensions])
      },
    },
    configureServer(server) {
      const { base, publicDir } = server.config
      policy = new AssetPolicy(deck.userRoot, publicDir || null, base, () => mappingsOf(deck))
      for (const [owner, extensions] of pending.splice(0)) policy.allow(owner, extensions)
      const routes = new EditRoutes(
        base,
        new TextEditService(new DeckSources(deck), deck.userRoot),
        new AssetStore(policy),
      )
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

/** A Vite plugin for editor addons: allows their file types, through the core plugin's API. */
export function allowEditableAssets(owner: string, extensions: readonly string[]): Plugin {
  return {
    name: `${PLUGIN_NAME}:allow:${owner}`,
    apply: 'serve',
    configResolved(config) {
      const core = config.plugins.find((plugin) => plugin.name === PLUGIN_NAME) as { api?: EditorPluginApi } | undefined
      if (core?.api) core.api.allowAssetExtensions(owner, extensions)
      else
        config.logger.warn(
          `[slidev-addon-editor] ${owner} needs slidev-addon-editor in the deck's addons; its editor cannot save.`,
        )
    },
  }
}

function mappingsOf(deck: SlidevDeck): AssetMapping[] {
  const config = deck.data.headmatter.editorAddon as HeadmatterConfig | undefined
  return (config?.assets ?? []).flatMap((mapping) => {
    try {
      return [new AssetMapping(mapping)]
    } catch {
      return []
    }
  })
}

class EditRoutes {
  constructor(
    private readonly base: string,
    private readonly text: TextEditService,
    private readonly assets: AssetStore,
  ) {}

  async handle(request: IncomingMessage, response: ServerResponse, next: () => void): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://deck')
    const route = Object.entries(ROUTES).find(([, path]) => url.pathname === `${this.base}${path}`)?.[0] as
      keyof typeof ROUTES | undefined
    if (!route) return next()

    const isWrite = request.method === 'POST'
    const refusal = requestRefusal(request, { write: isWrite })
    if (refusal) return replyJson(response, 403, { ok: false, reason: 'forbidden', message: refusal })

    if (route === 'asset' && request.method === 'GET') {
      const result = await this.assets.read(url.searchParams.get('url') ?? '')
      return replyJson(response, result.ok ? 200 : 403, result)
    }
    if (!isWrite) return replyJson(response, 405, { ok: false, reason: 'invalid-request', message: 'Use POST.' })

    const body = await readJsonBody(request)
    if (route === 'textResolve') {
      const target = parseTextTarget(body)
      return target ? replyJson(response, 200, await this.text.resolve(target)) : EditRoutes.invalid(response)
    }
    if (route === 'textCommit') {
      const commit = parseTextCommit(body)
      return commit ? replyJson(response, 200, await this.text.commit(commit)) : EditRoutes.invalid(response)
    }
    const write = parseAssetWrite(body)
    if (!write) return EditRoutes.invalid(response)
    const result = await this.assets.write(write)
    replyJson(response, result.ok ? 200 : result.reason === 'conflict' ? 409 : 403, result)
  }

  private static invalid(response: ServerResponse): void {
    replyJson(response, 400, {
      ok: false,
      reason: 'invalid-request',
      message: 'The request is not a valid edit request.',
    })
  }
}
