// Toutes les règles maison réglables sont ici, et nulle part ailleurs.
// Après un changement : lancer « npm test », puis augmenter VERSION dans sw.js.

export const REGLES = {
  totalPlis: 162,
  totalPlisToutAtout: 258,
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
  // 162 = un contrat de 200 sans belote ni annonces chute, même avec tous les plis.
  capotSurprisePourContrat: 162,

  coinche: 2,
  surcoinche: 4,
  // La belote et les annonces ne sont jamais multipliées.
  // Contrat coinché et réussi : true = les annonces de la défense vont au preneur.
  annoncesDefenseAuPreneurSiCoinche: true,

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
