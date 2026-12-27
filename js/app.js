// Affichage et actions. Les règles et le calcul sont dans config.js et calcul.js.
import { ANNONCES, CARTES, COULEURS, DERNIER_PLI, REGLES } from './config.js';
import {
  alterner, bilanPartie, calculerManche, cartesACompter, donneurSuivant, equipeAnnonces, equipeDe, estContratTousPlis, etatPartie, inverser, joueursHabituels, melanger, nombreCartes, nouvelleManche,
  objectifPlis, ORDRE_HABITUEL, ordreDesNoms, plisEquipe, pointsAnnonces, pointsBelote, probleme, totalCartes, valeurAnnonce,
} from './calcul.js';
import {
  compterScores, distribuerManche, echangerNoms, feterVictoire, glisserPage, tamponner, tirerDonneur,
} from './animations.js';
import { FIGURES } from './figures.js';
import { charger, exporter, fusionner, lireExport, sauver } from './stockage.js';

const $ = (id) => document.getElementById(id);
const fichier = $('fichier');

const etat = charger();
// Écran affiché : accueil, partie, nouvelle, manche, historique ou regles.
// Une saisie en cours est rouverte directement, sinon on arrive sur le menu.
let vue = { nom: etat.brouillon ? 'manche' : 'accueil' };
let formPartie = null; // saisie de « Nouvelle partie »
let remplacer = true; // pavé numérique : le prochain chiffre remplace le nombre affiché

const DERNIER_BOUTON = 170;
const MAX_SUITES = 4;
const SUITES = ['tierce', 'cinquante', 'cent'];
const CARRES = { carreValets: 'Valets', carre9: '9', carreAs: 'As', carre10: '10', carreRois: 'Rois', carreDames: 'Dames' };
const CONTRAT = 0;
const PLIS = 1;
const ETAPES = ['Contrat', 'Plis'];

// ---------- Outils ----------

const h = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const partie = (id) => etat.parties.find((p) => p.id === id);
const partieVue = () => partie(etat.courante);
const nomEquipe = (p, e) => `${p.joueurs[e * 2]} & ${p.joueurs[e * 2 + 1]}`;
const dateCourte = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

function enregistrer() {
  if (!sauver(etat)) alert("La sauvegarde a échoué : le stockage du téléphone est peut-être plein. Exporte tes parties depuis l'historique.");
}

const bouton = (action, texte, { valeur = '', actif, classe = '', label, off } = {}) =>
  `<button type="button" data-a="${action}" data-v="${h(valeur)}" class="${classe}"`
  + (actif === undefined ? '' : ` aria-pressed="${actif}"`)
  + (label ? ` aria-label="${h(label)}"` : '')
  + `${off ? ' disabled' : ''}>${texte}</button>`;

const icone = (nom) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nom]}</svg>`;

/** Titre d'un écran, avec la flèche qui ramène au menu. */
const titreEcran = (titre) => `<div class="titreEcran">${bouton('onglet', icone('retour'), { valeur: 'accueil', classe: 'fleche', label: 'Retour au menu' })}<h1>${titre}</h1></div>`;

const groupe = (titre, corps, classe = '') => `<section class="groupe ${classe}"><h2>${titre}</h2>${corps}</section>`;
const signe = (c) => `<span class="signe${COULEURS[c].rouge ? ' rouge' : ''}">${COULEURS[c].signe}</span>`;
const nomContrat = (c) => (c === 'capot' ? 'Capot' : c === 'generale' ? 'Générale' : c);
const nomMult = (m) => (m === 1 ? '' : m === REGLES.coinche ? 'Coinché' : 'Surcoinché');
const deuxNoms = (p, e) => `<span class="nom">${h(p.joueurs[e * 2])}</span><span class="nom">${h(p.joueurs[e * 2 + 1])}</span>`;

const pastille = (p, j) => `<b class="pastille e${equipeDe(j)}">${h(p.joueurs[j])}</b>`;

/** Les 4 joueurs dans l'ordre de distribution, à partir de celui qui distribue. */
function tour(p) {
  const i = p.ordre.indexOf(p.donneur);
  return [...p.ordre.slice(i), ...p.ordre.slice(0, i)];
}

/** Le contrat, dessiné comme une petite carte à jouer. */
const carte = (m) => `<span class="carte${COULEURS[m.couleur].rouge ? ' rouge' : ''}">
  <b>${m.contrat === 'generale' ? 'Gén.' : nomContrat(m.contrat)}</b><i>${COULEURS[m.couleur].signe}</i></span>`;

// ---------- Écran : partie en cours ----------

function vuePartie() {
  const p = partieVue();
  if (!p) return vueNouvelle();
  const { resultats, totaux, gagnant, egalite } = etatPartie(p);
  const ecart = Math.abs(totaux[0] - totaux[1]);

  const equipe = (e) => `
    <div class="equipe e${e}${totaux[e] >= totaux[1 - e] ? '' : ' derriere'}">
      ${deuxNoms(p, e)}
      <span class="total">${totaux[e]}</span>
      <span class="jauge"><i style="transform:scaleX(${Math.min(1, totaux[e] / p.cible)})"></i></span>
      <small>${gagnant === e ? 'Partie gagnée' : totaux[e] >= p.cible ? '' : `encore ${p.cible - totaux[e]}`}</small>
    </div>`;

  const lignes = p.manches.map((m, i) => {
    const r = resultats[i];
    return `<li><button type="button" data-a="detail" data-v="${i}">
      ${carte(m)}
      <span class="quoi"><b class="nom">${h(p.joueurs[m.preneur])}</b>
        <small class="${r.reussi ? 'ok' : 'ko'}">${r.reussi ? 'Réussi' : 'Chuté'}${m.mult > 1 ? `<em> · ${nomMult(m.mult)}</em>` : ''}</small></span>
      ${[0, 1].map((e) => `<span class="pts e${e}${r.points[e] ? '' : ' zero'}">${r.points[e]}</span>`).join('')}
    </button></li>`;
  }).join('');

  let message = '';
  if (gagnant !== null) {
    message = `<div class="victoire"><h2>${h(nomEquipe(p, gagnant))} gagnent</h2><p>avec ${ecart} points d’avance</p>${bouton('bilan', 'Voir le bilan')}</div>`;
  } else if (egalite) {
    message = '<p class="note">Égalité au-dessus du score cible : on joue une manche de plus.</p>';
  }

  return {
    tete: `${titreEcran(`Partie en ${p.cible}`)}<div class="liens">${lignes ? bouton('bilan', 'Bilan', { classe: 'lien' }) : ''}${bouton('reglages', 'Modifier', { classe: 'lien' })}</div>
      <div class="scores">${equipe(0)}${equipe(1)}</div>`,
    // La manche la plus récente est en bas, juste au-dessus du bouton.
    corps: (lignes ? `<ol class="manches">${lignes}</ol>` : tableVide(p)) + message,
    pied: gagnant === null
      ? `<div class="donne"><span class="nom secret">${pastille(p, p.donneur)} distribue</span>
          ${bouton('passe', 'Tous ont passé', { classe: 'lien', label: 'Tous ont passé, donneur suivant' })}</div>`
        + bouton('ajouter', 'Ajouter une manche', { classe: 'principal' })
      : bouton('revanche', 'Rejouer', { classe: 'principal' }),
    feuille: vue.bilan ? feuilleBilan(p) : vue.detail === undefined ? '' : feuilleManche(p, vue.detail, resultats[vue.detail]),
  };
}

/** Courbe des scores et chiffres marquants. */
function feuilleBilan(p) {
  const { courbe, joueurs, grosse, meilleurs, reussis } = bilanPartie(p);
  const n = courbe.length - 1;
  const i = Math.min(vue.point ?? n, n);
  const haut = Math.max(p.cible, ...courbe.flat()) * 1.06;
  const x = (k) => 8 + (k / n) * 334;
  const y = (v) => 168 - (v / haut) * 158;
  const trace = (e) => courbe.map((c, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(c[e]).toFixed(1)}`).join('');
  const legende = (e) => `<div class="e${e}"><span class="nom">${h(nomEquipe(p, e))}</span><b>${courbe[i][e]}</b></div>`;
  const sur = (j) => `${joueurs[j].reussis} sur ${joueurs[j].pris}`;
  const fait = (titre, texte, detail) => `<div><dt>${titre}</dt><dd>${texte}<small>${detail}</small></dd></div>`;
  return `<button type="button" class="voile" data-a="fermerBilan" data-v="" aria-label="Fermer"></button>
    <section class="feuille bilanPartie" role="dialog" aria-modal="true" aria-label="Bilan de la partie">
      <div class="titre"><h2>Bilan de la partie</h2>${bouton('fermerBilan', 'Fermer', { classe: 'lien' })}</div>
      <div class="legende">${legende(0)}<small>${i ? `Manche ${i}` : 'Début'}</small>${legende(1)}</div>
      <svg id="courbe" viewBox="0 0 350 186" data-n="${n}" role="img" aria-label="Évolution des scores en ${n} manche${n > 1 ? 's' : ''}">
        <path class="base" d="M8 168H342"></path><path class="cible" d="M8 ${y(p.cible).toFixed(1)}H342"></path>
        <text x="8" y="${(y(p.cible) - 5).toFixed(1)}">${p.cible}</text>
        <text x="8" y="183">Début</text><text x="342" y="183" text-anchor="end">Manche ${n}</text>
        <path class="repere" d="M${x(i).toFixed(1)} 8V168"></path>
        ${[0, 1].map((e) => `<path class="ligneScore e${e}" pathLength="1" d="${trace(e)}"></path>`).join('')}
        ${[0, 1].map((e) => `<circle class="e${e}" cx="${x(i).toFixed(1)}" cy="${y(courbe[i][e]).toFixed(1)}" r="5"></circle>`).join('')}
      </svg>
      <dl class="faits">
        ${fait(meilleurs.length > 1 ? 'Meilleurs preneurs' : 'Meilleur preneur', meilleurs.map((j) => h(p.joueurs[j])).join(', ') || 'Personne',
    meilleurs.length ? `${sur(meilleurs[0])} réussi${joueurs[meilleurs[0]].reussis > 1 ? 's' : ''}` : 'aucun contrat réussi')}
        ${fait('Plus grosse manche', `${grosse.points} points`, `manche ${grosse.index + 1}, ${h(nomEquipe(p, grosse.equipe))}`)}
        ${fait('Contrats réussis', `${reussis} sur ${n}`, `${n - reussis} chuté${n - reussis > 1 ? 's' : ''}`)}
      </dl>
      <div class="preneurs">${p.ordre.map((j) => `<div class="e${equipeDe(j)}"><span class="nom">${h(p.joueurs[j])}</span>
        <b>${joueurs[j].pris ? sur(j) : '–'}</b></div>`).join('')}</div>
    </section>`;
}

/** Avant la première manche : la table, avec chacun à sa place et le donneur en lumière. */
function tableVide(p) {
  const [bas, droite, haut, gauche] = p.ordre;
  const place = (j, cote) => `<b class="pastille place ${cote} e${equipeDe(j)}${j === p.donneur ? ' ici' : ''}" data-j="${j}"><span class="nom">${h(p.joueurs[j])}</span></b>`;
  return `<div class="vide">
    <div class="table">${place(haut, 'haut')}${place(gauche, 'gauche')}<i aria-hidden="true">♦\uFE0E</i>${place(droite, 'droite')}${place(bas, 'bas')}</div>
    <p class="secret">${h(p.joueurs[p.donneur])} distribue en premier.<br>Ensuite : ${tour(p).slice(1).map((j) => h(p.joueurs[j])).join(', ')}.</p>
    <p class="aide">Vous n’êtes pas assis comme ça ? Touche « Modifier ».</p></div>`;
}

/** Détail d'une manche, avec « Modifier » et « Supprimer ». */
function feuilleManche(p, i, r) {
  const m = p.manches[i];
  const colonne = (e) => `<div class="e${e}">${deuxNoms(p, e)}<strong>${r.points[e]}</strong>
    <dl>${r.detail[e].map((l) => `<div><dt>${h(l.nom)}</dt><dd>${l.points}</dd></div>`).join('')}</dl></div>`;
  return `<button type="button" class="voile" data-a="fermerDetail" data-v="" aria-label="Fermer"></button>
    <section class="feuille" role="dialog" aria-modal="true" aria-label="Manche ${i + 1}">
      <div class="entete">${carte(m)}<div><h2>Manche ${i + 1}</h2>
        <p>${h(p.joueurs[m.preneur])}${m.mult > 1 ? `, ${nomMult(m.mult).toLowerCase()}` : ''}</p>
        ${m.donneur === null ? '' : `<p>Distribué par ${h(p.joueurs[m.donneur])}</p>`}</div>
        ${bouton('fermerDetail', 'Fermer', { classe: 'lien' })}</div>
      <p class="${r.reussi ? 'ok' : 'ko'}">${h(r.raison)}</p>
      <div class="deux">${colonne(0)}${colonne(1)}</div>
      <div class="deux">${bouton('supprimerManche', 'Supprimer', { valeur: i, classe: 'danger' })}${bouton('modifier', 'Modifier', { valeur: i })}</div>
    </section>`;
}

// ---------- Écran : menu d'entrée ----------

function vueAccueil() {
  const enCours = etat.parties.filter((p) => etatPartie(p).gagnant === null);
  const finies = etat.parties.length - enCours.length;
  const p = enCours.find((x) => x.id === etat.courante) ?? enCours[0];
  const ligne = (action, nom, titre, detail, { valeur, classe = '' } = {}) => bouton(action,
    `<span class="rond">${icone(nom)}</span><span class="texte"><b>${titre}</b>${detail}</span>${icone('suite')}`, { valeur, classe: `ligneMenu ${classe}` });
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  let reprendre = '';
  if (p) {
    const { totaux } = etatPartie(p);
    reprendre = ligne('ouvrir', 'jouer', 'Reprendre la partie', [0, 1].map((e) =>
      `<small class="score"><span class="nom">${h(nomEquipe(p, e))}</span><span>${totaux[e]}</span></small>`).join(''), { valeur: p.id, classe: 'premier' });
  }
  return {
    tete: `<div class="eventail" aria-hidden="true"><i>♠\uFE0E</i><i class="rouge">♦\uFE0E</i><i class="rouge">♥\uFE0E</i></div>
      <div class="marque"><h1>Coinche</h1><p>Le compteur de vos parties</p></div>`,
    corps: `<div class="accueil">
      ${aideInstallation()}
      ${reprendre}
      ${ligne('nouvelle', 'plus', 'Nouvelle partie', '<small>Équipes, score et distribution</small>', { classe: p ? '' : 'premier' })}
      <div class="deux">
        ${bouton('onglet', `${icone('historique')}<b>Historique</b><small>${enCours.length > 1 ? `${enCours.length} en cours` : etat.parties.length ? pluriel(etat.parties.length, 'partie') : 'Vide'}</small>`, { valeur: 'historique', classe: 'tuile' })}
        ${bouton('onglet', `${icone('regles')}<b>Règles</b><small>Points et annonces</small>`, { valeur: 'regles', classe: 'tuile' })}
      </div></div>`,
    pied: `<p class="finies"><span class="signe rouge">♥\uFE0E</span> ${finies ? pluriel(finies, 'partie terminée').replace('partie terminées', 'parties terminées') : 'Aucune partie terminée'}</p>`,
  };
}

// ---------- Écran : nouvelle partie (et réglages d'une partie) ----------

function aideInstallation() {
  const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (installee || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return '';
  return `<p class="note"><b>Installe l’appli avant de jouer.</b> Touche Partager (ou ⋯ puis Partager),
    puis « Sur l’écran d’accueil ». Les parties commencées dans Safari ne suivent pas.</p>`;
}

/** Le formulaire de partie, prérempli avec les réglages d'une autre. donneur null : tirage au sort. */
function formulaire(p, plus = {}) {
  const joueurs = [...(p?.joueurs ?? ['', '', '', ''])];
  const ordre = [...(p?.ordre ?? ORDRE_HABITUEL)];
  return {
    joueurs, ordre, donneur: null, cible: p?.cible ?? REGLES.scoresCibles[0],
    // Une fois l'ordre choisi à la main, il suit les noms, même si les équipes changent.
    noms: p?.ordreChoisi ? ordre.map((j) => joueurs[j]) : null,
    ...plus,
  };
}

/** La table vue de dessus : chacun à sa place, on touche celui qui distribue. */
function tableChoix(f) {
  const nom = (j) => h(f.joueurs[j].trim() || `Joueur ${j + 1}`);
  const depuis = f.donneur === null ? 0 : f.ordre.indexOf(f.donneur);
  const tour = [0, 1, 2, 3].map((i) => f.ordre[(depuis + i) % 4]);
  const siege = (j, cote) => bouton('donneur', `<i aria-hidden="true">${tour.indexOf(j) + 1}</i><span class="nom">${nom(j)}</span>`,
    { valeur: j, actif: f.donneur === j, classe: `siege ${cote} e${equipeDe(j)}`, label: f.donneur === null ? undefined : `${f.joueurs[j].trim() || `Joueur ${j + 1}`}, distribue en ${tour.indexOf(j) + 1}` });
  const [bas, droite, haut, gauche] = f.ordre;
  return `<div class="tapis${f.donneur === null ? ' sort' : ''}">
      <svg class="sens" viewBox="0 0 300 170" aria-hidden="true"><path d="M88 30Q62 34 52 57M45 49l7 8 8-6M52 113Q62 136 87 140M79 133l8 7-8 7M212 140Q238 136 248 113M240 119l8-6 7 8M248 57Q238 34 213 30M221 23l-8 7 8 7"/></svg>
      ${siege(haut, 'haut')}${siege(gauche, 'gauche')}
      ${f.id ? '<b class="centre" aria-hidden="true">♦\uFE0E</b>' : bouton('donneur', 'Au hasard', { valeur: 'hasard', actif: f.donneur === null, classe: 'centre' })}
      ${siege(droite, 'droite')}${siege(bas, 'bas')}</div>
    ${bouton('inverser', `${icone('echange')}Échanger gauche et droite`, { classe: 'hasard' })}`;
}

function vueNouvelle() {
  formPartie ??= formulaire(etat.parties[0]);
  const f = formPartie;
  if (f.noms) f.ordre = ordreDesNoms(f.noms, f.joueurs) ?? f.ordre;
  const champ = (j) => `<input type="text" data-i="joueur" data-v="${j}" value="${h(f.joueurs[j])}" maxlength="20"
    placeholder="Joueur ${j + 1}" aria-label="Joueur ${j + 1}" autocomplete="off" autocapitalize="words" enterkeyhint="done">`;
  const equipe = (e) => groupe(`Équipe ${e + 1}`, `<div class="deux">${champ(e * 2)}${champ(e * 2 + 1)}</div>`, `e${e}`);
  // Les noms déjà utilisés, sauf si toute la bande est déjà inscrite.
  const inscrits = f.joueurs.map((n) => n.trim().toLowerCase());
  const connus = f.id ? [] : joueursHabituels(etat.parties);
  const habitues = connus.every((n) => inscrits.includes(n.toLowerCase())) ? '' : groupe('Joueurs habituels',
    `<div class="habitues">${connus.map((n) => {
      const j = inscrits.indexOf(n.toLowerCase());
      return bouton('habitue', h(n), { valeur: n, actif: j >= 0, classe: j >= 0 ? `e${equipeDe(j)}` : '', off: j < 0 && !inscrits.includes('') });
    }).join('')}</div><p class="aide">${inscrits.includes('') ? 'Touche un nom pour l’ajouter.' : 'Touche un nom inscrit pour libérer sa place.'}</p>`);
  return {
    tete: f.id ? `<h1>Modifier la partie</h1>${bouton('retour', 'Annuler', { classe: 'lien' })}` : titreEcran('Nouvelle partie'),
    // Une fois des manches jouées, les équipes ne changent plus : les scores leur appartiennent.
    corps: `${equipe(0)}${equipe(1)}${habitues}
      ${partie(f.id)?.manches.length ? '' : bouton('hasard', `${icone('hasard')}Équipes au hasard`,
    { classe: 'hasard', off: f.joueurs.filter((n) => n.trim()).length < 3 })}
      ${groupe('Score à atteindre', `<div class="cibles"><div class="choix">${REGLES.scoresCibles.map((s) =>
    bouton('cible', s, { valeur: s, actif: f.cible === s })).join('')}</div>
        <input type="text" inputmode="numeric" data-i="cible" data-v="" maxlength="5" aria-label="Autre score"
          value="${REGLES.scoresCibles.includes(f.cible) ? '' : h(f.cible ?? '')}" placeholder="Autre"></div>`)}
      ${groupe(f.id ? 'Qui distribue la prochaine manche ?' : 'Qui distribue en premier ?', tableChoix(f), 'attable')}`,
    pied: bouton('commencer', f.id ? 'Enregistrer' : 'Commencer', { classe: 'principal', off: !f.cible }),
  };
}

// ---------- Écran : saisie d'une manche : contrat, puis plis ----------

const contratPret = (m) => m.preneur !== null && m.couleur !== null && m.contrat !== null;

function vueManche() {
  const b = etat.brouillon;
  const p = partie(b.partie);
  const m = b.manche;
  const nouvelle = b.index === null;
  const etape = contratPret(m) && b.etape ? PLIS : CONTRAT;
  const manque = probleme(m);
  const bloque = etape === PLIS ? manque !== null : !contratPret(m);
  const [action, texte] = [['suivant', 'Suivant'], ['validerManche', 'Enregistrer la manche']][etape];
  const donneur = b.index === null ? m.donneur ?? p.donneur : m.donneur;
  // Sur l'onglet Plis, l'onglet Contrat rappelle ce qui a été annoncé.
  const contrat = etape !== PLIS ? ETAPES[0]
    : `<span class="rappel"><span class="nom">${h(p.joueurs[m.preneur])}</span><span>${nomContrat(m.contrat)} ${signe(m.couleur)}${m.mult > 1 ? ` ×${m.mult}` : ''}</span></span>`;

  // À droite des onglets : le « i » sur Contrat, la façon de compter sur Plis.
  const outil = etape === CONTRAT
    ? bouton('infos', '<i aria-hidden="true">i</i>Valeurs', { classe: 'outil', label: 'Valeur des annonces' })
    : estContratTousPlis(m.contrat) ? ''
      : bouton('comptage', m.cartes ? `${icone('chiffres')}Chiffres` : `${icone('cartes')}Cartes`,
        { valeur: m.cartes ? 'chiffres' : 'cartes', classe: 'outil', label: m.cartes ? 'Taper les points' : 'Compter carte par carte' });

  return {
    cle: etape,
    tete: `<div class="ligne"><h1>Manche ${(b.index ?? p.manches.length) + 1}</h1>
        <p class="donneur">${donneur === null ? '' : `${pastille(p, donneur)} ${b.index === null ? 'distribue' : 'a distribué'}`}</p>
        ${bouton('annulerManche', '✕', { classe: 'croix', label: 'Annuler' })}</div>
      <div class="barre"><div class="choix etapes">${[CONTRAT, PLIS].map((i) =>
    bouton('etape', i ? ETAPES[i] : contrat, { valeur: i, actif: etape === i, off: i > 0 && !contratPret(m) })).join('')}</div>${outil}</div>`,
    corps: etape === CONTRAT ? etapeContrat(p, m, nouvelle) : etapePlis(p, m),
    // Deux suites se valent : la question prend la place du bouton, sans rien décaler.
    pied: (etape === PLIS ? resultat(p, m, manque) : '') + (contratPret(m) && equipeAnnonces(m) === 'egalite'
      ? departage(p)
      : bouton(action, bloque ? manque : texte, { classe: 'principal', off: bloque })),
    feuille: vue.infos ? feuilleInfos(m.couleur) : vue.annonces ? feuilleAnnonces(p, m) : '',
  };
}

/** Ce que vaut chaque annonce selon le contrat. La colonne du contrat choisi est mise en avant. */
function feuilleInfos(couleur) {
  const choisie = couleur === null ? -1 : couleur === 'ta' ? 1 : couleur === 'sa' ? 2 : 0;
  const ligne = (nom, valeurs, balise = 'td') => `<tr><th scope="row">${nom}</th>${valeurs.map((v, i) =>
    `<${balise}${i === choisie ? ' class="ici"' : ''}>${v}</${balise}>`).join('')}</tr>`;
  const { belote } = REGLES;
  return `<button type="button" class="voile" data-a="fermerInfos" data-v="" aria-label="Fermer"></button>
    <section class="feuille valeursAnnonces" role="dialog" aria-modal="true" aria-label="Valeur des annonces">
      <h2>Valeur des annonces</h2>
      <table><thead>${ligne('', ['Couleur', 'Tout atout', 'Sans atout'], 'th')}</thead><tbody>
        ${ligne('Belote', [belote, belote, '–'])}
        ${Object.values(ANNONCES).map((a) => ligne(a.nom, [a.points, a.points, a.sansAtout || '0'])).join('')}
      </tbody></table>
      <p class="aide">Carré de 8 : annule tout, sauf la belote.<br>Carré de 7 : on redistribue.</p>
      ${bouton('fermerInfos', 'OK', { classe: 'principal' })}
    </section>`;
}

/** Correction des annonces depuis l'onglet Plis, sans changer de page. */
function feuilleAnnonces(p, m) {
  return `<button type="button" class="voile" data-a="fermerAnnonces" data-v="" aria-label="Fermer"></button>
    <section class="feuille" role="dialog" aria-modal="true" aria-label="Belote et annonces">
      <h2>Belote et annonces</h2>
      <div class="contrat annoncer">
        <div class="deux">${panneau(p, m, 0)}${panneau(p, m, 1)}</div>
        <div class="bilan" aria-live="polite">${bilanAnnonces(p, m)}</div>
        <div class="un speciaux">${bouton('carre8', 'Carré de 8 : annule les annonces', { actif: m.carre8 })}</div>
      </div>
      ${equipeAnnonces(m) === 'egalite' ? departage(p) : bouton('fermerAnnonces', 'OK', { classe: 'principal' })}
    </section>`;
}

/** Rappel de ce qui a été annoncé, sur l'onglet Plis. Ce qui ne marque pas est barré. */
function rappelAnnonces(p, m) {
  const marque = equipeAnnonces(m);
  const cote = (e) => {
    const n = m.couleur === 'sa' ? 0 : m.belotes[e];
    const liste = m.annonces.listes[e];
    const textes = [...new Set(liste)].map((id) => {
      const combien = liste.filter((x) => x === id).length;
      return combien > 1 ? `${combien} ${ANNONCES[id].nom.toLowerCase()}s` : ANNONCES[id].nom;
    });
    const annonces = textes.length ? `<span class="${marque === e || marque === 'egalite' ? '' : 'battu'}">${h(textes.join(', '))}</span>` : '';
    const belote = n ? (n > 1 ? `${n} belotes` : 'Belote') : '';
    const points = pointsBelote(m, e) + pointsAnnonces(m, e);
    const detail = [belote, annonces].filter(Boolean).join(', ');
    return bouton('annoncer', `<b class="nom">${detail || 'Aucune annonce'}</b><small>${marque === 'egalite' ? 'Égalité' : detail ? `${points} pts` : '+'}</small>`,
      { valeur: e, classe: `e${e}${detail ? ' plein' : ''}`, label: detail ? undefined : `${nomEquipe(p, e)} : aucune annonce, ajouter` });
  };
  return `<div class="deux annoncees">${cote(0)}${cote(1)}</div>`;
}

const departage = (p) => `<div class="choix equipes" role="group" aria-label="Qui a la plus haute annonce ?">
  ${[0, 'aucune', 1].map((v) => bouton('departage', v === 'aucune' ? 'Aucune' : deuxNoms(p, v),
    { valeur: v, classe: v === 'aucune' ? '' : `plein e${v}` })).join('')}</div>`;

/** Tout le contrat sur un seul écran : les hauteurs s'adaptent au téléphone. */
function etapeContrat(p, m, nouvelle) {
  const { contratMin, contratMax, contratPas, coinche, surcoinche } = REGLES;
  const contrats = [];
  for (let c = contratMin; c <= contratMax; c += contratPas) contrats.push(c);
  const hauts = contrats.filter((c) => c > DERNIER_BOUTON);
  const haut = hauts.includes(m.contrat);
  const valeur = (c) => bouton('contrat', nomContrat(c), { valeur: c, actif: m.contrat === c, classe: typeof c === 'number' ? '' : c });

  return `<div class="contrat">
    <div class="quatre" role="group" aria-label="Qui prend ?">${[0, 1, 2, 3].map((j) =>
    bouton('preneur', `<span class="nom">${h(p.joueurs[j])}</span>`, { valeur: j, actif: m.preneur === j, classe: `e${equipeDe(j)}` })).join('')}</div>
    <div class="six" role="group" aria-label="Couleur">${Object.entries(COULEURS).map(([id, c]) =>
    bouton('couleur', signe(id), { valeur: id, actif: m.couleur === id, label: c.nom })).join('')}</div>
    <div class="valeurs" role="group" aria-label="Contrat">${contrats.filter((c) => c <= DERNIER_BOUTON).map(valeur).join('')}
      <select data-i="contrat" class="${haut ? 'choisi' : ''}" aria-label="Contrat au-dessus de ${DERNIER_BOUTON}">
        <option value="" ${haut ? '' : 'selected'} disabled>${hauts[0]}+</option>
        ${hauts.map((c) => `<option value="${c}" ${m.contrat === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>${valeur('capot')}${valeur('generale')}</div>
    <div class="choix" role="group" aria-label="Coinche">${[[1, 'Normal'], [coinche, 'Coinché'], [surcoinche, 'Surcoinché']]
    .map(([v, t]) => bouton('mult', t, { valeur: v, actif: m.mult === v })).join('')}</div>
    <div class="deux">${panneau(p, m, 0)}${panneau(p, m, 1)}</div>
    <div class="bilan" aria-live="polite">${bilanAnnonces(p, m)}</div>
    <div class="deux speciaux">
      ${bouton('carre8', 'Carré de 8 : annule', { actif: m.carre8 })}
      ${bouton('carre7', 'Carré de 7 : redonne', { off: !nouvelle })}</div>
  </div>`;
}

function etapePlis(p, m) {
  if (estContratTousPlis(m.contrat)) {
    const capot = m.contrat === 'capot';
    const choix = capot
      ? [[1, 'Réussi', 'Le preneur et son partenaire ont fait les 8 plis'], [0, 'Chuté', 'La défense a pris au moins un pli']]
      : [[1, 'Réussie', 'Un joueur a fait les 8 plis à lui tout seul'], [0, 'Chutée', 'Son partenaire ou la défense a pris un pli']];
    return groupe(capot ? 'Le capot est…' : 'La générale est…', `<div class="issue">${choix.map(([v, t, d]) =>
      bouton('annonceReussie', `<b class="${v ? 'ok' : 'ko'}">${t}</b><small>${d}</small>`, { valeur: v, classe: v ? '' : 'echec', actif: m.annonceReussie === Boolean(v) })).join('')}</div>`) + groupe('Belote et annonces', rappelAnnonces(p, m));
  }
  // Tant que le dernier pli n'est pas indiqué, on montre déjà le total des cartes comptées.
  const provisoire = (e) => (m.cartes && nombreCartes(m.cartes.compte) && m.plis.equipe === e ? totalCartes(m.cartes.compte, m.couleur) : '–');
  const points = (e) => plisEquipe(m, e) ?? provisoire(e);
  const camp = (e) => `<div class="camp e${e}">
    ${bouton('campPlis', `<span class="nom">${h(nomEquipe(p, e))}</span><strong>${points(e)}</strong>`,
    { valeur: e, classe: m.plis.equipe === e ? 'actif' : '', label: `Points de ${nomEquipe(p, e)} : ${points(e)}` })}
    ${bouton('tousPlis', 'Tous les plis', { valeur: e, actif: m.tousPlis === e, label: `${nomEquipe(p, e)} : tous les plis` })}</div>`;
  const touches = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => bouton('chiffre', n, { valeur: n })).join('');
  const camps = `<div class="deux">${camp(0)}${camp(1)}</div>${rappelAnnonces(p, m)}`;
  if (m.cartes) return `${camps}${tapisCartes(p, m)}`;
  return `${aideComptage(m.couleur)}${camps}
    <div class="pave">${touches}${bouton('effacer', 'C', { valeur: 'tout', label: 'Tout effacer' })}
      ${bouton('chiffre', 0, { valeur: 0 })}${bouton('effacer', '⌫', { valeur: 'un', label: 'Effacer un chiffre' })}</div>`;
}

/** Un gros bouton par carte : chaque appui en ajoute une. */
function tapisCartes(p, m) {
  const { equipe } = m.plis;
  const { compte, dernier } = m.cartes;
  const cartes = cartesACompter(m.couleur).map(({ id, nom, valeur, max, atout }) => {
    const n = compte[id] ?? 0;
    const autre = max === 3;
    const complet = `${nom}${atout ? " d'atout" : autre ? ' hors atout' : ''}`;
    return `<div class="pile${atout ? ' atout' : autre ? ' autre' : ''}${n ? ' plein' : ''}">
      ${bouton('compte', `<b>${nom === '9' ? 'Neuf' : autre ? 'Autre valet' : nom}${atout ? signe(m.couleur) : ''}</b>${FIGURES[nom]}<small>${valeur}<span> pts</span></small><output>${n}</output>`,
    { valeur: `${id},1`, off: n >= max, classe: 'plus', label: `${complet}, ${valeur} points : ${n} sur ${max}, ajouter` })}
      ${bouton('compte', '−', { valeur: `${id},-1`, off: !n, classe: 'moins', label: `${complet} en moins` })}</div>`;
  }).join('');
  return `<div class="dernier"><span>Dernier pli<small>+${DERNIER_PLI}</small></span><div class="choix equipes" role="group" aria-label="Qui a fait le dernier pli ?">
      ${[0, 1].map((e) => bouton('dernierPli', deuxNoms(p, e), { valeur: e, actif: dernier === e, classe: `e${e}` })).join('')}</div></div>
    <div class="gagnees e${equipe}">
      <p><span class="nom">Cartes de <b>${h(nomEquipe(p, equipe))}</b></span>${bouton('effacerCartes', 'Effacer', { classe: 'lien', off: !nombreCartes(compte) })}</p>
      <div class="jeu${m.couleur === 'ta' || m.couleur === 'sa' ? ' large' : ''}">${cartes}</div></div>`;
}

/** Valeur des cartes pour le contrat en cours, de la plus forte à la plus faible. */
function aideComptage(couleur) {
  const lignes = couleur === 'ta' ? [['Tout atout', CARTES.ta]]
    : couleur === 'sa' ? [['Sans atout', CARTES.sa]]
      : [[`Atout ${signe(couleur)}`, CARTES.atout], ['Autres', CARTES.autres]];
  const ordre = couleur === 'sa' ? ['As', '10', 'Roi', 'Dame', 'Valet', '9'] : ['Valet', '9', 'As', '10', 'Roi', 'Dame'];
  return `<table class="comptage"><thead><tr><td></td>${ordre.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${lignes.map(([nom, v]) => `<tr><th>${nom}</th>${ordre.map((c) => `<td>${v[c]}</td>`).join('')}</tr>`).join('')}</tbody>
    <caption>8 et 7 : 0 point. Dernier pli : +${DERNIER_PLI}.</caption></table>`;
}

/** Belote, suites et carrés d'une équipe. */
function panneau(p, m, e) {
  const equipe = nomEquipe(p, e);
  const marque = equipeAnnonces(m);
  const liste = m.annonces.listes[e];
  const nombre = (id) => liste.filter((x) => x === id).length;
  // Comme pour les cartes : toute la case ajoute, le nombre remplace le +, et − enlève.
  const ligne = (nom, points, n, action, cle, { moins, plus }) => `<div class="suite${n ? ' plein' : ''}">
    ${bouton(action, '−', { valeur: `${cle},-1`, off: !moins, classe: 'moins', label: `${nom}, ${equipe} : enlever` })}
    ${bouton(action, `<span>${nom}<small>${points}</small></span><output>${n || '+'}</output>`,
    { valeur: `${cle},1`, off: !plus, classe: 'ajout', label: `${nom}, ${equipe} : ${n}, ajouter` })}</div>`;

  const max = m.couleur === 'sa' ? 0 : m.couleur === 'ta' ? 4 - m.belotes[1 - e] : 1;
  const belote = ligne('Belote', max ? REGLES.belote : 'non', m.belotes[e], 'belote', e, { moins: m.belotes[e], plus: m.belotes[e] < max });
  const suites = SUITES.map((id) => ligne(ANNONCES[id].nom, valeurAnnonce(id, m.couleur), nombre(id), 'suite', `${e},${id}`,
    { moins: !m.carre8 && nombre(id), plus: !m.carre8 && nombre(id) < MAX_SUITES })).join('');
  const carres = Object.entries(CARRES).map(([id, nom]) => {
    const points = valeurAnnonce(id, m.couleur);
    return bouton('carre', `${nom}<small>${points}</small>`,
      { valeur: `${e},${id}`, actif: nombre(id) > 0, off: m.carre8 || !points, label: `${ANNONCES[id].nom}, ${points} points, ${equipe}` });
  }).join('');
  return `<section class="panneau e${e}" aria-label="${h(equipe)}"><h3 class="nom">${h(equipe)}</h3>${belote}
    <div class="annonces${marque === 1 - e || m.carre8 ? ' perd' : ''}">${suites}<h4>Carrés</h4><div class="trois">${carres}</div></div></section>`;
}

function bilanAnnonces(p, m) {
  const marque = equipeAnnonces(m);
  const { listes, egalite } = m.annonces;
  if (m.carre8) return 'Carré de 8 : aucune annonce ne compte';
  if (marque === 'egalite') return '<b>Égalité : qui a la plus haute ?</b>';
  const changer = egalite === null ? '' : bouton('departage', 'Changer', { valeur: '', classe: 'lien' });
  if (marque === null) return egalite === null ? 'Seule la plus forte annonce marque' : `Égalité : personne ne marque ${changer}`;
  const total = listes[marque].reduce((t, id) => t + valeurAnnonce(id, m.couleur), 0);
  return `<b class="nom">${h(nomEquipe(p, marque))}</b> : ${total} d’annonces ${changer}`;
}

/** Tant que rien n'est compté : ce que le preneur doit faire aux plis, annonces déduites. */
function objectif(m) {
  if (estContratTousPlis(m.contrat)) return 'Le résultat s’affichera ici';
  const { points, tous, manque } = objectifPlis(m);
  const nom = m.contrat;
  if (points) return `Pour réussir ${nom}, il faut ${points} aux plis`;
  return tous ? `Pour réussir ${nom}, il faut les 8 plis` : `${nom} impossible : il manque ${manque} points`;
}

/** Résultat en direct. Toujours la même hauteur, pour que rien ne bouge. */
function resultat(p, m, manque) {
  const r = manque ? null : calculerManche(m);
  const pts = (e) => `<b class="e${e}">${r ? r.points[e] : '–'}</b>`;
  return `<div class="resultat" aria-live="polite">${pts(0)}
    <p class="${r ? (r.reussi ? 'ok' : 'ko') : ''}">${r ? h(r.raison) : objectif(m)}</p>${pts(1)}</div>`;
}

// ---------- Écran : historique ----------

function vueHistorique() {
  const lignes = etat.parties.map((p) => {
    const { totaux, gagnant } = etatPartie(p);
    const eq = (e) => `<span class="${gagnant === e ? 'gagne' : ''}"><span class="nom">${h(nomEquipe(p, e))}</span><b>${totaux[e]}</b></span>`;
    return `<li><button type="button" data-a="ouvrir" data-v="${h(p.id)}">
      <small>${h(dateCourte(p.date))} · ${gagnant === null ? 'en cours' : 'terminée'}</small>${eq(0)}${eq(1)}</button>
      ${bouton('supprimerPartie', '✕', { valeur: p.id, classe: 'croix', label: `Supprimer la partie ${nomEquipe(p, 0)} contre ${nomEquipe(p, 1)}` })}</li>`;
  }).join('');
  return {
    tete: titreEcran('Historique'),
    corps: `${lignes ? `<ul class="parties">${lignes}</ul>` : '<p class="vide">Tes parties apparaîtront ici.</p>'}
      ${groupe('Sauvegarde', `<p class="aide">Pour garder une copie ou changer de téléphone.</p>
        <div class="deux">${bouton('exporter', 'Exporter', { off: !lignes })}${bouton('importer', 'Importer')}</div>`)}`,
    pied: bouton('nouvelle', 'Nouvelle partie', { classe: 'principal' }),
  };
}

// ---------- Écran : règles ----------

function vueRegles() {
  const R = REGLES;
  const table = Object.values(ANNONCES).map((a) =>
    `<tr><th>${a.nom}</th><td>${a.points}</td><td>${a.sansAtout}</td></tr>`).join('');
  const corps = `<article class="regles">
      <p>Le preneur réussit s’il remplit <b>les deux</b> conditions :</p>
      <ol>
        <li><b>Moitié des plis</b> : au moins <b>${R.minimumPlis}</b> aux plis, sans belote ni annonces. À 81/81, il chute.</li>
        <li><b>Contrat</b> : plis + belote + annonces du preneur au moins égaux au contrat.</li>
      </ol>
      <ul>
        <li>La belote et les annonces de la défense ne font jamais chuter le preneur.</li>
        <li>On vérifie sur les points réels, avant l’arrondi : 89 pour un contrat de 90, c’est chuté.</li>
        <li>Pas de litige : une égalité est une chute.</li>
      </ul>
      <h2>Marque</h2>
      <ul>
        <li><b>Réussi</b> : le preneur marque son contrat et ses plis, la défense ses plis.</li>
        <li><b>Chuté</b> : la défense marque ${R.basePlis} + contrat, plus les annonces du preneur. Le preneur garde sa belote.</li>
        <li><b>Coinché</b> : (${R.basePlis} + contrat) × ${R.coinche} pour le gagnant, × ${R.surcoinche} si surcoinché. La belote et les annonces ne sont pas multipliées.</li>
        <li><b>Coinché et réussi</b> : les annonces de la défense vont au preneur. Elle garde sa belote.</li>
        <li><b>Tous les plis, sans l’avoir annoncé</b> : les plis comptent ${R.capotSurprisePourContrat}, aussi pour vérifier le contrat. Un contrat de 220 passe donc.</li>
        <li><b>Capot annoncé</b> : ${R.capotAnnonce}. <b>Générale</b> (un seul joueur fait les 8 plis) : ${R.generaleAnnoncee}. S’il rate, le preneur perd aussi sa belote.</li>
        <li><b>Le preneur fait les 8 plis</b>, annoncés ou non : les annonces de la défense vont au preneur. Elle garde sa belote.</li>
      </ul>
      <h2>Valeur des cartes</h2>
      <table><thead><tr><th></th><td>Atout</td><td>Autres</td><td>TA</td><td>SA</td></tr></thead><tbody>${
  ['As', '10', 'Roi', 'Dame', 'Valet', '9'].map((c) => `<tr><th>${c}</th>${['atout', 'autres', 'ta', 'sa']
    .map((k) => `<td>${CARTES[k][c]}</td>`).join('')}</tr>`).join('')}
        <tr><th>8 et 7</th><td>0</td><td>0</td><td>0</td><td>0</td></tr></tbody></table>
      <p>Le dernier pli vaut ${DERNIER_PLI}. Le total fait toujours ${R.totalPlis}.</p>
      <h2>Annonces</h2>
      <p>Seule l’équipe qui a la plus forte annonce marque, et elle marque toutes les siennes. À valeur égale : un carré bat une suite, puis la carte la plus haute l’emporte, puis l’atout. L’appli compare toute seule, et te demande si deux suites se valent.</p>
      <table><thead><tr><th></th><td>Atout, TA</td><td>Sans atout</td></tr></thead><tbody>${table}
        <tr><th>Belote</th><td>${R.belote}</td><td>–</td></tr></tbody></table>
      <ul>
        <li>À tout atout : une belote possible par couleur, 4 au maximum.</li>
        <li><b>Carré de 8</b> : annule toutes les annonces, pas la belote.</li>
        <li><b>Carré de 7</b> : on redistribue.</li>
      </ul>
      <h2>Distribution</h2>
      <p>Le premier donneur est tiré au sort, puis on tourne à chaque manche. Si tout le monde passe, le suivant distribue. Après un carré de 7, le même joueur redistribue.</p>
      <h2>Fin de partie</h2>
      <p>On finit la manche. L’équipe la plus haute au-dessus du score cible gagne. À égalité, on joue une manche de plus.</p>
    </article>`.replace(/ ([:;?!»])/g, '\u00A0$1');
  return { tete: titreEcran('Nos règles'),
    pied: bouton('onglet', 'Retour au menu', { valeur: 'accueil' }), corps };
}

// ---------- Affichage ----------

const VUES = { accueil: vueAccueil, partie: vuePartie, nouvelle: vueNouvelle, manche: vueManche, historique: vueHistorique, regles: vueRegles };
const ICONES = {
  hasard: '<path d="M3 7h3.5c2 0 3.3 1 4.3 2.7l2.4 4.6c1 1.7 2.3 2.7 4.3 2.7H21M3 17h3.5c2 0 3.3-1 4.3-2.7M13.2 9.7C14.2 8 15.5 7 17.5 7H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/>',
  echange: '<path d="M4 8.5h15M15.5 5 19 8.5 15.5 12M20 15.5H5M8.5 12 5 15.5 8.5 19"/>',
  cartes: '<rect x="4" y="6" width="9" height="13" rx="2"/><path d="M12 4.8l6 1.6a1.6 1.6 0 0 1 1.1 2L16.8 17.5"/>',
  chiffres: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M9 9h.01M12 9h.01M15 9h.01M9 13h.01M12 13h.01M15 13h.01M12 16.5h.01" stroke-width="2.4"/>',
  retour: '<path d="M14.5 5 8 12l6.5 7"/>',
  suite: '<path d="M9.5 6l5.5 6-5.5 6"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  jouer: '<path fill="currentColor" d="M9 6.5v11l8.5-5.5z"/>',
  historique: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  regles: '<path d="M5 5.5C7.5 4.5 10 5 12 6.5c2-1.5 4.5-2 7-1v13c-2.5-1-5-.5-7 1-2-1.5-4.5-2-7-1zM12 6.5v13"/>',
};

/**
 * Applique le nouvel affichage en ne touchant qu'à ce qui a changé.
 * Les boutons restent en place : pas de saut, pas de perte de position.
 */
function appliquer(ancien, nouveau) {
  const a = [...ancien.childNodes];
  const b = [...nouveau.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) ancien.append(n);
    else if (o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (o.nodeType !== Node.ELEMENT_NODE) { if (o.data !== n.data) o.data = n.data; } else {
      for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      if (o.nodeName === 'INPUT' && o !== document.activeElement) o.value = n.getAttribute('value') ?? '';
      appliquer(o, n);
      if (o.nodeName === 'SELECT') o.value = n.value;
    }
  });
  a.slice(b.length).forEach((o) => o.remove());
}

let dernier = null;
function afficher() {
  const v = VUES[vue.nom]();
  const ecran = `${vue.nom}-${v.cle ?? ''}-${vue.nom === 'partie' ? etat.courante : ''}`;
  for (const zone of ['tete', 'corps', 'pied', 'feuille']) {
    const t = document.createElement('div');
    t.innerHTML = v[zone] ?? '';
    if (ecran === dernier || (zone !== 'corps' && zone !== 'feuille')) appliquer($(zone), t);
    else $(zone).replaceChildren(...t.childNodes);
  }
  $('app').dataset.vue = vue.nom;
  $('app').inert = Boolean(v.feuille);
  // Une partie s'ouvre sur sa dernière manche ; on remonte pour voir les précédentes.
  // À faire en dernier : le bas de l'écran change la hauteur de la liste.
  if (ecran !== dernier) $('corps').scrollTop = vue.nom === 'partie' ? $('corps').scrollHeight : 0;
  dernier = ecran;
}

function aller(nom) {
  vue = { nom };
  document.querySelector('.pluie')?.remove(); // la fête reste sur l'écran de victoire
  remplacer = true;
  afficher();
}

// ---------- Actions ----------

const aucuneCarte = () => ({ compte: {}, dernier: null });

function ouvrirManche(index) {
  const p = partieVue();
  const manche = index === null ? { ...nouvelleManche(), donneur: p.donneur, cartes: etat.parCartes ? aucuneCarte() : null } : structuredClone(p.manches[index]);
  etat.brouillon = { partie: p.id, index, etape: 0, manche, depart: JSON.stringify(manche) };
  enregistrer();
  aller('manche');
}

function fermerManche() {
  etat.brouillon = null;
  enregistrer();
  aller('partie');
}

/** Toute modification des annonces remet en jeu une égalité déjà tranchée. */
function changerAnnonces(m, listes) {
  m.annonces = { listes, egalite: null };
}

function changerCouleur(m, c) {
  if (c === 'sa' || (c !== 'ta' && m.belotes[0] + m.belotes[1] > 1)) m.belotes = [0, 0];
  // Les cartes à compter ne sont pas les mêmes à la couleur, à tout atout et à sans atout.
  const genre = (x) => (x === 'ta' || x === 'sa' ? x : 'couleur');
  if (genre(c) !== genre(m.couleur)) {
    if (m.cartes) m.cartes = aucuneCarte();
    etat.brouillon.cartes = null;
  }
  m.couleur = c;
  changerAnnonces(m, m.annonces.listes.map((l) => l.filter((id) => valeurAnnonce(id, c))));
}

function choisirCamp(m, e) {
  const { equipe, points } = m.plis;
  // En mode cartes, on corrige seulement l'équipe : les cartes comptées restent.
  if (m.cartes) m.plis.equipe = e;
  else if (equipe !== e) m.plis = { equipe: e, points: points === null ? null : REGLES.totalPlis - points };
}

// Actions de la saisie : modifient la manche, puis tout est sauvegardé et réaffiché.
const SAISIE = {
  etape: (m, v) => { etat.brouillon.etape = Number(v); remplacer = true; },
  suivant: () => { etat.brouillon.etape = PLIS; remplacer = true; },
  preneur: (m, v) => {
    m.preneur = Number(v);
    if (m.cartes ? !nombreCartes(m.cartes.compte) : m.plis.points === null) m.plis.equipe = equipeDe(m.preneur);
  },
  couleur: changerCouleur,
  contrat: (m, v) => { m.contrat = Number(v) || v; m.annonceReussie = null; },
  mult: (m, v) => { m.mult = Number(v); },
  annonceReussie: (m, v) => { m.annonceReussie = v === '1'; },
  campPlis: (m, v) => { m.tousPlis = null; choisirCamp(m, Number(v)); remplacer = true; },
  chiffre: (m, v) => {
    const debut = remplacer || m.tousPlis !== null ? 0 : m.plis.points ?? 0;
    const n = debut * 10 + Number(v);
    if (n > REGLES.totalPlis) return;
    m.tousPlis = null;
    m.plis.points = n;
    remplacer = false;
  },
  effacer: (m, v) => {
    const tout = v === 'tout' || m.tousPlis !== null || m.plis.points === null || m.plis.points < 10;
    m.plis.points = tout ? null : Math.floor(m.plis.points / 10);
    m.tousPlis = null;
    remplacer = false;
  },
  // On garde les cartes déjà comptées si on change d'avis.
  comptage: (m, v) => {
    const b = etat.brouillon;
    if ((v === 'cartes') === Boolean(m.cartes)) return;
    if (m.cartes) {
      m.plis.points = m.tousPlis === null ? plisEquipe(m, m.plis.equipe) : null;
      b.cartes = m.cartes;
      m.cartes = null;
    } else {
      m.cartes = b.cartes ?? aucuneCarte();
      m.tousPlis = null;
    }
    etat.parCartes = v === 'cartes';
    remplacer = true;
  },
  compte: (m, v) => {
    const [id, n] = v.split(',');
    m.cartes.compte[id] = (m.cartes.compte[id] ?? 0) + Number(n);
    m.tousPlis = null;
  },
  effacerCartes: (m) => { m.cartes = aucuneCarte(); m.tousPlis = null; },
  dernierPli: (m, v) => { m.cartes.dernier = m.cartes.dernier === Number(v) ? null : Number(v); m.tousPlis = null; },
  tousPlis: (m, v) => { m.tousPlis = m.tousPlis === Number(v) ? null : Number(v); remplacer = true; },
  belote: (m, v) => {
    const [e, n] = v.split(',').map(Number);
    m.belotes[e] += n;
    if (m.couleur !== 'ta' && n > 0) m.belotes[1 - e] = 0; // une seule belote à la couleur
  },
  suite: (m, v) => {
    const [e, id, n] = v.split(',');
    const listes = structuredClone(m.annonces.listes);
    if (n === '1') listes[e].push(id);
    else listes[e].splice(listes[e].indexOf(id), 1);
    changerAnnonces(m, listes);
  },
  // Un même carré n'existe qu'une fois dans le jeu : il passe d'une équipe à l'autre.
  carre: (m, v) => {
    const [e, id] = v.split(',');
    const avait = m.annonces.listes[e].includes(id);
    const listes = m.annonces.listes.map((l) => l.filter((x) => x !== id));
    if (!avait) listes[e].push(id);
    changerAnnonces(m, listes);
  },
  departage: (m, v) => { m.annonces.egalite = v === '' ? null : v === 'aucune' ? v : Number(v); },
  carre8: (m) => { m.carre8 = !m.carre8; },
};

function saisir(action, valeur) {
  const { etape = 0, manche } = etat.brouillon;
  SAISIE[action](manche, valeur);
  enregistrer();
  afficher();
  const nouvelle = etat.brouillon.etape ?? 0;
  if (nouvelle !== etape) glisserPage(nouvelle > etape ? 1 : -1);
  if (action === 'mult' && manche.mult > 1) tamponner(document.querySelector(`[data-a=mult][data-v="${valeur}"]`));
}

const ACTIONS = {
  onglet: (v) => { formPartie = null; aller(v); },
  retour: () => { formPartie = null; aller('partie'); }, // depuis « Modifier la partie »
  nouvelle: () => { formPartie = null; aller('nouvelle'); },
  revanche: () => {
    const p = partieVue();
    formPartie = formulaire(p);
    aller('nouvelle');
  },
  reglages: () => {
    const p = partieVue();
    formPartie = formulaire(p, { id: p.id, donneur: p.donneur });
    aller('nouvelle');
  },
  hasard: () => {
    const origine = melanger([0, 1, 2, 3]);
    const f = formPartie;
    f.joueurs = origine.map((i) => f.joueurs[i]);
    // Le donneur et l'ordre choisis suivent les personnes, pas les équipes.
    if (f.donneur !== null) f.donneur = origine.indexOf(f.donneur);
    if (f.noms) f.ordre = alterner(f.ordre.map((j) => origine.indexOf(j)));
    afficher();
    echangerNoms(origine);
  },
  habitue: (nom) => {
    const { joueurs } = formPartie;
    const place = joueurs.findIndex((n) => n.trim().toLowerCase() === nom.toLowerCase());
    if (place >= 0) joueurs[place] = '';
    else joueurs[joueurs.findIndex((n) => !n.trim())] = nom;
    afficher();
  },
  donneur: (v) => { formPartie.donneur = v === 'hasard' ? null : Number(v); afficher(); },
  inverser: () => {
    const f = formPartie;
    f.ordre = inverser(f.ordre);
    f.noms = f.ordre.map((j) => f.joueurs[j]);
    afficher();
  },
  cible: (v) => { formPartie.cible = Number(v); afficher(); },
  commencer: () => {
    const f = formPartie;
    if (!f.cible) return;
    const joueurs = f.joueurs.map((n, i) => n.trim() || `Joueur ${i + 1}`);
    const maj = Date.now();
    const { ordre } = f;
    const ordreChoisi = f.noms !== null;
    const donneur = f.donneur ?? Math.floor(Math.random() * 4);
    if (f.id) {
      Object.assign(partie(f.id), { joueurs, cible: f.cible, donneur, ordre, ordreChoisi, maj });
    } else {
      const id = `${maj.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      etat.parties.unshift({ id, date: maj, maj, joueurs, cible: f.cible, donneur, ordre, ordreChoisi, manches: [] });
      etat.courante = id;
    }
    formPartie = null;
    enregistrer();
    aller('partie');
    if (!f.id && f.donneur === null) tirerDonneur(ordre, donneur);
  },

  ajouter: () => ouvrirManche(null),
  passe: () => {
    const p = partieVue();
    p.donneur = donneurSuivant(p.donneur, p.ordre);
    p.maj = Date.now();
    enregistrer();
    afficher();
  },
  detail: (v) => { vue.detail = Number(v); afficher(); },
  bilan: () => { vue.bilan = true; afficher(); },
  fermerBilan: () => { delete vue.bilan; delete vue.point; afficher(); },
  infos: () => { vue.infos = true; afficher(); },
  fermerInfos: () => { delete vue.infos; afficher(); },
  annoncer: () => { vue.annonces = true; afficher(); },
  fermerAnnonces: () => { delete vue.annonces; afficher(); },
  fermerDetail: () => { delete vue.detail; afficher(); },
  modifier: (v) => ouvrirManche(Number(v)),
  supprimerManche: (v) => {
    if (!confirm(`Supprimer la manche ${Number(v) + 1} ? Les totaux seront recalculés.`)) return;
    const p = partieVue();
    const [retiree] = p.manches.splice(Number(v), 1);
    // La dernière manche est annulée : c'est au même joueur de distribuer.
    if (Number(v) === p.manches.length) p.donneur = retiree.donneur ?? p.donneur;
    p.maj = Date.now();
    enregistrer();
    aller('partie');
  },
  annulerManche: () => {
    const b = etat.brouillon;
    if (JSON.stringify(b.manche) !== b.depart && !confirm('Quitter sans enregistrer cette saisie ?')) return;
    fermerManche();
  },
  carre7: () => { if (confirm('Carré de 7 : on redistribue. Fermer cette manche sans rien compter ?')) fermerManche(); },
  validerManche: () => {
    const { partie: id, index, manche } = etat.brouillon;
    if (probleme(manche)) return;
    const p = partie(id);
    const avant = etatPartie(p);
    if (manche.cartes) manche.plis.points = manche.tousPlis === null ? plisEquipe(manche, manche.plis.equipe) : null;
    if (index === null) {
      p.manches.push(manche);
      p.donneur = donneurSuivant(manche.donneur ?? p.donneur, p.ordre);
    } else p.manches[index] = manche;
    p.maj = Date.now();
    fermerManche();
    const apres = etatPartie(p);
    compterScores(avant.totaux, apres.totaux, p.cible);
    if (index === null) distribuerManche();
    if (avant.gagnant === null && apres.gagnant !== null) feterVictoire();
  },

  ouvrir: (v) => { etat.courante = v; enregistrer(); aller('partie'); },
  supprimerPartie: (v) => {
    const p = partie(v);
    if (!confirm(`Supprimer la partie ${nomEquipe(p, 0)} contre ${nomEquipe(p, 1)} ? C'est définitif.`)) return;
    etat.parties = etat.parties.filter((x) => x !== p);
    if (etat.courante === v) etat.courante = null;
    enregistrer();
    afficher();
  },
  exporter: async () => {
    const nom = `coinche-${new Date().toISOString().slice(0, 10)}.json`;
    const f = new File([exporter(etat.parties)], nom, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
  importer: () => fichier.click(),
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const { a, v } = b.dataset;
  if (SAISIE[a]) saisir(a, v);
  else ACTIONS[a]?.(v);
});

document.addEventListener('change', (e) => {
  if (e.target.dataset?.i === 'contrat') saisir('contrat', e.target.value);
});

document.addEventListener('input', (e) => {
  const { i, v } = e.target.dataset;
  if (i === 'joueur') { formPartie.joueurs[Number(v)] = e.target.value; afficher(); }
  if (i === 'cible') {
    e.target.value = e.target.value.replace(/\D/g, '');
    formPartie.cible = Number(e.target.value) || null;
    afficher();
  }
});
// Bilan : toucher ou glisser sur la courbe montre les scores de la manche.
function lireCourbe(e) {
  const c = e.target.closest?.('#courbe');
  if (!c || (e.type === 'pointermove' && !e.buttons)) return;
  const { left, width } = c.getBoundingClientRect();
  const n = Number(c.dataset.n);
  const point = Math.min(n, Math.max(0, Math.round((((e.clientX - left) / width) * 350 - 8) / 334 * n)));
  if (point !== vue.point) { vue.point = point; afficher(); }
}
document.addEventListener('pointerdown', lireCourbe);
document.addEventListener('pointermove', lireCourbe);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
  if (e.key === 'Escape' && vue.detail !== undefined) ACTIONS.fermerDetail();
  if (e.key === 'Escape' && vue.infos) ACTIONS.fermerInfos();
  if (e.key === 'Escape' && vue.bilan) ACTIONS.fermerBilan();
  if (e.key === 'Escape' && vue.annonces) ACTIONS.fermerAnnonces();
});
// Après le clavier, iOS peut laisser la page décalée : on la remet en place.
document.addEventListener('focusout', () => setTimeout(() => {
  if (!document.activeElement?.matches('input')) scrollTo(0, 0);
}, 50));

fichier.addEventListener('change', async () => {
  const f = fichier.files[0];
  fichier.value = '';
  if (!f) return;
  try {
    const { parties, nouvelles } = fusionner(etat.parties, lireExport(await f.text()));
    etat.parties = parties;
    enregistrer();
    afficher();
    alert(nouvelles ? `Import terminé, nouvelles parties : ${nouvelles}.` : 'Import terminé. Toutes ces parties étaient déjà là.');
  } catch (e) {
    alert(e.message);
  }
});

/**
 * Installée sur iPhone, l'appli s'arrête souvent un peu au-dessus du bas de l'écran, et rien
 * ne s'affiche plus bas : il ne faut donc jamais y dessiner. Cette bande éloigne déjà les
 * boutons de la barre de l'iPhone, donc la marge du bas devient inutile.
 */
function reglerBas() {
  const racine = document.documentElement.style;
  racine.removeProperty('--bas');
  if (!navigator.standalone || innerWidth > innerHeight) return;
  const bande = screen.height - $('app').offsetHeight;
  const derriereHeure = parseFloat(getComputedStyle($('app')).paddingTop) > 0;
  if (derriereHeure && bande >= 20 && bande < 100) racine.setProperty('--bas', '0px');
}

/**
 * Garde l'écran allumé tant que l'appli est affichée. Le téléphone annule la demande quand
 * on quitte l'appli, et peut la refuser avant le premier appui : on redemande dans ces cas.
 */
let ecranAllume = null;
let demandeEnCours = false;
async function garderEcranAllume() {
  if (ecranAllume || demandeEnCours || document.hidden || !navigator.wakeLock) return;
  demandeEnCours = true;
  try {
    ecranAllume = await navigator.wakeLock.request('screen');
    ecranAllume.addEventListener('release', () => { ecranAllume = null; });
  } catch { /* refusé : nouvel essai au prochain appui */ }
  demandeEnCours = false;
}
document.addEventListener('visibilitychange', garderEcranAllume);
document.addEventListener('click', garderEcranAllume);

enregistrer();
afficher();
garderEcranAllume();
reglerBas();
addEventListener('load', reglerBas);
addEventListener('resize', reglerBas);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
