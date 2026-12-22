const seen = new Set<string>()

export const isNew = (id: string): boolean => !seen.has(id)
