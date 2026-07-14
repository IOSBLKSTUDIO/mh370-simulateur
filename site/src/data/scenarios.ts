// Catalogue des hypothèses documentées — présentation neutre : faits pour/contre,
// compatibilité avec les données satellite, statut dans les rapports officiels.
// Aucune hypothèse n'est présentée comme établie ; aucune personne n'est accusée.
// Conclusion du rapport final malaisien (SIR 2018) : « The Team is unable to
// determine the real cause for the disappearance of MH370 ».

export type Compat = 'compatible' | 'partiel' | 'incompatible'

export interface Hypothesis {
  id: string
  title: string
  family: 'À bord' | 'Technique' | 'Externe' | 'Fin de vol'
  oneliner: string
  pour: string[]
  contre: string[]
  inmarsat: Compat
  inmarsatNote: string
  officiel: string
  zone: string
}

export const HYPOTHESES: Hypothesis[] = [
  {
    id: 'hypoxie',
    title: 'Dépressurisation / hypoxie — « vol fantôme »',
    family: 'Technique',
    oneliner: "Une dépressurisation neutralise l'équipage ; l'avion vole sur pilote automatique jusqu'à l'épuisement du carburant.",
    pour: [
      'Trajet final long et rectiligne, cohérent avec un pilote automatique non commandé (BTO/BFO)',
      'Aucune communication pendant plus de 6 heures',
      'Descente finale non contrôlée compatible avec les BFO (13 800–25 300 ft/min à 00:19:37)',
      'Volet externe droit RENTRÉ → pas de configuration d\'amerrissage (ATSB 2016)',
      'Précédents : Helios 522 (2005, vol fantôme de ~2 h 30), Learjet Payne Stewart (1999)',
    ],
    contre: [
      "N'explique pas la séquence initiale : le virage à IGARI a été exécuté « sous contrôle manuel » (SIR 2018), suivi d'une navigation précise (VAMPI, MEKAR, route N571) — impossible pour un équipage inconscient",
      "N'explique pas la coupure PUIS remise en route du SATCOM à 18:25 — suggère une manipulation des bus électriques",
      'Transpondeur coupé 2 minutes après le dernier message radio, exactement à la frontière entre espaces de contrôle',
      'Les masques de l\'équipage fournissent de l\'oxygène sous pression pendant des heures',
    ],
    inmarsat: 'partiel',
    inmarsatNote: 'Totale pour la phase sud (c\'est le scénario de référence des calculs ATSB/DSTG) ; muette sur les manœuvres complexes de 17:21 à 18:40.',
    officiel: "ATSB : « the final stages of the unresponsive crew/hypoxia event type appeared to best fit the available evidence for the final period of MH370's flight » — jugement portant sur la PHASE FINALE, pas sur la cause initiale. Le SIR 2018 souligne que le demi-tour est incompatible avec une incapacitation totale à ce stade.",
    zone: "Fin de vol non pilotée → impact à moins de ~15 NM de l'arc 7 (≤8 NM si les BFO finaux sont acceptés) — zones déjà largement sondées.",
  },
  {
    id: 'delibere',
    title: "Acte délibéré d'une personne qualifiée aux commandes",
    family: 'À bord',
    oneliner: "Les systèmes sont coupés volontairement et l'avion est dérouté sciemment vers l'océan Indien sud.",
    pour: [
      'Transpondeur coupé à 17:21, au point de transfert entre les régions de contrôle Malaisie/Vietnam — zone d\'ombre de responsabilité ATC',
      'Virage exécuté « sous contrôle manuel » selon le SIR 2018 ; trajet suivant ensuite des routes aériennes publiées (N571)',
      'Coupure puis remise sous tension du SATCOM (18:25), cohérente avec une isolation volontaire du bus électrique AC gauche',
      "Fait documenté (rapport de police RMP, données récupérées par le FBI, cité par l'ATSB 2017) : le simulateur domestique du commandant contenait une session de février 2014 avec une route détroit de Malacca → océan Indien sud jusqu'à épuisement carburant simulé (~45°S). L'ATSB précise que cela ne prouve ni planification ni ce qui s'est passé le 8 mars ; la Malaisie n'a rien retenu de suspect",
      'Le téléphone du copilote a été détecté par une antenne relais de Penang pendant le survol (rapport RMP)',
      'Aucune défaillance technique identifiée (SIR 2018)',
    ],
    contre: [
      'Aucun mobile établi pour quiconque à bord : profils des pilotes sans signal d\'alerte (qualifiés, reposés, pas de stress ni de difficulté financière détectés — SIR 2018)',
      'Aucune revendication, aucun message, aucune note en 12 ans',
      'La session de simulateur est une donnée isolée, jugée non suspecte par l\'enquête malaisienne (« game-related flight simulations »)',
      'La descente finale rapide non pilotée (BFO) suggère une fin de vol sans intervention — sans exclure un acte initial délibéré',
    ],
    inmarsat: 'compatible',
    inmarsatNote: "Totale — c'est le scénario le plus simple pour expliquer 100 % des données. Mais les données ne disent pas QUI pilotait.",
    officiel: "SIR 2018 : cause indéterminée ; « we cannot establish if the aircraft was flown by anyone other than the pilots » et « we cannot rule out unlawful interference by a third party ». Aucune autorité n'a désigné de responsable. La majorité des analystes indépendants considèrent le déroutement délibéré comme l'explication la plus probable — sans identification formelle de l'auteur.",
    zone: "Si un pilote était encore actif en fin de vol : plané possible jusqu'à ~120 NM au-delà de l'arc 7 — en grande partie JAMAIS sondé. C'est le pivot du débat sur les futures recherches.",
  },
  {
    id: 'incendie',
    title: 'Incendie à bord (cargo)',
    family: 'Technique',
    oneliner: 'Un feu (batteries lithium-ion en soute ?) neutralise les communications puis l\'équipage ; l\'avion continue en pilote automatique.',
    pour: [
      'La soute contenait 221 kg de batteries lithium-ion (consignement Motorola de 2 453 kg au total), non passées aux rayons X à Penang — conformes aux exemptions IATA de l\'époque (SIR 2018 §1.18)',
      'Précédents : UPS 6 (2010, feu de batteries lithium), Swissair 111 (1998, feu électrique)',
      'La théorie « Goodfellow » (2014) interprétait le demi-tour comme un déroutement d\'urgence vers un aéroport',
    ],
    contre: [
      "L'avion a volé ~7 heures APRÈS le demi-tour — Swissair 111 et UPS 6 ont été détruits en moins de 30 minutes",
      'Virages multiples et précis après le demi-tour, incompatibles avec un équipage neutralisé',
      'Le re-logon SATCOM à 18:25 implique une restauration électrique, incohérente avec un feu progressif',
      'Aucun signal de détresse malgré de multiples moyens ; aucune trace de suie signalée sur les pièces confirmées',
      'Tests officiels du STRIDE malaisien sur la combinaison batteries + mangoustans (4 566 kg à bord) : « could not be the cause »',
    ],
    inmarsat: 'partiel',
    inmarsatNote: 'Exige qu\'un feu détruise les communications mais épargne moteurs, pilote automatique et SATCOM pendant 7 heures.',
    officiel: 'SIR 2018 : cargaison examinée en détail et écartée comme cause probable ; ATSB : non retenue.',
    zone: "Fin de vol non pilotée → proche de l'arc 7, zones déjà sondées.",
  },
  {
    id: 'detournement',
    title: 'Détournement par un tiers',
    family: 'À bord',
    oneliner: "Une ou plusieurs personnes autres que l'équipage prennent le contrôle de l'avion.",
    pour: [
      'Le SIR 2018 refuse explicitement d\'exclure une « unlawful interference by a third party »',
      'Expliquerait le déroutement volontaire et le silence radio',
    ],
    contre: [
      'Aucune revendication crédible (le « Chinese Martyrs\' Brigade » de mars 2014 est considéré comme un canular), aucune demande de rançon, aucune destination atteinte',
      'Les deux passagers aux passeports volés étaient des migrants iraniens sans lien terroriste (Interpol) — cas résolu',
      'Les 227 passagers ont été vérifiés par leurs États d\'origine : aucun profil à risque identifié (SIR 2018)',
      'Les manœuvres observées exigent une expertise B777 (navigation aux frontières FIR, gestion des bus électriques)',
      'Un vol terminé dans l\'océan Indien sud n\'offre aucun bénéfice rationnel à un pirate tiers',
    ],
    inmarsat: 'compatible',
    inmarsatNote: 'Possible techniquement (identique au scénario délibéré avec un autre auteur), mais sans aucun élément positif.',
    officiel: 'Aucun élément matériel retenu par les enquêtes malaisienne et australienne.',
    zone: 'Identique au scénario délibéré : dépend de si le pilotage était actif en fin de vol.',
  },
  {
    id: 'technique',
    title: 'Défaillance technique majeure',
    family: 'Technique',
    oneliner: "Feu de chauffage de pare-brise, rupture de bouteille d'oxygène (type Qantas 30), panne électrique en cascade…",
    pour: [
      'Des précédents réels existent : Qantas 30 (2008, rupture de bouteille O₂ perforant le fuselage), feu cockpit d\'un B777 EgyptAir au sol (2011)',
      'Pourrait déboucher sur une dépressurisation + incapacitation (pont vers le scénario hypoxie)',
    ],
    contre: [
      'SIR 2018 : avion en bon état, aucune anomalie mécanique pertinente (seule non-conformité : batterie expirée de la balise ULB de l\'enregistreur)',
      '7 heures de vol stable ensuite : une désintégration ou décompression explosive est exclue par la poursuite du vol',
      'La séquence électrique (transpondeur OFF, SATCOM OFF puis ON) ne correspond à aucune logique de panne connue',
      "Aucune des 4 balises de détresse (ELT) n'a émis",
      'Les débris confirmés montrent des structures arrachées à haute énergie, sans trace d\'incendie',
    ],
    inmarsat: 'partiel',
    inmarsatNote: "Le corridor sud reste compatible, mais uniquement si la défaillance laisse l'avion parfaitement volable 7 heures — scénario très contraint.",
    officiel: 'SIR 2018 : examinée et non soutenue par les preuves ; ATSB : non retenue.',
    zone: "Fin de vol non pilotée → proche de l'arc 7.",
  },
  {
    id: 'abattage',
    title: 'Interception ou abattage militaire',
    family: 'Externe',
    oneliner: "L'avion aurait été intercepté ou abattu (théories Maldives, Diego Garcia…).",
    pour: [
      'Aucun élément matériel ne soutient cette famille de théories',
    ],
    contre: [
      "Les handshakes horaires prouvent que l'avion a volé jusqu'à 00:19 UTC, 7 heures après la disparition des écrans radar",
      "Les témoignages des Maldives sont incompatibles en heure et en distance (~5 000 km du 7e arc) ; l'avion aperçu a été identifié comme un B777 VIP saoudien atterrissant à Malé",
      'Diego Garcia : démenti officiel américain (Maison-Blanche, 18 mars 2014) ; incompatible avec les arcs Inmarsat et la dérive des débris',
      'Aucune trace de missile ou d\'explosion sur les débris confirmés ; aucun radar militaire régional n\'a signalé d\'interception',
    ],
    inmarsat: 'incompatible',
    inmarsatNote: 'Exige de rejeter les données Inmarsat comme falsifiées — aucune preuve de falsification n\'a jamais été produite.',
    officiel: 'Écartée par toutes les enquêtes officielles.',
    zone: '—',
  },
  {
    id: 'ditching',
    title: 'Amerrissage contrôlé en fin de vol (« ditching »)',
    family: 'Fin de vol',
    oneliner: "Un pilote conscient pose l'avion en douceur type « Hudson », loin de l'arc 7, pour minimiser les débris.",
    pour: [
      "Défendue par Larry Vance (ex-enquêteur TSB Canada) : érosion du bord de fuite du flaperon interprétée comme dommage hydrodynamique volets sortis",
      'Flaperon retrouvé relativement intact ; pas de champ de débris flottants massif observé',
      "Expliquerait l'échec des recherches dans la bande étroite le long de l'arc (un plané porte l'avion à 100-120+ NM)",
    ],
    contre: [
      "Les 2 derniers BFO indiquent une descente en ACCÉLÉRATION : 2 900–14 800 ft/min à 00:19:29, puis 13 800–25 300 ft/min à 00:19:37 (~0,68 g) — bornes de Holland/DSTG 2018",
      "Analyse ATSB du volet externe droit : dommages « consistent with contact between the support track and flap, with flap in the retracted position » — volets RENTRÉS, pas de configuration d'amerrissage",
      'Débris de cabine fragmentés → destruction violente de la cellule ; le panneau « NO STEP 2 » analysé fin 2025 (rupture structurelle massive de l\'aile) va dans le même sens',
      "Le log-on de 00:19 correspond au démarrage automatique de l'APU après extinction des moteurs — séquence d'un avion à sec, non préparé",
    ],
    inmarsat: 'partiel',
    inmarsatNote: "Un plané APRÈS 00:19:37 (dernier signal) ne peut pas être totalement exclu si un pilote a repris le contrôle après la descente initiale — jugé improbable par l'ATSB (Peter Foley, Sénat australien, 2018).",
    officiel: "ATSB 2017 : les données ne sont pas compatibles avec un amerrissage contrôlé. Le débat persiste chez certains experts (Vance, Hardy, Blelly/Marchand).",
    zone: "Si vrai : impact jusqu'à ~120 NM de l'arc 7 (136 NM depuis FL400) — la majorité de cette surface n'a jamais été sondée.",
  },
  {
    id: 'blelly',
    title: 'Scénario Blelly & Marchand (CAPTIO, 2023-2024)',
    family: 'Fin de vol',
    oneliner: "Détournement piloté de bout en bout : dépressurisation volontaire, vol FL300 à 265 kt, extinction volontaire du dernier moteur, amerrissage volets sortis juste hors des zones déjà sondées.",
    pour: [
      'Construit par un ex-pilote de 777 (P. Blelly) et un ex-ingénieur Eurocontrol (J.-L. Marchand), présenté à la Royal Aeronautical Society',
      'Trajectoire compatible BTO/BFO (résidus ±50 µs / ±7 Hz revendiqués)',
      'A contribué à convaincre la Malaisie de relancer la recherche 2025-26',
    ],
    contre: [
      "Le volet d'amerrissage contredit l'analyse ATSB des volets rentrés (voir fiche ditching)",
      'L\'extinction volontaire du moteur et le maintien de l\'APU sont des hypothèses fortes non vérifiables',
      'Zone proposée partiellement couverte par la campagne 2025-26 — sans résultat à ce jour',
    ],
    inmarsat: 'compatible',
    inmarsatNote: 'Trajectoire ajustée aux BTO/BFO ; c\'est la fin de vol (ditching) qui est contestée, pas le corridor.',
    officiel: 'Non endossé officiellement ; a pesé dans la décision malaisienne de relancer les recherches.',
    zone: 'Bande immédiatement adjacente aux zones sondées, vers ~35,7°S — partiellement couverte en 2025-26.',
  },
  {
    id: 'wspr',
    title: 'Détection par ondes radio amateur (WSPR)',
    family: 'Externe',
    oneliner: "R. Godfrey propose de « pister » l'avion via les perturbations de liaisons radio amateur historiques (GDTAAA) : 33,2°S en 2021, révisé à ~29,1°S en 2023.",
    pour: [
      'Méthode originale exploitant des archives horodatées indépendantes (wsprnet.org)',
      'Rapport 2023 co-signé avec H. Coetzee et le Prof. S. Maskell (Univ. de Liverpool) : 67 positions revendiquées sur 6 h 27',
    ],
    contre: [
      "Joe Taylor (prix Nobel de physique, INVENTEUR du WSPR) : « I do not believe that historical data from the WSPR network can provide any information useful for tracking aircraft »",
      'Les signaux réfléchis par un avion sont de plusieurs ordres de grandeur trop faibles pour être détectés à des milliers de km (Iannello/IG) ; études de cas contrôlées non reproductibles',
      "Les points publiés varient d'une publication à l'autre (33,18°S → 29,13°S → 29,18°S) et contredisent l'étude UGIB 2020 co-signée par le même auteur",
      'Non retenue par Ocean Infinity ni par les autorités pour la zone 2025-26 ; validation statistique indépendante toujours absente début 2026',
    ],
    inmarsat: 'partiel',
    inmarsatNote: "Le point ~29°S est proche de l'arc 7 (cohérence BTO possible) mais exige une trajectoire atypique et reste non validé.",
    officiel: 'Aucun endossement (ATSB a publié des correctifs sur des articles de presse inexacts).',
    zone: 'Zone ~29°S partiellement sondée en 2018 sans résultat ; hors de la zone 2025-26.',
  },
]

/** Consensus au 13 juillet 2026 — synthèse pour le bandeau de la page. */
export const CONSENSUS_2026 = [
  "CERTAIN (données) : l'avion a volé ~6 h vers le sud après 18:25 UTC et a terminé près du 7e arc, océan Indien sud (Inmarsat + 3 débris confirmés + dérive CSIRO).",
  'TRÈS PROBABLE : fin de vol en descente rapide non contrôlée près de l\'arc (BFO, volets rentrés, simulations Boeing).',
  "MAJORITAIRE chez les experts indépendants mais NON OFFICIEL : déroutement délibéré par une personne qualifiée — aucune autorité n'a désigné de responsable.",
  'OFFICIEL : cause indéterminée (SIR 2018) ; « unlawful interference by a third party » non exclue.',
  "OUVERT : la latitude exacte d'impact et le débat actif/passif en fin de vol — principal facteur d'incertitude sur la zone à sonder.",
]
