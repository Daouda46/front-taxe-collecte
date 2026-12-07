<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ShieldAlert, UserX, EyeOff } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import type { Agent, Signalement, StatutSignalement } from '@/types/api'
import { useListe } from '@/composables/liste'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { dateHeure, relatif, telephone, STATUTS_SIGNALEMENT } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import SideDrawer from '@/components/ui/SideDrawer.vue'

const auth = useAuthStore()
const ui = useUiStore()
const agents = ref<Agent[]>([])
onMounted(async () => { try { agents.value = (await adminApi.agents()).data } catch { /* facultatif */ } })
const { filtres, lignes, meta, chargement, allerPage, charger } = useListe(adminApi.signalements, { statut: '', type: '', agent_id: '' })

const selection = ref<Signalement | null>(null)
const form = ref<{ statut: StatutSignalement; suite_donnee: string; agent_id: number | '' }>({ statut: 'En enquête', suite_donnee: '', agent_id: '' })
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
function ouvrir(s: Signalement) {
  selection.value = s
  erreurs.value = {}
  form.value = { statut: s.statut === 'Nouveau' ? 'En enquête' : s.statut, suite_donnee: s.suite_donnee || '', agent_id: s.agent?.id || '' }
}
async function enregistrer() {
  if (!selection.value) return
  envoi.value = true
  erreurs.value = {}
  try {
    await adminApi.traiterSignalement(selection.value.id, { ...form.value, agent_id: form.value.agent_id || null })
    ui.succes('Signalement mis à jour.')
    selection.value = null
    charger()
  } catch (e) { erreurs.value = erreursChamps(e); if (!Object.keys(erreurs.value).length) ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Signalements</h1><p class="sous-titre">Alertes des contribuables sur des pratiques frauduleuses : faux tickets, espèces exigées, surfacturation, comportements inappropriés.</p></div>
    </div>
    <div class="carte">
      <div class="filtres">
        <div class="segments">
          <button :class="{ actif: filtres.statut === '' }" @click="filtres.statut = ''">Tous</button>
          <button v-for="(_s, k) in STATUTS_SIGNALEMENT" :key="k" :class="{ actif: filtres.statut === k }" @click="filtres.statut = k">{{ k }} <span class="compte">{{ meta?.par_statut?.[k] ?? 0 }}</span></button>
        </div>
        <select v-model="filtres.type" class="input"><option value="">Tous les types</option><option v-for="t in meta?.types || []" :key="t">{{ t }}</option></select>
        <select v-model="filtres.agent_id" class="input"><option value="">Tous les agents</option><option v-for="a in agents" :key="a.id" :value="a.id">{{ a.nom }}</option></select>
      </div>
      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Signalement</th><th>Agent mis en cause</th><th>Auteur</th><th>Statut</th><th>Reçu</th></tr></thead>
          <tbody>
            <tr v-for="s in lignes" :key="s.id" class="cliquable" @click="ouvrir(s)">
              <td><div class="gras">{{ s.type }}</div><div class="sous-ligne"><span class="mono">{{ s.reference }}</span> · {{ s.description }}</div></td>
              <td><template v-if="s.agent"><UserX :size="14" style="vertical-align:-2px" class="danger-texte" /> {{ s.agent.nom }}<div class="sous-ligne mono">{{ s.agent.matricule }}</div></template>
                <span v-else-if="s.matricule_saisi" class="mono">{{ s.matricule_saisi }} <span class="muet">(non reconnu)</span></span><span v-else class="muet">Non identifié</span></td>
              <td><span v-if="s.anonyme" class="muet"><EyeOff :size="14" style="vertical-align:-2px" /> Anonyme</span><template v-else>{{ s.contribuable?.nom }}<div class="sous-ligne">{{ telephone(s.contribuable?.telephone) }}</div></template></td>
              <td><StatutBadge type="signalement" :valeur="s.statut" /></td>
              <td class="nowrap">{{ relatif(s.created_at) }}</td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" :icone="ShieldAlert" titre="Aucun signalement" />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>

    <SideDrawer v-if="selection" :titre="selection.type" :sous-titre="`${selection.reference} · ${dateHeure(selection.created_at)}`" @fermer="selection = null">
      <div class="pile">
        <div class="carte carte-corps" style="background:var(--surface-2)"><p style="white-space:pre-line">{{ selection.description }}</p></div>
        <dl class="definitions">
          <dt>Auteur</dt><dd>{{ selection.anonyme ? 'Anonyme' : `${selection.contribuable?.nom} · ${telephone(selection.contribuable?.telephone)}` }}</dd>
          <dt>Matricule indiqué</dt><dd class="mono">{{ selection.matricule_saisi || '—' }}</dd>
          <dt v-if="selection.agent">Agent</dt><dd v-if="selection.agent"><RouterLink :to="{ name: 'agent', params: { id: selection.agent.id } }">{{ selection.agent.nom }}</RouterLink></dd>
          <dt v-if="selection.traite_par">Suivi par</dt><dd v-if="selection.traite_par">{{ selection.traite_par }}</dd>
        </dl>
        <template v-if="auth.peut('signalements')">
          <h3 class="mt-8">Enquête</h3>
          <div class="segments">
            <button v-for="(_v, k) in STATUTS_SIGNALEMENT" :key="k" :class="{ actif: form.statut === k }" @click="form.statut = k">{{ k }}</button>
          </div>
          <div class="champ">
            <label>Agent concerné</label>
            <select v-model="form.agent_id" class="input"><option value="">Non identifié</option><option v-for="a in agents" :key="a.id" :value="a.id">{{ a.nom }} ({{ a.matricule }})</option></select>
          </div>
          <div class="champ">
            <label>Suite donnée {{ form.statut === 'Clos' ? '(obligatoire pour clore)' : '' }}</label>
            <textarea v-model="form.suite_donnee" class="input" rows="5" placeholder="Ex. agent convoqué, avertissement, suspension, signalement non fondé…" />
            <span v-if="erreurs.suite_donnee" class="erreur">{{ erreurs.suite_donnee }}</span>
          </div>
        </template>
        <div v-else-if="selection.suite_donnee" class="alerte-boite info">{{ selection.suite_donnee }}</div>
      </div>
      <template v-if="auth.peut('signalements')" #pied>
        <button class="btn" @click="selection = null">Fermer</button>
        <button class="btn btn-primaire" :disabled="envoi" @click="enregistrer">Enregistrer</button>
      </template>
    </SideDrawer>
  </div>
</template>
