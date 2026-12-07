<script setup lang="ts">
import { watch } from 'vue'
import { useReferentielsStore } from '@/stores/referentiels'
import { useUiStore } from '@/stores/ui'
import CommuneMap from './CommuneMap.vue'
import type { ContexteCarte } from '@/composables/carte'
import type { LatLng } from '@/types/api'
import type { LeafletMouseEvent, Marker } from 'leaflet'

/** Choix d'une position par clic sur la carte de la commune (refusé hors du territoire). */
const props = withDefaults(defineProps<{ lat?: number | string | null; lng?: number | string | null; hauteur?: string }>(), { hauteur: '300px' })
const emit = defineEmits<{ 'update:lat': [valeur: number]; 'update:lng': [valeur: number] }>()
const refs = useReferentielsStore()
const ui = useUiStore()
let marqueur: Marker | null = null
let ctx: ContexteCarte | null = null

function dansPolygone(lat: number, lng: number, poly: LatLng[]): boolean {
  let dedans = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i]
    const [yj, xj] = poly[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dedans = !dedans
  }
  return dedans
}

function placer(lat: number, lng: number): void {
  if (!ctx) return
  if (!marqueur) {
    const m = ctx.L.marker([lat, lng], {
      draggable: true,
      icon: ctx.L.divIcon({ className: '', html: '<div class="marqueur-etape" style="width:26px;height:26px;background:#0b5d3b">●</div>', iconSize: [26, 26], iconAnchor: [13, 13] }),
    }).addTo(ctx.carte)
    m.on('dragend', () => choisir(m.getLatLng().lat, m.getLatLng().lng))
    marqueur = m
  } else marqueur.setLatLng([lat, lng])
}

function choisir(lat: number, lng: number): void {
  if (!dansPolygone(lat, lng, refs.commune?.contour || [])) {
    ui.erreur('Cette position est hors du territoire de la commune.')
    if (props.lat) placer(Number(props.lat), Number(props.lng))
    return
  }
  const r = (x: number) => Math.round(x * 1e7) / 1e7
  emit('update:lat', r(lat))
  emit('update:lng', r(lng))
  placer(lat, lng)
}

function pret(c: ContexteCarte): void {
  ctx = c
  c.carte.getContainer().style.cursor = 'crosshair'
  c.carte.on('click', (e: LeafletMouseEvent) => choisir(e.latlng.lat, e.latlng.lng))
  if (props.lat && props.lng) {
    placer(Number(props.lat), Number(props.lng))
    c.carte.setView([Number(props.lat), Number(props.lng)], 16)
  }
}
watch(() => [props.lat, props.lng], ([a, b]) => a && b && placer(Number(a), Number(b)))
</script>

<template>
  <div class="carte" style="overflow: hidden">
    <CommuneMap :hauteur="hauteur" :controle-fonds="true" @pret="pret" />
    <div class="petit muet" style="padding: 8px 12px; border-top: 1px solid var(--bord)">
      <template v-if="lat && lng">Position : <span class="mono">{{ Number(lat).toFixed(6) }}, {{ Number(lng).toFixed(6) }}</span> — déplacez le repère pour corriger.</template>
      <template v-else>Cliquez sur la carte pour placer le repère.</template>
    </div>
  </div>
</template>
