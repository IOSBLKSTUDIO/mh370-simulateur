// Monte-Carlo : des milliers de scénarios aléatoires sont confrontés aux données
// Inmarsat + carburant ; la carte montre la densité de probabilité des points
// d'impact qui en résulte, comparée aux zones déjà sondées.
import { useEffect, useRef, useState } from 'react'
import { CanvasMap } from '../lib/map'
import { drawBase } from '../data/geography'
import { runMonteCarlo, DEFAULT_CONFIG, type MCConfig, type MCResult } from '../lib/montecarlo'
import { NAV_MODES, type NavMode } from '../lib/nav'
import { ARC_LINES, ARC7_NORTH, ZONE_BANDS } from '../lib/arcs'
import { HOTSPOTS } from '../data/zones'
import { fmtLat, fmtLL } from '../lib/geo'
import { hhmm } from '../data/flight'

export default function MonteCarloView() {
  const [cfg, setCfg] = useState<MCConfig>({ ...DEFAULT_CONFIG })
  const [progress, setProgress] = useState<number | null>(null)
  const [result, setResult] = useState<MCResult | null>(null)
  const cvRef = useRef<HTMLCanvasElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const histRef = useRef<HTMLCanvasElement>(null)
  const mapRef = useRef<CanvasMap | null>(null)
  const resultRef = useRef<MCResult | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  // alphas du nuage pré-calculés une fois par résultat (pas de Math.pow par frame)
  const cloudRef = useRef<{ r: MCResult; alpha: Float32Array } | null>(null)
  resultRef.current = result

  useEffect(() => {
    const m = new CanvasMap({ cx: 96, cy: -27, ppd: 11 })
    mapRef.current = m
    m.draw = (mm, ctx) => {
      drawBase(mm, ctx)
      for (const b of ZONE_BANDS) {
        mm.poly(b.pts, true)
        ctx.fillStyle = `rgba(${b.zone.color},.10)`; ctx.fill()
        ctx.strokeStyle = `rgba(${b.zone.color},.6)`; ctx.lineWidth = 1
        ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([])
        if (mm.view.ppd >= 4) {
          const s = mm.scr(b.anchor)
          ctx.fillStyle = `rgba(${b.zone.color},.9)`; ctx.font = '11px system-ui,sans-serif'
          ctx.fillText(b.zone.label, s[0], s[1])
        }
      }
      ctx.strokeStyle = 'rgba(92,107,124,.4)'; ctx.lineWidth = 1; ctx.setLineDash([2, 7])
      mm.poly(ARC7_NORTH, false); ctx.stroke(); ctx.setLineDash([])
      ARC_LINES.forEach((arc, k) => {
        const last = k === 6
        ctx.strokeStyle = last ? 'rgba(160,139,255,.85)' : 'rgba(160,139,255,.3)'
        ctx.lineWidth = last ? 2 : 1
        if (!last) ctx.setLineDash([6, 7])
        mm.poly(arc, false); ctx.stroke(); ctx.setLineDash([])
      })
      // nuage de probabilité
      const r = resultRef.current
      if (r && r.samples.length) {
        let cloud = cloudRef.current
        if (!cloud || cloud.r !== r) {
          let wMax = 0
          for (const s of r.samples) if (s.weight > wMax) wMax = s.weight
          const alpha = new Float32Array(r.samples.length)
          for (let i = 0; i < r.samples.length; i++) alpha[i] = Math.pow(r.samples[i].weight / wMax, 0.35)
          cloud = { r, alpha }
          cloudRef.current = cloud
        }
        ctx.globalCompositeOperation = 'lighter'
        const sz = Math.max(1.6, Math.min(4, mm.view.ppd / 3))
        for (let i = 0; i < r.samples.length; i++) {
          const a = cloud.alpha[i]
          if (a < 0.02) continue
          const s = r.samples[i]
          const x = mm.sx(s.lon), y = mm.sy(s.lat)
          if (x < -10 || x > mm.W + 10 || y < -10 || y > mm.H + 10) continue
          ctx.globalAlpha = a * 0.32
          ctx.fillStyle = s.end === 'glide' ? '#F0A63C' : '#59B7FF'
          ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz)
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
        // meilleur scénario
        if (r.bestSample) {
          const s = mm.scr([r.bestSample.lat, r.bestSample.lon])
          ctx.strokeStyle = '#4FC98F'; ctx.lineWidth = 2
          ctx.beginPath(); ctx.arc(s[0], s[1], 7, 0, 7); ctx.stroke()
          mm.hits.push({
            x: s[0], y: s[1], r: 12,
            html: `<b>Scénario le plus vraisemblable</b><br>${fmtLL([r.bestSample.lat, r.bestSample.lon])}<div class='m'>${r.bestSample.mode} ${r.bestSample.angle.toFixed(0)}° · M${r.bestSample.mach.toFixed(2)} · FL${Math.round(r.bestSample.altFt / 100)} · χ² ${r.bestSample.chi2.toFixed(1)}</div>`,
          })
        }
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
    return () => {
      m.destroy()
      cancelRef.current?.()
    }
  }, [])

  // histogramme de latitude (pondéré)
  useEffect(() => {
    const cv = histRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const W = cv.width = cv.clientWidth * (window.devicePixelRatio || 1)
    const H = cv.height = 90 * (window.devicePixelRatio || 1)
    ctx.clearRect(0, 0, W, H)
    if (!result || !result.samples.length) return
    const lat0 = -44, lat1 = -20, nb = 72
    const bins = new Float64Array(nb)
    for (const s of result.samples) {
      const b = Math.floor(((s.lat - lat0) / (lat1 - lat0)) * nb)
      if (b >= 0 && b < nb) bins[b] += s.weight
    }
    let bMax = 0
    for (const b of bins) if (b > bMax) bMax = b
    if (bMax <= 0) return
    // bandes des zones sondées en fond
    for (const zb of ZONE_BANDS) {
      const x0 = ((zb.zone.latS - lat0) / (lat1 - lat0)) * W
      const x1 = ((zb.zone.latN - lat0) / (lat1 - lat0)) * W
      ctx.fillStyle = `rgba(${zb.zone.color},.18)`
      ctx.fillRect(x0, 0, x1 - x0, H)
    }
    ctx.fillStyle = '#59B7FF'
    const bw = W / nb
    for (let i = 0; i < nb; i++) {
      const h = (bins[i] / bMax) * (H - 14)
      ctx.fillRect(i * bw, H - h, Math.max(1, bw - 1), h)
    }
    ctx.fillStyle = '#8595A6'
    ctx.font = `${10 * (window.devicePixelRatio || 1)}px ui-monospace,Menlo,monospace`
    for (const lat of [-40, -35, -30, -25]) {
      const x = ((lat - lat0) / (lat1 - lat0)) * W
      ctx.fillText(`${-lat}S`, x - 8, H - 2)
    }
  }, [result])

  const run = () => {
    cancelRef.current?.()
    setResult(null)
    setProgress(0)
    cancelRef.current = runMonteCarlo(
      cfg,
      f => setProgress(f),
      r => { setProgress(null); setResult(r) },
    )
  }

  const toggleMode = (id: NavMode) => {
    setCfg(c => {
      const has = c.modes.includes(id)
      const modes = has ? c.modes.filter(mo => mo !== id) : [...c.modes, id]
      return { ...c, modes: modes.length ? modes : c.modes }
    })
  }

  const pct = (x: number) => `${(x * 100).toFixed(1)} %`

  return (
    <div className="mapview">
      <canvas ref={cvRef} aria-label="Carte de densité Monte-Carlo" />
      <div ref={tipRef} className="maptip" style={{ display: 'none' }} />

      <div className="panel scrolly" style={{ top: 14, left: 14, bottom: 14, width: 322, padding: '14px 16px' }}>
        <h2 className="ptitle" style={{ marginBottom: 4 }}>Monte-Carlo de scénarios</h2>
        <p style={{ fontSize: 11.5, color: 'var(--mut)', lineHeight: 1.55, marginBottom: 14 }}>
          Génère des milliers de trajectoires aléatoires (virage, mode, route, vitesse, altitude),
          pondérées par leur accord avec les mesures BTO/BFO et le carburant — une version navigateur
          de l'approche bayésienne du DSTG.
        </p>

        <div className="field">
          <label>Nombre de scénarios <span className="val">{cfg.n.toLocaleString('fr-FR')}</span></label>
          <div className="seg">
            {[5000, 20000, 50000].map(n => (
              <button key={n} className={cfg.n === n ? 'on' : ''} onClick={() => setCfg(c => ({ ...c, n }))}>{n / 1000}k</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Modes de navigation explorés</label>
          <div className="seg">
            {NAV_MODES.map(nm => (
              <button key={nm.id} title={nm.label} className={cfg.modes.includes(nm.id) ? 'on' : ''} onClick={() => toggleMode(nm.id)}>{nm.id}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Fin de vol</label>
          <div className="seg">
            {([['uncontrolled', 'Spirale (≤15 NM)'], ['glide', 'Plané (≤120 NM)'], ['both', 'Les deux']] as const).map(([id, lbl]) => (
              <button key={id} className={cfg.endMode === id ? 'on' : ''} onClick={() => setCfg(c => ({ ...c, endMode: id }))}>{lbl}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Contraintes</label>
          <div className="seg">
            <button className={cfg.usePhoneBfo ? 'on' : ''} title="BFO de l'appel sans réponse de 18:40" onClick={() => setCfg(c => ({ ...c, usePhoneBfo: !c.usePhoneBfo }))}>BFO 18:40</button>
            <button className={cfg.windOn ? 'on' : ''} onClick={() => setCfg(c => ({ ...c, windOn: !c.windOn }))}>Vents</button>
          </div>
        </div>

        <button className="primary" style={{ width: '100%', marginTop: 4 }} onClick={run} disabled={progress !== null}>
          {progress === null ? '► Lancer la simulation' : `Calcul… ${Math.round(progress * 100)} %`}
        </button>
        {progress !== null && (
          <div className="progressbar" style={{ marginTop: 8 }}><i style={{ width: `${progress * 100}%` }} /></div>
        )}

        {result && (
          <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            <h2 className="ptitle" style={{ marginBottom: 8 }}>Distribution des impacts</h2>
            <canvas ref={histRef} style={{ width: '100%', height: 90, display: 'block' }} />
            <div className="st" style={{ marginTop: 10 }}>
              <span className="k">Médiane</span>
              <span className="v">{fmtLat(result.latQuantiles.q50)}</span>
            </div>
            <div className="st">
              <span className="k">Intervalle 90 %</span>
              <span className="v">{fmtLat(result.latQuantiles.q95)} → {fmtLat(result.latQuantiles.q05)}</span>
            </div>
            <div className="st">
              <span className="k">Échantillon effectif</span>
              <span className="v">{Math.round(result.effN).toLocaleString('fr-FR')}</span>
            </div>
            {result.coverage.map(c => (
              <div className="st" key={c.zoneId}>
                <span className="k" style={{ textTransform: 'none', letterSpacing: 0 }}>{c.label.split('·')[0]}</span>
                <span className="v">{pct(c.mass)}</span>
              </div>
            ))}
            <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 8, background: 'rgba(255,85,75,.08)', border: '1px solid rgba(255,85,75,.3)' }}>
              <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                <b style={{ color: 'var(--alert)' }}>{pct(1 - result.massSearched)}</b> de la masse de probabilité
                de cette simulation se trouve <b>hors</b> des zones déjà sondées.
              </div>
            </div>
            {result.bestSample && (
              <p style={{ fontSize: 11.5, color: 'var(--mut)', lineHeight: 1.6, marginTop: 10 }}>
                Scénario le plus vraisemblable : {result.bestSample.mode} {result.bestSample.angle.toFixed(0)}°,
                M{result.bestSample.mach.toFixed(2)}, FL{Math.round(result.bestSample.altFt / 100)},
                virage {hhmm(result.bestSample.turnTime)} → impact près de {fmtLL([result.bestSample.lat, result.bestSample.lon])} (χ² {result.bestSample.chi2.toFixed(1)}).
              </p>
            )}
            <p style={{ fontSize: 10.5, color: 'var(--mut)', lineHeight: 1.5, marginTop: 8 }}>
              Points bleus : descente non pilotée · points orange : plané piloté. L'intensité reflète
              la vraisemblance (χ² BTO+BFO+carburant).
              {result.temper > 1 && ` Vraisemblance lissée (T≈${result.temper.toFixed(0)}) pour absorber l'erreur du modèle simplifié.`}
              {' '}Meilleur χ² : {result.chi2min.toFixed(0)}. Modèle pédagogique — voir « Méthode ».
            </p>
          </div>
        )}
      </div>

      <div className="panel zoomctl" style={{ bottom: 14 }}>
        <button onClick={() => mapRef.current?.zoomBy(1.4)} aria-label="Zoomer">+</button>
        <button onClick={() => mapRef.current?.zoomBy(1 / 1.4)} aria-label="Dézoomer">−</button>
      </div>
    </div>
  )
}
