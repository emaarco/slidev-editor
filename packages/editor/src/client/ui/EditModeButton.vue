<script setup lang="ts">
import { computed } from 'vue'
import { editModeEnabled } from '../editMode.ts'
import { SlidevBridge } from '../slidev/SlidevBridge.ts'

const bridge = new SlidevBridge()
const visible = computed(() => bridge.isEditableView())
</script>

<template>
  <button
    v-if="visible"
    type="button"
    class="slidev-icon-btn"
    :class="{ 'text-primary': editModeEnabled }"
    :title="editModeEnabled ? 'Leave edit mode' : 'Edit on the slide'"
    :aria-pressed="editModeEnabled"
    data-slidev-addon-editor-toggle
    @click="editModeEnabled = !editModeEnabled"
  >
    <svg
      viewBox="0 0 24 24"
      width="1.2em"
      height="1.2em"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  </button>
</template>
