// Monte-Carlo de trajectoires : échantillonne des milliers de scénarios
// (heure du virage, mode de navigation, route, Mach, altitude), les confronte aux
// mesures BTO/BFO Inmarsat et au modèle carburant, puis pondère chaque scénario par
// sa vraisemblance (χ²). La distribution des points d'impact qui en résulte est une
// approximation de la méthode bayésienne du DSTG (2015), calculée dans le navigateur.
import type { LL } from './geo'
import { ecef, dist3, gcNM, destNM, FT_TO_M } from './geo'
import { integratePath, type NavMode } from './nav'
import { predictedBFO } from './bfo'
import { fuelChi2, predictedMEFE } from './fuel'
import { C_LIGHT, BTO_K, GES_ECEF, HANDSHAKES, PHONE_BFO, SIGMA_BFO, satEcefAt } from '../data/inmarsat'
import { T_ARC7 } from '../data/flight'
import { SEARCH_ZONES } from '../data/zones'
import { crossRingNM } from './bto'

export type EndMode = 'uncontrolled' | 'glide'

export interface MCConfig {
  n: number
  modes: NavMode[]
  machMin: number
  machMax: number
  altMin: number
  altMax: number
  turnMin: number
  turnMax: number
  angleMin: number
  angleMax: number
  endMode: EndMode | 'both'
  usePhoneBfo: boolean
  windOn: boolean
  seed: number
}

export const DEFAULT_CONFIG: MCConfig = {
  n: 20000,
  modes: ['GC', 'CTT', 'CMT', 'CTH', 'CMH'],
  machMin: 0.70,
  machMax: 0.85,
  altMin: 25000,
  altMax: 41000,
  turnMin: 18.47, // 18:28 — après la reconnexion SATCOM
  turnMax: 18.67, // 18:40 — avant l'appel téléphonique
  angleMin: 150,
  angleMax: 210,
  endMode: 'both',
  usePhoneBfo: true,
  windOn: true,
  seed: 20140308,
}

export interface MCSample {
  lat: number // impact
  lon: number
  arc7: LL // croisement de l'arc 7
  weight: number
  chi2: number
  mode: NavMode
  mach: number
  altFt: number
  turnTime: number
  angle: number
  mefe: number
  end: EndMode
}

export interface MCResult {
  samples: MCSample[]
  totalWeight: number
  chi2min: number // meilleur χ² absolu trouvé (qualité de calibration)
  temper: number // température de vraisemblance appliquée (1 = vraisemblance brute)
  effN: number // taille d'échantillon effective (poids normalisés)
  coverage: { zoneId: string; label: string; mass: number }[]
  massSearched: number // fraction de la masse de probabilité déjà sondée
  latQuantiles: { q05: number; q25: number; q50: number; q75: number; q95: number }
  bestSample: MCSample | null
}

// Mulberry32 — PRNG déterministe et rapide.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface ArcPrecomp {
  t: number
  bto: number
  sigma: number
  useBfo: boolean
  bfo: number | null
  satEcef: [number, number, number]
  dDown: number
}

function precompArcs(): ArcPrecomp[] {
  return HANDSHAKES.map(h => {
    const sat = satEcefAt(h.t)
    return {
      t: h.t,
      bto: h.bto ?? 0,
      sigma: h.sigmaBto,
      useBfo: h.useBfo,
      bfo: h.bfo,
      satEcef: sat,
      dDown: dist3(sat, GES_ECEF),
    }
  })
}

/** χ² d'une trajectoire donnée contre BTO/BFO/carburant (exposé pour le Labo). */
export function pathChi2(
  path: ReturnType<typeof integratePath>,
  altFt: number,
  mach: number,
  usePhoneBfo: boolean,
  arcs: ArcPrecomp[] = precompArcs(),
): { chi2: number; perArc: { label: string; t: number; dBto: number; dBfo: number | null }[]; fuel: number } {
  let chi2 = 0
  const perArc: { label: string; t: number; dBto: number; dBfo: number | null }[] = []
  const altM = altFt * FT_TO_M
  for (let i = 0; i < arcs.length; i++) {
    const a = arcs[i]
    const st = path.stateAt(a.t)
    const acE = ecef(st.pos[0], st.pos[1], altM)
    const predBto = (2 / C_LIGHT) * (dist3(acE, a.satEcef) + a.dDown) * 1e6 - BTO_K
    const dBto = predBto - a.bto
    chi2 += (dBto * dBto) / (a.sigma * a.sigma)
    let dBfo: number | null = null
    if (a.useBfo && a.bfo !== null) {
      const predBfo = predictedBFO(st.pos, altFt, st.trackDeg, st.gsKt, 0, a.t)
      dBfo = predBfo - a.bfo
      chi2 += (dBfo * dBfo) / (SIGMA_BFO * SIGMA_BFO)
    }
    perArc.push({ label: HANDSHAKES[i].label, t: a.t, dBto, dBfo })
  }
  if (usePhoneBfo) {
    for (const pb of PHONE_BFO) {
      const st = path.stateAt(pb.t)
      const predBfo = predictedBFO(st.pos, altFt, st.trackDeg, st.gsKt, 0, pb.t)
      const d = predBfo - pb.bfo
      chi2 += (d * d) / (pb.sigma * pb.sigma)
    }
  }
  const fuel = fuelChi2(altFt, mach)
  chi2 += fuel
  return { chi2, perArc, fuel }
}

/**
 * Lance le Monte-Carlo par tranches asynchrones (annulable).
 * onProgress(fraction), onDone(result).
 */
export function runMonteCarlo(
  cfg: MCConfig,
  onProgress: (f: number) => void,
  onDone: (r: MCResult) => void,
): () => void {
  const rng = mulberry32(cfg.seed)
  const arcs = precompArcs()
  interface Raw {
    chi2: number
    arc7: LL
    track: number
    mode: NavMode
    mach: number
    altFt: number
    turnTime: number
    angle: number
  }
  const raws: Raw[] = []
  let cancelled = false
  let done = 0
  const CHUNK = 400

  const step = () => {
    if (cancelled) return
    const lim = Math.min(cfg.n, done + CHUNK)
    for (; done < lim; done++) {
      const mode = cfg.modes[Math.floor(rng() * cfg.modes.length)]
      const mach = cfg.machMin + rng() * (cfg.machMax - cfg.machMin)
      const altFt = cfg.altMin + rng() * (cfg.altMax - cfg.altMin)
      const turnTime = cfg.turnMin + rng() * (cfg.turnMax - cfg.turnMin)
      const angle = cfg.angleMin + rng() * (cfg.angleMax - cfg.angleMin)
      const path = integratePath({ turnTime, mode, angle, mach, altFt, windOn: cfg.windOn }, T_ARC7)
      const { chi2 } = pathChi2(path, altFt, mach, cfg.usePhoneBfo, arcs)
      if (!isFinite(chi2)) continue
      const arc7st = path.stateAt(T_ARC7)
      raws.push({ chi2, arc7: arc7st.pos, track: arc7st.trackDeg, mode, mach, altFt, turnTime, angle })
    }
    onProgress(done / cfg.n)
    if (done < cfg.n) setTimeout(step, 0)
    else {
      // Pondération par vraisemblance RELATIVE (χ² − χ²min), comme une distribution
      // a posteriori normalisée : robuste aux erreurs de calibration absolue.
      let chi2min = Infinity
      for (const r of raws) if (r.chi2 < chi2min) chi2min = r.chi2
      // Vraisemblance TEMPÉRÉE : σ_BTO = 29 µs est si serré qu'avec un modèle
      // simplifié (vitesse constante, vents grossiers) la vraisemblance brute
      // s'effondre sur une poignée d'échantillons. On dilate χ² d'un facteur T
      // (équivalent : gonfler les σ de √T pour absorber l'erreur de modèle),
      // calibré par bissection pour garder un échantillon effectif raisonnable.
      const effTarget = Math.max(150, cfg.n * 0.03)
      const effAt = (T: number) => {
        let sw = 0, sw2 = 0
        for (const r of raws) {
          const w = Math.exp(-0.5 * Math.min((r.chi2 - chi2min) / T, 120))
          sw += w; sw2 += w * w
        }
        return sw2 > 0 ? (sw * sw) / sw2 : 0
      }
      let temper = 1
      if (effAt(1) < effTarget) {
        let lo = 1, hi = 400
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2
          if (effAt(mid) < effTarget) lo = mid; else hi = mid
        }
        temper = (lo + hi) / 2
      }
      const samples: MCSample[] = []
      for (const r of raws) {
        const weight = Math.exp(-0.5 * Math.min((r.chi2 - chi2min) / temper, 120))
        if (weight < 1e-9) continue
        const end: EndMode = cfg.endMode === 'both' ? (rng() < 0.5 ? 'uncontrolled' : 'glide') : cfg.endMode
        let impact: LL
        if (end === 'uncontrolled') {
          // Simulations Boeing : spirale, impact < ~15-25 NM de l'arc 7
          const rr = Math.abs(rng() + rng() - 1) * 15 // triangulaire 0-15, mode 0
          const az = rng() * 360
          impact = destNM(r.arc7[0], r.arc7[1], az, rr)
        } else {
          // Plané piloté : jusqu'à ~120 NM, biaisé vers l'avant
          const rr = rng() * 120
          const az = (r.track + (rng() - 0.5) * 180 + 360) % 360
          impact = destNM(r.arc7[0], r.arc7[1], az, rr)
        }
        samples.push({
          lat: impact[0], lon: impact[1],
          arc7: r.arc7,
          weight, chi2: r.chi2, mode: r.mode, mach: r.mach, altFt: r.altFt,
          turnTime: r.turnTime, angle: r.angle,
          mefe: predictedMEFE(r.altFt, r.mach),
          end,
        })
      }
      onDone(finalize(samples, chi2min, temper))
    }
  }
  setTimeout(step, 0)
  return () => { cancelled = true }
}

function finalize(samples: MCSample[], chi2min = 0, temper = 1): MCResult {
  let totalWeight = 0, sumW2 = 0
  for (const s of samples) { totalWeight += s.weight; sumW2 += s.weight * s.weight }
  const effN = totalWeight > 0 ? (totalWeight * totalWeight) / sumW2 : 0

  // couverture des zones sondées
  const arc7 = HANDSHAKES[6]
  const coverage = SEARCH_ZONES.map(z => ({ zoneId: z.id, label: z.label, mass: 0 }))
  let massSearched = 0
  for (const s of samples) {
    if (s.weight <= 0) continue
    let cross: number | null = null
    let inAny = false
    for (let zi = 0; zi < SEARCH_ZONES.length; zi++) {
      const z = SEARCH_ZONES[zi]
      if (s.lat > z.latN || s.lat < z.latS) continue
      if (cross === null) cross = crossRingNM([s.lat, s.lon], arc7.bto!, arc7.t, 0)
      if (Math.abs(cross) <= z.halfWidthNM) {
        coverage[zi].mass += s.weight
        inAny = true
      }
    }
    if (inAny) massSearched += s.weight
  }
  for (const c of coverage) c.mass = totalWeight > 0 ? c.mass / totalWeight : 0
  massSearched = totalWeight > 0 ? massSearched / totalWeight : 0

  // quantiles de latitude pondérés
  const sorted = samples.filter(s => s.weight > 0).sort((a, b) => a.lat - b.lat)
  const q = (f: number): number => {
    let acc = 0
    for (const s of sorted) { acc += s.weight; if (acc >= f * totalWeight) return s.lat }
    return sorted.length ? sorted[sorted.length - 1].lat : 0
  }
  let best: MCSample | null = null
  for (const s of samples) if (!best || s.chi2 < best.chi2) best = s

  return {
    samples, totalWeight, chi2min, temper, effN, coverage, massSearched,
    latQuantiles: { q05: q(0.05), q25: q(0.25), q50: q(0.5), q75: q(0.75), q95: q(0.95) },
    bestSample: best,
  }
}

/** Distance (NM) du point d'impact d'un échantillon à un point de référence. */
export function distToNM(s: MCSample, ref: LL): number {
  return gcNM([s.lat, s.lon], ref)
}
