<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ShieldCheck, ShieldX, Camera, CameraOff, Search, ChevronLeft } from '@lucide/vue'
import { authApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { fcfa, dateHeure } from '@/utils/format'
import type { VerificationRecu } from '@/types/api'

/**
 * Vérification de l'authenticité d'un reçu (page publique et page du bureau).
 * Accepte un numéro de reçu, le contenu du QR (« RECU|numéro|total ») ou l'URL du QR.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const publique = route.name === 'verifier-recu-public'
const saisie = ref(route.params.numero || route.query.numero || '')
const resultat = ref<(VerificationRecu & { numero_saisi?: string }) | null>(null)
const totalAttendu = ref<number | null>(null)
const chargement = ref(false)
const erreur = ref('')

function analyser(texte: unknown): string {
  let t = String(texte || '').trim()
  totalAttendu.value = null
  const url = t.match(/verifier-recu\/([^/?#]+)/)
  if (url) t = decodeURIComponent(url[1])
  const qr = t.match(/^RECU\|([^|]+)\|(\d+)/)
  if (qr) { t = qr[1]; totalAttendu.value = Number(qr[2]) }
  return t.toUpperCase()
}

async function verifier() {
  const numero = analyser(saisie.value)
  if (!numero) return
  chargement.value = true
  erreur.value = ''
  resultat.value = null
  try {
    resultat.value = { ...(await authApi.verifierRecu(numero)), numero_saisi: numero }
    if (!publique) router.replace({ query: { numero } })
  } catch (e) { erreur.value = messageErreur(e) } finally { chargement.value = false }
}

// Lecture du QR par la caméra (navigateurs compatibles BarcodeDetector)
const video = ref<HTMLVideoElement | null>(null)
const camera = ref(false)
const cameraDispo = typeof window !== 'undefined' && 'BarcodeDetector' in window
let flux: MediaStream | null = null
let boucle: ReturnType<typeof setInterval> | undefined
async function demarrerCamera() {
  try {
    flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
    camera.value = true
    await new Promise((r) => setTimeout(r, 0))
    const v = video.value
    const Detecteur = window.BarcodeDetector
    if (!v || !Detecteur) throw new Error('caméra indisponible')
    v.srcObject = flux
    await v.play()
    const detecteur = new Detecteur({ formats: ['qr_code'] })
    boucle = setInterval(async () => {
      const codes = await detecteur.detect(v).catch(() => [])
      if (codes[0]) { saisie.value = codes[0].rawValue; arreterCamera(); verifier() }
    }, 400)
  } catch { erreur.value = 'Impossible d’accéder à la caméra.'; arreterCamera() }
}
function arreterCamera() {
  clearInterval(boucle)
  flux?.getTracks().forEach((t) => t.stop())
  flux = null
  camera.value = false
}
onMounted(() => saisie.value && verifier())
onBeforeUnmount(arreterCamera)
const coherent = () => totalAttendu.value === null || totalAttendu.value === resultat.value?.total
</script>

<template>
  <div :class="publique ? 'verif-publique' : 'page'">
    <div v-if="publique" class="ligne mb-16" style="justify-content:center">
      <img src="/favicon.svg" alt="" width="36" height="36" />
      <strong style="font-size:18px">Taxe Collecte · Vérification de reçu</strong>
    </div>
    <div v-else class="page-entete">
      <div><h1>Vérifier un reçu</h1><p class="sous-titre">Contrôlez l’authenticité d’un reçu présenté par un contribuable : numéro, contenu ou lien du QR code.</p></div>
    </div>

    <div class="carte carte-corps" style="max-width:640px;margin:0 auto">
      <form class="pile" @submit.prevent="verifier">
        <div class="champ">
          <label>Numéro du reçu ou contenu du QR code</label>
          <div class="ligne">
            <input v-model="saisie" class="input mono" placeholder="Ex. KRG-2026-004865" autofocus />
            <button class="btn btn-primaire" :disabled="chargement || !saisie"><Search /> Vérifier</button>
          </div>
        </div>
        <button v-if="cameraDispo && !camera" type="button" class="btn" @click="demarrerCamera"><Camera /> Scanner le QR code avec la caméra</button>
        <div v-if="camera" class="pile">
          <video ref="video" playsinline muted style="width:100%;border-radius:12px;background:#000;max-height:320px;object-fit:cover" />
          <button type="button" class="btn" @click="arreterCamera"><CameraOff /> Arrêter la caméra</button>
        </div>
      </form>

      <div v-if="erreur" class="alerte-boite erreur mt-16">{{ erreur }}</div>

      <div v-if="resultat" class="mt-16">
        <div v-if="resultat.authentique && coherent()" class="alerte-boite ok" style="padding:18px">
          <ShieldCheck style="width:34px;height:34px" />
          <div class="flex-1">
            <div style="font-size:17px" class="gras">Reçu authentique</div>
            <dl class="definitions mt-8">
              <dt>Numéro</dt><dd class="mono">{{ resultat.numero_recu }}</dd>
              <dt>Date</dt><dd>{{ dateHeure(resultat.date) }}</dd>
              <dt>Montant</dt><dd class="montant">{{ fcfa(resultat.total) }}</dd>
              <dt>Payé par</dt><dd>{{ resultat.operateur }}</dd>
              <dt>Établissement</dt><dd>{{ resultat.etablissement?.nom }} <span class="mono">{{ resultat.etablissement?.code }}</span></dd>
            </dl>
          </div>
        </div>
        <div v-else-if="resultat.authentique" class="alerte-boite erreur" style="padding:18px">
          <ShieldX style="width:34px;height:34px" />
          <div><div class="gras" style="font-size:17px">Montant falsifié</div>
            Le reçu {{ resultat.numero_recu }} existe, mais pour {{ fcfa(resultat.total) }} et non {{ fcfa(totalAttendu) }} comme indiqué sur le QR code.</div>
        </div>
        <div v-else class="alerte-boite erreur" style="padding:18px">
          <ShieldX style="width:34px;height:34px" />
          <div><div class="gras" style="font-size:17px">Reçu non reconnu</div>
            {{ resultat.message || `Aucun paiement confirmé ne correspond au numéro ${resultat.numero_saisi}.` }} Ce document n’est pas un reçu officiel valide.</div>
        </div>
      </div>

      <div v-if="publique" class="centre mt-16 petit muet">
        <RouterLink v-if="!auth.estConnecte" :to="{ name: 'connexion' }"><ChevronLeft :size="12" /> Espace du bureau</RouterLink>
        <RouterLink v-else :to="{ name: 'tableau-de-bord' }"><ChevronLeft :size="12" /> Retour au tableau de bord</RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.verif-publique { min-height: 100vh; padding: 48px 16px; background: linear-gradient(160deg, #e9f6ef, #f6f8f7 50%); }
</style>
