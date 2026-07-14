// Modèle pédagogique de dérive océanique — d'après CSIRO (D. Griffin), rapports
// Part I-III 2016-2017 : modèle BRAN2015, bouées GDP, essais en mer d'un VRAI flaperon
// de B777 (Hobart, févr. 2017 — il dérive ~20° à gauche du vent, plus vite que les
// répliques). Valeurs temps interpolées des courbes de probabilité CSIRO (Fig. 3.2) —
// score de compatibilité pédagogique, PAS des sorties CSIRO verbatim.

/** [latitude d'impact, mois médians vers La Réunion, incertitude ± mois] */
export const DRIFT_TO_REUNION: [number, number, number][] = [
  [-24, 32, 5],
  [-28, 26, 3],
  [-30, 20, 2],
  [-32, 17.5, 1.5],
  [-34, 17, 1],
  [-35.6, 16.5, 0.8],
  [-38, 17, 1],
  [-40, 18.5, 1.5],
  [-42, 20, 2],
]

/** Compatibilité globale CSIRO (0-1) par latitude — timing Réunion × absence de débris en Australie. */
export const DRIFT_COMPAT: [number, number][] = [
  [-24, 0.03], [-25, 0.05], [-28, 0.25], [-30, 0.55], [-32, 0.85],
  [-34, 0.95], [-35.6, 1.0], [-37, 0.8], [-38, 0.6], [-39, 0.3], [-40, 0.1], [-42, 0.03],
]

/** Le flaperon a été retrouvé à La Réunion 508 jours (16,7 mois) après la disparition. */
export const OBSERVED_REUNION_MONTHS = 16.7

/**
 * Contraintes clés (CSIRO 2016-17) — approximations dérivées des courbes de
 * probabilité, pas des seuils nets publiés :
 *  - au sud de ~39°S : les débris auraient atteint l'Australie occidentale —
 *    or AUCUN des 21 débris identifiés n'y a été retrouvé ;
 *  - au nord de ~30°S : arrivée à La Réunion bien plus tardive que juillet 2015
 *    (« moins cohérent mais pas incohérent » entre 30,5°S et 26°S) ;
 *  - fenêtre la plus cohérente : ~32°S à ~36°S, maximum vers 35,6°S.
 */
export const DRIFT_LAT_MIN = -39
export const DRIFT_LAT_MAX = -30
export const DRIFT_BEST = -35.6

/**
 * Étude isotopique des anatifes du flaperon (Al-Qattan et al. 2023, AGU Advances) :
 * la coquille enregistre un passage d'eaux CHAUDES (~26-27 °C) vers plus FROIDES
 * (~23-24 °C) → dérive venant de latitudes plus australes — COHÉRENT avec la zone
 * CSIRO ~35°S. Caveat : seuls les jeunes anatifes (~5 derniers mois) ont été analysés.
 */
export const BARNACLE_NOTE =
  "L'analyse isotopique des anatifes (2023) montre un passage d'eaux chaudes vers des eaux " +
  "plus froides — cohérent avec une origine australe (~35°S). Les anatifes les plus anciens, " +
  "qui trancheraient définitivement, n'ont jamais été analysés."

/** Flèches schématiques des courants (gyre sud-indien, anti-horaire) : [lat, lon, cap°, label?] */
export const CURRENT_ARROWS: [number, number, number, string?][] = [
  [-14, 100, 270, 'Courant sud-équatorial (10-55 cm/s)'],
  [-13, 90, 270],
  [-12, 80, 275],
  [-13, 70, 280],
  [-15, 60, 265],
  [-20, 52, 200, 'Courant est-malgache'],
  [-27, 48, 205],
  [-32, 38, 225, 'Agulhas (100-200 cm/s)'],
  [-30, 60, 130],
  [-33, 75, 110, "Retour vers l'est (gyre)"],
  [-33, 90, 95],
  [-32, 105, 60],
  [-25, 110, 350],
  [-18, 106, 320],
]

export function driftMonthsAt(lat: number): { median: number; sigma: number } {
  const t = DRIFT_TO_REUNION
  if (lat >= t[0][0]) return { median: t[0][1], sigma: t[0][2] }
  for (let i = 0; i < t.length - 1; i++) {
    if (lat <= t[i][0] && lat >= t[i + 1][0]) {
      const f = (t[i][0] - lat) / (t[i][0] - t[i + 1][0])
      return {
        median: t[i][1] + (t[i + 1][1] - t[i][1]) * f,
        sigma: t[i][2] + (t[i + 1][2] - t[i][2]) * f,
      }
    }
  }
  return { median: t[t.length - 1][1], sigma: t[t.length - 1][2] }
}
