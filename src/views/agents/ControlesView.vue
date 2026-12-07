<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from '@lucide/vue'
import { adminApi } from '@/api'
import { useListe } from '@/composables/liste'
import { fcfa, dateHeure, date, nombre } from '@/utils/format'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import type { Agent } from '@/types/api'

const router = useRouter()
const agents = ref<Agent[]>([])
onMounted(async () => { agents.value = (await adminApi.agents()).data })
const { filtres, lignes, meta, chargement, allerPage } = useListe(adminApi.controles, { q: '', agent_id: '', type_constat: '', constat: '', mise_en_demeure: '', du: '', au: '' })
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Contrôles et constats</h1><p class="sous-titre">Passages des agents sur le terrain : scan de plaque, constats d’infraction et mises en demeure.</p></div>
    </div>
    <div class="grille g-3 mb-16">
      <div class="carte kpi"><div class="flex-1"><div class="libelle">Contrôles</div><div class="valeur">{{ nombre(meta?.total) }}</div></div></div>
      <div class="carte kpi"><div class="flex-1"><div class="libelle">Constats / mises en demeure</div><div class="valeur">{{ nombre(meta?.nb_constats) }} / {{ nombre(meta?.nb_mises_en_demeure) }}</div></div></div>
      <div class="carte kpi"><div class="flex-1"><div class="libelle">Montant dû constaté</div><div class="valeur">{{ fcfa(meta?.montant_du_constate) }}</div></div></div>
    </div>
    <div class="carte">
      <div class="filtres">
        <div class="recherche"><Search /><input v-model="filtres.q" class="input" placeholder="Code de plaque…" /></div>
        <select v-model="filtres.agent_id" class="input"><option value="">Tous les agents</option><option v-for="a in agents" :key="a.id" :value="a.id">{{ a.nom }}</option></select>
        <select v-model="filtres.constat" class="input"><option value="">Contrôles et constats</option><option value="1">Constats seulement</option><option value="0">Sans constat</option></select>
        <select v-model="filtres.type_constat" class="input"><option value="">Tous les constats</option><option v-for="t in meta?.types_constat || []" :key="t">{{ t }}</option></select>
        <select v-model="filtres.mise_en_demeure" class="input"><option value="">Mise en demeure : toutes</option><option value="1">Avec mise en demeure</option></select>
        <input v-model="filtres.du" type="date" class="input" title="Du" /><input v-model="filtres.au" type="date" class="input" title="Au" />
      </div>
      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Date</th><th>Agent</th><th>Établissement</th><th>Résultat</th><th>Constat</th><th class="num">Dû</th></tr></thead>
          <tbody>
            <tr v-for="c in lignes" :key="c.id" class="cliquable" @click="router.push({ name: 'etablissement', params: { id: c.etablissement.id } })">
              <td class="nowrap">{{ dateHeure(c.date) }}</td>
              <td>{{ c.agent?.nom }}<div class="sous-ligne mono">{{ c.agent?.matricule }}</div></td>
              <td><div class="gras">{{ c.etablissement.nom }}</div><div class="sous-ligne"><span class="mono">{{ c.etablissement.code }}</span> · {{ c.etablissement.quartier }}</div></td>
              <td>{{ c.resultat }}</td>
              <td><span v-if="c.type_constat" class="badge badge-rouge">{{ c.type_constat }}</span><span v-else class="muet">—</span>
                <div v-if="c.mise_en_demeure" class="sous-ligne danger-texte">Mise en demeure → {{ date(c.echeance_demeure) }}</div>
                <div v-if="c.commentaire" class="sous-ligne">{{ c.commentaire }}</div></td>
              <td class="num montant">{{ fcfa(c.montant_du) }}</td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" titre="Aucun contrôle" />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>
  </div>
</template>
