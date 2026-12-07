<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { Send, Users, MapPinned, AlertTriangle, User, MessageSquare, Smartphone, X } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useListe } from '@/composables/liste'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { dateHeure, nombre, telephone } from '@/utils/format'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import type { CibleNotification, Contribuable, NotificationDiffusee, TypeNotification } from '@/types/api'

interface ContribuableChoisi { id: number; nom: string; telephone?: string }

const route = useRoute()
const auth = useAuthStore()
const ui = useUiStore()
const refs = useReferentielsStore()
onMounted(() => refs.charger())

const CIBLES: Array<{ valeur: CibleNotification; libelle: string; icone: Component }> = [
  { valeur: 'tous', libelle: 'Tous les contribuables', icone: Users },
  { valeur: 'quartier', libelle: 'Un quartier', icone: MapPinned },
  { valeur: 'retardataires', libelle: 'Les retardataires', icone: AlertTriangle },
  { valeur: 'contribuable', libelle: 'Un contribuable', icone: User },
]
const TYPES: Record<TypeNotification, string> = { information: 'Information', echeance: 'Rappel d’échéance', retard: 'Retard de paiement', projet: 'Projet communal' }
const MODELES: Array<{ type: TypeNotification; titre: string; message: string }> = [
  { type: 'echeance', titre: 'Échéance des taxes communales', message: 'Les taxes du mois arrivent à échéance. Payez en quelques secondes depuis l’application Taxe Collecte ou par USSD.' },
  { type: 'retard', titre: 'Taxes en retard', message: 'Votre établissement présente des taxes impayées. Régularisez rapidement pour éviter les pénalités de retard.' },
  { type: 'projet', titre: 'Vos taxes au travail', message: 'Grâce à vos contributions, de nouveaux projets voient le jour dans votre commune. Découvrez-les dans l’application.' },
]

interface FormNotification {
  cible: CibleNotification
  quartier_id: number | ''
  contribuable_id: number | ''
  type: TypeNotification
  titre: string
  message: string
  sms: boolean
}
const form = reactive<FormNotification>({ cible: 'tous', quartier_id: '', contribuable_id: '', type: 'information', titre: '', message: '', sms: false })
const contribuable = ref<ContribuableChoisi | null>(null)
if (route.query.contribuable_id) {
  form.cible = 'contribuable'
  form.type = 'retard'
  contribuable.value = { id: Number(route.query.contribuable_id), nom: typeof route.query.nom === 'string' ? route.query.nom : `Contribuable n° ${route.query.contribuable_id}` }
}
watch(contribuable, (c) => { form.contribuable_id = c?.id || '' }, { immediate: true })

// Recherche d'un contribuable
const recherche = ref('')
const resultats = ref<Contribuable[]>([])
let delai: ReturnType<typeof setTimeout> | undefined
watch(recherche, (q) => {
  clearTimeout(delai)
  if (q.trim().length < 2) { resultats.value = []; return }
  delai = setTimeout(async () => { try { resultats.value = (await adminApi.contribuables({ q, par_page: 8 })).data } catch { resultats.value = [] } }, 250)
})

const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
const longueurSms = computed(() => form.titre.length + form.message.length + 3)
const pret = computed(() => form.titre.trim() && form.message.trim() && (form.cible !== 'quartier' || form.quartier_id) && (form.cible !== 'contribuable' || form.contribuable_id))
const historique = useListe(adminApi.notifications, {}, { synchroUrl: false })

async function envoyer() {
  const cible = form.cible === 'quartier' ? `le quartier ${refs.quartiers.find((q) => q.id === form.quartier_id)?.nom}` : form.cible === 'contribuable' ? contribuable.value?.nom : (CIBLES.find((c) => c.valeur === form.cible)?.libelle ?? '').toLowerCase()
  const ok = await ui.confirmer({ titre: 'Envoyer la notification ?', message: `Destinataires : ${cible}.${form.sms ? ' Un SMS sera aussi envoyé.' : ''}`, bouton: 'Envoyer' })
  if (!ok) return
  envoi.value = true
  erreurs.value = {}
  try {
    const r = await adminApi.diffuser({ ...form, quartier_id: form.quartier_id || null, contribuable_id: form.contribuable_id || null })
    ui.succes(r.message)
    form.titre = ''
    form.message = ''
    historique.charger()
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
const libelleCible = (n: NotificationDiffusee) => n.cible === 'quartier' ? `Quartier : ${refs.quartiers.find((q) => q.id === n.quartier_id)?.nom || n.quartier_id}` : CIBLES.find((c) => c.valeur === n.cible)?.libelle || n.cible
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Notifications</h1><p class="sous-titre">Informez les contribuables dans l’application et, si besoin, par SMS.</p></div>
    </div>

    <div class="grille g-1-2">
      <div v-if="auth.peut('notifications')" class="carte carte-corps pile">
        <h3>Nouvelle notification</h3>
        <div class="champ">
          <label>Destinataires</label>
          <div class="grille g-2" style="gap:8px">
            <button v-for="c in CIBLES" :key="c.valeur" type="button" class="btn" :class="{ 'btn-primaire': form.cible === c.valeur }" @click="form.cible = c.valeur"><component :is="c.icone" /> {{ c.libelle }}</button>
          </div>
        </div>
        <div v-if="form.cible === 'quartier'" class="champ">
          <label>Quartier</label>
          <select v-model="form.quartier_id" class="input"><option value="">Choisir…</option><option v-for="q in refs.quartiers" :key="q.id" :value="q.id">{{ q.nom }}</option></select>
          <span v-if="erreurs.quartier_id" class="erreur">{{ erreurs.quartier_id }}</span>
        </div>
        <div v-if="form.cible === 'contribuable'" class="champ" style="position:relative">
          <label>Contribuable</label>
          <div v-if="contribuable" class="ligne-entre carte carte-corps" style="padding:8px 12px">
            <span><User :size="14" style="vertical-align:-2px" /> {{ contribuable.nom }} <span v-if="contribuable.telephone" class="muet">· {{ telephone(contribuable.telephone) }}</span></span>
            <button class="btn btn-fantome btn-xs btn-icone" aria-label="Retirer" @click="contribuable = null"><X /></button>
          </div>
          <template v-else>
            <input v-model="recherche" class="input" placeholder="Rechercher par nom ou téléphone…" />
            <div v-if="resultats.length" class="carte" style="position:absolute;top:100%;left:0;right:0;z-index:20;margin-top:4px;max-height:260px;overflow:auto">
              <button v-for="c in resultats" :key="c.id" class="btn btn-fantome btn-bloc" style="justify-content:flex-start" @click="contribuable = { id: c.id, nom: c.nom, telephone: c.telephone }; recherche = ''">
                {{ c.nom }} <span class="muet">· {{ telephone(c.telephone) }}</span>
              </button>
            </div>
          </template>
        </div>
        <div class="champ">
          <label>Type</label>
          <select v-model="form.type" class="input"><option v-for="(l, k) in TYPES" :key="k" :value="k">{{ l }}</option></select>
        </div>
        <div class="ligne" style="flex-wrap:wrap;gap:6px">
          <span class="petit muet">Modèles :</span>
          <button v-for="m in MODELES" :key="m.titre" class="btn btn-xs" @click="Object.assign(form, m)">{{ m.titre }}</button>
        </div>
        <div class="champ">
          <label>Titre</label>
          <input v-model="form.titre" class="input" maxlength="150" />
          <span v-if="erreurs.titre" class="erreur">{{ erreurs.titre }}</span>
        </div>
        <div class="champ">
          <label>Message</label>
          <textarea v-model="form.message" class="input" rows="5" maxlength="1000" />
          <span class="aide">{{ form.message.length }} / 1000 caractères</span>
          <span v-if="erreurs.message" class="erreur">{{ erreurs.message }}</span>
        </div>
        <label class="ligne" style="gap:10px">
          <span class="interrupteur"><input v-model="form.sms" type="checkbox" /><span /></span>
          <span><Smartphone :size="14" style="vertical-align:-2px" /> Envoyer aussi par SMS <span class="petit muet">({{ Math.ceil(longueurSms / 160) }} SMS par destinataire, ayant accepté les SMS)</span></span>
        </label>
        <div v-if="form.titre || form.message" class="carte carte-corps" style="background:var(--surface-2)">
          <div class="petit muet mb-8">Aperçu dans l’application</div>
          <div class="gras">{{ form.titre || 'Titre' }}</div>
          <div class="petit" style="white-space:pre-line">{{ form.message }}</div>
        </div>
        <button class="btn btn-primaire" :disabled="!pret || envoi" @click="envoyer"><Send /> Envoyer</button>
      </div>

      <div class="carte" :style="auth.peut('notifications') ? '' : 'grid-column:1/-1'">
        <div class="carte-entete"><h3>Historique des diffusions</h3></div>
        <div v-for="n in historique.lignes.value" :key="n.id" style="padding:14px 18px;border-bottom:1px solid var(--bord)">
          <div class="ligne-entre">
            <strong>{{ n.titre }}</strong>
            <span class="petit muet nowrap">{{ dateHeure(n.created_at) }}</span>
          </div>
          <p class="petit" style="margin:4px 0 8px;white-space:pre-line">{{ n.message }}</p>
          <div class="ligne petit muet" style="flex-wrap:wrap;gap:12px">
            <span class="badge badge-bleu">{{ libelleCible(n) }}</span>
            <span><Users :size="13" style="vertical-align:-2px" /> {{ nombre(n.nb_destinataires) }} destinataire(s)</span>
            <span v-if="n.nb_sms"><MessageSquare :size="13" style="vertical-align:-2px" /> {{ nombre(n.nb_sms) }} SMS</span>
            <span v-if="n.par">par {{ n.par }}</span>
          </div>
        </div>
        <EmptyState v-if="!historique.chargement.value && !historique.lignes.value.length" titre="Aucune notification envoyée" />
        <PaginationBar :meta="historique.meta.value" @page="historique.allerPage" />
      </div>
    </div>
  </div>
</template>
