<script setup lang="ts">
import { ref, watchEffect } from 'vue'

/** Shows a plain-text file from the deck's public folder: `<TextFile src="/hello.txt" />`. */
const props = defineProps<{ src: string }>()
const text = ref('')

watchEffect(async () => {
  const response = await fetch(`${import.meta.env.BASE_URL}${props.src.replace(/^\//, '')}`)
  text.value = response.ok ? await response.text() : `(${props.src} not found)`
})
</script>

<template>
  <blockquote class="text-file">{{ text }}</blockquote>
</template>
