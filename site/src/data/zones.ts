// Zones de recherche sous-marines le long du 7e arc — données vérifiées (ATSB,
// Ocean Infinity, rapports 2014-2026). Géométries simplifiées en bandes lat × demi-
// largeur ; les limites exactes des sites OI n'ont jamais été publiées formellement.
import type { LL } from '../lib/geo'

export interface SearchZone {
  id: string
  label: string
  latN: number // borne nord (moins négative)
  latS: number // borne sud
  halfWidthNM: number // demi-largeur de part et d'autre de l'arc 7
  color: string // "r,g,b"
  period: string
  areaKm2: number
}

export const SEARCH_ZONES: SearchZone[] = [
  {
    id: 'atsb', label: 'ATSB 2014–17 · 120 000 km²',
    latN: -32.8, latS: -39.4, halfWidthNM: 26, // 27,5 NM ouest / 25 NM est ; ~130 km de large au sud, ~40 km au nord
    color: '127,166,201', period: 'oct. 2014 – 17 janv. 2017', areaKm2: 120000,
  },
  {
    id: 'oi2018', label: 'Ocean Infinity 2018 · 112 000 km²',
    latN: -25.0, latS: -36.0, halfWidthNM: 22,
    color: '95,127,159', period: 'janv. – juin 2018 (Seabed Constructor, 8 AUV)', areaKm2: 112000,
  },
  {
    id: 'oi2025', label: 'Ocean Infinity 2025–27 · 15 000 km² (~50 % fait)',
    latN: -33.0, latS: -36.0, halfWidthNM: 45,
    color: '79,201,143', period: 'févr. 2025 – … (suspendue, reprise prévue nov. 2026)', areaKm2: 15000,
  },
]

/** Statut de la recherche au 13 juillet 2026 (vérifié presse + Ocean Infinity). */
export const SEARCH_STATUS_2026 =
  "Campagne Ocean Infinity 2025-26 conclue le 8 mars 2026 sans découverte (~7 571 km² " +
  "couverts sur 15 000). Le 26 juin 2026, la Malaisie a prolongé le contrat « no find, " +
  "no fee » (70 M US$) jusqu'au 30 juin 2027 ; reprise attendue dans la fenêtre météo " +
  "novembre 2026 – avril 2027 pour les ~7 429 km² restants."

/** Points chauds proposés par les différentes analyses (vérifiés). */
export const HOTSPOTS: { pos: LL; label: string; detail: string }[] = [
  { pos: [-34.7, 93.0], label: 'Inmarsat 2014 (JoN)', detail: 'Premier ajustement BTO/BFO (~450 kt) — Ashton et al., Journal of Navigation 2014' },
  { pos: [-38.0, 88.5], label: 'DSTG 2015 (bayésien)', detail: 'Pic de la distribution a posteriori (filtre particulaire) — zone des 120 000 km² sondée 2014-17 (longitude approximative)' },
  { pos: [-35.6, 92.8], label: 'CSIRO / ATSB 2017', detail: 'Dérive BRAN2015 + essais en mer d\'un vrai flaperon — point le plus probable de la dérive' },
  { pos: [-34.2342, 93.7875], label: 'UGIB 2020 (LEP)', detail: 'BTO/BFO + carburant + dérive + météo ; LNAV 180° vrai via BEDAX, LRC FL390' },
  { pos: [-34.53, 93.84], label: 'Ulich & Iannello 2023', detail: 'Zone haute priorité (dérive raffinée + plané ≤70 NM) — base de la recherche 2025-26' },
  { pos: [-29.18, 99.85], label: 'WSPR / Godfrey (contesté)', detail: 'Méthode par ondes radio amateur, révision 2023-24 (33,2°S en 2021) — validité scientifiquement contestée, non retenue par les autorités' },
]
