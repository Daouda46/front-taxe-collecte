<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Search, Download, Megaphone, Map as IconeCarte, AlertTriangle, Phone, Bell } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useListe } from '@/composables/liste'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { fcfa, nombre, telephone } from '@/utils/format'
import KpiCard from '@/components/ui/KpiCard.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

interface Relance { titre: string; message: string; sms: boolean }

const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
const refs = useReferentielsStore()
onMounted(() => refs.charger())
const { filtres, lignes, meta, chargement, allerPage, reinitialiser } = useListe(adminApi.retardataires, { q: '', quartier_id: '', min_montant: '' })

async function exporter() { try { await adminApi.exporter('retardataires', { ...filtres }) } catch (e) { ui.erreur(messageErreur(e)) } }

// Relance groupée des retardataires
const relance = ref<Relance | null>(null)
const envoi = ref(false)
function ouvrirRelance() {
  relance.value = {
    titre: 'Rappel : taxes communales en retard',
    message: `Votre établissement présente des taxes communales impayées. Régularisez dès maintenant depuis l’application, par USSD ou auprès d’un agent collecteur pour éviter les pénalités.`,
    sms: true,
  }
}
async function envoyerRelance() {
  envoi.value = true
  try {
    if (!relance.value) return
    const r = await adminApi.diffuser({ cible: 'retardataires', type: 'retard', ...relance.value })
    ui.succes(r.message)
    relance.value = null
  } catch (e) { ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Retardataires</h1>
        <p class="sous-titre">Établissements ayant au moins une période échue non payée, classés par montant dû.</p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" :to="{ name: 'carte', query: { statut: 'en_retard' } }"><IconeCarte /> Voir sur la carte</RouterLink>
        <button class="btn" @click="exporter"><Download /> Exporter</button>
        <button v-if="auth.peut('notifications')" class="btn btn-orange" @click="ouvrirRelance"><Megaphone /> Relancer tous les retardataires</button>
      </div>
    </div>

    <div class="grille g-2 mb-16">
      <KpiCard libelle="Établissements en retard" :valeur="nombre(meta?.total)" :icone="AlertTriangle" couleur="#dc2626" fond="#fee2e2" :chargement="!meta" />
      <KpiCard libelle="Montant total à recouvrer" :valeur="fcfa(meta?.montant_total)" detail="Taxes échues et pénalités" :icone="AlertTriangle" couleur="#d97706" fond="#fef3c7" :chargement="!meta" />
    </div>

    <div class="carte">
      <div class="filtres">
        <div class="recherche"><Search /><input v-model="filtres.q" class="input" placeholder="Nom, code, propriétaire, téléphone…" /></div>
        <select v-model="filtres.quartier_id" class="input"><option value="">Tous les quartiers</option><option v-for="q in refs.quartiers" :key="q.id" :value="q.id">{{ q.nom }}</option></select>
        <select v-model="filtres.min_montant" class="input">
          <option value="">Tout montant</option><option value="5000">≥ 5 000 FCFA</option><option value="10000">≥ 10 000 FCFA</option>
          <option value="25000">≥ 25 000 FCFA</option><option value="50000">≥ 50 000 FCFA</option><option value="100000">≥ 100 000 FCFA</option>
        </select>
        <button class="btn btn-fantome btn-s" @click="reinitialiser">Réinitialiser</button>
      </div>
      <LignesSquelette v-if="chargement && !lignes.length" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Établissement</th><th>Quartier / lieu</th><th>Propriétaire</th><th class="num">Périodes</th><th class="num">Montant dû</th><th /></tr></thead>
          <tbody>
            <tr v-for="e in lignes" :key="e.id" class="cliquable" @click="router.push({ name: 'etablissement', params: { id: e.id } })">
              <td><div class="gras">{{ e.nom }}</div><div class="sous-ligne"><span class="mono">{{ e.code }}</span> · {{ e.categorie?.libelle }}</div></td>
              <td>{{ e.quartier?.nom }}<div class="sous-ligne">{{ e.marche?.nom || e.lieu }}</div></td>
              <td>{{ e.contribuable?.nom || e.proprietaire?.nom }}
                <div class="sous-ligne"><a v-if="e.proprietaire?.telephone" :href="`tel:${e.proprietaire.telephone}`" @click.stop><Phone :size="12" style="vertical-align:-2px" /> {{ telephone(e.proprietaire.telephone) }}</a></div></td>
              <td class="num"><span class="badge badge-rouge">{{ e.nb_periodes_en_retard }}</span></td>
              <td class="num montant danger-texte">{{ fcfa(e.montant_du) }}</td>
              <td class="droite" @click.stop>
                <RouterLink v-if="e.contribuable && auth.peut('notifications')" class="btn btn-xs" title="Notifier ce contribuable"
                  :to="{ name: 'notifications', query: { contribuable_id: e.contribuable.id, nom: e.contribuable.nom } }"><Bell /> Relancer</RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!chargement && !lignes.length" titre="Aucun retardataire" message="Tous les établissements correspondant aux filtres sont à jour." />
      </div>
      <PaginationBar :meta="meta" @page="allerPage" />
    </div>

    <BaseModal v-if="relance" titre="Relancer les retardataires" :sous-titre="`Envoyé aux contribuables ayant un compte et au moins un établissement en retard (${nombre(meta?.total)} établissements).`" @fermer="relance = null">
      <div class="pile">
        <div class="champ"><label>Titre</label><input v-model="relance.titre" class="input" maxlength="150" /></div>
        <div class="champ"><label>Message</label><textarea v-model="relance.message" class="input" maxlength="1000" rows="5" /><span class="aide">{{ relance.message.length }} / 1000</span></div>
        <label class="case"><input v-model="relance.sms" type="checkbox" /> Envoyer aussi par SMS (contribuables ayant accepté les SMS)</label>
      </div>
      <template #pied>
        <button class="btn" @click="relance = null">Annuler</button>
        <button class="btn btn-orange" :disabled="envoi || !relance.titre || !relance.message" @click="envoyerRelance"><Megaphone /> Envoyer la relance</button>
      </template>
    </BaseModal>
  </div>
</template>
