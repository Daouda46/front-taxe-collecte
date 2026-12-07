<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff, LogIn, ShieldCheck, MapPinned, Wallet, ChartLine, ArrowLeft } from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/api'
import { messageErreur } from '@/api/client'
import CodeInput from '@/components/ui/CodeInput.vue'
import type { ActivationRequise } from '@/types/api'

interface CommunePublique { nom: string; region: string }

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const identifiant = ref('')
const code = ref('')
const voir = ref(false)
const envoi = ref(false)
const erreur = ref(auth.messageDeconnexion || '')
const activation = ref<ActivationRequise | null>(null)
const codeSms = ref('')
const commune = ref<CommunePublique | null>(null)

onMounted(async () => {
  try { commune.value = (await authApi.config()).commune as CommunePublique } catch { /* API injoignable : signalé à la connexion */ }
})

async function connexion() {
  if (!identifiant.value || !code.value) return
  envoi.value = true; erreur.value = ''
  try {
    const r = await auth.connexion(identifiant.value.trim(), code.value)
    if (r.activation) { activation.value = r.activation; codeSms.value = '' } else entrer()
  } catch (e) { erreur.value = messageErreur(e) } finally { envoi.value = false }
}

async function activer() {
  const act = activation.value
  if (!act || codeSms.value.length < (act.longueur_code || 4)) return
  envoi.value = true; erreur.value = ''
  try { await auth.activer(act.jeton_activation, codeSms.value); entrer() } catch (e) { erreur.value = messageErreur(e); codeSms.value = '' } finally { envoi.value = false }
}

async function renvoyer() {
  const act = activation.value
  if (!act) return
  envoi.value = true; erreur.value = ''
  try {
    const r = await authApi.activationRenvoyer(act.jeton_activation)
    activation.value = { ...act, code_test: r.code_test }
  } catch (e) { erreur.value = messageErreur(e) } finally { envoi.value = false }
}

function entrer() {
  const retour = route.query.retour
  router.replace(typeof retour === 'string' && retour.startsWith('/') ? retour : '/')
}
</script>

<template>
  <div class="connexion">
    <section class="presentation">
      <div class="motif" />
      <div class="contenu-presentation">
        <div class="ligne" style="gap: 12px">
          <div class="logo"><svg viewBox="0 0 64 64" width="26" height="26"><path d="M18 40V26l14-8 14 8v14" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" /><path d="M14 46h36" stroke="#f08c00" stroke-width="5" stroke-linecap="round" /></svg></div>
          <div>
            <div style="font-weight: 750; font-size: 17px">Collecte digitale des taxes</div>
            <div style="opacity: .7">Mairie de {{ commune?.nom || '…' }}</div>
          </div>
        </div>
        <h1>Le bureau de la mairie,<br />en temps réel.</h1>
        <p class="accroche">Suivez les encaissements, les agents sur le terrain et la situation de chaque établissement de la commune.</p>
        <ul class="atouts">
          <li><MapPinned /> Cartographie de la commune et tournées des agents</li>
          <li><Wallet /> Paiements Wave, Orange, MTN, Moov et espèces</li>
          <li><ChartLine /> Statistiques, retardataires et exports</li>
          <li><ShieldCheck /> Reçus vérifiables contre les faux tickets</li>
        </ul>
        <div class="pied-presentation">{{ commune?.region }}</div>
      </div>
    </section>

    <section class="formulaire">
      <div class="boite">
        <template v-if="!activation">
          <h2>Connexion du bureau</h2>
          <p class="second" style="margin: 6px 0 24px">Identifiez-vous avec votre identifiant (ex. ADM-001) et votre code.</p>
          <form class="pile" style="gap: 16px" @submit.prevent="connexion">
            <div class="champ">
              <label for="identifiant">Identifiant</label>
              <input id="identifiant" v-model="identifiant" class="input grand" autocomplete="username" placeholder="ADM-001" autofocus style="text-transform: uppercase" />
            </div>
            <div class="champ">
              <label for="code">Code</label>
              <div style="position: relative">
                <input id="code" v-model="code" :type="voir ? 'text' : 'password'" class="input grand" autocomplete="current-password" placeholder="••••" />
                <button type="button" class="btn btn-fantome btn-s btn-icone oeil" :aria-label="voir ? 'Masquer' : 'Afficher'" @click="voir = !voir">
                  <EyeOff v-if="voir" /><Eye v-else />
                </button>
              </div>
            </div>
            <div v-if="erreur" class="alerte-boite erreur">{{ erreur }}</div>
            <button class="btn btn-primaire btn-bloc grand" :disabled="envoi || !identifiant || !code">
              <span v-if="envoi">Connexion…</span><template v-else><LogIn /> Se connecter</template>
            </button>
          </form>
        </template>

        <template v-else>
          <button class="btn btn-fantome btn-s" style="margin-left: -10px" @click="activation = null; erreur = ''"><ArrowLeft /> Retour</button>
          <h2 class="mt-16">Confirmez votre numéro</h2>
          <p class="second" style="margin: 6px 0 24px">Première connexion : un code a été envoyé par SMS au <b>{{ activation.telephone_masque }}</b>.</p>
          <form class="pile" style="gap: 18px" @submit.prevent="activer">
            <CodeInput v-model="codeSms" :longueur="activation.longueur_code || 4" @complet="activer" />
            <p v-if="activation.code_test" class="petit muet centre">Code de test (développement) : <b>{{ activation.code_test }}</b></p>
            <div v-if="erreur" class="alerte-boite erreur">{{ erreur }}</div>
            <button class="btn btn-primaire btn-bloc grand" :disabled="envoi || codeSms.length < (activation.longueur_code || 4)">Activer mon compte</button>
            <button type="button" class="btn btn-fantome" :disabled="envoi" @click="renvoyer">Renvoyer le code</button>
          </form>
        </template>

        <div class="liens-bas">
          <RouterLink :to="{ name: 'verifier-recu-public' }"><ShieldCheck :size="15" /> Vérifier l’authenticité d’un reçu</RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.connexion { min-height: 100vh; display: grid; grid-template-columns: 1.05fr 1fr; background: #fff; }
.presentation { position: relative; overflow: hidden; background: radial-gradient(1200px 600px at 10% 0%, #0f7a4d 0%, var(--vert-900) 55%, #041d13 100%); color: #e7f5ec; }
.motif { position: absolute; inset: 0; opacity: .09; background-image: radial-gradient(#fff 1px, transparent 1px); background-size: 22px 22px; }
.contenu-presentation { position: relative; height: 100%; display: flex; flex-direction: column; padding: 48px 56px; }
.logo { width: 46px; height: 46px; border-radius: 13px; background: rgba(255,255,255,.12); display: grid; place-items: center; }
h1 { font-size: 40px; font-weight: 800; letter-spacing: -.03em; margin-top: auto; color: #fff; }
.accroche { font-size: 16px; opacity: .8; margin-top: 14px; max-width: 460px; }
.atouts { list-style: none; padding: 0; margin: 32px 0 auto; display: grid; gap: 12px; }
.atouts li { display: flex; align-items: center; gap: 12px; font-weight: 500; }
.atouts svg { width: 20px; height: 20px; color: #fbbf24; }
.pied-presentation { opacity: .55; font-size: 13px; margin-top: 32px; }
.formulaire { display: grid; place-items: center; padding: 32px; }
.boite { width: 100%; max-width: 400px; }
.boite h2 { font-size: 26px; font-weight: 750; letter-spacing: -.02em; }
.input.grand, .btn.grand { height: 46px; font-size: 15px; }
.oeil { position: absolute; right: 6px; top: 7px; }
.liens-bas { margin-top: 32px; padding-top: 20px; border-top: 1px solid var(--bord); text-align: center; }
.liens-bas a { display: inline-flex; gap: 6px; align-items: center; font-weight: 550; }
@media (max-width: 900px) { .connexion { grid-template-columns: 1fr; } .presentation { display: none; } }
</style>
