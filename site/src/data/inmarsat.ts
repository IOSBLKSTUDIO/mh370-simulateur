// Données Inmarsat (satellite 3-F1) : handshakes BTO/BFO, éphéméride officielle,
// constantes — sources primaires : Ashton et al. 2014 (J. Navigation, Tables 1-9),
// ATSB juin 2014 (Tables 1, 3, 4), DSTG « Bayesian Methods » (Table 10.1), Holland
// (arXiv:1702.02432). L'implémentation reproduit la Table 9 d'Ashton à ~±2 Hz.
import type { LL, V3 } from '../lib/geo'

export const C_LIGHT = 299792458 // m/s

/** Station sol (GES) Inmarsat de Perth — ECEF officiel (Ashton Table 2), mètres. */
export const GES_ECEF: V3 = [-2368800, 4881100, -3342000]
export const GES_LL: LL = [-31.8042, 115.8873]

/**
 * Position nominale supposée par l'AES pour sa compensation Doppler :
 * géostationnaire parfait à 64,5°E, altitude 35 788,122 km (DSTG §5.3).
 */
export const SAT_NOMINAL_LL: LL = [0, 64.5]
export const SAT_NOMINAL_R = 42166259 // m (6378,137 + 35 788,122 km)

/** Fréquences (Hz) — Ashton §4.1. */
export const F_UPLINK = 1646.6525e6 // L-band avion → satellite
export const F_DOWNLINK = 3615.1525e6 // C-band satellite → GES Perth

/** Constante de calibration BTO (µs) : BTO = 2·(d_up + d_down)/c·1e6 − K.
 *  Calibrée sur 17 mesures au sol à KLIA (Ashton Table 3). */
export const BTO_K = 495679

/** Écarts-types de mesure (DSTG Table 10.1). */
export const SIGMA_BTO = 29 // µs (canal R1200)
export const SIGMA_BTO_LOGON = 62 // µs (log-on R600 corrigé)
export const SIGMA_BFO = 7 // Hz (valeur filtre DSTG ; σ empirique 4,3 Hz + dérive du biais)

export interface Handshake {
  t: number // heure UTC décimale
  label: string
  bto: number | null // µs, corrigé si log-on
  bfo: number | null // Hz
  sigmaBto: number
  isLogon: boolean
  useBfo: boolean
}

/**
 * Les 7 « arcs ». BTO bruts et corrections (Ashton Table 1, DSTG §5.2) :
 *  - Arc 1 : burst R1200 propre de 18:28:05.9 (BTO 12500, σ29). Le BFO 144 Hz est
 *    utilisé par le DSTG (rejeté seulement 18:25:34 et 00:19:xx) — on le garde.
 *  - Arc 7 : log-on request R600 00:19:29.42, brut 23000 µs → corrigé −4600 = 18400 µs
 *    (σ 63). Le BFO 182 Hz (transitoire OCXO possible) ne sert qu'à l'analyse de descente.
 *  - 00:19:37.4 : brut 49660 µs, correction −4×7820 = 18380 µs (DSTG) ou −4×7812,5 =
 *    18410 µs (UGIB) — non utilisé comme contrainte (σ 43, redondant avec l'arc 7).
 */
export const HANDSHAKES: Handshake[] = [
  { t: 18.46831, label: 'Arc 1 · 18:28:06', bto: 12500, bfo: 144, sigmaBto: 29, isLogon: false, useBfo: true },
  { t: 19.68414, label: 'Arc 2 · 19:41:03', bto: 11500, bfo: 111, sigmaBto: 29, isLogon: false, useBfo: true },
  { t: 20.68469, label: 'Arc 3 · 20:41:05', bto: 11740, bfo: 141, sigmaBto: 29, isLogon: false, useBfo: true },
  { t: 21.69081, label: 'Arc 4 · 21:41:27', bto: 12780, bfo: 168, sigmaBto: 29, isLogon: false, useBfo: true },
  { t: 22.68942, label: 'Arc 5 · 22:41:22', bto: 14540, bfo: 204, sigmaBto: 29, isLogon: false, useBfo: true },
  { t: 24.18331, label: 'Arc 6 · 00:11:00', bto: 18040, bfo: 252, sigmaBto: 29, isLogon: false, useBfo: true },
  { t: 24.32484, label: 'Arc 7 · 00:19:29', bto: 18400, bfo: 182, sigmaBto: 63, isLogon: true, useBfo: false },
]

/**
 * BFO des appels téléphoniques sans réponse (canal C, pas de BTO) :
 *  - 18:39:53–18:40:56 : 51 mesures, 86–90 Hz, moyenne 88 Hz — virage sud déjà
 *    effectué si vol en palier (l'alternative « descente en cap NW » existe) ;
 *  - 23:13:58–23:15:02 : 29 mesures, 216–222 Hz, moyenne 217 Hz.
 */
export const PHONE_BFO = [
  { t: 18.6661, bfo: 88, sigma: 5 },
  { t: 23.2342, bfo: 217, sigma: 5 },
]

/**
 * δf_sat + δf_AFC (Hz) : oscillateur satellite + compensation EAFC de Perth,
 * MESURÉS par Inmarsat via le canal pilote (ATSB juin 2014 Table 4 + Ashton Table 9
 * pour 18:40 et 23:14). Interpolation linéaire entre les points.
 */
const AFC_TABLE: [number, number][] = [
  [16.5, 29.1], [16.7, 27.6], [16.9167, 25.8], [17.1167, 24.1],
  [18.4167, 10.7], [18.6661, 8.0], [19.6833, -0.5], [20.6833, -1.5],
  [21.6833, -18.0], [22.6833, -28.5], [23.2333, -33.0], [24.1833, -37.7], [24.3167, -37.8],
]
export function afcAt(t: number): number {
  const a = AFC_TABLE
  if (t <= a[0][0]) return a[0][1]
  for (let i = 0; i < a.length - 1; i++) {
    if (t <= a[i + 1][0]) {
      const f = (t - a[i][0]) / (a[i + 1][0] - a[i][0])
      return a[i][1] + (a[i + 1][1] - a[i][1]) * f
    }
  }
  return a[a.length - 1][1]
}

/**
 * Éphéméride officielle Inmarsat-3 F1 (ATSB juin 2014 Table 3 = Ashton Table 4) :
 * [t UTC h, x, y, z (km), vx, vy, vz (km/s)] en ECEF. Orbite inclinée ~1,64° —
 * maximum nord ~19:36 UTC, puis descente vers le sud pendant tout le vol sud :
 * c'est cette dérive qui rend le BFO discriminant nord/sud.
 */
const EPHEM: [number, number, number, number, number, number, number][] = [
  [16.5, 18122.9, 38080.0, 828.5, 0.00216, -0.00107, 0.06390],
  [16.75, 18124.8, 38079.0, 884.2, 0.00212, -0.00114, 0.05980],
  [16.9167, 18126.1, 38078.3, 919.2, 0.00209, -0.00118, 0.05693],
  [17.0833, 18127.3, 38077.6, 952.5, 0.00206, -0.00120, 0.05395],
  [18.4167, 18136.7, 38071.8, 1148.5, 0.00188, -0.00117, 0.02690],
  [19.6667, 18145.1, 38067.0, 1206.3, 0.00189, -0.00092, -0.00148],
  [20.6667, 18152.1, 38064.0, 1159.7, 0.00200, -0.00077, -0.02422],
  [21.6667, 18159.5, 38061.3, 1033.8, 0.00212, -0.00076, -0.04531],
  [22.6667, 18167.2, 38058.3, 837.2, 0.00211, -0.00096, -0.06331],
  [24.1667, 18177.5, 38051.7, 440.0, 0.00160, -0.00151, -0.08188],
  [24.3333, 18178.4, 38050.8, 390.5, 0.00150, -0.00158, -0.08321],
]

/** Position ECEF du satellite à t (interpolation de Hermite cubique, mètres). */
export function satEcefAt(t: number): V3 {
  const e = EPHEM
  if (t <= e[0][0]) return [e[0][1] * 1000, e[0][2] * 1000, e[0][3] * 1000]
  const last = e[e.length - 1]
  if (t >= last[0]) return [last[1] * 1000, last[2] * 1000, last[3] * 1000]
  let i = 0
  while (e[i + 1][0] < t) i++
  const a = e[i], b = e[i + 1]
  const h = (b[0] - a[0]) * 3600 // s
  const s = (t - a[0]) / (b[0] - a[0])
  const s2 = s * s, s3 = s2 * s
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s
  const h01 = -2 * s3 + 3 * s2, h11 = s3 - s2
  const out: number[] = []
  for (let k = 0; k < 3; k++) {
    const p0 = a[1 + k], p1 = b[1 + k] // km
    const v0 = a[4 + k], v1 = b[4 + k] // km/s
    out.push((h00 * p0 + h10 * h * v0 + h01 * p1 + h11 * h * v1) * 1000)
  }
  return out as unknown as V3
}

/** Vitesse ECEF du satellite à t (interpolation linéaire des vitesses), m/s. */
export function satVelAt(t: number): V3 {
  const e = EPHEM
  if (t <= e[0][0]) return [e[0][4] * 1000, e[0][5] * 1000, e[0][6] * 1000]
  const last = e[e.length - 1]
  if (t >= last[0]) return [last[4] * 1000, last[5] * 1000, last[6] * 1000]
  let i = 0
  while (e[i + 1][0] < t) i++
  const a = e[i], b = e[i + 1]
  const f = (t - a[0]) / (b[0] - a[0])
  return [
    (a[4] + (b[4] - a[4]) * f) * 1000,
    (a[5] + (b[5] - a[5]) * f) * 1000,
    (a[6] + (b[6] - a[6]) * f) * 1000,
  ]
}

/** Sous-point satellite (lat/lon géocentriques) à t. */
export function subSatAt(t: number): LL {
  const p = satEcefAt(t)
  const r = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2])
  return [Math.asin(p[2] / r) * 180 / Math.PI, Math.atan2(p[1], p[0]) * 180 / Math.PI]
}
