<script setup lang="ts">
import { computed, ref } from 'vue'
import { Plus, Pencil, Trash2, Search } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { nombre } from '@/utils/format'
import BaseModal from '@/components/ui/BaseModal.vue'
import PositionPicker from '@/components/map/PositionPicker.vue'
import type { Marche } from '@/types/api'

interface FormMarche { id?: number; code: string; nom: string; quartier_id: number | ''; lat: number | string; lng: number | string }

const ui = useUiStore()
const refs = useReferentielsStore()
const q = ref('')
const liste = computed(() => refs.marches.filter((m) => !q.value || `${m.nom} ${m.quartier}`.toLowerCase().includes(q.value.toLowerCase())))
const form = ref<FormMarche | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
const slug = (s: string) => 'm-' + s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^march[eé] (de |du |d.)?/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function nouveau() { erreurs.value = {}; form.value = { code: '', nom: '', quartier_id: '', lat: '', lng: '' } }
function editer(m: Marche) { erreurs.value = {}; form.value = { id: m.id, code: m.code, nom: m.nom, quartier_id: m.quartier_id, lat: m.lat, lng: m.lng } }
async function enregistrer() {
  envoi.value = true
  erreurs.value = {}
  if (!form.value) return
  const d = { ...form.value, code: form.value.code || slug(form.value.nom) }
  try {
    if (d.id) await adminApi.modifier('marches', d.id, d)
    else await adminApi.creer('marches', d)
    await refs.charger(true)
    ui.succes('Marché enregistré.')
    form.value = null
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function supprimer(m: Marche) {
  if (!(await ui.confirmer({ titre: `Supprimer « ${m.nom} » ?`, bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimer('marches', m.id); await refs.charger(true); ui.succes('Marché supprimé.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div>
    <div class="filtres">
      <div class="recherche"><Search /><input v-model="q" class="input" placeholder="Rechercher un marché…" /></div>
      <button class="btn btn-primaire btn-s" @click="nouveau"><Plus /> Ajouter un marché</button>
    </div>
    <div class="table-boite">
      <table class="table">
        <thead><tr><th>Marché</th><th>Quartier</th><th>Position</th><th class="num">Établissements</th><th /></tr></thead>
        <tbody>
          <tr v-for="m in liste" :key="m.id">
            <td><div class="gras">{{ m.nom }}</div><div class="sous-ligne mono">{{ m.code }}</div></td>
            <td>{{ m.quartier }}</td>
            <td class="mono petit">{{ m.lat }}, {{ m.lng }}</td>
            <td class="num"><RouterLink :to="{ name: 'etablissements', query: { marche_id: m.id } }">{{ nombre(m.nb_etablissements) }}</RouterLink></td>
            <td class="droite nowrap">
              <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(m)"><Pencil /></button>
              <button class="btn btn-xs btn-icone btn-danger" title="Supprimer" :disabled="m.nb_etablissements > 0" @click="supprimer(m)"><Trash2 /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <BaseModal v-if="form" :titre="form.id ? 'Modifier le marché' : 'Nouveau marché'" taille="large" @fermer="form = null">
      <div class="form-grille">
        <div class="champ"><label>Nom</label><input v-model="form.nom" class="input" /><span v-if="erreurs.nom" class="erreur">{{ erreurs.nom }}</span></div>
        <div class="champ"><label>Quartier</label><select v-model="form.quartier_id" class="input"><option value="">Choisir…</option><option v-for="x in refs.quartiers" :key="x.id" :value="x.id">{{ x.nom }}</option></select><span v-if="erreurs.quartier_id" class="erreur">{{ erreurs.quartier_id }}</span></div>
        <div class="champ"><label>Code</label><input v-model="form.code" class="input mono" :placeholder="slug(form.nom || '')" /><span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span></div>
        <div class="champ plein"><label>Emplacement (cliquez sur la carte)</label><PositionPicker v-model:lat="form.lat" v-model:lng="form.lng" hauteur="320px" /><span v-if="erreurs.lat" class="erreur">Choisissez l’emplacement du marché.</span></div>
      </div>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.nom || !form.quartier_id || !form.lat" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
