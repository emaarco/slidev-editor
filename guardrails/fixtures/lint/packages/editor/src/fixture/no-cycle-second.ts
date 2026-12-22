import { first } from './no-cycle-first.ts'

export const second = (): string => first()
