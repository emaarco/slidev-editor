/**
 * Maps served URLs to files of the deck, e.g. `/resources/:chapter/*` → `chapter/:chapter/resources/*` for decks
 * that serve per-chapter folders. `:name` matches one path segment, a trailing `*` the rest of the path.
 */
export interface AssetMappingConfig {
  readonly url: string
  readonly file: string
}

export class AssetMapping {
  private readonly matcher: RegExp
  private readonly parameters: readonly string[]

  constructor(readonly config: AssetMappingConfig) {
    if (!config.url.startsWith('/')) throw new Error(`Asset mapping url must start with "/": ${config.url}`)
    const parameters: string[] = []
    const pattern = config.url
      .split('/')
      .map((segment, index, all) => {
        if (segment === '*' && index === all.length - 1) {
          parameters.push('*')
          return '(.+)'
        }
        if (segment.startsWith(':')) {
          parameters.push(segment.slice(1))
          return '([^/]+)'
        }
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      })
      .join('/')
    this.matcher = new RegExp(`^${pattern}$`)
    this.parameters = parameters
  }

  /** The deck-relative file for `urlPath`, or null when this mapping does not apply. */
  fileFor(urlPath: string): string | null {
    const match = this.matcher.exec(urlPath)
    if (!match) return null
    let file = this.config.file
    this.parameters.forEach((name, index) => {
      file = file.replace(name === '*' ? '*' : `:${name}`, match[index + 1] ?? '')
    })
    return file
  }
}
