import L from 'leaflet'
import { STATUTS_ETABLISSEMENT } from '@/utils/format'
import type { LatLng, StatutEtablissement } from '@/types/api'

/** Anneau couvrant le monde : sert à masquer tout ce qui est hors de la commune. */
const MONDE: LatLng[] = [[89.9, -179.9], [89.9, 179.9], [-89.9, 179.9], [-89.9, -179.9]]

export type Fond = 'plan' | 'clair' | 'satellite'

export const FONDS: Record<Fond, () => L.TileLayer> = {
  plan: () => L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© OpenStreetMap',
  }),
  // CARTO (basemaps.cartocdn.com) exige désormais une clé API : on utilise le fond
  // OSM « Humanitarian » (gratuit, sans clé), clair et bien renseigné en Afrique de l'Ouest.
  clair: () => L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
    maxZoom: 19, subdomains: 'abc', attribution: '© OpenStreetMap, tuiles HOT / OSM France',
  }),
  satellite: () => L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: '© Esri, Maxar',
  }),
}

/**
 * Crée une carte limitée au territoire communal :
 *  - seul le contour de la commune est visible, l'extérieur est masqué ;
 *  - la vue ne peut pas sortir de la commune (maxBounds + viscosité maximale) ;
 *  - on ne peut pas dézoomer au-delà de la commune entière (minZoom) ;
 *  - les tuiles ne sont même pas chargées hors de l'emprise de la commune.
 */
export interface OptionsCarte {
  fond?: Fond
  masque?: boolean
  controleFonds?: boolean
  zoomInitial?: number | null
}

export interface CarteCommune {
  carte: L.Map
  limites: L.LatLngBounds
  recentrer: () => void
}

/** Contexte transmis par le composant CommuneMap (événement « pret »). */
export interface ContexteCarte {
  carte: L.Map
  L: typeof L
  limites: L.LatLngBounds
}

export function creerCarteCommune(
  el: HTMLElement,
  contour: LatLng[],
  { fond = 'clair', masque = true, controleFonds = true, zoomInitial = null }: OptionsCarte = {},
): CarteCommune {
  const limites = L.latLngBounds(contour)
  const emprise = limites.pad(0.08)

  const carte = L.map(el, {
    zoomControl: true,
    attributionControl: true,
    maxBounds: emprise,
    maxBoundsViscosity: 1.0,
    zoomSnap: 0.25,
    preferCanvas: true,
  })

  const fonds = { plan: FONDS.plan(), clair: FONDS.clair(), satellite: FONDS.satellite() }
  Object.values(fonds).forEach((c) => (c.options.bounds = limites.pad(0.25)))
  fonds[fond].addTo(carte)
  if (controleFonds) {
    L.control.layers({ 'Plan clair': fonds.clair, 'Plan détaillé': fonds.plan, Satellite: fonds.satellite }, undefined, { position: 'bottomright' }).addTo(carte)
  }
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(carte)

  // Masque : un polygone « monde » percé du contour communal.
  const panneauMasque = carte.createPane('masque')
  panneauMasque.style.zIndex = '390'
  panneauMasque.style.pointerEvents = 'none'
  if (masque) {
    L.polygon([MONDE, contour], {
      pane: 'masque', stroke: false, fillColor: '#eef2f0', fillOpacity: 1, interactive: false,
    }).addTo(carte)
  }
  const panneauContour = carte.createPane('contour')
  panneauContour.style.zIndex = '395'
  panneauContour.style.pointerEvents = 'none'
  L.polygon(contour, { pane: 'contour', color: '#0b5d3b', weight: 3, fill: false, interactive: false, dashArray: undefined }).addTo(carte)

  carte.fitBounds(limites, { padding: [16, 16] })
  const zoomCommune = carte.getBoundsZoom(limites, false, L.point(16, 16))
  carte.setMinZoom(Math.max(zoomCommune - 0.5, 10))
  if (zoomInitial) carte.setZoom(zoomInitial)

  return { carte, limites, recentrer: () => carte.fitBounds(limites, { padding: [16, 16] }) }
}

export function couleurStatut(statut: StatutEtablissement | string): string {
  return STATUTS_ETABLISSEMENT[statut as StatutEtablissement]?.couleur || '#64748b'
}

/** Couleur d'un quartier selon son taux d'établissements à jour (choroplèthe). */
export function couleurTaux(t: number | null | undefined): string {
  if (t === null || t === undefined) return '#94a3b8'
  if (t >= 0.75) return '#059669'
  if (t >= 0.55) return '#65a30d'
  if (t >= 0.4) return '#d97706'
  return '#dc2626'
}

export function icone(html: string, _classe?: string, taille = 30): L.DivIcon {
  return L.divIcon({ html, className: '', iconSize: [taille, taille], iconAnchor: [taille / 2, taille / 2], popupAnchor: [0, -taille / 2] })
}

export const SVG: Record<'marche' | 'projet', string> = {
  marche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/></svg>',
  projet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/></svg>',
}

export { L }
