<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from '@lucide/vue'

defineProps<{ titre?: string; sousTitre?: string }>()
const emit = defineEmits<{ fermer: [] }>()
const touche = (e: KeyboardEvent) => e.key === 'Escape' && emit('fermer')
onMounted(() => document.addEventListener('keydown', touche))
onBeforeUnmount(() => document.removeEventListener('keydown', touche))
</script>

<template>
  <Teleport to="body">
    <div class="tiroir-voile" @click="emit('fermer')" />
    <aside class="tiroir" role="dialog" aria-modal="true">
      <div class="tiroir-entete">
        <div class="flex-1">
          <slot name="entete">
            <h2>{{ titre }}</h2>
            <p v-if="sousTitre" class="muet petit" style="margin-top: 4px">{{ sousTitre }}</p>
          </slot>
        </div>
        <button class="btn btn-fantome btn-s btn-icone" aria-label="Fermer" @click="emit('fermer')"><X /></button>
      </div>
      <div class="tiroir-corps"><slot /></div>
      <div v-if="$slots.pied" class="tiroir-pied"><slot name="pied" /></div>
    </aside>
  </Teleport>
</template>
