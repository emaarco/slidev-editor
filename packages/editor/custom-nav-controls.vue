<script setup lang="ts">
import { defineAsyncComponent } from 'vue'

const EditModeButton = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./src/client/ui/EditModeButton.vue'))
  : null
</script>

<template>
  <component :is="EditModeButton" v-if="EditModeButton" />
</template>
