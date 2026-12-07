<script setup lang="ts">
withDefaults(defineProps<{ lignes?: number; colonnes?: number }>(), { lignes: 6, colonnes: 5 })
</script>

<template>
  <div style="padding: 14px 18px" class="pile">
    <div v-for="i in lignes" :key="i" class="ligne" style="gap: 16px">
      <div v-for="j in colonnes" :key="j" class="squelette" :style="{ height: '16px', flex: j === 1 ? 2 : 1 }" />
    </div>
  </div>
</template>
