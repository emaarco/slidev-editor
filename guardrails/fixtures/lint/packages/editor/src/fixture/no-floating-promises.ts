export function start(load: () => Promise<void>): void {
  load()
}
