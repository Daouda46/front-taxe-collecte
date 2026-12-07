<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Plus, Pencil, Trash2, MapPin, Eye, EyeOff, Map as IconeCarte, LayoutGrid } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { fcfa, compact, date, pourcentage } from '@/utils/format'
import { icone, SVG } from '@/composables/carte'
import type { ContexteCarte } from '@/composables/carte'
import type { LayerGroup } from 'leaflet'
import type { Projet, Saisie, StatutProjet } from '@/types/api'
import StatutBadge from '@/components/ui/StatutBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import CommuneMap from '@/components/map/CommuneMap.vue'
import PositionPicker from '@/components/map/PositionPicker.vue'

const auth = useAuthStore()
const ui = useUiStore()
const refs = useReferentielsStore()
const projets = ref<Projet[]>([])
const statuts = ref<StatutProjet[]>([])
const chargement = ref(true)
const vue = ref('cartes')
const filtreStatut = ref('')

async function charger() {
  chargement.value = true
  try {
    const r = await adminApi.projets()
    projets.value = r.data
    statuts.value = r.statuts
    dessiner()
  } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}
onMounted(() => { refs.charger(); charger() })

const affiches = computed(() => projets.value.filter((p) => !filtreStatut.value || p.statut === filtreStatut.value))
const totaux = computed(() => ({
  budget: projets.value.reduce((s, p) => s + p.budget, 0),
  taxes: projets.value.reduce((s, p) => s + p.budget * p.part_taxes, 0),
}))

// Carte des projets
let ctx: ContexteCarte | null = null
let groupe: LayerGroup | null = null
function surPret(c: ContexteCarte) { ctx = c; groupe = null; dessiner() }
function dessiner() {
  if (!ctx) return
  groupe?.remove()
  const g = ctx.L.layerGroup().addTo(ctx.carte)
  groupe = g
  for (const p of affiches.value) {
    if (!p.lat || !p.lng) continue
    ctx.L.marker([p.lat, p.lng], { icon: icone(`<div class="marqueur-projet">${SVG.projet}</div>`) })
      .bindPopup(`<div class="popup-titre">${p.titre}</div><div class="popup-ligne">${p.statut} · ${Math.round(p.avancement * 100)} %</div><div class="popup-ligne">Budget ${fcfa(p.budget)}</div>`)
      .addTo(g)
  }
}

// Formulaire
interface FormProjet {
  id?: number
  titre: string
  description: string | null
  quartier_id: number | ''
  lat: number | ''
  lng: number | ''
  budget: number | string
  avancement: number
  part_taxes: number
  statut: StatutProjet
  icone: string | null
  date_debut: string
  date_fin_prevue: string
  publie: boolean
}
const form = ref<FormProjet | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
function nouveau() {
  erreurs.value = {}
  form.value = { titre: '', description: '', quartier_id: '', lat: '', lng: '', budget: 0, avancement: 0, part_taxes: 0.5, statut: 'Démarrage', icone: '', date_debut: '', date_fin_prevue: '', publie: true }
}
function editer(p: Projet) {
  erreurs.value = {}
  form.value = { id: p.id, titre: p.titre, description: p.description, budget: p.budget, avancement: p.avancement, part_taxes: p.part_taxes, statut: p.statut, icone: p.icone, publie: p.publie, quartier_id: p.quartier_id || '', lat: p.lat || '', lng: p.lng || '', date_debut: p.date_debut || '', date_fin_prevue: p.date_fin_prevue || '' }
}
async function enregistrer() {
  const f = form.value
  if (!f) return
  envoi.value = true
  erreurs.value = {}
  const { id, ...reste } = f
  const d: Saisie = { ...reste }
  for (const k of ['quartier_id', 'lat', 'lng', 'date_debut', 'date_fin_prevue', 'icone']) if (d[k] === '') d[k] = null
  d.budget = Number(f.budget)
  d.avancement = Number(f.avancement)
  d.part_taxes = Number(f.part_taxes)
  try {
    if (id) await adminApi.modifierProjet(id, d)
    else await adminApi.creerProjet(d)
    ui.succes(id ? 'Projet mis à jour.' : 'Projet créé.')
    form.value = null
    charger()
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function supprimer(p: Projet) {
  if (!(await ui.confirmer({ titre: 'Supprimer ce projet ?', message: `« ${p.titre} » ne sera plus visible dans l’application.`, bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimerProjet(p.id); ui.succes('Projet supprimé.'); charger() } catch (e) { ui.erreur(messageErreur(e)) }
}
async function basculerPublication(p: Projet) {
  try { await adminApi.modifierProjet(p.id, { publie: !p.publie }); p.publie = !p.publie; ui.succes(p.publie ? 'Projet publié dans l’application.' : 'Projet masqué.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Projets communaux</h1>
        <p class="sous-titre">Montrez aux contribuables ce que financent leurs taxes : {{ fcfa(totaux.budget) }} de projets, dont {{ fcfa(totaux.taxes) }} issus des taxes.</p>
      </div>
      <div class="page-actions">
        <div class="segments">
          <button :class="{ actif: vue === 'cartes' }" @click="vue = 'cartes'"><LayoutGrid :size="15" /> Liste</button>
          <button :class="{ actif: vue === 'carte' }" @click="vue = 'carte'"><IconeCarte :size="15" /> Carte</button>
        </div>
        <button v-if="auth.peut('projets')" class="btn btn-primaire" @click="nouveau"><Plus /> Nouveau projet</button>
      </div>
    </div>

    <div class="segments mb-16">
      <button :class="{ actif: !filtreStatut }" @click="filtreStatut = ''; dessiner()">Tous <span class="compte">{{ projets.length }}</span></button>
      <button v-for="s in statuts" :key="s" :class="{ actif: filtreStatut === s }" @click="filtreStatut = s; dessiner()">{{ s }} <span class="compte">{{ projets.filter((p) => p.statut === s).length }}</span></button>
    </div>

    <div v-if="vue === 'carte'" class="carte mb-16" style="overflow:hidden">
      <CommuneMap hauteur="560px" @pret="surPret" />
    </div>

    <template v-if="vue === 'cartes'">
      <LignesSquelette v-if="chargement && !projets.length" />
      <div v-else class="grille g-3">
        <div v-for="p in affiches" :key="p.id" class="carte" style="display:flex;flex-direction:column">
          <div class="carte-corps flex-1 pile" style="gap:10px">
            <div class="ligne-entre"><StatutBadge type="projet" :valeur="p.statut" /><span class="badge" :class="p.publie ? 'badge-vert' : 'badge-gris'">{{ p.publie ? 'Publié' : 'Brouillon' }}</span></div>
            <h3>{{ p.titre }}</h3>
            <p class="petit muet">{{ p.description }}</p>
            <div>
              <div class="ligne-entre petit"><span>Avancement</span><strong>{{ pourcentage(p.avancement) }}</strong></div>
              <div class="barre mt-8"><span :style="{ width: p.avancement * 100 + '%' }" /></div>
            </div>
            <dl class="definitions petit">
              <dt>Budget</dt><dd>{{ fcfa(p.budget) }}</dd>
              <dt>Part des taxes</dt><dd>{{ pourcentage(p.part_taxes) }} ({{ compact(p.budget * p.part_taxes) }} FCFA)</dd>
              <dt>Quartier</dt><dd>{{ p.quartier?.nom || 'Toute la commune' }}</dd>
              <dt>Calendrier</dt><dd>{{ p.date_debut ? date(p.date_debut) : '—' }} → {{ p.date_fin_prevue ? date(p.date_fin_prevue) : '—' }}</dd>
            </dl>
          </div>
          <div class="carte-pied ligne" style="flex-wrap:wrap">
            <RouterLink v-if="p.lat" class="btn btn-xs" :to="{ name: 'carte', query: { lat: p.lat, lng: p.lng, couche: 'projets' } }"><MapPin /> Localiser</RouterLink>
            <span class="flex-1" />
            <template v-if="auth.peut('projets')">
              <button class="btn btn-xs btn-icone" :title="p.publie ? 'Masquer' : 'Publier'" @click="basculerPublication(p)"><EyeOff v-if="p.publie" /><Eye v-else /></button>
              <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(p)"><Pencil /></button>
              <button class="btn btn-xs btn-icone btn-danger" title="Supprimer" @click="supprimer(p)"><Trash2 /></button>
            </template>
          </div>
        </div>
      </div>
      <EmptyState v-if="!chargement && !affiches.length" titre="Aucun projet" message="Créez un projet pour informer les contribuables de l’usage de leurs taxes." />
    </template>

    <BaseModal v-if="form" :titre="form.id ? 'Modifier le projet' : 'Nouveau projet'" taille="large" @fermer="form = null">
      <div class="form-grille">
        <div class="champ plein"><label>Titre</label><input v-model="form.titre" class="input" maxlength="150" /><span v-if="erreurs.titre" class="erreur">{{ erreurs.titre }}</span></div>
        <div class="champ plein"><label>Description</label><textarea v-model="form.description" class="input" rows="3" /></div>
        <div class="champ"><label>Statut</label><select v-model="form.statut" class="input"><option v-for="s in statuts" :key="s">{{ s }}</option></select></div>
        <div class="champ"><label>Quartier</label><select v-model="form.quartier_id" class="input"><option value="">Toute la commune</option><option v-for="q in refs.quartiers" :key="q.id" :value="q.id">{{ q.nom }}</option></select></div>
        <div class="champ"><label>Budget (FCFA)</label><input v-model="form.budget" type="number" min="0" class="input" /><span v-if="erreurs.budget" class="erreur">{{ erreurs.budget }}</span></div>
        <div class="champ"><label>Part financée par les taxes : {{ Math.round(form.part_taxes * 100) }} %</label><input v-model.number="form.part_taxes" type="range" min="0" max="1" step="0.05" /></div>
        <div class="champ"><label>Avancement : {{ Math.round(form.avancement * 100) }} %</label><input v-model.number="form.avancement" type="range" min="0" max="1" step="0.05" /></div>
        <div class="champ"><label class="case" style="margin-top:22px"><input v-model="form.publie" type="checkbox" /> Visible dans l’application des contribuables</label></div>
        <div class="champ"><label>Début</label><input v-model="form.date_debut" type="date" class="input" /></div>
        <div class="champ"><label>Fin prévue</label><input v-model="form.date_fin_prevue" type="date" class="input" /><span v-if="erreurs.date_fin_prevue" class="erreur">{{ erreurs.date_fin_prevue }}</span></div>
        <div class="champ plein">
          <label>Emplacement (cliquez sur la carte de la commune)</label>
          <PositionPicker v-model:lat="form.lat" v-model:lng="form.lng" hauteur="280px" />
          <span class="aide">{{ form.lat ? `${form.lat}, ${form.lng}` : 'Aucun emplacement : le projet ne sera pas affiché sur la carte.' }}</span>
        </div>
      </div>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.titre" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
