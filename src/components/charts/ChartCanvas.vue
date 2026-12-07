<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Chart, registerables, type ChartData, type ChartOptions, type ChartType, type TooltipItem } from 'chart.js'
import { compact, nombre } from '@/utils/format'

Chart.register(...registerables)
Chart.defaults.font.family = "'Inter', 'Segoe UI', system-ui, sans-serif"
Chart.defaults.color = '#4b5b54'
Chart.defaults.plugins.legend.labels.usePointStyle = true
Chart.defaults.plugins.legend.labels.boxWidth = 8
Chart.defaults.plugins.tooltip.backgroundColor = '#06311f'
Chart.defaults.plugins.tooltip.padding = 10
Chart.defaults.plugins.tooltip.cornerRadius = 8

/** Graphique Chart.js réactif. `fcfa` formate les axes et infobulles en FCFA. */
const props = withDefaults(defineProps<{
  type?: ChartType
  data: ChartData
  options?: Record<string, unknown>
  hauteur?: string
  fcfa?: boolean
}>(), { type: 'bar', options: () => ({}), hauteur: '280px', fcfa: false })
const canvas = ref<HTMLCanvasElement | null>(null)
const graphique = shallowRef<Chart | null>(null)

type Objet = Record<string, unknown>

function options(): ChartOptions {
  const circulaire = ['doughnut', 'pie'].includes(props.type)
  const base = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: circulaire ? 'nearest' : 'index', intersect: circulaire },
    plugins: {
      legend: { display: circulaire || (props.data.datasets?.length || 0) > 1, position: circulaire ? 'right' : 'top', align: 'end' },
      tooltip: {
        callbacks: props.fcfa ? { label: (c: TooltipItem<ChartType>) => ` ${c.dataset.label || c.label} : ${nombre(typeof c.parsed === 'object' && c.parsed !== null ? (c.parsed as { y?: number }).y : (c.parsed as number))} FCFA` } : {},
      },
    },
    scales: circulaire ? {} : {
      x: { grid: { display: false }, border: { display: false } },
      y: { beginAtZero: true, border: { display: false }, grid: { color: '#eef2f0' }, ticks: { callback: (v: number | string) => (props.fcfa ? compact(v) : nombre(v)) } },
    },
  }
  return fusion(base, props.options) as ChartOptions
}

function fusion(a: Objet, b: Objet): Objet {
  const r: Objet = { ...a }
  for (const [k, v] of Object.entries(b || {})) r[k] = v && typeof v === 'object' && !Array.isArray(v) && typeof a[k] === 'object' ? fusion(a[k] as Objet, v as Objet) : v
  return r
}

function dessiner() {
  graphique.value?.destroy()
  if (!canvas.value) return
  graphique.value = new Chart(canvas.value, { type: props.type, data: props.data, options: options() })
}

onMounted(dessiner)
watch(() => [props.data, props.type], dessiner, { deep: true })
onBeforeUnmount(() => graphique.value?.destroy())
</script>

<template>
  <div :style="{ position: 'relative', height: hauteur }"><canvas ref="canvas" /></div>
</template>
