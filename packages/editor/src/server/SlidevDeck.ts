/**
 * The part of Slidev's resolved options this addon reads (a port onto `ResolvedSlidevOptions`). Slidev replaces
 * `data` after every reload, so callers read through the getter each time instead of keeping a copy.
 */
export interface SlideSourceInfo {
  readonly filepath: string
  readonly start: number
  readonly contentStart: number
  readonly end: number
  readonly raw: string
}

export interface SlideInfoLike {
  readonly source: SlideSourceInfo
  readonly importChain?: readonly SlideSourceInfo[]
}

export interface SlidevDeck {
  readonly userRoot: string
  readonly data: {
    readonly slides: readonly SlideInfoLike[]
    readonly markdownFiles: Readonly<Record<string, unknown>>
    readonly headmatter: Readonly<Record<string, unknown>>
  }
}
