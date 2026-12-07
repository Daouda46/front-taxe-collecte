// Formatage et libellés partagés (montants FCFA, dates, statuts, opérateurs).
import type {
  Frequence, Operateur, Role, StatutEtablissement, StatutPaiement, StatutProjet,
  StatutReclamation, StatutSignalement, StatutVersement, Canal,
} from '@/types/api'

/** Valeur numérique éventuellement absente. */
type Nb = number | string | null | undefined
/** Date : chaîne ISO, AAAA-MM-JJ ou objet Date. */
type DateEntree = string | Date | null | undefined

export interface StyleStatut { libelle?: string; couleur: string; fond: string }

const nf = new Intl.NumberFormat('fr-FR')
const TZ = 'Africa/Abidjan'

export function nombre(n: Nb): string {
  return n === null || n === undefined || n === '' ? '—' : nf.format(Number(n)).replace(/ /g, ' ')
}

export function fcfa(n: Nb): string {
  return n === null || n === undefined || n === '' ? '—' : `${nombre(Math.round(Number(n)))} FCFA`
}

/** 1 250 000 → « 1,25 M » ; utile pour les cartes et graphiques. */
export function compact(v: Nb): string {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  const a = Math.abs(n)
  if (a >= 1e9) return `${(n / 1e9).toFixed(2).replace('.', ',')} Md`
  if (a >= 1e6) return `${(n / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',')} M`
  if (a >= 1e4) return `${Math.round(n / 1e3)} k`
  return nombre(n)
}

export function pourcentage(x: number | null | undefined, decimales = 0): string {
  if (x === null || x === undefined) return '—'
  return `${(x * 100).toFixed(decimales).replace('.', ',')} %`
}

function d(v: DateEntree): Date | null {
  if (!v) return null
  const x = v instanceof Date ? v : new Date(v.length === 10 ? `${v}T12:00:00` : v)
  return isNaN(x.getTime()) ? null : x
}

export function date(v: DateEntree, options: Intl.DateTimeFormatOptions = {}): string {
  const x = d(v)
  return x ? x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ, ...options }) : '—'
}

export function dateLongue(v: DateEntree): string {
  return date(v, { day: 'numeric', month: 'long', year: 'numeric' })
}

export function dateHeure(v: DateEntree): string {
  const x = d(v)
  return x
    ? x.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }).replace(' ', ' à ')
    : '—'
}

export function heure(v: DateEntree): string {
  const x = d(v)
  return x ? x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '—'
}

export function moisLibelle(cle: string | null | undefined): string {
  // « 2026-11 » → « nov. 2026 »
  if (!cle) return '—'
  const [a, m] = cle.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, 15)).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function relatif(v: DateEntree): string {
  const x = d(v)
  if (!x) return '—'
  const s = Math.round((Date.now() - x.getTime()) / 1000)
  if (s < 60) return 'à l’instant'
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`
  return date(x)
}

export function duree(secondes: number | null | undefined): string {
  if (secondes === null || secondes === undefined) return '—'
  const h = Math.floor(secondes / 3600)
  const m = Math.floor((secondes % 3600) / 60)
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
}

export function distance(m: number | null | undefined): string {
  if (m === null || m === undefined) return '—'
  return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m)} m`
}

export function telephone(t: string | null | undefined): string {
  if (!t) return '—'
  return String(t).replace(/(\d{2})(?=\d)/g, '$1 ').trim()
}

export function initiales(nom: string | null | undefined): string {
  return (nom || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase()
}

/** Date du jour au format AAAA-MM-JJ (fuseau d'Abidjan). */
export function aujourdhui(decalageJours = 0): string {
  const x = new Date(Date.now() + decalageJours * 86400000)
  return x.toLocaleDateString('en-CA', { timeZone: TZ })
}

export function debutMois(): string {
  return aujourdhui().slice(0, 8) + '01'
}

// ---------------------------------------------------------------------------
// Référentiels d'affichage
// ---------------------------------------------------------------------------

export const STATUTS_ETABLISSEMENT: Record<StatutEtablissement, StyleStatut & { libelle: string }> = {
  en_retard: { libelle: 'En retard', couleur: '#dc2626', fond: '#fee2e2' },
  a_payer: { libelle: 'À payer', couleur: '#d97706', fond: '#fef3c7' },
  a_jour: { libelle: 'À jour', couleur: '#059669', fond: '#d1fae5' },
  en_validation: { libelle: 'En validation', couleur: '#2563eb', fond: '#dbeafe' },
  ferme: { libelle: 'Fermé', couleur: '#64748b', fond: '#e2e8f0' },
}

export const STATUTS_PAIEMENT: Record<StatutPaiement, StyleStatut & { libelle: string }> = {
  confirme: { libelle: 'Confirmé', couleur: '#059669', fond: '#d1fae5' },
  en_attente: { libelle: 'En attente', couleur: '#d97706', fond: '#fef3c7' },
  echoue: { libelle: 'Échoué', couleur: '#dc2626', fond: '#fee2e2' },
  annule: { libelle: 'Annulé', couleur: '#64748b', fond: '#e2e8f0' },
  rembourse: { libelle: 'Remboursé', couleur: '#7c3aed', fond: '#ede9fe' },
}

export const OPERATEURS: Record<Operateur, { libelle: string; couleur: string }> = {
  wave: { libelle: 'Wave', couleur: '#1dc8f2' },
  orange_money: { libelle: 'Orange Money', couleur: '#ff7900' },
  mtn_momo: { libelle: 'MTN MoMo', couleur: '#f5c400' },
  moov_money: { libelle: 'Moov Money', couleur: '#0a5bd3' },
  especes: { libelle: 'Espèces', couleur: '#16a34a' },
}

export const CANAUX: Canal[] = ['Application', 'Agent', 'USSD', 'WhatsApp']

export const FREQUENCES: Record<Frequence, string> = {
  journaliere: 'Journalier',
  hebdomadaire: 'Hebdomadaire',
  mensuelle: 'Mensuel',
  trimestrielle: 'Trimestriel',
  annuelle: 'Annuel',
}

export const ROLES: Record<Role, string> = {
  super_admin: 'Super administrateur',
  recouvrement: 'Recouvrement',
  receveur: 'Receveur',
  superviseur: 'Superviseur',
  lecture: 'Lecture seule',
}

export const VERSEMENTS: Record<StatutVersement, StyleStatut & { libelle: string }> = {
  a_verser: { libelle: 'À verser', couleur: '#d97706', fond: '#fef3c7' },
  verse: { libelle: 'Versé', couleur: '#059669', fond: '#d1fae5' },
  ecart: { libelle: 'Écart', couleur: '#dc2626', fond: '#fee2e2' },
}

export const STATUTS_RECLAMATION: Record<StatutReclamation, StyleStatut> = {
  'En cours': { couleur: '#d97706', fond: '#fef3c7' },
  Traitée: { couleur: '#059669', fond: '#d1fae5' },
  Rejetée: { couleur: '#dc2626', fond: '#fee2e2' },
}

export const STATUTS_SIGNALEMENT: Record<StatutSignalement, StyleStatut> = {
  Nouveau: { couleur: '#dc2626', fond: '#fee2e2' },
  'En enquête': { couleur: '#d97706', fond: '#fef3c7' },
  Clos: { couleur: '#64748b', fond: '#e2e8f0' },
}

export const STATUTS_PROJET: Record<StatutProjet, StyleStatut> = {
  Démarrage: { couleur: '#2563eb', fond: '#dbeafe' },
  'En cours': { couleur: '#d97706', fond: '#fef3c7' },
  Terminé: { couleur: '#059669', fond: '#d1fae5' },
  Suspendu: { couleur: '#64748b', fond: '#e2e8f0' },
}

/** Libellé lisible d'une action du journal d'audit. */
export function libelleAction(a: string): string {
  const t: Record<string, string> = {
    'etablissement.creation': 'Création d’établissement',
    'etablissement.modification': 'Modification d’établissement',
    'etablissement.validation': 'Validation d’établissement',
    'etablissement.rejet': 'Rejet de déclaration',
    'etablissement.fermeture': 'Fermeture d’établissement',
    'etablissement.reouverture': 'Réouverture d’établissement',
    'etablissement.suppression': 'Suppression d’établissement',
    'assujettissement.ajout': 'Ajout d’une taxe',
    'assujettissement.exoneration': 'Exonération',
    'assujettissement.modification': 'Modification d’une taxe',
    'agent.creation': 'Création d’agent',
    'agent.modification': 'Modification d’agent',
    'agent.dotation_plaques': 'Dotation en plaques',
    'agent.reinitialisation_pin': 'Réinitialisation du PIN',
    'paiement.annulation': 'Annulation de paiement',
    'paiement.double_paiement': 'Double paiement détecté',
    'paiement.montant_incoherent': 'Montant incohérent (opérateur)',
    'paiement.montant_absent': 'Montant absent (opérateur)',
    'caisse.versement': 'Versement de caisse',
    'reclamation.traitement': 'Traitement de réclamation',
    'signalement.traitement': 'Traitement de signalement',
    'notification.diffusion': 'Diffusion de notification',
    'contribuable.modification': 'Modification de contribuable',
    'administrateur.creation': 'Création de compte bureau',
    'administrateur.modification': 'Modification de compte bureau',
    'administrateur.profil': 'Modification du profil',
    'projet.creation': 'Création de projet',
    'projet.modification': 'Modification de projet',
    'projet.suppression': 'Suppression de projet',
    'parametrage.commune': 'Paramètres de la commune',
    'parametrage.taxe.tarif': 'Changement de tarif',
    'parametrage.import': 'Import du paramétrage',
  }
  if (t[a]) return t[a]
  return a.replace(/^parametrage\./, 'Paramétrage : ').replace(/\./g, ' › ').replace(/_/g, ' ')
}

/** Libellé d'un rôle du bureau (chaîne vide si inconnu). */
export function libelleRole(r: string | null | undefined): string {
  return (r && ROLES[r as Role]) || ''
}
