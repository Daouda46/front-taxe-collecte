<script setup lang="ts">
import { ref } from 'vue'
import { Save } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import CommuneMap from '@/components/map/CommuneMap.vue'
import type { Commune } from '@/types/api'

const ui = useUiStore()
const refs = useReferentielsStore()
const c = refs.commune as Commune
const form = ref({
  nom: c.nom, region: c.region, maire: c.maire, receveur: c.receveur,
  taux_penalite: Math.round((c.taux_penalite || 0) * 1000) / 10, delai_penalite_jours: c.delai_penalite_jours,
  frais_a_charge_contribuable: !!c.frais_a_charge_contribuable,
  precision_gps_max_recensement: c.precision_gps_max_recensement, precision_gps_max_trace: c.precision_gps_max_trace,
  telephone_service: c.telephone_service || '', code_ussd: c.code_ussd || '', whatsapp: c.whatsapp || '',
})
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)

async function enregistrer() {
  envoi.value = true
  erreurs.value = {}
  try {
    await adminApi.modifierCommune({ ...form.value, taux_penalite: Number(form.value.taux_penalite) / 100 })
    await refs.charger(true)
    ui.succes('Paramètres de la commune enregistrés.')
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <div class="carte-corps grille g-2-1" style="align-items:start">
    <form class="pile" @submit.prevent="enregistrer">
      <h3>Identité</h3>
      <div class="form-grille">
        <div class="champ"><label>Nom de la commune</label><input v-model="form.nom" class="input" /><span v-if="erreurs.nom" class="erreur">{{ erreurs.nom }}</span></div>
        <div class="champ"><label>Région / district</label><input v-model="form.region" class="input" /></div>
        <div class="champ"><label>Maire</label><input v-model="form.maire" class="input" /></div>
        <div class="champ"><label>Recette municipale (affichée sur les reçus)</label><input v-model="form.receveur" class="input" /></div>
        <div class="champ"><label>Code commune</label><input :value="c.code" class="input mono" disabled /><span class="aide">Préfixe des reçus : {{ c.prefixe_recu }}</span></div>
      </div>

      <h3 class="mt-8">Pénalités et frais</h3>
      <div class="form-grille">
        <div class="champ"><label>Taux de pénalité de retard (%)</label><input v-model="form.taux_penalite" type="number" min="0" max="100" step="0.5" class="input" /><span class="aide">Appliqué à chaque période échue au-delà du délai de grâce.</span><span v-if="erreurs.taux_penalite" class="erreur">{{ erreurs.taux_penalite }}</span></div>
        <div class="champ"><label>Délai de grâce (jours)</label><input v-model.number="form.delai_penalite_jours" type="number" min="0" max="365" class="input" /></div>
        <label class="ligne plein" style="gap:10px">
          <span class="interrupteur"><input v-model="form.frais_a_charge_contribuable" type="checkbox" /><span /></span>
          Les frais des opérateurs mobile money sont à la charge du contribuable
        </label>
      </div>

      <h3 class="mt-8">Précision GPS exigée (mètres)</h3>
      <div class="form-grille">
        <div class="champ"><label>Recensement d’un établissement</label><input v-model.number="form.precision_gps_max_recensement" type="number" min="1" max="500" class="input" /></div>
        <div class="champ"><label>Points de tournée des agents</label><input v-model.number="form.precision_gps_max_trace" type="number" min="1" max="500" class="input" /></div>
      </div>

      <h3 class="mt-8">Contacts affichés aux contribuables</h3>
      <div class="form-grille">
        <div class="champ"><label>Téléphone du service</label><input v-model="form.telephone_service" class="input" /></div>
        <div class="champ"><label>Code USSD</label><input v-model="form.code_ussd" class="input mono" placeholder="*123#" /></div>
        <div class="champ"><label>WhatsApp</label><input v-model="form.whatsapp" class="input" /></div>
      </div>
      <div><button class="btn btn-primaire" :disabled="envoi"><Save /> Enregistrer</button></div>
    </form>
    <div class="pile">
      <div style="border-radius:12px;overflow:hidden;border:1px solid var(--bord)"><CommuneMap hauteur="360px" /></div>
      <p class="petit muet">Territoire de la commune : {{ c.contour?.length }} points. Source : {{ c.source_contour || 'non renseignée' }}.
        Le contour se met à jour par l’import du fichier de paramétrage (onglet « Import »).</p>
    </div>
  </div>
</template>
