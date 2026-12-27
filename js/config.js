// Toutes les règles maison réglables sont ici, et nulle part ailleurs.
// Après un changement : lancer « npm test », puis augmenter VERSION dans sw.js.

export const REGLES = {
  totalPlis: 162,
  minimumPlis: 82,

  contratMin: 80,
  contratMax: 650,
  contratPas: 10,

  basePlis: 160,
  baseCapot: 250,
  // Contrats « tous les plis », annoncés aux enchères.
  capotAnnonce: 500,
  generaleAnnoncee: 1000,

  // Capot non annoncé : points de plis pris en compte pour vérifier le contrat.
  // 250 = un contrat de 220 passe avec tous les plis, même sans belote ni annonces.
  capotSurprisePourContrat: 250,

  coinche: 2,
  surcoinche: 4,
  // La belote et les annonces ne sont jamais multipliées.
  // Contrat coinché et réussi : true = les annonces de la défense vont au preneur.
  annoncesDefenseAuPreneurSiCoinche: true,
  // Le preneur fait les 8 plis (capot annoncé ou non, générale) : il prend aussi les annonces de la défense.
  annoncesDefenseAuPreneurSiCapot: true,

  belote: 20,

  scoresCibles: [1000, 2000, 3000],
};

export const COULEURS = {
  pique: { nom: 'Pique', signe: '♠\uFE0E' },
  coeur: { nom: 'Cœur', signe: '♥\uFE0E', rouge: true },
  carreau: { nom: 'Carreau', signe: '♦\uFE0E', rouge: true },
  trefle: { nom: 'Trèfle', signe: '♣\uFE0E' },
  ta: { nom: 'Tout atout', signe: 'TA' },
  sa: { nom: 'Sans atout', signe: 'SA' },
};

// Points des cartes dans les plis. Avec les 10 du dernier pli, le total fait toujours 162.
export const CARTES = {
  atout: { Valet: 20, 9: 14, As: 11, 10: 10, Roi: 4, Dame: 3 },
  autres: { Valet: 2, 9: 0, As: 11, 10: 10, Roi: 4, Dame: 3 },
  ta: { Valet: 14, 9: 9, As: 6, 10: 5, Roi: 3, Dame: 1 },
  sa: { Valet: 2, 9: 0, As: 19, 10: 10, Roi: 4, Dame: 3 },
};
export const DERNIER_PLI = 10;

// « points » : à la couleur et à tout atout. « sansAtout » : à sans atout.
export const ANNONCES = {
  tierce: { nom: 'Tierce', points: 20, sansAtout: 20 },
  cinquante: { nom: 'Cinquante', points: 50, sansAtout: 50 },
  cent: { nom: 'Cent', points: 100, sansAtout: 100 },
  carreValets: { nom: 'Carré de valets', points: 200, sansAtout: 100 },
  carre9: { nom: 'Carré de 9', points: 150, sansAtout: 0 },
  carreAs: { nom: "Carré d'as", points: 100, sansAtout: 200 },
  carre10: { nom: 'Carré de 10', points: 100, sansAtout: 150 },
  carreRois: { nom: 'Carré de rois', points: 100, sansAtout: 100 },
  carreDames: { nom: 'Carré de dames', points: 100, sansAtout: 100 },
};
