import { IncomingMessage } from 'node:http'

export const urlOf = (request: IncomingMessage) => request.url
