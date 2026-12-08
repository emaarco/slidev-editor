import type { AssetWriteRequest, TextCommitRequest, TextTarget } from '../../shared/protocol.ts'

const MAX_TEXT = 20_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_TEXT
}

function isIndex(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0
}

export function parseTextTarget(body: unknown): TextTarget | null {
  if (!isRecord(body)) return null
  const { slideNo, text, occurrence, occurrenceCount } = body
  if (!isIndex(slideNo) || slideNo < 1 || !isText(text) || !isIndex(occurrence) || !isIndex(occurrenceCount))
    return null
  return { slideNo, text, occurrence, occurrenceCount }
}

export function parseTextCommit(body: unknown): TextCommitRequest | null {
  const target = parseTextTarget(body)
  if (!target || !isRecord(body) || !isText(body.newText)) return null
  return { ...target, newText: body.newText }
}

export function parseAssetWrite(body: unknown): AssetWriteRequest | null {
  if (!isRecord(body)) return null
  const { url, content, baseHash, force } = body
  if (typeof url !== 'string' || typeof content !== 'string' || typeof baseHash !== 'string') return null
  return { url, content, baseHash, force: force === true }
}
