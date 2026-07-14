// Modèle BTO (Burst Timing Offset) — Ashton et al. 2014, Journal of Navigation.
//
//   BTO = (2/c) · (d_avion→satellite + d_satellite→GES) − K
//
// Le BTO mesure l'aller-retour du signal ; connaissant la position du satellite et
// de la station sol de Perth, chaque BTO définit un anneau de positions possibles.
import type { LL } from './geo'
import { ecef, dist3, dest, gc, FT_TO_M } from './geo'
import { C_LIGHT, BTO_K, GES_ECEF, satEcefAt, subSatAt } from '../data/inmarsat'

/** BTO prédit (µs) pour un avion à (lat, lon, alt ft) à l'instant t. */
export function predictedBTO(pos: LL, altFt: number, t: number): number {
  const ac = ecef(pos[0], pos[1], altFt * FT_TO_M)
  const sat = satEcefAt(t)
  const dUp = dist3(ac, sat)
  const dDown = dist3(sat, GES_ECEF)
  return (2 / C_LIGHT) * (dUp + dDown) * 1e6 - BTO_K
}

/** Distance avion→satellite (m) impliquée par un BTO mesuré à t. */
export function rangeFromBTO(btoMicros: number, t: number): number {
  const sat = satEcefAt(t)
  const dDown = dist3(sat, GES_ECEF)
  return ((btoMicros + BTO_K) * 1e-6 * C_LIGHT) / 2 - dDown
}

/**
 * Rayon angulaire (°) de l'anneau BTO autour du sous-point satellite, pour une
 * altitude avion donnée. Résolu par bissection sur la distance 3D réelle (WGS84),
 * le long de l'azimut sud (l'anneau n'est pas un cercle parfait sur l'ellipsoïde,
 * mais l'écart est < 0,1° — suffisant pour l'affichage).
 */
export function ringRadiusDeg(btoMicros: number, t: number, altFt: number, azimuth = 180): number {
  const target = rangeFromBTO(btoMicros, t)
  const sat = satEcefAt(t)
  const sub = subSatAt(t)
  let lo = 1, hi = 89
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2
    const p = dest(sub[0], sub[1], azimuth, mid)
    const d = dist3(ecef(p[0], p[1], altFt * FT_TO_M), sat)
    if (d < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Points (lat/lon) de l'anneau BTO entre deux azimuts depuis le sous-point satellite. */
export function ringPoints(btoMicros: number, t: number, altFt: number, az0: number, az1: number, step = 0.6): LL[] {
  const sub = subSatAt(t)
  const sat = satEcefAt(t)
  const target = rangeFromBTO(btoMicros, t)
  const pts: LL[] = []
  for (let az = az0; az <= az1; az += step) {
    // bissection courte par azimut (l'ellipsoïde déforme légèrement l'anneau)
    let lo = 1, hi = 89
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      const p = dest(sub[0], sub[1], az, mid)
      const d = dist3(ecef(p[0], p[1], altFt * FT_TO_M), sat)
      if (d < target) lo = mid
      else hi = mid
    }
    pts.push(dest(sub[0], sub[1], az, (lo + hi) / 2))
  }
  return pts
}

/** Écart (NM) entre un point et l'anneau BTO (positif = au-delà de l'anneau). */
export function crossRingNM(pos: LL, btoMicros: number, t: number, altFt: number): number {
  const sub = subSatAt(t)
  const rRing = ringRadiusDeg(btoMicros, t, altFt, gcAzimuth(sub, pos))
  return (gc(sub, pos) - rRing) * 60
}
function gcAzimuth(from: LL, to: LL): number {
  const f1 = from[0] * Math.PI / 180, f2 = to[0] * Math.PI / 180, dl = (to[1] - from[1]) * Math.PI / 180
  const y = Math.sin(dl) * Math.cos(f2)
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
}
