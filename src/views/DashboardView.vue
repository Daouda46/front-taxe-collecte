<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Banknote, CalendarRange, Gauge, CircleDollarSign, FileCheck, MessageSquareWarning, Flag, Wallet, UserCheck, ArrowRight, RefreshCw, TrendingUp, TrendingDown, Map as IconeCarte } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import type { Component } from 'vue'
import type { StatutEtablissement, TableauDeBord } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { fcfa, compact, nombre, pourcentage, moisLibelle, dateHeure, relatif, OPERATEURS, STATUTS_ETABLISSEMENT } from '@/utils/format'
import KpiCard from '@/components/ui/KpiCard.vue'
import ChartCanvas from '@/components/charts/ChartCanvas.vue'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const d = ref<TableauDeBord | null>(null)
const chargement = ref(true)
const maj = ref<Date | null>(null)

async function charger() {
  chargement.value = true
  try { d.value = await adminApi.tableauDeBord(); maj.value = new Date() } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}
onMounted(charger)

const variation = computed(() => {
  const e = d.value?.encaissements
  if (!e?.mois_precedent) return null
  return (e.mois - e.mois_precedent) / e.mois_precedent
})

const evolution = computed(() => ({
  labels: (d.value?.evolution || []).map((x) => moisLibelle(x.mois)),
  datasets: [{
    label: 'Encaissé', data: (d.value?.evolution || []).map((x) => x.total),
    backgroundColor: (d.value?.evolution || []).map((_, i, t) => (i === t.length - 1 ? '#f08c00' : '#16a063')), borderRadius: 6, maxBarThickness: 38,
  }],
}))

const statuts = computed(() => {
  const p: Partial<Record<StatutEtablissement, number>> = d.value?.etablissements.par_statut || {}
  const cles = Object.keys(STATUTS_ETABLISSEMENT) as StatutEtablissement[]
  return {
    labels: cles.map((k) => STATUTS_ETABLISSEMENT[k].libelle),
    datasets: [{ data: cles.map((k) => p[k] || 0), backgroundColor: cles.map((k) => STATUTS_ETABLISSEMENT[k].couleur), borderWidth: 2, borderColor: '#fff' }],
  }
})

const operateurs = computed(() => ({
  labels: (d.value?.par_operateur_mois || []).map((o) => o.libelle),
  datasets: [{ data: (d.value?.par_operateur_mois || []).map((o) => o.total), backgroundColor: (d.value?.par_operateur_mois || []).map((o) => OPERATEURS[o.operateur]?.couleur), borderWidth: 2, borderColor: '#fff' }],
}))

const maxQuartier = computed(() => Math.max(1, ...(d.value?.par_quartier_mois || []).map((q) => q.total)))

type CleATraiter = 'validations' | 'reclamations' | 'signalements' | 'versements'
interface ActionRapide { cle: CleATraiter; libelle: string; icone: Component; route: string; couleur: string; fond: string; detail?: (a: TableauDeBord['a_traiter']) => string }
const actions = computed<ActionRapide[]>(() => [
  { cle: 'validations', libelle: 'Déclarations à valider', icone: FileCheck, route: 'validations', couleur: 'var(--info)', fond: 'var(--info-100)' },
  { cle: 'reclamations', libelle: 'Réclamations en cours', icone: MessageSquareWarning, route: 'reclamations', couleur: 'var(--alerte)', fond: 'var(--alerte-100)' },
  { cle: 'signalements', libelle: 'Signalements nouveaux', icone: Flag, route: 'signalements', couleur: 'var(--danger)', fond: 'var(--danger-100)' },
  { cle: 'versements', libelle: 'Caisses à verser', icone: Wallet, route: 'caisse', couleur: 'var(--vert-600)', fond: 'var(--vert-50)', detail: (a) => fcfa(a.montant_a_verser) },
])

const salutation = computed(() => {
  const h = new Date().getHours()
  return `${h < 13 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir'}, ${auth.compte?.nom?.split(' ').slice(-1)[0] || ''}`
})
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>{{ salutation }}</h1>
        <p class="sous-titre">Situation de la collecte au {{ new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}.</p>
      </div>
      <div class="page-actions">
        <span v-if="maj" class="petit muet">Mis à jour {{ relatif(maj) }}</span>
        <button class="btn" :disabled="chargement" @click="charger"><RefreshCw :class="{ tourne: chargement }" /> Actualiser</button>
        <RouterLink class="btn btn-primaire" :to="{ name: 'carte' }"><IconeCarte /> Ouvrir la carte</RouterLink>
      </div>
    </div>

    <div class="grille g-4">
      <KpiCard libelle="Encaissé aujourd’hui" :valeur="fcfa(d?.encaissements.jour)" :detail="d ? `${nombre(d.encaissements.nb_jour)} reçu(s)` : ''" :icone="Banknote" :chargement="chargement && !d" />
      <KpiCard libelle="Encaissé ce mois" :valeur="fcfa(d?.encaissements.mois)" :icone="CalendarRange" couleur="#b45309" fond="var(--orange-100)" :chargement="chargement && !d">
        <template #detail>
          <span v-if="variation !== null" class="tendance" :class="variation >= 0 ? 'hausse' : 'baisse'">
            <TrendingUp v-if="variation >= 0" :size="14" /><TrendingDown v-else :size="14" />{{ pourcentage(Math.abs(variation)) }}
          </span>
          <span> vs mois précédent ({{ compact(d?.encaissements.mois_precedent) }})</span>
        </template>
      </KpiCard>
      <KpiCard libelle="Établissements à jour" :valeur="pourcentage(d?.etablissements.taux_a_jour)" :detail="d ? `${nombre(d.etablissements.par_statut.a_jour)} sur ${nombre(d.etablissements.total)} établissements` : ''" :icone="Gauge" couleur="var(--info)" fond="var(--info-100)" :chargement="chargement && !d" />
      <KpiCard libelle="Reste à recouvrer" :valeur="fcfa(d?.etablissements.montant_total_du)" :detail="d ? `${nombre(d.etablissements.par_statut.en_retard)} établissement(s) en retard` : ''" :icone="CircleDollarSign" couleur="var(--danger)" fond="var(--danger-100)" :chargement="chargement && !d" />
    </div>

    <div class="grille g-4 mt-16">
      <RouterLink v-for="a in actions" :key="a.cle" :to="{ name: a.route }" class="carte lien action" style="text-decoration: none; color: inherit">
        <div class="kpi" style="padding: 14px 16px; align-items: center">
          <div class="icone" :style="{ background: a.fond, color: a.couleur, width: '38px', height: '38px' }"><component :is="a.icone" /></div>
          <div class="flex-1">
            <div class="libelle">{{ a.libelle }}</div>
            <div class="ligne" style="gap: 10px">
              <span class="valeur" style="font-size: 20px">{{ d ? nombre(d.a_traiter[a.cle]) : '…' }}</span>
              <span v-if="a.detail && d" class="petit muet">{{ a.detail(d.a_traiter) }}</span>
            </div>
          </div>
          <ArrowRight :size="18" class="muet" />
        </div>
      </RouterLink>
    </div>

    <div class="grille g-2-1 mt-16">
      <div class="carte">
        <div class="carte-entete"><div><h2>Encaissements sur 12 mois</h2><div class="sous">Paiements confirmés, tous canaux</div></div></div>
        <div class="carte-corps"><ChartCanvas v-if="d" type="bar" :data="evolution" fcfa hauteur="290px" /><div v-else class="squelette" style="height: 290px" /></div>
      </div>
      <div class="carte">
        <div class="carte-entete"><div><h2>Situation des établissements</h2><div class="sous">{{ nombre(d?.etablissements.total) }} établissements recensés</div></div></div>
        <div class="carte-corps"><ChartCanvas v-if="d" type="doughnut" :data="statuts" hauteur="290px" :options="{ cutout: '62%' }" /><div v-else class="squelette" style="height: 290px" /></div>
      </div>
    </div>

    <div class="grille g-3 mt-16">
      <div class="carte">
        <div class="carte-entete"><div><h2>Moyens de paiement</h2><div class="sous">Ce mois-ci</div></div></div>
        <div class="carte-corps">
          <ChartCanvas v-if="d?.par_operateur_mois?.length" type="doughnut" :data="operateurs" fcfa hauteur="220px" :options="{ cutout: '58%', plugins: { legend: { position: 'bottom' } } }" />
          <EmptyState v-else-if="d" titre="Aucun paiement ce mois" />
        </div>
      </div>
      <div class="carte">
        <div class="carte-entete"><div><h2>Quartiers les plus contributeurs</h2><div class="sous">Ce mois-ci</div></div></div>
        <div class="carte-corps pile" style="gap: 11px">
          <div v-for="q in d?.par_quartier_mois || []" :key="q.quartier">
            <div class="ligne-entre petit"><span class="gras">{{ q.quartier }}</span><span class="montant">{{ fcfa(q.total) }}</span></div>
            <div class="barre mt-8" style="margin-top: 5px"><span :style="{ width: `${(q.total / maxQuartier) * 100}%` }" /></div>
          </div>
          <EmptyState v-if="d && !d.par_quartier_mois.length" titre="Aucun paiement ce mois" />
        </div>
      </div>
      <div class="carte">
        <div class="carte-entete"><div><h2>Équipe terrain</h2><div class="sous">Agents collecteurs</div></div></div>
        <div class="carte-corps">
          <div class="ligne" style="gap: 18px; align-items: flex-end">
            <div><div class="valeur" style="font-size: 38px; font-weight: 800; color: var(--vert-600)">{{ d?.agents.en_service ?? '…' }}</div><div class="muet">en service</div></div>
            <div><div class="valeur" style="font-size: 24px; font-weight: 700">{{ d?.agents.actifs ?? '…' }}</div><div class="muet">agents actifs</div></div>
          </div>
          <div class="barre mt-16"><span :style="{ width: d ? `${(d.agents.en_service / Math.max(d.agents.actifs, 1)) * 100}%` : 0 }" /></div>
          <div class="pile mt-16" style="gap: 8px">
            <RouterLink class="btn btn-s" :to="{ name: 'carte', query: { couche: 'agents' } }"><UserCheck /> Suivre les agents sur la carte</RouterLink>
            <RouterLink class="btn btn-s" :to="{ name: 'caisse' }"><Wallet /> Caisse du jour</RouterLink>
          </div>
          <p class="petit muet mt-16">{{ nombre(d?.encaissements.en_attente) }} paiement(s) mobile money en attente de confirmation.</p>
        </div>
      </div>
    </div>

    <div class="carte mt-16">
      <div class="carte-entete">
        <div><h2>Derniers paiements</h2><div class="sous">Les 8 plus récents</div></div>
        <RouterLink class="btn btn-s" :to="{ name: 'paiements' }">Tous les paiements <ArrowRight /></RouterLink>
      </div>
      <div class="table-boite mt-8">
        <table class="table">
          <thead><tr><th>Date</th><th>Reçu</th><th>Établissement</th><th>Moyen</th><th>Canal</th><th>Statut</th><th class="num">Montant</th></tr></thead>
          <tbody>
            <tr v-for="p in d?.derniers_paiements || []" :key="p.uuid" class="cliquable" @click="router.push({ name: 'paiement', params: { uuid: p.uuid } })">
              <td class="nowrap">{{ dateHeure(p.date) }}</td>
              <td class="mono">{{ p.numero_recu || '—' }}</td>
              <td><div class="gras">{{ p.etablissement.nom }}</div><div class="sous-ligne mono">{{ p.etablissement.code }}</div></td>
              <td><OperateurBadge :valeur="p.operateur" /></td>
              <td>{{ p.canal }}<div v-if="p.agent" class="sous-ligne">{{ p.agent.nom }}</div></td>
              <td><StatutBadge type="paiement" :valeur="p.statut" /></td>
              <td class="num montant">{{ fcfa(p.total) }}</td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="d && !d.derniers_paiements.length" titre="Aucun paiement enregistré" />
      </div>
    </div>
  </div>
</template>
