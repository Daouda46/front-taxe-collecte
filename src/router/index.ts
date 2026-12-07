import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import type { Permission } from '@/types/api'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Titre de la page (onglet du navigateur et barre supérieure). */
    titre?: string
    /** Page accessible sans connexion. */
    public?: boolean
    /** Droit requis pour ouvrir la page. */
    permission?: Permission
    /** Page sans marges (carte plein écran). */
    pleinEcran?: boolean
  }
}

const routes: RouteRecordRaw[] = [
  { path: '/connexion', name: 'connexion', component: () => import('@/views/LoginView.vue'), meta: { public: true, titre: 'Connexion' } },
  { path: '/verifier-recu/:numero?', name: 'verifier-recu-public', component: () => import('@/views/VerifierRecuView.vue'), meta: { public: true, titre: 'Vérifier un reçu' } },
  {
    path: '/',
    component: () => import('@/components/layout/AppShell.vue'),
    children: [
      { path: '', name: 'tableau-de-bord', component: () => import('@/views/DashboardView.vue'), meta: { titre: 'Tableau de bord' } },
      { path: 'carte', name: 'carte', component: () => import('@/views/CarteView.vue'), meta: { titre: 'Cartographie', pleinEcran: true } },

      { path: 'etablissements', name: 'etablissements', component: () => import('@/views/etablissements/EtablissementsView.vue'), meta: { titre: 'Établissements' } },
      { path: 'etablissements/validations', name: 'validations', component: () => import('@/views/etablissements/ValidationsView.vue'), meta: { titre: 'Déclarations à valider' } },
      { path: 'etablissements/:id(\\d+)', name: 'etablissement', component: () => import('@/views/etablissements/EtablissementDetailView.vue'), meta: { titre: 'Fiche établissement' } },
      { path: 'contribuables', name: 'contribuables', component: () => import('@/views/ContribuablesView.vue'), meta: { titre: 'Contribuables' } },
      { path: 'contribuables/:id(\\d+)', name: 'contribuable', component: () => import('@/views/ContribuableDetailView.vue'), meta: { titre: 'Fiche contribuable' } },

      { path: 'agents', name: 'agents', component: () => import('@/views/agents/AgentsView.vue'), meta: { titre: 'Agents collecteurs' } },
      { path: 'agents/:id(\\d+)', name: 'agent', component: () => import('@/views/agents/AgentDetailView.vue'), meta: { titre: 'Fiche agent' } },
      { path: 'tournees/:uuid', name: 'tournee', component: () => import('@/views/agents/TourneeView.vue'), meta: { titre: 'Tournée', pleinEcran: true } },
      { path: 'controles', name: 'controles', component: () => import('@/views/agents/ControlesView.vue'), meta: { titre: 'Contrôles et constats' } },

      { path: 'paiements', name: 'paiements', component: () => import('@/views/PaiementsView.vue'), meta: { titre: 'Paiements' } },
      { path: 'paiements/:uuid', name: 'paiement', component: () => import('@/views/PaiementDetailView.vue'), meta: { titre: 'Détail du paiement' } },
      { path: 'caisse', name: 'caisse', component: () => import('@/views/CaisseView.vue'), meta: { titre: 'Caisse et versements' } },
      { path: 'rapprochement', name: 'rapprochement', component: () => import('@/views/RapprochementView.vue'), meta: { titre: 'Rapprochement mobile money' } },
      { path: 'verifier-recu', name: 'verifier-recu', component: () => import('@/views/VerifierRecuView.vue'), meta: { titre: 'Vérifier un reçu' } },

      { path: 'recouvrement', name: 'recouvrement', component: () => import('@/views/RecouvrementView.vue'), meta: { titre: 'Retardataires' } },
      { path: 'reclamations', name: 'reclamations', component: () => import('@/views/ReclamationsView.vue'), meta: { titre: 'Réclamations' } },
      { path: 'signalements', name: 'signalements', component: () => import('@/views/SignalementsView.vue'), meta: { titre: 'Signalements' } },
      { path: 'notifications', name: 'notifications', component: () => import('@/views/NotificationsView.vue'), meta: { titre: 'Notifications' } },
      { path: 'projets', name: 'projets', component: () => import('@/views/ProjetsView.vue'), meta: { titre: 'Projets communaux' } },
      { path: 'statistiques', name: 'statistiques', component: () => import('@/views/StatistiquesView.vue'), meta: { titre: 'Statistiques et exports' } },

      { path: 'parametrage', name: 'parametrage', component: () => import('@/views/parametrage/ParametrageView.vue'), meta: { titre: 'Paramétrage', permission: 'parametrage' } },
      { path: 'administrateurs', name: 'administrateurs', component: () => import('@/views/AdministrateursView.vue'), meta: { titre: 'Comptes du bureau', permission: 'comptes' } },
      { path: 'journal', name: 'journal', component: () => import('@/views/JournalView.vue'), meta: { titre: 'Journal d’audit' } },
      { path: 'profil', name: 'profil', component: () => import('@/views/ProfilView.vue'), meta: { titre: 'Mon profil' } },
    ],
  },
  { path: '/:pathMatch(.*)*', name: 'introuvable', component: () => import('@/views/NotFoundView.vue'), meta: { public: true, titre: 'Page introuvable' } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (_to, _from, saved) => saved || { top: 0 },
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (!to.meta.public && !auth.estConnecte) {
    return { name: 'connexion', query: to.fullPath !== '/' ? { retour: to.fullPath } : {} }
  }
  if (to.name === 'connexion' && auth.estConnecte) return { name: 'tableau-de-bord' }
  if (to.meta.permission && !auth.peut(to.meta.permission)) return { name: 'tableau-de-bord' }
  return true
})

router.afterEach((to) => {
  document.title = `${to.meta.titre ? to.meta.titre + ' · ' : ''}Collecte des taxes`
})

export default router
