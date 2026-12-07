<script setup lang="ts">
import { ref } from 'vue'
import { Upload, FileJson, AlertTriangle } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'

const ui = useUiStore()
const refs = useReferentielsStore()
interface Apercu {
  invalide?: boolean
  commune?: string
  code?: string
  quartiers?: number
  marches?: number
  taxes?: number
  categories?: number
  activites?: number
}
const fichier = ref<File | null>(null)
const apercu = ref<Apercu | null>(null)
const envoi = ref(false)

async function choisir(e: Event) {
  fichier.value = (e.target as HTMLInputElement).files?.[0] || null
  apercu.value = null
  if (!fichier.value) return
  try {
    const j = JSON.parse(await fichier.value.text())
    apercu.value = {
      commune: j.commune?.nom, code: j.commune?.prefixeCode,
      quartiers: j.quartiers?.length, marches: j.marches?.length, taxes: j.taxes?.length, categories: j.categories?.length, activites: j.activites?.length,
    }
  } catch { apercu.value = { invalide: true } }
}
async function importer() {
  if (!(await ui.confirmer({ titre: 'Importer ce paramétrage ?', message: 'Les référentiels existants sont mis à jour par leur code ; les nouveaux éléments sont ajoutés. Rien n’est supprimé.', bouton: 'Importer' }))) return
  if (!fichier.value) return
  envoi.value = true
  try {
    const r = await adminApi.importer(fichier.value)
    await refs.charger(true)
    ui.succes(r.message)
    fichier.value = null
    apercu.value = null
  } catch (e) { ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
</script>

<template>
  <div class="carte-corps pile" style="max-width:720px">
    <p>Importez le fichier <span class="mono">mairie.json</span> (le même que celui utilisé par l’application mobile) pour créer ou mettre à jour en une fois le contour de la commune, les quartiers, les marchés, les taxes, les catégories et les activités.</p>
    <label class="carte carte-corps centre" style="border:2px dashed var(--bord-fort);cursor:pointer;padding:32px">
      <FileJson style="width:36px;height:36px;color:var(--vert-600)" />
      <div class="gras mt-8">{{ fichier ? fichier.name : 'Choisir le fichier mairie.json' }}</div>
      <div class="petit muet">JSON, 5 Mo maximum</div>
      <input type="file" accept="application/json,.json" hidden @change="choisir" />
    </label>
    <div v-if="apercu?.invalide" class="alerte-boite erreur"><AlertTriangle /> Ce fichier n’est pas un JSON valide.</div>
    <div v-else-if="apercu" class="alerte-boite" :class="apercu.code?.toUpperCase() === refs.commune?.code ? 'info' : 'erreur'">
      <div>
        <strong>{{ apercu.commune || 'Commune inconnue' }}</strong> ({{ apercu.code || '?' }}) :
        {{ apercu.quartiers ?? 0 }} quartiers, {{ apercu.marches ?? 0 }} marchés, {{ apercu.taxes ?? 0 }} taxes, {{ apercu.categories ?? 0 }} catégories, {{ apercu.activites ?? 0 }} activités.
        <div v-if="apercu.code?.toUpperCase() !== refs.commune?.code">Ce fichier ne correspond pas à la commune {{ refs.commune?.nom }} ({{ refs.commune?.code }}).</div>
      </div>
    </div>
    <div><button class="btn btn-primaire" :disabled="!fichier || envoi || apercu?.invalide" @click="importer"><Upload /> Importer</button></div>
  </div>
</template>
