import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import type { ErreurApi, Filtres } from '@/types/api'

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Requête publique : n'envoie pas le jeton et n'active pas la gestion de session. */
    sansJeton?: boolean
    /** Interne : la requête a déjà été rejouée après une reprise de session. */
    _rejouee?: boolean
  }
}

/** URL de l'API Laravel (variable VITE_API_URL du fichier .env). */
export const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')

const CLE_JETON = 'taxe_admin_jeton'

export const jeton = {
  lire: (): string | null => localStorage.getItem(CLE_JETON),
  ecrire: (v: string | null): void => (v ? localStorage.setItem(CLE_JETON, v) : localStorage.removeItem(CLE_JETON)),
}

export const http = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: { Accept: 'application/json' },
  timeout: 60000,
})

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const t = jeton.lire()
  if (t && !config.sansJeton) config.headers.Authorization = `Bearer ${t}`
  return config
})

interface GestionSession {
  /** 24 h d'inactivité → reprise par code SMS, puis la requête est rejouée. */
  sessionExpiree: (() => Promise<void>) | null
  /** Jeton invalide ou compte désactivé → retour à l'écran de connexion. */
  deconnecte: ((message?: string) => void) | null
}

/** Gestionnaires installés par le store d'authentification. */
const gestion: GestionSession = { sessionExpiree: null, deconnecte: null }
export function installerGestionSession(g: Partial<GestionSession>): void {
  Object.assign(gestion, g)
}

http.interceptors.response.use(
  (r) => r,
  async (err: AxiosError<ErreurApi>) => {
    const r = err.response
    const config = (err.config || {}) as InternalAxiosRequestConfig
    if (r?.status === 401 && !config.sansJeton) {
      if (r.data?.code === 'session_expiree' && gestion.sessionExpiree && !config._rejouee) {
        try {
          await gestion.sessionExpiree()
          config._rejouee = true
          config.headers.Authorization = `Bearer ${jeton.lire()}`
          return http(config)
        } catch {
          return Promise.reject(err)
        }
      }
      gestion.deconnecte?.(r.data?.message)
    }
    if (r?.status === 403 && r.data?.code === 'compte_desactive') {
      gestion.deconnecte?.(r.data.message)
    }
    return Promise.reject(err)
  },
)

/** Erreur d'API typée (ou toute autre erreur levée). */
function enAxios(err: unknown): AxiosError<ErreurApi> | null {
  return axios.isAxiosError(err) ? (err as AxiosError<ErreurApi>) : null
}

/** Code métier renvoyé par l'API (ex. « observation_requise »), s'il y en a un. */
export function codeErreur(err: unknown): string | undefined {
  return enAxios(err)?.response?.data?.code
}

/** Corps de la réponse d'erreur de l'API. */
export function donneesErreur(err: unknown): ErreurApi | undefined {
  return enAxios(err)?.response?.data
}

/** Message lisible d'une erreur d'API (validation 422, erreur métier, réseau). */
export function messageErreur(err: unknown, defaut = 'Une erreur est survenue.'): string {
  const e = enAxios(err)
  if (!e?.response) {
    if (!e && err instanceof Error && err.message) return err.message
    return e?.code === 'ECONNABORTED'
      ? 'Le serveur met trop de temps à répondre.'
      : `Impossible de joindre le serveur (${API_URL}). Vérifiez que l’API est démarrée.`
  }
  const d = e.response.data || {}
  if (d.errors) {
    const premiere = Object.values(d.errors)[0]
    if (premiere?.length) return premiere[0]
  }
  return d.message || defaut
}

/** Erreurs de validation par champ : { champ: 'message' }. */
export function erreursChamps(err: unknown): Record<string, string> {
  const e = enAxios(err)?.response?.data?.errors || {}
  return Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v[0]]))
}

/** Télécharge un fichier protégé (export CSV) avec le jeton. */
export async function telecharger(url: string, params: Filtres = {}, nomParDefaut = 'export.csv'): Promise<void> {
  const r = await http.get<Blob>(url, { params, responseType: 'blob' } satisfies AxiosRequestConfig)
  const dispo = String(r.headers['content-disposition'] || '')
  const m = dispo.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)
  const nom = m ? decodeURIComponent(m[1]) : nomParDefaut
  const lien = document.createElement('a')
  lien.href = URL.createObjectURL(r.data)
  lien.download = nom
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(lien.href), 2000)
}
