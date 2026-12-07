<script setup lang="ts">
import ToastHost from '@/components/ui/ToastHost.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import RepriseSessionModal from '@/components/layout/RepriseSessionModal.vue'
</script>

<template>
  <RouterView />
  <ToastHost />
  <ConfirmDialog />
  <RepriseSessionModal />
</template>
