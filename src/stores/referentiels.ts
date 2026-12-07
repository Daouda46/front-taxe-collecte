import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { adminApi } from '@/api'
import type { Referentiels } from '@/types/api'

/** Référentiels de la mairie (commune, quartiers, marchés, taxes, catégories, activités), chargés une fois. */
export const useReferentielsStore = defineStore('referentiels', () => {
  const donnees = ref<Referentiels | null>(null)
  const chargement = ref<Promise<Referentiels> | null>(null)

  const commune = computed(() => donnees.value?.commune ?? null)
  const quartiers = computed(() => donnees.value?.quartiers || [])
  const marches = computed(() => donnees.value?.marches || [])
  const taxes = computed(() => donnees.value?.taxes || [])
  const categories = computed(() => donnees.value?.categories || [])
  const activites = computed(() => donnees.value?.activites || [])
  const frequences = computed(() => donnees.value?.frequences || [])

  async function charger(forcer = false): Promise<Referentiels> {
    if (donnees.value && !forcer) return donnees.value
    if (!chargement.value || forcer) {
      chargement.value = adminApi.referentiels().then((d) => {
        donnees.value = d
        return d
      }).finally(() => {
        chargement.value = null
      })
    }
    return chargement.value
  }

  function vider() {
    donnees.value = null
  }

  return { donnees, commune, quartiers, marches, taxes, categories, activites, frequences, charger, vider }
})
