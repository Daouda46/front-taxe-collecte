<script setup lang="ts">
import { CircleCheck, CircleAlert, Info, X } from '@lucide/vue'
import { useUiStore } from '@/stores/ui'
const ui = useUiStore()
const icones = { succes: CircleCheck, erreur: CircleAlert, info: Info }
</script>

<template>
  <div class="toasts" aria-live="polite">
    <div v-for="t in ui.toasts" :key="t.id" class="toast" :class="t.type">
      <component :is="icones[t.type]" />
      <span>{{ t.message }}</span>
      <button aria-label="Fermer" @click="ui.fermer(t.id)"><X :size="16" /></button>
    </div>
  </div>
</template>
