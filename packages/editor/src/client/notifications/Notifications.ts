import { shallowReactive } from 'vue'

export interface NotificationAction {
  readonly label: string
  run(): void
}

export interface Notification {
  readonly id: number
  readonly tone: 'info' | 'success' | 'error'
  readonly message: string
  readonly actions: readonly NotificationAction[]
}

/** Short messages at the bottom of the screen; errors stay until dismissed, the rest fade after a few seconds. */
export class Notifications {
  readonly items = shallowReactive<Notification[]>([])
  private nextId = 1

  show(tone: Notification['tone'], message: string, actions: readonly NotificationAction[] = []): void {
    const notification = { id: this.nextId++, tone, message, actions }
    this.items.push(notification)
    if (tone !== 'error') setTimeout(() => this.dismiss(notification.id), 4000)
  }

  dismiss(id: number): void {
    const index = this.items.findIndex((item) => item.id === id)
    if (index !== -1) this.items.splice(index, 1)
  }
}
