<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Search, Download, Map as IconeCarte, X } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useListe } from '@/composables/liste'
import { useAuthStore } from '@/stores/auth'
import { useReferentielsStore } from '@/stores/referentiels'
import { useUiStore } from '@/stores/ui'
import { fcfa, nombre, STATUTS_ETABLISSEMENT, telephone, date } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import EtablissementForm from '@/components/etablissements/EtablissementForm.vue'

const router = useRouter()
const auth = useAuthStore()
const refs = useReferentielsStore()
const ui = useUiStore()
refs.charger()

const { filtres, lignes, meta, chargement, allerPage, reinitialiser } = useListe(adminApi.etablissements, {
  q: '', statut: '', quartier_id: '', marche_id: '', categorie_id: '', rattache: '', origine: '', tri: 'priorite',
})
const creation = ref(false)
const total = computed(() => Object.values(meta.value?.par_statut || {}).reduce((a, b) => a + b, 0))
const filtresActifs = computed(() => ['quartier_id', 'marche_id', 'categorie_id', 'rattache', 'origine', 'q'].some((k) => filtres[k as keyof typeof filtres] !== ''))

async function exporter() {
  try { await adminApi.exporter('etablissements', { quartier_id: filtres.quartier_id, statut: filtres.statut }) } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Établissements</h1>
        <p class="sous-titre">{{ nombre(total) }} établissements · reste dû <b>{{ fcfa(meta?.montant_total_du) }}</b></p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" :to="{ name: 'carte', query: filtres.quartier_id ? { quartier: filtres.quartier_id } : {} }"><IconeCarte /> Sur la carte</RouterLink>
        <button class="btn" @click="exporter"><Download /> Exporter</button>
        <button v-if="auth.peut('etablissements')" class="btn btn-primaire" @click="creation = true"><Plus /> Nouvel établissement</button>
      </div>
    </div>

    <div class="carte">
      <div style="padding: 14px 18px 0">
        <div class="segments">
          <button :class="{ actif: !filtres.statut }" @click="filtres.statut = ''">Tous <span class="compte">{{ nombre(total) }}</span></button>
          <button v-for="(s, k) in STATUTS_ETABLISSEMENT" :key="k" :class="{ actif: filtres.statut === k }" @click="filtres.statut = k">
            <span class="badge-point" :style="{ background: s.couleur }" />{{ s.libelle }} <span class="compte">{{ nombre(meta?.par_statut?.[k] ?? 0) }}</span>
          </button>
        </div>
      </div>
      <div class="filtres">
        <div class="recherche"><Search /><input v-model="filtres.q" class="input" placeholder="Code de plaque, activité, propriétaire, téléphone…" /></div>
        <select v-model="filtres.quartier_id" class="input">
          <option value="">Tous les quartiers</option>
          <option v-for="q in refs.quartiers" :key="q.id" :value="q.id">{{ q.nom }}</option>
        </select>
        <select v-model="filtres.categorie_id" class="input">
          <option value="">Toutes catégories</option>
          <option v-for="c in refs.categories" :key="c.id" :value="c.id">{{ c.libelle }}</option>
        </select>
        <select v-model="filtres.marche_id" class="input">
          <option value="">Marché : tous</option>
          <option v-for="m in refs.marches" :key="m.id" :value="m.id">{{ m.nom }}</option>
        </select>
        <select v-model="filtres.rattache" class="input">
          <option value="">Compte : tous</option>
          <option value="1">Rattaché à un contribuable</option>
          <option value="0">Non rattaché</option>
        </select>
        <select v-model="filtres.tri" class="input">
          <option value="priorite">Tri : priorité</option>
          <option value="montant">Tri : montant dû</option>
          <option value="recent">Tri : plus récents</option>
          <option value="code">Tri : code</option>
        </select>
        <button v-if="filtresActifs" class="btn btn-fantome btn-s" @click="reinitialiser"><X /> Effacer</button>
      </div>

      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite" :style="{ opacity: chargement ? .6 : 1 }">
        <table class="table">
          <thead><tr><th>Établissement</th><th>Quartier / lieu</th><th>Propriétaire</th><th>Statut</th><th class="num">Retards</th><th class="num">Montant dû</th><th>Recensé le</th></tr></thead>
          <tbody>
            <tr v-for="e in lignes" :key="e.id" class="cliquable" @click="router.push({ name: 'etablissement', params: { id: e.id } })">
              <td>
                <div class="gras">{{ e.nom }}</div>
                <div class="sous-ligne"><span class="mono">{{ e.code }}</span> · {{ e.categorie?.libelle }}</div>
              </td>
              <td>{{ e.quartier?.nom }}<div v-if="e.lieu" class="sous-ligne tronque" style="max-width: 220px">{{ e.lieu }}</div></td>
              <td>{{ e.proprietaire.nom }}<div class="sous-ligne">{{ telephone(e.proprietaire.telephone) }}<span v-if="e.contribuable"> · compte lié</span></div></td>
              <td><StatutBadge :valeur="e.statut" /></td>
              <td class="num">{{ e.nb_periodes_en_retard || '—' }}</td>
              <td class="num montant" :class="{ 'danger-texte': e.statut === 'en_retard' }">{{ fcfa(e.montant_du) }}</td>
              <td class="nowrap">{{ date(e.date_recensement) }}</td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" titre="Aucun établissement" message="Modifiez les filtres ou créez un établissement." />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>

    <EtablissementForm v-if="creation" @fermer="creation = false" @enregistre="(e) => router.push({ name: 'etablissement', params: { id: e.id } })" />
  </div>
</template>

<style scoped>
.badge-point { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
</style>
