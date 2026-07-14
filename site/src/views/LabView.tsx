// Laboratoire de trajectoires : l'utilisateur choisit les hypothèses (heure du virage,
// mode de navigation, route, vitesse, altitude) et la trajectoire est confrontée en
// direct aux mesures satellite BTO/BFO et au modèle carburant.
import { useEffect, useMemo, useRef, useState } from 'react'
import { CanvasMap } from '../lib/map'
import { drawBase } from '../data/geography'
import { integratePath, NAV_MODES, type NavMode } from '../lib/nav'
import { pathChi2 } from '../lib/montecarlo'
import { predictedMEFE } from '../lib/fuel'
import { ARC_LINES, ARC7_NORTH, ZONE_BANDS } from '../lib/arcs'
import { HANDSHAKES } from '../data/inmarsat'
import { HOTSPOTS } from '../data/zones'
import { T_ARC7, T_MEFE, hhmm, radarPosAt, T_LAST_RADAR } from '../data/flight'
import { fmtLL, destNM } from '../lib/geo'
import { machToTAS } from '../lib/isa'

interface Params {
  turnTime: number
  mode: NavMode
  angle: number
  mach: number
  altFt: number
  windOn: boolean
  usePhoneBfo: boolean
  glide: boolean
}

// Meilleurs ajustements du modèle (recherche aléatoire χ² min par mode) aboutissant
// dans la zone proposée par chaque étude — trajectoires illustratives, pas les routes
// exactes publiées (UGIB volait p. ex. en LRC, vitesse décroissante, non modélisé ici).
const PRESETS: { label: string; hint: string; p: Params }[] = [
  {
    label: 'Vers ~38°S (DSTG 2015)',
    hint: 'Grand cercle 187°, M0,84, FL340 — aboutit au maximum bayésien du DSTG, zone sondée 2014-17',
    p: { turnTime: 18.603, mode: 'GC', angle: 187.1, mach: 0.8418, altFt: 34000, windOn: true, usePhoneBfo: true, glide: false },
  },
  {
    label: 'Vers ~35°S (CSIRO 2017)',
    hint: 'Cap vrai constant ~182°, M0,79, FL390 — aboutit près du point de dérive CSIRO/ATSB (35,6°S)',
    p: { turnTime: 18.648, mode: 'CTH', angle: 181.9, mach: 0.7847, altFt: 39000, windOn: true, usePhoneBfo: true, glide: false },
  },
  {
    label: 'Vers ~34°S (UGIB 2020)',
    hint: 'Route magnétique ~185°, M0,76, FL350 — aboutit près du point UGIB, base de la recherche 2025-27',
    p: { turnTime: 18.665, mode: 'CMT', angle: 185.3, mach: 0.7643, altFt: 35000, windOn: true, usePhoneBfo: true, glide: false },
  },
  {
    label: "Vers ~32°S (nord de l'arc)",
    hint: 'Cap magnétique 183°, M0,70, FL250 — dérive vent + déclinaison, fin au nord (région du signalement WSPR)',
    p: { turnTime: 18.644, mode: 'CMH', angle: 182.9, mach: 0.7003, altFt: 25000, windOn: true, usePhoneBfo: true, glide: false },
  },
]

const DEFAULT: Params = PRESETS[1].p

export default function LabView() {
  const [p, setP] = useState<Params>(DEFAULT)
  const mapRef = useRef<CanvasMap | null>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<{ p: Params; result: Result } | null>(null)

  type Result = ReturnType<typeof computeResult>
  function computeResult(pp: Params) {
    const path = integratePath(
      { turnTime: pp.turnTime, mode: pp.mode, angle: pp.angle, mach: pp.mach, altFt: pp.altFt, windOn: pp.windOn },
      T_ARC7,
    )
    const score = pathChi2(path, pp.altFt, pp.mach, pp.usePhoneBfo)
    const mefe = predictedMEFE(pp.altFt, pp.mach)
    const arc7 = path.stateAt(T_ARC7)
    const mefePos = path.stateAt(Math.min(T_MEFE, T_ARC7))
    return { path, score, mefe, arc7, mefePos }
  }

  const result = useMemo(() => computeResult(p), [p])
  stateRef.current = { p, result }

  useEffect(() => {
    const m = new CanvasMap({ cx: 94, cy: -16, ppd: 11 })
    mapRef.current = m
    m.draw = (mm, ctx) => {
      drawBase(mm, ctx)
      const cur = stateRef.current
      if (!cur) return
      // zones sondées
      for (const b of ZONE_BANDS) {
        mm.poly(b.pts, true)
        ctx.fillStyle = `rgba(${b.zone.color},.12)`; ctx.fill()
        ctx.strokeStyle = `rgba(${b.zone.color},.55)`; ctx.lineWidth = 1
        ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([])
      }
      // arcs
      ctx.strokeStyle = 'rgba(92,107,124,.45)'; ctx.lineWidth = 1; ctx.setLineDash([2, 7])
      mm.poly(ARC7_NORTH, false); ctx.stroke(); ctx.setLineDash([])
      ARC_LINES.forEach((arc, k) => {
        const last = k === 6
        ctx.strokeStyle = last ? 'rgba(160,139,255,.9)' : 'rgba(160,139,255,.45)'
        ctx.lineWidth = last ? 2.2 : 1.1
        if (!last) ctx.setLineDash([6, 7])
        mm.poly(arc, false); ctx.stroke(); ctx.setLineDash([])
        const lbl = arc[Math.floor(arc.length * 0.14)]
        if (mm.view.ppd > 5) {
          ctx.fillStyle = 'rgba(160,139,255,.75)'; ctx.font = '10px ui-monospace,Menlo,monospace'
          const s = mm.scr(lbl)
          ctx.fillText(String(k + 1), s[0] + 4, s[1] - 3)
        }
      })
      // trajectoire radar connue (avant 18:22)
      ctx.strokeStyle = '#59B7FF'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
      ctx.beginPath()
      for (let t = 16.7; t <= T_LAST_RADAR; t += 0.02) {
        const q = radarPosAt(t)
        const s = mm.scr(q)
        if (t === 16.7) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1])
      }
      ctx.stroke()
      // trajectoire simulée
      const { path, arc7, mefePos, score } = cur.result
      ctx.strokeStyle = '#F0A63C'; ctx.lineWidth = 2.4; ctx.setLineDash([8, 6])
      ctx.beginPath()
      path.states.forEach((st, i) => {
        const s = mm.scr(st.pos)
        if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1])
      })
      ctx.stroke(); ctx.setLineDash([])
      // croisements d'arcs, colorés par résidu BTO
      score.perArc.forEach((a, i) => {
        const st = path.stateAt(a.t)
        const s = mm.scr(st.pos)
        const nSig = Math.abs(a.dBto) / HANDSHAKES[i].sigmaBto
        const col = nSig < 1.5 ? '#4FC98F' : nSig < 4 ? '#F0A63C' : '#FF554B'
        ctx.fillStyle = col
        ctx.beginPath(); ctx.arc(s[0], s[1], 4.5, 0, 7); ctx.fill()
        ctx.strokeStyle = 'rgba(7,11,16,.8)'; ctx.lineWidth = 1.5; ctx.stroke()
        mm.hits.push({
          x: s[0], y: s[1], r: 10,
          html: `<b>${HANDSHAKES[i].label}</b><div class='m'>ΔBTO ${a.dBto >= 0 ? '+' : ''}${a.dBto.toFixed(0)} µs (σ ${HANDSHAKES[i].sigmaBto})${a.dBfo !== null ? ` · ΔBFO ${a.dBfo >= 0 ? '+' : ''}${a.dBfo.toFixed(1)} Hz` : ''}</div>`,
        })
      })
      // MEFE + fin de vol
      const sm = mm.scr(mefePos.pos)
      ctx.strokeStyle = '#FF554B'; ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(sm[0] - 5, sm[1]); ctx.lineTo(sm[0] + 5, sm[1])
      ctx.moveTo(sm[0], sm[1] - 5); ctx.lineTo(sm[0], sm[1] + 5); ctx.stroke()
      const s7 = mm.scr(arc7.pos)
      ctx.fillStyle = '#FF554B'
      ctx.beginPath(); ctx.arc(s7[0], s7[1], 5, 0, 7); ctx.fill()
      mm.hits.push({ x: s7[0], y: s7[1], r: 12, html: `<b>Croisement de l'arc 7</b><br>${fmtLL(arc7.pos)}<div class='m'>Position à 00:19:29 UTC selon ce scénario</div>` })
      // rayon fin de vol
      const rNM = cur.p.glide ? 120 : 15
      ctx.strokeStyle = cur.p.glide ? 'rgba(240,166,60,.7)' : 'rgba(255,85,75,.7)'
      ctx.lineWidth = 1.2; ctx.setLineDash([5, 5])
      ctx.beginPath()
      for (let az = 0; az <= 360; az += 6) {
        const q = destNM(arc7.pos[0], arc7.pos[1], az, rNM)
        const s = mm.scr(q)
        if (az === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1])
      }
      ctx.closePath(); ctx.stroke(); ctx.setLineDash([])
      if (mm.view.ppd > 4) {
        ctx.fillStyle = cur.p.glide ? 'rgba(240,166,60,.85)' : 'rgba(255,85,75,.85)'
        ctx.font = '11px system-ui,sans-serif'
        const ls = mm.scr(destNM(arc7.pos[0], arc7.pos[1], 90, rNM))
        ctx.fillText(cur.p.glide ? 'plané piloté ≤ 120 NM (hypothèse contestée)' : 'spirale non pilotée ≤ 15 NM (BFO final)', ls[0] + 6, ls[1])
      }
      // points chauds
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

  const { score, mefe, arc7 } = result
  // 7 BTO + 6 BFO d'arcs + 2 BFO téléphone + 1 carburant
  const dof = 7 + 6 + (p.usePhoneBfo ? 2 : 0) + 1
  // seuils indicatifs, calibrés pour un modèle simplifié (vents grossiers, vitesse constante)
  const verdict = score.chi2 < dof * 3 ? 'ok' : score.chi2 < dof * 8 ? 'warn' : 'bad'
  const verdictTxt = verdict === 'ok'
    ? 'Compatible avec les données satellite'
    : verdict === 'warn' ? 'En tension avec les données' : 'Incompatible avec les données'
  const mefeDelta = (mefe - T_MEFE) * 60

  const set = (patch: Partial<Params>) => setP(prev => ({ ...prev, ...patch }))

  return (
    <div className="mapview">
      <canvas ref={cvRef} aria-label="Carte du laboratoire de trajectoires" />
      <div ref={tipRef} className="maptip" style={{ display: 'none' }} />

      <div className="panel scrolly" style={{ top: 14, left: 14, bottom: 14, width: 318, padding: '14px 16px' }}>
        <h2 className="ptitle" style={{ marginBottom: 4 }}>Laboratoire de trajectoires</h2>
        <p style={{ fontSize: 11.5, color: 'var(--mut)', lineHeight: 1.55, marginBottom: 14 }}>
          Construisez un scénario après le dernier écho radar (18:22 UTC) : il est confronté en direct
          aux 7 mesures satellite (BTO/BFO) et au carburant restant.
        </p>

        <div className="field">
          <label>Préréglages</label>
          <div className="seg">
            {PRESETS.map(pr => (
              <button key={pr.label} title={pr.hint} onClick={() => setP({ ...pr.p })}>{pr.label}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Virage final vers le sud <span className="val">{hhmm(p.turnTime)} UTC</span></label>
          <input
            type="range" min={18.47} max={18.67} step={0.005} value={p.turnTime}
            onChange={e => set({ turnTime: Number(e.target.value) })}
          />
        </div>

        <div className="field">
          <label>Mode de navigation (pilote automatique)</label>
          <div className="seg">
            {NAV_MODES.map(nm => (
              <button
                key={nm.id} title={nm.hint}
                className={p.mode === nm.id ? 'on' : ''}
                onClick={() => set({ mode: nm.id })}
              >{nm.id}</button>
            ))}
          </div>
          <div style={{ fontSize: 11, color: 'var(--mut)', marginTop: 4 }}>
            {NAV_MODES.find(nm => nm.id === p.mode)?.label} — {NAV_MODES.find(nm => nm.id === p.mode)?.hint}
          </div>
        </div>

        <div className="field">
          <label>{p.mode === 'CTH' || p.mode === 'CMH' ? 'Cap initial' : 'Route initiale'} <span className="val">{p.angle.toFixed(0)}°</span></label>
          <input
            type="range" min={150} max={210} step={0.5} value={p.angle}
            onChange={e => set({ angle: Number(e.target.value) })}
          />
        </div>

        <div className="field">
          <label>Mach <span className="val">{p.mach.toFixed(3)} (TAS {machToTAS(p.mach, p.altFt).toFixed(0)} kt)</span></label>
          <input
            type="range" min={0.70} max={0.85} step={0.002} value={p.mach}
            onChange={e => set({ mach: Number(e.target.value) })}
          />
        </div>

        <div className="field">
          <label>Altitude <span className="val">FL{Math.round(p.altFt / 100)}</span></label>
          <input
            type="range" min={25000} max={41000} step={500} value={p.altFt}
            onChange={e => set({ altFt: Number(e.target.value) })}
          />
        </div>

        <div className="field">
          <label>Options</label>
          <div className="seg">
            <button className={p.windOn ? 'on' : ''} onClick={() => set({ windOn: !p.windOn })}>Vents</button>
            <button className={p.usePhoneBfo ? 'on' : ''} title="Utiliser le BFO de l'appel sans réponse de 18:40 comme contrainte" onClick={() => set({ usePhoneBfo: !p.usePhoneBfo })}>BFO 18:40</button>
            <button className={p.glide ? 'on' : ''} title="Fin de vol : plané piloté (≤120 NM) au lieu de spirale non pilotée (≤15 NM)" onClick={() => set({ glide: !p.glide })}>Plané</button>
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, marginTop: 4 }}>
          <div style={{ marginBottom: 10 }}>
            <span className={`badge ${verdict}`}>{verdictTxt}</span>
          </div>
          <div className="st"><span className="k">χ² total</span><span className="v">{score.chi2.toFixed(1)} <span style={{ color: 'var(--mut)' }}>/ {dof} ddl</span></span></div>
          <div className="st"><span className="k">Arc 7 croisé à</span><span className="v">{fmtLL(arc7.pos)}</span></div>
          <div className="st">
            <span className="k">Carburant épuisé</span>
            <span className="v">
              {hhmm(mefe)} <span style={{ color: Math.abs(mefeDelta) < 20 ? 'var(--ok)' : Math.abs(mefeDelta) < 45 ? 'var(--inf)' : 'var(--alert)' }}>
                ({mefeDelta >= 0 ? '+' : ''}{mefeDelta.toFixed(0)} min vs 00:17)
              </span>
            </span>
          </div>
        </div>

        <table className="data" style={{ marginTop: 12 }}>
          <thead>
            <tr><th>Arc</th><th>ΔBTO µs</th><th>ΔBFO Hz</th></tr>
          </thead>
          <tbody>
            {score.perArc.map((a, i) => {
              const nb = Math.abs(a.dBto) / HANDSHAKES[i].sigmaBto
              const cb = nb < 1.5 ? 'var(--ok)' : nb < 4 ? 'var(--inf)' : 'var(--alert)'
              const nf = a.dBfo !== null ? Math.abs(a.dBfo) / 5.5 : 0
              const cf = nf < 1.5 ? 'var(--ok)' : nf < 4 ? 'var(--inf)' : 'var(--alert)'
              return (
                <tr key={a.label}>
                  <td className="t" style={{ fontSize: 11 }}>{a.label.replace(' · ', ' ')}</td>
                  <td style={{ color: cb }}>{a.dBto >= 0 ? '+' : ''}{a.dBto.toFixed(0)}</td>
                  <td style={{ color: a.dBfo === null ? 'var(--mut)' : cf }}>{a.dBfo === null ? '—' : `${a.dBfo >= 0 ? '+' : ''}${a.dBfo.toFixed(1)}`}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p style={{ fontSize: 10.5, color: 'var(--mut)', lineHeight: 1.5, marginTop: 10 }}>
          ΔBTO : écart entre le délai satellite mesuré et celui de votre trajectoire (précision ±29–62 µs).
          ΔBFO : écart Doppler (±~7 Hz). Les BFO des log-on 18:25 et 00:19 ne contraignent pas la position
          (transitoires de l'oscillateur) et sont exclus du score.
        </p>
      </div>

      <div className="panel zoomctl" style={{ bottom: 14 }}>
        <button onClick={() => mapRef.current?.zoomBy(1.4)} aria-label="Zoomer">+</button>
        <button onClick={() => mapRef.current?.zoomBy(1 / 1.4)} aria-label="Dézoomer">−</button>
      </div>
    </div>
  )
}
