<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { LocateFixed } from '@lucide/vue'
import { creerCarteCommune, L, type CarteCommune, type ContexteCarte, type Fond } from '@/composables/carte'
import type { LatLng } from '@/types/api'
import { useReferentielsStore } from '@/stores/referentiels'

/**
 * Carte Leaflet limitée à la commune (contour visible, extérieur masqué, vue bornée).
 * Émet « pret » avec { carte, L, limites } pour que la page ajoute ses couches.
 */
const props = withDefaults(defineProps<{
  contour?: LatLng[]
  hauteur?: string
  fond?: Fond
  controleFonds?: boolean
}>(), { hauteur: '420px', fond: 'clair', controleFonds: true })
const emit = defineEmits<{ pret: [contexte: ContexteCarte] }>()
const el = ref<HTMLElement | null>(null)
const refs = useReferentielsStore()
let instance: CarteCommune | null = null
let observateur: ResizeObserver | null = null

async function initialiser() {
  let contour: LatLng[] | undefined = props.contour
  if (!contour?.length) contour = (await refs.charger()).commune?.contour
  if (!contour?.length || !el.value || instance) return
  const c = creerCarteCommune(el.value, contour, { fond: props.fond, controleFonds: props.controleFonds })
  instance = c
  observateur = new ResizeObserver(() => instance?.carte.invalidateSize())
  observateur.observe(el.value)
  emit('pret', { carte: c.carte, L, limites: c.limites })
}

onMounted(initialiser)
watch(() => props.contour, () => !instance && initialiser())
onBeforeUnmount(() => {
  observateur?.disconnect()
  instance?.carte.remove()
  instance = null
})

defineExpose({ recentrer: () => instance?.recentrer(), carte: () => instance?.carte })
</script>

<template>
  <div class="boite-carte" :style="{ height: hauteur }">
    <div ref="el" class="carte-leaflet" />
    <button class="btn btn-s btn-icone recentrer" title="Voir toute la commune" @click="instance?.recentrer()"><LocateFixed /></button>
    <slot />
  </div>
</template>

<style scoped>
.boite-carte { position: relative; border-radius: inherit; overflow: hidden; }
.recentrer { position: absolute; top: 84px; left: 10px; z-index: 500; background: #fff; box-shadow: 0 1px 5px rgba(0,0,0,.3); border: 0; }
</style>
