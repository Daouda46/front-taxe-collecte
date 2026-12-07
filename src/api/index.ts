import type { AxiosResponse } from 'axios'
import { http, telecharger } from './client'
import type * as T from '@/types/api'

const data = <R>(p: Promise<AxiosResponse<R>>): Promise<R> => p.then((r) => r.data)
const nettoyer = (params: T.Filtres = {}): T.Filtres =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined))

/** Authentification du bureau (identifiant + code, activation et reprise par SMS). */
export const authApi = {
  /** 200 → session ouverte ; 202 → activation par SMS requise. */
  connexion: (identifiant: string, code: string) =>
    http.post<T.Session | T.ActivationRequise>('/auth/admin/login', { identifiant, code, appareil: 'site-bureau' }, { sansJeton: true }),
  activationVerifier: (jeton_activation: string, code: string) =>
    data(http.post<T.Session>('/auth/activation/verifier', { jeton_activation, code }, { sansJeton: true })),
  activationRenvoyer: (jeton_activation: string) =>
    data(http.post<T.CodeEnvoye>('/auth/activation/renvoyer', { jeton_activation }, { sansJeton: true })),
  repriseCode: (ancien_jeton: string | null) =>
    data(http.post<T.CodeEnvoye>('/auth/reprise/otp', { ancien_jeton }, { sansJeton: true })),
  repriseVerifier: (ancien_jeton: string | null, code: string) =>
    data(http.post<T.Session>('/auth/reprise/verifier', { ancien_jeton, code }, { sansJeton: true })),
  moi: () => data(http.get<T.Moi>('/auth/me')),
  deconnexion: () => data(http.post<T.Message>('/auth/logout')),
  config: () => data(http.get<Record<string, unknown>>('/config', { sansJeton: true })),
  verifierRecu: (numero: string) =>
    data(http.get<T.VerificationRecu>(`/recus/verifier/${encodeURIComponent(numero)}`, { sansJeton: true, validateStatus: (s) => s < 500 })),
}

type Id = number | string

/** Routes /admin du backend. */
export const adminApi = {
  tableauDeBord: () => data(http.get<T.TableauDeBord>('/admin/tableau-de-bord')),
  carte: () => data(http.get<T.Carte>('/admin/carte')),
  agentsCarte: () => data(http.get<{ data: T.AgentCarte[]; meta: { en_service: number; hors_service: number; points_hors_commune: number } }>('/admin/agents/carte')),
  referentiels: () => data(http.get<T.Referentiels>('/admin/referentiels')),
  profil: (d: T.ProfilSaisie) => data(http.patch<T.Donnee<T.CompteAdmin>>('/admin/profil', d)),

  // Établissements
  etablissements: (p?: T.Filtres) => data(http.get<T.Page<T.EtablissementResume, T.MetaEtablissements>>('/admin/etablissements', { params: nettoyer(p) })),
  enValidation: (p?: T.Filtres) => data(http.get<T.Page<T.EtablissementResume, T.MetaEtablissements>>('/admin/etablissements/en-validation', { params: nettoyer(p) })),
  etablissement: (id: Id) => data(http.get<T.Donnee<T.Etablissement>>(`/admin/etablissements/${id}`)),
  creerEtablissement: (d: T.Saisie) => data(http.post<T.Donnee<T.Etablissement>>('/admin/etablissements', d)),
  modifierEtablissement: (id: Id, d: T.Saisie) => data(http.patch<T.Donnee<T.Etablissement>>(`/admin/etablissements/${id}`, d)),
  supprimerEtablissement: (id: Id) => data(http.delete<T.Message>(`/admin/etablissements/${id}`)),
  validerEtablissement: (id: Id) => data(http.post<T.Donnee<T.Etablissement>>(`/admin/etablissements/${id}/valider`)),
  rejeterEtablissement: (id: Id, motif: string) => data(http.post<T.Message>(`/admin/etablissements/${id}/rejeter`, { motif })),
  fermeture: (id: Id, ferme: boolean, depuis?: string | null) => data(http.patch<T.Donnee<T.Etablissement>>(`/admin/etablissements/${id}/fermeture`, { ferme, depuis })),
  ajouterTaxe: (id: Id, d: T.Saisie) => data(http.post<T.Donnee<T.Etablissement>>(`/admin/etablissements/${id}/taxes`, d)),
  modifierAssujettissement: (id: Id, d: T.Saisie) => data(http.patch<T.Donnee<T.Etablissement>>(`/admin/assujettissements/${id}`, d)),

  // Contribuables
  contribuables: (p?: T.Filtres) => data(http.get<T.Page<T.Contribuable>>('/admin/contribuables', { params: nettoyer(p) })),
  contribuable: (id: Id) => data(http.get<T.Donnee<T.ContribuableDetail>>(`/admin/contribuables/${id}`)),
  modifierContribuable: (id: Id, d: T.Saisie) => data(http.patch<T.Donnee<T.ContribuableDetail>>(`/admin/contribuables/${id}`, d)),

  // Agents
  agents: (p?: T.Filtres) => data(http.get<{ data: T.Agent[] }>('/admin/agents', { params: nettoyer(p) })),
  agent: (id: Id) => data(http.get<T.Donnee<T.AgentDetail>>(`/admin/agents/${id}`)),
  creerAgent: (d: T.Saisie) => data(http.post<T.Donnee<T.Agent>>('/admin/agents', d)),
  modifierAgent: (id: Id, d: T.Saisie) => data(http.patch<T.Donnee<T.Agent>>(`/admin/agents/${id}`, d)),
  plaques: (id: Id, nombre: number) => data(http.post<T.Message & { data?: T.Agent }>(`/admin/agents/${id}/plaques`, { nombre })),
  reinitialiserPin: (id: Id, pin: string) => data(http.post<T.Message>(`/admin/agents/${id}/reinitialiser`, { pin })),
  servicesAgent: (id: Id, p?: T.Filtres) => data(http.get<T.Page<T.ServiceListe>>(`/admin/agents/${id}/services`, { params: nettoyer(p) })),
  service: (uuid: string) => data(http.get<T.Donnee<T.Tournee>>(`/admin/services/${uuid}`)),
  controles: (p?: T.Filtres) => data(http.get<T.Page<T.Controle, T.MetaControles>>('/admin/controles', { params: nettoyer(p) })),

  // Paiements et caisse
  paiements: (p?: T.Filtres) => data(http.get<T.Page<T.Paiement, T.MetaPaiements>>('/admin/paiements', { params: nettoyer(p) })),
  paiement: (uuid: string) => data(http.get<T.Donnee<T.PaiementDetail>>(`/admin/paiements/${uuid}`)),
  annulerPaiement: (uuid: string, motif: string, remboursement: boolean) =>
    data(http.post<T.Donnee<T.PaiementDetail>>(`/admin/paiements/${uuid}/annuler`, { motif, remboursement })),
  recu: (numero: string) => data(http.get<T.Donnee<T.Paiement>>(`/recus/${encodeURIComponent(numero)}`)),
  caisseJour: (date?: string) => data(http.get<T.CaisseJour>('/admin/caisse/jour', { params: nettoyer({ date }) })),
  clotures: (p?: T.Filtres) => data(http.get<T.Page<T.Cloture, T.MetaClotures>>('/admin/clotures', { params: nettoyer(p) })),
  versement: (id: Id, d: { montant_verse: number; observation: string | null }) => data(http.patch<T.Donnee<T.Cloture>>(`/admin/clotures/${id}`, d)),
  rapprochement: (p?: T.Filtres) => data(http.get<T.Rapprochement>('/admin/rapprochement', { params: nettoyer(p) })),
  webhooks: (p?: T.Filtres) => data(http.get<T.Page<T.Webhook>>('/admin/webhooks', { params: nettoyer(p) })),

  // Relation usager
  reclamations: (p?: T.Filtres) => data(http.get<T.Page<T.Reclamation, T.MetaSuivi<T.StatutReclamation>>>('/admin/reclamations', { params: nettoyer(p) })),
  traiterReclamation: (id: Id, d: { statut: T.StatutReclamation; reponse: string }) => data(http.patch<T.Donnee<T.Reclamation>>(`/admin/reclamations/${id}`, d)),
  signalements: (p?: T.Filtres) => data(http.get<T.Page<T.Signalement, T.MetaSuivi<T.StatutSignalement>>>('/admin/signalements', { params: nettoyer(p) })),
  traiterSignalement: (id: Id, d: { statut: T.StatutSignalement; suite_donnee: string; agent_id: number | null }) => data(http.patch<T.Donnee<T.Signalement>>(`/admin/signalements/${id}`, d)),
  notifications: (p?: T.Filtres) => data(http.get<T.Page<T.NotificationDiffusee>>('/admin/notifications', { params: nettoyer(p) })),
  diffuser: (d: T.Diffusion) => data(http.post<T.Message & { data: Omit<T.NotificationDiffusee, 'id' | 'created_at'> }>('/admin/notifications', d)),
  projets: () => data(http.get<{ data: T.Projet[]; statuts: T.StatutProjet[] }>('/admin/projets')),
  creerProjet: (d: T.Saisie) => data(http.post<T.Donnee<T.Projet>>('/admin/projets', d)),
  modifierProjet: (id: Id, d: T.Saisie) => data(http.patch<T.Donnee<T.Projet>>(`/admin/projets/${id}`, d)),
  supprimerProjet: (id: Id) => data(http.delete<T.Message>(`/admin/projets/${id}`)),

  // Statistiques
  statistiques: (p?: T.Filtres) => data(http.get<T.Statistiques>('/admin/statistiques', { params: nettoyer(p) })),
  retardataires: (p?: T.Filtres) => data(http.get<T.Page<T.EtablissementResume, { montant_total: number }>>('/admin/retardataires', { params: nettoyer(p) })),
  exporter: (type: T.TypeExport, p?: T.Filtres) => telecharger(`/admin/exports/${type}`, nettoyer(p), `${type}.csv`),

  // Journaux
  audit: (p?: T.Filtres) => data(http.get<T.Page<T.EntreeAudit, { actions: string[] }>>('/admin/audit', { params: nettoyer(p) })),
  sms: (p?: T.Filtres) => data(http.get<T.Page<T.SmsEnvoye, { objets: string[] }>>('/admin/sms', { params: nettoyer(p) })),

  // Paramétrage (super_admin)
  modifierCommune: (d: T.CommuneSaisie) => data(http.patch<T.Donnee<T.Commune>>('/admin/commune', d)),
  creer: (type: T.TypeParametrage, d: T.Saisie) => data(http.post<T.Donnee<unknown>>(`/admin/${type}`, d)),
  modifier: (type: T.TypeParametrage, id: Id, d: T.Saisie) => data(http.patch<T.Donnee<unknown>>(`/admin/${type}/${id}`, d)),
  supprimer: (type: T.TypeParametrage, id: Id) => data(http.delete<T.Message>(`/admin/${type}/${id}`)),
  importer: (fichier: File) => {
    const f = new FormData()
    f.append('fichier', fichier)
    return data(http.post<T.Message>('/admin/config/import', f))
  },
  administrateurs: () => data(http.get<{ data: T.CompteAdmin[]; roles: T.RoleInfo[] }>('/admin/administrateurs')),
  creerAdministrateur: (d: T.AdministrateurSaisie) => data(http.post<T.Donnee<T.CompteAdmin>>('/admin/administrateurs', d)),
  modifierAdministrateur: (id: Id, d: Partial<T.AdministrateurSaisie>) => data(http.patch<T.Donnee<T.CompteAdmin>>(`/admin/administrateurs/${id}`, d)),
}
