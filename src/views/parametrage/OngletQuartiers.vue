<script setup lang="ts">
import { computed, ref } from 'vue'
import { Plus, Pencil, Trash2, Search } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { nombre } from '@/utils/format'
import BaseModal from '@/components/ui/BaseModal.vue'
import PolygonEditor from '@/components/map/PolygonEditor.vue'
import CommuneMap from '@/components/map/CommuneMap.vue'
import type { LayerGroup } from 'leaflet'
import type { ContexteCarte } from '@/composables/carte'
import type { LatLng, Quartier } from '@/types/api'

interface FormQuartier { id?: number; code: string; nom: string; contour: LatLng[]; source: string }

const ui = useUiStore()
const refs = useReferentielsStore()
const q = ref('')
const liste = computed(() => refs.quartiers.filter((x) => !q.value || x.nom.toLowerCase().includes(q.value.toLowerCase())))

let ctx: ContexteCarte | null = null
let couche: LayerGroup | null = null
function surPret(c: ContexteCarte) { ctx = c; dessiner() }
function dessiner() {
  const c = ctx
  if (!c) return
  couche?.remove()
  const groupe = c.L.layerGroup().addTo(c.carte)
  couche = groupe
  for (const x of refs.quartiers) {
    if (!x.contour?.length) continue
    c.L.polygon(x.contour, { color: '#0b5d3b', weight: 1.5, fillOpacity: 0.12 })
      .bindTooltip(x.nom, { permanent: true, direction: 'center', className: 'etiquette-quartier' })
      .on('click', () => editer(x)).addTo(groupe)
  }
}
function survoler(x: Quartier) { if (ctx && x.contour?.length) ctx.carte.flyToBounds(ctx.L.latLngBounds(x.contour), { padding: [40, 40], duration: 0.4 }) }

const form = ref<FormQuartier | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
function nouveau() { erreurs.value = {}; form.value = { code: '', nom: '', contour: [], source: 'Tracé manuel (site du bureau)' } }
function editer(x: Quartier) { erreurs.value = {}; form.value = { id: x.id, code: x.code, nom: x.nom, contour: x.contour.map((p): LatLng => [p[0], p[1]]), source: x.source || '' } }
const autres = computed(() => refs.quartiers.filter((x) => x.id !== form.value?.id))

async function enregistrer() {
  if (!form.value) return
  if (form.value.contour.length < 3) return ui.erreur('Tracez au moins 3 points.')
  envoi.value = true
  erreurs.value = {}
  const d = { ...form.value, code: form.value.code || slug(form.value.nom) }
  try {
    if (d.id) await adminApi.modifier('quartiers', d.id, d)
    else await adminApi.creer('quartiers', d)
    await refs.charger(true)
    dessiner()
    ui.succes('Quartier enregistré.')
    form.value = null
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function supprimer(x: Quartier) {
  if (!(await ui.confirmer({ titre: `Supprimer « ${x.nom} » ?`, message: 'Impossible si des établissements ou des marchés y sont rattachés.', bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimer('quartiers', x.id); await refs.charger(true); dessiner(); ui.succes('Quartier supprimé.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div class="grille g-1-2" style="gap:0">
    <div style="border-right:1px solid var(--bord)">
      <div class="filtres">
        <div class="recherche"><Search /><input v-model="q" class="input" placeholder="Rechercher un quartier…" /></div>
        <button class="btn btn-primaire btn-s" @click="nouveau"><Plus /> Ajouter</button>
      </div>
      <div style="max-height:560px;overflow:auto">
        <div v-for="x in liste" :key="x.id" class="ligne-entre" style="padding:10px 18px;border-bottom:1px solid var(--bord)" @mouseenter="survoler(x)">
          <div><div class="gras">{{ x.nom }}</div><div class="sous-ligne"><span class="mono">{{ x.code }}</span> · {{ nombre(x.nb_etablissements) }} établ. · {{ nombre(x.nb_marches) }} marché(s)</div></div>
          <div class="ligne" style="gap:4px">
            <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(x)"><Pencil /></button>
            <button class="btn btn-xs btn-icone btn-danger" title="Supprimer" :disabled="x.nb_etablissements > 0 || x.nb_marches > 0" @click="supprimer(x)"><Trash2 /></button>
          </div>
        </div>
      </div>
    </div>
    <CommuneMap hauteur="620px" @pret="surPret" />

    <BaseModal v-if="form" :titre="form.id ? `Modifier ${form.nom}` : 'Nouveau quartier'" taille="xl" @fermer="form = null">
      <div class="form-grille mb-16">
        <div class="champ"><label>Nom</label><input v-model="form.nom" class="input" /><span v-if="erreurs.nom" class="erreur">{{ erreurs.nom }}</span></div>
        <div class="champ"><label>Code (minuscules, tirets)</label><input v-model="form.code" class="input mono" :placeholder="slug(form.nom || '')" /><span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span></div>
      </div>
      <PolygonEditor v-model="form.contour" :autres="autres" hauteur="440px" />
      <span v-if="erreurs.contour" class="erreur">{{ erreurs.contour }}</span>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.nom" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
