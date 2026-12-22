export function loadAll(ids: readonly string[], load: (id: string) => Promise<void>): void {
  ids.forEach(async (id) => {
    await load(id)
  })
}
