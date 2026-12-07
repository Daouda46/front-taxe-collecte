<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Pencil, Lock, LockOpen, Check, X, Trash2, Map as IconeCarte, Plus, Receipt, ClipboardCheck, Info, Wallet, BadgePercent, MessageSquareWarning, ChevronLeft } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useReferentielsStore } from '@/stores/referentiels'
import { useUiStore } from '@/stores/ui'
import { fcfa, date, dateHeure, telephone, FREQUENCES, nombre } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import CommuneMap from '@/components/map/CommuneMap.vue'
import EtablissementForm from '@/components/etablissements/EtablissementForm.vue'
import { couleurStatut } from '@/composables/carte'
import type { ContexteCarte } from '@/composables/carte'
import type { Assujettissement, Donnee, Etablissement, Frequence } from '@/types/api'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const refs = useReferentielsStore()
const ui = useUiStore()
refs.charger()

const e = ref<Etablissement | null>(null)
const onglet = ref('situation')
const edition = ref(false)
const ajoutTaxe = ref<{ taxe_id: number | ''; frequence: Frequence | ''; date_debut: string } | null>(null)
const modifTaxe = ref<Assujettissement | null>(null)
const peutModifier = computed(() => auth.peut('etablissements'))

async function charger() {
  try { e.value = (await adminApi.etablissement(String(route.params.id))).data } catch (err) { ui.erreur(messageErreur(err)); router.replace({ name: 'etablissements' }) }
}
onMounted(charger)

const etatParAssuj = computed(() => Object.fromEntries((e.value?.taxes || []).map((t) => [t.assujettissement_id, t])))

async function action(fn: () => Promise<Partial<Donnee<Etablissement>> | unknown>, message: string) {
  try { const r = (await fn()) as Partial<Donnee<Etablissement>> | undefined; if (r?.data) e.value = r.data; ui.succes(message) } catch (err) { ui.erreur(messageErreur(err)) }
}

async function basculerFermeture() {
  if (!e.value) return
  const id = e.value.id
  const fermer = !e.value.ferme
  if (!(await ui.confirmer({ titre: fermer ? 'Fermer l’établissement' : 'Rouvrir l’établissement', message: fermer ? 'Un établissement fermé ne doit plus rien tant qu’il reste fermé.' : 'Les taxes recommenceront à courir.', bouton: fermer ? 'Fermer' : 'Rouvrir' }))) return
  action(() => adminApi.fermeture(id, fermer), fermer ? 'Établissement fermé.' : 'Établissement rouvert.')
}
async function valider() {
  if (!e.value) return
  const id = e.value.id
  if (await ui.confirmer({ titre: 'Valider la déclaration', message: 'Les taxes commenceront à la période en cours.', bouton: 'Valider' })) action(() => adminApi.validerEtablissement(id), 'Déclaration validée.')
}
async function rejeter() {
  if (!e.value) return
  const id = e.value.id
  const motif = await ui.demanderTexte({ titre: 'Rejeter la déclaration', message: 'Le contribuable sera informé du motif.', bouton: 'Rejeter', danger: true, saisie: { label: 'Motif' } })
  if (!motif) return
  try { await adminApi.rejeterEtablissement(id, motif); ui.succes('Déclaration rejetée.'); router.push({ name: 'validations' }) } catch (err) { ui.erreur(messageErreur(err)) }
}
async function supprimer() {
  if (!e.value) return
  const id = e.value.id
  if (!(await ui.confirmer({ titre: 'Supprimer l’établissement', message: `Supprimer définitivement ${e.value.code} ? Impossible s’il a des paiements confirmés.`, bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimerEtablissement(id); ui.succes('Établissement supprimé.'); router.push({ name: 'etablissements' }) } catch (err) { ui.erreur(messageErreur(err)) }
}

async function exonerer(a: Assujettissement) {
  if (a.exonere) {
    if (await ui.confirmer({ titre: 'Lever l’exonération', message: `La taxe ${a.taxe.code} redeviendra due.`, bouton: 'Lever' })) action(() => adminApi.modifierAssujettissement(a.id, { exonere: false }), 'Exonération levée.')
    return
  }
  const motif = await ui.demanderTexte({ titre: `Exonérer ${a.taxe.code}`, message: 'L’exonération est tracée dans le journal d’audit.', bouton: 'Exonérer', saisie: { label: 'Motif de l’exonération', placeholder: 'Personne handicapée, délibération n°…', multiligne: false } })
  if (motif) action(() => adminApi.modifierAssujettissement(a.id, { exonere: true, motif_exoneration: motif }), 'Taxe exonérée.')
}

async function enregistrerTaxe() {
  const m = modifTaxe.value
  if (!m) return
  await action(() => adminApi.modifierAssujettissement(m.id, { frequence: m.frequence, date_debut: m.date_debut, actif: m.actif }), 'Taxe mise à jour.')
  modifTaxe.value = null
}

const taxesDisponibles = computed(() => refs.taxes.filter((t) => t.actif && !e.value?.assujettissements.some((a) => a.taxe.id === t.id)))
async function enregistrerAjout() {
  const ajout = ajoutTaxe.value
  if (!e.value || !ajout) return
  const id = e.value.id
  await action(() => adminApi.ajouterTaxe(id, { ...ajout }), 'Taxe ajoutée.')
  ajoutTaxe.value = null
}

const frequencesAjout = computed(() => refs.taxes.find((t) => t.id === ajoutTaxe.value?.taxe_id)?.frequences || [])
function choixTaxe() {
  const a = ajoutTaxe.value
  if (a) a.frequence = refs.taxes.find((t) => t.id === a.taxe_id)?.frequences[0] ?? ''
}

function pret({ carte, L }: ContexteCarte) {
  if (!e.value) return
  const statut = e.value.statut
  const p = e.value.position
  L.circleMarker([p.lat, p.lng], { radius: 10, color: '#fff', weight: 3, fillColor: couleurStatut(statut), fillOpacity: 1 }).addTo(carte)
  if (p.precision) L.circle([p.lat, p.lng], { radius: p.precision, color: couleurStatut(statut), weight: 1, fillOpacity: 0.1 }).addTo(carte)
  carte.setView([p.lat, p.lng], 17)
}

const onglets = computed(() => [
  { cle: 'situation', libelle: 'Situation fiscale', icone: Wallet },
  { cle: 'paiements', libelle: `Paiements (${e.value?.paiements.length || 0})`, icone: Receipt },
  { cle: 'controles', libelle: `Contrôles (${e.value?.controles.length || 0})`, icone: ClipboardCheck },
  { cle: 'reclamations', libelle: `Réclamations (${e.value?.reclamations.length || 0})`, icone: MessageSquareWarning },
  { cle: 'infos', libelle: 'Informations', icone: Info },
])
</script>

<template>
  <div class="page">
    <div v-if="!e" class="pile"><div class="squelette" style="height: 120px" /><div class="squelette" style="height: 320px" /></div>
    <template v-else>
      <div class="fil"><RouterLink :to="{ name: 'etablissements' }"><ChevronLeft :size="14" style="vertical-align: -2px" /> Établissements</RouterLink></div>
      <div class="page-entete">
        <div>
          <div class="ligne" style="gap: 12px; flex-wrap: wrap">
            <h1>{{ e.nom }}</h1>
            <StatutBadge :valeur="e.statut" />
            <span v-if="e.origine === 'declaration_contribuable'" class="badge badge-bleu">Déclaré par le contribuable</span>
          </div>
          <p class="sous-titre"><span class="mono">{{ e.code }}</span> · {{ e.categorie?.libelle }} · {{ e.quartier?.nom }}<span v-if="e.lieu"> · {{ e.lieu }}</span></p>
        </div>
        <div class="page-actions">
          <RouterLink class="btn" :to="{ name: 'carte', query: { etablissement: e.id } }"><IconeCarte /> Carte</RouterLink>
          <template v-if="peutModifier">
            <template v-if="!e.valide">
              <button class="btn" @click="rejeter"><X /> Rejeter</button>
              <button class="btn btn-primaire" @click="valider"><Check /> Valider</button>
            </template>
            <button class="btn" @click="edition = true"><Pencil /> Modifier</button>
            <button v-if="e.valide" class="btn" @click="basculerFermeture"><component :is="e.ferme ? LockOpen : Lock" /> {{ e.ferme ? 'Rouvrir' : 'Fermer' }}</button>
            <button class="btn btn-icone" title="Supprimer" @click="supprimer"><Trash2 /></button>
          </template>
        </div>
      </div>

      <div v-if="e.motif_rejet" class="alerte-boite erreur mb-16">Déclaration rejetée : {{ e.motif_rejet }}</div>
      <div v-if="e.ferme" class="alerte-boite attention mb-16">Établissement fermé depuis le {{ date(e.ferme_depuis) }} : aucune taxe n’est due pendant la fermeture.</div>

      <div class="grille g-4 mb-16">
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Montant dû</div><div class="valeur" :class="{ 'danger-texte': e.montant_du > 0 }">{{ fcfa(e.montant_du) }}</div></div></div>
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Périodes en retard</div><div class="valeur">{{ nombre(e.nb_periodes_en_retard) }}</div></div></div>
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Prochaine échéance</div><div class="valeur" style="font-size: 20px">{{ date(e.prochaine_echeance) }}</div></div></div>
        <div class="carte kpi"><div class="flex-1"><div class="libelle">Total payé</div><div class="valeur" style="font-size: 20px">{{ fcfa(e.paiements.filter((p) => p.statut === 'confirme').reduce((s, p) => s + p.total, 0)) }}</div></div></div>
      </div>

      <div class="carte">
        <div class="onglets">
          <button v-for="o in onglets" :key="o.cle" :class="{ actif: onglet === o.cle }" @click="onglet = o.cle"><component :is="o.icone" />{{ o.libelle }}</button>
        </div>

        <!-- Situation fiscale -->
        <div v-if="onglet === 'situation'" class="carte-corps pile" style="gap: 16px">
          <div v-for="a in e.assujettissements" :key="a.id" class="carte plate taxe">
            <div class="ligne-entre" style="align-items: flex-start; flex-wrap: wrap">
              <div>
                <div class="ligne"><h3>{{ a.taxe.libelle }}</h3><span class="badge badge-gris mono">{{ a.taxe.code }}</span>
                  <span v-if="a.exonere" class="badge badge-bleu"><BadgePercent :size="13" /> Exonérée</span>
                  <span v-if="!a.actif" class="badge badge-gris">Désactivée</span></div>
                <div class="petit muet mt-8" style="margin-top: 3px">{{ FREQUENCES[a.frequence] }} · {{ fcfa(etatParAssuj[a.id]?.montant_periode) }} par période · depuis le {{ date(a.date_debut) }} · {{ a.nb_periodes_payees }} période(s) payée(s)</div>
                <div v-if="a.exonere" class="petit mt-8">Motif : {{ a.motif_exoneration }}</div>
                <div v-if="etatParAssuj[a.id]?.frequence_a_venir" class="petit alerte-texte mt-8">Passage en {{ FREQUENCES[etatParAssuj[a.id].frequence_a_venir!] }} le {{ date(etatParAssuj[a.id].date_effet_changement) }}</div>
              </div>
              <div class="droite">
                <div class="montant" style="font-size: 18px" :class="{ 'danger-texte': etatParAssuj[a.id]?.en_retard }">{{ fcfa(etatParAssuj[a.id]?.montant_du ?? 0) }}</div>
                <div class="petit muet">dont pénalités {{ fcfa(etatParAssuj[a.id]?.penalites ?? 0) }}</div>
              </div>
            </div>
            <div v-if="etatParAssuj[a.id]" class="periodes mt-16">
              <span v-for="p in etatParAssuj[a.id].retards" :key="p.cle" class="periode retard" :title="p.libelle">{{ p.libelle_court }}</span>
              <span class="periode" :class="etatParAssuj[a.id].courante_payee ? 'payee' : 'courante'" :title="etatParAssuj[a.id].courante?.libelle">
                {{ etatParAssuj[a.id].courante?.libelle_court }} · {{ etatParAssuj[a.id].courante_payee ? 'payée' : 'en cours' }}
              </span>
              <span v-if="!etatParAssuj[a.id].retards.length && etatParAssuj[a.id].courante_payee" class="petit succes-texte">Aucun retard</span>
            </div>
            <div v-if="peutModifier" class="ligne mt-16" style="flex-wrap: wrap">
              <button class="btn btn-s" @click="exonerer(a)"><BadgePercent /> {{ a.exonere ? 'Lever l’exonération' : 'Exonérer' }}</button>
              <button class="btn btn-s" @click="modifTaxe = { ...a }"><Pencil /> Fréquence / début</button>
            </div>
          </div>
          <EmptyState v-if="!e.assujettissements.length" titre="Aucune taxe appliquée" />
          <div v-if="peutModifier && taxesDisponibles.length"><button class="btn" @click="ajoutTaxe = { taxe_id: '', frequence: '', date_debut: '' }"><Plus /> Ajouter une taxe</button></div>
        </div>

        <!-- Paiements -->
        <div v-else-if="onglet === 'paiements'" class="table-boite">
          <table class="table">
            <thead><tr><th>Date</th><th>Reçu</th><th>Taxes</th><th>Moyen</th><th>Statut</th><th class="num">Total</th></tr></thead>
            <tbody>
              <tr v-for="p in e.paiements" :key="p.uuid" class="cliquable" @click="router.push({ name: 'paiement', params: { uuid: p.uuid } })">
                <td class="nowrap">{{ dateHeure(p.date) }}</td>
                <td class="mono">{{ p.numero_recu || '—' }}</td>
                <td><span v-for="l in p.lignes" :key="l.taxe_code" class="petit">{{ l.taxe_code }} × {{ l.nb_periodes }} </span></td>
                <td><OperateurBadge :valeur="p.operateur" /><div v-if="p.agent" class="sous-ligne">{{ p.agent.nom }}</div></td>
                <td><StatutBadge type="paiement" :valeur="p.statut" /></td>
                <td class="num montant">{{ fcfa(p.total) }}</td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!e.paiements.length" titre="Aucun paiement" />
        </div>

        <!-- Contrôles -->
        <div v-else-if="onglet === 'controles'" class="table-boite">
          <table class="table">
            <thead><tr><th>Date</th><th>Agent</th><th>Résultat</th><th>Constat</th><th class="num">Dû constaté</th></tr></thead>
            <tbody>
              <tr v-for="c in e.controles" :key="c.id">
                <td class="nowrap">{{ dateHeure(c.date) }}</td>
                <td>{{ c.agent?.nom }}<div class="sous-ligne mono">{{ c.agent?.matricule }}</div></td>
                <td>{{ c.resultat }}</td>
                <td>
                  <span v-if="c.type_constat" class="badge badge-rouge">{{ c.type_constat }}</span><span v-else class="muet">—</span>
                  <div v-if="c.mise_en_demeure" class="sous-ligne danger-texte">Mise en demeure jusqu’au {{ date(c.echeance_demeure) }}</div>
                  <div v-if="c.commentaire" class="sous-ligne">{{ c.commentaire }}</div>
                </td>
                <td class="num montant">{{ fcfa(c.montant_du) }}</td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!e.controles.length" titre="Aucun contrôle" />
        </div>

        <div v-else-if="onglet === 'reclamations'" class="table-boite">
          <table class="table">
            <thead><tr><th>Numéro</th><th>Objet</th><th>Statut</th><th>Date</th></tr></thead>
            <tbody>
              <tr v-for="r in e.reclamations" :key="r.id" class="cliquable" @click="router.push({ name: 'reclamations', query: { q: r.numero } })">
                <td class="mono">{{ r.numero }}</td><td>{{ r.type }}</td><td><StatutBadge type="reclamation" :valeur="r.statut" /></td><td>{{ date(r.created_at) }}</td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-if="!e.reclamations.length" titre="Aucune réclamation" />
        </div>

        <!-- Informations -->
        <div v-else class="carte-corps grille g-2">
          <dl class="definitions">
            <dt>Code de plaque</dt><dd class="mono">{{ e.code }}</dd>
            <dt>Activité</dt><dd>{{ e.activite?.libelle }}</dd>
            <dt>Catégorie</dt><dd>{{ e.categorie?.libelle }}</dd>
            <dt>Quartier</dt><dd>{{ e.quartier?.nom }}</dd>
            <dt>Marché</dt><dd>{{ e.marche?.nom || '—' }}</dd>
            <dt>Emplacement</dt><dd>{{ e.emplacement || '—' }}</dd>
            <dt>Superficie</dt><dd>{{ e.superficie }} m²</dd>
            <dt>Propriétaire</dt><dd>{{ e.proprietaire.nom }} · {{ telephone(e.proprietaire.telephone) }}</dd>
            <dt>Compte contribuable</dt><dd><RouterLink v-if="e.contribuable" :to="{ name: 'contribuable', params: { id: e.contribuable.id } }">{{ e.contribuable.nom }} ({{ e.contribuable.code }})</RouterLink><span v-else class="muet">Non rattaché</span></dd>
            <dt>Recensé le</dt><dd>{{ dateHeure(e.date_recensement) }}</dd>
            <dt>Recensé par</dt><dd><RouterLink v-if="e.recenseur" :to="{ name: 'agent', params: { id: e.recenseur.id } }">{{ e.recenseur.nom }}</RouterLink><span v-else class="muet">—</span></dd>
            <dt>Position GPS</dt><dd class="mono">{{ e.position.lat }}, {{ e.position.lng }} (± {{ e.position.precision }} m)</dd>
          </dl>
          <div class="carte" style="overflow: hidden"><CommuneMap hauteur="340px" @pret="pret" /></div>
        </div>
      </div>
    </template>

    <EtablissementForm v-if="edition" :etablissement="e" @fermer="edition = false" @enregistre="(x) => { e = x; edition = false }" />

    <BaseModal v-if="modifTaxe" :titre="`Modifier ${modifTaxe.taxe.code}`" @fermer="modifTaxe = null">
      <div class="form-grille">
        <div class="champ"><label>Fréquence</label>
          <select v-model="modifTaxe.frequence" class="input"><option v-for="f in modifTaxe.frequences_autorisees" :key="f" :value="f">{{ FREQUENCES[f] }}</option></select></div>
        <div class="champ"><label>Date de début</label><input v-model="modifTaxe.date_debut" type="date" class="input" /></div>
        <label class="case plein"><input v-model="modifTaxe.actif" type="checkbox" /> Taxe active pour cet établissement</label>
        <div class="alerte-boite info plein">Correction administrative : le changement est immédiat et tracé dans le journal d’audit (le contribuable, lui, passe par un changement programmé).</div>
      </div>
      <template #pied><button class="btn" @click="modifTaxe = null">Annuler</button><button class="btn btn-primaire" @click="enregistrerTaxe">Enregistrer</button></template>
    </BaseModal>

    <BaseModal v-if="ajoutTaxe" titre="Ajouter une taxe" @fermer="ajoutTaxe = null">
      <div class="form-grille">
        <div class="champ plein"><label>Taxe</label>
          <select v-model="ajoutTaxe.taxe_id" class="input" @change="choixTaxe">
            <option value="" disabled>Choisir…</option>
            <option v-for="t in taxesDisponibles" :key="t.id" :value="t.id">{{ t.code }} – {{ t.libelle }} ({{ fcfa(t.tarif_mensuel) }}/mois)</option>
          </select></div>
        <div class="champ"><label>Fréquence</label>
          <select v-model="ajoutTaxe.frequence" class="input" :disabled="!ajoutTaxe.taxe_id">
            <option v-for="f in frequencesAjout" :key="f" :value="f">{{ FREQUENCES[f] }}</option>
          </select></div>
        <div class="champ"><label>Début</label><input v-model="ajoutTaxe.date_debut" type="date" class="input" /><span class="aide">Vide : période en cours.</span></div>
      </div>
      <template #pied><button class="btn" @click="ajoutTaxe = null">Annuler</button><button class="btn btn-primaire" :disabled="!ajoutTaxe.taxe_id || !ajoutTaxe.frequence" @click="enregistrerAjout">Ajouter</button></template>
    </BaseModal>
  </div>
</template>

<style scoped>
.taxe { padding: 16px 18px; }
.periodes { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.periode { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 6px; }
.periode.retard { background: var(--danger-100); color: var(--danger); }
.periode.courante { background: var(--alerte-100); color: var(--alerte); }
.periode.payee { background: var(--succes-100); color: var(--succes); }
</style>
