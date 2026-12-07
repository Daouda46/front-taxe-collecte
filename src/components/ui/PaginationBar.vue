<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { nombre } from '@/utils/format'
import type { MetaPagination } from '@/types/api'

const props = defineProps<{ meta?: MetaPagination | null }>()
const emit = defineEmits<{ page: [page: number] }>()
const pages = computed(() => {
  const m = props.meta
  if (!m || m.pages <= 1) return []
  const res = new Set([1, m.pages, m.page - 1, m.page, m.page + 1])
  return [...res].filter((p) => p >= 1 && p <= m.pages).sort((a, b) => a - b)
})
const debut = computed(() => (props.meta ? (props.meta.page - 1) * props.meta.par_page + 1 : 0))
const fin = computed(() => (props.meta ? Math.min(props.meta.page * props.meta.par_page, props.meta.total) : 0))
</script>

<template>
  <div v-if="meta && meta.total > 0" class="pagination">
    <span>{{ nombre(debut) }}–{{ nombre(fin) }} sur {{ nombre(meta.total) }}</span>
    <div v-if="meta.pages > 1" class="pages">
      <button :disabled="meta.page <= 1" aria-label="Page précédente" @click="emit('page', meta.page - 1)"><ChevronLeft :size="16" /></button>
      <template v-for="(p, i) in pages" :key="p">
        <span v-if="i > 0 && p - pages[i - 1] > 1" class="muet" style="padding: 6px 2px">…</span>
        <button :class="{ actif: p === meta.page }" @click="emit('page', p)">{{ p }}</button>
      </template>
      <button :disabled="meta.page >= meta.pages" aria-label="Page suivante" @click="emit('page', meta.page + 1)"><ChevronRight :size="16" /></button>
    </div>
  </div>
</template>
