<script setup lang="ts">
import { ref } from 'vue'
import { used } from './src/exports.ts'

const value = ref(used)
</script>

<template>{{ value }}</template>
