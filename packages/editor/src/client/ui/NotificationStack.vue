<script setup lang="ts">
import type { Notification, NotificationAction, Notifications } from '../notifications/Notifications.ts'

const props = defineProps<{ notifications: Notifications }>()

function run(item: Notification, action: NotificationAction): void {
  action.run()
  props.notifications.dismiss(item.id)
}
</script>

<template>
  <div class="sae-notifications" role="status" aria-live="polite">
    <div v-for="item in notifications.items" :key="item.id" class="sae-notification" :data-tone="item.tone">
      <span class="sae-notification__message">{{ item.message }}</span>
      <button
        v-for="action in item.actions"
        :key="action.label"
        type="button"
        class="sae-button"
        @click="run(item, action)"
      >
        {{ action.label }}
      </button>
      <button
        type="button"
        class="sae-button sae-button--quiet"
        aria-label="Dismiss"
        @click="notifications.dismiss(item.id)"
      >
        ×
      </button>
    </div>
  </div>
</template>
