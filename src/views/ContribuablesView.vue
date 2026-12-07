<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Search, Download } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useListe } from '@/composables/liste'
import { useUiStore } from '@/stores/ui'
import { fcfa, nombre, telephone, date, relatif, initiales } from '@/utils/format'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'

const router = useRouter()
const ui = useUiStore()
const { filtres, lignes, meta, chargement, allerPage } = useListe(adminApi.contribuables, { q: '', actif: '' })
async function exporter() { try { await adminApi.exporter('contribuables') } catch (e) { ui.erreur(messageErreur(e)) } }
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Contribuables</h1><p class="sous-titre">{{ nombre(meta?.total) }} comptes créés depuis l’application mobile.</p></div>
      <div class="page-actions"><button class="btn" @click="exporter"><Download /> Exporter</button></div>
    </div>
    <div class="carte">
      <div class="filtres">
        <div class="recherche"><Search /><input v-model="filtres.q" class="input" placeholder="Nom, téléphone, code CTB-…, CNI…" /></div>
        <select v-model="filtres.actif" class="input"><option value="">Tous les comptes</option><option value="1">Actifs</option><option value="0">Désactivés</option></select>
      </div>
      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Contribuable</th><th>Téléphone</th><th class="num">Établissements</th><th class="num">Total payé</th><th>Dernière connexion</th><th>Inscrit le</th><th>Compte</th></tr></thead>
          <tbody>
            <tr v-for="c in lignes" :key="c.id" class="cliquable" @click="router.push({ name: 'contribuable', params: { id: c.id } })">
              <td><div class="ligne"><div class="avatar" style="width: 32px; height: 32px; font-size: 12px">{{ initiales(c.nom_complet) }}</div><div><div class="gras">{{ c.nom_complet }}</div><div class="sous-ligne mono">{{ c.code }}</div></div></div></td>
              <td class="nowrap">{{ telephone(c.telephone) }}<div v-if="!c.telephone_verifie" class="sous-ligne alerte-texte">non confirmé</div></td>
              <td class="num">{{ c.nb_etablissements }}</td>
              <td class="num montant">{{ fcfa(c.total_paye) }}</td>
              <td>{{ c.derniere_connexion_at ? relatif(c.derniere_connexion_at) : '—' }}</td>
              <td>{{ date(c.inscrit_le) }}</td>
              <td><span class="badge" :class="c.actif ? 'badge-vert' : 'badge-gris'">{{ c.actif ? 'Actif' : 'Désactivé' }}</span></td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" titre="Aucun contribuable" />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>
  </div>
</template>
