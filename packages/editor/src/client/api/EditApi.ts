import {
  type AssetReadResponse,
  type AssetWriteRequest,
  type AssetWriteResponse,
  type EditFailure,
  ROUTES,
  type TextCommitRequest,
  type TextCommitResponse,
  type TextResolveResponse,
  type TextTarget,
} from '../../shared/protocol.ts'

/** The browser end of the dev-server endpoints. Network errors come back as failures, never as exceptions. */
export class EditApi {
  constructor(private readonly base: string = import.meta.env.BASE_URL) {}

  resolveText(target: TextTarget): Promise<TextResolveResponse> {
    return this.post(ROUTES.textResolve, target)
  }

  commitText(request: TextCommitRequest): Promise<TextCommitResponse> {
    return this.post(ROUTES.textCommit, request)
  }

  readAsset(url: string): Promise<AssetReadResponse> {
    return this.request(`${this.base}${ROUTES.asset}?url=${encodeURIComponent(url)}`, { method: 'GET' })
  }

  writeAsset(request: AssetWriteRequest): Promise<AssetWriteResponse> {
    return this.post(ROUTES.asset, request)
  }

  private post<T>(route: string, body: object): Promise<T> {
    return this.request(`${this.base}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    try {
      const response = await fetch(url, init)
      return (await response.json()) as T
    } catch {
      const failure: EditFailure = {
        ok: false,
        reason: 'invalid-request',
        message: 'The dev server did not answer. Is `slidev` still running?',
      }
      return failure as T
    }
  }
}
