import { reactive, ref, watch, type Ref, type UnwrapNestedRefs } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { messageErreur } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import type { Filtres, MetaPagination } from '@/types/api'

export type ValeurFiltre = string | number

export interface Liste<T, M, F extends Record<string, ValeurFiltre>> {
  filtres: UnwrapNestedRefs<F>
  page: Ref<number>
  lignes: Ref<T[]>
  meta: Ref<(MetaPagination & M) | null>
  chargement: Ref<boolean>
  charger: () => Promise<void>
  allerPage: (p: number) => void
  reinitialiser: () => void
}

/**
 * Liste paginée et filtrée, synchronisée avec l'URL (les filtres survivent au rechargement
 * et au retour arrière). `chargeur(params)` renvoie { data, meta }.
 */
export function useListe<T, M = object, F extends Record<string, ValeurFiltre> = Record<string, ValeurFiltre>>(
  chargeur: (params: Filtres) => Promise<{ data: T[]; meta: MetaPagination & M }>,
  filtresInitiaux: F = {} as F,
  { synchroUrl = true }: { synchroUrl?: boolean } = {},
): Liste<T, M, F> {
  const route = useRoute()
  const router = useRouter()
  const ui = useUiStore()

  const lireUrl = (): F => Object.fromEntries(Object.keys(filtresInitiaux).map((k) => {
    const brut = route.query[k]
    const v = Array.isArray(brut) ? brut[0] : brut
    if (v === undefined) return [k, filtresInitiaux[k]]
    return [k, typeof filtresInitiaux[k] === 'number' || /_id$/.test(k) ? (v === '' || v === null ? '' : Number(v)) : (v ?? '')]
  })) as F

  const filtres = reactive(synchroUrl ? lireUrl() : { ...filtresInitiaux })
  const page = ref(Number(route.query.page) || 1)
  const lignes = ref<T[]>([]) as Ref<T[]>
  const meta = ref<(MetaPagination & M) | null>(null) as Ref<(MetaPagination & M) | null>
  const chargement = ref(false)
  let jeton = 0
  let delai: ReturnType<typeof setTimeout> | undefined

  async function charger(): Promise<void> {
    const n = ++jeton
    chargement.value = true
    try {
      const r = await chargeur({ ...(filtres as Filtres), page: page.value })
      if (n !== jeton) return
      lignes.value = r.data
      meta.value = r.meta
    } catch (e) {
      if (n === jeton) ui.erreur(messageErreur(e))
    } finally {
      if (n === jeton) chargement.value = false
    }
  }

  function majUrl() {
    if (!synchroUrl) return
    const q = Object.fromEntries(Object.entries({ ...(filtres as Filtres), page: page.value > 1 ? page.value : '' })
      .filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([k, v]) => [k, String(v)]))
    router.replace({ query: q })
  }

  watch(filtres, () => {
    clearTimeout(delai)
    delai = setTimeout(() => { page.value = 1; majUrl(); charger() }, 250)
  }, { deep: true })

  function allerPage(p: number): void {
    page.value = p
    majUrl()
    charger()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function reinitialiser() {
    Object.assign(filtres, filtresInitiaux)
  }

  charger()
  return { filtres, page, lignes, meta, chargement, charger, allerPage, reinitialiser }
}
