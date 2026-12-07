<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronLeft, ClipboardCheck, Receipt, Play, Flag, RefreshCw } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { fcfa, heure, date, duree, distance, relatif, initiales } from '@/utils/format'
import { icone } from '@/composables/carte'
import type { ContexteCarte } from '@/composables/carte'
import type { LatLngTuple, LayerGroup } from 'leaflet'
import type { Tournee } from '@/types/api'
import CommuneMap from '@/components/map/CommuneMap.vue'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'

/** Tracé GPS d'une tournée (rafraîchi en direct si le service est en cours), contrôles et encaissements. */
const route = useRoute()
const ui = useUiStore()
type Etape =
  | { type: 'debut'; date: string }
  | { type: 'fin'; date: string }
  | { type: 'controle'; date: string; c: Tournee['controles'][number] }
  | { type: 'paiement'; date: string; p: Tournee['paiements'][number] }

const s = ref<Tournee | null>(null)
let ctx: ContexteCarte | null = null
let couche: LayerGroup | null = null
let minuteur: ReturnType<typeof setInterval> | undefined

async function charger() {
  try { s.value = (await adminApi.service(String(route.params.uuid))).data; dessiner() } catch (e) { ui.erreur(messageErreur(e)) }
}
onMounted(() => {
  charger()
  minuteur = setInterval(() => s.value?.en_cours && charger(), 20000)
})
onBeforeUnmount(() => clearInterval(minuteur))

const chronologie = computed<Etape[]>(() => {
  if (!s.value) return []
  const etapes: Etape[] = [
    { type: 'debut', date: s.value.debut },
    ...s.value.controles.map((c): Etape => ({ type: 'controle', date: c.date, c })),
    ...s.value.paiements.map((p): Etape => ({ type: 'paiement', date: p.date, p })),
    ...(s.value.fin ? [{ type: 'fin', date: s.value.fin } as Etape] : []),
  ]
  return etapes.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
})
const encaisse = computed(() => (s.value?.paiements || []).filter((p) => p.statut === 'confirme').reduce((t, p) => t + p.total, 0))

function pret(c: ContexteCarte) { ctx = c; couche = c.L.layerGroup().addTo(c.carte); dessiner(true) }

function dessiner(cadrer = false) {
  if (!ctx || !s.value || !couche) return
  const L = ctx.L
  const g = couche
  const t = s.value
  g.clearLayers()
  const pts: LatLngTuple[] = t.points.map((p) => [p.lat, p.lng])
  if (pts.length > 1) {
    g.addLayer(L.polyline(pts, { color: '#ffffff', weight: 8, opacity: 0.9 }))
    g.addLayer(L.polyline(pts, { color: '#2563eb', weight: 4.5, opacity: 0.95 }))
  }
  t.points.filter((p) => !p.dans_commune).forEach((p) => g.addLayer(L.circleMarker([p.lat, p.lng], { radius: 5, color: '#dc2626', fillOpacity: 1 }).bindTooltip(`Hors commune · ${heure(p.at)}`)))
  if (pts.length) {
    g.addLayer(L.marker(pts[0], { icon: icone('<div class="marqueur-etape" style="background:#059669">D</div>', '', 22) }).bindTooltip(`Départ · ${heure(t.debut)}`))
    const dernier = pts[pts.length - 1]
    g.addLayer(L.marker(dernier, {
      icon: t.en_cours ? icone(`<div class="marqueur-agent en-service">${initiales(t.agent.nom)}</div>`, '', 34) : icone('<div class="marqueur-etape" style="background:#0f172a">A</div>', '', 22),
      zIndexOffset: 1000,
    }).bindTooltip(t.en_cours ? `Position actuelle · ${relatif(t.derniere_position?.at)}` : `Arrivée · ${heure(t.fin)}`))
  }
  t.controles.forEach((c, i) => c.position && g.addLayer(L.marker([c.position.lat, c.position.lng], {
    icon: icone(`<div class="marqueur-etape" style="background:${c.type_constat ? '#dc2626' : '#f08c00'}">${i + 1}</div>`, '', 22),
  }).bindPopup(`<div class="popup-titre">${c.etablissement.nom}</div><div class="mono muet">${c.etablissement.code}</div>
      <div class="popup-ligne"><span>Heure</span><b>${heure(c.date)}</b></div><div class="popup-ligne"><span>Résultat</span><b>${c.resultat}</b></div>
      ${c.type_constat ? `<div class="popup-ligne"><span>Constat</span><b style="color:#dc2626">${c.type_constat}</b></div>` : ''}
      <div class="popup-ligne"><span>Dû</span><b>${fcfa(c.montant_du)}</b></div>`)))
  t.paiements.forEach((p) => p.position && g.addLayer(L.circleMarker([p.position.lat, p.position.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#16a34a', fillOpacity: 1 })
    .bindPopup(`<div class="popup-titre">${fcfa(p.total)}</div><div>${p.operateur_libelle} · ${heure(p.date)}</div><div class="mono muet">${p.numero_recu || ''}</div>`)))
  if (cadrer && pts.length) ctx.carte.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 17 })
}
</script>

<template>
  <div class="vue-tournee">
    <aside class="panneau carte">
      <div style="padding: 16px">
        <div class="fil"><RouterLink v-if="s" :to="{ name: 'agent', params: { id: s.agent.id } }"><ChevronLeft :size="14" style="vertical-align: -2px" /> {{ s.agent.nom }}</RouterLink></div>
        <template v-if="s">
          <div class="ligne-entre"><h2>Tournée du {{ date(s.debut, { weekday: 'long', day: 'numeric', month: 'long', year: undefined }) }}</h2>
            <span v-if="s.en_cours" class="badge badge-vert"><span class="point" />En direct</span></div>
          <p class="petit muet">{{ heure(s.debut) }} – {{ s.fin ? heure(s.fin) : 'en cours' }} · source {{ s.source }}</p>
          <div class="grille g-2 mt-16" style="gap: 8px">
            <div class="mini"><div class="petit muet">Durée</div><div class="gras">{{ duree(s.duree_secondes) }}</div></div>
            <div class="mini"><div class="petit muet">Distance</div><div class="gras">{{ distance(s.distance_m) }}</div></div>
            <div class="mini"><div class="petit muet">Contrôles</div><div class="gras">{{ s.controles.length }}</div></div>
            <div class="mini"><div class="petit muet">Encaissé</div><div class="gras">{{ fcfa(encaisse) }}</div></div>
          </div>
          <div v-if="s.nb_points_hors_commune" class="alerte-boite attention mt-16">{{ s.nb_points_hors_commune }} point(s) GPS enregistré(s) hors de la commune.</div>
          <button v-if="s.en_cours" class="btn btn-s btn-bloc mt-16" @click="charger"><RefreshCw /> Actualiser (auto toutes les 20 s)</button>
        </template>
        <div v-else class="squelette" style="height: 160px" />
      </div>
      <div class="chrono">
        <div class="label" style="padding: 0 16px 8px">Chronologie</div>
        <div v-for="(x, i) in chronologie" :key="i" class="etape">
          <div class="puce" :class="x.type"><Play v-if="x.type === 'debut'" /><Flag v-else-if="x.type === 'fin'" /><ClipboardCheck v-else-if="x.type === 'controle'" /><Receipt v-else /></div>
          <div class="flex-1" style="min-width: 0">
            <div class="petit muet">{{ heure(x.date) }}</div>
            <template v-if="x.type === 'debut'"><div class="gras">Début du service</div></template>
            <template v-else-if="x.type === 'fin'"><div class="gras">Fin du service</div></template>
            <template v-else-if="x.type === 'controle'">
              <RouterLink :to="{ name: 'etablissement', params: { id: x.c.etablissement.id } }" class="gras">{{ x.c.etablissement.nom }}</RouterLink>
              <div class="petit">{{ x.c.resultat }} · dû {{ fcfa(x.c.montant_du) }}</div>
              <div v-if="x.c.type_constat" class="petit danger-texte">{{ x.c.type_constat }}{{ x.c.mise_en_demeure ? ' · mise en demeure' : '' }}</div>
            </template>
            <template v-else>
              <RouterLink :to="{ name: 'paiement', params: { uuid: x.p.uuid } }" class="gras">{{ fcfa(x.p.total) }}</RouterLink>
              <div class="petit"><OperateurBadge :valeur="x.p.operateur" /> · {{ x.p.etablissement.code }}</div>
            </template>
          </div>
        </div>
      </div>
    </aside>
    <div class="zone-carte">
      <CommuneMap hauteur="100%" fond="clair" @pret="pret" />
      <div class="legende" style="position: absolute; bottom: 30px; left: 10px; z-index: 500">
        <div><i style="background: #2563eb; border-radius: 2px; height: 4px" />Tracé GPS</div>
        <div><i style="background: #f08c00" />Contrôle</div><div><i style="background: #dc2626" />Constat / hors commune</div><div><i style="background: #16a34a" />Encaissement</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.vue-tournee { flex: 1; display: flex; min-height: 0; }
.panneau { width: 360px; flex-shrink: 0; border-radius: 0; border-width: 0 1px 0 0; overflow-y: auto; }
.zone-carte { flex: 1; position: relative; }
.mini { background: var(--surface-2); border-radius: 8px; padding: 8px 10px; }
.chrono { border-top: 1px solid var(--bord); padding: 14px 0; }
.etape { display: flex; gap: 12px; padding: 8px 16px; position: relative; }
.etape::before { content: ''; position: absolute; left: 29px; top: 34px; bottom: -8px; width: 2px; background: var(--bord); }
.etape:last-child::before { display: none; }
.puce { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; color: #fff; z-index: 1; }
.puce svg { width: 14px; height: 14px; }
.puce.debut { background: var(--succes); } .puce.fin { background: #0f172a; } .puce.controle { background: var(--orange); } .puce.paiement { background: #16a34a; }
@media (max-width: 900px) { .vue-tournee { flex-direction: column-reverse; } .panneau { width: 100%; max-height: 45vh; } .zone-carte { min-height: 50vh; } }
</style>
