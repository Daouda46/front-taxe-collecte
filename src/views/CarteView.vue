<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Layers, Store, Hexagon, ShoppingBasket, UserCheck, Landmark, Search, PanelLeftClose, PanelLeftOpen, RefreshCw, Route as IconeRoute } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { couleurStatut, couleurTaux, icone, SVG } from '@/composables/carte'
import type { ContexteCarte } from '@/composables/carte'
import type { CircleMarker, LayerGroup, PopupEvent } from 'leaflet'
import type { AgentCarte, Carte, StatutEtablissement } from '@/types/api'
import { fcfa, nombre, pourcentage, relatif, distance, STATUTS_ETABLISSEMENT, initiales, heure } from '@/utils/format'
import CommuneMap from '@/components/map/CommuneMap.vue'

const route = useRoute()
const router = useRouter()
const ui = useUiStore()
const RAFRAICHISSEMENT = Number(import.meta.env.VITE_RAFRAICHISSEMENT_AGENTS || 30) * 1000

const donnees = ref<Carte | null>(null)
const panneau = ref(true)
const chargement = ref(true)
const couches = reactive({
  etablissements: route.query.couche !== 'agents',
  quartiers: true,
  choroplethe: false,
  marches: true,
  agents: true,
  traces: true,
  projets: route.query.couche === 'projets',
})
const CLES_STATUTS = Object.keys(STATUTS_ETABLISSEMENT) as StatutEtablissement[]
const statuts = reactive(Object.fromEntries(CLES_STATUTS.map((k) => [k, !route.query.statut || route.query.statut === k])) as Record<StatutEtablissement, boolean>)
const filtre = reactive<{ quartier: number | ''; categorie: number | ''; q: string }>({ quartier: route.query.quartier ? Number(route.query.quartier) : '', categorie: '', q: '' })

type NomCouche = 'quartiers' | 'marches' | 'etablissements' | 'traces' | 'agents' | 'projets'
let ctx: ContexteCarte | null = null
const groupes: Partial<Record<NomCouche, LayerGroup>> = {}
let minuteur: ReturnType<typeof setInterval> | undefined

const etablissementsFiltres = computed(() => {
  const q = filtre.q.trim().toLowerCase()
  return (donnees.value?.etablissements || []).filter((e) =>
    statuts[e.statut]
    && (!filtre.quartier || e.quartier?.id === filtre.quartier)
    && (!filtre.categorie || e.categorie?.id === filtre.categorie)
    && (!q || e.code.toLowerCase().includes(q) || e.nom.toLowerCase().includes(q) || e.proprietaire.nom.toLowerCase().includes(q)))
})

const compteurs = computed(() => {
  const c = Object.fromEntries(CLES_STATUTS.map((k) => [k, 0])) as Record<StatutEtablissement, number>
  for (const e of donnees.value?.etablissements || []) {
    if ((!filtre.quartier || e.quartier?.id === filtre.quartier) && (!filtre.categorie || e.categorie?.id === filtre.categorie)) c[e.statut]++
  }
  return c
})

const categories = computed(() => {
  const m = new Map<number, string>()
  for (const e of donnees.value?.etablissements || []) if (e.categorie) m.set(e.categorie.id, e.categorie.libelle)
  return [...m].map(([id, libelle]) => ({ id, libelle })).sort((a, b) => a.libelle.localeCompare(b.libelle))
})

const agents = computed(() => donnees.value?.agents || [])
const enService = computed(() => agents.value.filter((a) => a.en_service).length)

async function charger() {
  chargement.value = true
  try {
    donnees.value = await adminApi.carte()
    dessinerTout()
    focaliserDepuisUrl()
  } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}

async function rafraichirAgents() {
  try {
    const r = await adminApi.agentsCarte()
    if (donnees.value) donnees.value.agents = r.data
    dessinerAgents()
  } catch { /* nouvel essai au prochain passage */ }
}

function pret(c: ContexteCarte) {
  ctx = c
  for (const nom of ['quartiers', 'marches', 'etablissements', 'traces', 'agents', 'projets'] as NomCouche[]) groupes[nom] = c.L.layerGroup().addTo(c.carte)
  c.carte.on('popupopen', (e: PopupEvent) => {
    e.popup.getElement()?.querySelectorAll<HTMLElement>('[data-lien]').forEach((a) => {
      a.onclick = (ev) => { ev.preventDefault(); if (a.dataset.lien) router.push(a.dataset.lien) }
    })
  })
  charger()
  minuteur = setInterval(rafraichirAgents, RAFRAICHISSEMENT)
}
onBeforeUnmount(() => clearInterval(minuteur))

// --------------------------------------------------------------------------

function dessinerTout() {
  dessinerQuartiers(); dessinerMarches(); dessinerEtablissements(); dessinerAgents(); dessinerProjets()
}

function dessinerQuartiers() {
  const g = groupes.quartiers
  if (!g || !ctx) return
  const { L } = ctx
  g.clearLayers()
  if (!couches.quartiers) return
  for (const q of donnees.value?.quartiers || []) {
    const selection = filtre.quartier === q.id
    const couleur = couches.choroplethe ? couleurTaux(q.taux_a_jour) : '#0f7a4d'
    const p = L.polygon(q.contour, {
      color: selection ? '#f08c00' : couleur, weight: selection ? 3 : 1.4, dashArray: couches.choroplethe ? undefined : '4 4',
      fillColor: couleur, fillOpacity: couches.choroplethe ? 0.38 : (selection ? 0.08 : 0.03),
    })
    p.bindTooltip(q.nom, { permanent: true, direction: 'center', className: 'etiquette-quartier' })
    p.bindPopup(`
      <div class="popup-titre">${q.nom}</div>
      <div class="popup-ligne"><span>Établissements</span><b>${nombre(q.nb_etablissements)}</b></div>
      <div class="popup-ligne"><span>En retard</span><b style="color:#dc2626">${nombre(q.nb_en_retard)}</b></div>
      <div class="popup-ligne"><span>Taux à jour</span><b>${pourcentage(q.taux_a_jour)}</b></div>
      <div class="popup-ligne"><span>Reste dû</span><b>${fcfa(q.montant_du)}</b></div>
      <a class="popup-lien" href="#" data-lien="/etablissements?quartier_id=${q.id}">Voir les établissements →</a>`)
    g.addLayer(p)
  }
}

function dessinerMarches() {
  const g = groupes.marches
  if (!g || !ctx) return
  const { L } = ctx
  g.clearLayers()
  if (!couches.marches) return
  for (const m of donnees.value?.marches || []) {
    g.addLayer(L.marker(m.position, { icon: icone(`<div class="marqueur-marche">${SVG.marche}</div>`), zIndexOffset: 500 })
      .bindPopup(`<div class="popup-titre">${m.nom}</div><div class="muet">${m.quartier}</div>
        <div class="popup-ligne"><span>Établissements</span><b>${nombre(m.nb_etablissements)}</b></div>`))
  }
}

function dessinerEtablissements() {
  const g = groupes.etablissements
  if (!g || !ctx) return
  const { L } = ctx
  g.clearLayers()
  if (!couches.etablissements) return
  for (const e of etablissementsFiltres.value) {
    const c = couleurStatut(e.statut)
    g.addLayer(L.circleMarker([e.position.lat, e.position.lng], {
      radius: e.statut === 'en_retard' ? 7 : 6, color: '#fff', weight: 1.5, fillColor: c, fillOpacity: 0.95,
    }).bindPopup(`
      <div class="popup-titre">${e.nom}</div>
      <div class="mono muet">${e.code}</div>
      <div style="margin:6px 0"><span class="badge" style="background:${STATUTS_ETABLISSEMENT[e.statut].fond};color:${c}"><span class="point"></span>${e.statut_libelle}</span></div>
      <div class="popup-ligne"><span>Quartier</span><b>${e.quartier?.nom || '—'}</b></div>
      ${e.lieu ? `<div class="popup-ligne"><span>Lieu</span><b>${e.lieu}</b></div>` : ''}
      <div class="popup-ligne"><span>Propriétaire</span><b>${e.proprietaire.nom}</b></div>
      <div class="popup-ligne"><span>Montant dû</span><b style="color:${e.montant_du ? '#dc2626' : '#059669'}">${fcfa(e.montant_du)}</b></div>
      ${e.nb_periodes_en_retard ? `<div class="popup-ligne"><span>Périodes en retard</span><b>${e.nb_periodes_en_retard}</b></div>` : ''}
      <a class="popup-lien" href="#" data-lien="/etablissements/${e.id}">Ouvrir la fiche →</a>`))
  }
}

function dessinerAgents() {
  const ga = groupes.agents
  const gt = groupes.traces
  if (!ga || !gt || !ctx) return
  const { L } = ctx
  ga.clearLayers(); gt.clearLayers()
  if (!couches.agents) return
  for (const a of agents.value) {
    if (couches.traces && a.service && a.service.trace.length > 1) {
      gt.addLayer(L.polyline(a.service.trace, { color: '#2563eb', weight: 3.5, opacity: 0.75, lineCap: 'round' }))
    }
    if (!a.position) continue
    const classe = a.en_service ? 'en-service' : 'hors-service'
    ga.addLayer(L.marker([a.position.lat, a.position.lng], {
      icon: icone(`<div class="marqueur-agent ${classe}">${initiales(a.nom)}</div>`, '', 34), zIndexOffset: 1000,
    }).bindPopup(`
      <div class="popup-titre">${a.nom}</div><div class="mono muet">${a.matricule}</div>
      <div style="margin:6px 0">${a.en_service ? '<span class="badge badge-vert"><span class="point"></span>En service</span>' : '<span class="badge badge-gris">Hors service</span>'}</div>
      <div class="popup-ligne"><span>Dernière position</span><b>${relatif(a.position.at)}</b></div>
      ${a.service ? `<div class="popup-ligne"><span>Début du service</span><b>${heure(a.service.debut)}</b></div>
      <div class="popup-ligne"><span>Distance</span><b>${distance(a.service.distance_m)}</b></div>
      ${a.service.nb_points_hors_commune ? `<div class="popup-ligne"><span>Points hors commune</span><b style="color:#dc2626">${a.service.nb_points_hors_commune}</b></div>` : ''}
      <a class="popup-lien" href="#" data-lien="/tournees/${a.service.uuid}">Voir la tournée →</a><br>` : ''}
      <a class="popup-lien" href="#" data-lien="/agents/${a.id}" style="margin-top:2px">Fiche de l’agent →</a>`))
  }
}

function dessinerProjets() {
  const g = groupes.projets
  if (!g || !ctx) return
  const { L } = ctx
  g.clearLayers()
  if (!couches.projets) return
  for (const p of donnees.value?.projets || []) {
    g.addLayer(L.marker(p.position, { icon: icone(`<div class="marqueur-projet">${SVG.projet}</div>`) })
      .bindPopup(`<div class="popup-titre">${p.titre}</div>
        <div class="popup-ligne"><span>Statut</span><b>${p.statut}</b></div>
        <div class="popup-ligne"><span>Avancement</span><b>${pourcentage(p.avancement)}</b></div>
        <div class="popup-ligne"><span>Budget</span><b>${fcfa(p.budget)}</b></div>`))
  }
}

watch(() => [couches.quartiers, couches.choroplethe, filtre.quartier], dessinerQuartiers)
watch(() => couches.marches, dessinerMarches)
watch(() => [couches.etablissements, etablissementsFiltres.value], dessinerEtablissements)
watch(() => [couches.agents, couches.traces], dessinerAgents)
watch(() => couches.projets, dessinerProjets)

watch(() => filtre.quartier, (id) => {
  const q = donnees.value?.quartiers.find((x) => x.id === id)
  if (q && ctx) ctx.carte.flyToBounds(ctx.L.latLngBounds(q.contour), { padding: [30, 30], duration: 0.6 })
  else if (!id && ctx) ctx.carte.flyToBounds(ctx.limites, { duration: 0.6 })
})

function allerAgent(a: AgentCarte) {
  if (!a.position || !ctx) return
  couches.agents = true
  ctx.carte.flyTo([a.position.lat, a.position.lng], 17, { duration: 0.6 })
}

function focaliserDepuisUrl() {
  // Position précise (lieu d'un encaissement, d'un projet…)
  const lat = Number(route.query.lat)
  const lng = Number(route.query.lng)
  if (lat && lng && ctx) {
    ctx.carte.setView([lat, lng], 18)
    ctx.L.circleMarker([lat, lng], { radius: 11, color: '#0b5d3b', weight: 3, fillColor: '#f97316', fillOpacity: 0.9 }).addTo(ctx.carte)
    return
  }
  const id = Number(route.query.etablissement)
  const e = id ? donnees.value?.etablissements.find((x) => x.id === id) : undefined
  if (e && ctx) {
    ctx.carte.setView([e.position.lat, e.position.lng], 18)
    groupes.etablissements?.eachLayer((l) => {
      const m = l as CircleMarker
      const p = m.getLatLng()
      if (p.lat === e.position.lat && p.lng === e.position.lng) m.openPopup()
    })
  }
}

function tousStatuts(v: boolean) { for (const k of CLES_STATUTS) statuts[k] = v }
</script>

<template>
  <div class="vue-carte">
    <aside class="panneau carte" :class="{ ferme: !panneau }">
      <div class="panneau-entete">
        <div>
          <h2>Carte de {{ donnees?.commune.nom || 'la commune' }}</h2>
          <div class="petit muet">{{ nombre(etablissementsFiltres.length) }} établissement(s) affiché(s)</div>
        </div>
        <button class="btn btn-fantome btn-s btn-icone" title="Replier" @click="panneau = false"><PanelLeftClose /></button>
      </div>
      <div class="panneau-corps">
        <div class="recherche-carte">
          <Search />
          <input v-model="filtre.q" class="input input-s" placeholder="Code, activité, propriétaire…" />
        </div>
        <div class="form-grille mt-8" style="gap: 8px">
          <select v-model="filtre.quartier" class="input input-s">
            <option value="">Tous les quartiers</option>
            <option v-for="q in donnees?.quartiers || []" :key="q.id" :value="q.id">{{ q.nom }}</option>
          </select>
          <select v-model="filtre.categorie" class="input input-s">
            <option value="">Toutes catégories</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.libelle }}</option>
          </select>
        </div>

        <div class="section">
          <div class="ligne-entre"><span class="label">Statut de paiement</span>
            <span class="petit"><a href="#" @click.prevent="tousStatuts(true)">tous</a> · <a href="#" @click.prevent="tousStatuts(false)">aucun</a></span></div>
          <label v-for="(s, k) in STATUTS_ETABLISSEMENT" :key="k" class="statut-ligne">
            <input v-model="statuts[k]" type="checkbox" />
            <span class="puce" :style="{ background: s.couleur }" />
            <span class="flex-1">{{ s.libelle }}</span>
            <span class="petit gras">{{ nombre(compteurs[k]) }}</span>
          </label>
        </div>

        <div class="section">
          <div class="label"><Layers :size="14" style="vertical-align: -2px" /> Couches</div>
          <label class="couche"><input v-model="couches.etablissements" type="checkbox" /><Store /> Établissements</label>
          <label class="couche"><input v-model="couches.quartiers" type="checkbox" /><Hexagon /> Quartiers</label>
          <label v-if="couches.quartiers" class="couche sous"><input v-model="couches.choroplethe" type="checkbox" /> Colorer par taux à jour</label>
          <label class="couche"><input v-model="couches.marches" type="checkbox" /><ShoppingBasket /> Marchés</label>
          <label class="couche"><input v-model="couches.agents" type="checkbox" /><UserCheck /> Agents</label>
          <label v-if="couches.agents" class="couche sous"><input v-model="couches.traces" type="checkbox" /> Tracés GPS du jour</label>
          <label class="couche"><input v-model="couches.projets" type="checkbox" /><Landmark /> Projets communaux</label>
        </div>

        <div class="section">
          <div class="ligne-entre">
            <span class="label">Agents · {{ enService }} en service</span>
            <button class="btn btn-fantome btn-xs" title="Actualiser" @click="rafraichirAgents"><RefreshCw :size="13" /></button>
          </div>
          <div v-for="a in agents" :key="a.id" class="agent-ligne" @click="allerAgent(a)">
            <div class="avatar" :style="{ width: '30px', height: '30px', fontSize: '11px', background: a.en_service ? 'var(--vert-100)' : '#e8edeb', color: a.en_service ? 'var(--vert-700)' : '#64748b' }">{{ initiales(a.nom) }}</div>
            <div class="flex-1" style="min-width: 0">
              <div class="gras tronque">{{ a.nom }}</div>
              <div class="petit muet">{{ a.en_service ? `En service · ${distance(a.service?.distance_m)}` : (a.position ? `Vu ${relatif(a.position.at)}` : 'Aucune position') }}</div>
            </div>
            <RouterLink v-if="a.service" :to="{ name: 'tournee', params: { uuid: a.service.uuid } }" class="btn btn-fantome btn-xs" title="Tournée" @click.stop><IconeRoute :size="14" /></RouterLink>
          </div>
          <p class="petit muet mt-8">Positions actualisées toutes les {{ RAFRAICHISSEMENT / 1000 }} s.</p>
        </div>
      </div>
    </aside>

    <div class="zone-carte">
      <CommuneMap hauteur="100%" @pret="pret">
        <button v-if="!panneau" class="btn btn-s ouvrir-panneau" @click="panneau = true"><PanelLeftOpen /> Filtres</button>
        <div class="legende legende-carte">
          <template v-if="couches.choroplethe && couches.quartiers">
            <div class="gras">Quartiers – taux à jour</div>
            <div><i style="background:#059669" /> ≥ 75 %</div><div><i style="background:#65a30d" /> 55–75 %</div>
            <div><i style="background:#d97706" /> 40–55 %</div><div><i style="background:#dc2626" /> &lt; 40 %</div>
          </template>
          <template v-else>
            <div v-for="(s, k) in STATUTS_ETABLISSEMENT" :key="k"><i :style="{ background: s.couleur }" />{{ s.libelle }}</div>
          </template>
          <div v-if="couches.agents"><i style="background: var(--vert-600)" />Agent en service</div>
        </div>
        <div v-if="chargement" class="chargement-carte"><RefreshCw class="tourne" :size="16" /> Chargement de la carte…</div>
      </CommuneMap>
    </div>
  </div>
</template>

<style scoped>
.vue-carte { flex: 1; display: flex; min-height: 0; position: relative; }
.panneau { width: 330px; flex-shrink: 0; border-radius: 0; border-width: 0 1px 0 0; display: flex; flex-direction: column; min-height: 0; z-index: 2; }
.panneau.ferme { display: none; }
.panneau-entete { padding: 16px 16px 10px; display: flex; justify-content: space-between; gap: 8px; }
.panneau-corps { padding: 0 16px 16px; overflow-y: auto; flex: 1; }
.recherche-carte { position: relative; }
.recherche-carte svg { position: absolute; left: 10px; top: 8px; width: 15px; color: var(--texte-3); }
.recherche-carte .input { padding-left: 32px; }
.section { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--bord); }
.section .label { display: block; margin-bottom: 8px; }
.statut-ligne, .couche { display: flex; align-items: center; gap: 9px; padding: 5px 4px; border-radius: 6px; cursor: pointer; }
.statut-ligne:hover, .couche:hover { background: var(--surface-2); }
.statut-ligne input, .couche input { accent-color: var(--vert-600); width: 15px; height: 15px; }
.puce { width: 11px; height: 11px; border-radius: 50%; }
.couche svg { width: 16px; height: 16px; color: var(--texte-3); }
.couche.sous { padding-left: 28px; font-size: 13px; color: var(--texte-2); }
.agent-ligne { display: flex; align-items: center; gap: 10px; padding: 7px 6px; border-radius: 8px; cursor: pointer; }
.agent-ligne:hover { background: var(--surface-2); }
.zone-carte { flex: 1; position: relative; min-width: 0; }
.ouvrir-panneau { position: absolute; top: 12px; left: 56px; z-index: 500; background: #fff; box-shadow: var(--ombre-2); }
.legende-carte { position: absolute; bottom: 30px; left: 10px; z-index: 500; }
.chargement-carte { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); z-index: 500; background: #fff; padding: 8px 14px; border-radius: 20px; box-shadow: var(--ombre-2); display: flex; gap: 8px; align-items: center; font-weight: 550; }
@media (max-width: 900px) { .panneau { position: absolute; inset: 0 auto 0 0; box-shadow: var(--ombre-3); } }
</style>
