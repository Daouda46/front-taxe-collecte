<script setup lang="ts">
import { ref } from 'vue'
import { Search, Clock, Paperclip, MessageSquareReply } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import type { Reclamation, StatutReclamation } from '@/types/api'
import { useListe } from '@/composables/liste'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { dateHeure, relatif, fcfa, telephone, STATUTS_RECLAMATION } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import SideDrawer from '@/components/ui/SideDrawer.vue'

const auth = useAuthStore()
const ui = useUiStore()
const { filtres, lignes, meta, chargement, allerPage, charger } = useListe(adminApi.reclamations, { q: '', statut: 'En cours', type: '' })

const REPONSES: Partial<Record<StatutReclamation, string[]>> = {
  'Traitée': [
    'Après vérification, votre paiement a bien été retrouvé et votre reçu est disponible dans l’application.',
    'Votre demande a été acceptée. La situation de votre établissement a été corrigée.',
  ],
  'Rejetée': [
    'Après vérification, aucun paiement correspondant n’a été trouvé. Merci de nous transmettre la référence de la transaction.',
    'Votre demande ne peut pas être acceptée : le tarif appliqué est celui voté par le Conseil municipal.',
  ],
}

const selection = ref<Reclamation | null>(null)
const form = ref<{ statut: StatutReclamation; reponse: string }>({ statut: 'Traitée', reponse: '' })
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
function ouvrir(r: Reclamation) {
  selection.value = r
  erreurs.value = {}
  form.value = { statut: r.statut === 'En cours' ? 'Traitée' : r.statut, reponse: r.reponse || '' }
}
async function enregistrer() {
  if (!selection.value) return
  envoi.value = true
  erreurs.value = {}
  try {
    const r = await adminApi.traiterReclamation(selection.value.id, form.value)
    ui.succes(form.value.statut === 'En cours' ? 'Réclamation mise à jour.' : 'Réponse envoyée au contribuable.')
    selection.value = r.data || null
    charger()
    selection.value = null
  } catch (e) { erreurs.value = erreursChamps(e); if (!Object.keys(erreurs.value).length) ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Réclamations</h1><p class="sous-titre">Contestations et demandes des contribuables, à traiter sous 72 heures.</p></div>
    </div>

    <div class="carte">
      <div class="filtres">
        <div class="segments">
          <button :class="{ actif: filtres.statut === '' }" @click="filtres.statut = ''">Toutes</button>
          <button v-for="(_s, k) in STATUTS_RECLAMATION" :key="k" :class="{ actif: filtres.statut === k }" @click="filtres.statut = k">
            {{ k }} <span class="compte">{{ meta?.par_statut?.[k] ?? 0 }}</span>
          </button>
        </div>
        <div class="recherche"><Search /><input v-model="filtres.q" class="input" placeholder="Numéro, nom ou téléphone du contribuable…" /></div>
        <select v-model="filtres.type" class="input"><option value="">Tous les motifs</option><option v-for="t in meta?.types || []" :key="t">{{ t }}</option></select>
      </div>
      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Réclamation</th><th>Contribuable</th><th>Établissement</th><th>Statut</th><th>Reçue</th></tr></thead>
          <tbody>
            <tr v-for="r in lignes" :key="r.id" class="cliquable" @click="ouvrir(r)">
              <td><div class="gras">{{ r.type }}</div><div class="sous-ligne"><span class="mono">{{ r.numero }}</span> · {{ r.description }}</div></td>
              <td>{{ r.contribuable?.nom }}<div class="sous-ligne">{{ telephone(r.contribuable?.telephone) }}</div></td>
              <td>{{ r.etablissement?.nom || '—' }}<div class="sous-ligne mono">{{ r.etablissement?.code }}</div></td>
              <td><StatutBadge type="reclamation" :valeur="r.statut" /></td>
              <td class="nowrap">{{ relatif(r.created_at) }}
                <div v-if="r.statut === 'En cours'" class="sous-ligne" :class="r.hors_delai ? 'danger-texte gras' : ''"><Clock :size="12" style="vertical-align:-2px" /> {{ r.hors_delai ? 'Délai dépassé' : `${r.delai_heures} h écoulées` }}</div></td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" titre="Aucune réclamation" :message="filtres.statut === 'En cours' ? 'Toutes les réclamations ont été traitées.' : ''" />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>

    <SideDrawer v-if="selection" :titre="selection.type" :sous-titre="`${selection.numero} · reçue le ${dateHeure(selection.created_at)}`" @fermer="selection = null">
      <div class="pile">
        <div class="carte carte-corps" style="background:var(--surface-2)">
          <p style="white-space:pre-line">{{ selection.description }}</p>
          <a v-if="selection.piece_jointe" :href="selection.piece_jointe" target="_blank" rel="noopener" class="btn btn-s mt-8"><Paperclip /> Pièce jointe</a>
        </div>
        <dl class="definitions">
          <dt>Contribuable</dt><dd><RouterLink v-if="selection.contribuable" :to="{ name: 'contribuable', params: { id: selection.contribuable.id } }">{{ selection.contribuable.nom }}</RouterLink> · {{ telephone(selection.contribuable?.telephone) }}</dd>
          <dt v-if="selection.etablissement">Établissement</dt><dd v-if="selection.etablissement"><RouterLink :to="{ name: 'etablissement', params: { id: selection.etablissement.id } }">{{ selection.etablissement.nom }}</RouterLink></dd>
          <dt v-if="selection.paiement">Paiement</dt><dd v-if="selection.paiement"><RouterLink :to="{ name: 'paiement', params: { uuid: selection.paiement.uuid } }">{{ selection.paiement.numero_recu || 'Voir' }}</RouterLink> · {{ fcfa(selection.paiement.total) }}</dd>
          <dt>Statut</dt><dd><StatutBadge type="reclamation" :valeur="selection.statut" /></dd>
          <dt v-if="selection.traite_par">Traitée par</dt><dd v-if="selection.traite_par">{{ selection.traite_par }} · {{ dateHeure(selection.traite_at) }}</dd>
        </dl>

        <template v-if="auth.peut('reclamations')">
          <h3 class="mt-8 ligne"><MessageSquareReply :size="18" /> Réponse au contribuable</h3>
          <div class="segments">
            <button v-for="s in ['En cours', 'Traitée', 'Rejetée']" :key="s" :class="{ actif: form.statut === s }" @click="form.statut = s">{{ s }}</button>
          </div>
          <div v-if="REPONSES[form.statut]" class="ligne" style="flex-wrap:wrap;gap:6px">
            <button v-for="(m, i) in REPONSES[form.statut]" :key="i" class="btn btn-xs" @click="form.reponse = m">Modèle {{ i + 1 }}</button>
          </div>
          <div class="champ">
            <textarea v-model="form.reponse" class="input" rows="6" :placeholder="form.statut === 'En cours' ? 'Note facultative (ex. vérification en cours auprès de l’opérateur)' : 'Réponse envoyée au contribuable (obligatoire)'" />
            <span v-if="erreurs.reponse" class="erreur">{{ erreurs.reponse }}</span>
          </div>
        </template>
        <div v-else-if="selection.reponse" class="alerte-boite info">{{ selection.reponse }}</div>
      </div>
      <template v-if="auth.peut('reclamations')" #pied>
        <button class="btn" @click="selection = null">Fermer</button>
        <button class="btn btn-primaire" :disabled="envoi" @click="enregistrer">{{ form.statut === 'En cours' ? 'Enregistrer' : 'Envoyer la réponse' }}</button>
      </template>
    </SideDrawer>
  </div>
</template>
