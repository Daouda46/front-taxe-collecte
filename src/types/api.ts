/**
 * Types des réponses de l'API Laravel (backend-taxe-collecte, routes /api/v1/admin).
 * Dates : chaînes ISO 8601 ; montants : entiers en FCFA ; positions : [lat, lng] ou { lat, lng }.
 */

// ---------------------------------------------------------------------------
// Valeurs énumérées
// ---------------------------------------------------------------------------

export type StatutEtablissement = 'en_retard' | 'a_payer' | 'a_jour' | 'en_validation' | 'ferme'
export type StatutPaiement = 'confirme' | 'en_attente' | 'echoue' | 'annule' | 'rembourse'
export type Operateur = 'wave' | 'orange_money' | 'mtn_momo' | 'moov_money' | 'especes'
export type Canal = 'Application' | 'Agent' | 'USSD' | 'WhatsApp'
export type Frequence = 'journaliere' | 'hebdomadaire' | 'mensuelle' | 'trimestrielle' | 'annuelle'
export type Role = 'super_admin' | 'recouvrement' | 'receveur' | 'superviseur' | 'lecture'
export type Permission =
  | 'parametrage' | 'comptes' | 'agents' | 'etablissements' | 'reclamations'
  | 'signalements' | 'notifications' | 'projets' | 'caisse'
export type StatutVersement = 'a_verser' | 'verse' | 'ecart'
export type StatutReclamation = 'En cours' | 'Traitée' | 'Rejetée'
export type StatutSignalement = 'Nouveau' | 'En enquête' | 'Clos'
export type StatutProjet = 'Démarrage' | 'En cours' | 'Terminé' | 'Suspendu'
export type CibleNotification = 'tous' | 'quartier' | 'retardataires' | 'contribuable'
export type TypeNotification = 'information' | 'echeance' | 'retard' | 'projet'
export type TypeExport = 'paiements' | 'etablissements' | 'retardataires' | 'clotures' | 'contribuables' | 'agents'

/** Point [latitude, longitude]. */
export type LatLng = [number, number]
export interface Position { lat: number; lng: number }
export interface PositionDatee extends Position { at: string | null }

// ---------------------------------------------------------------------------
// Enveloppes
// ---------------------------------------------------------------------------

export interface MetaPagination {
  page: number
  pages: number
  total: number
  par_page: number
}

/** Liste paginée : `M` ajoute les indicateurs propres à chaque route. */
export interface Page<T, M = object> {
  data: T[]
  meta: MetaPagination & M
}

export interface Donnee<T> { data: T }
export interface Message { message: string }

/** Erreur renvoyée par l'API (validation 422 ou erreur métier). */
export interface ErreurApi {
  message?: string
  code?: string
  errors?: Record<string, string[]>
  [cle: string]: unknown
}

/** Corps d'une requête d'écriture (formulaire), validé par le backend. */
export type Saisie = Record<string, unknown>

/** Paramètres de requête (filtres) : les valeurs vides sont retirées avant l'envoi. */
export type Filtres = Record<string, string | number | boolean | null | undefined>

// ---------------------------------------------------------------------------
// Authentification
// ---------------------------------------------------------------------------

export interface CompteAdmin {
  id: number
  identifiant: string
  nom: string
  fonction: string | null
  role: Role
  telephone: string | null
  email: string | null
  actif: boolean
  derniere_connexion_at: string | null
  permissions: Permission[]
}

export interface Session {
  jeton: string
  profil: 'admin'
  compte: CompteAdmin
  inactivite_max_minutes?: number
}

export interface ActivationRequise {
  activation_requise: true
  jeton_activation: string
  telephone_masque: string
  longueur_code?: number
  code_test?: string
}

export interface CodeEnvoye {
  telephone_masque: string
  longueur_code?: number
  renvoi_dans?: number
  code_test?: string
}

export interface Moi { profil: string; inactivite_max_minutes: number; compte: CompteAdmin }

export interface VerificationRecu {
  authentique: boolean
  message?: string
  numero_recu?: string
  date?: string
  total?: number
  operateur?: string
  etablissement?: { code: string; nom: string }
}

// ---------------------------------------------------------------------------
// Référentiels
// ---------------------------------------------------------------------------

export interface Commune {
  id: number
  code: string
  nom: string
  region: string
  maire: string
  receveur: string
  prefixe_recu: string
  prefixe_code: string
  contour: LatLng[]
  source_contour: string | null
  taux_penalite: number
  delai_penalite_jours: number
  frais_a_charge_contribuable: boolean
  precision_gps_max_recensement: number
  precision_gps_max_trace: number
  telephone_service: string | null
  code_ussd: string | null
  whatsapp: string | null
}

export interface Quartier {
  id: number
  code: string
  nom: string
  contour: LatLng[]
  centre: LatLng | null
  centre_lat: number | null
  centre_lng: number | null
  source: string | null
  nb_etablissements: number
  nb_marches: number
}

export interface Marche {
  id: number
  code: string
  nom: string
  quartier_id: number
  quartier: string
  lat: number
  lng: number
  nb_etablissements: number
}

export interface Taxe {
  id: number
  code: string
  libelle: string
  description: string | null
  base_legale: string | null
  tarif_mensuel: number
  icone: string | null
  actif: boolean
  frequences: Frequence[]
  tarifs: Partial<Record<Frequence, number>>
  nb_assujettis: number | null
}

export interface TaxeParDefaut {
  taxe_id: number
  code?: string
  libelle?: string
  frequence_defaut: Frequence
}

export interface Categorie {
  id: number
  code: string
  libelle: string
  icone: string | null
  au_marche: boolean
  actif: boolean
  taxes: TaxeParDefaut[]
  nb_activites: number
}

export interface Activite {
  id: number
  code: string
  libelle: string
  categorie_id: number
  categorie: string
  actif: boolean
  nb_etablissements: number
}

export interface FrequenceInfo { valeur: Frequence; libelle: string; avantage: string }

export interface Referentiels {
  commune: Commune
  quartiers: Quartier[]
  marches: Marche[]
  taxes: Taxe[]
  categories: Categorie[]
  activites: Activite[]
  frequences: FrequenceInfo[]
}

// ---------------------------------------------------------------------------
// Établissements
// ---------------------------------------------------------------------------

export interface RefCourte { id: number; code: string; nom: string }
export interface CategorieCourte { id: number; code: string; libelle: string; icone: string | null }
export interface PersonneCourte { id: number; nom: string; telephone: string }

/** Établissement tel que renvoyé dans les listes et sur la carte. */
export interface EtablissementResume {
  id: number
  code: string
  nom: string
  categorie: CategorieCourte | null
  quartier: RefCourte | null
  marche: { id: number; nom: string } | null
  lieu: string | null
  position: Position
  proprietaire: { nom: string; telephone: string | null }
  contribuable: PersonneCourte | null
  origine: string
  valide: boolean
  ferme: boolean
  statut: StatutEtablissement
  statut_libelle: string
  montant_du: number
  nb_periodes_en_retard: number
  date_recensement: string | null
}

export interface MetaEtablissements {
  par_statut: Record<StatutEtablissement, number>
  montant_total_du: number
}

export interface PeriodeEcheance {
  cle: string
  debut: string
  fin: string
  libelle: string
  libelle_court: string
}

export interface SituationTaxe {
  assujettissement_id: number
  taxe: { id: number; code: string; libelle: string }
  frequence: Frequence
  exonere: boolean
  montant_periode: number
  courante: PeriodeEcheance | null
  courante_payee: boolean
  retards: PeriodeEcheance[]
  nb_impayes: number
  penalites: number
  montant_du: number
  en_retard: boolean
  non_encore_due: boolean
  frequence_a_venir: Frequence | null
  date_effet_changement: string | null
}

export interface Assujettissement {
  id: number
  taxe: { id: number; code: string; libelle: string }
  frequence: Frequence
  frequences_autorisees: Frequence[]
  date_debut: string
  exonere: boolean
  motif_exoneration: string | null
  actif: boolean
  nb_periodes_payees: number
}

export interface ControleEtablissement {
  id: number
  date: string
  resultat: string
  type_constat: string | null
  montant_du: number
  commentaire: string | null
  mise_en_demeure: boolean
  echeance_demeure: string | null
  agent: { matricule: string; nom: string } | null
}

export interface Etablissement extends Omit<EtablissementResume, 'position' | 'contribuable'> {
  activite: { id: number; code: string; libelle: string } | null
  emplacement: string | null
  position: Position & { precision?: number | null }
  superficie: number | null
  rattache: boolean
  prochaine_echeance: string | null
  taxes: SituationTaxe[]
  photo_facade: string | null
  motif_rejet: string | null
  valide_at: string | null
  ferme_depuis: string | null
  contribuable: (PersonneCourte & { code: string }) | null
  recenseur: { id: number; matricule: string; nom: string } | null
  assujettissements: Assujettissement[]
  paiements: Paiement[]
  controles: ControleEtablissement[]
  reclamations: Array<{ id: number; numero: string; type: string; statut: StatutReclamation; created_at: string }>
}


// ---------------------------------------------------------------------------
// Contribuables
// ---------------------------------------------------------------------------

export interface Contribuable {
  id: number
  code: string
  nom: string
  prenoms: string
  nom_complet: string
  initiales: string
  telephone: string
  cni: string | null
  langue: string
  notif_push: boolean
  notif_sms: boolean
  actif: boolean
  telephone_verifie: boolean
  nb_etablissements?: number
  total_paye?: number
  derniere_connexion_at: string | null
  inscrit_le: string
}

export interface ContribuableDetail extends Contribuable {
  en_regle: boolean
  montant_total_du: number
  etablissements: EtablissementResume[]
  paiements: Paiement[]
  reclamations: Array<{ id: number; numero: string; type: string; statut: StatutReclamation; created_at: string }>
}

// ---------------------------------------------------------------------------
// Agents et tournées
// ---------------------------------------------------------------------------

export interface ActiviteJour { encaisse: number; especes: number; nb_recus: number; nb_controles: number }

export interface ServiceResume {
  uuid: string
  debut: string
  fin: string | null
  en_cours: boolean
  duree_secondes: number | null
  source: string | null
  distance_m: number
  nb_points: number
  nb_points_hors_commune: number
  derniere_position: PositionDatee | null
  motif_fin: string | null
}

export interface ServiceListe extends ServiceResume { nb_controles: number; nb_paiements: number; encaisse: number }

export interface Agent {
  id: number
  matricule: string
  nom: string
  telephone: string
  fonction: string | null
  objectif_controles: number
  objectif_montant: number
  plaques_restantes: number
  autorise_especes: boolean
  plafond_especes: number
  actif: boolean
  telephone_verifie: boolean
  derniere_connexion_at: string | null
  quartiers: Array<{ id: number; code: string; nom: string }>
  en_service: boolean
  service_en_cours: string | null
  jour: ActiviteJour
}

export interface AgentDetail extends Omit<Agent, 'service_en_cours'> {
  service_en_cours: ServiceResume | null
  trente_jours: {
    encaisse: number
    nb_recus: number
    nb_controles: number
    nb_mises_en_demeure: number
    par_jour: Array<{ date: string; encaisse: number; nb_controles: number }>
  }
  nb_etablissements_recenses: number
}

export interface Tournee extends ServiceResume {
  agent: { id: number; matricule: string; nom: string; telephone: string }
  points: Array<Position & { precision: number | null; dans_commune: boolean; at: string }>
  controles: Array<{
    id: number
    date: string
    etablissement: RefCourte
    resultat: string
    type_constat: string | null
    montant_du: number
    mise_en_demeure: boolean
    position: Position | null
  }>
  paiements: Array<{
    uuid: string
    numero_recu: string | null
    date: string
    etablissement: RefCourte
    operateur: Operateur
    operateur_libelle: string
    statut: StatutPaiement
    total: number
    position: Position | null
  }>
}

export interface AgentCarte {
  id: number
  matricule: string
  nom: string
  telephone: string
  en_service: boolean
  position: PositionDatee | null
  service: {
    uuid: string
    debut: string
    distance_m: number
    nb_points: number
    nb_points_hors_commune: number
    trace: LatLng[]
  } | null
}

export interface Controle {
  id: number
  uuid: string
  date: string
  agent: { id: number; matricule: string; nom: string } | null
  etablissement: RefCourte & { quartier: string | null }
  resultat: string
  type_constat: string | null
  montant_du: number
  commentaire: string | null
  photo: string | null
  mise_en_demeure: boolean
  echeance_demeure: string | null
  position: Position | null
  service: number | null
}

export interface MetaControles {
  nb_constats: number
  nb_mises_en_demeure: number
  montant_du_constate: number
  types_constat: string[]
}

// ---------------------------------------------------------------------------
// Paiements, caisse, rapprochement
// ---------------------------------------------------------------------------

export interface PeriodePayee { cle: string; libelle: string; penalite: number }

export interface LignePaiement {
  taxe_code: string
  taxe_libelle: string
  frequence: Frequence
  nb_periodes: number
  periodes: PeriodePayee[]
  montant_periode: number
  montant: number
  penalite: number
}

export interface Paiement {
  uuid: string
  numero_recu: string | null
  statut: StatutPaiement
  statut_libelle: string
  operateur: Operateur
  operateur_libelle: string
  canal: Canal
  reference_operateur: string | null
  date: string
  confirme_le: string | null
  motif_echec: string | null
  telephone_payeur: string | null
  etablissement?: RefCourte
  agent?: { id?: number; matricule: string; nom: string } | null
  lignes?: LignePaiement[]
  montant_taxes: number
  penalites: number
  frais: number
  total: number
  qr: string | null
  contribuable?: PersonneCourte | null
}

export interface WebhookResume {
  id: number
  evenement: string
  signature_valide: boolean
  traite: boolean
  erreur: string | null
  recu_at: string
}

export interface PaiementDetail extends Paiement {
  etablissement: RefCourte
  lignes: LignePaiement[]
  service: string | null
  position: Position | null
  synchronise_at: string | null
  annulation: { motif: string; par: string; le: string; periodes_liberees: number } | null
  periodes_deja_payees: string[] | null
  webhooks: WebhookResume[]
  historique: Array<{ action: string; apres: Record<string, unknown> | null; created_at: string }>
}

export interface MetaPaiements {
  total_confirme: number
  nb_confirme: number
  frais: number
  penalites: number
  par_operateur: Array<{ operateur: Operateur; libelle: string; nb: number; total: number }>
}

export interface Cloture {
  id: number
  agent: { id: number; matricule: string; nom: string } | null
  date_journee: string
  cloture_at: string
  total_especes: number
  total_mobile_money: number
  nb_recus: number
  statut_versement: StatutVersement
  montant_verse: number | null
  ecart: number | null
  verse_at: string | null
  recu_par: string | null
  observation: string | null
}

export interface MetaClotures {
  a_verser: { nb: number; montant: number }
  verse: { nb: number; montant: number }
  ecart: { nb: number; montant: number }
}

export interface CaisseJour {
  date: string
  data: Array<{
    agent: { id: number; matricule: string; nom: string; actif: boolean }
    especes: number
    mobile_money: number
    nb_recus: number
    objectif: number
    plafond_especes: number
    cloture: Cloture | null
  }>
  totaux: { especes: number; mobile_money: number; nb_recus: number; nb_clotures: number }
}

export interface LigneRapprochement {
  operateur: Operateur
  libelle: string
  jour: string
  nb_confirmes: number
  montant: number
  frais: number
  nb_echoues: number
  nb_en_attente: number
  sans_reference: number
}

export interface Rapprochement {
  du: string
  au: string
  data: LigneRapprochement[]
  totaux: Array<{ operateur: Operateur; libelle: string; nb_confirmes: number; montant: number; frais: number; nb_echoues: number }>
  webhooks_non_traites: number
  doubles_paiements: number
  montants_incoherents: number
}

export interface Webhook extends WebhookResume {
  operateur: Operateur
  reference: string | null
  paiement: { uuid: string; numero_recu: string | null; total: number; statut: StatutPaiement } | null
  payload: unknown
}

// ---------------------------------------------------------------------------
// Relation usagers
// ---------------------------------------------------------------------------

export interface Reclamation {
  id: number
  numero: string
  type: string
  description: string
  piece_jointe: string | null
  statut: StatutReclamation
  reponse: string | null
  contribuable: PersonneCourte | null
  etablissement: RefCourte | null
  paiement: { uuid: string; numero_recu: string | null; total: number } | null
  traite_par: string | null
  traite_at: string | null
  created_at: string
  delai_heures: number
  hors_delai: boolean
}

export interface Signalement {
  id: number
  reference: string
  type: string
  description: string
  statut: StatutSignalement
  suite_donnee: string | null
  anonyme: boolean
  contribuable: PersonneCourte | null
  agent: { id: number; matricule: string; nom: string } | null
  matricule_saisi: string | null
  traite_par: string | null
  created_at: string
}

export interface MetaSuivi<S extends string> { par_statut: Record<S, number>; types: string[] }

export interface NotificationDiffusee {
  id: number
  created_at: string
  cible: CibleNotification
  quartier_id: number | null
  titre: string
  message: string
  nb_destinataires: number
  nb_sms: number
  par: string
}

export interface Diffusion {
  cible: CibleNotification
  quartier_id?: number | '' | null
  contribuable_id?: number | '' | null
  titre: string
  message: string
  type?: TypeNotification
  sms?: boolean
}

export interface Projet {
  id: number
  titre: string
  description: string | null
  quartier: { id: number; nom: string } | null
  quartier_id: number | null
  lat: number | null
  lng: number | null
  budget: number
  avancement: number
  part_taxes: number
  statut: StatutProjet
  icone: string | null
  date_debut: string | null
  date_fin_prevue: string | null
  publie: boolean
}

// ---------------------------------------------------------------------------
// Pilotage
// ---------------------------------------------------------------------------

export interface PaiementRecent {
  uuid: string
  numero_recu: string | null
  date: string
  etablissement: RefCourte
  operateur: Operateur
  operateur_libelle: string
  canal: Canal
  statut: StatutPaiement
  statut_libelle: string
  total: number
  agent: { matricule: string; nom: string } | null
}

export interface TableauDeBord {
  encaissements: { jour: number; nb_jour: number; mois: number; nb_mois: number; mois_precedent: number; en_attente: number }
  etablissements: { total: number; par_statut: Record<StatutEtablissement, number>; taux_a_jour: number | null; montant_total_du: number }
  agents: { actifs: number; en_service: number }
  a_traiter: { validations: number; reclamations: number; signalements: number; versements: number; montant_a_verser: number }
  evolution: Array<{ mois: string; total: number; nb: number }>
  par_operateur_mois: Array<{ operateur: Operateur; libelle: string; total: number; nb: number }>
  par_quartier_mois: Array<{ quartier: string; total: number; nb: number }>
  derniers_paiements: PaiementRecent[]
}

export interface Carte {
  commune: { id: number; nom: string; region: string; contour: LatLng[]; source_contour: string | null }
  quartiers: Array<{
    id: number
    code: string
    nom: string
    centre: LatLng | null
    contour: LatLng[]
    nb_etablissements: number
    nb_en_retard: number
    taux_a_jour: number | null
    montant_du: number
  }>
  marches: Array<{ id: number; code: string; nom: string; quartier: string; position: LatLng; nb_etablissements: number }>
  etablissements: EtablissementResume[]
  agents: AgentCarte[]
  projets: Array<{ id: number; titre: string; statut: StatutProjet; avancement: number; budget: number; position: LatLng; publie: boolean }>
}

export interface Statistiques {
  du: string
  au: string
  resume: {
    total: number
    nb: number
    frais: number
    penalites: number
    application: number
    agents: number
    nb_etablissements: number
    nb_a_jour: number
    nb_en_retard: number
    taux_a_jour: number | null
    montant_du: number
  }
  par_jour: Array<{ jour: string; total: number; nb: number }>
  par_quartier: Array<{
    quartier_id: number
    quartier: string
    total: number
    nb: number
    nb_etablissements: number
    nb_a_jour: number
    nb_en_retard: number
    taux_a_jour: number | null
    montant_du: number
  }>
  par_taxe: Array<{ taxe_id: number; code: string; libelle: string; total: number; penalites: number; nb_periodes: number; nb_assujettis: number }>
  par_operateur: Array<{ operateur: Operateur; libelle: string; total: number; nb: number }>
  par_canal: Array<{ canal: Canal; total: number; nb: number }>
  par_agent: Array<{ agent_id: number; matricule: string; nom: string; total: number; nb: number; especes: number }>
  evolution: Array<{ mois: string; total: number; nb: number; mobile_money: number; especes: number }>
}

// ---------------------------------------------------------------------------
// Journaux et comptes
// ---------------------------------------------------------------------------

export interface EntreeAudit {
  id: number
  action: string
  acteur_type: string | null
  acteur: string | null
  cible_type: string | null
  cible_id: number | null
  avant: Record<string, unknown> | null
  apres: Record<string, unknown> | null
  ip: string | null
  created_at: string
}

export interface SmsEnvoye {
  id: number
  telephone: string
  objet: string
  message: string
  statut: 'en_file' | 'envoye' | 'echoue'
  erreur: string | null
  created_at: string
}

export interface RoleInfo { valeur: Role; libelle: string; description: string }

export interface AdministrateurSaisie {
  identifiant?: string
  nom: string
  fonction?: string | null
  email?: string | null
  telephone?: string | null
  code?: string | null
  role: Role
  actif?: boolean
}

export interface ProfilSaisie {
  nom?: string
  email?: string | null
  telephone?: string | null
  code_actuel?: string
  code?: string
  code_confirmation?: string
}

export interface CommuneSaisie extends Partial<Omit<Commune, 'id' | 'code' | 'prefixe_recu' | 'prefixe_code'>> {}

/** Ressources de paramétrage gérées par les routes génériques creer / modifier / supprimer. */
export type TypeParametrage = 'quartiers' | 'marches' | 'taxes' | 'categories' | 'activites'
