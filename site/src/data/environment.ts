// Environnement : déclinaison magnétique et vents en altitude — DONNÉES VÉRIFIÉES.
//
// Déclinaison : IGRF-14, époque 2014.18 (mars 2014), altitude 10,7 km — grille 5°,
// spot-checkée contre le calculateur NOAA (−35°/95°E : −19,18 vs −19,1 ; −20°/90°E :
// −8,29 vs −8,3). Négatif = déclinaison OUEST ; route vraie = route magnétique + décl.
//
// Vents : réanalyse NCEP/NCAR R1, niveau 250 hPa (≈ FL340), 2014-03-08 00:00 UTC —
// alizés d'est faibles près de l'équateur, zone calme ~15-20°S, jet subtropical
// d'ouest fort au sud de 25°S (~57 kt à 30°S, 84-90 kt à 40°S).

export interface Grid {
  lat0: number; lat1: number; nLat: number
  lon0: number; lon1: number; nLon: number
  v: number[] // ligne par ligne, lat0→lat1
}

function sample(g: Grid, lat: number, lon: number): number {
  const fy = Math.max(0, Math.min(g.nLat - 1.001, ((lat - g.lat0) / (g.lat1 - g.lat0)) * (g.nLat - 1)))
  const fx = Math.max(0, Math.min(g.nLon - 1.001, ((lon - g.lon0) / (g.lon1 - g.lon0)) * (g.nLon - 1)))
  const y = Math.floor(fy), x = Math.floor(fx)
  const dy = fy - y, dx = fx - x
  const at = (yy: number, xx: number) => g.v[yy * g.nLon + xx]
  return at(y, x) * (1 - dy) * (1 - dx) + at(y, x + 1) * (1 - dy) * dx + at(y + 1, x) * dy * (1 - dx) + at(y + 1, x + 1) * dy * dx
}

/** Déclinaison magnétique (°, négatif = ouest) — IGRF-14, 2014.18, alt 10,7 km. */
export const DECL_GRID: Grid = {
  lat0: 0, lat1: -40, nLat: 9,
  lon0: 80, lon1: 105, nLon: 6,
  v: [
    // 80E    85E    90E    95E    100E   105E
    -3.7, -3.0, -2.1, -1.1, -0.2, 0.4,      // 0
    -5.1, -4.1, -2.9, -1.6, -0.4, 0.5,      // 5S
    -7.0, -5.6, -4.0, -2.4, -0.8, 0.3,      // 10S
    -9.6, -7.8, -5.8, -3.7, -1.8, -0.3,     // 15S
    -13.1, -10.8, -8.3, -5.7, -3.4, -1.5,   // 20S
    -17.8, -15.0, -11.9, -8.8, -5.8, -3.4,  // 25S
    -23.9, -20.6, -16.9, -13.1, -9.5, -6.3, // 30S
    -31.3, -27.7, -23.6, -19.1, -14.7, -10.6, // 35S
    -39.6, -36.2, -32.0, -27.1, -22.0, -16.8, // 40S
  ],
}
export function declination(lat: number, lon: number): number {
  return sample(DECL_GRID, lat, lon)
}

// Vents NCEP/NCAR R1 250 hPa, 2014-03-08 00Z : [lat, lon, direction MÉTÉO (d'où vient
// le vent, °vrai), vitesse kt] — convertis en composantes u (vers l'est) / v (vers le nord).
const WIND_RAW: [number, number, number, number][] = [
  [0, 90.0, 91, 16.3], [0, 92.5, 86, 21.6], [0, 95.0, 78, 26.0],
  [-5, 90.0, 70, 14.1], [-5, 92.5, 78, 13.9], [-5, 95.0, 82, 14.3],
  [-10, 90.0, 84, 12.1], [-10, 92.5, 85, 10.5], [-10, 95.0, 81, 11.0],
  [-15, 90.0, 105, 8.3], [-15, 92.5, 104, 6.2], [-15, 95.0, 53, 3.9],
  [-20, 90.0, 245, 8.3], [-20, 92.5, 189, 8.7], [-20, 95.0, 176, 9.0],
  [-25, 90.0, 270, 35.6], [-25, 92.5, 261, 30.1], [-25, 95.0, 257, 24.4],
  [-30, 90.0, 262, 54.2], [-30, 92.5, 261, 57.2], [-30, 95.0, 264, 59.0],
  [-35, 90.0, 240, 42.8], [-35, 92.5, 242, 45.5], [-35, 95.0, 249, 48.9],
  [-40, 90.0, 236, 76.2], [-40, 92.5, 240, 84.0], [-40, 95.0, 245, 90.4],
]

const D2R = Math.PI / 180
const WIND_U: Grid = { lat0: 0, lat1: -40, nLat: 9, lon0: 90, lon1: 95, nLon: 3, v: [] }
const WIND_V: Grid = { lat0: 0, lat1: -40, nLat: 9, lon0: 90, lon1: 95, nLon: 3, v: [] }
for (const [, , from, kt] of WIND_RAW) {
  WIND_U.v.push(-kt * Math.sin(from * D2R))
  WIND_V.v.push(-kt * Math.cos(from * D2R))
}

/** Vent [u vers l'est, v vers le nord] en kt à niveau de croisière. */
export function wind(lat: number, lon: number, _altFt: number): [number, number] {
  return [sample(WIND_U, lat, lon), sample(WIND_V, lat, lon)]
}
