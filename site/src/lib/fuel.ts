// Modèle carburant B777-200ER (Trent 892) pour MH370 — calé sur les données Boeing
// officielles (SIR 2018, Appendix 1.6E « Aircraft Performance Analysis », Table 4) :
// endurance depuis l'arc 1 (18:28:06 UTC, 33 524 kg restants) par altitude × Mach,
// atmosphère standard, altitude/vitesse constantes, PDA inclus dans le modèle Boeing.
import { T_MEFE, T_ARC1 } from '../data/flight'

export const FUEL_AT_ARC1_KG = 33524 // 73 908 lb (Boeing App. 1.6E)

// Endurance (heures depuis l'arc 1 jusqu'à épuisement) — Boeing Table 4.
// Par niveau de vol : paires [mach, heures], mach croissant.
const ENDURANCE: { fl: number; pts: [number, number][] }[] = [
  { fl: 250, pts: [[0.483, 6.8], [0.642, 6.1], [0.782, 4.6]] },
  { fl: 300, pts: [[0.548, 6.8], [0.706, 6.1], [0.742, 5.7], [0.848, 4.5]] },
  { fl: 350, pts: [[0.694, 6.6], [0.769, 6.2], [0.824, 5.75], [0.867, 4.7]] },
  { fl: 400, pts: [[0.727, 6.1], [0.818, 6.0], [0.828, 5.9], [0.861, 5.0]] },
]

function enduranceAtFL(pts: [number, number][], mach: number): number {
  if (mach <= pts[0][0]) {
    // sous la vitesse de meilleure endurance, l'endurance rechute : extrapolation
    // miroir décroissante bornée (symétrique du traitement au-delà de la table)
    const slope = Math.abs((pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]))
    return Math.max(3, pts[0][1] - slope * (pts[0][0] - mach))
  }
  for (let i = 0; i < pts.length - 1; i++) {
    if (mach <= pts[i + 1][0]) {
      const f = (mach - pts[i][0]) / (pts[i + 1][0] - pts[i][0])
      return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f
    }
  }
  // extrapolation douce au-delà de la table (pente du dernier segment)
  const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]]
  const slope = (b[1] - a[1]) / (b[0] - a[0])
  return Math.max(3, b[1] + slope * (mach - b[0]))
}

/** Endurance (h) depuis l'arc 1 pour une croisière (altitude ft, Mach) constante. */
export function enduranceFromArc1(altFt: number, mach: number): number {
  const fl = Math.max(250, Math.min(400, altFt / 100))
  let i = 0
  while (i < ENDURANCE.length - 2 && ENDURANCE[i + 1].fl < fl) i++
  const a = ENDURANCE[i], b = ENDURANCE[i + 1]
  const f = Math.max(0, Math.min(1, (fl - a.fl) / (b.fl - a.fl)))
  return enduranceAtFL(a.pts, mach) * (1 - f) + enduranceAtFL(b.pts, mach) * f
}

/** Heure prédite d'épuisement carburant (UTC décimal). MEFE ATSB : 00:17:30. */
export function predictedMEFE(altFt: number, mach: number): number {
  return T_ARC1 + enduranceFromArc1(altFt, mach)
}

/** Pénalité χ² carburant : écart entre MEFE prédit et MEFE ATSB (σ ≈ 15 min). */
export function fuelChi2(altFt: number, mach: number): number {
  const sigma = 0.25
  const d = (predictedMEFE(altFt, mach) - T_MEFE) / sigma
  return d * d
}
