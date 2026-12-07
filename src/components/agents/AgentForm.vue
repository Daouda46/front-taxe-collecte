<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { adminApi } from '@/api'
import { erreursChamps, messageErreur } from '@/api/client'
import { useReferentielsStore } from '@/stores/referentiels'
import { useUiStore } from '@/stores/ui'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { Agent, AgentDetail, Saisie } from '@/types/api'

const props = defineProps<{ agent?: Agent | AgentDetail | null }>()
const emit = defineEmits<{ fermer: []; enregistre: [agent: Agent] }>()
const refs = useReferentielsStore()
const ui = useUiStore()
refs.charger()

const a = props.agent
const f = reactive({
  matricule: a?.matricule || '',
  nom: a?.nom || '',
  telephone: a?.telephone || '',
  fonction: a?.fonction || 'Agent collecteur',
  pin: '',
  objectif_controles: a?.objectif_controles ?? 25,
  objectif_montant: a?.objectif_montant ?? 60000,
  plaques_restantes: a?.plaques_restantes ?? 40,
  autorise_especes: a?.autorise_especes ?? true,
  plafond_especes: a?.plafond_especes ?? 150000,
  quartiers: (a?.quartiers || []).map((q) => q.id) as number[],
})
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
const occupes = computed(() => new Set<number>()) // un quartier peut être partagé par plusieurs agents

function basculer(id: number): void {
  const i = f.quartiers.indexOf(id)
  i >= 0 ? f.quartiers.splice(i, 1) : f.quartiers.push(id)
}

async function enregistrer() {
  envoi.value = true; erreurs.value = {}
  const d: Saisie = { ...f }
  if (!d.matricule) delete d.matricule
  if (a) { delete d.matricule; delete d.plaques_restantes; if (!d.pin) delete d.pin }
  try {
    const r = a ? await adminApi.modifierAgent(a.id, d) : await adminApi.creerAgent(d)
    ui.succes(a ? 'Agent mis à jour.' : `Agent ${r.data.matricule} créé. Il confirmera son numéro par SMS à la première connexion.`)
    emit('enregistre', r.data)
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <BaseModal :titre="a ? `Modifier ${a.nom}` : 'Nouvel agent collecteur'" taille="large" @fermer="emit('fermer')">
    <div class="form-grille">
      <div class="champ"><label>Nom et prénoms *</label><input v-model="f.nom" class="input" :class="{ invalide: erreurs.nom }" /><span v-if="erreurs.nom" class="erreur">{{ erreurs.nom }}</span></div>
      <div class="champ"><label>Téléphone *</label><input v-model="f.telephone" class="input" :class="{ invalide: erreurs.telephone }" placeholder="05 05 12 12 12" />
        <span class="aide">{{ a ? 'Un numéro modifié sera reconfirmé par SMS.' : 'Confirmé par SMS à la première connexion.' }}</span></div>
      <div v-if="!a" class="champ"><label>Matricule</label><input v-model="f.matricule" class="input" placeholder="Automatique (AGT-00XX)" style="text-transform: uppercase" /><span v-if="erreurs.matricule" class="erreur">{{ erreurs.matricule }}</span></div>
      <div class="champ"><label>Fonction</label><input v-model="f.fonction" class="input" placeholder="Agent collecteur – Secteur Nord" /></div>
      <div class="champ"><label>{{ a ? 'Nouveau PIN (facultatif)' : 'PIN *' }}</label><input v-model="f.pin" class="input" inputmode="numeric" maxlength="6" placeholder="4 à 6 chiffres" :class="{ invalide: erreurs.pin }" /><span v-if="erreurs.pin" class="erreur">{{ erreurs.pin }}</span></div>
      <div v-if="!a" class="champ"><label>Plaques QR remises</label><input v-model.number="f.plaques_restantes" type="number" min="0" class="input" /></div>

      <div class="champ"><label>Objectif de contrôles / jour</label><input v-model.number="f.objectif_controles" type="number" min="0" class="input" /></div>
      <div class="champ"><label>Objectif d’encaissement / jour (FCFA)</label><input v-model.number="f.objectif_montant" type="number" min="0" step="1000" class="input" /></div>
      <div class="champ"><label>Encaissement en espèces</label>
        <label class="case" style="height: 38px"><span class="interrupteur"><input v-model="f.autorise_especes" type="checkbox" /><span /></span> {{ f.autorise_especes ? 'Autorisé' : 'Interdit' }}</label></div>
      <div class="champ"><label>Plafond d’espèces / jour (FCFA)</label><input v-model.number="f.plafond_especes" type="number" min="0" step="5000" class="input" :disabled="!f.autorise_especes" /></div>

      <div class="champ plein">
        <label>Quartiers du secteur ({{ f.quartiers.length }})</label>
        <div class="quartiers">
          <button v-for="q in refs.quartiers" :key="q.id" type="button" class="quartier" :class="{ choisi: f.quartiers.includes(q.id), occupe: occupes.has(q.id) }" @click="basculer(q.id)">{{ q.nom }}</button>
        </div>
        <span class="aide">L’agent ne voit que les établissements de ces quartiers dans son application.</span>
      </div>
    </div>
    <template #pied>
      <button class="btn" @click="emit('fermer')">Annuler</button>
      <button class="btn btn-primaire" :disabled="envoi || !f.nom || !f.telephone || (!a && !f.pin)" @click="enregistrer">{{ envoi ? 'Enregistrement…' : a ? 'Enregistrer' : 'Créer l’agent' }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.quartiers { display: flex; flex-wrap: wrap; gap: 6px; }
.quartier { border: 1px solid var(--bord-fort); background: #fff; border-radius: 20px; padding: 5px 12px; font: inherit; font-size: 13px; cursor: pointer; }
.quartier.choisi { background: var(--vert-700); border-color: var(--vert-700); color: #fff; }
</style>
