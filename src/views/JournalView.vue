<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { History, MessageSquare, Search } from '@lucide/vue'
import { adminApi } from '@/api'
import { useListe } from '@/composables/liste'
import { dateHeure, telephone, libelleAction } from '@/utils/format'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import SideDrawer from '@/components/ui/SideDrawer.vue'
import type { RouteLocationRaw } from 'vue-router'
import type { EntreeAudit } from '@/types/api'

const route = useRoute()
const router = useRouter()
const onglet = ref(route.query.onglet === 'sms' ? 'sms' : 'audit')
watch(onglet, (o) => router.replace({ query: { onglet: o } }))

const audit = useListe(adminApi.audit, { action: typeof route.query.action === 'string' ? route.query.action : '', acteur_type: '', cible_type: '', du: '', au: '' }, { synchroUrl: false })
const sms = useListe(adminApi.sms, { q: '', statut: '', objet: '' }, { synchroUrl: false })
const detail = ref<EntreeAudit | null>(null)

const ACTEURS: Record<string, string> = { administrateur: 'Bureau', agent: 'Agent', contribuable: 'Contribuable', systeme: 'Système' }
const CIBLES = ['Etablissement', 'Paiement', 'Agent', 'Contribuable', 'Assujettissement', 'ClotureCaisse', 'Reclamation', 'Signalement', 'Taxe', 'Quartier', 'Marche', 'Administrateur', 'Commune']
const STATUTS_SMS: Record<string, [string, string]> = { en_file: ['En file', 'badge-orange'], envoye: ['Envoyé', 'badge-vert'], echoue: ['Échoué', 'badge-rouge'] }
const lienCible = (j: EntreeAudit): RouteLocationRaw | undefined => (<Record<string, RouteLocationRaw>>{ Etablissement: { name: 'etablissement', params: { id: j.cible_id } }, Agent: { name: 'agent', params: { id: j.cible_id } }, Contribuable: { name: 'contribuable', params: { id: j.cible_id } } })[j.cible_type ?? '']
const champs = (j: EntreeAudit): string[] => [...new Set([...Object.keys(j.avant || {}), ...Object.keys(j.apres || {})])]
const valeur = (v: unknown): string => v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Journal d’audit</h1><p class="sous-titre">Traçabilité de toutes les actions sensibles et des SMS envoyés par la plateforme.</p></div>
    </div>
    <div class="carte">
      <div class="onglets">
        <button :class="{ actif: onglet === 'audit' }" @click="onglet = 'audit'"><History /> Actions</button>
        <button :class="{ actif: onglet === 'sms' }" @click="onglet = 'sms'"><MessageSquare /> SMS envoyés</button>
      </div>

      <template v-if="onglet === 'audit'">
        <div class="filtres">
          <select v-model="audit.filtres.action" class="input" style="min-width:240px"><option value="">Toutes les actions</option><option v-if="audit.filtres.action && !(audit.meta.value?.actions || []).includes(String(audit.filtres.action))" :value="audit.filtres.action">{{ audit.filtres.action }}…</option><option v-for="a in audit.meta.value?.actions || []" :key="a" :value="a">{{ libelleAction(a) }}</option></select>
          <select v-model="audit.filtres.acteur_type" class="input"><option value="">Tous les acteurs</option><option v-for="(l, k) in ACTEURS" :key="k" :value="k">{{ l }}</option></select>
          <select v-model="audit.filtres.cible_type" class="input"><option value="">Tous les objets</option><option v-for="c in CIBLES" :key="c">{{ c }}</option></select>
          <input v-model="audit.filtres.du" type="date" class="input" /><input v-model="audit.filtres.au" type="date" class="input" />
        </div>
        <LignesSquelette v-if="audit.chargement.value && !audit.lignes.value.length" />
        <div v-else class="table-boite">
          <table class="table">
            <thead><tr><th>Date</th><th>Action</th><th>Par</th><th>Objet</th><th>Adresse IP</th></tr></thead>
            <tbody>
              <tr v-for="j in audit.lignes.value" :key="j.id" class="cliquable" @click="detail = j">
                <td class="nowrap">{{ dateHeure(j.created_at) }}</td>
                <td><div class="gras">{{ libelleAction(j.action) }}</div><div class="sous-ligne mono">{{ j.action }}</div></td>
                <td>{{ j.acteur || '—' }}<div class="sous-ligne">{{ ACTEURS[j.acteur_type ?? ''] || j.acteur_type }}</div></td>
                <td>{{ j.cible_type ? `${j.cible_type} n° ${j.cible_id}` : '—' }}</td>
                <td class="mono petit">{{ j.ip || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!audit.chargement.value && !audit.lignes.value.length" :icone="History" titre="Aucune action journalisée" />
        </div>
        <PaginationBar :meta="audit.meta.value" @page="audit.allerPage" />
      </template>

      <template v-else>
        <div class="filtres">
          <div class="recherche"><Search /><input v-model="sms.filtres.q" class="input" placeholder="Numéro de téléphone…" /></div>
          <select v-model="sms.filtres.statut" class="input"><option value="">Tous les statuts</option><option v-for="(s, k) in STATUTS_SMS" :key="k" :value="k">{{ s[0] }}</option></select>
          <select v-model="sms.filtres.objet" class="input"><option value="">Tous les objets</option><option v-for="o in sms.meta.value?.objets || []" :key="o">{{ o }}</option></select>
        </div>
        <LignesSquelette v-if="sms.chargement.value && !sms.lignes.value.length" />
        <div v-else class="table-boite">
          <table class="table">
            <thead><tr><th>Date</th><th>Destinataire</th><th>Objet</th><th>Message</th><th>Statut</th></tr></thead>
            <tbody>
              <tr v-for="s in sms.lignes.value" :key="s.id">
                <td class="nowrap">{{ dateHeure(s.created_at) }}</td>
                <td class="nowrap">{{ telephone(s.telephone) }}</td>
                <td><span class="badge badge-gris">{{ s.objet }}</span></td>
                <td class="petit" style="max-width:480px">{{ s.message }}</td>
                <td><span class="badge" :class="STATUTS_SMS[s.statut]?.[1]">{{ STATUTS_SMS[s.statut]?.[0] || s.statut }}</span><div v-if="s.erreur" class="sous-ligne danger-texte">{{ s.erreur }}</div></td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!sms.chargement.value && !sms.lignes.value.length" :icone="MessageSquare" titre="Aucun SMS" />
        </div>
        <PaginationBar :meta="sms.meta.value" @page="sms.allerPage" />
      </template>
    </div>

    <SideDrawer v-if="detail" :titre="libelleAction(detail.action)" :sous-titre="`${dateHeure(detail.created_at)} · ${detail.acteur || ACTEURS[detail.acteur_type ?? ''] || ''}`" @fermer="detail = null">
      <dl class="definitions mb-16">
        <dt>Action</dt><dd class="mono">{{ detail.action }}</dd>
        <dt>Objet</dt><dd><RouterLink v-if="lienCible(detail)" :to="lienCible(detail)!">{{ detail.cible_type }} n° {{ detail.cible_id }}</RouterLink><span v-else>{{ detail.cible_type ? `${detail.cible_type} n° ${detail.cible_id}` : '—' }}</span></dd>
        <dt>Adresse IP</dt><dd class="mono">{{ detail.ip || '—' }}</dd>
      </dl>
      <table v-if="champs(detail).length" class="table">
        <thead><tr><th>Champ</th><th>Avant</th><th>Après</th></tr></thead>
        <tbody>
          <tr v-for="c in champs(detail)" :key="c">
            <td class="gras">{{ c }}</td>
            <td class="petit danger-texte" style="word-break:break-word">{{ valeur(detail.avant?.[c]) }}</td>
            <td class="petit succes-texte" style="word-break:break-word">{{ valeur(detail.apres?.[c]) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-else class="muet">Aucun détail enregistré.</p>
    </SideDrawer>
  </div>
</template>
