export function countDeep(grid: readonly (readonly number[])[]): number {
  let count = 0
  for (const row of grid) {
    for (const cell of row) {
      if (cell > 0) {
        if (cell < 10) count++
      }
    }
  }
  return count
}
