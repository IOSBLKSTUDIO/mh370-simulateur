// Données du vol MH370 (9M-MRO, 8 mars 2014) — trajectoire connue et chronologie.
// Sources : SIR Malaisie 2018, ATSB 2017, logs Inmarsat. Heures en heures UTC décimales.
import type { LL } from '../lib/geo'
import { gc, slerp } from '../lib/geo'

export const T_TAKEOFF = 16.6953 // 16:41:43 UTC
export const T_ARC1 = 18.46831 // 18:28:05.90 UTC — arc 1 (Boeing Table 1)
export const T_MEFE = 24.2917 // ~00:17:30 UTC — épuisement carburant estimé (ATSB)
export const T_ARC7 = 24.32484 // 00:19:29.42 UTC — dernier log-on partiel
export const T_IMPACT = 24.35 // ~00:22 — impact estimé
export const T_MAX = 24.45

/** Point le plus probable (dérive CSIRO / ATSB 2017) — jamais confirmé. */
export const END_CSIRO: LL = [-35.6, 92.8]

/** Trajectoire radar/ADS-B connue : [heure UTC, lat, lon]. */
export const WP: [number, number, number][] = [
  [16.6953, 2.746, 101.710],
  [17.3536, 6.937, 103.585],
  [17.3950, 6.930, 103.300],
  [17.4400, 6.720, 102.950],
  [17.6000, 6.100, 102.200],
  [17.8667, 5.300, 100.280],
  [18.0333, 5.674, 98.940],
  [18.2167, 6.178, 97.577],
  [18.3700, 6.570, 96.340],
  [18.4767, 6.775, 95.478],
  [18.6100, 7.110, 94.417],
  [18.6667, 7.050, 94.200],
]
export const T_LAST_RADAR = 18.3700 // 18:22:12 UTC — dernier écho radar militaire
export const LAST_RADAR: LL = [6.577655, 96.340864] // position SIR 2018, 10 NM après MEKAR
export const T_FMT = 18.6667 // virage final vers le sud (fenêtre 18:28–18:40, valeur d'affichage)

/** Position interpolée sur la trajectoire radar connue (t ≤ T_FMT). */
export function radarPosAt(t: number): LL {
  if (t <= WP[0][0]) return [WP[0][1], WP[0][2]]
  for (let i = 0; i < WP.length - 1; i++) {
    if (t <= WP[i + 1][0]) {
      return slerp([WP[i][1], WP[i][2]], [WP[i + 1][1], WP[i + 1][2]], (t - WP[i][0]) / (WP[i + 1][0] - WP[i][0]))
    }
  }
  return [WP[WP.length - 1][1], WP[WP.length - 1][2]]
}

/** Distance parcourue (NM) le long de la trajectoire radar jusqu'à t. */
export function radarDistAt(t: number): number {
  let cum = 0
  let prev: LL = [WP[0][1], WP[0][2]]
  const step = 1 / 120
  for (let x = WP[0][0] + step; x <= Math.min(t, WP[WP.length - 1][0]); x += step) {
    const p = radarPosAt(x)
    cum += gc(prev, p) * 60
    prev = p
  }
  return cum
}

/** Chronologie : [t, UTC, MYT, titre, détail, type c|i|a|al]. */
export const EVENTS: [number, string, string, string, string, string][] = [
  [16.6953, '16:41', '00:41', 'Décollage de Kuala Lumpur', 'Piste 32R, cap sur Pékin — 239 personnes à bord', 'c'],
  [17.0167, '17:01', '01:01', 'Croisière établie', 'FL350 (~10 700 m), Mach 0,82', 'c'],
  [17.1247, '17:07', '01:07', 'Dernière transmission ACARS', 'Le rapport suivant, attendu à 17:37, ne sera jamais émis', 'c'],
  [17.3250, '17:19', '01:19', 'Dernier contact radio', '« Good night Malaysian three seven zero »', 'c'],
  [17.3536, '17:21', '01:21', 'Transpondeur coupé', 'Disparition des écrans civils au point IGARI', 'c'],
  [17.4200, '17:25', '01:25', 'Demi-tour', 'Virage serré au sud-ouest — suivi par le radar militaire', 'c'],
  [17.8667, '17:52', '01:52', 'Passage au sud de Penang', 'Remontée du détroit de Malacca, plein nord-ouest', 'c'],
  [18.3700, '18:22', '02:22', 'Dernier écho radar', '10 NM après le point MEKAR — sortie de toute couverture', 'c'],
  [18.4242, '18:25', '02:25', 'Reconnexion SATCOM — arc 1', 'Le terminal satellite redémarre et se reconnecte à Inmarsat', 'a'],
  [18.6500, '18:39', '02:39', 'Appel satellite sans réponse', 'Tentative de Malaysia Airlines restée vaine', 'i'],
  [18.6667, '18:40', '02:40', 'Virage final vers le sud', "Déduit de l'effet Doppler (BFO) — début du corridor sud", 'i'],
  [19.6842, '19:41', '03:41', 'Handshake — arc 2', 'Interrogation automatique du réseau Inmarsat', 'a'],
  [20.6847, '20:41', '04:41', 'Handshake — arc 3', '', 'a'],
  [21.6908, '21:41', '05:41', 'Handshake — arc 4', '', 'a'],
  [22.6894, '22:41', '06:41', 'Handshake — arc 5', '', 'a'],
  [23.2333, '23:14', '07:14', '2e appel sans réponse', '', 'i'],
  [24.1833, '00:11', '08:11', 'Handshake — arc 6', '', 'a'],
  [24.2917, '00:17', '08:17', 'Épuisement carburant estimé', 'Extinction des deux réacteurs (MEFE, modèle ATSB)', 'i'],
  [24.3247, '00:19', '08:19', '7e arc — dernier signal', "Log-on partiel attribué au démarrage de l'APU ; descente très rapide (BFO)", 'al'],
  [24.3500, '~00:22', '~08:22', 'Impact estimé', 'Position la plus probable (dérive CSIRO / ATSB) — jamais confirmée', 'al'],
]

export const FUEL_AT_TAKEOFF_KG = 49100 // SIR 2018
export const FUEL_AT_1707_KG = 43800 // dernier rapport ACARS 17:06:43

export function hhmmss(h: number): string {
  h = ((h % 24) + 24) % 24
  const H = Math.floor(h), M = Math.floor((h - H) * 60), S = Math.floor(((h - H) * 60 - M) * 60)
  const p = (n: number) => (n < 10 ? '0' : '') + n
  return `${p(H)}:${p(M)}:${p(S)}`
}
export function hhmm(h: number): string {
  h = ((h % 24) + 24) % 24
  const H = Math.floor(h), M = Math.round((h - H) * 60)
  const p = (n: number) => (n < 10 ? '0' : '') + n
  return M === 60 ? `${p((H + 1) % 24)}:00` : `${p(H)}:${p(M)}`
}
