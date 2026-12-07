<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from '@lucide/vue'

const props = withDefaults(defineProps<{
  titre?: string
  sousTitre?: string
  taille?: '' | 'large' | 'xl'
  fermable?: boolean
}>(), { taille: '', fermable: true })
const emit = defineEmits<{ fermer: [] }>()

function touche(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.fermable) emit('fermer')
}
onMounted(() => document.addEventListener('keydown', touche))
onBeforeUnmount(() => document.removeEventListener('keydown', touche))
</script>

<template>
  <Teleport to="body">
    <div class="voile" @mousedown.self="fermable && emit('fermer')">
      <div class="modale" :class="taille" role="dialog" aria-modal="true">
        <div class="modale-entete">
          <div>
            <h2>{{ titre }}</h2>
            <p v-if="sousTitre" class="muet petit mt-8" style="margin-top: 4px">{{ sousTitre }}</p>
          </div>
          <button v-if="fermable" class="btn btn-fantome btn-s btn-icone" aria-label="Fermer" @click="emit('fermer')"><X /></button>
        </div>
        <div class="modale-corps"><slot /></div>
        <div v-if="$slots.pied" class="modale-pied"><slot name="pied" /></div>
      </div>
    </div>
  </Teleport>
</template>
