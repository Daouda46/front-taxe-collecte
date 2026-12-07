<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Plus, Pencil, ShieldCheck, UserCheck, UserX, KeyRound } from '@lucide/vue'
import { adminApi } from '@/api'
import { messageErreur, erreursChamps } from '@/api/client'
import type { AdministrateurSaisie, CompteAdmin, Permission, RoleInfo } from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { relatif, telephone, initiales, ROLES } from '@/utils/format'
import BaseModal from '@/components/ui/BaseModal.vue'
import LignesSquelette from '@/components/ui/LignesSquelette.vue'

const auth = useAuthStore()
const ui = useUiStore()
const comptes = ref<CompteAdmin[]>([])
const roles = ref<RoleInfo[]>([])
const chargement = ref(true)

async function charger() {
  chargement.value = true
  try { const r = await adminApi.administrateurs(); comptes.value = r.data; roles.value = r.roles } catch (e) { ui.erreur(messageErreur(e)) } finally { chargement.value = false }
}
onMounted(charger)

const PERMISSIONS: Partial<Record<Permission | string, string>> = { parametrage: 'Paramétrage', comptes: 'Comptes', agents: 'Agents', etablissements: 'Établissements', reclamations: 'Réclamations', signalements: 'Signalements', notifications: 'Notifications', projets: 'Projets', caisse: 'Caisse' }

interface FormAdmin { id?: number; identifiant: string; nom: string; fonction: string; email: string; telephone: string; code: string; role: CompteAdmin['role']; actif: boolean }
const form = ref<FormAdmin | null>(null)
const erreurs = ref<Record<string, string>>({})
const envoi = ref(false)
function nouveau() { erreurs.value = {}; form.value = { identifiant: '', nom: '', fonction: '', email: '', telephone: '', code: '', role: 'lecture', actif: true } }
function editer(a: CompteAdmin) { erreurs.value = {}; form.value = { id: a.id, identifiant: a.identifiant, nom: a.nom, fonction: a.fonction || '', email: a.email || '', telephone: a.telephone || '', code: '', role: a.role, actif: a.actif } }
const soiMeme = (a: { id?: number } | null | undefined) => a?.id === auth.compte?.id

async function enregistrer() {
  const f = form.value
  if (!f) return
  envoi.value = true
  erreurs.value = {}
  const { id, ...reste } = f
  const d: AdministrateurSaisie = { ...reste, fonction: f.fonction || null, email: f.email || null, telephone: f.telephone || null, code: f.code || null }
  if (id) delete d.identifiant
  try {
    if (id) await adminApi.modifierAdministrateur(id, d)
    else await adminApi.creerAdministrateur(d)
    ui.succes(id ? 'Compte mis à jour.' : `Compte ${f.identifiant} créé. Communiquez-lui son code de connexion.`)
    form.value = null
    charger()
    if (soiMeme(f)) auth.rafraichir()
  } catch (e) { erreurs.value = erreursChamps(e); ui.erreur(messageErreur(e)) } finally { envoi.value = false }
}
async function basculer(a: CompteAdmin) {
  if (a.actif && !(await ui.confirmer({ titre: `Désactiver ${a.nom} ?`, message: 'Ses sessions ouvertes seront fermées et il ne pourra plus se connecter.', bouton: 'Désactiver', danger: true }))) return
  try { await adminApi.modifierAdministrateur(a.id, { actif: !a.actif }); ui.succes(a.actif ? 'Compte désactivé.' : 'Compte réactivé.'); charger() } catch (e) { ui.erreur(messageErreur(e)) }
}
const genererCode = () => { if (form.value) form.value.code = String(Math.floor(100000 + Math.random() * 900000)) }
</script>

<template>
  <div class="page">
    <div class="page-entete">
      <div><h1>Comptes du bureau</h1><p class="sous-titre">Personnes autorisées à se connecter à ce site, avec leur rôle.</p></div>
      <div class="page-actions"><button class="btn btn-primaire" @click="nouveau"><Plus /> Nouveau compte</button></div>
    </div>

    <div class="grille g-2-1" style="align-items:start">
      <div class="carte">
        <LignesSquelette v-if="chargement" />
        <div v-else class="table-boite">
          <table class="table">
            <thead><tr><th>Compte</th><th>Rôle</th><th>Contact</th><th>Dernière connexion</th><th>État</th><th /></tr></thead>
            <tbody>
              <tr v-for="a in comptes" :key="a.id" :style="{ opacity: a.actif ? 1 : 0.6 }">
                <td><div class="ligne"><span class="avatar">{{ initiales(a.nom) }}</span><div><div class="gras">{{ a.nom }} <span v-if="soiMeme(a)" class="badge badge-bleu">Vous</span></div><div class="sous-ligne"><span class="mono">{{ a.identifiant }}</span> · {{ a.fonction }}</div></div></div></td>
                <td><span class="badge" :class="a.role === 'super_admin' ? 'badge-orange' : 'badge-vert'">{{ ROLES[a.role] }}</span>
                  <div class="sous-ligne" :title="'Droits : ' + (a.permissions || []).map((x) => PERMISSIONS[x] || x).join(', ')">{{ a.permissions?.length ? (a.permissions || []).map((x) => PERMISSIONS[x] || x).join(', ') : 'Consultation' }}</div></td>
                <td class="petit">{{ telephone(a.telephone) || '—' }}<div class="sous-ligne">{{ a.email }}</div></td>
                <td class="petit">{{ a.derniere_connexion_at ? relatif(a.derniere_connexion_at) : 'Jamais' }}</td>
                <td><span class="badge" :class="a.actif ? 'badge-vert' : 'badge-gris'">{{ a.actif ? 'Actif' : 'Désactivé' }}</span></td>
                <td class="droite nowrap">
                  <button class="btn btn-xs btn-icone" title="Modifier" @click="editer(a)"><Pencil /></button>
                  <button v-if="!soiMeme(a)" class="btn btn-xs btn-icone" :title="a.actif ? 'Désactiver' : 'Réactiver'" @click="basculer(a)"><UserX v-if="a.actif" /><UserCheck v-else /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="carte carte-corps pile">
        <h3 class="ligne"><ShieldCheck :size="18" /> Rôles</h3>
        <div v-for="r in roles" :key="r.valeur">
          <div class="gras">{{ r.libelle }}</div>
          <div class="petit muet">{{ r.description }}</div>
        </div>
        <p class="petit muet">Tous les rôles peuvent consulter le site. Les actions sensibles (validation, caisse, paramétrage…) dépendent du rôle.</p>
      </div>
    </div>

    <BaseModal v-if="form" :titre="form.id ? `Modifier ${form.nom}` : 'Nouveau compte du bureau'" taille="large" @fermer="form = null">
      <div class="form-grille">
        <div class="champ"><label>Identifiant de connexion</label><input v-model="form.identifiant" class="input mono" placeholder="ADM-002" :disabled="!!form.id" /><span v-if="erreurs.identifiant" class="erreur">{{ erreurs.identifiant }}</span></div>
        <div class="champ"><label>Nom complet</label><input v-model="form.nom" class="input" /><span v-if="erreurs.nom" class="erreur">{{ erreurs.nom }}</span></div>
        <div class="champ"><label>Fonction</label><input v-model="form.fonction" class="input" placeholder="Ex. Receveur municipal" /></div>
        <div class="champ"><label>Téléphone</label><input v-model="form.telephone" class="input" placeholder="07 00 00 00 00" /><span class="aide">Sert à l’activation et à la reprise de session par SMS.</span><span v-if="erreurs.telephone" class="erreur">{{ erreurs.telephone }}</span></div>
        <div class="champ"><label>E-mail</label><input v-model="form.email" type="email" class="input" /><span v-if="erreurs.email" class="erreur">{{ erreurs.email }}</span></div>
        <div class="champ">
          <label>{{ form.id ? 'Nouveau code (laisser vide pour conserver)' : 'Code de connexion' }}</label>
          <div class="ligne"><input v-model="form.code" class="input mono" autocomplete="new-password" /><button type="button" class="btn btn-icone" title="Générer" @click="genererCode"><KeyRound /></button></div>
          <span v-if="erreurs.code" class="erreur">{{ erreurs.code }}</span>
        </div>
        <div class="champ plein">
          <label>Rôle</label>
          <div class="grille g-2" style="gap:8px">
            <label v-for="r in roles" :key="r.valeur" class="carte carte-corps case" style="padding:10px 12px;align-items:flex-start" :style="form.role === r.valeur ? 'border-color:var(--vert-600);background:var(--vert-50)' : ''">
              <input v-model="form.role" type="radio" :value="r.valeur" :disabled="soiMeme(form)" />
              <span><span class="gras">{{ r.libelle }}</span><br><span class="petit muet">{{ r.description }}</span></span>
            </label>
          </div>
          <span v-if="soiMeme(form)" class="aide">Vous ne pouvez pas modifier votre propre rôle.</span>
        </div>
        <label v-if="!soiMeme(form)" class="case plein"><input v-model="form.actif" type="checkbox" /> Compte actif</label>
      </div>
      <template #pied>
        <button class="btn" @click="form = null">Annuler</button>
        <button class="btn btn-primaire" :disabled="envoi || !form.nom || !form.identifiant || (!form.id && !form.code)" @click="enregistrer">Enregistrer</button>
      </template>
    </BaseModal>
  </div>
</template>
