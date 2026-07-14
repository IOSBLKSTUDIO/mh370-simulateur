// Débris attribués au MH370 — source : « Summary of Possible MH370 Debris Recovered »,
// équipe d'enquête malaisienne (ICAO Annexe 13), mise à jour 30 déc. 2018 : 32 pièces,
// dont 3 confirmées, 7 quasi certaines, 8 hautement probables, 3 probables (les 11
// « non identifiables » ne sont pas cartographiées ici). Le document officiel ne donne
// pas de coordonnées : lat/lon approximatives au niveau ville/plage.
export interface Debris {
  lat: number
  lon: number
  piece: string
  place: string
  date: string
  status: string
}

export const DEBRIS: Debris[] = [
  { lat: -20.96, lon: 55.65, piece: 'Flaperon droit', place: 'Saint-André, La Réunion', date: '29 juil. 2015', status: 'Confirmé (justice française, 3 sept. 2015)' },
  { lat: -22.0, lon: 35.3, piece: 'Carénage de volet n°7 (« 676EB »)', place: 'Daghatane Beach, Mozambique', date: '27 déc. 2015', status: 'Quasi certain — trouvé par Blaine Gibson' },
  { lat: -22.02, lon: 35.32, piece: 'Panneau de stabilisateur « NO STEP »', place: 'Vilankulo, Mozambique', date: '27 févr. 2016', status: 'Quasi certain — trouvé par Blaine Gibson' },
  { lat: -34.18, lon: 22.14, piece: 'Capot moteur (marque Rolls-Royce)', place: 'Mossel Bay, Afrique du Sud', date: '22 mars 2016', status: 'Quasi certain' },
  { lat: -19.7, lon: 63.4, piece: 'Placard de porte R1', place: 'Île Rodrigues, Maurice', date: '30 mars 2016', status: 'Quasi certain' },
  { lat: -24.9, lon: 34.2, piece: 'Capot de soufflante droit', place: 'Chidenguele, Mozambique', date: '24 avr. 2016', status: 'Quasi certain' },
  { lat: -26.75, lon: 32.9, piece: 'Carénage aile-fuselage', place: 'Anvil Bay, Mozambique', date: '30 avr. 2016', status: 'Probable' },
  { lat: -20.52, lon: 57.52, piece: 'Cône de carénage de volet n°1', place: 'Gris Gris, Maurice', date: '24 mai 2016', status: 'Hautement probable' },
  { lat: -25.7, lon: 32.75, piece: 'Panneau de bord de fuite gauche', place: 'Macaneta, Mozambique', date: '22 mai 2016', status: 'Hautement probable' },
  { lat: -20.1, lon: 57.75, piece: 'Volet externe gauche', place: 'Îlot Bernache, Maurice', date: '10 mai 2016', status: 'Confirmé (numéro de pièce)' },
  { lat: -17.0, lon: 49.85, piece: 'Panneau de dossier de siège (écran IFE) + 3 pièces d\'aile', place: 'Riake, Nosy Boraha, Madagascar', date: 'juin 2016', status: 'Hautement probable / probable' },
  { lat: -15.0, lon: 50.3, piece: 'Panneau de cabine + trappe de train avant', place: 'Antsiraka, Madagascar', date: '12 juin 2016', status: 'Quasi certain / hautement probable' },
  { lat: -5.2, lon: 39.8, piece: 'Volet externe droit', place: 'Île de Pemba, Tanzanie', date: '20 juin 2016', status: 'Confirmé (numéro de pièce)' },
  { lat: -26.9, lon: 32.88, piece: 'Carénage aile-fuselage arrière droit', place: 'Kosi Bay, Afrique du Sud', date: '21 juin 2016', status: 'Hautement probable' },
  { lat: -23.5, lon: 35.4, piece: 'Panneau de dérive droit', place: 'Linga Linga, Mozambique', date: '26 août 2016', status: 'Quasi certain' },
  { lat: -34.0, lon: 18.4, piece: 'Aileron droit', place: 'Nautilus Bay, Afrique du Sud', date: '23 déc. 2016', status: 'Hautement probable' },
  { lat: -32.0, lon: 29.05, piece: 'Carénage de volet n°7 droit', place: 'Mpame, Afrique du Sud', date: '27 janv. 2017', status: 'Hautement probable' },
  { lat: -25.0, lon: 46.9, piece: 'Panneau de plancher cabine', place: 'Sandravinany, Madagascar', date: '2016-2017', status: 'Probable' },
]

export const DEBRIS_STATS = {
  totalOfficial: 32,
  identified: 21,
  confirmed: 3,
  byShore: 'Réunion 1 · Maurice 3 · Madagascar 6 · Mozambique 6 · Afrique du Sud 4 · Tanzanie 1',
  keyFact: '100 % des débris identifiés ont été retrouvés sur le rivage OUEST de l\'océan Indien — zéro en Australie.',
}
