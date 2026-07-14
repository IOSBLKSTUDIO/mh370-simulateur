// Géométrie des arcs satellite (calculée une fois depuis les BTO réels) et
// bandes des zones de recherche le long de l'arc 7.
import type { LL } from './geo'
import { dest, ecef, dist3, FT_TO_M } from './geo'
import { HANDSHAKES, satEcefAt, subSatAt } from '../data/inmarsat'
import { rangeFromBTO } from './bto'
import { SEARCH_ZONES, type SearchZone } from '../data/zones'

/** Rayon angulaire (°) de l'anneau à un azimut donné, par bissection ellipsoïdale. */
function radiusAtAz(btoMicros: number, t: number, altFt: number, az: number): number {
  const sub = subSatAt(t)
  const sat = satEcefAt(t)
  const target = rangeFromBTO(btoMicros, t)
  let lo = 1, hi = 89
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2
    const p = dest(sub[0], sub[1], az, mid)
    const d = dist3(ecef(p[0], p[1], altFt * FT_TO_M), sat)
    if (d < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

function arcPolyline(btoMicros: number, t: number, altFt: number, az0: number, az1: number, step = 0.8): LL[] {
  const sub = subSatAt(t)
  const pts: LL[] = []
  for (let az = az0; az <= az1 + 1e-9; az += step) {
    pts.push(dest(sub[0], sub[1], az, radiusAtAz(btoMicros, t, altFt, az)))
  }
  return pts
}

/** Les 7 arcs, segment sud (azimuts 95→190°). Arc 7 au niveau de la mer, autres à FL350. */
export const ARC_LINES: LL[][] = HANDSHAKES.map((h, i) =>
  arcPolyline(h.bto!, h.t, i === 6 ? 0 : 35000, 95, 190),
)

/** Corridor nord de l'arc 7 (exclu par le BFO) — pointillé fantôme. */
export const ARC7_NORTH: LL[] = arcPolyline(HANDSHAKES[6].bto!, HANDSHAKES[6].t, 0, -42, 78, 1)

/** Latitude d'un point de l'arc 7 à un azimut donné (pour placer les bandes). */
const ARC7 = HANDSHAKES[6]
function arc7PointAt(az: number, offsetDeg = 0): LL {
  const sub = subSatAt(ARC7.t)
  return dest(sub[0], sub[1], az, radiusAtAz(ARC7.bto!, ARC7.t, 0, az) + offsetDeg)
}
/** Azimut (depuis le sous-point satellite) où l'arc 7 croise une latitude donnée. */
function azForLat(lat: number): number {
  let lo = 100, hi = 189
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    const p = arc7PointAt(mid)
    // au sud du sous-point, la latitude décroît quand l'azimut monte vers 180 ; l'arc
    // sud va de ~ -8°S (az 100) à ~ -40°S (az 170) puis remonte — on reste < 170
    if (p[0] > lat) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export interface ZoneBand { zone: SearchZone; pts: LL[]; anchor: LL }

/** Bandes (polygones) des zones sondées, de part et d'autre de l'arc 7. */
export const ZONE_BANDS: ZoneBand[] = SEARCH_ZONES.map(z => {
  const hw = z.halfWidthNM / 60
  const az0 = azForLat(z.latN), az1 = azForLat(z.latS)
  const pts: LL[] = []
  for (let az = az0; az <= az1; az += 0.5) pts.push(arc7PointAt(az, hw))
  for (let az = az1; az >= az0; az -= 0.5) pts.push(arc7PointAt(az, -hw))
  return { zone: z, pts, anchor: arc7PointAt((az0 + az1) / 2, hw + 1.2) }
})
