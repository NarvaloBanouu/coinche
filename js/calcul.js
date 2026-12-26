// Calcul des scores. Aucun lien avec l'affichage.
import { ANNONCES, CARTES, DERNIER_PLI, REGLES } from './config.js';

const R = REGLES;

/** Arrondi à la dizaine : 1 à 4 vers le bas, 5 à 9 vers le haut. */
export const arrondi = (n) => Math.floor((n + 5) / 10) * 10;

/** Points comptés à tout atout avec les valeurs d'atout (sur 258), ramenés sur 162. */
export const convertir258 = (points) => Math.round((points * R.totalPlis) / 258);

export const valeurAnnonce = (id, couleur) =>
  couleur === 'sa' ? ANNONCES[id].sansAtout : ANNONCES[id].points;

export const estContratTousPlis = (contrat) => contrat === 'capot' || contrat === 'generale';

/** Tirage au sort équitable : chaque ordre a la même chance. */
export function melanger(liste) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Équipe (0 ou 1) d'un joueur (0 à 3). */
export const equipeDe = (joueur) => (joueur < 2 ? 0 : 1);

/** Ordre de distribution de départ. */
export const ORDRE_HABITUEL = [0, 2, 1, 3];

/** Les partenaires se font face, donc les équipes alternent toujours. On garde le 1er et on replace les autres. */
export function alterner(ordre) {
  const [premier, ...suite] = ordre;
  const partenaire = suite.find((j) => equipeDe(j) === equipeDe(premier));
  const [a, b] = suite.filter((j) => j !== partenaire);
  return [premier, a, partenaire, b];
}

export const ordreValable = (o) => Array.isArray(o) && o.length === 4 && [0, 1, 2, 3].every((j) => o.includes(j));

export const donneurSuivant = (donneur, ordre) => ordre[(ordre.indexOf(donneur) + 1) % 4];

/**
 * Classement au doigt : on touche le 1er, puis le 2e dans l'autre équipe. Les deux autres se déduisent.
 * attend2e : le 1er vient d'être choisi. Toucher un joueur de son équipe recommence par lui.
 */
export function classer(ordre, attend2e, joueur) {
  if (attend2e && equipeDe(joueur) !== equipeDe(ordre[0])) {
    return { ordre: alterner([ordre[0], joueur, ...ordre.slice(1).filter((j) => j !== joueur)]), attend2e: false };
  }
  const i = ordre.indexOf(joueur);
  return { ordre: [...ordre.slice(i), ...ordre.slice(0, i)], attend2e: true };
}

/** L'ordre suit les personnes : si les mêmes 4 noms changent d'équipe, on reste au plus près de leur ordre. Sinon null. */
export function ordreDesNoms(noms, joueurs) {
  const cles = joueurs.map((n) => n.trim().toLowerCase());
  const ordre = noms.map((n) => cles.indexOf(n.trim().toLowerCase()));
  return !cles.includes('') && ordreValable(ordre) ? alterner(ordre) : null;
}

/**
 * Calcul d'une manche, du point de vue preneur (P) / défense (D).
 *
 * contrat : nombre, 'capot' ou 'generale'
 * plis    : points réels du preneur aux plis, sur 162
 * tous    : 'preneur' ou 'defense' si une équipe a fait les 8 plis, sinon null
 * seul    : true si un seul joueur du preneur a fait les 8 plis (générale)
 * beloteP, beloteD, annoncesP, annoncesD : en points
 */
export function calculer({
  contrat, plis = 0, tous = null, seul = false, mult = 1,
  beloteP = 0, beloteD = 0, annoncesP = 0, annoncesD = 0,
}) {
  const coinche = mult > 1;
  const P = [];
  const D = [];
  const ajoute = (cote, nom, points) => { if (points) cote.push({ nom, points }); };
  const fois = coinche ? ` × ${mult}` : '';
  const verseAnnoncesDefense = (cotePreneur) =>
    cotePreneur ? ajoute(P, 'Annonces de la défense', annoncesD) : ajoute(D, 'Annonces', annoncesD);
  const annoncesDefenseAuPreneur = coinche && R.annoncesDefenseAuPreneurSiCoinche;

  let reussi;
  let raison;

  if (estContratTousPlis(contrat)) {
    const generale = contrat === 'generale';
    const nom = generale ? 'Générale' : 'Capot';
    const valeur = generale ? R.generaleAnnoncee : R.capotAnnonce;
    reussi = generale ? seul : tous === 'preneur';

    if (reussi) {
      raison = generale
        ? 'Générale réussie : un seul joueur a fait les 8 plis'
        : 'Capot réussi : les 8 plis sont faits';
      ajoute(P, `${nom} annoncé${generale ? 'e' : ''}${fois}`, valeur * mult);
      ajoute(P, 'Belote', beloteP);
      ajoute(P, 'Annonces', annoncesP);
      ajoute(D, 'Belote', beloteD);
      verseAnnoncesDefense(annoncesDefenseAuPreneur);
    } else {
      raison = generale
        ? 'Chuté : générale annoncée, un seul joueur devait faire les 8 plis'
        : 'Chuté : capot annoncé, il fallait les 8 plis';
      // La belote du preneur est perdue pour tout le monde.
      ajoute(D, `${nom} chuté${generale ? 'e' : ''}${fois}`, valeur * mult);
      ajoute(D, 'Belote', beloteD);
      ajoute(D, 'Annonces', annoncesD);
      ajoute(D, 'Annonces du preneur', annoncesP);
    }
  } else {
    const T = tous === 'preneur' ? R.totalPlis : tous === 'defense' ? 0 : plis;
    const base = tous ? R.baseCapot : R.basePlis;
    const pourContrat = (tous === 'preneur' ? R.capotSurprisePourContrat : T) + beloteP + annoncesP;
    const moitie = T >= R.minimumPlis;
    reussi = moitie && pourContrat >= contrat;

    if (tous === 'defense') raison = "Chuté : la défense a fait tous les plis";
    else if (!moitie) raison = `Chuté : ${T} aux plis, il en faut ${R.minimumPlis}`;
    else if (!reussi) raison = `Chuté : ${pourContrat} pour un contrat de ${contrat}`;
    else if (tous === 'preneur') raison = `Réussi : tous les plis, ${pourContrat} pour un contrat de ${contrat}`;
    else if (pourContrat !== T) raison = `Réussi : ${T} aux plis, ${pourContrat} pour un contrat de ${contrat}`;
    else raison = `Réussi : ${T} pour un contrat de ${contrat}`;

    const enjeu = coinche ? `(${base} + ${contrat})${fois}` : `${base} + contrat ${contrat}`;
    if (!reussi) {
      ajoute(P, 'Belote', beloteP);
      ajoute(D, enjeu, (base + contrat) * mult);
      ajoute(D, 'Belote', beloteD);
      ajoute(D, 'Annonces', annoncesD);
      ajoute(D, 'Annonces du preneur', annoncesP);
    } else {
      if (coinche) {
        ajoute(P, enjeu, (base + contrat) * mult);
      } else {
        ajoute(P, 'Contrat', contrat);
        if (tous) ajoute(P, 'Tous les plis', base);
        else {
          ajoute(P, 'Plis', arrondi(T));
          ajoute(D, 'Plis', arrondi(R.totalPlis - T));
        }
      }
      ajoute(P, 'Belote', beloteP);
      ajoute(P, 'Annonces', annoncesP);
      ajoute(D, 'Belote', beloteD);
      verseAnnoncesDefense(annoncesDefenseAuPreneur);
    }
  }

  const somme = (cote) => cote.reduce((s, l) => s + l.points, 0);
  return { reussi, raison, preneur: somme(P), defense: somme(D), detailPreneur: P, detailDefense: D };
}

export const nouvelleManche = () => ({
  donneur: null, // 0 à 3, celui qui a distribué
  preneur: null, // 0 à 3
  couleur: null,
  contrat: null,
  mult: 1,
  plis: { equipe: 0, points: null }, // points saisis pour une équipe, sur 162
  // Comptage carte par carte : { compte: { As: 2, … }, dernier: équipe du dernier pli }.
  // Ce sont les cartes gagnées par plis.equipe. null si les points sont tapés en chiffres.
  cartes: null,
  tousPlis: null, // équipe 0 ou 1
  annonceReussie: null, // capot ou générale annoncés : réussi ?
  belotes: [0, 0],
  // Une liste par équipe. egalite : qui marque si les plus fortes se valent (0, 1 ou 'aucune').
  annonces: { listes: [[], []], egalite: null },
  carre8: false, // annule toutes les annonces
});

/**
 * Cartes à compter pour ce contrat, avec leur valeur et leur nombre dans le jeu.
 * À la couleur, seuls le valet et le 9 d'atout ont une valeur à part.
 */
export function cartesACompter(couleur) {
  const ligne = (nom, valeur, max = 4) => ({ id: nom, nom, valeur, max });
  if (couleur === 'ta') return ['Valet', '9', 'As', '10', 'Roi', 'Dame'].map((n) => ligne(n, CARTES.ta[n]));
  if (couleur === 'sa') return ['As', '10', 'Roi', 'Dame', 'Valet'].map((n) => ligne(n, CARTES.sa[n]));
  const atout = (nom) => ({ id: `${nom}Atout`, nom, valeur: CARTES.atout[nom], max: 1, atout: true });
  return [atout('Valet'), atout('9'), ...['As', '10', 'Roi', 'Dame'].map((n) => ligne(n, CARTES.autres[n])),
    ligne('Valet', CARTES.autres.Valet, 3)];
}

export const nombreCartes = (compte) => Object.values(compte).reduce((s, n) => s + n, 0);

/** Total des cartes comptées, sans le dernier pli. */
export const totalCartes = (compte, couleur) =>
  cartesACompter(couleur).reduce((s, c) => s + c.valeur * (compte[c.id] ?? 0), 0);

/** Points aux plis de l'équipe demandée, sur 162. null si rien n'est saisi. */
export function plisEquipe(manche, equipe) {
  if (manche.tousPlis !== null) return manche.tousPlis === equipe ? R.totalPlis : 0;
  const { equipe: saisie } = manche.plis;
  let { points } = manche.plis;
  if (manche.cartes) {
    const { compte, dernier } = manche.cartes;
    if (!nombreCartes(compte) || dernier === null) return null;
    points = totalCartes(compte, manche.couleur) + (dernier === saisie ? DERNIER_PLI : 0);
  }
  if (points === null) return null;
  return saisie === equipe ? points : R.totalPlis - points;
}

// À valeur égale, un carré bat une suite, puis la carte la plus haute l'emporte.
const HAUTEUR_CARRES = ['carre9', 'carreValets', 'carreDames', 'carreRois', 'carre10', 'carreAs'];

const force = (id, couleur) => {
  const valeur = valeurAnnonce(id, couleur);
  return valeur && valeur * 10 + HAUTEUR_CARRES.indexOf(id) + 1;
};

/**
 * Équipe qui marque ses annonces : 0, 1, null (personne),
 * ou 'egalite' si deux suites se valent : les joueurs doivent alors trancher.
 */
export function equipeAnnonces({ annonces, carre8, couleur }) {
  if (carre8) return null;
  const [a, b] = annonces.listes.map((l) => Math.max(0, ...l.map((id) => force(id, couleur))));
  if (a !== b) return a > b ? 0 : 1;
  if (a === 0 || annonces.egalite === 'aucune') return null;
  return annonces.egalite ?? 'egalite';
}

export const pointsBelote = (manche, equipe) => (manche.couleur === 'sa' ? 0 : manche.belotes[equipe] * R.belote);

/** Points d'annonces que l'équipe marque (0 si l'autre a plus fort). */
export const pointsAnnonces = (manche, equipe) => (equipeAnnonces(manche) !== equipe
  ? 0
  : manche.annonces.listes[equipe].reduce((s, id) => s + valeurAnnonce(id, manche.couleur), 0));

/**
 * Ce que le preneur doit faire aux plis pour réussir, belote et annonces déduites :
 * { points } sur 162, { tous: true } s'il faut les 8 plis, ou { manque } si c'est impossible.
 */
export function objectifPlis(manche) {
  if (estContratTousPlis(manche.contrat)) return { tous: true, bonus: 0 };
  const p = equipeDe(manche.preneur);
  const bonus = pointsBelote(manche, p) + pointsAnnonces(manche, p);
  const points = Math.max(R.minimumPlis, manche.contrat - bonus);
  if (points <= R.totalPlis) return { points, bonus };
  const manque = manche.contrat - bonus - R.capotSurprisePourContrat;
  return manque <= 0 ? { tous: true, bonus } : { manque, bonus };
}

/** Ce qui manque ou ne va pas dans la saisie, en clair. null si tout est bon. */
export function probleme(manche) {
  const m = manche;
  if (m.preneur === null) return 'Choisis le preneur';
  if (!m.couleur) return 'Choisis la couleur';
  if (m.contrat === null) return 'Choisis le contrat';
  if (equipeAnnonces(m) === 'egalite') return 'Annonces à égalité : qui marque ?';
  if (estContratTousPlis(m.contrat)) {
    return m.annonceReussie === null
      ? (m.contrat === 'capot' ? 'Capot réussi ou chuté ?' : 'Générale réussie ou chutée ?')
      : null;
  }
  if (m.tousPlis !== null) return null;
  if (m.cartes) {
    if (m.cartes.dernier === null) return 'Qui a fait le dernier pli ?';
    return nombreCartes(m.cartes.compte) ? null : 'Touche les cartes gagnées';
  }
  if (m.plis.points === null) return 'Entre les points aux plis';
  if (m.plis.points > R.totalPlis) return `Maximum ${R.totalPlis} points aux plis`;
  return null;
}

/** Calcul d'une manche saisie (par équipe). Suppose probleme(manche) === null. */
export function calculerManche(manche) {
  const p = equipeDe(manche.preneur);
  const d = 1 - p;
  const tousPlis = estContratTousPlis(manche.contrat);

  let tous = null;
  if (tousPlis) tous = manche.annonceReussie ? 'preneur' : null;
  else if (manche.tousPlis !== null) tous = manche.tousPlis === p ? 'preneur' : 'defense';

  const r = calculer({
    contrat: manche.contrat,
    plis: tousPlis ? 0 : plisEquipe(manche, p),
    tous,
    seul: manche.contrat === 'generale' && manche.annonceReussie === true,
    mult: manche.mult,
    beloteP: pointsBelote(manche, p), beloteD: pointsBelote(manche, d),
    annoncesP: pointsAnnonces(manche, p), annoncesD: pointsAnnonces(manche, d),
  });
  return {
    reussi: r.reussi,
    raison: r.raison,
    points: p === 0 ? [r.preneur, r.defense] : [r.defense, r.preneur],
    detail: p === 0 ? [r.detailPreneur, r.detailDefense] : [r.detailDefense, r.detailPreneur],
  };
}

/** Totaux et gagnant. Tout est recalculé depuis les manches. */
export function etatPartie(partie) {
  const resultats = partie.manches.map(calculerManche);
  const totaux = [0, 1].map((e) => resultats.reduce((s, r) => s + r.points[e], 0));
  const [a, b] = totaux;
  const gagnant = Math.max(a, b) >= partie.cible && a !== b ? (a > b ? 0 : 1) : null;
  return { resultats, totaux, gagnant, egalite: a === b && a >= partie.cible };
}

/** Évolution des scores et chiffres marquants d'une partie. */
export function bilanPartie(partie) {
  const { resultats } = etatPartie(partie);
  const courbe = [[0, 0]];
  const joueurs = [0, 1, 2, 3].map(() => ({ pris: 0, reussis: 0 }));
  let grosse = null;
  resultats.forEach((r, i) => {
    const avant = courbe.at(-1);
    courbe.push([avant[0] + r.points[0], avant[1] + r.points[1]]);
    const j = joueurs[partie.manches[i].preneur];
    j.pris++;
    if (r.reussi) j.reussis++;
    for (const equipe of [0, 1]) {
      if (!grosse || r.points[equipe] > grosse.points) grosse = { index: i, equipe, points: r.points[equipe] };
    }
  });
  // Meilleur preneur : le plus de contrats réussis une fois les chutes retirées. Plusieurs si égalité.
  const note = (j) => (j.reussis ? (2 * j.reussis - j.pris) * 1000 + j.reussis : -Infinity);
  const max = Math.max(...joueurs.map(note));
  const meilleurs = [0, 1, 2, 3].filter((i) => max > -Infinity && note(joueurs[i]) === max);
  return { courbe, joueurs, grosse, meilleurs, reussis: resultats.filter((r) => r.reussi).length };
}

/** Noms déjà utilisés sur ce téléphone, du plus fréquent au plus rare. */
export function joueursHabituels(parties, max = 8) {
  const vus = new Map();
  for (const p of parties) { // de la plus récente à la plus ancienne
    for (const nom of p.joueurs) {
      const cle = nom.trim().toLowerCase();
      if (!cle || /^joueur \d$/.test(cle)) continue;
      if (vus.has(cle)) vus.get(cle).fois++;
      else vus.set(cle, { nom: nom.trim(), fois: 1 });
    }
  }
  return [...vus.values()].sort((a, b) => b.fois - a.fois).slice(0, max).map((v) => v.nom);
}
