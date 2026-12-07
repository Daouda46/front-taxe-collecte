<script setup lang="ts">
import { Inbox } from '@lucide/vue'
import type { Component } from 'vue'

withDefaults(defineProps<{ titre?: string; message?: string; icone?: Component }>(), { titre: 'Aucun résultat' })
</script>

<template>
  <div class="vide">
    <component :is="icone || Inbox" />
    <h3>{{ titre }}</h3>
    <p v-if="message">{{ message }}</p>
    <div v-if="$slots.default" class="mt-16"><slot /></div>
  </div>
</template>
