// Données gardées sur le téléphone, export et import.
import { alterner, cartesACompter, convertir258, nouvelleManche, ORDRE_HABITUEL, ordreValable, probleme } from './calcul.js';
import { ANNONCES, COULEURS, REGLES } from './config.js';

const CLE = 'coinche';
const vide = () => ({ parties: [], courante: null, brouillon: null });

export function charger() {
  const brut = localStorage.getItem(CLE);
  if (!brut) return vide();
  try {
    const d = JSON.parse(brut);
    const parties = d.parties.map(nettoyerPartie).filter(Boolean);
    const existe = (id) => parties.some((p) => p.id === id);
    const brouillon = d.brouillon && existe(d.brouillon.partie) ? d.brouillon : null;
    if (brouillon) {
      brouillon.manche.plis = plisSur162(brouillon.manche.plis);
      brouillon.manche.annonces = annoncesParEquipe(brouillon.manche.annonces);
      brouillon.manche.cartes = cartesValables(brouillon.manche.cartes, brouillon.manche.couleur);
    }
    return { parties, courante: existe(d.courante) ? d.courante : null, brouillon, parCartes: d.parCartes === true };
  } catch {
    localStorage.setItem(`${CLE}-illisible`, brut); // on ne perd rien
    return vide();
  }
}

export function sauver(etat) {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
    return true;
  } catch {
    return false;
  }
}

export const exporter = (parties) =>
  JSON.stringify({ appli: 'coinche', version: 1, parties }, null, 1);

/** Lit un fichier exporté. Lève une erreur en clair s'il n'est pas valable. */
export function lireExport(texte) {
  let d;
  try { d = JSON.parse(texte); } catch { throw new Error("Ce fichier n'est pas une sauvegarde de l'appli."); }
  if (d?.appli !== 'coinche' || !Array.isArray(d.parties)) {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'appli.");
  }
  const parties = d.parties.map(nettoyerPartie);
  if (parties.includes(null)) throw new Error('Ce fichier est abîmé, rien n’a été importé.');
  return parties;
}

/** Ajoute les parties importées. Pour une partie déjà là, garde la plus récente. */
export function fusionner(actuelles, importees) {
  const parId = new Map(actuelles.map((p) => [p.id, p]));
  let nouvelles = 0;
  for (const p of importees) {
    const deja = parId.get(p.id);
    if (!deja) nouvelles++;
    if (!deja || p.maj > deja.maj) parId.set(p.id, p);
  }
  return { parties: [...parId.values()].sort((a, b) => b.date - a.date), nouvelles };
}

/** Les premières versions permettaient de saisir le tout atout sur 258. */
const plisSur162 = ({ equipe, points, base }) =>
  ({ equipe, points: base === 258 && points !== null ? convertir258(points) : points });

/** Avant, on ne gardait que les annonces de l'équipe choisie. */
const annoncesParEquipe = ({ listes, egalite = null, equipe, liste }) =>
  ({ listes: listes ?? [0, 1].map((e) => (e === equipe ? liste : [])), egalite });

/** Les cartes comptées, ou null si elles manquent ou sont illisibles (les points saisis restent). */
function cartesValables(c, couleur) {
  if (!c?.compte || ![null, 0, 1].includes(c.dernier)) return null;
  const max = Object.fromEntries((couleur ? cartesACompter(couleur) : []).map((x) => [x.id, x.max]));
  const bon = Object.entries(c.compte).every(([id, n]) => Object.hasOwn(max, id) && entier(n, 0, max[id]));
  return bon ? { compte: c.compte, dernier: c.dernier } : null;
}

const entier = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

function nettoyerPartie(p) {
  if (!p || typeof p.id !== 'string' || !entier(p.date, 0, Infinity) || !entier(p.cible, 1, 1e6)) return null;
  if (!Array.isArray(p.joueurs) || p.joueurs.length !== 4 || !Array.isArray(p.manches)) return null;
  const manches = p.manches.map(nettoyerManche);
  if (manches.includes(null)) return null;
  return {
    id: p.id, date: p.date, maj: entier(p.maj, 0, Infinity) ? p.maj : p.date,
    joueurs: p.joueurs.map((j) => String(j).slice(0, 20)), cible: p.cible, manches,
    // Qui distribue la prochaine manche. Tiré au sort pour les parties d'avant cette fonction.
    donneur: entier(p.donneur, 0, 3) ? p.donneur : Math.floor(Math.random() * 4),
    // Avant, on ne choisissait qu'un sens autour de la table.
    ordre: ordreValable(p.ordre) ? alterner(p.ordre) : p.sens === -1 ? [0, 3, 1, 2] : [...ORDRE_HABITUEL],
    ordreChoisi: p.ordreChoisi === true,
  };
}

function nettoyerManche(m) {
  try {
    const R = REGLES;
    const plis = plisSur162(m.plis);
    const annonces = annoncesParEquipe(m.annonces);
    const { equipe, points } = plis;
    const bon =
      entier(m.preneur, 0, 3) && Object.hasOwn(COULEURS, m.couleur) && [1, R.coinche, R.surcoinche].includes(m.mult)
      && (m.contrat === 'capot' || m.contrat === 'generale' || entier(m.contrat, R.contratMin, R.contratMax))
      && [0, 1].includes(equipe)
      && (points === null || entier(points, 0, R.totalPlis))
      && [null, 0, 1].includes(m.tousPlis) && [null, true, false].includes(m.annonceReussie)
      && m.belotes.length === 2 && m.belotes.every((b) => entier(b, 0, 4))
      && [null, 0, 1, 'aucune'].includes(annonces.egalite) && annonces.listes.length === 2
      && annonces.listes.every((l) => l.every((id) => Object.hasOwn(ANNONCES, id)));
    if (!bon) return null;
    const propre = {};
    for (const cle of Object.keys(nouvelleManche())) propre[cle] = m[cle];
    propre.donneur = entier(m.donneur, 0, 3) ? m.donneur : null;
    propre.plis = plis;
    propre.annonces = annonces;
    propre.cartes = cartesValables(m.cartes, m.couleur);
    propre.carre8 = m.carre8 === true;
    return probleme(propre) ? null : propre;
  } catch {
    return null;
  }
}
