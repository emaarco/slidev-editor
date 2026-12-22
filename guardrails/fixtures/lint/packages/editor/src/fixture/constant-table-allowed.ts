const VOID_TAGS: ReadonlySet<string> = new Set(['br', 'hr'])

export const isVoid = (tag: string): boolean => VOID_TAGS.has(tag)
