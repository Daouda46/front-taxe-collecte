<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Search, Download, Map as IconeCarte } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import type { Agent } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { fcfa, telephone, initiales, relatif, nombre } from '@/utils/format'
import EmptyState from '@/components/ui/EmptyState.vue'
import AgentForm from '@/components/agents/AgentForm.vue'

const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
const agents = ref<Agent[]>([])
const chargement = ref(true)
const q = ref('')
const etat = ref('actifs')
const creation = ref(false)

async function charger() {
  chargement.value = true
  try { agents.value = (await adminApi.agents()).data } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}
onMounted(charger)

const filtres = computed(() => agents.value.filter((a) =>
  (etat.value === 'tous' || (etat.value === 'actifs' ? a.actif : etat.value === 'service' ? a.en_service : !a.actif))
  && (!q.value || `${a.nom} ${a.matricule} ${a.telephone}`.toLowerCase().includes(q.value.toLowerCase()))))

const totaux = computed(() => ({
  service: agents.value.filter((a) => a.en_service).length,
  encaisse: agents.value.reduce((s, a) => s + a.jour.encaisse, 0),
  controles: agents.value.reduce((s, a) => s + a.jour.nb_controles, 0),
}))

async function exporter() { try { await adminApi.exporter('agents') } catch (e) { ui.erreur(messageErreur(e)) } }
const progression = (a: Agent) => Math.min(100, (a.jour.encaisse / Math.max(a.objectif_montant, 1)) * 100)
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Agents collecteurs</h1>
        <p class="sous-titre">{{ totaux.service }} en service · {{ fcfa(totaux.encaisse) }} encaissés et {{ nombre(totaux.controles) }} contrôles aujourd’hui.</p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" :to="{ name: 'carte', query: { couche: 'agents' } }"><IconeCarte /> Suivi sur la carte</RouterLink>
        <button class="btn" @click="exporter"><Download /> Exporter</button>
        <button v-if="auth.peut('agents')" class="btn btn-primaire" @click="creation = true"><Plus /> Nouvel agent</button>
      </div>
    </div>

    <div class="ligne mb-16" style="flex-wrap: wrap">
      <div class="segments">
        <button :class="{ actif: etat === 'actifs' }" @click="etat = 'actifs'">Actifs</button>
        <button :class="{ actif: etat === 'service' }" @click="etat = 'service'">En service</button>
        <button :class="{ actif: etat === 'inactifs' }" @click="etat = 'inactifs'">Désactivés</button>
        <button :class="{ actif: etat === 'tous' }" @click="etat = 'tous'">Tous</button>
      </div>
      <div class="filtres" style="padding: 0; border: 0; flex: 1"><div class="recherche"><Search /><input v-model="q" class="input" placeholder="Nom, matricule, téléphone…" /></div></div>
    </div>

    <div v-if="chargement" class="grille g-3"><div v-for="i in 6" :key="i" class="squelette" style="height: 210px" /></div>
    <EmptyState v-else-if="!filtres.length" titre="Aucun agent" />
    <div v-else class="grille g-3">
      <div v-for="a in filtres" :key="a.id" class="carte lien" @click="router.push({ name: 'agent', params: { id: a.id } })">
        <div class="carte-corps pile">
          <div class="ligne" style="gap: 12px">
            <div class="avatar" style="width: 44px; height: 44px">{{ initiales(a.nom) }}</div>
            <div class="flex-1" style="min-width: 0">
              <div class="gras tronque">{{ a.nom }}</div>
              <div class="petit muet"><span class="mono">{{ a.matricule }}</span> · {{ telephone(a.telephone) }}</div>
            </div>
            <span v-if="!a.actif" class="badge badge-gris">Désactivé</span>
            <span v-else-if="a.en_service" class="badge badge-vert"><span class="point" />En service</span>
            <span v-else class="badge badge-gris">Hors service</span>
          </div>
          <div class="petit second tronque">{{ a.quartiers?.map((q) => q.nom).join(', ') || 'Aucun quartier affecté' }}</div>
          <div>
            <div class="ligne-entre petit"><span class="muet">Encaissé aujourd’hui</span><span class="montant">{{ fcfa(a.jour.encaisse) }} <span class="muet">/ {{ fcfa(a.objectif_montant) }}</span></span></div>
            <div class="barre" style="margin-top: 5px"><span :style="{ width: progression(a) + '%', background: progression(a) >= 100 ? 'var(--succes)' : 'var(--vert-500)' }" /></div>
          </div>
          <div class="grille g-3 centre" style="gap: 8px">
            <div class="mini"><div class="gras">{{ a.jour.nb_controles }}<span class="muet petit">/{{ a.objectif_controles }}</span></div><div class="petit muet">contrôles</div></div>
            <div class="mini"><div class="gras">{{ a.jour.nb_recus }}</div><div class="petit muet">reçus</div></div>
            <div class="mini"><div class="gras">{{ a.plaques_restantes }}</div><div class="petit muet">plaques</div></div>
          </div>
          <div class="petit muet">{{ a.autorise_especes ? `Espèces : ${fcfa(a.jour.especes)} / plafond ${fcfa(a.plafond_especes)}` : 'Espèces non autorisées' }} · connexion {{ a.derniere_connexion_at ? relatif(a.derniere_connexion_at) : 'jamais' }}</div>
        </div>
      </div>
    </div>

    <AgentForm v-if="creation" @fermer="creation = false" @enregistre="(a) => router.push({ name: 'agent', params: { id: a.id } })" />
  </div>
</template>

<style scoped>
.mini { background: var(--surface-2); border-radius: 8px; padding: 8px 4px; }
</style>
