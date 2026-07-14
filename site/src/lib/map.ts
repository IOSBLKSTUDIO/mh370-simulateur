// Moteur de carte canvas (équirectangulaire) : pan, zoom molette, pinch, tooltips.
import type { LL } from './geo'

export interface Hit { x: number; y: number; r: number; html: string }
export interface MapView { cx: number; cy: number; ppd: number } // centre lon/lat + pixels par degré

export class CanvasMap {
  view: MapView
  hits: Hit[] = []
  draw: ((m: CanvasMap, ctx: CanvasRenderingContext2D, ts: number) => void) | null = null
  onUserMove: (() => void) | null = null
  W = 0
  H = 0
  reducedMotion = false

  private tip: HTMLDivElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private raf = 0
  private ro: ResizeObserver | null = null
  private ptrs: Record<string, [number, number]> = {}
  private pinch0: { d: number; ppd: number; geo: [number, number] } | null = null
  private dragging = false
  private cleanup: (() => void)[] = []

  constructor(view: MapView) {
    this.view = { ...view }
    this.reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  }

  sx(lo: number): number { return this.W / 2 + (lo - this.view.cx) * this.view.ppd }
  sy(la: number): number { return this.H / 2 - (la - this.view.cy) * this.view.ppd }
  scr(p: LL): [number, number] { return [this.sx(p[1]), this.sy(p[0])] }
  invert(x: number, y: number): LL {
    return [this.view.cy + (this.H / 2 - y) / this.view.ppd, this.view.cx + (x - this.W / 2) / this.view.ppd]
  }
  poly(pts: LL[] | number[][], close?: boolean): void {
    const ctx = this.ctx!
    ctx.beginPath()
    for (let i = 0; i < pts.length; i++) {
      const x = this.sx(pts[i][1]), y = this.sy(pts[i][0])
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    if (close) ctx.closePath()
  }

  attach(canvas: HTMLCanvasElement, tip?: HTMLDivElement): void {
    this.tip = tip ?? null
    this.ctx = canvas.getContext('2d')!
    const parent = canvas.parentElement!

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      this.W = parent.clientWidth
      this.H = parent.clientHeight
      canvas.width = Math.max(1, Math.round(this.W * dpr))
      canvas.height = Math.max(1, Math.round(this.H * dpr))
      this.ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    this.ro = new ResizeObserver(resize)
    this.ro.observe(parent)
    resize()

    const on = <K extends keyof HTMLElementEventMap>(ev: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      canvas.addEventListener(ev, fn as EventListener, opts)
      this.cleanup.push(() => canvas.removeEventListener(ev, fn as EventListener))
    }

    on('pointerdown', (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId)
      this.ptrs[e.pointerId] = [e.clientX, e.clientY]
      const ks = Object.keys(this.ptrs)
      if (ks.length === 2) {
        const a = this.ptrs[ks[0]], b = this.ptrs[ks[1]]
        const rect = canvas.getBoundingClientRect()
        const mid: [number, number] = [(a[0] + b[0]) / 2 - rect.left, (a[1] + b[1]) / 2 - rect.top]
        const g = this.invert(mid[0], mid[1])
        this.pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), ppd: this.view.ppd, geo: [g[0], g[1]] }
      }
      this.dragging = true
      canvas.classList.add('drag')
      this.hideTip()
    })
    on('pointermove', (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const lx = e.clientX - rect.left, ly = e.clientY - rect.top
      if (this.ptrs[e.pointerId]) {
        const prev = this.ptrs[e.pointerId]
        this.ptrs[e.pointerId] = [e.clientX, e.clientY]
        const ks = Object.keys(this.ptrs)
        if (ks.length === 1) {
          this.view.cx -= (e.clientX - prev[0]) / this.view.ppd
          this.view.cy += (e.clientY - prev[1]) / this.view.ppd
          this.onUserMove?.()
        } else if (ks.length === 2 && this.pinch0) {
          const a = this.ptrs[ks[0]], b = this.ptrs[ks[1]]
          const d = Math.hypot(a[0] - b[0], a[1] - b[1])
          const np = Math.max(2.2, Math.min(120, this.pinch0.ppd * d / this.pinch0.d))
          const mid: [number, number] = [(a[0] + b[0]) / 2 - rect.left, (a[1] + b[1]) / 2 - rect.top]
          this.view.ppd = np
          this.view.cx = this.pinch0.geo[1] - (mid[0] - this.W / 2) / np
          this.view.cy = this.pinch0.geo[0] + (mid[1] - this.H / 2) / np
          this.onUserMove?.()
        }
      } else {
        this.hover(lx, ly, false)
      }
    })
    const endPtr = (e: PointerEvent) => {
      delete this.ptrs[e.pointerId]
      if (Object.keys(this.ptrs).length < 2) this.pinch0 = null
      if (Object.keys(this.ptrs).length === 0) { this.dragging = false; canvas.classList.remove('drag') }
    }
    on('pointerup', (e: PointerEvent) => {
      endPtr(e)
      const rect = canvas.getBoundingClientRect()
      this.hover(e.clientX - rect.left, e.clientY - rect.top, true)
    })
    on('pointercancel', endPtr)
    on('wheel', (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const lx = e.clientX - rect.left, ly = e.clientY - rect.top
      const f = Math.exp(-e.deltaY * 0.0015)
      const np = Math.max(2.2, Math.min(120, this.view.ppd * f))
      const g = this.invert(lx, ly)
      this.view.ppd = np
      this.view.cx = g[1] - (lx - this.W / 2) / np
      this.view.cy = g[0] - (this.H / 2 - ly) / np
      this.onUserMove?.()
    }, { passive: false })

    const loop = (ts: number) => {
      this.hits.length = 0
      if (this.ctx && this.draw) this.draw(this, this.ctx, ts)
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  zoomBy(f: number): void {
    this.view.ppd = Math.max(2.2, Math.min(120, this.view.ppd * f))
    this.onUserMove?.()
  }

  private hideTip(): void { if (this.tip) this.tip.style.display = 'none' }
  private hover(x: number, y: number, isTap: boolean): void {
    if (!this.tip) return
    if (this.dragging) { this.hideTip(); return }
    let best: Hit | null = null, bd = 1e9
    for (const h of this.hits) {
      const d = Math.hypot(h.x - x, h.y - y)
      if (d <= h.r + (isTap ? 8 : 0) && d < bd) { bd = d; best = h }
    }
    if (best) {
      this.tip.innerHTML = best.html
      this.tip.style.display = 'block'
      const tw = this.tip.offsetWidth, th = this.tip.offsetHeight
      this.tip.style.left = `${Math.min(this.W - tw - 10, Math.max(10, x + 14))}px`
      this.tip.style.top = `${Math.min(this.H - th - 10, Math.max(10, y + 14))}px`
    } else this.hideTip()
  }

  destroy(): void {
    cancelAnimationFrame(this.raf)
    this.ro?.disconnect()
    this.cleanup.forEach(fn => fn())
    this.cleanup = []
    this.ctx = null
  }
}
