<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { EditApi } from '../api/EditApi.ts'
import { type ActiveSlide, activeSlideOf } from '../dom/slideDom.ts'
import { textElementAt } from '../dom/textElements.ts'
import { editModeEnabled } from '../editMode.ts'
import { SlidevBridge } from '../slidev/SlidevBridge.ts'
import { TextEditSession } from '../text/TextEditSession.ts'
import NotificationStack from './NotificationStack.vue'
import { Notifications } from './Notifications.ts'

interface Target {
  readonly element: HTMLElement
  readonly slide: ActiveSlide
}

const bridge = new SlidevBridge()
const api = new EditApi()
const notifications = new Notifications()

const active = computed(() => editModeEnabled.value && bridge.isEditableView())
const hovered = shallowRef<{ rect: DOMRect; label: string } | null>(null)
let textSession: TextEditSession | null = null
let starting = false

function targetAt(element: Element | null): Target | null {
  const slide = activeSlideOf(element)
  if (!element || !slide) return null
  const text = textElementAt(element, slide)
  return text ? { element: text, slide } : null
}

function onPointerMove(event: PointerEvent): void {
  if (!active.value || textSession?.editing || starting) {
    hovered.value = null
    return
  }
  const target = targetAt(event.target as Element)
  hovered.value = target ? { rect: target.element.getBoundingClientRect(), label: 'Edit text' } : null
}

function onClick(event: MouseEvent): void {
  if (!active.value || starting) return
  const target = targetAt(event.target as Element)
  if (!target) return
  event.preventDefault()
  event.stopPropagation()
  hovered.value = null
  void startTextEdit(target.element, target.slide, { x: event.clientX, y: event.clientY })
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
.sae-notifications {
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
.sae-button--quiet {
  border: none;
}
</style>
