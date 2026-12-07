<script setup lang="ts">
import { computed } from 'vue'
import { STATUTS_ETABLISSEMENT, STATUTS_PAIEMENT, VERSEMENTS, STATUTS_RECLAMATION, STATUTS_SIGNALEMENT, STATUTS_PROJET } from '@/utils/format'

import type { StyleStatut } from '@/utils/format'

type TypeStatut = 'etablissement' | 'paiement' | 'versement' | 'reclamation' | 'signalement' | 'projet'
const props = withDefaults(defineProps<{ valeur?: string | null; type?: TypeStatut; libelle?: string }>(), { type: 'etablissement' })
const tables: Record<TypeStatut, Record<string, StyleStatut>> = {
  etablissement: STATUTS_ETABLISSEMENT, paiement: STATUTS_PAIEMENT, versement: VERSEMENTS,
  reclamation: STATUTS_RECLAMATION, signalement: STATUTS_SIGNALEMENT, projet: STATUTS_PROJET,
}
const s = computed<StyleStatut>(() => tables[props.type][props.valeur ?? ''] || { couleur: '#64748b', fond: '#e2e8f0' })
</script>

<template>
  <span class="badge" :style="{ background: s.fond, color: s.couleur }">
    <span class="point" />{{ libelle || s.libelle || valeur }}
  </span>
</template>
