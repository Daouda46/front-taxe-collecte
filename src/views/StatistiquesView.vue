<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Download, Wallet, Receipt, Building2, Percent, AlertTriangle, Smartphone, Users, FileSpreadsheet } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { fcfa, nombre, pourcentage, date, moisLibelle, aujourdhui, debutMois, OPERATEURS } from '@/utils/format'
import { couleurTaux } from '@/composables/carte'
import type { ContexteCarte } from '@/composables/carte'
import type { Component } from 'vue'
import type { LayerGroup } from 'leaflet'
import type { Statistiques, TypeExport } from '@/types/api'
import KpiCard from '@/components/ui/KpiCard.vue'
import ChartCanvas from '@/components/charts/ChartCanvas.vue'
import CommuneMap from '@/components/map/CommuneMap.vue'

const ui = useUiStore()
const refs = useReferentielsStore()
const periode = reactive({ du: debutMois(), au: aujourdhui() })
const s = ref<Statistiques | null>(null)
const chargement = ref(false)

interface Preset { cle: string; libelle: string; du: () => string; au: () => string }
const PRESETS: Preset[] = [
  { cle: 'jour', libelle: 'Aujourd’hui', du: () => aujourdhui(), au: () => aujourdhui() },
  { cle: '7j', libelle: '7 jours', du: () => aujourdhui(-6), au: () => aujourdhui() },
  { cle: 'mois', libelle: 'Ce mois', du: () => debutMois(), au: () => aujourdhui() },
  { cle: '30j', libelle: '30 jours', du: () => aujourdhui(-29), au: () => aujourdhui() },
  { cle: 'annee', libelle: 'Cette année', du: () => aujourdhui().slice(0, 4) + '-01-01', au: () => aujourdhui() },
]
const preset = computed(() => PRESETS.find((p) => p.du() === periode.du && p.au() === periode.au)?.cle)
function choisir(p: Preset) { periode.du = p.du(); periode.au = p.au() }

async function charger() {
  chargement.value = true
  try { s.value = await adminApi.statistiques(periode); dessinerQuartiers() } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}
watch(periode, charger, { immediate: true })
refs.charger()

const VERT = '#0b5d3b'
const evolution = computed(() => ({
  labels: (s.value?.evolution || []).map((m) => moisLibelle(m.mois)),
  datasets: [
    { label: 'Mobile money', data: (s.value?.evolution || []).map((m) => m.mobile_money), backgroundColor: '#2563eb', borderRadius: 4, stack: 'a' },
    { label: 'Espèces', data: (s.value?.evolution || []).map((m) => m.especes), backgroundColor: '#16a34a', borderRadius: 4, stack: 'a' },
  ],
}))
const parJour = computed(() => ({
  labels: (s.value?.par_jour || []).map((j) => date(j.jour, { day: '2-digit', month: 'short', year: undefined })),
  datasets: [{ label: 'Encaissé', data: (s.value?.par_jour || []).map((j) => j.total), borderColor: VERT, backgroundColor: 'rgba(11,93,59,.12)', fill: true, tension: 0.3, pointRadius: 3 }],
}))
const parOperateur = computed(() => ({
  labels: (s.value?.par_operateur || []).map((o) => o.libelle),
  datasets: [{ data: (s.value?.par_operateur || []).map((o) => o.total), backgroundColor: (s.value?.par_operateur || []).map((o) => OPERATEURS[o.operateur]?.couleur), borderWidth: 0 }],
}))
const parCanal = computed(() => ({
  labels: (s.value?.par_canal || []).map((c) => c.canal),
  datasets: [{ data: (s.value?.par_canal || []).map((c) => c.total), backgroundColor: ['#0b5d3b', '#f97316', '#2563eb', '#7c3aed'], borderWidth: 0 }],
}))
const parTaxe = computed(() => ({
  labels: (s.value?.par_taxe || []).map((t) => t.code),
  datasets: [{ label: 'Encaissé', data: (s.value?.par_taxe || []).map((t) => t.total), backgroundColor: '#0b5d3b', borderRadius: 6 }],
}))
const maxAgent = computed(() => Math.max(1, ...(s.value?.par_agent || []).map((a) => a.total)))

// Carte choroplèthe des quartiers (taux d'établissements à jour)
let ctx: ContexteCarte | null = null
let couche: LayerGroup | null = null
function surPret(c: ContexteCarte) { ctx = c; dessinerQuartiers() }
function dessinerQuartiers() {
  if (!ctx || !s.value || !refs.quartiers.length) return
  couche?.remove()
  const groupe = ctx.L.layerGroup().addTo(ctx.carte)
  couche = groupe
  for (const q of refs.quartiers) {
    const st = s.value?.par_quartier.find((x) => x.quartier_id === q.id)
    if (!q.contour?.length) continue
    ctx.L.polygon(q.contour, { color: '#fff', weight: 1.5, fillColor: couleurTaux(st?.taux_a_jour), fillOpacity: 0.6 })
      .bindTooltip(`<strong>${q.nom}</strong><br>${st ? `${pourcentage(st.taux_a_jour)} à jour · ${fcfa(st.total)} encaissés<br>${fcfa(st.montant_du)} dus` : 'Aucune donnée'}`, { sticky: true })
      .addTo(groupe)
  }
}
watch(() => refs.quartiers.length, dessinerQuartiers)

interface ExportDispo { type: TypeExport; libelle: string; icone: Component; periode?: boolean }
const EXPORTS: ExportDispo[] = [
  { type: 'paiements', libelle: 'Paiements de la période', icone: Receipt, periode: true },
  { type: 'etablissements', libelle: 'Établissements et situation', icone: Building2 },
  { type: 'retardataires', libelle: 'Retardataires', icone: AlertTriangle },
  { type: 'clotures', libelle: 'Clôtures de caisse', icone: Wallet, periode: true },
  { type: 'contribuables', libelle: 'Contribuables', icone: Users },
  { type: 'agents', libelle: 'Performance des agents', icone: Smartphone, periode: true },
]
const enCours = ref('')
async function exporter(e: ExportDispo) {
  enCours.value = e.type
  try { await adminApi.exporter(e.type, e.periode ? { ...periode } : {}) } catch (err) { ui.erreur(messageErreur(err)) } finally { enCours.value = '' }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Statistiques et exports</h1>
        <p class="sous-titre">Du {{ date(periode.du) }} au {{ date(periode.au) }}<span v-if="chargement" class="muet"> · actualisation…</span></p>
      </div>
      <div class="page-actions">
        <div class="segments">
          <button v-for="p in PRESETS" :key="p.cle" :class="{ actif: preset === p.cle }" @click="choisir(p)">{{ p.libelle }}</button>
        </div>
        <input v-model="periode.du" type="date" class="input" style="width:auto" :max="periode.au" />
        <input v-model="periode.au" type="date" class="input" style="width:auto" :min="periode.du" :max="aujourdhui()" />
      </div>
    </div>

    <div class="grille g-4 mb-16">
      <KpiCard libelle="Total encaissé" :valeur="fcfa(s?.resume.total)" :detail="`${nombre(s?.resume.nb)} paiements confirmés`" :icone="Wallet" :chargement="!s" />
      <KpiCard libelle="Application / agents" :valeur="`${fcfa(s?.resume.application)}`" :detail="`Agents : ${fcfa(s?.resume.agents)}`" :icone="Smartphone" couleur="#2563eb" fond="#dbeafe" :chargement="!s" />
      <KpiCard libelle="Taux d’établissements à jour" :valeur="pourcentage(s?.resume.taux_a_jour)" :detail="`${nombre(s?.resume.nb_a_jour)} sur ${nombre(s?.resume.nb_etablissements)} · ${nombre(s?.resume.nb_en_retard)} en retard`" :icone="Percent" couleur="#059669" fond="#d1fae5" :chargement="!s" />
      <KpiCard libelle="Reste à recouvrer" :valeur="fcfa(s?.resume.montant_du)" :detail="`Pénalités perçues : ${fcfa(s?.resume.penalites)} · frais ${fcfa(s?.resume.frais)}`" :icone="AlertTriangle" couleur="#dc2626" fond="#fee2e2" :chargement="!s" />
    </div>

    <div class="grille g-2-1 mb-16">
      <div class="carte">
        <div class="carte-entete"><h3>Encaissements jour par jour</h3></div>
        <div class="carte-corps"><ChartCanvas v-if="s" type="line" :data="parJour" fcfa hauteur="280px" /></div>
      </div>
      <div class="carte">
        <div class="carte-entete"><h3>Moyens de paiement</h3></div>
        <div class="carte-corps"><ChartCanvas v-if="s?.par_operateur.length" type="doughnut" :data="parOperateur" fcfa hauteur="280px" :options="{ cutout: '60%', plugins: { legend: { position: 'bottom' } } }" /><p v-else-if="s" class="muet centre">Aucun paiement.</p></div>
      </div>
    </div>

    <div class="grille g-2-1 mb-16">
      <div class="carte">
        <div class="carte-entete"><h3>Évolution sur 12 mois</h3></div>
        <div class="carte-corps"><ChartCanvas v-if="s" type="bar" :data="evolution" fcfa hauteur="280px" :options="{ scales: { x: { stacked: true }, y: { stacked: true } } }" /></div>
      </div>
      <div class="carte">
        <div class="carte-entete"><h3>Canaux de collecte</h3></div>
        <div class="carte-corps"><ChartCanvas v-if="s?.par_canal.length" type="doughnut" :data="parCanal" fcfa hauteur="280px" :options="{ cutout: '60%', plugins: { legend: { position: 'bottom' } } }" /></div>
      </div>
    </div>

    <div class="carte mb-16">
      <div class="carte-entete"><h3>Par taxe</h3></div>
      <div class="grille g-1-2" style="align-items:center">
        <div class="carte-corps"><ChartCanvas v-if="s" type="bar" :data="parTaxe" fcfa hauteur="240px" /></div>
        <div class="table-boite">
          <table class="table">
            <thead><tr><th>Taxe</th><th class="num">Assujettis</th><th class="num">Périodes payées</th><th class="num">Pénalités</th><th class="num">Encaissé</th></tr></thead>
            <tbody>
              <tr v-for="t in s?.par_taxe || []" :key="t.taxe_id">
                <td><span class="mono gras">{{ t.code }}</span><div class="sous-ligne">{{ t.libelle }}</div></td>
                <td class="num">{{ nombre(t.nb_assujettis) }}</td>
                <td class="num">{{ nombre(t.nb_periodes) }}</td>
                <td class="num">{{ fcfa(t.penalites) }}</td>
                <td class="num montant">{{ fcfa(t.total) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="grille g-1-2 mb-16">
      <div class="carte" style="overflow:hidden">
        <div class="carte-entete"><h3>Carte de recouvrement</h3><p class="muet petit">Taux d’établissements à jour par quartier</p></div>
        <CommuneMap hauteur="420px" :controle-fonds="false" @pret="surPret" />
        <div class="legende" style="padding:10px 18px;display:flex;gap:12px;flex-wrap:wrap" >
          <span v-for="l in [['#059669', '≥ 75 %'], ['#65a30d', '55–75 %'], ['#d97706', '40–55 %'], ['#dc2626', '< 40 %']]" :key="l[1]" class="ligne petit" style="gap:6px"><span :style="{ width: '12px', height: '12px', borderRadius: '3px', background: l[0] }" />{{ l[1] }}</span>
        </div>
      </div>
      <div class="carte">
        <div class="carte-entete"><h3>Par quartier</h3></div>
        <div class="table-boite" style="max-height:500px;overflow:auto">
          <table class="table">
            <thead><tr><th>Quartier</th><th class="num">Établ.</th><th>À jour</th><th class="num">En retard</th><th class="num">Encaissé</th><th class="num">Reste dû</th></tr></thead>
            <tbody>
              <tr v-for="q in s?.par_quartier || []" :key="q.quartier_id">
                <td class="gras"><RouterLink :to="{ name: 'etablissements', query: { quartier_id: q.quartier_id } }">{{ q.quartier }}</RouterLink></td>
                <td class="num">{{ nombre(q.nb_etablissements) }}</td>
                <td style="min-width:120px"><div class="ligne" style="gap:8px"><div class="barre flex-1"><span :style="{ width: (q.taux_a_jour || 0) * 100 + '%', background: couleurTaux(q.taux_a_jour) }" /></div><span class="petit">{{ pourcentage(q.taux_a_jour) }}</span></div></td>
                <td class="num">{{ nombre(q.nb_en_retard) }}</td>
                <td class="num montant">{{ fcfa(q.total) }}</td>
                <td class="num danger-texte">{{ fcfa(q.montant_du) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="grille g-2-1">
      <div class="carte">
        <div class="carte-entete"><h3>Classement des agents</h3></div>
        <div class="table-boite">
          <table class="table">
            <thead><tr><th>#</th><th>Agent</th><th>Collecte</th><th class="num">Reçus</th><th class="num">Dont espèces</th><th class="num">Total</th></tr></thead>
            <tbody>
              <tr v-for="(a, i) in s?.par_agent || []" :key="a.agent_id">
                <td class="muet">{{ i + 1 }}</td>
                <td><RouterLink :to="{ name: 'agent', params: { id: a.agent_id } }" class="gras">{{ a.nom }}</RouterLink><div class="sous-ligne mono">{{ a.matricule }}</div></td>
                <td style="min-width:140px"><div class="barre"><span :style="{ width: (a.total / maxAgent) * 100 + '%' }" /></div></td>
                <td class="num">{{ nombre(a.nb) }}</td>
                <td class="num">{{ fcfa(a.especes) }}</td>
                <td class="num montant">{{ fcfa(a.total) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="carte">
        <div class="carte-entete"><h3 class="ligne"><FileSpreadsheet :size="18" /> Exports CSV</h3><p class="muet petit">Ouvrables dans Excel (séparateur « ; »).</p></div>
        <div class="carte-corps pile" style="gap:8px">
          <button v-for="e in EXPORTS" :key="e.type" class="btn btn-bloc" style="justify-content:space-between" :disabled="enCours === e.type" @click="exporter(e)">
            <span class="ligne" style="gap:8px"><component :is="e.icone" /> {{ e.libelle }}</span>
            <span class="ligne petit muet" style="gap:6px">{{ e.periode ? 'période' : 'situation actuelle' }} <Download :size="15" /></span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
