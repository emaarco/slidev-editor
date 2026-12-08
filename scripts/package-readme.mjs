// Runs before `npm pack` / `npm publish` of packages/editor: copies the repository's README and LICENSE into the
// package and turns the README's relative links into GitHub URLs, so they work on npmjs.com.
import { copyFile, readFile, writeFile } from 'node:fs/promises'

const REPOSITORY = 'https://github.com/emaarco/slidev-editor'
const ROOT = new URL('../', import.meta.url)
const PACKAGE = new URL('packages/editor/', ROOT)

const readme = await readFile(new URL('README.md', ROOT), 'utf8')
const absolute = readme.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_, target) => {
  const isImage = /\.(gif|png|jpe?g|svg|webp)$/i.test(target)
  const base = isImage
    ? `${REPOSITORY.replace('github.com', 'raw.githubusercontent.com')}/main/`
    : `${REPOSITORY}/blob/main/`
  return `](${new URL(target, base).href})`
})
await writeFile(new URL('README.md', PACKAGE), absolute)
await copyFile(new URL('LICENSE', ROOT), new URL('LICENSE', PACKAGE))
