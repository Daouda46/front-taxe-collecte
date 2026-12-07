<script setup lang="ts">
import { computed } from 'vue'
import { OPERATEURS } from '@/utils/format'
import type { Operateur } from '@/types/api'

const props = defineProps<{ valeur?: Operateur | string | null }>()
const o = computed(() => OPERATEURS[props.valeur as Operateur] || { libelle: props.valeur || '—', couleur: '#64748b' })
</script>

<template>
  <span class="nowrap" style="display: inline-flex; align-items: center; gap: 7px">
    <span :style="{ width: '10px', height: '10px', borderRadius: '3px', background: o.couleur, display: 'inline-block' }" />
    {{ o.libelle }}
  </span>
</template>
