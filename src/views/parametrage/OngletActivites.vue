<script setup lang="ts">
import { computed, ref } from 'vue'
import { Plus, Pencil, Trash2, Search } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { nombre } from '@/utils/format'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { Activite } from '@/types/api'

interface FormActivite { id?: number; code: string; libelle: string; categorie_id: number | ''; actif: boolean }

const ui = useUiStore()
const refs = useReferentielsStore()
const q = ref('')
const categorie = ref<number | ''>('')
const liste = computed(() => refs.activites.filter((a) => (!categorie.value || a.categorie_id === categorie.value) && (!q.value || a.libelle.toLowerCase().includes(q.value.toLowerCase()))))
const form = ref<FormActivite | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const codeAuto = () => `${refs.categories.find((k) => k.id === form.value?.categorie_id)?.code || 'activite'}.${slug(form.value?.libelle || '')}`

function nouveau() { erreurs.value = {}; form.value = { code: '', libelle: '', categorie_id: categorie.value || '', actif: true } }
function editer(a: Activite) { erreurs.value = {}; form.value = { id: a.id, code: a.code, libelle: a.libelle, categorie_id: a.categorie_id, actif: a.actif } }
async function enregistrer() {
  envoi.value = true
  erreurs.value = {}
  if (!form.value) return
  const d = { ...form.value, code: form.value.code || codeAuto() }
  try {
    if (d.id) await adminApi.modifier('activites', d.id, d)
    else await adminApi.creer('activites', d)
    await refs.charger(true)
    ui.succes('Activité enregistrée.')
    form.value = null
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function supprimer(a: Activite) {
  if (!(await ui.confirmer({ titre: `Supprimer « ${a.libelle} » ?`, bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimer('activites', a.id); await refs.charger(true); ui.succes('Activité supprimée.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div>
    <div class="filtres">
      <div class="recherche"><Search /><input v-model="q" class="input" placeholder="Rechercher une activité…" /></div>
      <select v-model="categorie" class="input"><option value="">Toutes les catégories</option><option v-for="k in refs.categories" :key="k.id" :value="k.id">{{ k.libelle }}</option></select>
      <button class="btn btn-primaire btn-s" @click="nouveau"><Plus /> Nouvelle activité</button>
    </div>
    <div class="table-boite" style="max-height:620px;overflow:auto">
      <table class="table">
        <thead><tr><th>Activité</th><th>Catégorie</th><th class="num">Établissements</th><th>Active</th><th /></tr></thead>
        <tbody>
          <tr v-for="a in liste" :key="a.id" :style="{ opacity: a.actif ? 1 : 0.55 }">
            <td><div class="gras">{{ a.libelle }}</div><div class="sous-ligne mono">{{ a.code }}</div></td>
            <td>{{ a.categorie }}</td>
            <td class="num">{{ nombre(a.nb_etablissements) }}</td>
            <td>{{ a.actif ? 'Oui' : 'Non' }}</td>
            <td class="droite nowrap">
              <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(a)"><Pencil /></button>
              <button class="btn btn-xs btn-icone btn-danger" title="Supprimer" :disabled="a.nb_etablissements > 0" @click="supprimer(a)"><Trash2 /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <BaseModal v-if="form" :titre="form.id ? 'Modifier l’activité' : 'Nouvelle activité'" @fermer="form = null">
      <div class="pile">
        <div class="champ"><label>Libellé</label><input v-model="form.libelle" class="input" /><span v-if="erreurs.libelle" class="erreur">{{ erreurs.libelle }}</span></div>
        <div class="champ"><label>Catégorie</label><select v-model="form.categorie_id" class="input"><option value="">Choisir…</option><option v-for="k in refs.categories" :key="k.id" :value="k.id">{{ k.libelle }}</option></select><span v-if="erreurs.categorie_id" class="erreur">{{ erreurs.categorie_id }}</span></div>
        <div class="champ"><label>Code</label><input v-model="form.code" class="input mono" :placeholder="codeAuto()" /><span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span></div>
        <label class="case"><input v-model="form.actif" type="checkbox" /> Activité proposée au recensement</label>
      </div>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.libelle || !form.categorie_id" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
