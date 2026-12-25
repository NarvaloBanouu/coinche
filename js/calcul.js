// Calcul des scores. Aucun lien avec l'affichage.
import { REGLES, ANNONCES } from './config.js';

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
  preneur: null, // 0 à 3
  couleur: null,
  contrat: null,
  mult: 1,
  plis: { equipe: 0, points: null }, // points saisis pour une équipe, sur 162
  tousPlis: null, // équipe 0 ou 1
  annonceReussie: null, // capot ou générale annoncés : réussi ?
  belotes: [0, 0],
  annonces: { equipe: null, liste: [] },
  carre8: false, // annule toutes les annonces
});

/** Points aux plis de l'équipe demandée, sur 162. null si rien n'est saisi. */
export function plisEquipe(manche, equipe) {
  if (manche.tousPlis !== null) return manche.tousPlis === equipe ? R.totalPlis : 0;
  const { points, equipe: saisie } = manche.plis;
  if (points === null) return null;
  return saisie === equipe ? points : R.totalPlis - points;
}

/** Ce qui manque ou ne va pas dans la saisie, en clair. null si tout est bon. */
export function probleme(manche) {
  const m = manche;
  if (m.preneur === null) return 'Choisis le preneur';
  if (!m.couleur) return 'Choisis la couleur';
  if (m.contrat === null) return 'Choisis le contrat';
  if (estContratTousPlis(m.contrat)) {
    return m.annonceReussie === null
      ? (m.contrat === 'capot' ? 'Capot réussi ou chuté ?' : 'Générale réussie ou chutée ?')
      : null;
  }
  if (m.tousPlis !== null) return null;
  if (m.plis.points === null) return 'Entre les points aux plis';
  if (m.plis.points > R.totalPlis) return `Maximum ${R.totalPlis} points aux plis`;
  return null;
}

/** Calcul d'une manche saisie (par équipe). Suppose probleme(manche) === null. */
export function calculerManche(manche) {
  const p = equipeDe(manche.preneur);
  const d = 1 - p;
  const tousPlis = estContratTousPlis(manche.contrat);
  const belote = (e) => (manche.couleur === 'sa' ? 0 : manche.belotes[e] * R.belote);
  const annonces = (e) =>
    manche.carre8 || manche.annonces.equipe !== e
      ? 0
      : manche.annonces.liste.reduce((s, id) => s + valeurAnnonce(id, manche.couleur), 0);

  let tous = null;
  if (tousPlis) tous = manche.annonceReussie ? 'preneur' : null;
  else if (manche.tousPlis !== null) tous = manche.tousPlis === p ? 'preneur' : 'defense';

  const r = calculer({
    contrat: manche.contrat,
    plis: tousPlis ? 0 : plisEquipe(manche, p),
    tous,
    seul: manche.contrat === 'generale' && manche.annonceReussie === true,
    mult: manche.mult,
    beloteP: belote(p), beloteD: belote(d),
    annoncesP: annonces(p), annoncesD: annonces(d),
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
