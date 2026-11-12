<script setup lang="ts">
import { ref } from 'vue'

export interface PinMark {
  key: number // the child part's id
  label: string // the number shown on the pin
  x: number // 0–1, left to right
  y: number // 0–1, top to bottom
}

// Numbered pins on a photo (03-workbench, "Pins"). Self-contained and resolution
// independent: positions are normalized (0–1), so they stay put at any size.
// Editable: tap the photo to place the selected part's pin, drag a pin to move it.
// Read-only: tapping a pin selects its part.
const props = defineProps<{
  src: string
  alt: string
  pins: PinMark[]
  editable?: boolean
  selectedKey?: number | null
}>()
const emit = defineEmits<{ place: [{ key: number; x: number; y: number }]; select: [number] }>()

const frame = ref<HTMLElement | null>(null)
const dragging = ref<{ key: number; x: number; y: number } | null>(null)

const clamp = (value: number) => Math.min(1, Math.max(0, value))

function normalized(event: { clientX: number; clientY: number }) {
  const box = frame.value!.getBoundingClientRect()
  return {
    x: Number(clamp((event.clientX - box.left) / box.width).toFixed(4)),
    y: Number(clamp((event.clientY - box.top) / box.height).toFixed(4)),
  }
}

function onFrameClick(event: MouseEvent) {
  if (!props.editable || props.selectedKey == null || dragging.value) return
  emit('place', { key: props.selectedKey, ...normalized(event) })
}

function onPinDown(pin: PinMark, event: PointerEvent) {
  if (!props.editable) return
  event.stopPropagation()
  ;(event.target as HTMLElement).setPointerCapture?.(event.pointerId)
  dragging.value = { key: pin.key, x: pin.x, y: pin.y }
}

function onPinMove(event: PointerEvent) {
  if (!dragging.value) return
  dragging.value = { ...dragging.value, ...normalized(event) }
}

function onPinUp(event: PointerEvent) {
  if (!dragging.value) return
  event.stopPropagation()
  const { key, x, y } = dragging.value
  dragging.value = null
  emit('place', { key, x, y })
}

function onPinClick(pin: PinMark, event: MouseEvent) {
  event.stopPropagation()
  emit('select', pin.key)
}

const position = (pin: PinMark) => {
  const live = dragging.value?.key === pin.key ? dragging.value : pin
  return { left: `${live.x * 100}%`, top: `${live.y * 100}%` }
}
</script>

<template>
  <div
    ref="frame"
    class="pin-editor"
    :class="{ 'pin-editor--placing': editable && selectedKey != null }"
    data-test="pin-frame"
    @click="onFrameClick"
  >
    <img :src="src" :alt="alt" class="pin-editor__image" draggable="false" />
    <button
      v-for="pin in pins"
      :key="pin.key"
      type="button"
      class="pin-editor__pin"
      :class="{ 'pin-editor__pin--selected': pin.key === selectedKey }"
      :style="position(pin)"
      :aria-label="pin.label"
      :data-test="`pin-${pin.key}`"
      @pointerdown="onPinDown(pin, $event)"
      @pointermove="onPinMove"
      @pointerup="onPinUp"
      @click="onPinClick(pin, $event)"
    >
      {{ pin.label }}
    </button>
  </div>
</template>

<style scoped>
.pin-editor {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 0.75rem;
  touch-action: none;
  user-select: none;
}

.pin-editor--placing {
  cursor: crosshair;
}

.pin-editor__image {
  display: block;
  width: 100%;
  height: auto;
}

.pin-editor__pin {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  color: var(--p-primary-contrast-color);
  font-weight: 700;
  background: var(--app-accent);
  border: 2px solid var(--app-background);
  border-radius: 999px;
  transform: translate(-50%, -50%);
  cursor: pointer;
}

.pin-editor__pin--selected {
  outline: 3px solid var(--app-text);
}
</style>
