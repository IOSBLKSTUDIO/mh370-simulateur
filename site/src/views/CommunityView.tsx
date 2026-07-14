// Espace communautaire : les contributions (observations, hypothèses, corrections
// de calcul) vivent dans les GitHub Issues du dépôt public — affichées ici via
// l'API GitHub (lecture seule, sans authentification), modérées par le mainteneur.
import { useEffect, useState } from 'react'

export const REPO = 'IOSBLKSTUDIO/mh370-simulateur'
const REPO_URL = `https://github.com/${REPO}`

interface GhIssue {
  number: number
  title: string
  html_url: string
  body: string | null
  created_at: string
  comments: number
  user: { login: string; avatar_url: string }
  labels: { name: string }[]
  reactions?: { total_count: number }
  pull_request?: unknown
}

const CATS = [
  {
    key: 'observation',
    title: 'Observations',
    color: 'var(--conf)',
    desc: 'Un fait, un document, un débris, un témoignage sourcé — tout élément factuel vérifiable.',
    template: 'observation.yml',
    cta: 'Ajouter une observation',
  },
  {
    key: 'hypothèse',
    title: 'Hypothèses & scénarios',
    color: 'var(--inf)',
    desc: 'Un scénario construit dans le Laboratoire (collez le lien de votre scénario), avec les éléments pour et contre.',
    template: 'hypothese.yml',
    cta: 'Proposer une hypothèse',
  },
  {
    key: 'calcul',
    title: 'Calculs & modèles',
    color: 'var(--ok)',
    desc: 'Une erreur repérée, une constante à corriger, un raffinement du modèle (BTO, BFO, carburant, dérive, Monte-Carlo).',
    template: 'calcul.yml',
    cta: 'Proposer une correction',
  },
] as const

function timeAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return "aujourd'hui"
  if (days === 1) return 'hier'
  if (days < 31) return `il y a ${days} j`
  const months = Math.floor(days / 30.4)
  return months < 12 ? `il y a ${months} mois` : `il y a ${Math.floor(months / 12)} an${months >= 24 ? 's' : ''}`
}

export default function CommunityView() {
  const [issues, setIssues] = useState<GhIssue[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const ctl = new AbortController()
    fetch(`https://api.github.com/repos/${REPO}/issues?state=open&per_page=60&sort=created`, {
      signal: ctl.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: GhIssue[]) => setIssues(data.filter(i => !i.pull_request)))
      .catch(() => { if (!ctl.signal.aborted) setError(true) })
    return () => ctl.abort()
  }, [])

  const byCat = (key: string) =>
    (issues ?? []).filter(i => i.labels.some(l => l.name.toLowerCase() === key))

  return (
    <div className="docview">
      <div className="doc">
        <h1>Communauté</h1>
        <p className="lead">
          Ce simulateur est un projet ouvert : le code, les données et les modèles sont publics et
          chacun peut les examiner, les contester et les améliorer. Les contributions se font via
          GitHub (compte gratuit requis) et sont relues avant intégration — aucune n'est anonyme,
          toutes restent visibles publiquement.
        </p>

        <div className="note">
          <b>Règles de la communauté.</b> 239 personnes ont disparu avec ce vol et leurs proches
          lisent peut-être ces pages : les contributions se limitent aux faits sourcés et aux
          raisonnements vérifiables. Pas d'accusation de personnes, pas de spéculation présentée
          comme un fait, sources exigées. Les contributions contraires sont fermées sans débat.
        </div>

        <h2>Contribuer</h2>
        <div className="grid2">
          {CATS.map(c => (
            <div key={c.key} className="card cardfull" style={{ cursor: 'default' }}>
              <h3 style={{ color: c.color, marginTop: 0 }}>{c.title}</h3>
              <div className="desc">{c.desc}</div>
              <div className="meta">
                <a href={`${REPO_URL}/issues/new?template=${c.template}`} target="_blank" rel="noreferrer">
                  <button className="primary small">{c.cta} ↗</button>
                </a>
              </div>
            </div>
          ))}
        </div>

        <h2>Modifier les calculs eux-mêmes</h2>
        <p>
          Tous les modèles sont dans <a href={`${REPO_URL}/tree/main/src/lib`} target="_blank" rel="noreferrer">
          <span className="mono">src/lib</span></a> du dépôt : <span className="mono">bto.ts</span> (anneaux),{' '}
          <span className="mono">bfo.ts</span> (Doppler), <span className="mono">nav.ts</span> (modes de navigation),{' '}
          <span className="mono">fuel.ts</span> (carburant), <span className="mono">montecarlo.ts</span> (pondération) —
          et les constantes dans <span className="mono">src/data</span>. Pour proposer une modification :
        </p>
        <ul>
          <li>« Fork » du <a href={REPO_URL} target="_blank" rel="noreferrer">dépôt</a>, modification, puis <b>pull request</b> ;</li>
          <li>le harnais de validation (<span className="mono">npm run dev</span> puis <span className="mono">__mh370.validate()</span> dans
            la console) doit continuer à reproduire la Table 9 d'Ashton à ±2,5 Hz et les rayons d'anneaux publiés à ±0,05° ;</li>
          <li>chaque changement de constante doit citer sa source primaire en commentaire.</li>
        </ul>
        <p>
          Toute pull request acceptée est <b>déployée automatiquement</b> sur le site public — vos
          améliorations profitent immédiatement à tous.
        </p>

        <h2>Contributions ouvertes</h2>
        {error && (
          <p>
            Impossible de charger les contributions (limite de l'API GitHub ou hors-ligne).{' '}
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">Les consulter directement sur GitHub ↗</a>
          </p>
        )}
        {!error && issues === null && <p style={{ color: 'var(--mut)' }}>Chargement des contributions…</p>}
        {issues !== null && issues.length === 0 && (
          <p style={{ color: 'var(--mut)' }}>
            Aucune contribution ouverte pour l'instant — soyez la première ou le premier !
          </p>
        )}
        {issues !== null && issues.length > 0 && CATS.map(c => {
          const list = byCat(c.key)
          if (!list.length) return null
          return (
            <div key={c.key} style={{ marginBottom: 22 }}>
              <h3 style={{ color: c.color }}>{c.title} ({list.length})</h3>
              {list.map(i => (
                <a
                  key={i.number} href={i.html_url} target="_blank" rel="noreferrer"
                  style={{ display: 'block', textDecoration: 'none', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 10, marginBottom: 8, background: 'var(--bg2)' }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--txt)', fontSize: 13.5, fontWeight: 600 }}>{i.title}</span>
                    <span className="mono" style={{ color: 'var(--mut)', fontSize: 11 }}>#{i.number}</span>
                  </div>
                  <div style={{ color: 'var(--mut)', fontSize: 11.5, marginTop: 3 }}>
                    par {i.user.login} · {timeAgo(i.created_at)}
                    {i.comments > 0 && ` · ${i.comments} réponse${i.comments > 1 ? 's' : ''}`}
                    {(i.reactions?.total_count ?? 0) > 0 && ` · ${i.reactions!.total_count} réaction${i.reactions!.total_count > 1 ? 's' : ''}`}
                  </div>
                </a>
              ))}
            </div>
          )
        })}
        {issues !== null && (
          <p style={{ marginTop: 8 }}>
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">Tout voir / rechercher sur GitHub ↗</a>
            {' · '}
            <a href={`${REPO_URL}/pulls`} target="_blank" rel="noreferrer">Pull requests en cours ↗</a>
          </p>
        )}

        <div className="memorial">
          En mémoire des 239 passagers et membres d'équipage du vol MH370.
          Ce site est un outil d'analyse indépendant — il ne remplace ni l'enquête officielle ni les recherches en cours.
        </div>
      </div>
    </div>
  )
}
