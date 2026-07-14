// Débris & dérive : carte des découvertes + compatibilité entre latitude d'impact
// et temps de dérive observé (flaperon → La Réunion, 508 jours ≈ 16,7 mois).
import { useEffect, useRef } from 'react'
import { CanvasMap } from '../lib/map'
import { drawBase } from '../data/geography'
import { DEBRIS } from '../data/debris'
import { ARC_LINES, ZONE_BANDS } from '../lib/arcs'
import { HOTSPOTS } from '../data/zones'
import {
  DRIFT_TO_REUNION, OBSERVED_REUNION_MONTHS, DRIFT_LAT_MIN, DRIFT_LAT_MAX,
  BARNACLE_NOTE, CURRENT_ARROWS, driftMonthsAt,
} from '../data/drift'
import { DEBRIS_STATS } from '../data/debris'
import { destNM } from '../lib/geo'

export default function DriftView() {
  const cvRef = useRef<HTMLCanvasElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<HTMLCanvasElement>(null)
  const mapRef = useRef<CanvasMap | null>(null)

  useEffect(() => {
    const m = new CanvasMap({ cx: 72, cy: -18, ppd: 9 })
    mapRef.current = m
    m.draw = (mm, ctx) => {
      drawBase(mm, ctx)
      // arc 7 + zones
      for (const b of ZONE_BANDS) {
        mm.poly(b.pts, true)
        ctx.fillStyle = `rgba(${b.zone.color},.10)`; ctx.fill()
        ctx.strokeStyle = `rgba(${b.zone.color},.5)`; ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      }
      ctx.strokeStyle = 'rgba(160,139,255,.85)'; ctx.lineWidth = 2
      mm.poly(ARC_LINES[6], false); ctx.stroke()
      // flèches de courants
      ctx.strokeStyle = 'rgba(89,183,255,.5)'; ctx.fillStyle = 'rgba(89,183,255,.5)'
      ctx.lineWidth = 1.6
      for (const [la, lo, hdg, label] of CURRENT_ARROWS) {
        const a = mm.scr([la, lo])
        const tipP = destNM(la, lo, hdg, 140)
        const b = mm.scr(tipP)
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke()
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
        ctx.beginPath()
        ctx.moveTo(b[0], b[1])
        ctx.lineTo(b[0] - 8 * Math.cos(ang - 0.4), b[1] - 8 * Math.sin(ang - 0.4))
        ctx.lineTo(b[0] - 8 * Math.cos(ang + 0.4), b[1] - 8 * Math.sin(ang + 0.4))
        ctx.closePath(); ctx.fill()
        if (label && mm.view.ppd > 3.5) {
          ctx.fillStyle = 'rgba(89,183,255,.75)'; ctx.font = '11px system-ui,sans-serif'
          ctx.fillText(label, a[0] + 8, a[1] - 6)
          ctx.fillStyle = 'rgba(89,183,255,.5)'
        }
      }
      // bande compatible dérive sur l'arc 7
      ctx.strokeStyle = 'rgba(79,201,143,.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round'
      ctx.beginPath()
      let started = false
      for (const p of ARC_LINES[6]) {
        if (p[0] <= DRIFT_LAT_MAX && p[0] >= DRIFT_LAT_MIN) {
          const s = mm.scr(p)
          if (!started) { ctx.moveTo(s[0], s[1]); started = true } else ctx.lineTo(s[0], s[1])
        }
      }
      ctx.stroke()
      if (mm.view.ppd > 3) {
        const anchor = ARC_LINES[6].find(p => p[0] < -32 && p[0] > -33)
        if (anchor) {
          const s = mm.scr(anchor)
          ctx.fillStyle = 'rgba(79,201,143,.95)'; ctx.font = '600 11px system-ui,sans-serif'
          ctx.fillText('bande compatible avec la dérive (≈30–39°S)', s[0] + 10, s[1] - 8)
        }
      }
      // débris
      for (const d of DEBRIS) {
        const s = mm.scr([d.lat, d.lon])
        ctx.fillStyle = 'rgba(240,166,60,.55)'; ctx.strokeStyle = '#F0A63C'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.arc(s[0], s[1], 5.5, 0, 7); ctx.fill(); ctx.stroke()
        mm.hits.push({ x: s[0], y: s[1], r: 11, html: `<b>${d.piece}</b><br>${d.place}<div class='m'>${d.date} · ${d.status}</div>` })
      }
      for (const h of HOTSPOTS) {
        const s = mm.scr(h.pos)
        ctx.strokeStyle = '#D9E2EB'; ctx.lineWidth = 1.3
        ctx.beginPath(); ctx.moveTo(s[0] - 4, s[1] - 4); ctx.lineTo(s[0] + 4, s[1] + 4)
        ctx.moveTo(s[0] + 4, s[1] - 4); ctx.lineTo(s[0] - 4, s[1] + 4); ctx.stroke()
        mm.hits.push({ x: s[0], y: s[1], r: 9, html: `<b>${h.label}</b><div class='m'>${h.detail}</div>` })
      }
    }
    m.attach(cvRef.current!, tipRef.current!)
    return () => m.destroy()
  }, [])

  // graphe : latitude d'impact ↔ temps de dérive prédit vers La Réunion
  useEffect(() => {
    const cv = chartRef.current!
    const dpr = window.devicePixelRatio || 1
    const W = cv.width = cv.clientWidth * dpr
    const H = cv.height = 190 * dpr
    const ctx = cv.getContext('2d')!
    ctx.clearRect(0, 0, W, H)
    const lat0 = -43, lat1 = -23, m0 = 10, m1 = 38
    const X = (lat: number) => ((lat - lat0) / (lat1 - lat0)) * (W - 44 * dpr) + 36 * dpr
    const Y = (mo: number) => H - 22 * dpr - ((mo - m0) / (m1 - m0)) * (H - 40 * dpr)
    // zones exclues par la dérive : sud de ~39°S (débris en Australie) et nord de ~30°S (timing)
    ctx.fillStyle = 'rgba(255,85,75,.10)'
    ctx.fillRect(X(lat0), 0, X(DRIFT_LAT_MIN) - X(lat0), H)
    ctx.fillRect(X(DRIFT_LAT_MAX), 0, X(lat1) - X(DRIFT_LAT_MAX), H)
    ctx.fillStyle = 'rgba(255,85,75,.55)'
    ctx.font = `${9.5 * dpr}px system-ui,sans-serif`
    ctx.fillText('→ débris en Australie', X(lat0) + 4 * dpr, 12 * dpr)
    ctx.fillText('arrivée trop tardive →', X(DRIFT_LAT_MAX) + 6 * dpr, 12 * dpr)
    // incertitude
    ctx.beginPath()
    for (const [la, mo, s] of DRIFT_TO_REUNION) {
      const x = X(la), y = Y(mo + s)
      if (la === DRIFT_TO_REUNION[0][0]) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    for (let i = DRIFT_TO_REUNION.length - 1; i >= 0; i--) {
      const [la, mo, s] = DRIFT_TO_REUNION[i]
      ctx.lineTo(X(la), Y(mo - s))
    }
    ctx.closePath()
    ctx.fillStyle = 'rgba(240,166,60,.12)'; ctx.fill()
    // courbe médiane
    ctx.beginPath()
    for (const [la, mo] of DRIFT_TO_REUNION) {
      const x = X(la), y = Y(mo)
      if (la === DRIFT_TO_REUNION[0][0]) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = '#F0A63C'; ctx.lineWidth = 2 * dpr; ctx.stroke()
    // observation
    ctx.strokeStyle = '#4FC98F'; ctx.lineWidth = 1.5 * dpr; ctx.setLineDash([6, 5])
    ctx.beginPath(); ctx.moveTo(X(lat0), Y(OBSERVED_REUNION_MONTHS)); ctx.lineTo(X(lat1), Y(OBSERVED_REUNION_MONTHS)); ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#4FC98F'
    ctx.font = `${10.5 * dpr}px system-ui,sans-serif`
    ctx.fillText('flaperon observé : 16,7 mois', X(lat0) + 4 * dpr, Y(OBSERVED_REUNION_MONTHS) - 5 * dpr)
    // axes
    ctx.fillStyle = '#8595A6'
    ctx.font = `${10 * dpr}px ui-monospace,Menlo,monospace`
    for (const la of [-40, -35, -30, -25]) ctx.fillText(`${-la}S`, X(la) - 8 * dpr, H - 6 * dpr)
    for (const mo of [12, 18, 24, 30, 36]) ctx.fillText(`${mo}m`, 4 * dpr, Y(mo) + 3 * dpr)
    // point best
    const best = driftMonthsAt(-35.6)
    ctx.fillStyle = '#FF554B'
    ctx.beginPath(); ctx.arc(X(-35.6), Y(best.median), 4 * dpr, 0, 7); ctx.fill()
  }, [])

  return (
    <div className="mapview">
      <canvas ref={cvRef} aria-label="Carte des débris et de la dérive" />
      <div ref={tipRef} className="maptip" style={{ display: 'none' }} />

      <div className="panel scrolly" style={{ top: 14, right: 14, bottom: 14, width: 360, padding: '14px 16px' }}>
        <h2 className="ptitle" style={{ marginBottom: 4 }}>Débris & dérive océanique</h2>
        <p style={{ fontSize: 11.5, color: 'var(--mut)', lineHeight: 1.55, marginBottom: 12 }}>
          Tous les débris confirmés ont été retrouvés à l'<b>ouest</b> de l'océan Indien — aucun en
          Australie. Combiné aux temps d'arrivée, cela borne la latitude d'impact indépendamment
          des données satellite.
        </p>
        <h2 className="ptitle" style={{ margin: '12px 0 6px' }}>Temps de dérive vers La Réunion</h2>
        <canvas ref={chartRef} style={{ width: '100%', height: 190, display: 'block' }} />
        <p style={{ fontSize: 10.5, color: 'var(--mut)', lineHeight: 1.5, marginTop: 6 }}>
          Courbe orange : temps de dérive médian vers La Réunion selon la latitude d'impact
          (interpolé des courbes CSIRO). Ligne verte : arrivée observée du flaperon (508 jours).
          Zones rouges : latitudes défavorisées par la dérive. Point rouge : 35,6°S (CSIRO).
        </p>
        <div className="note" style={{ margin: '12px 0', fontSize: 12 }}>
          Trois indices indépendants convergent vers <b>~30°S à ~39°S</b> : l'absence totale de
          débris en Australie ({DEBRIS_STATS.identified}/{DEBRIS_STATS.identified} pièces identifiées
          à l'ouest) défavorise le sud de ~39°S ; le timing de La Réunion défavorise le nord de
          ~30°S ; et {BARNACLE_NOTE.charAt(0).toLowerCase() + BARNACLE_NOTE.slice(1)}
        </div>
        <h2 className="ptitle" style={{ margin: '12px 0 6px' }}>Débris retrouvés (sélection)</h2>
        <table className="data">
          <thead><tr><th>Pièce</th><th>Lieu</th><th>Date</th></tr></thead>
          <tbody>
            {DEBRIS.map((d, i) => (
              <tr key={i}>
                <td className="t" style={{ fontSize: 11.5 }}>{d.piece}</td>
                <td className="t" style={{ fontSize: 11.5 }}>{d.place}</td>
                <td style={{ fontSize: 11 }}>{d.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: 10.5, color: 'var(--mut)', lineHeight: 1.5, marginTop: 8 }}>
          Liste officielle malaisienne (30 déc. 2018) : {DEBRIS_STATS.totalOfficial} pièces recensées,
          {' '}{DEBRIS_STATS.identified} rattachées au MH370 dont {DEBRIS_STATS.confirmed} confirmées par
          numéro de série/pièce. Répartition : {DEBRIS_STATS.byShore}. Beaucoup ont été retrouvées par
          des particuliers, dont Blaine Gibson. {DEBRIS_STATS.keyFact}
        </p>
      </div>

      <div className="panel zoomctl" style={{ bottom: 14 }}>
        <button onClick={() => mapRef.current?.zoomBy(1.4)} aria-label="Zoomer">+</button>
        <button onClick={() => mapRef.current?.zoomBy(1 / 1.4)} aria-label="Dézoomer">−</button>
      </div>
    </div>
  )
}
