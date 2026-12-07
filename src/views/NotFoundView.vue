<script setup lang="ts">
import { MapPinOff, Home } from '@lucide/vue'
</script>

<template>
  <div style="min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(160deg,#e9f6ef,#f6f8f7 55%)">
    <div class="centre" style="max-width:440px">
      <MapPinOff style="width:56px;height:56px;color:var(--vert-600)" />
      <h1 class="mt-16">Page introuvable</h1>
      <p class="muet mt-8">Cette adresse ne correspond à aucune page du site de collecte. Elle a peut-être été déplacée.</p>
      <RouterLink class="btn btn-primaire mt-16" :to="{ name: 'tableau-de-bord' }"><Home /> Retour au tableau de bord</RouterLink>
    </div>
  </div>
</template>
