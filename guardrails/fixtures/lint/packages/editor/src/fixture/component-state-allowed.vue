<script setup lang="ts">
let clicks = 0

function count(): void {
  clicks++
}
</script>

<template>
  <button type="button" @click="count">Count</button>
</template>
