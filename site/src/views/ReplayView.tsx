// Reconstitution du vol — portage React du simulateur d'origine.
// Les arcs affichés sont désormais calculés depuis les BTO réels (lib/arcs).
import { useEffect, useRef } from 'react'
import './replay.css'
import { gc, slerp, brng, D2R, type LL } from '../lib/geo'
import {
  WP, EVENTS, T_TAKEOFF, T_MEFE, T_ARC7, T_IMPACT, T_MAX, T_LAST_RADAR, T_FMT,
  END_CSIRO, FUEL_AT_TAKEOFF_KG, hhmmss,
} from '../data/flight'
import { COAST, ISLES, CITIES } from '../data/geography'
import { HANDSHAKES, subSatAt } from '../data/inmarsat'
import { ARC_LINES, ARC7_NORTH, ZONE_BANDS } from '../lib/arcs'
import { DEBRIS } from '../data/debris'
import { HOTSPOTS } from '../data/zones'

// ---------- échantillonnage de la trajectoire de reconstitution ----------
interface Sample { t: number; la: number; lo: number; cum: number }
const SAMPLES: Sample[] = []
;(() => {
  const dt = 1 / 240
  let cum = 0
  let prev: LL | null = null
  for (let t = T_TAKEOFF; t <= T_MEFE + 1e-9; t += dt) {
    let p: LL
    if (t < T_FMT) {
      p = [WP[0][1], WP[0][2]]
      for (let i = 0; i < WP.length - 1; i++) {
        if (t <= WP[i + 1][0]) {
          p = slerp([WP[i][1], WP[i][2]], [WP[i + 1][1], WP[i + 1][2]], (t - WP[i][0]) / (WP[i + 1][0] - WP[i][0]))
          break
        }
      }
    } else {
      p = slerp([WP[WP.length - 1][1], WP[WP.length - 1][2]], END_CSIRO, (t - T_FMT) / (T_MEFE - T_FMT))
    }
    if (prev) cum += gc(prev, p) * 60
    SAMPLES.push({ t, la: p[0], lo: p[1], cum })
    prev = p
  }
  // spirale finale (illustration des simulations Boeing)
  const n = 40
  for (let i = 1; i <= n; i++) {
    const u = i / n, ang = u * 2.5 * 2 * Math.PI, r = 0.22 * (1 - u) + 0.02
    const la = END_CSIRO[0] + r * Math.cos(ang)
    const lo = END_CSIRO[1] + (r * Math.sin(ang)) / Math.cos(END_CSIRO[0] * D2R)
    const tt = T_MEFE + (T_IMPACT - T_MEFE) * u
    cum += gc(prev!, [la, lo]) * 60
    SAMPLES.push({ t: tt, la, lo, cum })
    prev = [la, lo]
  }
  SAMPLES.push({ t: T_MAX, la: END_CSIRO[0], lo: END_CSIRO[1], cum })
})()

function idxAt(t: number): number {
  let lo = 0, hi = SAMPLES.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SAMPLES[m].t <= t) lo = m; else hi = m }
  return lo
}
function posAt(t: number): LL {
  if (t <= T_TAKEOFF) return [SAMPLES[0].la, SAMPLES[0].lo]
  if (t >= T_IMPACT) return [END_CSIRO[0], END_CSIRO[1]]
  const i = idxAt(t), a = SAMPLES[i], b = SAMPLES[Math.min(i + 1, SAMPLES.length - 1)]
  const f = (t - a.t) / Math.max(1e-9, b.t - a.t)
  return [a.la + (b.la - a.la) * f, a.lo + (b.lo - a.lo) * f]
}
function cumAt(t: number): number {
  const i = idxAt(Math.min(t, T_IMPACT))
  const a = SAMPLES[i], b = SAMPLES[Math.min(i + 1, SAMPLES.length - 1)]
  const f = Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-9, b.t - a.t)))
  return a.cum + (b.cum - a.cum) * f
}
function spdAt(t: number): number {
  if (t <= T_TAKEOFF + 0.004 || t >= T_IMPACT) return 0
  return (gc(posAt(t - 0.004), posAt(t + 0.004)) * 60) / 0.008
}
function srcTxt(t: number): string {
  if (t < 17.3536) return 'Radar civil + ADS-B'
  if (t < T_LAST_RADAR) return 'Radar militaire'
  if (t < T_ARC7) return 'Inmarsat (BTO/BFO)'
  return '—'
}
function ppdTarget(t: number): number {
  if (t < 18.55) return 30
  if (t < 19.8) return 30 + ((9 - 30) * (t - 18.55)) / (19.8 - 18.55)
  if (t < 24.27) return 9
  return 24
}

const HS_TIMES = HANDSHAKES.map(h => h.t)
const JET_PATH = 'M12 1.5l2 6.5 8 4v2.2l-8-1.9v5.2l2.6 2v1.8L12 20.2 7.4 21.3v-1.8l2.6-2v-5.2l-8 1.9V12l8-4z'

export default function ReplayView() {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current!
    const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector(sel) as T
    const cv = $('#rp-cv') as unknown as HTMLCanvasElement
    const ctx = cv.getContext('2d')!
    const tip = $('#rp-tip') as HTMLDivElement
    const JET = new Path2D(JET_PATH)
    const RM = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let W = 0, H = 0
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      W = root.clientWidth; H = root.clientHeight
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(root)
    resize()

    const view = { cx: 100.5, cy: 4.5, ppd: 30 }
    const sx = (lo: number) => W / 2 + (lo - view.cx) * view.ppd
    const sy = (la: number) => H / 2 - (la - view.cy) * view.ppd
    const scr = (p: LL | number[]) => [sx(p[1]), sy(p[0])] as [number, number]
    const poly = (pts: LL[] | number[][], close?: boolean) => {
      ctx.beginPath()
      for (let i = 0; i < pts.length; i++) {
        const x = sx(pts[i][1]), y = sy(pts[i][0])
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
      }
      if (close) ctx.closePath()
    }

    const flags: Record<string, boolean> = { conf: true, inf: true, arcs: true, zones: true, deb: true }
    let simT = T_TAKEOFF, playing = true, rate = 600, follow = true, ended = false
    let pings: { t0: number; p: LL }[] = []
    const pingDone = HS_TIMES.map(() => false)
    interface Hit { x: number; y: number; r: number; html: string }
    const HITS: Hit[] = []

    const evEls = Array.from(root.querySelectorAll('.rp-evt')) as HTMLElement[]
    const slider = $('#rp-slider') as HTMLInputElement

    function render(now: number) {
      HITS.length = 0
      ctx.fillStyle = '#0A1420'; ctx.fillRect(0, 0, W, H)
      const lonMin = view.cx - W / 2 / view.ppd, lonMax = view.cx + W / 2 / view.ppd
      const latMax = view.cy + H / 2 / view.ppd, latMin = view.cy - H / 2 / view.ppd
      ctx.strokeStyle = 'rgba(148,170,190,.06)'; ctx.lineWidth = 1
      ctx.fillStyle = '#3A4756'; ctx.font = '10px ui-monospace,Menlo,monospace'
      for (let g = Math.ceil(lonMin / 10) * 10; g <= lonMax; g += 10) {
        const x = sx(g)
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke()
        if (view.ppd > 3.5) ctx.fillText(g < 0 ? `${-g}°O` : `${g}°E`, x + 3, 14)
      }
      for (let g = Math.ceil(latMin / 10) * 10; g <= latMax; g += 10) {
        const y = sy(g)
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
        if (view.ppd > 3.5) ctx.fillText(g < 0 ? `${-g}°S` : `${g}°N`, 6, y - 4)
      }
      if (flags.zones) {
        for (const b of ZONE_BANDS) {
          poly(b.pts, true)
          ctx.fillStyle = `rgba(${b.zone.color},.14)`; ctx.fill()
          ctx.strokeStyle = `rgba(${b.zone.color},.65)`; ctx.lineWidth = 1
          ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([])
        }
      }
      ctx.lineJoin = 'round'
      for (const c of COAST) {
        poly(c, true)
        ctx.fillStyle = '#111A24'; ctx.fill()
        ctx.strokeStyle = '#26313D'; ctx.lineWidth = 1; ctx.stroke()
      }
      ctx.fillStyle = '#26313D'
      for (const p of ISLES) {
        const s = scr(p); ctx.beginPath(); ctx.arc(s[0], s[1], 2.5, 0, 7); ctx.fill()
      }
      if (flags.zones && view.ppd >= 4 && view.ppd <= 18) {
        ctx.font = '11px system-ui,sans-serif'
        for (const b of ZONE_BANDS) {
          const s = scr(b.anchor)
          ctx.fillStyle = `rgba(${b.zone.color},.95)`
          ctx.fillText(b.zone.label, s[0], s[1])
        }
      }
      if (flags.arcs) {
        ctx.strokeStyle = 'rgba(92,107,124,.5)'; ctx.lineWidth = 1.2; ctx.setLineDash([2, 7])
        poly(ARC7_NORTH, false); ctx.stroke(); ctx.setLineDash([])
        if (view.ppd < 12) {
          const gl = scr(ARC7_NORTH[Math.floor(ARC7_NORTH.length * 0.75)])
          ctx.fillStyle = 'rgba(92,107,124,.8)'; ctx.font = '11px system-ui,sans-serif'
          ctx.fillText('corridor nord — exclu (Doppler)', gl[0], gl[1])
        }
        for (let k = 0; k < HS_TIMES.length; k++) {
          if (simT < HS_TIMES[k]) continue
          const last7 = k === 6
          ctx.strokeStyle = last7 ? 'rgba(160,139,255,.95)' : 'rgba(160,139,255,.5)'
          ctx.lineWidth = last7 ? 2.6 : 1.3
          if (!last7) ctx.setLineDash([6, 7])
          poly(ARC_LINES[k], false); ctx.stroke(); ctx.setLineDash([])
        }
        if (simT >= T_ARC7) {
          const al = scr(ARC_LINES[6][20])
          ctx.fillStyle = '#A08BFF'; ctx.font = '600 12px system-ui,sans-serif'
          ctx.fillText('7e arc — 00:19 UTC', al[0] + 8, al[1] - 6)
        }
        const ss = scr(subSatAt(Math.min(simT, T_ARC7)))
        ctx.strokeStyle = '#A08BFF'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.arc(ss[0], ss[1], 4, 0, 7); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(ss[0] - 8, ss[1]); ctx.lineTo(ss[0] + 8, ss[1])
        ctx.moveTo(ss[0], ss[1] - 8); ctx.lineTo(ss[0], ss[1] + 8); ctx.stroke()
        HITS.push({ x: ss[0], y: ss[1], r: 12, html: "<b>Inmarsat-3 F1</b><div class='m'>Orbite légèrement inclinée (~1,6°) — son mouvement nord-sud est ce qui a permis de distinguer corridor sud et corridor nord. Les 7 « handshakes » sont les seules traces après 18:22 UTC.</div>" })
      }
      const i = idxAt(Math.min(simT, T_IMPACT))
      if (flags.conf) {
        ctx.strokeStyle = '#59B7FF'; ctx.lineWidth = 3; ctx.lineCap = 'round'
        const lim = Math.min(i + 1, idxAt(T_LAST_RADAR) + 1)
        ctx.beginPath()
        for (let a = 0; a < lim; a++) {
          const x1 = sx(SAMPLES[a].lo), y1 = sy(SAMPLES[a].la)
          if (a === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1)
        }
        if (simT < T_LAST_RADAR) { const pc = posAt(simT); ctx.lineTo(sx(pc[1]), sy(pc[0])) }
        ctx.stroke()
      }
      if (flags.inf && simT > T_LAST_RADAR) {
        ctx.strokeStyle = '#F0A63C'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 7])
        const j0 = idxAt(T_LAST_RADAR)
        ctx.beginPath()
        for (let b2 = j0; b2 <= i; b2++) {
          const x2 = sx(SAMPLES[b2].lo), y2 = sy(SAMPLES[b2].la)
          if (b2 === j0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2)
        }
        const pi = posAt(simT); ctx.lineTo(sx(pi[1]), sy(pi[0]))
        ctx.stroke(); ctx.setLineDash([])
      }
      ctx.font = '11px system-ui,sans-serif'
      for (const c of CITIES) {
        if (view.ppd < c[3]) continue
        const s = scr([c[0], c[1]])
        ctx.fillStyle = '#B9C6D4'
        ctx.beginPath(); ctx.arc(s[0], s[1], 2.5, 0, 7); ctx.fill()
        ctx.fillText(c[2], s[0] + 6, s[1] + 4)
      }
      if (flags.deb) {
        for (const d of DEBRIS) {
          const s = scr([d.lat, d.lon])
          ctx.fillStyle = 'rgba(240,166,60,.55)'; ctx.strokeStyle = '#F0A63C'; ctx.lineWidth = 1.5
          ctx.beginPath(); ctx.arc(s[0], s[1], 5, 0, 7); ctx.fill(); ctx.stroke()
          HITS.push({ x: s[0], y: s[1], r: 11, html: `<b>${d.piece}</b><br>${d.place}<div class='m'>${d.date} · ${d.status}</div>` })
        }
      }
      for (const h of HOTSPOTS) {
        const s = scr(h.pos)
        ctx.strokeStyle = '#D9E2EB'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(s[0] - 4, s[1] - 4); ctx.lineTo(s[0] + 4, s[1] + 4)
        ctx.moveTo(s[0] + 4, s[1] - 4); ctx.lineTo(s[0] - 4, s[1] + 4); ctx.stroke()
        HITS.push({ x: s[0], y: s[1], r: 10, html: `<b>${h.label}</b><div class='m'>${h.detail}</div>` })
      }
      pings = pings.filter(pg => now - pg.t0 < 1700)
      const ssat = scr(subSatAt(Math.min(simT, T_ARC7)))
      for (const pg of pings) {
        const age = (now - pg.t0) / 1700, s = scr(pg.p)
        ctx.globalAlpha = 1 - age
        ctx.strokeStyle = '#A08BFF'; ctx.lineWidth = 1.6
        ctx.beginPath(); ctx.arc(s[0], s[1], RM ? 10 : 6 + age * 38, 0, 7); ctx.stroke()
        ctx.setLineDash([3, 6]); ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(ssat[0], ssat[1]); ctx.stroke(); ctx.setLineDash([])
        ctx.globalAlpha = 1
      }
      const p = posAt(simT)
      const sp = scr(p)
      if (simT < T_IMPACT) {
        const q = posAt(Math.min(simT + 0.01, T_IMPACT - 0.001))
        const ang = brng(p, q) * D2R
        ctx.save()
        ctx.translate(sp[0], sp[1]); ctx.rotate(ang); ctx.scale(1.15, 1.15); ctx.translate(-12, -12)
        ctx.shadowColor = simT > T_LAST_RADAR ? 'rgba(240,166,60,.6)' : 'rgba(89,183,255,.55)'
        ctx.shadowBlur = 8
        ctx.fillStyle = simT > T_LAST_RADAR ? '#F0A63C' : '#59B7FF'
        ctx.fill(JET)
        ctx.restore()
      } else {
        const se = scr(END_CSIRO)
        const ph = RM ? 0.35 : (now % 2000) / 2000
        for (const f of [ph, (ph + 0.5) % 1]) {
          ctx.globalAlpha = 1 - f; ctx.strokeStyle = '#FF554B'; ctx.lineWidth = 2
          ctx.beginPath(); ctx.arc(se[0], se[1], 5 + f * 24, 0, 7); ctx.stroke(); ctx.globalAlpha = 1
        }
        ctx.fillStyle = '#FF554B'; ctx.beginPath(); ctx.arc(se[0], se[1], 5, 0, 7); ctx.fill()
        ctx.font = '600 12px system-ui,sans-serif'
        ctx.fillText('Impact estimé · 35,6°S 92,8°E', se[0] + 12, se[1] - 10)
        HITS.push({ x: se[0], y: se[1], r: 14, html: "<b>Impact estimé</b><br>35,6°S · 92,8°E<div class='m'>Meilleure estimation (dérive CSIRO / ATSB 2017). Zone sondée à plusieurs reprises — épave jamais localisée.</div>" })
      }
    }

    let lastEi = -2
    function updUI() {
      let ei = -1
      EVENTS.forEach((e, k) => { if (simT >= e[0]) ei = k })
      const eiChanged = ei !== lastEi
      lastEi = ei
      if (eiChanged) {
        evEls.forEach((el, k) => {
          el.classList.toggle('on', k === ei)
          el.classList.toggle('past', k < ei)
        })
      }
      if (ei >= 0) {
        $('#rp-nowlbl').textContent = EVENTS[ei][3]
        $('#rp-nowdet').textContent = `${EVENTS[ei][1]} UTC · ${EVENTS[ei][2]} MYT${EVENTS[ei][4] ? ' — ' + EVENTS[ei][4] : ''}`
        if (playing && eiChanged) evEls[ei].scrollIntoView?.({ block: 'nearest' })
      }
      $('#rp-tutc').textContent = hhmmss(simT)
      $('#rp-tmyt').textContent = hhmmss(simT + 8)
      const kt = Math.round(spdAt(simT))
      $('#rp-spd').textContent = simT >= T_IMPACT ? '—' : `${kt} kt · ${Math.round(kt * 1.852)} km/h`
      $('#rp-dist').textContent = `${Math.round(cumAt(simT)).toLocaleString('fr-FR')} NM`
      const fu = Math.max(0, FUEL_AT_TAKEOFF_KG * (1 - (simT - T_TAKEOFF) / (T_MEFE - T_TAKEOFF)))
      $('#rp-fuel').textContent = `${Math.round(fu).toLocaleString('fr-FR')} kg`
      ;($('#rp-fbar i') as HTMLElement).style.width = `${((fu / FUEL_AT_TAKEOFF_KG) * 100).toFixed(1)}%`
      $('#rp-srcv').textContent = srcTxt(simT)
      slider.value = String(Math.round(simT * 3600))
      ;($('#rp-prog') as HTMLElement).style.width = `${((simT - T_TAKEOFF) / (T_MAX - T_TAKEOFF)) * 100}%`
      const playBtn = $('#rp-play')
      if (simT >= T_MAX - 1e-6 && !ended) {
        ended = true; playing = false; playBtn.textContent = '▶'
        $('#rp-endcard').classList.add('show')
      }
      if (simT < T_MAX - 1e-6 && ended) {
        ended = false
        $('#rp-endcard').classList.remove('show')
      }
    }

    let last: number | null = null
    let raf = 0
    function loop(ts: number) {
      if (last === null) last = ts
      // dt borné : au retour d'un onglet en arrière-plan, ne pas sauter des heures de vol
      const dt = Math.min((ts - last) / 1000, 0.1); last = ts
      if (playing) simT = Math.min(T_MAX, simT + (dt * rate) / 3600)
      HS_TIMES.forEach((h, k) => {
        if (simT >= h && !pingDone[k]) {
          pingDone[k] = true
          if (simT - h < 0.03) pings.push({ t0: ts, p: posAt(h) })
        }
        if (simT < h) pingDone[k] = false
      })
      if (follow) {
        const p = posAt(simT)
        view.cx = p[1]; view.cy = p[0]
        const tp = ppdTarget(simT)
        view.ppd += (tp - view.ppd) * Math.min(1, dt * 2.5)
      }
      render(ts)
      updUI()
      raf = requestAnimationFrame(loop)
    }

    // ---------- interactions ----------
    const disposers: (() => void)[] = []
    const on = (el: Element | Document, ev: string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(ev, fn as EventListener, opts)
      disposers.push(() => el.removeEventListener(ev, fn as EventListener))
    }
    const unfollow = () => { follow = false; $('#rp-follow').classList.remove('on') }
    const ptrs: Record<string, [number, number]> = {}
    let dragging = false
    let pinch0: { d: number; ppd: number; geo: [number, number] } | null = null

    const hideTip = () => { tip.style.display = 'none' }
    const hover = (x: number, y: number, isTap?: boolean) => {
      if (dragging) { hideTip(); return }
      let best: Hit | null = null, bd = 1e9
      for (const h of HITS) {
        const d = Math.hypot(h.x - x, h.y - y)
        if (d <= h.r + (isTap ? 8 : 0) && d < bd) { bd = d; best = h }
      }
      if (best) {
        tip.innerHTML = best.html
        tip.style.display = 'block'
        const tw = tip.offsetWidth, th = tip.offsetHeight
        tip.style.left = `${Math.min(W - tw - 10, Math.max(10, x + 14))}px`
        tip.style.top = `${Math.min(H - th - 10, Math.max(10, y + 14))}px`
      } else hideTip()
    }
    const localXY = (e: PointerEvent): [number, number] => {
      const r = cv.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    on(cv, 'pointerdown', ev => {
      const e = ev as PointerEvent
      cv.setPointerCapture(e.pointerId)
      ptrs[e.pointerId] = [e.clientX, e.clientY]
      const ks = Object.keys(ptrs)
      if (ks.length === 2) {
        const a = ptrs[ks[0]], b = ptrs[ks[1]]
        const r = cv.getBoundingClientRect()
        const mid = [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top]
        pinch0 = {
          d: Math.hypot(a[0] - b[0], a[1] - b[1]), ppd: view.ppd,
          geo: [view.cy + (H / 2 - mid[1]) / view.ppd, view.cx + (mid[0] - W / 2) / view.ppd],
        }
      }
      dragging = true; cv.classList.add('drag'); hideTip()
    })
    on(cv, 'pointermove', ev => {
      const e = ev as PointerEvent
      if (ptrs[e.pointerId]) {
        const prev = ptrs[e.pointerId]
        ptrs[e.pointerId] = [e.clientX, e.clientY]
        const ks = Object.keys(ptrs)
        if (ks.length === 1) {
          view.cx -= (e.clientX - prev[0]) / view.ppd
          view.cy += (e.clientY - prev[1]) / view.ppd
          unfollow()
        } else if (ks.length === 2 && pinch0) {
          const a = ptrs[ks[0]], b = ptrs[ks[1]]
          const d = Math.hypot(a[0] - b[0], a[1] - b[1])
          const np = Math.max(2.2, Math.min(90, (pinch0.ppd * d) / pinch0.d))
          const r = cv.getBoundingClientRect()
          const mid = [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top]
          view.ppd = np
          view.cx = pinch0.geo[1] - (mid[0] - W / 2) / np
          view.cy = pinch0.geo[0] + (mid[1] - H / 2) / np
          unfollow()
        }
      } else {
        const [x, y] = localXY(e)
        hover(x, y)
      }
    })
    const endPtr = (ev: Event) => {
      const e = ev as PointerEvent
      delete ptrs[e.pointerId]
      if (Object.keys(ptrs).length < 2) pinch0 = null
      if (Object.keys(ptrs).length === 0) { dragging = false; cv.classList.remove('drag') }
    }
    on(cv, 'pointerup', ev => {
      endPtr(ev)
      const [x, y] = localXY(ev as PointerEvent)
      hover(x, y, true)
    })
    on(cv, 'pointercancel', endPtr)
    on(cv, 'wheel', ev => {
      const e = ev as WheelEvent
      e.preventDefault()
      const r = cv.getBoundingClientRect()
      const lx = e.clientX - r.left, ly = e.clientY - r.top
      const f = Math.exp(-e.deltaY * 0.0015)
      const np = Math.max(2.2, Math.min(90, view.ppd * f))
      const glo = view.cx + (lx - W / 2) / view.ppd
      const gla = view.cy - (ly - H / 2) / view.ppd
      view.ppd = np
      view.cx = glo - (lx - W / 2) / np
      view.cy = gla - (H / 2 - ly) / np
      unfollow()
    }, { passive: false })
    on($('#rp-zin'), 'click', () => { view.ppd = Math.min(90, view.ppd * 1.4); unfollow() })
    on($('#rp-zout'), 'click', () => { view.ppd = Math.max(2.2, view.ppd / 1.4); unfollow() })
    on($('#rp-play'), 'click', () => {
      if (simT >= T_MAX - 1e-6) simT = T_TAKEOFF
      playing = !playing
      $('#rp-play').textContent = playing ? '❚❚' : '▶'
    })
    on($('#rp-replay'), 'click', () => {
      simT = T_TAKEOFF; playing = true
      $('#rp-play').textContent = '❚❚'
      follow = true; $('#rp-follow').classList.add('on')
      view.ppd = 30
    })
    on(slider, 'input', () => {
      simT = Number(slider.value) / 3600
      playing = false
      $('#rp-play').textContent = '▶'
    })
    root.querySelectorAll('#rp-rates button').forEach(b => {
      on(b, 'click', () => {
        rate = Number((b as HTMLElement).dataset.r)
        root.querySelectorAll('#rp-rates button').forEach(x => x.classList.remove('on'))
        b.classList.add('on')
      })
    })
    on($('#rp-follow'), 'click', () => {
      follow = !follow
      $('#rp-follow').classList.toggle('on', follow)
    })
    root.querySelectorAll('.rp-lg').forEach(el => {
      on(el, 'click', () => {
        const g = (el as HTMLElement).dataset.g!
        el.classList.toggle('off')
        flags[g] = !el.classList.contains('off')
      })
    })
    const keyFn = (ev: Event) => {
      const e = ev as KeyboardEvent
      if (e.code === 'Space' && (e.target as HTMLElement).tagName !== 'INPUT') {
        e.preventDefault()
        ;($('#rp-play') as HTMLButtonElement).click()
      }
    }
    on(document, 'keydown', keyFn)

    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      disposers.forEach(d => d())
    }
  }, [])

  return (
    <div ref={rootRef} className="mapview">
      <canvas id="rp-cv" aria-label="Carte de la reconstitution du vol MH370" role="application" />

      <div className="panel" id="rp-head">
        <h1>MH370 <span>· 9M-MRO</span></h1>
        <div className="sub">Reconstitution du vol du 8 mars 2014 — Kuala Lumpur → océan Indien sud. 239 personnes à bord.</div>
        <div className="lock"><i />Données figées — rapports officiels, aucun paramètre modifiable</div>
      </div>

      <div className="panel" id="rp-chrono">
        <h2 className="ptitle">Chronologie (UTC / heure Malaisie)</h2>
        <div id="rp-evts">
          {EVENTS.map((e, i) => (
            <div key={i} className={`rp-evt ${{ c: '', i: 'inf', a: 'inf', al: 'al' }[e[5]] ?? ''}`}>
              <time><b>{e[1]}</b>{e[2]}</time>
              <div>
                <div className="l">{e[3]}</div>
                {e[4] ? <div className="d">{e[4]}</div> : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel" id="rp-stats">
        <div className="st"><span className="k">UTC</span><span className="v" id="rp-tutc">16:41:43</span></div>
        <div className="st"><span className="k">Malaisie</span><span className="v" id="rp-tmyt">00:41:43</span></div>
        <div className="st"><span className="k">Vitesse sol</span><span className="v" id="rp-spd">0 kt</span></div>
        <div className="st"><span className="k">Distance</span><span className="v" id="rp-dist">0 NM</span></div>
        <div className="st"><span className="k">Source</span><span className="v" id="rp-srcv" style={{ fontSize: 11 }}>Radar civil</span></div>
        <div className="st" style={{ display: 'block', borderBottom: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="k">Carburant</span><span className="v" id="rp-fuel">49 100 kg</span>
          </div>
          <div id="rp-fbar"><i /></div>
        </div>
        <div id="rp-src">
          Sources : <b>SIR Malaisie 2018</b>, <b>ATSB 2017</b>, Inmarsat (BTO/BFO), CSIRO, Ocean Infinity.
          Trajet sud et point final : estimations, jamais confirmés. Les arcs sont calculés depuis les BTO mesurés.
        </div>
      </div>

      <div className="panel" id="rp-legend">
        <div className="rp-lg" data-g="conf"><i style={{ borderColor: 'var(--conf)' }} />Trajet confirmé (radar)</div>
        <div className="rp-lg" data-g="inf"><i style={{ borderColor: 'var(--inf)', borderTopStyle: 'dashed' }} />Trajet déduit (Inmarsat)</div>
        <div className="rp-lg" data-g="arcs"><i style={{ borderColor: 'var(--arc)', borderTopStyle: 'dashed' }} />Arcs satellite 1→7 (BTO réels)</div>
        <div className="rp-lg" data-g="zones"><i className="sq" style={{ background: 'rgba(79,201,143,.4)' }} />Zones explorées 2014-2026</div>
        <div className="rp-lg" data-g="deb"><i className="sq" style={{ background: 'var(--inf)', borderRadius: '50%' }} />Débris retrouvés</div>
      </div>

      <div className="panel zoomctl" id="rp-zoom">
        <button id="rp-zin" aria-label="Zoomer">+</button>
        <button id="rp-zout" aria-label="Dézoomer">−</button>
      </div>

      <div className="panel" id="rp-bar">
        <div id="rp-now">
          <span id="rp-nowlbl">Décollage de Kuala Lumpur</span>
          <span id="rp-nowdet">Piste 32R, cap sur Pékin</span>
        </div>
        <div id="rp-row">
          <button id="rp-play" aria-label="Lecture / pause">❚❚</button>
          <div id="rp-tl">
            <div id="rp-prog" />
            <input
              type="range" id="rp-slider" aria-label="Position dans le temps"
              min={Math.round(T_TAKEOFF * 3600)} max={Math.round(T_MAX * 3600)} step={1}
              defaultValue={Math.round(T_TAKEOFF * 3600)}
            />
            {HANDSHAKES.map(h => (
              <div key={h.t} className="rp-tick" style={{ background: 'var(--arc)', left: `${((h.t - T_TAKEOFF) / (T_MAX - T_TAKEOFF)) * 100}%` }} />
            ))}
            <div className="rp-tick" style={{ background: 'var(--conf)', left: `${((T_LAST_RADAR - T_TAKEOFF) / (T_MAX - T_TAKEOFF)) * 100}%` }} />
            <div className="rp-tick" style={{ background: 'var(--alert)', left: `${((T_IMPACT - T_TAKEOFF) / (T_MAX - T_TAKEOFF)) * 100}%` }} />
          </div>
          <div id="rp-rates">
            <button data-r="60">×60</button>
            <button data-r="240">×240</button>
            <button data-r="600" className="on">×600</button>
            <button data-r="1200">×1200</button>
          </div>
          <button id="rp-follow" className="on">Suivre</button>
        </div>
      </div>

      <div className="maptip" id="rp-tip" style={{ display: 'none' }} />

      <div className="panel" id="rp-endcard">
        <h3>Reconstitution terminée</h3>
        <p>
          Le handshake attendu à 01:15 UTC n'a jamais eu lieu. Malgré ~260 000 km² de fonds marins sondés
          entre 2014 et 2026 (ATSB puis Ocean Infinity), l'épave n'a jamais été localisée. La position affichée
          reste la plus probable, pas une certitude. Explorez les autres scénarios dans le Laboratoire.
        </p>
        <button id="rp-replay">Rejouer</button>
      </div>
    </div>
  )
}
