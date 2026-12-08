<script setup lang="ts">
import { defineAsyncComponent } from 'vue'

// `import.meta.env.DEV` is false in `slidev build` and export: the branch and its import disappear from the bundle.
const EditLayer = import.meta.env.DEV ? defineAsyncComponent(() => import('./src/client/ui/EditLayer.vue')) : null
</script>

<template>
  <component :is="EditLayer" v-if="EditLayer" />
</template>
