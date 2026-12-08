<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { EditorSession } from '../editors/EditorSession.ts'

const props = defineProps<{ session: EditorSession; unlockShortcuts: () => void }>()
const body = useTemplateRef<HTMLElement>('body')

function onKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    void props.session.save(false, false)
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown, { capture: true })
  if (body.value) void props.session.open(body.value)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, { capture: true })
  props.unlockShortcuts()
})
</script>

<template>
  <div class="sae-window" role="dialog" aria-modal="true" :aria-label="session.label" data-slidev-addon-editor-ui>
    <header class="sae-window__header">
      <strong>{{ session.label }}</strong>
      <span class="sae-window__file"
        >{{ session.state.file }}<template v-if="session.state.dirty"> · unsaved changes</template></span
      >
      <span class="sae-window__spacer" />
      <button
        type="button"
        class="sae-button sae-button--primary"
        :disabled="session.state.phase !== 'open'"
        title="Save and close"
        @click="session.save(false, true)"
      >
        {{ session.state.phase === 'saving' ? 'Saving…' : 'Save' }}
      </button>
      <button type="button" class="sae-button" @click="session.close()">Close</button>
    </header>
    <div v-if="session.state.phase === 'conflict'" class="sae-window__conflict" role="alert">
      <span>{{ session.state.file }} changed on disk since it was opened here (another editor, git, …).</span>
      <button type="button" class="sae-button sae-button--danger" @click="session.save(true)">
        Overwrite with my version
      </button>
      <button type="button" class="sae-button" @click="session.keepEditing()">Keep editing</button>
      <button type="button" class="sae-button" @click="session.close(true)">Discard my changes</button>
    </div>
    <div v-if="session.state.phase === 'failed'" class="sae-window__error" role="alert">{{ session.state.error }}</div>
    <div v-if="session.state.phase === 'loading'" class="sae-window__loading">Opening…</div>
    <div ref="body" class="sae-window__body" />
  </div>
</template>
