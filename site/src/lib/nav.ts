// Intégrateur de trajectoire : simule le vol après le dernier écho radar selon un
// mode de navigation du pilote automatique B777, une vitesse et une altitude.
//
// Modes latéraux étudiés par le DSTG et l'Independent Group :
//   GC  — grand cercle (LNAV vers un waypoint lointain)
//   CTT — route vraie constante (constant true track)
//   CMT — route magnétique constante (constant magnetic track)
//   CTH — cap vrai constant (constant true heading, dérive au vent)
//   CMH — cap magnétique constant
import type { LL } from './geo'
import { destNM, brng } from './geo'
import { machToTAS } from './isa'
import { declination, wind } from '../data/environment'
import { LAST_RADAR, T_LAST_RADAR } from '../data/flight'

export type NavMode = 'GC' | 'CTT' | 'CMT' | 'CTH' | 'CMH'
export const NAV_MODES: { id: NavMode; label: string; hint: string }[] = [
  { id: 'GC', label: 'Grand cercle (LNAV)', hint: 'Route géodésique — cap sur un point lointain' },
  { id: 'CTT', label: 'Route vraie constante', hint: 'TRK TRUE — trace un loxodrome vrai' },
  { id: 'CMT', label: 'Route magnétique constante', hint: 'TRK MAG — s\'incurve avec la déclinaison' },
  { id: 'CTH', label: 'Cap vrai constant', hint: 'HDG TRUE — dérive avec le vent' },
  { id: 'CMH', label: 'Cap magnétique constant', hint: 'HDG MAG — dérive vent + déclinaison' },
]

export interface PathParams {
  turnTime: number // heure UTC du virage sud (18.47–18.67)
  mode: NavMode
  angle: number // route/cap initial (°) après le virage
  mach: number
  altFt: number
  windOn?: boolean
}

export interface PathState {
  t: number
  pos: LL
  trackDeg: number // route vraie sol
  gsKt: number
}

export interface FlightPath {
  params: PathParams
  states: PathState[] // échantillons réguliers (pour le tracé)
  stateAt(t: number): PathState
}

const PRE_TURN_TRACK = 296 // prolongation N571 après MEKAR avant le virage sud
const DT = 1 / 30 // pas d'intégration : 2 minutes

/** Vecteur sol (track °, GS kt) pour un mode donné à une position donnée. */
function groundVector(mode: NavMode, angle: number, curGcTrack: number, pos: LL, tasKt: number, altFt: number, windOn: boolean): [number, number] {
  const [wu, wv] = windOn ? wind(pos[0], pos[1], altFt) : [0, 0]
  const D2R = Math.PI / 180
  let desiredTrack: number | null = null
  let heading: number | null = null
  switch (mode) {
    case 'GC': desiredTrack = curGcTrack; break
    case 'CTT': desiredTrack = angle; break
    case 'CMT': desiredTrack = angle + declination(pos[0], pos[1]); break
    case 'CTH': heading = angle; break
    case 'CMH': heading = angle + declination(pos[0], pos[1]); break
  }
  if (heading !== null) {
    // cap fixé : sol = air + vent
    const ax = tasKt * Math.sin(heading * D2R), ay = tasKt * Math.cos(heading * D2R)
    const gx = ax + wu, gy = ay + wv
    return [(Math.atan2(gx, gy) * 180 / Math.PI + 360) % 360, Math.hypot(gx, gy)]
  }
  // route sol fixée : correction de dérive (WCA) pour tenir la route
  const chi = desiredTrack! * D2R
  const crossWind = wu * Math.cos(chi) - wv * Math.sin(chi) // composante travers (droite +)
  const alongWind = wu * Math.sin(chi) + wv * Math.cos(chi)
  const s = Math.max(-1, Math.min(1, -crossWind / tasKt))
  const wca = Math.asin(s)
  const gs = tasKt * Math.cos(wca) + alongWind
  return [desiredTrack!, Math.max(60, gs)]
}

/**
 * Intègre la trajectoire du dernier écho radar (18:22) jusqu'à tEnd.
 * Avant turnTime : prolongation du cap radar (296°). Après : mode choisi.
 */
export function integratePath(p: PathParams, tEnd: number): FlightPath {
  const windOn = p.windOn !== false
  const tas = machToTAS(p.mach, p.altFt)
  const states: PathState[] = []
  let pos: LL = [LAST_RADAR[0], LAST_RADAR[1]]
  let t = T_LAST_RADAR
  let gcTrack = p.angle // pour le mode GC, la route évolue le long de la géodésique
  let turned = false

  const record = (track: number, gs: number) => states.push({ t, pos: [pos[0], pos[1]], trackDeg: track, gsKt: gs })

  {
    const [tr, gs] = groundVector('CTT', PRE_TURN_TRACK, PRE_TURN_TRACK, pos, tas, p.altFt, windOn)
    record(tr, gs)
  }

  while (t < tEnd - 1e-9) {
    const tNext = Math.min(t + DT, tEnd, !turned && p.turnTime > t ? p.turnTime : tEnd)
    const dtH = tNext - t
    let track: number, gs: number
    if (!turned && t < p.turnTime - 1e-9) {
      ;[track, gs] = groundVector('CTT', PRE_TURN_TRACK, PRE_TURN_TRACK, pos, tas, p.altFt, windOn)
    } else {
      if (!turned) { turned = true; gcTrack = p.angle }
      ;[track, gs] = groundVector(p.mode, p.angle, gcTrack, pos, tas, p.altFt, windOn)
    }
    const next = destNM(pos[0], pos[1], track, gs * dtH)
    if (p.mode === 'GC' && turned) {
      // la route géodésique au nouveau point = azimut inverse + 180
      gcTrack = (brng(next, pos) + 180) % 360
    }
    pos = next
    t = tNext
    record(track, gs)
  }

  return {
    params: p,
    states,
    stateAt(tt: number): PathState {
      const s = states
      if (tt <= s[0].t) return s[0]
      if (tt >= s[s.length - 1].t) return s[s.length - 1]
      let lo = 0, hi = s.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].t <= tt) lo = m; else hi = m }
      const a = s[lo], b = s[hi]
      const f = (tt - a.t) / Math.max(1e-9, b.t - a.t)
      return {
        t: tt,
        pos: [a.pos[0] + (b.pos[0] - a.pos[0]) * f, a.pos[1] + (b.pos[1] - a.pos[1]) * f],
        // convention : states[i] porte le vecteur du segment se terminant à states[i].t
        trackDeg: b.trackDeg,
        gsKt: b.gsKt,
      }
    },
  }
}
