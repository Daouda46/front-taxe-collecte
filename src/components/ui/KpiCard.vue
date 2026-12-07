<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(defineProps<{
  libelle?: string
  valeur?: string | number
  detail?: string
  icone?: Component
  couleur?: string
  fond?: string
  chargement?: boolean
}>(), { couleur: 'var(--vert-600)', fond: 'var(--vert-50)', chargement: false })
</script>

<template>
  <div class="carte kpi">
    <div class="icone" :style="{ background: fond, color: couleur }"><component :is="icone" /></div>
    <div class="flex-1">
      <div class="libelle">{{ libelle }}</div>
      <div v-if="chargement" class="squelette" style="height: 28px; width: 70%; margin-top: 4px" />
      <div v-else class="valeur">{{ valeur }}</div>
      <div v-if="detail || $slots.detail" class="detail"><slot name="detail">{{ detail }}</slot></div>
    </div>
  </div>
</template>
