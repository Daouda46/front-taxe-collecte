import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { authApi } from '@/api'
import { installerGestionSession, jeton } from '@/api/client'
import type { ActivationRequise, CodeEnvoye, CompteAdmin, Permission, Session } from '@/types/api'

interface Attente { resolve: () => void; reject: (e: Error) => void }
interface Reprise { ouverte: boolean; ancienJeton: string | null; telephone: string | null; attente: Attente[] }
const repriseVide = (): Reprise => ({ ouverte: false, ancienJeton: null, telephone: null, attente: [] })

const CLE_COMPTE = 'taxe_admin_compte'

/**
 * Session du bureau :
 *  - connexion par identifiant + code ; à la première connexion (numéro renseigné) : code SMS d'activation ;
 *  - après 24 h d'inactivité, l'API répond 401 « session_expiree » : une fenêtre demande le code SMS
 *    de reprise puis la requête interrompue est rejouée automatiquement.
 */
export const useAuthStore = defineStore('auth', () => {
  const compte = ref<CompteAdmin | null>(JSON.parse(localStorage.getItem(CLE_COMPTE) || 'null'))
  const estConnecte = computed(() => !!compte.value && !!jeton.lire())
  const permissions = computed<Permission[]>(() => compte.value?.permissions || [])
  const role = computed(() => compte.value?.role)

  /** Fenêtre de reprise de session (24 h d'inactivité). */
  const reprise = ref<Reprise>(repriseVide())
  const messageDeconnexion = ref<string | null>(null)

  function peut(permission?: Permission | string | null): boolean {
    if (!permission) return true
    return role.value === 'super_admin' || permissions.value.includes(permission as Permission)
  }

  function ouvrirSession(r: Session): void {
    jeton.ecrire(r.jeton)
    compte.value = r.compte
    localStorage.setItem(CLE_COMPTE, JSON.stringify(r.compte))
    messageDeconnexion.value = null
  }

  /** Renvoie { activation } quand un code SMS d'activation est requis (première connexion). */
  async function connexion(identifiant: string, code: string): Promise<{ activation?: ActivationRequise }> {
    const r = await authApi.connexion(identifiant, code)
    if (r.status === 202) return { activation: r.data as ActivationRequise }
    ouvrirSession(r.data as Session)
    return {}
  }

  async function activer(jetonActivation: string, code: string): Promise<void> {
    ouvrirSession(await authApi.activationVerifier(jetonActivation, code))
  }

  async function rafraichir(): Promise<void> {
    const r = await authApi.moi()
    compte.value = r.compte
    localStorage.setItem(CLE_COMPTE, JSON.stringify(r.compte))
  }

  function oublier(message: string | null = null): void {
    jeton.ecrire(null)
    compte.value = null
    localStorage.removeItem(CLE_COMPTE)
    messageDeconnexion.value = message
    reprise.value.attente.forEach((p) => p.reject(new Error('deconnecte')))
    reprise.value = repriseVide()
  }

  async function deconnexion(): Promise<void> {
    try {
      await authApi.deconnexion()
    } catch {
      /* jeton déjà invalide : sans importance */
    }
    oublier()
  }

  // --- Reprise après expiration -------------------------------------------------

  function demanderReprise(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      reprise.value.attente.push({ resolve, reject })
      if (!reprise.value.ouverte) {
        reprise.value.ouverte = true
        reprise.value.ancienJeton = jeton.lire()
      }
    })
  }

  async function envoyerCodeReprise(): Promise<CodeEnvoye> {
    const r = await authApi.repriseCode(reprise.value.ancienJeton)
    reprise.value.telephone = r.telephone_masque
    return r
  }

  async function confirmerReprise(code: string): Promise<void> {
    const r = await authApi.repriseVerifier(reprise.value.ancienJeton, code)
    ouvrirSession(r)
    const attente = reprise.value.attente
    reprise.value = repriseVide()
    attente.forEach((p) => p.resolve())
  }

  function abandonnerReprise(): void {
    oublier('Session expirée. Reconnectez-vous.')
  }

  installerGestionSession({
    sessionExpiree: demanderReprise,
    deconnecte: (message?: string) => {
      if (estConnecte.value) oublier(message || 'Votre session a pris fin. Reconnectez-vous.')
      if (location.pathname !== '/connexion') location.assign('/connexion')
    },
  })

  return {
    compte, estConnecte, permissions, role, reprise, messageDeconnexion,
    peut, connexion, activer, rafraichir, deconnexion, oublier,
    envoyerCodeReprise, confirmerReprise, abandonnerReprise,
  }
})
