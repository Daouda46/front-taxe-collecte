<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Landmark, MapPinned, Store, Coins, Shapes, Briefcase, Upload } from '@lucide/vue'
import { useReferentielsStore } from '@/stores/referentiels'
import OngletCommune from './OngletCommune.vue'
import OngletQuartiers from './OngletQuartiers.vue'
import OngletMarches from './OngletMarches.vue'
import OngletTaxes from './OngletTaxes.vue'
import OngletCategories from './OngletCategories.vue'
import OngletActivites from './OngletActivites.vue'
import OngletImport from './OngletImport.vue'

const route = useRoute()
const router = useRouter()
const refs = useReferentielsStore()
refs.charger(true)

const ONGLETS = [
  { cle: 'commune', libelle: 'Commune', icone: Landmark, composant: OngletCommune },
  { cle: 'quartiers', libelle: 'Quartiers', icone: MapPinned, composant: OngletQuartiers },
  { cle: 'marches', libelle: 'Marchés', icone: Store, composant: OngletMarches },
  { cle: 'taxes', libelle: 'Taxes et tarifs', icone: Coins, composant: OngletTaxes },
  { cle: 'categories', libelle: 'Catégories', icone: Shapes, composant: OngletCategories },
  { cle: 'activites', libelle: 'Activités', icone: Briefcase, composant: OngletActivites },
  { cle: 'import', libelle: 'Import', icone: Upload, composant: OngletImport },
]
const onglet = ref<string>(ONGLETS.find((o) => o.cle === route.query.onglet)?.cle ?? 'commune')
watch(onglet, (o) => router.replace({ query: { onglet: o } }))
const ongletActif = computed(() => (ONGLETS.find((o) => o.cle === onglet.value) ?? ONGLETS[0]).composant)
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div>
        <h1>Paramétrage</h1>
        <p class="sous-titre">Référentiels de la mairie utilisés par le site, l’application des contribuables et l’application des agents.</p>
      </div>
    </div>
    <div class="carte">
      <div class="onglets">
        <button v-for="o in ONGLETS" :key="o.cle" :class="{ actif: onglet === o.cle }" @click="onglet = o.cle"><component :is="o.icone" /> {{ o.libelle }}</button>
      </div>
      <div v-if="!refs.donnees" class="carte-corps"><div class="squelette" style="height:300px" /></div>
      <KeepAlive v-else>
        <component :is="ongletActif" :key="onglet" />
      </KeepAlive>
    </div>
  </div>
</template>
