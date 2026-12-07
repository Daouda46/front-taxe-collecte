<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { adminApi } from '@/api'
import { erreursChamps, messageErreur } from '@/api/client'
import { useReferentielsStore } from '@/stores/referentiels'
import { useUiStore } from '@/stores/ui'
import { FREQUENCES } from '@/utils/format'
import type { Etablissement, LatLng } from '@/types/api'
import BaseModal from '@/components/ui/BaseModal.vue'
import PositionPicker from '@/components/map/PositionPicker.vue'

/** Création (bureau) ou correction d'un établissement. */
const props = defineProps<{ etablissement?: Etablissement | null }>()
const emit = defineEmits<{ fermer: []; enregistre: [etablissement: Etablissement] }>()
const refs = useReferentielsStore()
const ui = useUiStore()
refs.charger()

const e = props.etablissement
const f = reactive<{
  activite_id: number | ''
  quartier_id: number | ''
  marche_id: number | ''
  emplacement: string
  lat: number | string | null
  lng: number | string | null
  superficie: number | string
  proprietaire_nom: string
  proprietaire_tel: string
}>({
  activite_id: e?.activite?.id || '',
  quartier_id: e?.quartier?.id || '',
  marche_id: e?.marche?.id || '',
  emplacement: e?.emplacement || '',
  lat: e?.position?.lat || null,
  lng: e?.position?.lng || null,
  superficie: e?.superficie ?? 4,
  proprietaire_nom: e?.proprietaire?.nom || '',
  proprietaire_tel: e?.proprietaire?.telephone || '',
})
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)

const activitesParCategorie = computed(() => refs.categories.filter((c) => c.actif).map((c) => ({
  ...c, activites: refs.activites.filter((a) => a.categorie_id === c.id && a.actif),
})).filter((c) => c.activites.length))
const categorie = computed(() => refs.categories.find((c) => c.id === refs.activites.find((a) => a.id === f.activite_id)?.categorie_id))
const marches = computed(() => refs.marches.filter((m) => !f.quartier_id || m.quartier_id === f.quartier_id))

watch(() => f.marche_id, (id) => {
  const m = refs.marches.find((x) => x.id === id)
  if (m) { f.quartier_id = m.quartier_id; if (!f.lat) { f.lat = m.lat; f.lng = m.lng } }
})

/** Propose le quartier qui contient le point placé sur la carte. */
watch(() => [f.lat, f.lng], ([lat, lng]) => {
  if (!lat || f.marche_id) return
  const q = refs.quartiers.find((x) => dans(Number(lat), Number(lng), x.contour))
  if (q) f.quartier_id = q.id
})
function dans(lat: number, lng: number, poly: LatLng[] = []): boolean {
  let r = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i]; const [yj, xj] = poly[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) r = !r
  }
  return r
}

async function enregistrer() {
  envoi.value = true; erreurs.value = {}
  try {
    const d = { ...f, marche_id: f.marche_id || null }
    const r = e ? await adminApi.modifierEtablissement(e.id, d) : await adminApi.creerEtablissement(d)
    ui.succes(e ? 'Établissement mis à jour.' : `Établissement ${r.data.code} créé.`)
    emit('enregistre', r.data)
  } catch (err) { erreurs.value = erreursChamps(err); ui.erreur(messageErreur(err)) } finally { envoi.value = false }
}
</script>

<template>
  <BaseModal :titre="e ? `Modifier ${e.code}` : 'Nouvel établissement'" :sous-titre="e ? '' : 'Saisi par le bureau : validé d’office, code de plaque attribué automatiquement.'" taille="xl" @fermer="emit('fermer')">
    <div class="grille g-2" style="gap: 20px">
      <div class="form-grille" style="align-content: start">
        <div class="champ plein">
          <label>Activité *</label>
          <select v-model="f.activite_id" class="input" :class="{ invalide: erreurs.activite_id }">
            <option value="" disabled>Choisir l’activité…</option>
            <optgroup v-for="c in activitesParCategorie" :key="c.id" :label="c.libelle">
              <option v-for="a in c.activites" :key="a.id" :value="a.id">{{ a.libelle }}</option>
            </optgroup>
          </select>
          <span v-if="erreurs.activite_id" class="erreur">{{ erreurs.activite_id }}</span>
          <span v-else class="aide">Le nom de l’établissement est celui de l’activité.</span>
        </div>
        <div class="champ">
          <label>Quartier *</label>
          <select v-model="f.quartier_id" class="input" :class="{ invalide: erreurs.quartier_id }">
            <option value="" disabled>Choisir…</option>
            <option v-for="q in refs.quartiers" :key="q.id" :value="q.id">{{ q.nom }}</option>
          </select>
        </div>
        <div class="champ">
          <label>Marché</label>
          <select v-model="f.marche_id" class="input">
            <option value="">Hors marché</option>
            <option v-for="m in marches" :key="m.id" :value="m.id">{{ m.nom }}</option>
          </select>
        </div>
        <div class="champ plein">
          <label>Emplacement</label>
          <input v-model="f.emplacement" class="input" placeholder="Allée 3, place 12 – face à la pharmacie…" />
        </div>
        <div class="champ">
          <label>Propriétaire *</label>
          <input v-model="f.proprietaire_nom" class="input" :class="{ invalide: erreurs.proprietaire_nom }" placeholder="Nom et prénoms" />
        </div>
        <div class="champ">
          <label>Téléphone *</label>
          <input v-model="f.proprietaire_tel" class="input" :class="{ invalide: erreurs.proprietaire_tel }" placeholder="07 07 07 07 07" inputmode="tel" />
        </div>
        <div class="champ">
          <label>Superficie (m²)</label>
          <input v-model.number="f.superficie" type="number" min="0" step="0.5" class="input" />
        </div>
        <div v-if="!e && categorie" class="champ plein">
          <label>Taxes appliquées par défaut</label>
          <div class="ligne" style="flex-wrap: wrap">
            <span v-for="t in categorie.taxes" :key="t.taxe_id" class="badge badge-vert">{{ t.code }} · {{ FREQUENCES[t.frequence_defaut] }}</span>
            <span v-if="!categorie.taxes.length" class="muet petit">Aucune taxe par défaut pour cette catégorie.</span>
          </div>
          <span class="aide">Modifiables ensuite depuis la fiche (exonération, fréquence, ajout).</span>
        </div>
      </div>
      <div class="champ">
        <label>Position sur la carte *</label>
        <PositionPicker v-model:lat="f.lat" v-model:lng="f.lng" hauteur="360px" />
        <span v-if="erreurs.lat" class="erreur">{{ erreurs.lat }}</span>
      </div>
    </div>
    <template #pied>
      <button class="btn" @click="emit('fermer')">Annuler</button>
      <button class="btn btn-primaire" :disabled="envoi || !f.activite_id || !f.quartier_id || !f.lat || !f.proprietaire_nom || !f.proprietaire_tel" @click="enregistrer">
        {{ envoi ? 'Enregistrement…' : e ? 'Enregistrer' : 'Créer l’établissement' }}
      </button>
    </template>
  </BaseModal>
</template>
