<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Smartphone, AlertTriangle, Copy, ShieldAlert, Webhook, RefreshCw, ShieldCheck, Download } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import type { Operateur, Rapprochement, Webhook as WebhookRecu } from '@/types/api'
import { useUiStore } from '@/stores/ui'
import { useListe } from '@/composables/liste'
import { fcfa, date, dateHeure, nombre, debutMois, aujourdhui, OPERATEURS } from '@/utils/format'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import SideDrawer from '@/components/ui/SideDrawer.vue'

const ui = useUiStore()
const OPERATEURS_MM = Object.fromEntries(Object.entries(OPERATEURS).filter(([k]) => k !== 'especes'))
const periode = ref({ du: debutMois(), au: aujourdhui() })
const operateur = ref<Operateur | ''>('')
const r = ref<Rapprochement | null>(null)
const chargement = ref(false)

async function charger() {
  chargement.value = true
  try { r.value = await adminApi.rapprochement(periode.value) } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}
watch(periode, charger, { deep: true, immediate: true })

const lignesFiltrees = computed(() => (r.value?.data || []).filter((l) => !operateur.value || l.operateur === operateur.value))
const total = computed(() => (r.value?.totaux || []).reduce((s, t) => ({ montant: s.montant + t.montant, frais: s.frais + t.frais, nb: s.nb + t.nb_confirmes, echecs: s.echecs + t.nb_echoues }), { montant: 0, frais: 0, nb: 0, echecs: 0 }))

// Journal des notifications (webhooks) des opérateurs
const wh = useListe(adminApi.webhooks, { operateur: '', traite: '', signature_valide: '', du: '', au: '' }, { synchroUrl: false })
const detail = ref<WebhookRecu | null>(null)
async function exporter() { try { await adminApi.exporter('paiements', { ...periode.value, operateur: operateur.value }) } catch (e) { ui.erreur(messageErreur(e)) } }
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Rapprochement mobile money</h1>
        <p class="sous-titre">Comparez, jour par jour et par opérateur, les paiements confirmés avec les relevés Wave, Orange Money, MTN MoMo et Moov Money.</p>
      </div>
      <div class="page-actions">
        <input v-model="periode.du" type="date" class="input" style="width:auto" />
        <input v-model="periode.au" type="date" class="input" style="width:auto" />
        <button class="btn btn-icone" title="Actualiser" @click="charger"><RefreshCw /></button>
        <button class="btn" @click="exporter"><Download /> Exporter le détail</button>
      </div>
    </div>

    <div class="grille g-4 mb-16">
      <div v-for="t in r?.totaux || []" :key="t.operateur" class="carte kpi cliquable" :style="{ borderTop: `3px solid ${OPERATEURS[t.operateur]?.couleur}` }" @click="operateur = operateur === t.operateur ? '' : t.operateur">
        <div class="flex-1">
          <div class="libelle"><OperateurBadge :valeur="t.operateur" /></div>
          <div class="valeur">{{ fcfa(t.montant) }}</div>
          <div class="detail">{{ nombre(t.nb_confirmes) }} confirmés · frais {{ fcfa(t.frais) }}<span v-if="t.nb_echoues" class="danger-texte"> · {{ t.nb_echoues }} échecs</span></div>
        </div>
      </div>
    </div>

    <div v-if="r" class="grille g-3 mb-16">
      <div class="alerte-boite" :class="r.webhooks_non_traites ? 'attention' : 'ok'"><Webhook />
        <div><strong>{{ nombre(r.webhooks_non_traites) }}</strong> notification(s) opérateur non traitée(s)</div></div>
      <div class="alerte-boite" :class="r.doubles_paiements ? 'erreur' : 'ok'"><Copy />
        <div><strong>{{ nombre(r.doubles_paiements) }}</strong> double(s) paiement(s) détecté(s)
          <RouterLink v-if="r.doubles_paiements" :to="{ name: 'journal', query: { action: 'paiement.double_paiement' } }"> · voir</RouterLink></div></div>
      <div class="alerte-boite" :class="r.montants_incoherents ? 'erreur' : 'ok'"><ShieldAlert />
        <div><strong>{{ nombre(r.montants_incoherents) }}</strong> montant(s) incohérent(s) signalé(s) par l’opérateur
          <RouterLink v-if="r.montants_incoherents" :to="{ name: 'journal', query: { action: 'paiement.montant' } }"> · voir</RouterLink></div></div>
    </div>

    <div class="carte mb-16">
      <div class="carte-entete ligne-entre">
        <div><h3>Relevé journalier</h3><p class="muet petit">Du {{ date(r?.du) }} au {{ date(r?.au) }} · total {{ fcfa(total.montant) }} ({{ nombre(total.nb) }} paiements)</p></div>
        <div class="segments">
          <button :class="{ actif: !operateur }" @click="operateur = ''">Tous</button>
          <button v-for="t in r?.totaux || []" :key="t.operateur" :class="{ actif: operateur === t.operateur }" @click="operateur = t.operateur">{{ t.libelle }}</button>
        </div>
      </div>
      <LignesSquelette v-if="chargement && !r" />
      <div v-else class="table-boite">
        <table class="table">
          <thead><tr><th>Jour</th><th>Opérateur</th><th class="num">Confirmés</th><th class="num">Montant encaissé</th><th class="num">Frais</th><th class="num">Net attendu</th><th class="num">En attente</th><th class="num">Échecs</th><th>Contrôle</th></tr></thead>
          <tbody>
            <tr v-for="l in lignesFiltrees" :key="l.jour + l.operateur">
              <td class="nowrap">{{ date(l.jour) }}</td>
              <td><OperateurBadge :valeur="l.operateur" /></td>
              <td class="num">{{ nombre(l.nb_confirmes) }}</td>
              <td class="num montant">{{ fcfa(l.montant) }}</td>
              <td class="num muet">{{ fcfa(l.frais) }}</td>
              <td class="num">{{ fcfa(l.montant - l.frais) }}</td>
              <td class="num"><span :class="{ 'alerte-texte gras': l.nb_en_attente }">{{ nombre(l.nb_en_attente) }}</span></td>
              <td class="num"><span :class="{ 'danger-texte': l.nb_echoues }">{{ nombre(l.nb_echoues) }}</span></td>
              <td>
                <span v-if="l.sans_reference" class="badge badge-rouge"><AlertTriangle :size="12" /> {{ l.sans_reference }} sans référence</span>
                <span v-else-if="l.nb_en_attente" class="badge badge-orange">À surveiller</span>
                <span v-else class="badge badge-vert">Conforme</span>
                <RouterLink class="petit" style="margin-left:8px" :to="{ name: 'paiements', query: { operateur: l.operateur, du: l.jour, au: l.jour } }">détail</RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="r && !lignesFiltrees.length" :icone="Smartphone" titre="Aucun paiement mobile money sur la période" />
      </div>
    </div>

    <div class="carte">
      <div class="carte-entete"><h3>Notifications reçues des opérateurs</h3><p class="muet petit">Journal brut des webhooks : signature, traitement et paiement associé.</p></div>
      <div class="filtres">
        <select v-model="wh.filtres.operateur" class="input"><option value="">Tous les opérateurs</option><option v-for="(o, k) in OPERATEURS_MM" :key="k" :value="k">{{ o.libelle }}</option></select>
        <select v-model="wh.filtres.traite" class="input"><option value="">Traitées et non traitées</option><option value="0">Non traitées</option><option value="1">Traitées</option></select>
        <select v-model="wh.filtres.signature_valide" class="input"><option value="">Toutes les signatures</option><option value="0">Signature invalide</option><option value="1">Signature valide</option></select>
        <input v-model="wh.filtres.du" type="date" class="input" /><input v-model="wh.filtres.au" type="date" class="input" />
      </div>
      <div class="table-boite">
        <table class="table">
          <thead><tr><th>Reçue le</th><th>Opérateur</th><th>Événement</th><th>Référence</th><th>Signature</th><th>Traitement</th><th>Paiement</th></tr></thead>
          <tbody>
            <tr v-for="w in wh.lignes.value" :key="w.id" class="cliquable" @click="detail = w">
              <td class="nowrap">{{ dateHeure(w.recu_at) }}</td>
              <td><OperateurBadge :valeur="w.operateur" /></td>
              <td>{{ w.evenement }}</td>
              <td class="mono">{{ w.reference || '—' }}</td>
              <td><span class="ligne" style="gap:4px"><ShieldCheck v-if="w.signature_valide" :size="16" class="succes-texte" /><ShieldAlert v-else :size="16" class="danger-texte" />{{ w.signature_valide ? 'Valide' : 'Invalide' }}</span></td>
              <td><span class="badge" :class="w.traite ? 'badge-vert' : 'badge-orange'">{{ w.traite ? 'Traité' : 'Non traité' }}</span><div v-if="w.erreur" class="sous-ligne danger-texte">{{ w.erreur }}</div></td>
              <td><template v-if="w.paiement"><span class="mono">{{ w.paiement.numero_recu || '—' }}</span> <StatutBadge type="paiement" :valeur="w.paiement.statut" /></template><span v-else class="muet">Non rapproché</span></td>
            </tr>
          </tbody>
        </table>
        <EmptyState v-if="!wh.chargement.value && !wh.lignes.value.length" :icone="Webhook" titre="Aucune notification opérateur" message="Les opérateurs notifient ici chaque paiement mobile money." />
      </div>
      <PaginationBar :meta="wh.meta.value" @page="wh.allerPage" />
    </div>

    <SideDrawer v-if="detail" titre="Notification opérateur" :sous-titre="dateHeure(detail.recu_at)" @fermer="detail = null">
      <dl class="definitions mb-16">
        <dt>Opérateur</dt><dd><OperateurBadge :valeur="detail.operateur" /></dd>
        <dt>Événement</dt><dd>{{ detail.evenement }}</dd>
        <dt>Référence</dt><dd class="mono">{{ detail.reference || '—' }}</dd>
        <dt>Signature</dt><dd>{{ detail.signature_valide ? 'Valide' : 'Invalide' }}</dd>
        <dt>Traitée</dt><dd>{{ detail.traite ? 'Oui' : 'Non' }}</dd>
        <dt v-if="detail.erreur">Erreur</dt><dd v-if="detail.erreur" class="danger-texte">{{ detail.erreur }}</dd>
        <dt v-if="detail.paiement">Paiement</dt><dd v-if="detail.paiement"><RouterLink :to="{ name: 'paiement', params: { uuid: detail.paiement.uuid } }">{{ detail.paiement.numero_recu || 'Voir le paiement' }}</RouterLink> · {{ fcfa(detail.paiement.total) }}</dd>
      </dl>
      <div class="label mb-8">Contenu brut</div>
      <pre class="mono petit" style="background:var(--surface-2);padding:12px;border-radius:8px;overflow:auto;max-height:50vh">{{ JSON.stringify(detail.payload, null, 2) }}</pre>
    </SideDrawer>
  </div>
</template>
