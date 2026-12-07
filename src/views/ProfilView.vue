<script setup lang="ts">
import { ref } from 'vue'
import { Save, KeyRound, LogOut } from '@lucide/vue'
import { adminApi } from '@/api'
import { codeErreur, donneesErreur, messageErreur, erreursChamps } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useRouter } from 'vue-router'
import { initiales, relatif, libelleRole } from '@/utils/format'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const c = auth.compte
const infos = ref({ nom: c?.nom ?? '', email: c?.email || '', telephone: c?.telephone || '' })
const code = ref({ code_actuel: '', code: '', code_confirmation: '' })
const erreurs = ref<Record<string, string>>({})
const envoi = ref<'' | 'infos' | 'code'>('')

async function enregistrer(quoi: 'infos' | 'code') {
  envoi.value = quoi
  erreurs.value = {}
  try {
    const d = quoi === 'infos' ? { ...infos.value, email: infos.value.email || null, telephone: infos.value.telephone || null } : code.value
    await adminApi.profil(d)
    await auth.rafraichir()
    ui.succes(quoi === 'infos' ? 'Profil mis à jour.' : 'Code de connexion modifié.')
    if (quoi === 'code') code.value = { code_actuel: '', code: '', code_confirmation: '' }
  } catch (e) {
    erreurs.value = erreursChamps(e)
    if (codeErreur(e) === 'code_incorrect') erreurs.value.code_actuel = donneesErreur(e)?.message || ''
    else ui.erreur(messageErreur(e))
  } finally { envoi.value = '' }
}
async function deconnexion() { await auth.deconnexion(); router.push({ name: 'connexion' }) }
</script>

<template>
  <div class="page" style="max-width:960px">
    <div class="page-entete">
      <div class="ligne" style="gap:16px">
        <span class="avatar" style="width:56px;height:56px;font-size:20px">{{ initiales(auth.compte?.nom) }}</span>
        <div>
          <h1>{{ auth.compte?.nom }}</h1>
          <p class="sous-titre"><span class="mono">{{ auth.compte?.identifiant }}</span> · {{ libelleRole(auth.compte?.role) }}<span v-if="auth.compte?.fonction"> · {{ auth.compte.fonction }}</span></p>
        </div>
      </div>
      <div class="page-actions"><button class="btn" @click="deconnexion"><LogOut /> Se déconnecter</button></div>
    </div>

    <div class="grille g-2" style="align-items:start">
      <form class="carte carte-corps pile" @submit.prevent="enregistrer('infos')">
        <h3>Mes informations</h3>
        <div class="champ"><label>Nom complet</label><input v-model="infos.nom" class="input" /><span v-if="erreurs.nom" class="erreur">{{ erreurs.nom }}</span></div>
        <div class="champ"><label>Téléphone</label><input v-model="infos.telephone" class="input" /><span class="aide">Reçoit les codes SMS de reprise de session.</span><span v-if="erreurs.telephone" class="erreur">{{ erreurs.telephone }}</span></div>
        <div class="champ"><label>E-mail</label><input v-model="infos.email" type="email" class="input" /><span v-if="erreurs.email" class="erreur">{{ erreurs.email }}</span></div>
        <p v-if="auth.compte?.derniere_connexion_at" class="petit muet">Dernière connexion {{ relatif(auth.compte.derniere_connexion_at) }}.</p>
        <div><button class="btn btn-primaire" :disabled="envoi === 'infos'"><Save /> Enregistrer</button></div>
      </form>
      <form class="carte carte-corps pile" @submit.prevent="enregistrer('code')">
        <h3 class="ligne"><KeyRound :size="18" /> Code de connexion</h3>
        <div class="champ"><label>Code actuel</label><input v-model="code.code_actuel" type="password" class="input" autocomplete="current-password" /><span v-if="erreurs.code_actuel" class="erreur">{{ erreurs.code_actuel }}</span></div>
        <div class="champ"><label>Nouveau code (4 caractères minimum)</label><input v-model="code.code" type="password" class="input" autocomplete="new-password" /><span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span></div>
        <div class="champ"><label>Confirmer le nouveau code</label><input v-model="code.code_confirmation" type="password" class="input" autocomplete="new-password" /></div>
        <div><button class="btn btn-primaire" :disabled="envoi === 'code' || !code.code_actuel || code.code.length < 4"><KeyRound /> Modifier le code</button></div>
      </form>
    </div>
  </div>
</template>
