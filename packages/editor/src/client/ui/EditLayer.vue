<script setup lang="ts">
import { useDarkMode } from '@slidev/client'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { EditApi } from '../api/EditApi.ts'
import { type EditTarget, editTargetAt } from '../dom/editTarget.ts'
import { editModeEnabled } from '../editMode.ts'
import { EditorSession } from '../editors/EditorSession.ts'
import { type AdapterMatch } from '../registry/EditorRegistry.ts'
import { editorRegistry } from '../registry/sessionRegistry.ts'
import { SlidevBridge } from '../slidev/SlidevBridge.ts'
import { type TextClick, TextEditSession } from '../text/TextEditSession.ts'
import EditorWindow from './EditorWindow.vue'
import NotificationStack from './NotificationStack.vue'
import { Notifications } from '../notifications/Notifications.ts'

const bridge = new SlidevBridge()
const api = new EditApi()
const notifications = new Notifications()
const { isDark } = useDarkMode()

const active = computed(() => editModeEnabled.value && bridge.isEditableView())
const hovered = shallowRef<{ rect: DOMRect; label: string } | null>(null)
const editor = shallowRef<{ session: EditorSession; unlockShortcuts: () => void } | null>(null)
let textSession: TextEditSession | null = null
let starting = false

function labelOf(target: EditTarget): string {
  return target.kind === 'text' ? 'Edit text' : `Open in ${target.match.adapter.label}`
}

function onPointerMove(event: PointerEvent): void {
  if (!active.value || editor.value || textSession?.editing || starting) {
    hovered.value = null
    return
  }
  const target = editTargetAt(event.target as Element, editorRegistry)
  hovered.value = target ? { rect: target.element.getBoundingClientRect(), label: labelOf(target) } : null
}

function onClick(event: MouseEvent): void {
  if (!active.value || editor.value || starting) return
  const target = editTargetAt(event.target as Element, editorRegistry)
  if (!target) return
  event.preventDefault()
  event.stopPropagation()
  hovered.value = null
  if (target.kind === 'editor') openEditor(target.match)
  else void startTextEdit({ ...target, point: { x: event.clientX, y: event.clientY } })
}

async function startTextEdit(click: TextClick): Promise<void> {
  starting = true
  textSession = await TextEditSession.start(click, {
    api,
    bridge,
    notifications,
    onEnd: () => {
      textSession = null
    },
  })
  starting = false
}

function openEditor(match: AdapterMatch): void {
  const session = new EditorSession(match, {
    api,
    notifications,
    colorScheme: isDark.value ? 'dark' : 'light',
    onClosed: (saved) => {
      editor.value = null
      // Components read their file once when they mount; reloading shows the saved file on the slide.
      if (saved) location.reload()
    },
  })
  editor.value = { session, unlockShortcuts: bridge.lockShortcuts() }
}

function onLeaveEditMode(): void {
  textSession?.cancel()
  hovered.value = null
}

onMounted(() => {
  document.addEventListener('pointermove', onPointerMove, { capture: true, passive: true })
  document.addEventListener('click', onClick, { capture: true })
})
onBeforeUnmount(() => {
  document.removeEventListener('pointermove', onPointerMove, { capture: true })
  document.removeEventListener('click', onClick, { capture: true })
  onLeaveEditMode()
})

watch(active, (isActive) => {
  if (!isActive) onLeaveEditMode()
})
</script>

<template>
  <Teleport to="body">
    <div v-if="active" class="sae-root" data-slidev-addon-editor-ui>
      <div
        v-if="hovered"
        class="sae-outline"
        :style="{
          left: `${hovered.rect.left}px`,
          top: `${hovered.rect.top}px`,
          width: `${hovered.rect.width}px`,
          height: `${hovered.rect.height}px`,
        }"
      >
        <span class="sae-outline__label">{{ hovered.label }}</span>
      </div>
    </div>
    <EditorWindow
      v-if="editor"
      :key="editor.session.label"
      :session="editor.session"
      :unlock-shortcuts="editor.unlockShortcuts"
    />
    <NotificationStack :notifications="notifications" />
  </Teleport>
</template>

<style src="./edit-mode.css"></style>
