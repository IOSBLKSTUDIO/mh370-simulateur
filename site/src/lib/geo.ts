// Géodésie sphérique + ECEF (WGS84) — toutes les latitudes/longitudes en degrés.

export const D2R = Math.PI / 180
export const R2D = 180 / Math.PI
export const NM_PER_DEG = 60 // 1° d'arc de grand cercle ≈ 60 NM
export const EARTH_R_M = 6371008.8 // rayon moyen (m), pour l'approx. sphérique
export const FT_TO_M = 0.3048
export const KT_TO_MS = 0.514444

export type LL = [number, number] // [lat, lon]
export type V3 = [number, number, number]

export function vec(la: number, lo: number): V3 {
  const a = la * D2R, b = lo * D2R
  return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]
}
export function ll(v: V3): LL {
  return [Math.asin(Math.max(-1, Math.min(1, v[2]))) * R2D, Math.atan2(v[1], v[0]) * R2D]
}
/** Distance angulaire de grand cercle (degrés). */
export function gc(a: LL, b: LL): number {
  const u = vec(a[0], a[1]), w = vec(b[0], b[1])
  return Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) * R2D
}
export function gcNM(a: LL, b: LL): number { return gc(a, b) * NM_PER_DEG }

export function slerp(a: LL, b: LL, f: number): LL {
  const u = vec(a[0], a[1]), w = vec(b[0], b[1])
  const d = Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))
  const g = Math.acos(d)
  if (g < 1e-7) return [a[0], a[1]]
  const s = Math.sin(g), p = Math.sin((1 - f) * g) / s, q = Math.sin(f * g) / s
  return ll([u[0] * p + w[0] * q, u[1] * p + w[1] * q, u[2] * p + w[2] * q])
}
/** Point d'arrivée depuis (la,lo) au cap brg (°) après une distance angulaire d (°). */
export function dest(la: number, lo: number, brg: number, d: number): LL {
  const f1 = la * D2R, l1 = lo * D2R, b = brg * D2R, dr = d * D2R
  const f2 = Math.asin(Math.sin(f1) * Math.cos(dr) + Math.cos(f1) * Math.sin(dr) * Math.cos(b))
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(dr) * Math.cos(f1), Math.cos(dr) - Math.sin(f1) * Math.sin(f2))
  return [f2 * R2D, ((l2 * R2D + 540) % 360) - 180]
}
export function destNM(la: number, lo: number, brg: number, dNM: number): LL {
  return dest(la, lo, brg, dNM / NM_PER_DEG)
}
/** Cap initial (°) de a vers b. */
export function brng(a: LL, b: LL): number {
  const f1 = a[0] * D2R, f2 = b[0] * D2R, dl = (b[1] - a[1]) * D2R
  const y = Math.sin(dl) * Math.cos(f2)
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)
  return (Math.atan2(y, x) * R2D + 360) % 360
}

// ---------- ECEF WGS84 ----------
const WGS_A = 6378137.0
const WGS_F = 1 / 298.257223563
const WGS_E2 = WGS_F * (2 - WGS_F)

/** lat/lon (°) + altitude (m) → ECEF (m). */
export function ecef(la: number, lo: number, hM: number): V3 {
  const f = la * D2R, l = lo * D2R
  const sf = Math.sin(f), cf = Math.cos(f)
  const N = WGS_A / Math.sqrt(1 - WGS_E2 * sf * sf)
  return [
    (N + hM) * cf * Math.cos(l),
    (N + hM) * cf * Math.sin(l),
    (N * (1 - WGS_E2) + hM) * sf,
  ]
}
export function dist3(a: V3, b: V3): number {
  const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2]
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}
export function sub3(a: V3, b: V3): V3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
export function dot3(a: V3, b: V3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
export function norm3(a: V3): number { return Math.sqrt(dot3(a, a)) }
export function unit3(a: V3): V3 { const n = norm3(a); return [a[0] / n, a[1] / n, a[2] / n] }

/**
 * Vitesse sol (kt) + route vraie (°) + vitesse verticale (ft/min) → vecteur vitesse ECEF (m/s)
 * dans le repère terrestre (ENU local converti).
 */
export function velocityECEF(la: number, lo: number, trackDeg: number, gsKt: number, vsFtMin: number): V3 {
  const f = la * D2R, l = lo * D2R, t = trackDeg * D2R
  const vE = gsKt * KT_TO_MS * Math.sin(t)
  const vN = gsKt * KT_TO_MS * Math.cos(t)
  const vU = (vsFtMin * FT_TO_M) / 60
  // ENU → ECEF
  const sf = Math.sin(f), cf = Math.cos(f), sl = Math.sin(l), cl = Math.cos(l)
  return [
    -sl * vE - sf * cl * vN + cf * cl * vU,
    cl * vE - sf * sl * vN + cf * sl * vU,
    cf * vN + sf * vU,
  ]
}

export function fmtLat(la: number): string {
  return `${Math.abs(la).toFixed(2)}°${la < 0 ? 'S' : 'N'}`
}
export function fmtLon(lo: number): string {
  return `${Math.abs(lo).toFixed(2)}°${lo < 0 ? 'O' : 'E'}`
}
export function fmtLL(p: LL): string { return `${fmtLat(p[0])} · ${fmtLon(p[1])}` }
