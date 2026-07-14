// Catalogue des hypothèses — fiches neutres pour/contre, compatibilité satellite.
import { useState } from 'react'
import { HYPOTHESES, CONSENSUS_2026, type Hypothesis, type Compat } from '../data/scenarios'

const COMPAT_BADGE: Record<Compat, { cls: string; label: string }> = {
  compatible: { cls: 'ok', label: 'Compatible données satellite' },
  partiel: { cls: 'warn', label: 'Partiellement compatible' },
  incompatible: { cls: 'bad', label: 'Incompatible données satellite' },
}

function Card({ h }: { h: Hypothesis }) {
  const [open, setOpen] = useState(false)
  const badge = COMPAT_BADGE[h.inmarsat]
  if (!open) {
    return (
      <div className="card" onClick={() => setOpen(true)} role="button" tabIndex={0}
        onKeyDown={e => { if (e.key === 'Enter') setOpen(true) }}>
        <span className="badge neutral">{h.family}</span>
        <h3>{h.title}</h3>
        <div className="desc">{h.oneliner}</div>
        <div className="meta">
          <span className={`badge ${badge.cls}`}>{badge.label}</span>
        </div>
      </div>
    )
  }
  return (
    <div className="card cardfull">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <span className="badge neutral">{h.family}</span>
          <h3>{h.title}</h3>
          <div className="desc">{h.oneliner}</div>
        </div>
        <button className="small" onClick={() => setOpen(false)}>Réduire</button>
      </div>
      <div className="cols">
        <div className="pour">
          <h4>Éléments en faveur</h4>
          <ul>{h.pour.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div className="contre">
          <h4>Éléments contre</h4>
          <ul>{h.contre.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      </div>
      <div className="verdictline">
        <div style={{ marginBottom: 6 }}>
          <span className={`badge ${badge.cls}`} style={{ marginRight: 8 }}>{badge.label}</span>
          {h.inmarsatNote}
        </div>
        <div><b>Rapports officiels :</b> {h.officiel}</div>
        <div style={{ marginTop: 4 }}><b>Implication sur la zone de recherche :</b> {h.zone}</div>
      </div>
    </div>
  )
}

export default function HypothesesView() {
  return (
    <div className="docview">
      <div className="doc">
        <h1>Hypothèses documentées</h1>
        <p className="lead">
          Douze ans après, aucune hypothèse n'est prouvée. Chaque fiche présente les éléments
          factuels pour et contre, tels qu'ils ressortent des rapports officiels (SIR Malaisie 2018,
          ATSB 2017) et des analyses publiées — sans accusation ni conclusion définitive.
          Cliquez sur une fiche pour la déplier.
        </p>
        <div className="cards">
          {HYPOTHESES.map(h => <Card key={h.id} h={h} />)}
        </div>
        <h2>Où en est le consensus (juillet 2026)</h2>
        <ul>
          {CONSENSUS_2026.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
        <div className="note" style={{ marginTop: 26 }}>
          Ce que les mathématiques contraignent réellement : les 7 « handshakes » satellite placent
          l'avion sur des anneaux successifs jusqu'à 00:19 UTC, et l'effet Doppler (BFO) impose le
          corridor <b>sud</b>. Ce que les données ne disent pas : <b>qui</b> était aux commandes,
          <b> pourquoi</b>, et si quelqu'un pilotait encore en fin de vol — c'est précisément cette
          dernière inconnue qui détermine la taille de la zone où l'épave peut se trouver
          (voir l'onglet Monte-Carlo).
        </div>
        <div className="memorial">
          En mémoire des 239 passagers et membres d'équipage du vol MH370.<br />
          Ce site est un outil éducatif indépendant ; il ne remplace ni les enquêtes officielles ni le travail des familles pour la vérité.
        </div>
      </div>
    </div>
  )
}
