// Hook de diagnostic (dev uniquement) : expose les modèles dans la console pour
// calibrer/valider BTO, BFO et trajectoires — window.__mh370
import * as geo from './lib/geo'
import { predictedBTO, rangeFromBTO, ringRadiusDeg, crossRingNM } from './lib/bto'
import { predictedBFO, calibrateBias, setBfoBias, descentRateFromBFO, BFO_BIAS } from './lib/bfo'
import { integratePath } from './lib/nav'
import { pathChi2 } from './lib/montecarlo'
import { predictedMEFE, enduranceFromArc1 } from './lib/fuel'
import { HANDSHAKES, satEcefAt, satVelAt, subSatAt, GES_ECEF } from './data/inmarsat'
import { declination, wind } from './data/environment'
import { T_ARC7 } from './data/flight'

// Validation contre la Table 9 d'Ashton et al. 2014 (trajet exemple complet) :
// [t UTC, lat, lon, route vraie °, vitesse sol km/h, BFO prédit publié (Hz)].
// L'avion est pris à FL350 (sauf 16:30, au sol) ; tolérance attendue ≈ ±2,5 Hz.
const ASHTON_TABLE9: [number, number, number, number, number, number][] = [
  [16.5, 2.7, 101.7, 0, 0, 88],
  [16.70861, 2.8, 101.7, 333, 435, 105],
  [16.93139, 4.0, 102.2, 25, 848, 125],
  [17.12194, 5.3, 102.8, 25, 867, 130],
  [18.42417, 6.9, 95.8, 300, 800, 141],
  [18.66611, 7.5, 94.4, 200, 800, 91],
  [19.68417, 0.0, 93.7, 186, 800, 108],
  [20.68472, -7.5, 92.9, 182, 829, 143],
  [21.69083, -15.0, 92.7, 180, 829, 170],
  [22.68944, -22.5, 92.9, 179, 829, 203],
  [23.23333, -26.6, 93.0, 179, 829, 222],
  [24.18333, -33.7, 93.0, 180, 829, 252],
]
// Rayons géocentriques (°) des anneaux au niveau de la mer, dérivés et recoupés avec
// les valeurs publiées (élévation arc 7 = 38,8-39,0°, Holland §IV-B) — arcs 2 à 7.
const EXPECTED_RINGS_SEA: [number, number][] = [
  [1, 29.19], [2, 29.86], [3, 32.47], [4, 36.50], [5, 43.64], [6, 44.32],
]

function validate() {
  const bfoRows = ASHTON_TABLE9.map(([t, la, lo, trk, kph, exp]) => {
    const alt = t === 16.5 ? 0 : 35000
    const pred = predictedBFO([la, lo], alt, trk, kph / 1.852, 0, t)
    return { t, expected: exp, predicted: Math.round(pred * 10) / 10, diff: Math.round((pred - exp) * 10) / 10 }
  })
  const ringRows = EXPECTED_RINGS_SEA.map(([i, exp]) => {
    const h = HANDSHAKES[i]
    const pred = ringRadiusDeg(h.bto!, h.t, 0)
    return { arc: h.label, expected: exp, predicted: Math.round(pred * 100) / 100, diff: Math.round((pred - exp) * 100) / 100 }
  })
  const maxBfo = Math.max(...bfoRows.map(r => Math.abs(r.diff)))
  const maxRing = Math.max(...ringRows.map(r => Math.abs(r.diff)))
  return { bfoRows, ringRows, maxBfoDiffHz: maxBfo, maxRingDiffDeg: maxRing, ok: maxBfo <= 2.5 && maxRing <= 0.05 }
}

if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>).__mh370 = {
    geo, predictedBTO, rangeFromBTO, ringRadiusDeg, crossRingNM,
    predictedBFO, calibrateBias, setBfoBias, descentRateFromBFO,
    get bias() { return BFO_BIAS },
    integratePath, pathChi2, predictedMEFE, enduranceFromArc1,
    HANDSHAKES, satEcefAt, satVelAt, subSatAt, GES_ECEF,
    declination, wind, T_ARC7, validate,
  }
}
