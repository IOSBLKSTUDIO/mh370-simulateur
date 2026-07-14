# MH370 — Reconstitution & laboratoire de scénarios

Site React (Vite + TypeScript) autour de la disparition du vol MH370 (8 mars 2014) :
reconstitution du vol, laboratoire interactif de trajectoires, Monte-Carlo de scénarios
d'impact, catalogue d'hypothèses, analyse débris/dérive, méthode & sources.

## Structure

- `simulateur-mh370.html` — simulateur d'origine (HTML/canvas autonome, conservé)
- `site/` — application React
  - `src/lib/` — moteur : géodésie WGS84 (`geo.ts`), modèle BTO (`bto.ts`), modèle BFO
    Doppler (`bfo.ts`), intégrateur de trajectoires 5 modes de navigation (`nav.ts`),
    carburant Boeing Table 4 (`fuel.ts`), Monte-Carlo pondéré χ² (`montecarlo.ts`),
    carte canvas pan/zoom (`map.ts`), arcs satellite calculés des BTO (`arcs.ts`)
  - `src/data/` — données vérifiées : logs Inmarsat + éphéméride (`inmarsat.ts`),
    trajectoire radar & chronologie (`flight.ts`), déclinaison IGRF-14 + vents NCEP de la
    nuit (`environment.ts`), zones de recherche 2014-2027 (`zones.ts`), 21 débris
    officiels (`debris.ts`), dérive CSIRO (`drift.ts`), hypothèses sourcées (`scenarios.ts`)
  - `src/views/` — les 7 onglets (dont Communauté, alimenté par les Issues GitHub)
  - `scripts/make-artifact.mjs` — fragment single-file pour publication Artifact

## Commandes

```bash
cd site
npm run dev            # serveur de dev
npm run build          # build single-file (dist/index.html)
node scripts/make-artifact.mjs  # fragment dist/artifact.html pour l'Artifact
```

## Données & méthode

Les chiffres (BTO/BFO, éphéméride Inmarsat-3F1, carburant, zones, débris, dérive) ont été
compilés et contre-vérifiés depuis les sources primaires : SIR Malaisie 2018 (+ Appendix
1.6E Boeing), ATSB 2014-2017, DSTG (Bayesian Methods, Springer 2016), Holland
(arXiv:1702.02432), Ashton et al. 2014, CSIRO 2016-17, UGIB 2020, Ocean Infinity 2018-2026.
Voir l'onglet « Méthode & données » du site pour les équations, les limites du modèle et
les sources détaillées.

## Contribuer

Les contributions passent par les **Issues** et **Pull requests** de ce dépôt (compte GitHub
gratuit) — trois formulaires : observation, hypothèse, calcul — relues avant intégration. L'onglet
« Communauté » du site les affiche en direct via l'API GitHub.

**Règles :** faits sourcés uniquement, pas d'accusation de personnes nommément, les hypothèses sont
présentées comme telles. Pour modifier les calculs : *fork* → modification → *pull request* ; le
harnais de validation (`__mh370.validate()` en console dev) doit continuer à reproduire la Table 9
d'Ashton (±2,5 Hz). Toute PR acceptée est **déployée automatiquement** sur le site public.

## Publication

Déploiement automatique sur **GitHub Pages** via `.github/workflows/deploy.yml` à chaque push sur `main`.

## Licence

Code sous licence MIT (voir [LICENSE](LICENSE)). Les données factuelles proviennent des rapports
officiels et publications cités.

Outil éducatif indépendant — en mémoire des 239 personnes à bord.
