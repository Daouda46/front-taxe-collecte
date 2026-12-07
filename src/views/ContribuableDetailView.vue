<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Pencil, ChevronLeft, Megaphone, UserX, UserCheck, BadgeCheck, CircleAlert } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import type { ContribuableDetail } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { fcfa, date, dateHeure, telephone, initiales, relatif } from '@/utils/format'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import OperateurBadge from '@/components/ui/OperateurBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()
interface EditionContribuable { nom: string; prenoms: string; telephone: string; cni: string | null; langue: string }
const c = ref<ContribuableDetail | null>(null)
const edition = ref<EditionContribuable | null>(null)
const erreurs = ref<Record<string, string>>({})

async function charger() {
  try { c.value = (await adminApi.contribuable(String(route.params.id))).data } catch (e) { ui.erreur(messageErreur(e)); router.replace({ name: 'contribuables' }) }
}
onMounted(charger)

function editer() {
  if (!c.value) return
  edition.value = reactive({ nom: c.value.nom, prenoms: c.value.prenoms, telephone: c.value.telephone, cni: c.value.cni, langue: c.value.langue })
  erreurs.value = {}
}
async function enregistrer() {
  if (!c.value || !edition.value) return
  try { c.value = (await adminApi.modifierContribuable(c.value.id, { ...edition.value })).data; edition.value = null; ui.succes('Contribuable mis à jour.') } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) }
}
async function basculer() {
  if (!c.value) return
  const actif = !c.value.actif
  if (!(await ui.confirmer({ titre: actif ? 'Réactiver le compte' : 'Désactiver le compte', message: actif ? 'Le contribuable pourra de nouveau se connecter.' : 'Le contribuable sera déconnecté et ne pourra plus se connecter.', bouton: actif ? 'Réactiver' : 'Désactiver', danger: !actif }))) return
  const id = c.value.id
  try { c.value = (await adminApi.modifierContribuable(id, { actif })).data; ui.succes(actif ? 'Compte réactivé.' : 'Compte désactivé.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div class="page">
    <div v-if="!c" class="squelette" style="height: 300px" />
    <template v-else>
      <div class="fil"><RouterLink :to="{ name: 'contribuables' }"><ChevronLeft :size="14" style="vertical-align: -2px" /> Contribuables</RouterLink></div>
      <div class="page-entete">
        <div class="ligne" style="gap: 14px">
          <div class="avatar grand">{{ initiales(c.nom_complet) }}</div>
          <div>
            <div class="ligne"><h1>{{ c.nom_complet }}</h1>
              <span v-if="c.en_regle" class="badge badge-vert"><BadgeCheck :size="13" /> En règle</span>
              <span v-else class="badge badge-rouge"><CircleAlert :size="13" /> Non en règle</span>
              <span v-if="!c.actif" class="badge badge-gris">Désactivé</span></div>
            <p class="sous-titre"><span class="mono">{{ c.code }}</span> · {{ telephone(c.telephone) }} · inscrit le {{ date(c.inscrit_le) }}</p>
          </div>
        </div>
        <div class="page-actions">
          <RouterLink class="btn" :to="{ name: 'notifications', query: { contribuable_id: c.id, nom: c.nom_complet } }"><Megaphone /> Notifier</RouterLink>
          <template v-if="auth.peut('etablissements')">
            <button class="btn" @click="editer"><Pencil /> Modifier</button>
            <button class="btn" @click="basculer"><component :is="c.actif ? UserX : UserCheck" /> {{ c.actif ? 'Désactiver' : 'Réactiver' }}</button>
          </template>
        </div>
      </div>

      <div class="grille g-1-2">
        <div class="carte">
          <div class="carte-entete"><h2>Profil</h2></div>
          <div class="carte-corps">
            <dl class="definitions">
              <dt>Nom</dt><dd>{{ c.nom }}</dd>
              <dt>Prénoms</dt><dd>{{ c.prenoms }}</dd>
              <dt>Téléphone</dt><dd>{{ telephone(c.telephone) }} <span v-if="!c.telephone_verifie" class="badge badge-orange">non confirmé</span></dd>
              <dt>CNI</dt><dd>{{ c.cni || '—' }}</dd>
              <dt>Langue</dt><dd>{{ c.langue }}</dd>
              <dt>Notifications</dt><dd>{{ c.notif_push ? 'Push' : '' }} {{ c.notif_sms ? '· SMS' : '' }}</dd>
              <dt>Dernière connexion</dt><dd>{{ c.derniere_connexion_at ? relatif(c.derniere_connexion_at) : '—' }}</dd>
              <dt>Total dû</dt><dd class="montant" :class="{ 'danger-texte': c.montant_total_du }">{{ fcfa(c.montant_total_du) }}</dd>
            </dl>
          </div>
        </div>
        <div class="carte">
          <div class="carte-entete"><h2>Établissements ({{ c.etablissements.length }})</h2></div>
          <div class="table-boite mt-8">
            <table class="table">
              <thead><tr><th>Établissement</th><th>Quartier</th><th>Statut</th><th class="num">Dû</th></tr></thead>
              <tbody>
                <tr v-for="e in c.etablissements" :key="e.id" class="cliquable" @click="router.push({ name: 'etablissement', params: { id: e.id } })">
                  <td><div class="gras">{{ e.nom }}</div><div class="sous-ligne mono">{{ e.code }}</div></td>
                  <td>{{ e.quartier?.nom }}</td><td><StatutBadge :valeur="e.statut" /></td><td class="num montant">{{ fcfa(e.montant_du) }}</td>
                </tr>
              </tbody>
            </table>
            <EmptyState v-if="!c.etablissements.length" titre="Aucun établissement rattaché" />
          </div>
        </div>
      </div>

      <div class="grille g-2-1 mt-16">
        <div class="carte">
          <div class="carte-entete"><h2>Paiements</h2></div>
          <div class="table-boite mt-8">
            <table class="table">
              <thead><tr><th>Date</th><th>Reçu</th><th>Établissement</th><th>Moyen</th><th>Statut</th><th class="num">Total</th></tr></thead>
              <tbody>
                <tr v-for="p in c.paiements" :key="p.uuid" class="cliquable" @click="router.push({ name: 'paiement', params: { uuid: p.uuid } })">
                  <td class="nowrap">{{ dateHeure(p.date) }}</td><td class="mono">{{ p.numero_recu || '—' }}</td><td>{{ p.etablissement?.code }}</td>
                  <td><OperateurBadge :valeur="p.operateur" /></td><td><StatutBadge type="paiement" :valeur="p.statut" /></td><td class="num montant">{{ fcfa(p.total) }}</td>
                </tr>
              </tbody>
            </table>
            <EmptyState v-if="!c.paiements.length" titre="Aucun paiement" />
          </div>
        </div>
        <div class="carte">
          <div class="carte-entete"><h2>Réclamations</h2></div>
          <div class="carte-corps pile" style="gap: 10px">
            <RouterLink v-for="r in c.reclamations" :key="r.id" :to="{ name: 'reclamations', query: { q: r.numero } }" class="ligne-entre" style="color: inherit">
              <div><div class="gras mono">{{ r.numero }}</div><div class="petit muet">{{ r.type }} · {{ date(r.created_at) }}</div></div>
              <StatutBadge type="reclamation" :valeur="r.statut" />
            </RouterLink>
            <EmptyState v-if="!c.reclamations.length" titre="Aucune réclamation" />
          </div>
        </div>
      </div>
    </template>

    <BaseModal v-if="edition" titre="Modifier le contribuable" @fermer="edition = null">
      <div class="form-grille">
        <div class="champ"><label>Nom</label><input v-model="edition.nom" class="input" /></div>
        <div class="champ"><label>Prénoms</label><input v-model="edition.prenoms" class="input" /></div>
        <div class="champ"><label>Téléphone</label><input v-model="edition.telephone" class="input" :class="{ invalide: erreurs.telephone }" /><span v-if="erreurs.telephone" class="erreur">{{ erreurs.telephone }}</span><span v-else class="aide">Un nouveau numéro devra être confirmé par SMS.</span></div>
        <div class="champ"><label>CNI</label><input v-model="edition.cni" class="input" /></div>
        <div class="champ"><label>Langue</label>
          <select v-model="edition.langue" class="input"><option>Français</option><option>Dioula</option><option>Sénoufo</option><option>Baoulé</option><option>Anglais</option></select></div>
      </div>
      <template #pied><button class="btn" @click="edition = null">Annuler</button><button class="btn btn-primaire" @click="enregistrer">Enregistrer</button></template>
    </BaseModal>
  </div>
</template>
