<script setup lang="ts">
import { useDarkMode } from '@slidev/client'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { EditApi } from '../api/EditApi.ts'
import { editCandidatesAt } from '../dom/editCandidates.ts'
import { isPropText } from '../dom/propText.ts'
import { type ActiveSlide, activeSlideOf } from '../dom/slideDom.ts'
import { textElementAt } from '../dom/textElements.ts'
import { editModeEnabled } from '../editMode.ts'
import { EditorSession } from '../editors/EditorSession.ts'
import { type AdapterMatch } from '../registry/EditorRegistry.ts'
import { editorRegistry } from '../registry/sessionRegistry.ts'
import { SlidevBridge } from '../slidev/SlidevBridge.ts'
import { TextEditSession } from '../text/TextEditSession.ts'
import EditorWindow from './EditorWindow.vue'
import NotificationStack from './NotificationStack.vue'
import { Notifications } from './Notifications.ts'

type Target =
  | {
      readonly kind: 'editor'
      readonly element: Element
      readonly slide: ActiveSlide
      readonly matches: readonly AdapterMatch[]
    }
  | { readonly kind: 'text'; readonly element: HTMLElement; readonly slide: ActiveSlide }

const bridge = new SlidevBridge()
const api = new EditApi()
const notifications = new Notifications()
const { isDark } = useDarkMode()

const active = computed(() => editModeEnabled.value && bridge.isEditableView())
const hovered = shallowRef<{ rect: DOMRect; label: string } | null>(null)
const editor = shallowRef<{ session: EditorSession; unlockShortcuts: () => void } | null>(null)
let textSession: TextEditSession | null = null
let starting = false

function targetAt(element: Element | null): Target | null {
  const slide = activeSlideOf(element)
  if (!element || !slide) return null
  const matches = editorRegistry.matchesFor(editCandidatesAt(element, slide.root))
  const text = textElementAt(element, slide)
  const claimed = matches[0]
  if (claimed && !(text && isPropText(text.textContent ?? '', claimed.candidate)))
    return { kind: 'editor', element: claimed.candidate.element, slide, matches }
  return text ? { kind: 'text', element: text, slide } : null
}

function labelOf(target: Target): string {
  return target.kind === 'text' ? 'Edit text' : `Open in ${target.matches[0]!.adapter.label}`
}

function onPointerMove(event: PointerEvent): void {
  if (!active.value || editor.value || textSession?.editing || starting) {
    hovered.value = null
    return
  }
  const target = targetAt(event.target as Element)
  hovered.value = target ? { rect: target.element.getBoundingClientRect(), label: labelOf(target) } : null
}

function onClick(event: MouseEvent): void {
  if (!active.value || editor.value || starting) return
  const target = targetAt(event.target as Element)
  if (!target) return
  event.preventDefault()
  event.stopPropagation()
  hovered.value = null
  if (target.kind === 'editor') openEditor(target.matches[0]!)
  else void startTextEdit(target.element, target.slide, { x: event.clientX, y: event.clientY })
}

async function startTextEdit(element: HTMLElement, slide: ActiveSlide, point: { x: number; y: number }): Promise<void> {
  starting = true
  textSession = await TextEditSession.start(element, slide, point, {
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
  const session = new EditorSession(match, api, notifications, isDark.value ? 'dark' : 'light', (saved) => {
    editor.value = null
    // Components read their file once when they mount; reloading shows the saved file on the slide.
    if (saved) location.reload()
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

<style>
[data-slidev-addon-editor-hidden] {
  display: none !important;
}
[data-slidev-addon-editor-editing] {
  outline: 2px solid #3b82f6;
  outline-offset: 4px;
  border-radius: 2px;
  cursor: text;
  caret-color: currentColor;
}
[data-slidev-addon-editor-editing='saving'] {
  outline-style: dashed;
  opacity: 0.75;
}
.sae-root,
.sae-notifications,
.sae-window {
  font-family:
    ui-sans-serif,
    system-ui,
    -apple-system,
    'Segoe UI',
    sans-serif;
  font-size: 13px;
  line-height: 1.4;
}
.sae-outline {
  position: fixed;
  z-index: 9998;
  pointer-events: none;
  outline: 2px dashed #3b82f6;
  outline-offset: 3px;
  border-radius: 2px;
}
.sae-outline__label {
  position: absolute;
  top: -26px;
  left: -3px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #3b82f6;
  color: #fff;
  white-space: nowrap;
  font-size: 12px;
}
.sae-notifications {
  position: fixed;
  z-index: 10001;
  left: 50%;
  bottom: 56px;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: min(720px, 90vw);
}
.sae-notification {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #1f2937;
  color: #f9fafb;
  box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
}
.sae-notification[data-tone='error'] {
  background: #7f1d1d;
}
.sae-notification[data-tone='success'] {
  background: #14532d;
}
.sae-notification__message {
  flex: 1;
}
.sae-button {
  padding: 4px 10px;
  border: 1px solid rgb(255 255 255 / 30%);
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.sae-button:disabled {
  opacity: 0.5;
  cursor: default;
}
.sae-button--primary {
  background: #3b82f6;
  border-color: #3b82f6;
  color: #fff;
}
.sae-button--danger {
  background: #b91c1c;
  border-color: #b91c1c;
  color: #fff;
}
.sae-button--quiet {
  border: none;
}
.sae-window {
  position: fixed;
  z-index: 10000;
  inset: 24px;
  display: flex;
  flex-direction: column;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
  color: #111827;
  box-shadow: 0 24px 64px rgb(0 0 0 / 40%);
}
.sae-window__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: #111827;
  color: #f9fafb;
}
.sae-window__file {
  opacity: 0.75;
}
.sae-window__spacer {
  flex: 1;
}
.sae-window__conflict,
.sae-window__error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background: #fef3c7;
  color: #78350f;
}
.sae-window__conflict .sae-button {
  border-color: rgb(0 0 0 / 30%);
}
.sae-window__error {
  background: #fee2e2;
  color: #7f1d1d;
}
/* Over the body, not above it: the body keeps its size, so an editor measures its final viewport when it mounts. */
.sae-window__loading {
  position: absolute;
  top: 48px;
  left: 0;
  padding: 24px;
  pointer-events: none;
}
.sae-window__body {
  position: relative;
  flex: 1;
  min-height: 0;
}
</style>
