<script setup lang="ts">
import { ref } from 'vue'
import { Plus, Pencil, Trash2, AlertTriangle } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { fcfa, nombre, FREQUENCES } from '@/utils/format'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { Frequence, Taxe } from '@/types/api'

interface FormTaxe {
  id?: number
  code: string
  libelle: string
  description: string | null
  base_legale: string | null
  tarif_mensuel: number
  icone: string | null
  actif: boolean
  frequences: Frequence[]
  tarifs?: Taxe['tarifs']
  nb_assujettis?: number | null
}

const ui = useUiStore()
const refs = useReferentielsStore()

// Même calcul que le backend (Periodes::montant) : arrondi au multiple de 25 FCFA supérieur.
const arrondi = (v: number) => Math.ceil(Math.round((v / 25) * 1e9) / 1e9) * 25
const montant = (m: number, f: Frequence): number => ({ journaliere: arrondi(m / 26), hebdomadaire: arrondi((m * 12) / 52), mensuelle: m, trimestrielle: arrondi(m * 3 * 0.98), annuelle: arrondi(m * 12 * 0.95) })[f]

const form = ref<FormTaxe | null>(null)
const tarifInitial = ref<number | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
function nouveau() { erreurs.value = {}; tarifInitial.value = null; form.value = { code: '', libelle: '', description: '', base_legale: '', tarif_mensuel: 0, icone: '', actif: true, frequences: ['mensuelle'] } }
function editer(t: Taxe) { erreurs.value = {}; tarifInitial.value = t.tarif_mensuel; form.value = { ...t, frequences: [...t.frequences] } }

async function enregistrer() {
  if (!form.value) return
  const d: FormTaxe = { ...form.value, tarif_mensuel: Number(form.value.tarif_mensuel), code: form.value.code.toUpperCase() }
  if (d.id && tarifInitial.value !== d.tarif_mensuel) {
    const ok = await ui.confirmer({ titre: 'Modifier le tarif ?', message: `Le tarif mensuel passe de ${fcfa(tarifInitial.value)} à ${fcfa(d.tarif_mensuel)} pour ${nombre(d.nb_assujettis)} établissement(s). Les périodes futures seront facturées au nouveau tarif. Ce changement est journalisé.`, bouton: 'Confirmer le nouveau tarif', danger: true })
    if (!ok) return
  }
  envoi.value = true
  erreurs.value = {}
  try {
    const { nb_assujettis: _n, tarifs: _t, ...corps } = d
    if (d.id) await adminApi.modifier('taxes', d.id, corps)
    else await adminApi.creer('taxes', corps)
    await refs.charger(true)
    ui.succes('Taxe enregistrée.')
    form.value = null
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function supprimer(t: Taxe) {
  if (!(await ui.confirmer({ titre: `Supprimer la taxe ${t.code} ?`, bouton: 'Supprimer', danger: true }))) return
  try { await adminApi.supprimer('taxes', t.id); await refs.charger(true); ui.succes('Taxe supprimée.') } catch (e) { ui.erreur(messageErreur(e)) }
}
async function basculer(t: Taxe) {
  try { await adminApi.modifier('taxes', t.id, { actif: !t.actif }); await refs.charger(true); ui.succes(t.actif ? 'Taxe désactivée.' : 'Taxe activée.') } catch (e) { ui.erreur(messageErreur(e)) }
}
</script>

<template>
  <div>
    <div class="filtres">
      <span class="flex-1 muet petit">Tarifs votés par le Conseil municipal. Les tarifs par période sont calculés à partir du tarif mensuel (remise de 2 % au trimestre, 5 % à l’année).</span>
      <button class="btn btn-primaire btn-s" @click="nouveau"><Plus /> Nouvelle taxe</button>
    </div>
    <div class="table-boite">
      <table class="table">
        <thead><tr><th>Taxe</th><th class="num">Tarif mensuel</th><th>Tarifs par fréquence</th><th class="num">Assujettis</th><th>Active</th><th /></tr></thead>
        <tbody>
          <tr v-for="t in refs.taxes" :key="t.id" :style="{ opacity: t.actif ? 1 : 0.55 }">
            <td><div class="gras"><span class="mono">{{ t.code }}</span> · {{ t.libelle }}</div><div class="sous-ligne">{{ t.base_legale }}</div></td>
            <td class="num montant">{{ fcfa(t.tarif_mensuel) }}</td>
            <td><div class="ligne" style="flex-wrap:wrap;gap:4px"><span v-for="(m, f) in t.tarifs" :key="f" class="badge badge-gris">{{ FREQUENCES[f] }} : {{ fcfa(m) }}</span></div></td>
            <td class="num">{{ nombre(t.nb_assujettis) }}</td>
            <td><span class="interrupteur"><input type="checkbox" :checked="t.actif" @change="basculer(t)" /><span /></span></td>
            <td class="droite nowrap">
              <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(t)"><Pencil /></button>
              <button class="btn btn-xs btn-icone btn-danger" title="Supprimer" :disabled="(t.nb_assujettis ?? 0) > 0" @click="supprimer(t)"><Trash2 /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-if="form" :titre="form.id ? `Modifier ${form.code}` : 'Nouvelle taxe'" taille="large" @fermer="form = null">
      <div class="form-grille">
        <div class="champ"><label>Code</label><input v-model="form.code" class="input mono" placeholder="TFPCA" style="text-transform:uppercase" /><span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span></div>
        <div class="champ"><label>Libellé</label><input v-model="form.libelle" class="input" /><span v-if="erreurs.libelle" class="erreur">{{ erreurs.libelle }}</span></div>
        <div class="champ plein"><label>Description</label><textarea v-model="form.description" class="input" rows="2" /></div>
        <div class="champ plein"><label>Base légale</label><input v-model="form.base_legale" class="input" placeholder="Délibération n° … du Conseil municipal" /></div>
        <div class="champ"><label>Tarif mensuel (FCFA)</label><input v-model.number="form.tarif_mensuel" type="number" min="0" step="25" class="input" /><span v-if="erreurs.tarif_mensuel" class="erreur">{{ erreurs.tarif_mensuel }}</span></div>
        <div class="champ"><label class="case" style="margin-top:24px"><input v-model="form.actif" type="checkbox" /> Taxe active</label></div>
        <div class="champ plein">
          <label>Fréquences de paiement autorisées</label>
          <div class="grille g-3" style="gap:8px">
            <label v-for="(l, f) in FREQUENCES" :key="f" class="carte carte-corps case" style="padding:10px 12px" :style="form.frequences.includes(f) ? 'border-color:var(--vert-600)' : ''">
              <input v-model="form.frequences" type="checkbox" :value="f" />
              <span class="flex-1">{{ l }}</span><span class="montant petit">{{ fcfa(montant(Number(form.tarif_mensuel) || 0, f)) }}</span>
            </label>
          </div>
          <span v-if="erreurs.frequences" class="erreur">{{ erreurs.frequences }}</span>
        </div>
        <div v-if="form.id && tarifInitial !== Number(form.tarif_mensuel)" class="alerte-boite attention plein"><AlertTriangle /><div>Changement de tarif : {{ fcfa(tarifInitial) }} → {{ fcfa(form.tarif_mensuel) }} par mois.</div></div>
      </div>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.code || !form.libelle || !form.frequences.length" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
