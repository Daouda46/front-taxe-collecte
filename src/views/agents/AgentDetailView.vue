<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, Pencil, KeyRound, QrCode, UserX, UserCheck, Route as IconeRoute, MapPin, ArrowRight } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import type { AgentDetail, MetaPagination, ServiceListe } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { fcfa, date, heure, duree, distance, telephone, initiales, relatif, nombre } from '@/utils/format'
import ChartCanvas from '@/components/charts/ChartCanvas.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import AgentForm from '@/components/agents/AgentForm.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
const a = ref<AgentDetail | null>(null)
const services = ref<ServiceListe[]>([])
const metaServices = ref<MetaPagination | null>(null)
const edition = ref(false)
const periode = ref({ du: '', au: '' })

async function charger() {
  try { a.value = (await adminApi.agent(String(route.params.id))).data } catch (e) { ui.erreur(messageErreur(e)); router.replace({ name: 'agents' }) }
}
async function chargerServices(page = 1) {
  try { const r = await adminApi.servicesAgent(String(route.params.id), { ...periode.value, page, par_page: 10 }); services.value = r.data; metaServices.value = r.meta } catch (e) { ui.erreur(messageErreur(e)) }
}
onMounted(() => { charger(); chargerServices() })

const graphique = computed(() => ({
  labels: (a.value?.trente_jours.par_jour || []).map((j) => date(j.date, { year: undefined })),
  datasets: [
    { type: 'bar' as const, label: 'Encaissé', data: (a.value?.trente_jours.par_jour || []).map((j) => j.encaisse), backgroundColor: '#16a063', borderRadius: 4, yAxisID: 'y' },
    { type: 'line' as const, label: 'Contrôles', data: (a.value?.trente_jours.par_jour || []).map((j) => j.nb_controles), borderColor: '#f08c00', backgroundColor: '#f08c00', tension: 0.35, pointRadius: 2, yAxisID: 'y1' },
  ],
}))

async function pin() {
  if (!a.value) return
  const id = a.value.id
  const nouveau = await ui.demanderTexte({ titre: 'Réinitialiser le PIN', message: 'L’agent sera déconnecté de son téléphone et devra confirmer son numéro par SMS à la prochaine connexion.', bouton: 'Réinitialiser', saisie: { label: 'Nouveau PIN (4 à 6 chiffres)', multiligne: false, type: 'text', placeholder: '1234' } })
  if (!nouveau) return
  try { const r = await adminApi.reinitialiserPin(id, nouveau); ui.succes(r.message) } catch (e) { ui.erreur(messageErreur(e)) }
}
async function plaques() {
  if (!a.value) return
  const id = a.value.id
  const n = await ui.demanderTexte({ titre: 'Doter en plaques QR', message: `Plaques restantes : ${a.value.plaques_restantes}.`, bouton: 'Ajouter', saisie: { label: 'Nombre de plaques remises', multiligne: false, type: 'number', placeholder: '20' } })
  if (!n) return
  try { const r = await adminApi.plaques(id, Number(n)); if (a.value && r.data) a.value = { ...a.value, plaques_restantes: r.data.plaques_restantes }; ui.succes(`${n} plaque(s) ajoutée(s).`) } catch (e) { ui.erreur(messageErreur(e)) }
}
async function basculer() {
  if (!a.value) return
  const id = a.value.id
  const actif = !a.value.actif
  if (!(await ui.confirmer({ titre: actif ? 'Réactiver l’agent' : 'Désactiver l’agent', message: actif ? 'L’agent pourra se reconnecter.' : 'Son service en cours sera arrêté et il sera déconnecté.', bouton: actif ? 'Réactiver' : 'Désactiver', danger: !actif }))) return
  try { await adminApi.modifierAgent(id, { actif }); await charger(); ui.succes(actif ? 'Agent réactivé.' : 'Agent désactivé.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div class="page">
    <div v-if="!a" class="squelette" style="height: 320px" />
    <template v-else>
      <div class="fil"><RouterLink :to="{ name: 'agents' }"><ChevronLeft :size="14" style="vertical-align: -2px" /> Agents</RouterLink></div>
      <div class="page-entete">
        <div class="ligne" style="gap: 14px">
          <div class="avatar grand">{{ initiales(a.nom) }}</div>
          <div>
            <div class="ligne"><h1>{{ a.nom }}</h1>
              <span v-if="!a.actif" class="badge badge-gris">Désactivé</span>
              <span v-else-if="a.en_service" class="badge badge-vert"><span class="point" />En service</span>
              <span v-else class="badge badge-gris">Hors service</span></div>
            <p class="sous-titre"><span class="mono">{{ a.matricule }}</span> · {{ a.fonction }} · {{ telephone(a.telephone) }}</p>
          </div>
        </div>
        <div class="page-actions">
          <RouterLink v-if="a.service_en_cours" class="btn btn-primaire" :to="{ name: 'tournee', params: { uuid: a.service_en_cours.uuid } }"><IconeRoute /> Suivre la tournée en direct</RouterLink>
          <template v-if="auth.peut('agents')">
            <button class="btn" @click="edition = true"><Pencil /> Modifier</button>
            <button class="btn" @click="plaques"><QrCode /> Plaques</button>
            <button class="btn" @click="pin"><KeyRound /> PIN</button>
            <button class="btn" @click="basculer"><component :is="a.actif ? UserX : UserCheck" /> {{ a.actif ? 'Désactiver' : 'Réactiver' }}</button>
          </template>
        </div>
      </div>

      <div class="grille g-4 mb-16">
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Encaissé aujourd’hui</div><div class="valeur" style="font-size: 20px">{{ fcfa(a.jour.encaisse) }}</div><div class="detail">objectif {{ fcfa(a.objectif_montant) }} · espèces {{ fcfa(a.jour.especes) }}</div></div></div>
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Contrôles aujourd’hui</div><div class="valeur" style="font-size: 20px">{{ a.jour.nb_controles }} / {{ a.objectif_controles }}</div><div class="detail">{{ a.jour.nb_recus }} reçu(s) émis</div></div></div>
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Sur 30 jours</div><div class="valeur" style="font-size: 20px">{{ fcfa(a.trente_jours.encaisse) }}</div><div class="detail">{{ nombre(a.trente_jours.nb_controles) }} contrôles · {{ a.trente_jours.nb_mises_en_demeure }} mises en demeure</div></div></div>
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Plaques restantes</div><div class="valeur" style="font-size: 20px">{{ a.plaques_restantes }}</div><div class="detail">{{ a.nb_etablissements_recenses }} établissement(s) recensé(s)</div></div></div>
      </div>

      <div class="grille g-2-1">
        <div class="carte">
          <div class="carte-entete"><div><h2>Activité des 30 derniers jours</h2><div class="sous">Encaissements confirmés et contrôles</div></div></div>
          <div class="carte-corps"><ChartCanvas :data="graphique" fcfa hauteur="260px" :options="{ scales: { y1: { position: 'right', beginAtZero: true, grid: { display: false } } }, plugins: { legend: { display: true } } }" /></div>
        </div>
        <div class="carte">
          <div class="carte-entete"><h2>Paramètres</h2></div>
          <div class="carte-corps">
            <dl class="definitions">
              <dt>Quartiers</dt><dd>{{ a.quartiers?.map((q) => q.nom).join(', ') || '—' }}</dd>
              <dt>Espèces</dt><dd>{{ a.autorise_especes ? `Autorisées, plafond ${fcfa(a.plafond_especes)}/jour` : 'Non autorisées' }}</dd>
              <dt>Numéro</dt><dd>{{ a.telephone_verifie ? 'Confirmé par SMS' : 'À confirmer à la prochaine connexion' }}</dd>
              <dt>Dernière connexion</dt><dd>{{ a.derniere_connexion_at ? relatif(a.derniere_connexion_at) : 'Jamais' }}</dd>
              <template v-if="a.service_en_cours">
                <dt>Service débuté</dt><dd>{{ heure(a.service_en_cours.debut) }} ({{ duree(a.service_en_cours.duree_secondes) }})</dd>
                <dt>Dernière position</dt><dd>{{ a.service_en_cours.derniere_position ? relatif(a.service_en_cours.derniere_position.at) : '—' }}</dd>
              </template>
            </dl>
          </div>
        </div>
      </div>

      <div class="carte mt-16">
        <div class="carte-entete">
          <div><h2>Tournées</h2><div class="sous">Du démarrage à l’arrêt du service, avec le tracé GPS</div></div>
          <div class="ligne">
            <input v-model="periode.du" type="date" class="input input-s" style="width: auto" @change="chargerServices()" />
            <input v-model="periode.au" type="date" class="input input-s" style="width: auto" @change="chargerServices()" />
          </div>
        </div>
        <div class="table-boite mt-8">
          <table class="table">
            <thead><tr><th>Date</th><th>Horaires</th><th>Durée</th><th class="num">Distance</th><th class="num">Points GPS</th><th class="num">Contrôles</th><th class="num">Encaissé</th><th></th></tr></thead>
            <tbody>
              <tr v-for="s in services" :key="s.uuid" class="cliquable" @click="router.push({ name: 'tournee', params: { uuid: s.uuid } })">
                <td class="nowrap gras">{{ date(s.debut, { weekday: 'short' }) }}</td>
                <td class="nowrap">{{ heure(s.debut) }} – {{ s.fin ? heure(s.fin) : 'en cours' }}<div v-if="s.motif_fin && s.motif_fin !== 'arret'" class="sous-ligne">fin : {{ s.motif_fin }}</div></td>
                <td>{{ duree(s.duree_secondes) }}</td>
                <td class="num">{{ distance(s.distance_m) }}</td>
                <td class="num">{{ s.nb_points }}<div v-if="s.nb_points_hors_commune" class="sous-ligne danger-texte">{{ s.nb_points_hors_commune }} hors commune</div></td>
                <td class="num">{{ s.nb_controles }}</td>
                <td class="num montant">{{ fcfa(s.encaisse) }}</td>
                <td class="actions"><span v-if="s.en_cours" class="badge badge-vert"><span class="point" />En cours</span><ArrowRight v-else :size="16" class="muet" /></td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!services.length" :icone="MapPin" titre="Aucune tournée sur la période" />
        </div>
        <PaginationBar :meta="metaServices" @page="chargerServices" />
      </div>
    </template>
    <AgentForm v-if="edition" :agent="a" @fermer="edition = false" @enregistre="() => { edition = false; charger() }" />
  </div>
</template>
