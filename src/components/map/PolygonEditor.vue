<script setup lang="ts">
import { ref, watch } from 'vue'
import { Undo2, Eraser } from '@lucide/vue'
import CommuneMap from './CommuneMap.vue'
import type { LayerGroup, LeafletEvent, LeafletMouseEvent, Marker, Polygon } from 'leaflet'
import type { ContexteCarte } from '@/composables/carte'
import type { LatLng } from '@/types/api'

/**
 * Tracé d'un polygone (contour de quartier) sur la carte de la commune.
 * Clic : ajoute un sommet · glisser un sommet : le déplace · clic droit sur un sommet : le supprime.
 */
const props = withDefaults(defineProps<{
  modelValue?: LatLng[]
  autres?: Array<{ nom: string; contour: LatLng[] }>
  hauteur?: string
}>(), { modelValue: () => [], autres: () => [], hauteur: '420px' })
const emit = defineEmits<{ 'update:modelValue': [contour: LatLng[]] }>()
const points = ref<LatLng[]>([...(props.modelValue || [])])
let ctx: ContexteCarte | null = null
let poly: Polygon | null = null
let sommets: LayerGroup | null = null
let calqueAutres: LayerGroup | null = null

const r = (x: number) => Math.round(x * 100000) / 100000
function publier() { emit('update:modelValue', points.value.map((p): LatLng => [p[0], p[1]])) }

function dessiner(): void {
  const c = ctx
  if (!c) return
  poly?.remove()
  sommets?.remove()
  const polygone = c.L.polygon(points.value, { color: '#f97316', weight: 2.5, fillOpacity: 0.18, dashArray: points.value.length < 3 ? '6 6' : undefined }).addTo(c.carte)
  const groupe = c.L.layerGroup().addTo(c.carte)
  poly = polygone
  sommets = groupe
  points.value.forEach((p, i) => {
    const m: Marker = c.L.marker(p, {
      draggable: true,
      icon: c.L.divIcon({ className: '', html: `<div style="width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid #f97316;box-shadow:0 1px 3px rgba(0,0,0,.3)"></div>`, iconSize: [14, 14], iconAnchor: [7, 7] }),
      title: `Sommet ${i + 1} (clic droit pour supprimer)`,
    })
    m.on('drag', (e: LeafletEvent) => {
      const pos = (e.target as Marker).getLatLng()
      points.value[i] = [r(pos.lat), r(pos.lng)]
      polygone.setLatLngs(points.value)
    })
    m.on('dragend', publier)
    m.on('contextmenu', () => { points.value.splice(i, 1); publier(); dessiner() })
    groupe.addLayer(m)
  })
}

function dessinerAutres(): void {
  const c = ctx
  if (!c) return
  calqueAutres?.remove()
  const groupe = c.L.layerGroup().addTo(c.carte)
  calqueAutres = groupe
  for (const a of props.autres) {
    if (a.contour?.length) c.L.polygon(a.contour, { color: '#64748b', weight: 1, fillOpacity: 0.06, interactive: false }).bindTooltip(a.nom, { permanent: false }).addTo(groupe)
  }
}

function surPret(c: ContexteCarte): void {
  ctx = c
  dessinerAutres()
  dessiner()
  if (points.value.length >= 3) c.carte.fitBounds(c.L.latLngBounds(points.value), { padding: [30, 30] })
  c.carte.on('click', (e: LeafletMouseEvent) => { points.value.push([r(e.latlng.lat), r(e.latlng.lng)]); publier(); dessiner() })
}
function annulerDernier() { points.value.pop(); publier(); dessiner() }
function effacer() { points.value = []; publier(); dessiner() }
watch(() => props.autres, dessinerAutres)
</script>

<template>
  <div>
    <div style="position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--bord)">
      <CommuneMap :hauteur="hauteur" @pret="surPret" />
      <div style="position:absolute;top:10px;right:10px;z-index:500;display:flex;gap:6px">
        <button type="button" class="btn btn-s" :disabled="!points.length" @click="annulerDernier"><Undo2 /> Dernier point</button>
        <button type="button" class="btn btn-s" :disabled="!points.length" @click="effacer"><Eraser /> Effacer</button>
      </div>
    </div>
    <p class="aide petit muet mt-8">Cliquez pour ajouter un sommet, faites glisser un sommet pour le déplacer, clic droit pour le supprimer. {{ points.length }} sommet(s){{ points.length && points.length < 3 ? ' : au moins 3 sont nécessaires' : '' }}.</p>
  </div>
</template>
