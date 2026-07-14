import { useEffect, useState, lazy, Suspense } from 'react'

const ReplayView = lazy(() => import('./views/ReplayView'))
const LabView = lazy(() => import('./views/LabView'))
const MonteCarloView = lazy(() => import('./views/MonteCarloView'))
const HypothesesView = lazy(() => import('./views/HypothesesView'))
const DriftView = lazy(() => import('./views/DriftView'))
const MethodView = lazy(() => import('./views/MethodView'))
const CommunityView = lazy(() => import('./views/CommunityView'))

const TABS = [
  { id: 'replay', num: '01', label: 'Reconstitution' },
  { id: 'lab', num: '02', label: 'Laboratoire de trajectoires' },
  { id: 'mc', num: '03', label: 'Monte-Carlo' },
  { id: 'hypo', num: '04', label: 'Hypothèses' },
  { id: 'drift', num: '05', label: 'Débris & dérive' },
  { id: 'method', num: '06', label: 'Méthode & données' },
  { id: 'communaute', num: '07', label: 'Communauté' },
] as const

type TabId = (typeof TABS)[number]['id']

function tabFromHash(): TabId {
  const h = window.location.hash.slice(1).split('?')[0]
  const found = TABS.find(t => t.id === h)
  return found ? found.id : 'replay'
}

export default function App() {
  const [tab, setTab] = useState<TabId>(tabFromHash)

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (id: TabId) => {
    // replaceState : ne pollue pas l'historique, conserve les éventuels params (#lab?…)
    history.replaceState(null, '', `#${id}`)
    setTab(id)
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <b>MH370</b>
          <span>· 9M-MRO · 8 mars 2014</span>
        </div>
        <nav className="tabs" aria-label="Sections">
          {TABS.map(t => (
            <button key={t.id} className={`tab${tab === t.id ? ' on' : ''}`} onClick={() => go(t.id)}>
              <span className="num">{t.num}</span>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="disclaimer-pill" title="Outil indépendant à but éducatif et analytique — il ne remplace pas l'enquête officielle.">
          <i />Outil éducatif indépendant
        </div>
      </header>
      <main className="viewwrap">
        <Suspense fallback={<div style={{ padding: 40, color: 'var(--mut)' }}>Chargement…</div>}>
          {tab === 'replay' && <ReplayView />}
          {tab === 'lab' && <LabView />}
          {tab === 'mc' && <MonteCarloView />}
          {tab === 'hypo' && <HypothesesView />}
          {tab === 'drift' && <DriftView />}
          {tab === 'method' && <MethodView />}
          {tab === 'communaute' && <CommunityView />}
        </Suspense>
      </main>
    </div>
  )
}
