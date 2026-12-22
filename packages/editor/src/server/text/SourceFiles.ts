import { readFile } from 'node:fs/promises'

/** The source files behind one slide, each read from disk once, so every segment refers to the same contents. */
export class SourceFiles {
  private readonly contents = new Map<string, string>()

  async read(path: string): Promise<string> {
    const content = this.contents.get(path) ?? (await readFile(path, 'utf8'))
    this.contents.set(path, content)
    return content
  }

  /** The contents `read` returned for `path`. */
  contentOf(path: string): string {
    const content = this.contents.get(path)
    if (content === undefined) throw new Error(`${path} was not read for this slide.`)
    return content
  }
}
