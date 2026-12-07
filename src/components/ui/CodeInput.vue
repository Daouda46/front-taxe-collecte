<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'

/** Saisie d'un code SMS case par case (4 à 6 chiffres), collage accepté. */
const props = withDefaults(defineProps<{ modelValue?: string; longueur?: number }>(), { longueur: 4 })
const emit = defineEmits<{ 'update:modelValue': [valeur: string]; complet: [valeur: string] }>()
const cases = ref<HTMLInputElement[]>([])
const valeurs = ref<string[]>(Array(props.longueur).fill(''))

watch(() => props.modelValue, (v) => {
  if ((v || '') !== valeurs.value.join('')) valeurs.value = Array.from({ length: props.longueur }, (_, i) => (v || '')[i] || '')
})

function maj() {
  const v = valeurs.value.join('')
  emit('update:modelValue', v)
  if (v.length === props.longueur) emit('complet', v)
}

function saisie(i: number, e: Event): void {
  const cible = e.target as HTMLInputElement
  const chiffres = cible.value.replace(/\D/g, '')
  if (chiffres.length > 1) {
    chiffres.slice(0, props.longueur - i).split('').forEach((c, k) => (valeurs.value[i + k] = c))
    nextTick(() => cases.value[Math.min(i + chiffres.length, props.longueur - 1)]?.focus())
  } else {
    valeurs.value[i] = chiffres
    if (chiffres && i < props.longueur - 1) cases.value[i + 1]?.focus()
  }
  cible.value = valeurs.value[i]
  maj()
}

function touche(i: number, e: KeyboardEvent): void {
  if (e.key === 'Backspace' && !valeurs.value[i] && i > 0) cases.value[i - 1]?.focus()
}
onMounted(() => cases.value[0]?.focus())
</script>

<template>
  <div class="code-cases">
    <input v-for="(v, i) in valeurs" :key="i" :ref="(el) => (cases[i] = el as HTMLInputElement)" :value="v" inputmode="numeric" autocomplete="one-time-code"
      maxlength="6" class="input" @input="saisie(i, $event)" @keydown="touche(i, $event)" @focus="($event.target as HTMLInputElement).select()" />
  </div>
</template>

<style scoped>
.code-cases { display: flex; gap: 10px; justify-content: center; }
.code-cases .input { width: 52px; height: 58px; text-align: center; font-size: 24px; font-weight: 700; padding: 0; }
</style>
