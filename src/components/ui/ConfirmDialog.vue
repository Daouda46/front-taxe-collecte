<script setup lang="ts">
import { ref, watch } from 'vue'
import { TriangleAlert } from '@lucide/vue'
import { useUiStore } from '@/stores/ui'
import BaseModal from './BaseModal.vue'

const ui = useUiStore()
const texte = ref('')
watch(() => ui.confirmation, () => (texte.value = ui.confirmation?.saisie?.valeur || ''))

function valider() {
  const c = ui.confirmation
  if (!c) return
  if (c.saisie) {
    if (c.saisie.requise !== false && !texte.value.trim()) return
    ui.repondre(texte.value.trim())
  } else ui.repondre(true)
}
</script>

<template>
  <BaseModal v-if="ui.confirmation" :titre="ui.confirmation.titre" @fermer="ui.repondre(false)">
    <div class="ligne" style="align-items: flex-start; gap: 14px">
      <div v-if="ui.confirmation.danger" class="kpi" style="padding: 0">
        <div class="icone" style="background: var(--danger-100); color: var(--danger)"><TriangleAlert /></div>
      </div>
      <div class="flex-1 pile">
        <p class="second" style="white-space: pre-line">{{ ui.confirmation.message }}</p>
        <div v-if="ui.confirmation.saisie" class="champ">
          <label>{{ ui.confirmation.saisie.label }}</label>
          <textarea v-if="ui.confirmation.saisie.multiligne !== false" v-model="texte" class="input" :placeholder="ui.confirmation.saisie.placeholder" rows="3" autofocus />
          <input v-else v-model="texte" class="input" :type="ui.confirmation.saisie.type || 'text'" :placeholder="ui.confirmation.saisie.placeholder" autofocus @keyup.enter="valider" />
        </div>
      </div>
    </div>
    <template #pied>
      <button class="btn" @click="ui.repondre(false)">Annuler</button>
      <button class="btn" :class="ui.confirmation.danger ? 'btn-danger' : 'btn-primaire'"
        :disabled="ui.confirmation.saisie && ui.confirmation.saisie.requise !== false && !texte.trim()" @click="valider">
        {{ ui.confirmation.bouton }}
      </button>
    </template>
  </BaseModal>
</template>
