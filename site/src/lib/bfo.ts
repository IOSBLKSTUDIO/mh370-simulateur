// Modèle BFO (Burst Frequency Offset) — Ashton et al. 2014 (eq. 2) / DSTG (eq. 5.6).
//
//   BFO = ΔF_up + ΔF_down + δf_comp + (δf_sat + δf_AFC) + biais
//
//  ΔF_up   : Doppler réel liaison montante avion→satellite (rapprochement ⇒ +)
//  δf_comp : pré-compensation de l'AES — vitesse HORIZONTALE seulement, satellite
//            supposé FIXE à sa position nominale (0°N 64,5°E, alt 35 788,122 km).
//            Ni le mouvement réel du satellite ni la vitesse verticale ne sont
//            compensés : c'est ce qui rend le BFO sensible au sens nord/sud et
//            au taux de descente.
//  ΔF_down : Doppler satellite→GES Perth (mouvement du satellite)
//  δf_sat + δf_AFC : oscillateur satellite + EAFC de Perth — valeurs MESURÉES par
//            Inmarsat (table interpolée, data/inmarsat.ts)
//  biais   : constante du terminal, calibrée au sol à KLIA = 150 Hz (Ashton Table 5)
//
// Validation : reproduit la Table 9 d'Ashton (trajet exemple complet) à ~±2 Hz.
import type { LL, V3 } from './geo'
import { ecef, sub3, dot3, unit3, velocityECEF, FT_TO_M, D2R } from './geo'
import {
  C_LIGHT, F_UPLINK, F_DOWNLINK, GES_ECEF, SAT_NOMINAL_LL, SAT_NOMINAL_R,
  satEcefAt, satVelAt, afcAt,
} from '../data/inmarsat'

const SAT_NOMINAL_ECEF: V3 = [
  SAT_NOMINAL_R * Math.cos(SAT_NOMINAL_LL[0] * D2R) * Math.cos(SAT_NOMINAL_LL[1] * D2R),
  SAT_NOMINAL_R * Math.cos(SAT_NOMINAL_LL[0] * D2R) * Math.sin(SAT_NOMINAL_LL[1] * D2R),
  SAT_NOMINAL_R * Math.sin(SAT_NOMINAL_LL[0] * D2R),
]

/** Biais fixe (Hz) — valeur canonique 150 Hz (tables de validation Ashton). */
export let BFO_BIAS = 150
export function setBfoBias(b: number): void { BFO_BIAS = b }

/**
 * BFO prédit (Hz) pour un avion à pos/alt, route vraie track (°), vitesse sol gs (kt),
 * vitesse verticale vs (ft/min, négatif = descente), à l'instant t (heures UTC).
 */
export function predictedBFO(pos: LL, altFt: number, trackDeg: number, gsKt: number, vsFtMin: number, t: number): number {
  const ac = ecef(pos[0], pos[1], altFt * FT_TO_M)
  const sat = satEcefAt(t)
  const satV = satVelAt(t)
  const vAc = velocityECEF(pos[0], pos[1], trackDeg, gsKt, vsFtMin)

  // ΔF_up : rapprochement avion/satellite ⇒ décalage positif
  const uAS = unit3(sub3(sat, ac))
  const dfUp = (F_UPLINK / C_LIGHT) * (dot3(vAc, uAS) - dot3(satV, uAS))

  // δf_comp : l'AES compense sa vitesse horizontale vers le satellite NOMINAL,
  // en se supposant au niveau de la mer
  const acSL = ecef(pos[0], pos[1], 0)
  const vHoriz = velocityECEF(pos[0], pos[1], trackDeg, gsKt, 0)
  const uNom = unit3(sub3(SAT_NOMINAL_ECEF, acSL))
  const dfComp = -(F_UPLINK / C_LIGHT) * dot3(vHoriz, uNom)

  // ΔF_down : satellite → Perth (la GES est fixe en ECEF)
  const uSG = unit3(sub3(GES_ECEF, sat))
  const dfDown = (F_DOWNLINK / C_LIGHT) * dot3(satV, uSG)

  return dfUp + dfComp + dfDown + afcAt(t) + BFO_BIAS
}

/** Décomposition terme à terme (pour la page Méthode et la validation). */
export function bfoTerms(pos: LL, altFt: number, trackDeg: number, gsKt: number, vsFtMin: number, t: number) {
  const ac = ecef(pos[0], pos[1], altFt * FT_TO_M)
  const sat = satEcefAt(t)
  const satV = satVelAt(t)
  const vAc = velocityECEF(pos[0], pos[1], trackDeg, gsKt, vsFtMin)
  const uAS = unit3(sub3(sat, ac))
  const dfUpAircraft = (F_UPLINK / C_LIGHT) * dot3(vAc, uAS)
  const dfUpSat = -(F_UPLINK / C_LIGHT) * dot3(satV, uAS)
  const acSL = ecef(pos[0], pos[1], 0)
  const vHoriz = velocityECEF(pos[0], pos[1], trackDeg, gsKt, 0)
  const uNom = unit3(sub3(SAT_NOMINAL_ECEF, acSL))
  const dfComp = -(F_UPLINK / C_LIGHT) * dot3(vHoriz, uNom)
  const uSG = unit3(sub3(GES_ECEF, sat))
  const dfDown = (F_DOWNLINK / C_LIGHT) * dot3(satV, uSG)
  const afc = afcAt(t)
  return { dfUpAircraft, dfUpSat, dfComp, dfDown, afc, bias: BFO_BIAS, total: dfUpAircraft + dfUpSat + dfComp + dfDown + afc + BFO_BIAS }
}

/** Calibre le biais fixe sur un point de référence connu (sans muter l'état global). */
export function calibrateBias(pos: LL, altFt: number, trackDeg: number, gsKt: number, t: number, bfoMeasured: number): number {
  const predWithBias = predictedBFO(pos, altFt, trackDeg, gsKt, 0, t)
  return bfoMeasured - (predWithBias - BFO_BIAS)
}

/**
 * Taux de descente (ft/min, positif = descente) impliqué par un BFO mesuré.
 * Sensibilité ≈ 1,7 Hz / 100 ft/min à l'élévation de l'arc 7 (Holland §IV-B).
 */
export function descentRateFromBFO(pos: LL, altFt: number, trackDeg: number, gsKt: number, t: number, bfoMeasured: number): number {
  const level = predictedBFO(pos, altFt, trackDeg, gsKt, 0, t)
  const with1000Down = predictedBFO(pos, altFt, trackDeg, gsKt, -1000, t)
  const sensPer1000 = level - with1000Down // Hz par 1000 ft/min de descente
  return ((level - bfoMeasured) / sensPer1000) * 1000
}
