<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Banknote, Smartphone, Receipt, Lock, Download, HandCoins, AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps, codeErreur, donneesErreur } from '@/api/client'
import type { Agent, CaisseJour, Cloture } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useListe } from '@/composables/liste'
import { fcfa, date, dateLongue, dateHeure, heure, nombre, aujourdhui, VERSEMENTS } from '@/utils/format'
import KpiCard from '@/components/ui/KpiCard.vue'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
const onglet = ref(route.query.onglet === 'versements' ? 'versements' : 'jour')
watch(onglet, (o) => router.replace({ query: o === 'jour' ? {} : { onglet: o } }))

// ---- Caisse du jour ----------------------------------------------------
const jour = ref(aujourdhui())
const caisse = ref<CaisseJour | null>(null)
const chargementJour = ref(false)
async function chargerJour() {
  chargementJour.value = true
  try { caisse.value = await adminApi.caisseJour(jour.value) } catch (e) { ui.erreur(messageErreur(e)) } finally { chargementJour.value = false }
}
watch(jour, chargerJour, { immediate: true })
function decaler(n: number) {
  const d = new Date(jour.value + 'T12:00:00')
  d.setDate(d.getDate() + n)
  const v = d.toISOString().slice(0, 10)
  if (v <= aujourdhui()) jour.value = v
}
const depassePlafond = (l: CaisseJour['data'][number]) => l.plafond_especes && l.especes > l.plafond_especes

// ---- Clôtures et versements --------------------------------------------
const agents = ref<Agent[]>([])
adminApi.agents().then((r) => { agents.value = r.data }).catch(() => {})
const { filtres, lignes, meta, chargement, allerPage, charger } = useListe(adminApi.clotures, { statut: '', agent_id: '', du: '', au: '' }, { synchroUrl: false })

const versement = ref<{ cloture: Cloture; montant_verse: number | string; observation: string } | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
function ouvrirVersement(c: Cloture) {
  erreurs.value = {}
  versement.value = { cloture: c, montant_verse: c.total_especes, observation: '' }
}
const ecart = computed(() => versement.value ? versement.value.cloture.total_especes - Number(versement.value.montant_verse || 0) : 0)
async function enregistrer() {
  const v = versement.value
  if (!v) return
  envoi.value = true
  erreurs.value = {}
  try {
    await adminApi.versement(v.cloture.id, { montant_verse: Number(v.montant_verse), observation: v.observation || null })
    ui.succes(ecart.value === 0 ? 'Versement enregistré.' : 'Versement enregistré avec un écart.')
    versement.value = null
    charger()
    chargerJour()
  } catch (e) {
    erreurs.value = erreursChamps(e)
    if (codeErreur(e) === 'observation_requise') erreurs.value.observation = donneesErreur(e)?.message ?? ''
    else ui.erreur(messageErreur(e))
  } finally { envoi.value = false }
}
async function exporter() { try { await adminApi.exporter('clotures', { ...filtres }) } catch (e) { ui.erreur(messageErreur(e)) } }
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Caisse et versements</h1>
        <p class="sous-titre">Encaissements des agents par journée, clôtures de caisse et réception des espèces.</p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" :to="{ name: 'rapprochement' }"><Smartphone /> Rapprochement mobile money</RouterLink>
      </div>
    </div>

    <div class="carte">
      <div class="onglets">
        <button :class="{ actif: onglet === 'jour' }" @click="onglet = 'jour'"><Banknote /> Caisse du jour</button>
        <button :class="{ actif: onglet === 'versements' }" @click="onglet = 'versements'"><HandCoins /> Clôtures et versements
          <span v-if="meta?.a_verser?.nb" class="pastille">{{ meta.a_verser.nb }}</span></button>
      </div>

      <!-- Caisse du jour -->
      <div v-if="onglet === 'jour'" class="carte-corps">
        <div class="ligne-entre mb-16" style="flex-wrap:wrap">
          <div class="ligne">
            <button class="btn btn-s btn-icone" aria-label="Jour précédent" @click="decaler(-1)"><ChevronLeft /></button>
            <input v-model="jour" type="date" class="input input-s" :max="aujourdhui()" style="width:auto" />
            <button class="btn btn-s btn-icone" aria-label="Jour suivant" :disabled="jour >= aujourdhui()" @click="decaler(1)"><ChevronRight /></button>
            <strong style="text-transform:capitalize;margin-left:8px">{{ dateLongue(jour) }}</strong>
          </div>
          <button v-if="jour !== aujourdhui()" class="btn btn-fantome btn-s" @click="jour = aujourdhui()">Aujourd’hui</button>
        </div>
        <div class="grille g-4 mb-16">
          <KpiCard libelle="Espèces collectées" :valeur="fcfa(caisse?.totaux.especes)" :icone="Banknote" :chargement="!caisse" />
          <KpiCard libelle="Mobile money (agents)" :valeur="fcfa(caisse?.totaux.mobile_money)" :icone="Smartphone" couleur="#2563eb" fond="#dbeafe" :chargement="!caisse" />
          <KpiCard libelle="Reçus émis" :valeur="nombre(caisse?.totaux.nb_recus)" :icone="Receipt" couleur="#7c3aed" fond="#ede9fe" :chargement="!caisse" />
          <KpiCard libelle="Caisses clôturées" :valeur="`${nombre(caisse?.totaux.nb_clotures)} / ${nombre(caisse?.data.length)}`" :icone="Lock" couleur="#d97706" fond="#fef3c7" :chargement="!caisse" />
        </div>
        <LignesSquelette v-if="chargementJour && !caisse" />
        <div v-else class="table-boite">
          <table class="table">
            <thead><tr><th>Agent</th><th class="num">Espèces</th><th class="num">Mobile money</th><th class="num">Reçus</th><th>Objectif</th><th>Clôture</th><th>Versement</th><th /></tr></thead>
            <tbody>
              <tr v-for="l in caisse?.data" :key="l.agent.id">
                <td><RouterLink :to="{ name: 'agent', params: { id: l.agent.id } }" class="gras">{{ l.agent.nom }}</RouterLink><div class="sous-ligne mono">{{ l.agent.matricule }}</div></td>
                <td class="num montant">{{ fcfa(l.especes) }}
                  <div v-if="depassePlafond(l)" class="sous-ligne danger-texte"><AlertTriangle :size="12" style="vertical-align:-2px" /> Plafond {{ fcfa(l.plafond_especes) }} dépassé</div></td>
                <td class="num">{{ fcfa(l.mobile_money) }}</td>
                <td class="num">{{ nombre(l.nb_recus) }}</td>
                <td style="min-width:140px">
                  <div class="barre"><span :style="{ width: Math.min(100, ((l.especes + l.mobile_money) / Math.max(l.objectif, 1)) * 100) + '%' }" /></div>
                  <div class="sous-ligne">{{ fcfa(l.especes + l.mobile_money) }} / {{ fcfa(l.objectif) }}</div>
                </td>
                <td><span v-if="l.cloture" class="badge badge-vert">Clôturée à {{ heure(l.cloture.cloture_at) }}</span><span v-else class="badge badge-gris">Ouverte</span></td>
                <td><StatutBadge v-if="l.cloture" type="versement" :valeur="l.cloture.statut_versement" /><span v-else class="muet">—</span></td>
                <td class="droite"><button v-if="l.cloture && l.cloture.statut_versement === 'a_verser' && auth.peut('caisse')" class="btn btn-primaire btn-xs" @click="ouvrirVersement({ ...l.cloture, agent: l.agent })">Recevoir</button></td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="caisse && !caisse.data.length" titre="Aucun agent actif" />
        </div>
      </div>

      <!-- Clôtures et versements -->
      <template v-else>
        <div class="grille g-3" style="padding:18px 18px 0">
          <button class="carte kpi" style="text-align:left;cursor:pointer" :class="{ actif: filtres.statut === 'a_verser' }" @click="filtres.statut = filtres.statut === 'a_verser' ? '' : 'a_verser'">
            <div class="icone" style="background:#fef3c7;color:#d97706"><HandCoins /></div>
            <div class="flex-1"><div class="libelle">À verser</div><div class="valeur">{{ fcfa(meta?.a_verser?.montant) }}</div><div class="detail">{{ nombre(meta?.a_verser?.nb) }} clôture(s)</div></div>
          </button>
          <button class="carte kpi" style="text-align:left;cursor:pointer" @click="filtres.statut = filtres.statut === 'verse' ? '' : 'verse'">
            <div class="icone" style="background:#d1fae5;color:#059669"><CheckCircle2 /></div>
            <div class="flex-1"><div class="libelle">Versé</div><div class="valeur">{{ fcfa(meta?.verse?.montant) }}</div><div class="detail">{{ nombre(meta?.verse?.nb) }} versement(s)</div></div>
          </button>
          <button class="carte kpi" style="text-align:left;cursor:pointer" @click="filtres.statut = filtres.statut === 'ecart' ? '' : 'ecart'">
            <div class="icone" style="background:#fee2e2;color:#dc2626"><AlertTriangle /></div>
            <div class="flex-1"><div class="libelle">Écarts constatés</div><div class="valeur">{{ fcfa(meta?.ecart?.montant) }}</div><div class="detail">{{ nombre(meta?.ecart?.nb) }} clôture(s)</div></div>
          </button>
        </div>
        <div class="filtres">
          <select v-model="filtres.statut" class="input"><option value="">Tous les statuts</option><option v-for="(v, k) in VERSEMENTS" :key="k" :value="k">{{ v.libelle }}</option></select>
          <select v-model="filtres.agent_id" class="input"><option value="">Tous les agents</option><option v-for="a in agents" :key="a.id" :value="a.id">{{ a.nom }}</option></select>
          <input v-model="filtres.du" type="date" class="input" title="Du" /><input v-model="filtres.au" type="date" class="input" title="Au" />
          <span class="flex-1" />
          <button class="btn btn-s" @click="exporter"><Download /> Exporter</button>
        </div>
        <LignesSquelette v-if="chargement && !lignes.length" />
        <div v-else class="table-boite">
          <table class="table">
            <thead><tr><th>Journée</th><th>Agent</th><th class="num">Espèces</th><th class="num">Mobile money</th><th class="num">Reçus</th><th>Statut</th><th class="num">Versé</th><th>Reçu par</th><th /></tr></thead>
            <tbody>
              <tr v-for="c in lignes" :key="c.id">
                <td class="nowrap">{{ date(c.date_journee) }}<div class="sous-ligne">clôturée {{ dateHeure(c.cloture_at) }}</div></td>
                <td>{{ c.agent?.nom }}<div class="sous-ligne mono">{{ c.agent?.matricule }}</div></td>
                <td class="num montant">{{ fcfa(c.total_especes) }}</td>
                <td class="num">{{ fcfa(c.total_mobile_money) }}</td>
                <td class="num">{{ nombre(c.nb_recus) }}</td>
                <td><StatutBadge type="versement" :valeur="c.statut_versement" /></td>
                <td class="num">{{ c.montant_verse !== null ? fcfa(c.montant_verse) : '—' }}
                  <div v-if="c.ecart" class="sous-ligne danger-texte">écart {{ fcfa(c.ecart) }}</div></td>
                <td>{{ c.recu_par || '—' }}<div v-if="c.verse_at" class="sous-ligne">{{ dateHeure(c.verse_at) }}</div><div v-if="c.observation" class="sous-ligne">« {{ c.observation }} »</div></td>
                <td class="droite"><button v-if="c.statut_versement !== 'verse' && auth.peut('caisse')" class="btn btn-xs" :class="c.statut_versement === 'a_verser' ? 'btn-primaire' : ''" @click="ouvrirVersement(c)">{{ c.statut_versement === 'a_verser' ? 'Recevoir' : 'Régulariser' }}</button></td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!chargement && !lignes.length" titre="Aucune clôture" message="Les agents clôturent leur caisse en fin de tournée depuis l’application." />
        </div>
        <PaginationBar :meta="meta" @page="allerPage" />
      </template>
    </div>

    <BaseModal v-if="versement" titre="Réception des espèces" :sous-titre="`${versement.cloture.agent?.nom} · journée du ${date(versement.cloture.date_journee)}`" @fermer="versement = null">
      <div class="pile">
        <div class="ligne-entre carte carte-corps" style="background:var(--surface-2)">
          <span>Espèces déclarées à la clôture</span><strong class="montant" style="font-size:18px">{{ fcfa(versement.cloture.total_especes) }}</strong>
        </div>
        <div class="champ">
          <label>Montant effectivement versé (FCFA)</label>
          <input v-model="versement.montant_verse" type="number" min="0" step="5" class="input" autofocus />
          <span v-if="erreurs.montant_verse" class="erreur">{{ erreurs.montant_verse }}</span>
        </div>
        <div v-if="ecart !== 0" class="alerte-boite attention"><AlertTriangle />
          <div>{{ ecart > 0 ? 'Manquant' : 'Excédent' }} de <strong>{{ fcfa(Math.abs(ecart)) }}</strong>. Une observation est obligatoire et le versement sera marqué « Écart ».</div>
        </div>
        <div class="champ">
          <label>Observation {{ ecart !== 0 ? '(obligatoire)' : '(facultative)' }}</label>
          <textarea v-model="versement.observation" class="input" placeholder="Ex. billets manquants, pièces non comptées…" />
          <span v-if="erreurs.observation" class="erreur">{{ erreurs.observation }}</span>
        </div>
      </div>
      <template #pied>
        <button class="btn" @click="versement = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi" @click="enregistrer">Enregistrer le versement</button>
      </template>
    </BaseModal>
  </div>
</template>
