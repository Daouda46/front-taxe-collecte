<script setup lang="ts">
import { computed, ref } from 'vue'
import { Plus, Pencil, Trash2, X } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { nombre, FREQUENCES } from '@/utils/format'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { Categorie, Frequence, TaxeParDefaut } from '@/types/api'

interface FormCategorie { id?: number; code: string; libelle: string; icone: string | null; au_marche: boolean; actif: boolean; taxes: TaxeParDefaut[]; nb_activites?: number }

const ui = useUiStore()
const refs = useReferentielsStore()
const ICONES = ['boutique', 'magasin', 'atelier', 'kiosque', 'maquis', 'etal', 'transport', 'service', 'autre']
const form = ref<FormCategorie | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function nouveau() { erreurs.value = {}; form.value = { code: '', libelle: '', icone: 'boutique', au_marche: false, actif: true, taxes: [] } }
function editer(k: Categorie) { erreurs.value = {}; form.value = { ...k, taxes: k.taxes.map((t) => ({ taxe_id: t.taxe_id, frequence_defaut: t.frequence_defaut })) } }
const taxe = (id: number) => refs.taxes.find((t) => t.id === id)
function ajouterTaxe(id: number) {
  const f = form.value
  if (!f || !id || f.taxes.some((t) => t.taxe_id === id)) return
  const frequences = taxe(id)?.frequences ?? []
  const frequence_defaut: Frequence = frequences.includes('mensuelle') ? 'mensuelle' : (frequences[0] ?? 'mensuelle')
  f.taxes.push({ taxe_id: id, frequence_defaut })
}

function choixTaxe(e: Event) {
  const select = e.target as HTMLSelectElement
  ajouterTaxe(Number(select.value))
  select.value = ''
}
const taxesDisponibles = computed(() => refs.taxes.filter((x) => !form.value?.taxes.some((y) => y.taxe_id === x.id)))

async function enregistrer() {
  envoi.value = true
  erreurs.value = {}
  if (!form.value) return
  const d = { ...form.value, code: form.value.code || slug(form.value.libelle) }
  delete d.nb_activites
  try {
    if (d.id) await adminApi.modifier('categories', d.id, d)
    else await adminApi.creer('categories', d)
    await refs.charger(true)
    ui.succes('Catégorie enregistrée.')
    form.value = null
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function supprimer(k: Categorie) {
  if (!(await ui.confirmer({ titre: `Supprimer « ${k.libelle} » ?`, message: 'Impossible si des établissements ou des activités l’utilisent.', bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimer('categories', k.id); await refs.charger(true); ui.succes('Catégorie supprimée.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div>
    <div class="filtres">
      <span class="flex-1 muet petit">Chaque catégorie définit les taxes appliquées par défaut lors du recensement d’un établissement.</span>
      <button class="btn btn-primaire btn-s" @click="nouveau"><Plus /> Nouvelle catégorie</button>
    </div>
    <div class="table-boite">
      <table class="table">
        <thead><tr><th>Catégorie</th><th>Taxes par défaut</th><th class="num">Activités</th><th>Au marché</th><th>Active</th><th /></tr></thead>
        <tbody>
          <tr v-for="k in refs.categories" :key="k.id" :style="{ opacity: k.actif ? 1 : 0.55 }">
            <td><div class="gras">{{ k.libelle }}</div><div class="sous-ligne mono">{{ k.code }}</div></td>
            <td><div class="ligne" style="flex-wrap:wrap;gap:4px"><span v-for="t in k.taxes" :key="t.taxe_id" class="badge badge-vert" :title="t.libelle">{{ t.code }} · {{ FREQUENCES[t.frequence_defaut] }}</span><span v-if="!k.taxes.length" class="muet">Aucune</span></div></td>
            <td class="num">{{ nombre(k.nb_activites) }}</td>
            <td>{{ k.au_marche ? 'Oui' : 'Non' }}</td>
            <td>{{ k.actif ? 'Oui' : 'Non' }}</td>
            <td class="droite nowrap">
              <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(k)"><Pencil /></button>
              <button class="btn btn-xs btn-icone btn-danger" title="Supprimer" :disabled="k.nb_activites > 0" @click="supprimer(k)"><Trash2 /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-if="form" :titre="form.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'" taille="large" @fermer="form = null">
      <div class="form-grille">
        <div class="champ"><label>Libellé</label><input v-model="form.libelle" class="input" /><span v-if="erreurs.libelle" class="erreur">{{ erreurs.libelle }}</span></div>
        <div class="champ"><label>Code</label><input v-model="form.code" class="input mono" :placeholder="slug(form.libelle || '')" /><span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span></div>
        <div class="champ"><label>Icône (application)</label><select v-model="form.icone" class="input"><option v-for="i in ICONES" :key="i">{{ i }}</option></select></div>
        <div class="champ"><label class="case" style="margin-top:24px"><input v-model="form.au_marche" type="checkbox" /> Activité exercée dans un marché</label><label class="case"><input v-model="form.actif" type="checkbox" /> Catégorie active</label></div>
        <div class="champ plein">
          <label>Taxes appliquées par défaut</label>
          <div v-for="(t, i) in form.taxes" :key="t.taxe_id" class="ligne" style="gap:8px">
            <span class="flex-1"><span class="mono gras">{{ taxe(t.taxe_id)?.code }}</span> · {{ taxe(t.taxe_id)?.libelle }}</span>
            <select v-model="t.frequence_defaut" class="input input-s" style="width:160px"><option v-for="f in taxe(t.taxe_id)?.frequences || []" :key="f" :value="f">{{ FREQUENCES[f] }}</option></select>
            <button class="btn btn-xs btn-icone" aria-label="Retirer" @click="form.taxes.splice(i, 1)"><X /></button>
          </div>
          <select class="input" @change="choixTaxe">
            <option value="">+ Ajouter une taxe…</option>
            <option v-for="t in taxesDisponibles" :key="t.id" :value="t.id">{{ t.code }} · {{ t.libelle }}</option>
          </select>
        </div>
      </div>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.libelle" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
