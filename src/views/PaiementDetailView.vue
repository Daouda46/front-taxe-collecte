<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import QRCode from 'qrcode'
import { ChevronLeft, Printer, Ban, MapPin, Route as IconeTournee, ShieldCheck, ShieldAlert, Webhook } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import type { PaiementDetail } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { fcfa, dateHeure, dateLongue, FREQUENCES, libelleAction, nombre } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'

const route = useRoute()
const auth = useAuthStore()
const ui = useUiStore()
const refs = useReferentielsStore()
const p = ref<PaiementDetail | null>(null)
const qr = ref('')
const erreur = ref('')

async function charger() {
  try {
    const d = (await adminApi.paiement(String(route.params.uuid))).data
    p.value = d
    const contenu = d.numero_recu ? `${location.origin}/verifier-recu/${encodeURIComponent(d.numero_recu)}` : null
    qr.value = contenu ? await QRCode.toDataURL(contenu, { margin: 1, width: 180, color: { dark: '#06311f' } }) : ''
  } catch (e) { erreur.value = messageErreur(e) }
}
onMounted(() => { refs.charger(); charger() })

const annulable = computed(() => p.value && ['confirme', 'en_attente'].includes(p.value.statut) && auth.peut('caisse'))
const nbPeriodes = computed(() => p.value?.lignes?.reduce((s, l) => s + l.nb_periodes, 0) || 0)

const imprimer = () => window.print()

// Annulation / remboursement (receveur)
const annulation = ref<{ motif: string; remboursement: boolean } | null>(null)
const envoi = ref(false)
async function annuler() {
  const an = annulation.value
  if (!an || !p.value) return
  if (!an.motif.trim()) return ui.erreur('Indiquez le motif.')
  envoi.value = true
  try {
    p.value = (await adminApi.annulerPaiement(p.value.uuid, an.motif.trim(), an.remboursement)).data
    ui.succes(an.remboursement ? 'Paiement marqué comme remboursé.' : 'Paiement annulé, les périodes sont de nouveau dues.')
    annulation.value = null
  } catch (e) { ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <div class="page">
    <div class="non-imprimable">
      <div class="fil"><RouterLink :to="{ name: 'paiements' }"><ChevronLeft :size="14" style="vertical-align: -2px" /> Paiements</RouterLink></div>
    </div>
    <div v-if="erreur" class="alerte-boite erreur">{{ erreur }}</div>
    <LignesSquelette v-else-if="!p" />
    <template v-else>
      <div class="page-entete non-imprimable">
        <div>
          <h1 class="ligne">{{ p.numero_recu || 'Paiement sans reçu' }} <StatutBadge type="paiement" :valeur="p.statut" /></h1>
          <p class="sous-titre">{{ dateHeure(p.date) }} · {{ p.canal }} · <OperateurBadge :valeur="p.operateur" /></p>
        </div>
        <div class="page-actions">
          <button v-if="p.numero_recu && ['confirme'].includes(p.statut)" class="btn" @click="imprimer"><Printer /> Imprimer le reçu</button>
          <button v-if="annulable" class="btn btn-danger" @click="annulation = { motif: '', remboursement: false }"><Ban /> Annuler / rembourser</button>
        </div>
      </div>

      <div v-if="p.annulation" class="alerte-boite attention mb-16 non-imprimable">
        <Ban />
        <div>
          <strong>{{ p.statut === 'rembourse' ? 'Remboursé' : 'Annulé' }}</strong> le {{ dateHeure(p.annulation.le) }} par {{ p.annulation.par }} : « {{ p.annulation.motif }} ».
          {{ nombre(p.annulation.periodes_liberees) }} période(s) de nouveau due(s).
        </div>
      </div>
      <div v-if="p.periodes_deja_payees?.length" class="alerte-boite erreur mb-16 non-imprimable">
        <ShieldAlert /><div><strong>Double paiement détecté :</strong> les périodes {{ p.periodes_deja_payees.join(', ') }} étaient déjà payées. À rembourser ou régulariser.</div>
      </div>

      <div class="grille g-2-1">
        <!-- Reçu imprimable -->
        <div class="carte recu">
          <div class="carte-corps">
            <div class="ligne-entre" style="align-items:flex-start">
              <div>
                <div class="muet petit">République de Côte d’Ivoire</div>
                <h2 style="margin:2px 0">Commune de {{ refs.commune?.nom }}</h2>
                <div class="muet petit">{{ refs.commune?.receveur }}</div>
              </div>
              <div class="droite">
                <div class="muet petit">Reçu de paiement</div>
                <div class="mono gras" style="font-size:18px">{{ p.numero_recu || '—' }}</div>
                <div class="petit">{{ dateLongue(p.date) }}</div>
              </div>
            </div>
            <hr style="border:0;border-top:1px dashed var(--bord-fort);margin:16px 0">
            <dl class="definitions">
              <dt>Établissement</dt><dd><RouterLink :to="{ name: 'etablissement', params: { id: p.etablissement.id } }">{{ p.etablissement.nom }}</RouterLink> <span class="mono muet">{{ p.etablissement.code }}</span></dd>
              <dt v-if="p.contribuable">Contribuable</dt><dd v-if="p.contribuable"><RouterLink :to="{ name: 'contribuable', params: { id: p.contribuable.id } }">{{ p.contribuable.nom }}</RouterLink> · {{ p.contribuable.telephone }}</dd>
              <dt>Moyen de paiement</dt><dd><OperateurBadge :valeur="p.operateur" /> <span v-if="p.telephone_payeur" class="muet">· {{ p.telephone_payeur }}</span></dd>
              <dt v-if="p.reference_operateur">Référence opérateur</dt><dd v-if="p.reference_operateur" class="mono">{{ p.reference_operateur }}</dd>
              <dt v-if="p.agent">Agent collecteur</dt><dd v-if="p.agent"><RouterLink v-if="p.agent.id" :to="{ name: 'agent', params: { id: p.agent.id } }">{{ p.agent.nom }}</RouterLink><template v-else>{{ p.agent.nom }}</template> <span class="mono muet">{{ p.agent.matricule }}</span></dd>
            </dl>
            <table class="table mt-16">
              <thead><tr><th>Taxe</th><th>Périodes</th><th class="num">Montant</th></tr></thead>
              <tbody>
                <tr v-for="l in p.lignes" :key="l.taxe_code">
                  <td><div class="gras">{{ l.taxe_libelle }}</div><div class="sous-ligne">{{ FREQUENCES[l.frequence] }} · {{ fcfa(l.montant_periode) }} / période</div></td>
                  <td>
                    <div>{{ l.nb_periodes }} période(s)</div>
                    <div class="sous-ligne">{{ l.periodes.map((x) => x.libelle).join(', ') }}</div>
                  </td>
                  <td class="num montant">{{ fcfa(l.montant) }}<div v-if="l.penalite" class="sous-ligne danger-texte">+ {{ fcfa(l.penalite) }} pénalité</div></td>
                </tr>
              </tbody>
              <tfoot>
                <tr><td colspan="2" class="droite muet">Taxes ({{ nbPeriodes }} périodes)</td><td class="num">{{ fcfa(p.montant_taxes) }}</td></tr>
                <tr v-if="p.penalites"><td colspan="2" class="droite muet">Pénalités de retard</td><td class="num">{{ fcfa(p.penalites) }}</td></tr>
                <tr v-if="p.frais"><td colspan="2" class="droite muet">Frais de l’opérateur</td><td class="num">{{ fcfa(p.frais) }}</td></tr>
                <tr><td colspan="2" class="droite gras">Total payé</td><td class="num montant" style="font-size:17px">{{ fcfa(p.total) }}</td></tr>
              </tfoot>
            </table>
            <div v-if="qr" class="ligne mt-16" style="gap:16px">
              <img :src="qr" alt="QR de vérification" width="110" height="110" />
              <div class="petit muet">Scannez ce code ou rendez-vous sur la page « Vérifier un reçu » pour contrôler l’authenticité de ce reçu.<br><span class="mono">{{ p.qr }}</span></div>
            </div>
          </div>
        </div>

        <!-- Traçabilité -->
        <div class="pile non-imprimable">
          <div class="carte carte-corps">
            <h3 class="mb-8">Traçabilité</h3>
            <dl class="definitions">
              <dt>Initié le</dt><dd>{{ dateHeure(p.date) }}</dd>
              <dt>Confirmé le</dt><dd>{{ p.confirme_le ? dateHeure(p.confirme_le) : '—' }}</dd>
              <dt v-if="p.synchronise_at">Synchronisé</dt><dd v-if="p.synchronise_at">{{ dateHeure(p.synchronise_at) }} <span class="muet petit">(saisi hors ligne)</span></dd>
              <dt v-if="p.motif_echec">Motif d’échec</dt><dd v-if="p.motif_echec" class="danger-texte">{{ p.motif_echec }}</dd>
            </dl>
            <div class="ligne mt-16" style="flex-wrap:wrap">
              <RouterLink v-if="p.service" class="btn btn-s" :to="{ name: 'tournee', params: { uuid: p.service } }"><IconeTournee /> Voir la tournée</RouterLink>
              <RouterLink v-if="p.position" class="btn btn-s" :to="{ name: 'carte', query: { lat: p.position.lat, lng: p.position.lng } }"><MapPin /> Lieu d’encaissement</RouterLink>
            </div>
          </div>
          <div class="carte carte-corps">
            <h3 class="mb-8 ligne"><Webhook :size="18" /> Notifications opérateur</h3>
            <p v-if="!p.webhooks?.length" class="muet petit">{{ p.operateur === 'especes' ? 'Paiement en espèces : pas de notification opérateur.' : 'Aucune notification reçue pour ce paiement.' }}</p>
            <div v-for="w in p.webhooks" :key="w.id" class="ligne-entre" style="padding:8px 0;border-bottom:1px solid var(--bord)">
              <div><div class="gras">{{ w.evenement }}</div><div class="sous-ligne">{{ dateHeure(w.recu_at) }}<span v-if="w.erreur" class="danger-texte"> · {{ w.erreur }}</span></div></div>
              <span class="ligne" style="gap:6px">
                <ShieldCheck v-if="w.signature_valide" :size="16" class="succes-texte" /><ShieldAlert v-else :size="16" class="danger-texte" />
                <span class="badge" :class="w.traite ? 'badge-vert' : 'badge-orange'">{{ w.traite ? 'Traité' : 'Non traité' }}</span>
              </span>
            </div>
          </div>
          <div v-if="p.historique?.length" class="carte carte-corps">
            <h3 class="mb-8">Historique</h3>
            <div v-for="(h, i) in p.historique" :key="i" style="padding:6px 0">
              <div class="gras">{{ libelleAction(h.action) }}</div>
              <div class="sous-ligne">{{ dateHeure(h.created_at) }}<span v-if="h.apres?.motif"> · {{ h.apres.motif }}</span></div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <BaseModal v-if="annulation" titre="Annuler ce paiement" sous-titre="Les périodes couvertes redeviendront dues. Le contribuable est notifié." @fermer="annulation = null">
      <div class="pile">
        <div class="champ">
          <label>Motif (obligatoire)</label>
          <textarea v-model="annulation.motif" class="input" placeholder="Ex. paiement saisi en double, erreur d’établissement…" />
        </div>
        <label class="case"><input v-model="annulation.remboursement" type="checkbox" /> Le montant a été remboursé au payeur</label>
        <div class="alerte-boite attention">Total concerné : {{ fcfa(p?.total ?? 0) }}. Cette action est journalisée.</div>
      </div>
      <template #pied>
        <button class="btn" @click="annulation = null">Fermer</button>
        <button class="btn btn-danger" :disabled="envoi" @click="annuler">{{ annulation.remboursement ? 'Marquer remboursé' : 'Annuler le paiement' }}</button>
      </template>
    </BaseModal>
  </div>
</template>
