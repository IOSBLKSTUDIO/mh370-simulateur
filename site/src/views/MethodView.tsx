// Méthode & données : les mathématiques du modèle, les mesures brutes, les sources,
// et surtout les limites — ce que cet outil peut et ne peut pas dire.
import { HANDSHAKES, BTO_K, SIGMA_BFO, GES_LL } from '../data/inmarsat'
import { BFO_BIAS } from '../lib/bfo'
import { hhmm } from '../data/flight'

export default function MethodView() {
  return (
    <div className="docview">
      <div className="doc">
        <h1>Méthode & données</h1>
        <p className="lead">
          Tout ce que ce site calcule repose sur des données publiques : les journaux de communication
          du satellite Inmarsat-3 F1 publiés par la Malaisie (mai 2014), les rapports de l'ATSB
          australien (2014-2017), le rapport final malaisien SIR (2018), les études de dérive du CSIRO
          et les analyses indépendantes publiées. Cette page explique les équations implémentées, leurs
          constantes, et leurs limites.
        </p>

        <h2>1 · Le BTO — des délais radio aux anneaux de position</h2>
        <p>
          Toutes les heures, le réseau Inmarsat interroge le terminal satellite de l'avion (« handshake »).
          Le <b>Burst Timing Offset</b> mesure le temps aller-retour du signal, à une constante près.
          Connaissant la position du satellite et de la station sol de Perth, chaque BTO définit la
          distance avion→satellite, donc un <b>anneau</b> sur Terre :
        </p>
        <div className="eq">
          BTO = (2/c) · (d<sub>avion→sat</sub> + d<sub>sat→Perth</sub>) − K
          <br />
          d<sub>avion→sat</sub> = c·(BTO + K)/2 − d<sub>sat→Perth</sub>
          &nbsp;&nbsp;avec&nbsp; K = {BTO_K.toLocaleString('fr-FR')} µs, σ ≈ 29–62 µs
        </div>
        <p>
          Les positions sont calculées en coordonnées cartésiennes géocentriques (WGS84), avec
          l'éphéméride réelle du satellite — en orbite légèrement inclinée (~1,6°), il n'était pas
          parfaitement géostationnaire, détail qui s'avère crucial pour le point suivant.
        </p>

        <h2>2 · Le BFO — l'effet Doppler qui désigne le sud</h2>
        <p>
          Le <b>Burst Frequency Offset</b> est le décalage de fréquence résiduel mesuré à Perth. Le
          terminal de l'avion pré-compense l'effet Doppler de sa propre vitesse… mais en supposant le
          satellite <i>fixe à sa position nominale</i> et en ignorant la vitesse verticale. Comme le
          satellite se déplaçait réellement (mouvement nord-sud de son orbite inclinée), la compensation
          est imparfaite — et l'erreur résiduelle dépend du <b>sens</b> de vol de l'avion :
        </p>
        <div className="eq">
          BFO = Δf<sub>up</sub> + δf<sub>comp</sub> + Δf<sub>down</sub> + biais
          <br />
          Δf<sub>up</sub> = (f<sub>L</sub>/c)·[(v<sub>avion</sub> − v<sub>sat</sub>)·û<sub>avion→sat</sub>]
          &nbsp;&nbsp;·&nbsp;&nbsp;
          δf<sub>comp</sub> = −(f<sub>L</sub>/c)·[v<sub>horiz</sub>·û<sub>avion→sat nominal</sub>]
          <br />
          Δf<sub>down</sub> = (f<sub>C</sub>/c)·[v<sub>sat</sub>·û<sub>sat→Perth</sub>]
          &nbsp;&nbsp;avec&nbsp; f<sub>L</sub> = 1 646,6525 MHz, f<sub>C</sub> = 3 615,1525 MHz,
          biais ≈ {BFO_BIAS.toFixed(1)} Hz, σ ≈ {SIGMA_BFO} Hz
        </div>
        <p>
          Une trajectoire vers le nord et une trajectoire vers le sud produisent les mêmes BTO mais des
          BFO différents : les valeurs mesurées (111 → 252 Hz croissants) ne s'expliquent que par le
          corridor <b>sud</b>. Les deux derniers BFO (00:19:29 : 182 Hz, 00:19:37 : −2 Hz) impliquent,
          selon l'analyse de référence (Holland/DSTG 2018, sensibilité ≈ −1,7 Hz par 100 ft/min), une
          descente en accélération : 2 900–14 800 ft/min puis 13 800–25 300 ft/min huit secondes plus
          tard (~0,68 g) — l'argument central contre l'hypothèse d'un plané stabilisé à cet instant.
        </p>

        <h2>3 · Les mesures brutes</h2>
        <table className="data" style={{ maxWidth: 640 }}>
          <thead>
            <tr><th>Handshake</th><th>Heure UTC</th><th>BTO (µs)</th><th>BFO (Hz)</th><th>Type</th></tr>
          </thead>
          <tbody>
            {HANDSHAKES.map(h => (
              <tr key={h.t}>
                <td className="t">{h.label.split('·')[0]}</td>
                <td>{hhmm(h.t)}</td>
                <td>{h.bto?.toLocaleString('fr-FR')}{h.isLogon ? ' *' : ''}</td>
                <td>{h.bfo}</td>
                <td className="t" style={{ color: 'var(--mut)' }}>{h.isLogon ? 'log-on' : 'handshake'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: 12, color: 'var(--mut)' }}>
          * BTO de log-on corrigé (canal R600 : −4 600 µs sur la valeur brute 23 000 µs, per
          Inmarsat/ATSB/DSTG ; la table Boeing imprime 18 440 µs — écart de 40 µs ≈ 5 km, documenté).
          L'arc 1 utilise le burst propre de 18:28:06 (BTO 12 500 µs, σ 29) plutôt que le log-on de
          18:25:27. Les BFO des log-on 18:25 et 00:19 ne sont pas utilisés comme contrainte de
          trajectoire (transitoires de l'oscillateur, exclus aussi par le DSTG) — le BFO de 00:19 ne
          sert qu'à l'analyse de descente. L'appel téléphonique sans réponse de 18:39:53 (49 mesures
          BFO, moyenne 88 Hz) sert de contrainte optionnelle sur le virage sud.
          Station sol : Perth ({GES_LL[0].toFixed(2)}°, {GES_LL[1].toFixed(2)}°).
        </p>

        <h2>4 · Trajectoires et Monte-Carlo</h2>
        <p>
          Après le dernier écho radar (18:22:12 UTC), le Laboratoire intègre la trajectoire pas à pas
          (2 min) selon un mode de navigation du pilote automatique B777 : grand cercle (LNAV), route
          vraie/magnétique constante, cap vrai/magnétique constant — avec déclinaison magnétique (IGRF
          2014) et vents moyens de la nuit. Le Monte-Carlo échantillonne ces paramètres, calcule pour
          chaque scénario l'écart aux 7 BTO, aux 5 BFO exploitables et au modèle carburant, puis pondère
          par la vraisemblance :
        </p>
        <div className="eq">
          χ² = Σ (ΔBTO/σ<sub>BTO</sub>)² + Σ (ΔBFO/σ<sub>BFO</sub>)² + (ΔMEFE/σ<sub>fuel</sub>)²
          &nbsp;&nbsp;·&nbsp;&nbsp; poids = e<sup>−χ²/2</sup>
        </div>
        <p>
          C'est une version simplifiée, exécutée dans votre navigateur, de la méthode bayésienne du DSTG
          australien (<i>Bayesian Methods in the Search for MH370</i>, Springer 2016). La fin de vol
          suit les deux familles de scénarios : spirale non pilotée (simulations Boeing : impact
          ≤ ~15 NM de l'arc 7) ou plané piloté (finesse ~17 : jusqu'à ~120 NM) — c'est ce choix,
          bien plus que la précision des BTO, qui détermine la surface à sonder.
        </p>

        <h2>5 · Le carburant</h2>
        <p>
          Dernier rapport ACARS (17:07) : 43 800 kg restants ; à l'arc 1 (18:28:06) : 33 524 kg
          (Boeing, Appendix 1.6E du SIR). L'extinction des moteurs (MEFE) est estimée par l'ATSB à
          ~00:17:30 — le moteur droit d'abord (consommation ~3 % supérieure), puis le gauche jusqu'à
          15 minutes plus tard ; le log-on de 00:19:29 est la signature du redémarrage du terminal
          satellite sur l'APU (~2 minutes après le second flameout). Le modèle interpole la table
          d'endurance officielle Boeing (Table 4 : altitude × vitesse → heures de vol restantes depuis
          l'arc 1) : les scénarios qui épuisent le carburant trop tôt ou trop tard sont pénalisés.
        </p>

        <h2>6 · Où en est la recherche (juillet 2026)</h2>
        <p>
          Environ 75 % de la longueur de l'arc 7 entre 20°S et 40°S a été sondée en haute résolution
          (~240 000 km² cumulés) : ATSB 2014-17 (120 000 km², 32,8-39,4°S), Ocean Infinity 2018
          (112 000 km², 25-36°S) et Ocean Infinity 2025-26 (~7 600 km² sur les 15 000 prévus, 33-36°S
          élargie à ±45 NM). La campagne 2025-26 s'est conclue le 8 mars 2026 sans découverte ; le
          26 juin 2026, la Malaisie a prolongé le contrat « no find, no fee » (70 M US$) jusqu'au
          30 juin 2027, avec reprise attendue dans la fenêtre météo novembre 2026 – avril 2027.
          Jamais sondés : le segment 20-25°S, le sud de 39,4°S, et l'essentiel de la zone de plané
          au-delà de ±25 NM de l'arc.
        </p>

        <h2>7 · Limites — à lire absolument</h2>
        <div className="note">
          <b>Cet outil est pédagogique.</b> Il reproduit fidèlement la structure mathématique de
          l'analyse officielle, mais avec des simplifications : vents moyens par bande de latitude
          (le DSTG utilisait les analyses météo complètes 4D), table carburant approchée, biais BFO
          constant (la dérive lente de l'oscillateur est traitée par σ élargi), Terre WGS84 mais anneaux
          tracés par azimut. Les distributions produites sont indicatives — elles reproduisent les ordres
          de grandeur des études publiées, pas leurs barres d'erreur exactes. Pour toute décision réelle,
          seuls les rapports officiels et les travaux revus par les pairs font foi.
        </div>

        <h2>8 · Sources principales</h2>
        <ul>
          <li>Malaisie — <a href="https://mh370.mot.gov.my" target="_blank" rel="noreferrer">Safety Investigation Report (SIR), juillet 2018</a> et logs Inmarsat publiés en mai 2014</li>
          <li>ATSB — <i>MH370: Definition of Underwater Search Areas</i> (2014, 2015) ; <i>The Operational Search for MH370</i> (2017)</li>
          <li>Ashton, Shuster-Bruce, Colledge, Dickinson — <i>The Search for MH370</i>, Journal of Navigation (2014) : le modèle BTO/BFO de référence</li>
          <li>Davey, Gordon, Holland, Rutten, Williams (DSTG) — <i>Bayesian Methods in the Search for MH370</i>, Springer (2016, accès libre)</li>
          <li>CSIRO (D. Griffin et al.) — <i>The search for MH370 and ocean surface drift</i>, parties I-III (2016-2017)</li>
          <li>Ulich, Godfrey, Iannello, Banks (UGIB) — analyse indépendante combinée (2020)</li>
          <li>Ocean Infinity — campagnes 2018 et 2025-26 (accord « no find, no fee » avec la Malaisie)</li>
        </ul>

        <div className="memorial">
          En mémoire des 239 passagers et membres d'équipage du vol MH370, disparus le 8 mars 2014.<br />
          Site éducatif indépendant, sans affiliation avec les enquêtes officielles. Les familles attendent toujours des réponses.
        </div>
      </div>
    </div>
  )
}
