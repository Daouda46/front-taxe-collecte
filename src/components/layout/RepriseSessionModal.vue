<script setup lang="ts">
import { ref, watch } from 'vue'
import { MessageSquareLock } from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { codeErreur, messageErreur } from '@/api/client'
import BaseModal from '@/components/ui/BaseModal.vue'
import CodeInput from '@/components/ui/CodeInput.vue'

/** Après 24 h d'inactivité : confirmation par code SMS, puis reprise de la requête interrompue. */
const auth = useAuthStore()
const etape = ref('demande')
const code = ref('')
const erreur = ref('')
const envoi = ref(false)
const codeTest = ref<string | null>(null)

watch(() => auth.reprise.ouverte, (o) => {
  if (o) { etape.value = 'demande'; code.value = ''; erreur.value = ''; codeTest.value = null }
})

async function envoyer() {
  envoi.value = true; erreur.value = ''
  try {
    const r = await auth.envoyerCodeReprise()
    codeTest.value = r.code_test || null
    etape.value = 'code'
  } catch (e) {
    erreur.value = messageErreur(e)
    if (['reprise_impossible', 'compte_desactive'].includes(codeErreur(e) || '')) setTimeout(() => auth.abandonnerReprise(), 2500)
  } finally { envoi.value = false }
}

async function confirmer() {
  if (code.value.length < 4) return
  envoi.value = true; erreur.value = ''
  try { await auth.confirmerReprise(code.value) } catch (e) { erreur.value = messageErreur(e); code.value = '' } finally { envoi.value = false }
}
</script>

<template>
  <BaseModal v-if="auth.reprise.ouverte" titre="Session expirée" :fermable="false">
    <div class="pile" style="align-items: center; text-align: center">
      <div class="kpi" style="padding: 0"><div class="icone" style="background: var(--alerte-100); color: var(--alerte)"><MessageSquareLock /></div></div>
      <template v-if="etape === 'demande'">
        <p class="second">Votre session a expiré après 24 h d’inactivité. Pour continuer là où vous en étiez, confirmez votre identité avec un code envoyé par SMS au numéro de votre compte.</p>
      </template>
      <template v-else>
        <p class="second">Saisissez le code envoyé au <b>{{ auth.reprise.telephone }}</b>.</p>
        <CodeInput v-model="code" @complet="confirmer" />
        <p v-if="codeTest" class="petit muet">Code de test (développement) : <b>{{ codeTest }}</b></p>
      </template>
      <div v-if="erreur" class="alerte-boite erreur" style="width: 100%">{{ erreur }}</div>
    </div>
    <template #pied>
      <button class="btn" @click="auth.abandonnerReprise()">Se reconnecter autrement</button>
      <button v-if="etape === 'demande'" class="btn btn-primaire" :disabled="envoi" @click="envoyer">Recevoir le code</button>
      <template v-else>
        <button class="btn" :disabled="envoi" @click="envoyer">Renvoyer</button>
        <button class="btn btn-primaire" :disabled="envoi || code.length < 4" @click="confirmer">Confirmer</button>
      </template>
    </template>
  </BaseModal>
</template>
