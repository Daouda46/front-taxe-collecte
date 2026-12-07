<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  LayoutDashboard, Map as IconeCarte, ChartColumn, Store, Users, UserCheck, ClipboardCheck, CreditCard,
  Wallet, ArrowLeftRight, ShieldCheck, TriangleAlert, MessageSquareWarning, Flag, Megaphone, Landmark,
  Settings, UserCog, ScrollText, LogOut, Menu, Search, ChevronDown, CircleUser, FileCheck,
} from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useReferentielsStore } from '@/stores/referentiels'
import { adminApi } from '@/api'
import { initiales, libelleRole } from '@/utils/format'
import type { Component } from 'vue'
import type { Permission, TableauDeBord } from '@/types/api'

interface Lien { nom: string; libelle: string; icone: Component; pastille?: number; couleur?: string; permission?: Permission }

const auth = useAuthStore()
const ui = useUiStore()
const ref_ = useReferentielsStore()
const route = useRoute()
const router = useRouter()

const compteurs = ref<Partial<TableauDeBord['a_traiter']>>({})
async function chargerCompteurs() {
  try {
    compteurs.value = (await adminApi.tableauDeBord()).a_traiter
  } catch {
    /* sans importance : les pastilles restent vides */
  }
}
provide('rafraichirCompteurs', chargerCompteurs)

let minuteur: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  chargerCompteurs()
  ref_.charger().catch(() => {})
  minuteur = setInterval(chargerCompteurs, 120000)
})
onBeforeUnmount(() => clearInterval(minuteur))
watch(() => route.fullPath, () => (ui.menuOuvert = false))

const groupes = computed<Array<{ titre: string; liens: Lien[] }>>(() => [
  { titre: 'Pilotage', liens: [
    { nom: 'tableau-de-bord', libelle: 'Tableau de bord', icone: LayoutDashboard },
    { nom: 'carte', libelle: 'Cartographie', icone: IconeCarte },
    { nom: 'statistiques', libelle: 'Statistiques', icone: ChartColumn },
  ] },
  { titre: 'Terrain', liens: [
    { nom: 'etablissements', libelle: 'Établissements', icone: Store },
    { nom: 'validations', libelle: 'À valider', icone: FileCheck, pastille: compteurs.value.validations, couleur: 'orange' },
    { nom: 'contribuables', libelle: 'Contribuables', icone: Users },
    { nom: 'agents', libelle: 'Agents', icone: UserCheck },
    { nom: 'controles', libelle: 'Contrôles', icone: ClipboardCheck },
  ] },
  { titre: 'Finances', liens: [
    { nom: 'paiements', libelle: 'Paiements', icone: CreditCard },
    { nom: 'caisse', libelle: 'Caisse et versements', icone: Wallet, pastille: compteurs.value.versements, couleur: 'orange' },
    { nom: 'rapprochement', libelle: 'Rapprochement', icone: ArrowLeftRight },
    { nom: 'verifier-recu', libelle: 'Vérifier un reçu', icone: ShieldCheck },
  ] },
  { titre: 'Usagers', liens: [
    { nom: 'recouvrement', libelle: 'Retardataires', icone: TriangleAlert },
    { nom: 'reclamations', libelle: 'Réclamations', icone: MessageSquareWarning, pastille: compteurs.value.reclamations },
    { nom: 'signalements', libelle: 'Signalements', icone: Flag, pastille: compteurs.value.signalements },
    { nom: 'notifications', libelle: 'Notifications', icone: Megaphone },
    { nom: 'projets', libelle: 'Projets communaux', icone: Landmark },
  ] },
  { titre: 'Administration', liens: ([
    { nom: 'parametrage', libelle: 'Paramétrage', icone: Settings, permission: 'parametrage' },
    { nom: 'administrateurs', libelle: 'Comptes du bureau', icone: UserCog, permission: 'comptes' },
    { nom: 'journal', libelle: 'Journal d’audit', icone: ScrollText },
  ] as Lien[]).filter((l) => auth.peut(l.permission)) },
])

const actif = (nom: string): boolean => {
  if (route.name === nom) return true
  const prefixes: Record<string, string[]> = { etablissements: ['etablissement'], agents: ['agent', 'tournee'], contribuables: ['contribuable'], paiements: ['paiement'] }
  return (prefixes[nom] || []).includes(String(route.name))
}

// Recherche rapide : plaque, reçu, téléphone ou nom.
const recherche = ref('')
function chercher() {
  const q = recherche.value.trim()
  if (!q) return
  if (/^[A-Z]{2,4}-\d{4}-\d{3,}$/i.test(q)) router.push({ name: 'paiements', query: { q: q.toUpperCase() } })
  else if (/^AGT-/i.test(q)) router.push({ name: 'agents', query: { q } })
  else if (/^CTB-/i.test(q)) router.push({ name: 'contribuables', query: { q } })
  else router.push({ name: 'etablissements', query: { q } })
  recherche.value = ''
}

const menuCompte = ref(false)
async function deconnexion() {
  await auth.deconnexion()
  ref_.vider()
  router.push({ name: 'connexion' })
}
const nomCommune = computed(() => ref_.commune?.nom || 'la commune')
</script>

<template>
  <div class="coque" :class="{ 'menu-ouvert': ui.menuOuvert }">
    <aside class="sidebar">
      <RouterLink to="/" class="marque">
        <div class="logo">
          <svg viewBox="0 0 64 64" width="22" height="22"><path d="M18 40V26l14-8 14 8v14" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" /><path d="M14 46h36" stroke="#f08c00" stroke-width="5" stroke-linecap="round" /></svg>
        </div>
        <div>
          <div class="marque-titre">Collecte des taxes</div>
          <div class="marque-sous">Mairie de {{ nomCommune }}</div>
        </div>
      </RouterLink>

      <nav class="nav">
        <div v-for="g in groupes" :key="g.titre" class="nav-groupe">
          <div class="nav-titre">{{ g.titre }}</div>
          <RouterLink v-for="l in g.liens" :key="l.nom" :to="{ name: l.nom }" class="nav-lien" :class="{ actif: actif(l.nom) }">
            <component :is="l.icone" />
            <span class="flex-1">{{ l.libelle }}</span>
            <span v-if="l.pastille" class="pastille" :class="l.couleur">{{ l.pastille > 99 ? '99+' : l.pastille }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="sidebar-pied">
        <RouterLink :to="{ name: 'profil' }" class="compte">
          <div class="avatar">{{ initiales(auth.compte?.nom) }}</div>
          <div class="flex-1" style="min-width: 0">
            <div class="tronque gras">{{ auth.compte?.nom }}</div>
            <div class="tronque petit" style="opacity: .7">{{ libelleRole(auth.compte?.role) }}</div>
          </div>
        </RouterLink>
      </div>
    </aside>
    <div class="sidebar-voile" @click="ui.menuOuvert = false" />

    <div class="coque-contenu">
      <header class="topbar non-imprimable">
        <button class="btn btn-fantome btn-icone burger" aria-label="Menu" @click="ui.menuOuvert = !ui.menuOuvert"><Menu /></button>
        <div class="topbar-titre tronque">{{ route.meta.titre }}</div>
        <form class="recherche-globale" @submit.prevent="chercher">
          <Search />
          <input v-model="recherche" class="input" placeholder="Rechercher : plaque ETB-…, reçu KRG-…, téléphone, nom…" />
        </form>
        <div class="menu-compte">
          <button class="btn btn-fantome" @click="menuCompte = !menuCompte">
            <div class="avatar" style="width: 30px; height: 30px; font-size: 12px">{{ initiales(auth.compte?.nom) }}</div>
            <span class="masque-mobile">{{ auth.compte?.identifiant }}</span>
            <ChevronDown />
          </button>
          <div v-if="menuCompte" class="menu-deroulant carte" @click="menuCompte = false">
            <div style="padding: 12px 14px">
              <div class="gras">{{ auth.compte?.nom }}</div>
              <div class="petit muet">{{ auth.compte?.fonction }}</div>
            </div>
            <hr style="margin: 0" />
            <RouterLink class="menu-item" :to="{ name: 'profil' }"><CircleUser /> Mon profil</RouterLink>
            <button class="menu-item" @click="deconnexion"><LogOut /> Se déconnecter</button>
          </div>
        </div>
      </header>
      <main :class="{ 'plein-ecran': route.meta.pleinEcran }">
        <RouterView v-slot="{ Component }">
          <component :is="Component" :key="route.path" />
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.coque { min-height: 100vh; }
.sidebar {
  position: fixed; inset: 0 auto 0 0; width: var(--sidebar); z-index: 50;
  background: linear-gradient(180deg, var(--vert-900) 0%, #072a1c 100%); color: #d7eadf;
  display: flex; flex-direction: column;
}
.marque { display: flex; align-items: center; gap: 12px; padding: 18px 18px 16px; color: #fff; text-decoration: none; }
.logo { width: 40px; height: 40px; border-radius: 11px; background: var(--vert-600); display: grid; place-items: center; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); }
.marque-titre { font-weight: 750; font-size: 15px; letter-spacing: -.01em; }
.marque-sous { font-size: 12px; opacity: .65; }
.nav { flex: 1; overflow-y: auto; padding: 4px 12px 12px; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.15) transparent; }
.nav-groupe { margin-top: 14px; }
.nav-titre { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .09em; opacity: .45; padding: 0 10px 6px; }
.nav-lien { display: flex; align-items: center; gap: 11px; padding: 8px 10px; border-radius: 8px; color: #c4dacd; font-weight: 520; text-decoration: none; margin-bottom: 1px; }
.nav-lien svg { width: 18px; height: 18px; opacity: .8; }
.nav-lien:hover { background: rgba(255,255,255,.06); color: #fff; text-decoration: none; }
.nav-lien.actif { background: rgba(22,160,99,.22); color: #fff; box-shadow: inset 3px 0 0 var(--orange); }
.nav-lien.actif svg { opacity: 1; color: #7be0ad; }
.sidebar-pied { padding: 12px; border-top: 1px solid rgba(255,255,255,.08); }
.compte { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 10px; color: #fff; text-decoration: none; }
.compte:hover { background: rgba(255,255,255,.06); text-decoration: none; }
.compte .avatar { background: rgba(255,255,255,.12); color: #fff; }

.coque-contenu { margin-left: var(--sidebar); min-height: 100vh; display: flex; flex-direction: column; }
.topbar {
  position: sticky; top: 0; z-index: 40; height: var(--topbar); background: rgba(255,255,255,.9); backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--bord); display: flex; align-items: center; gap: 14px; padding: 0 22px;
}
.topbar-titre { font-weight: 700; font-size: 16px; min-width: 120px; }
.burger { display: none; }
.recherche-globale { position: relative; flex: 1; max-width: 520px; margin-left: auto; }
.recherche-globale svg { position: absolute; left: 11px; top: 11px; width: 16px; height: 16px; color: var(--texte-3); }
.recherche-globale .input { padding-left: 36px; background: var(--surface-2); }
.menu-compte { position: relative; }
.menu-compte .btn svg { width: 15px; }
.menu-deroulant { position: absolute; right: 0; top: 46px; width: 240px; padding: 4px 0; box-shadow: var(--ombre-2); z-index: 60; }
.menu-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 9px 14px; border: 0; background: none; font: inherit; color: var(--texte); cursor: pointer; text-decoration: none; }
.menu-item svg { width: 16px; height: 16px; color: var(--texte-3); }
.menu-item:hover { background: var(--surface-2); text-decoration: none; }
main { flex: 1; }
main.plein-ecran { display: flex; flex-direction: column; height: calc(100vh - var(--topbar)); }
.sidebar-voile { display: none; }

@media (max-width: 1024px) {
  .sidebar { transform: translateX(-100%); transition: transform .2s; }
  .menu-ouvert .sidebar { transform: none; }
  .menu-ouvert .sidebar-voile { display: block; position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 45; }
  .coque-contenu { margin-left: 0; }
  .burger { display: inline-flex; }
  .masque-mobile { display: none; }
}
@media (max-width: 640px) { .recherche-globale { display: none; } }
</style>
