<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search, Download, ScanLine, Wallet, CheckCircle2, Receipt, Percent } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useListe } from '@/composables/liste'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { fcfa, dateHeure, nombre, STATUTS_PAIEMENT, OPERATEURS, CANAUX, debutMois, aujourdhui } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import KpiCard from '@/components/ui/KpiCard.vue'
import type { Agent, MetaPaiements } from '@/types/api'

const router = useRouter()
const ui = useUiStore()
const refs = useReferentielsStore()
const agents = ref<Agent[]>([])
onMounted(async () => {
  refs.charger()
  try { agents.value = (await adminApi.agents()).data } catch { /* liste facultative */ }
})

const { filtres, lignes, meta, chargement, allerPage, reinitialiser } = useListe(adminApi.paiements, {
  q: '', statut: '', operateur: '', canal: '', agent_id: '', quartier_id: '', etablissement_id: '', contribuable_id: '', du: debutMois(), au: aujourdhui(),
})

const exportEnCours = ref(false)
async function exporter() {
  exportEnCours.value = true
  try { await adminApi.exporter('paiements', { ...filtres }) } catch (e) { ui.erreur(messageErreur(e)) } finally { exportEnCours.value = false }
}
const partOperateur = (o: MetaPaiements['par_operateur'][number]) => (meta.value?.total_confirme ? (o.total / meta.value.total_confirme) * 100 : 0)
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Paiements</h1>
        <p class="sous-titre">Tous les encaissements : mobile money depuis l’application, espèces et mobile money collectés par les agents.</p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" :to="{ name: 'verifier-recu' }"><ScanLine /> Vérifier un reçu</RouterLink>
        <button class="btn" :disabled="exportEnCours" @click="exporter"><Download /> Exporter (CSV)</button>
      </div>
    </div>

    <div class="grille g-4 mb-16">
      <KpiCard libelle="Encaissé (confirmé)" :valeur="fcfa(meta?.total_confirme)" :icone="Wallet" :chargement="!meta" />
      <KpiCard libelle="Paiements confirmés" :valeur="nombre(meta?.nb_confirme)" :detail="`${nombre(meta?.total)} opérations au total`" :icone="CheckCircle2" couleur="#2563eb" fond="#dbeafe" :chargement="!meta" />
      <KpiCard libelle="Frais opérateurs" :valeur="fcfa(meta?.frais)" :icone="Percent" couleur="#7c3aed" fond="#ede9fe" :chargement="!meta" />
      <KpiCard libelle="Pénalités perçues" :valeur="fcfa(meta?.penalites)" :icone="Receipt" couleur="#d97706" fond="#fef3c7" :chargement="!meta" />
    </div>

    <div v-if="meta?.par_operateur?.length" class="carte carte-corps mb-16">
      <div class="ligne-entre mb-8"><strong>Répartition par moyen de paiement</strong><span class="muet petit">Paiements confirmés de la période</span></div>
      <div class="barre-repartition" style="display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--surface-2)">
        <div v-for="o in meta.par_operateur" :key="o.operateur" :title="`${o.libelle} : ${fcfa(o.total)}`" :style="{ width: partOperateur(o) + '%', background: OPERATEURS[o.operateur]?.couleur }" />
      </div>
      <div class="ligne mt-8" style="flex-wrap:wrap;gap:18px">
        <button v-for="o in meta.par_operateur" :key="o.operateur" class="btn btn-fantome btn-s" :class="{ actif: filtres.operateur === o.operateur }" @click="filtres.operateur = filtres.operateur === o.operateur ? '' : o.operateur">
          <OperateurBadge :valeur="o.operateur" /> <span class="montant">{{ fcfa(o.total) }}</span> <span class="muet">({{ nombre(o.nb) }})</span>
        </button>
      </div>
    </div>

    <div class="carte">
      <div class="filtres">
        <div class="recherche"><Search /><input v-model="filtres.q" class="input" placeholder="N° de reçu, référence opérateur, téléphone, établissement…" /></div>
        <select v-model="filtres.statut" class="input"><option value="">Tous les statuts</option><option v-for="(s, k) in STATUTS_PAIEMENT" :key="k" :value="k">{{ s.libelle }}</option></select>
        <select v-model="filtres.operateur" class="input"><option value="">Tous les moyens</option><option v-for="(o, k) in OPERATEURS" :key="k" :value="k">{{ o.libelle }}</option></select>
        <select v-model="filtres.canal" class="input"><option value="">Tous les canaux</option><option v-for="c in CANAUX" :key="c" :value="c">{{ c }}</option></select>
        <select v-model="filtres.agent_id" class="input"><option value="">Tous les agents</option><option v-for="a in agents" :key="a.id" :value="a.id">{{ a.nom }}</option></select>
        <select v-model="filtres.quartier_id" class="input"><option value="">Tous les quartiers</option><option v-for="q in refs.quartiers" :key="q.id" :value="q.id">{{ q.nom }}</option></select>
        <input v-model="filtres.du" type="date" class="input" title="Du" />
        <input v-model="filtres.au" type="date" class="input" title="Au" />
        <button class="btn btn-fantome btn-s" @click="reinitialiser">Réinitialiser</button>
      </div>
      <div v-if="filtres.etablissement_id || filtres.contribuable_id" class="alerte-boite info" style="margin:12px 18px 0">
        Filtré sur {{ filtres.etablissement_id ? 'un établissement' : 'un contribuable' }}.
        <button class="btn btn-xs" @click="filtres.etablissement_id = ''; filtres.contribuable_id = ''">Retirer ce filtre</button>
      </div>
      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Date</th><th>Reçu</th><th>Établissement</th><th>Moyen</th><th>Canal / agent</th><th>Statut</th><th class="num">Taxes</th><th class="num">Frais</th><th class="num">Total</th></tr></thead>
          <tbody>
            <tr v-for="p in lignes" :key="p.uuid" class="cliquable" @click="router.push({ name: 'paiement', params: { uuid: p.uuid } })">
              <td class="nowrap">{{ dateHeure(p.date) }}</td>
              <td><span v-if="p.numero_recu" class="mono gras">{{ p.numero_recu }}</span><span v-else class="muet">—</span>
                <div v-if="p.reference_operateur" class="sous-ligne mono">{{ p.reference_operateur }}</div></td>
              <td><div class="gras">{{ p.etablissement?.nom }}</div><div class="sous-ligne mono">{{ p.etablissement?.code }}</div></td>
              <td><OperateurBadge :valeur="p.operateur" /><div v-if="p.telephone_payeur" class="sous-ligne">{{ p.telephone_payeur }}</div></td>
              <td>{{ p.canal }}<div v-if="p.agent" class="sous-ligne">{{ p.agent.nom }}</div></td>
              <td><StatutBadge type="paiement" :valeur="p.statut" /><div v-if="p.motif_echec" class="sous-ligne danger-texte">{{ p.motif_echec }}</div></td>
              <td class="num">{{ fcfa(p.montant_taxes + (p.penalites || 0)) }}</td>
              <td class="num muet">{{ fcfa(p.frais) }}</td>
              <td class="num montant">{{ fcfa(p.total) }}</td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" titre="Aucun paiement" message="Modifiez la période ou les filtres." />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>
  </div>
</template>
