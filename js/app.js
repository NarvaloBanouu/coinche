// Affichage et actions. Les règles et le calcul sont dans config.js et calcul.js.
import { ANNONCES, COULEURS, REGLES } from './config.js';
import {
  calculerManche, equipeDe, estContratTousPlis, etatPartie, nouvelleManche, plisEquipe, probleme, valeurAnnonce,
} from './calcul.js';
import { charger, exporter, fusionner, lireExport, sauver } from './stockage.js';

const ecran = document.getElementById('ecran');
const onglets = document.getElementById('onglets');
const fichier = document.getElementById('fichier');

const etat = charger();
// Écran affiché : partie, nouvelle, manche, historique ou regles.
let vue = { nom: etat.brouillon ? 'manche' : 'partie' };
let formPartie = null; // saisie de « Nouvelle partie »

// ---------- Outils ----------

const h = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const partie = (id) => etat.parties.find((p) => p.id === id);
const partieVue = () => partie(vue.id ?? etat.courante);
const nomEquipe = (p, e) => `${p.joueurs[e * 2]} & ${p.joueurs[e * 2 + 1]}`;
const dateCourte = (t) =>
  new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

function enregistrer() {
  if (!sauver(etat)) alert("La sauvegarde a échoué : le stockage du téléphone est peut-être plein. Exporte tes parties depuis l'historique.");
}

function aller(nom, reste = {}) {
  vue = { nom, ...reste };
  afficher();
  scrollTo(0, 0);
}

const bouton = (action, texte, { valeur = '', actif, classe = '', label, off } = {}) =>
  `<button type="button" data-a="${action}" data-v="${h(valeur)}" class="${classe}"`
  + (actif === undefined ? '' : ` aria-pressed="${actif}"`)
  + (label ? ` aria-label="${h(label)}"` : '')
  + `${off ? ' disabled' : ''}>${texte}</button>`;

const signe = (c) => `<span class="signe${COULEURS[c].rouge ? ' rouge' : ''}">${COULEURS[c].signe}</span>`;
const nomContrat = (c) => (c === 'capot' ? 'Capot' : c === 'generale' ? 'Générale' : c);
const nomMult = (m) => (m === 1 ? '' : m === REGLES.coinche ? 'coinché' : 'surcoinché');

// ---------- Écran : partie en cours ----------

function vuePartie() {
  const p = partieVue();
  if (!p) return vueNouvelle();
  const { resultats, totaux, gagnant, egalite } = etatPartie(p);
  const tete = gagnant ?? (totaux[0] === totaux[1] ? null : totaux[0] > totaux[1] ? 0 : 1);

  const equipe = (e) => `
    <div class="equipe e${e}${tete === e ? ' tete' : ''}">
      <div class="noms">${h(p.joueurs[e * 2])}<br>${h(p.joueurs[e * 2 + 1])}</div>
      <div class="total">${totaux[e]}</div>
      <div class="jauge"><i style="width:${Math.min(100, (totaux[e] / p.cible) * 100)}%"></i></div>
    </div>`;

  const lignes = p.manches.map((m, i) => {
    const r = resultats[i];
    return `<li><button type="button" data-a="modifier" data-v="${i}">
      <span class="num">${i + 1}</span>
      <span class="quoi"><b>${h(p.joueurs[m.preneur])} · ${nomContrat(m.contrat)} ${signe(m.couleur)}</b>
        ${m.mult > 1 ? `<em>${nomMult(m.mult)}</em>` : ''}
        <small class="${r.reussi ? 'ok' : 'ko'}">${h(r.raison)}</small></span>
      <span class="pts e0">${r.points[0]}</span><span class="pts e1">${r.points[1]}</span>
    </button></li>`;
  }).reverse().join('');

  let annonce = '';
  if (gagnant !== null) {
    annonce = `<section class="victoire"><p>Partie gagnée</p><h2>${h(nomEquipe(p, gagnant))}</h2>
      <p>${totaux[gagnant]} à ${totaux[1 - gagnant]}</p>${bouton('revanche', 'Rejouer', { classe: 'principal' })}</section>`;
  } else if (egalite) {
    annonce = '<p class="note">Égalité au-dessus du score cible : on joue une manche de plus.</p>';
  }

  return `
    <header><h1>Partie en ${p.cible}</h1>${bouton('reglages', 'Modifier', { classe: 'lien' })}</header>
    ${aideInstallation()}
    <section class="scores">${equipe(0)}${equipe(1)}</section>
    ${annonce}
    ${p.manches.length
    ? `<h2 class="titre">Manches</h2><ol class="manches">${lignes}</ol><p class="aide">Touche une manche pour la modifier ou la supprimer.</p>`
    : '<p class="vide">Aucune manche pour l’instant. Ajoute la première quand vous avez fini de jouer.</p>'}
    ${gagnant === null ? `<div class="pied">${bouton('ajouter', 'Ajouter une manche', { classe: 'principal' })}</div>` : ''}`;
}

function aideInstallation() {
  const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (installee || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return '';
  return `<p class="note"><b>Installe l’appli avant de commencer une partie.</b> Dans Safari : Partager (ou ⋯ puis Partager),
    puis « Sur l’écran d’accueil ». Ouvre-la ensuite depuis son icône : les parties commencées ici ne suivent pas.</p>`;
}

// ---------- Écran : nouvelle partie (et réglages d'une partie) ----------

function vueNouvelle() {
  formPartie ??= {
    joueurs: [...(etat.parties[0]?.joueurs ?? ['', '', '', ''])],
    cible: etat.parties[0]?.cible ?? REGLES.scoresCibles[0],
  };
  const f = formPartie;
  const champ = (j) => `<input type="text" data-i="joueur" data-v="${j}" value="${h(f.joueurs[j])}" maxlength="20"
    placeholder="Joueur ${j + 1}" aria-label="Joueur ${j + 1}" autocomplete="off" autocapitalize="words" enterkeyhint="done">`;
  return `
    <header><h1>${f.id ? 'Modifier la partie' : 'Nouvelle partie'}</h1>
      ${f.id || partie(etat.courante) ? bouton('retour', 'Annuler', { classe: 'lien' }) : ''}</header>
    ${aideInstallation()}
    <fieldset class="e0"><legend>Équipe 1</legend><div class="duo">${champ(0)}${champ(1)}</div></fieldset>
    <fieldset class="e1"><legend>Équipe 2</legend><div class="duo">${champ(2)}${champ(3)}</div></fieldset>
    <fieldset><legend>Score de fin de partie</legend>
      <div class="grille n3">${REGLES.scoresCibles.map((s) => bouton('cible', s, { valeur: s, actif: f.cible === s })).join('')}</div>
      <label class="libre">Autre score <input type="text" inputmode="numeric" data-i="cible" maxlength="5"
        value="${REGLES.scoresCibles.includes(f.cible) ? '' : h(f.cible ?? '')}" placeholder="1500"></label>
    </fieldset>
    <div class="pied">${bouton('commencer', f.id ? 'Enregistrer' : 'Commencer', { classe: 'principal', off: !f.cible })}</div>`;
}

// ---------- Écran : ajouter ou modifier une manche ----------

function vueManche() {
  const b = etat.brouillon;
  const p = partie(b.partie);
  const m = b.manche;
  const tousPlis = estContratTousPlis(m.contrat);
  const nouvelle = b.index === null;
  const groupe = (titre, corps) => `<fieldset><legend>${titre}</legend>${corps}</fieldset>`;
  const parEquipe = (f) => `<div class="duo">${f(0)}${f(1)}</div>`;

  // Un bouton par contrat courant, puis une liste à dérouler pour les plus hauts.
  const { contratMin, contratMax, contratPas } = REGLES;
  const contrats = [];
  for (let c = contratMin; c <= contratMax; c += contratPas) contrats.push(c);
  const courants = contrats.filter((c) => c <= DERNIER_BOUTON);
  const hauts = contrats.filter((c) => c > DERNIER_BOUTON);
  const haut = hauts.includes(m.contrat);

  const blocs = [
    groupe('Preneur', `<div class="grille n2">${[0, 2, 1, 3].map((j) =>
      bouton('preneur', h(p.joueurs[j]), { valeur: j, actif: m.preneur === j, classe: `e${equipeDe(j)}` })).join('')}</div>`),

    groupe('Couleur', `<div class="grille n6">${Object.entries(COULEURS).map(([id, c]) =>
      bouton('couleur', signe(id), { valeur: id, actif: m.couleur === id, label: c.nom })).join('')}</div>`),

    groupe('Contrat', `<div class="grille n5">${courants.map((c) =>
      bouton('contrat', c, { valeur: c, actif: m.contrat === c })).join('')}
        <select data-i="contrat" class="${haut ? 'choisi' : ''}" aria-label="Contrat au-dessus de ${DERNIER_BOUTON}">
          <option value="" ${haut ? '' : 'selected'} disabled>+ de ${DERNIER_BOUTON}</option>
          ${hauts.map((c) => `<option ${m.contrat === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select></div>
      <div class="grille n2">
        ${bouton('contrat', 'Capot', { valeur: 'capot', actif: m.contrat === 'capot' })}
        ${bouton('contrat', 'Générale', { valeur: 'generale', actif: m.contrat === 'generale' })}
      </div>`),

    groupe('Coinche', `<div class="grille n3">${[[1, 'Non'], [REGLES.coinche, 'Coinché'], [REGLES.surcoinche, 'Surcoinché']]
      .map(([v, t]) => bouton('mult', t, { valeur: v, actif: m.mult === v })).join('')}</div>`),
  ];

  if (tousPlis) {
    const capot = m.contrat === 'capot';
    const choix = capot
      ? [[1, 'Réussi<small>8 plis pour le preneur</small>'], [0, 'Chuté<small>au moins 1 pli perdu</small>']]
      : [[1, 'Réussie<small>8 plis à lui tout seul</small>'], [0, 'Chutée<small>tous les autres cas</small>']];
    blocs.push(groupe(capot ? 'Résultat du capot' : 'Résultat de la générale', `<div class="grille n2">${choix.map(([v, t]) =>
      bouton('annonceReussie', t, { valeur: v, actif: m.annonceReussie === Boolean(v) })).join('')}</div>`));
  } else {
    blocs.push(groupe('Points aux plis', `
      ${m.couleur === 'ta' && m.tousPlis === null ? `<div class="grille n2">${[REGLES.totalPlisToutAtout, REGLES.totalPlis]
    .map((t) => bouton('base', `Sur ${t}`, { valeur: t, actif: m.plis.base === t })).join('')}</div>` : ''}
      ${parEquipe((e) => `<label class="plis e${e}"><span>${h(nomEquipe(p, e))}</span>
        <input type="text" inputmode="numeric" maxlength="3" data-i="plis" data-v="${e}" value="${valeurPlis(m, e)}"
          placeholder="–" autocomplete="off" ${m.tousPlis !== null ? 'disabled' : ''}>
        <small data-conv="${e}">${conversion(m, e)}</small></label>`)}
      ${parEquipe((e) => bouton('tousPlis', 'Tous les plis', {
    valeur: e, actif: m.tousPlis === e, classe: `e${e}`, label: `${nomEquipe(p, e)} : tous les plis`,
  }))}`));
  }

  if (m.couleur !== 'sa') {
    blocs.push(groupe('Belote', m.couleur === 'ta'
      ? parEquipe((e) => `<div class="compteur e${e}">
          ${bouton('beloteTA', '−', { valeur: `${e},-1`, off: !m.belotes[e], label: `Belote en moins, ${nomEquipe(p, e)}` })}
          <output>${m.belotes[e]}</output>
          ${bouton('beloteTA', '+', { valeur: `${e},1`, off: m.belotes[0] + m.belotes[1] >= 4, label: `Belote en plus, ${nomEquipe(p, e)}` })}
        </div>`)
      : choixEquipe('belote', p, m.belotes[0] ? 0 : m.belotes[1] ? 1 : null)));
  }

  blocs.push(groupe('Annonces', choixEquipe('annonceEquipe', p, m.annonces.equipe, m.carre8) + choixAnnonces(m, nouvelle)));

  return `
    <header><h1>${nouvelle ? `Manche ${p.manches.length + 1}` : `Modifier la manche ${b.index + 1}`}</h1>
      ${bouton('annulerManche', 'Annuler', { classe: 'lien' })}</header>
    ${blocs.join('')}
    ${nouvelle ? '' : bouton('supprimerManche', 'Supprimer cette manche', { classe: 'danger' })}
    <div class="pied resultat" id="resultat">${resultat()}</div>`;
}

/** Équipe 1, aucune ou équipe 2 : le même choix pour la belote et les annonces. */
function choixEquipe(action, p, choisie, sansAucune = false) {
  const eq = (e) => bouton(action, `${h(p.joueurs[e * 2])}<br>${h(p.joueurs[e * 2 + 1])}`,
    { valeur: e, actif: choisie === e, classe: `e${e}`, label: nomEquipe(p, e) });
  return `<div class="grille n3 equipes">${eq(0)}${bouton(action, 'Aucune', { actif: choisie === null && !sansAucune })}${eq(1)}</div>`;
}

const DERNIER_BOUTON = 200;
const SUITES = ['tierce', 'cinquante', 'cent'];
const CARRES = { carreValets: 'Valets', carre9: '9', carreAs: 'As', carre10: '10', carreRois: 'Rois', carreDames: 'Dames' };
const MAX_SUITES = 4;

function choixAnnonces(m, nouvelle) {
  const { equipe, liste } = m.annonces;
  if (equipe === null && !m.carre8) return '';
  const nombre = (id) => liste.filter((x) => x === id).length;
  const total = m.carre8 ? 0 : liste.reduce((s, id) => s + valeurAnnonce(id, m.couleur), 0);
  const suites = SUITES.map((id) => {
    const { nom } = ANNONCES[id];
    const n = nombre(id);
    return `<div class="suite${n ? ' choisi' : ''}"><span>${nom} <small>${valeurAnnonce(id, m.couleur)}</small></span>
      ${bouton('suite', '−', { valeur: `${id},-1`, off: !n || m.carre8, label: `${nom} en moins` })}
      <output>${n}</output>
      ${bouton('suite', '+', { valeur: `${id},1`, off: n >= MAX_SUITES || m.carre8, label: `${nom} en plus` })}</div>`;
  }).join('');
  const carres = Object.entries(CARRES).map(([id, nom]) => {
    const points = valeurAnnonce(id, m.couleur);
    return bouton('carre', `${nom}<small>${points}</small>`,
      { valeur: id, actif: nombre(id) > 0, off: !points || m.carre8, label: `${ANNONCES[id].nom}, ${points} points` });
  }).join('');
  return `<div class="annonces e${equipe}">
    <h3>Suites</h3>${suites}
    <h3>Carrés</h3><div class="grille n4">${carres}
      ${bouton('carre8', '8<small>annule</small>', { actif: m.carre8, label: 'Carré de 8, annule les annonces' })}
      ${bouton('carre7', '7<small>redonne</small>', { off: !nouvelle, label: 'Carré de 7, on redistribue' })}</div>
    <p class="bilan">${m.carre8 ? 'Carré de 8 : aucune annonce ne compte' : `Total des annonces : <b>${total}</b>`}</p></div>`;
}

function valeurPlis(m, e) {
  if (m.tousPlis !== null) return plisEquipe(m, e);
  const { equipe, points, base } = m.plis;
  if (points === null) return '';
  return equipe === e ? points : Math.max(0, base - points);
}

const conversion = (m, e) =>
  (m.tousPlis === null && m.plis.base !== REGLES.totalPlis && m.plis.points !== null && m.plis.points <= m.plis.base
    ? `= ${plisEquipe(m, e)} sur ${REGLES.totalPlis}` : '');

function resultat() {
  const { manche: m, partie: id } = etat.brouillon;
  const p = partie(id);
  const manque = probleme(m);
  const r = manque ? null : calculerManche(m);
  const colonne = (e) => `<div class="e${e}"><small>${h(nomEquipe(p, e))}</small><b>${r.points[e]}</b>
    ${r.detail[e].map((l) => `<span>${h(l.nom)} : ${l.points}</span>`).join('')}</div>`;
  return `
    ${r ? `<p class="raison ${r.reussi ? 'ok' : 'ko'}">${h(r.raison)}</p><div class="duo points">${colonne(0)}${colonne(1)}</div>`
    : `<p class="raison">${h(manque)}</p>`}
    ${bouton('validerManche', 'Enregistrer la manche', { classe: 'principal', off: !r })}`;
}

// ---------- Écran : historique ----------

function vueHistorique() {
  const lignes = etat.parties.map((p) => {
    const { totaux, gagnant } = etatPartie(p);
    const eq = (e) => `<span class="${gagnant === e ? 'gagne' : ''}">${h(nomEquipe(p, e))}<b>${totaux[e]}</b></span>`;
    return `<li><button type="button" data-a="ouvrir" data-v="${h(p.id)}">
      <small>${h(dateCourte(p.date))} · en ${p.cible} · ${gagnant === null ? 'en cours' : 'terminée'}</small>${eq(0)}${eq(1)}</button>
      ${bouton('supprimerPartie', '✕', { valeur: p.id, classe: 'croix', label: `Supprimer la partie ${nomEquipe(p, 0)} contre ${nomEquipe(p, 1)}` })}</li>`;
  }).join('');
  return `
    <header><h1>Historique</h1>${bouton('nouvelle', 'Nouvelle partie', { classe: 'lien' })}</header>
    ${lignes ? `<ul class="parties">${lignes}</ul>` : '<p class="vide">Tes parties apparaîtront ici.</p>'}
    <h2 class="titre">Changer de téléphone</h2>
    <p class="aide">Exporte tes parties dans un fichier, envoie-le sur le nouveau téléphone, puis importe-le ici.</p>
    <div class="grille n2">${bouton('exporter', 'Exporter', { off: !lignes })}${bouton('importer', 'Importer')}</div>`;
}

// ---------- Écran : règles ----------

function vueRegles() {
  const R = REGLES;
  const table = Object.values(ANNONCES).map((a) =>
    `<tr><th>${a.nom}</th><td>${a.points}</td><td>${a.sansAtout}</td></tr>`).join('');
  return `
    <header><h1>Nos règles</h1></header>
    <article class="regles">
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
        <li><b>Tous les plis, sans l’avoir annoncé</b> : ${R.baseCapot} au lieu de ${R.basePlis}. Mais pour le contrat, les plis comptent ${R.capotSurprisePourContrat}.</li>
        <li><b>Capot annoncé</b> : ${R.capotAnnonce}. <b>Générale</b> (un seul joueur fait les 8 plis) : ${R.generaleAnnoncee}. S’il rate, le preneur perd aussi sa belote.</li>
      </ul>
      <h2>Annonces</h2>
      <p>Seule l’équipe qui a la plus forte annonce marque, et elle marque toutes les siennes. À égalité : la carte la plus haute, puis l’atout.</p>
      <table><thead><tr><th></th><td>Atout, TA</td><td>Sans atout</td></tr></thead><tbody>${table}
        <tr><th>Belote</th><td>${R.belote}</td><td>–</td></tr></tbody></table>
      <ul>
        <li>À tout atout : une belote possible par couleur, 4 au maximum.</li>
        <li><b>Carré de 8</b> : annule toutes les annonces, pas la belote.</li>
        <li><b>Carré de 7</b> : on redistribue.</li>
      </ul>
      <h2>Fin de partie</h2>
      <p>On finit la manche. L’équipe la plus haute au-dessus du score cible gagne. À égalité, on joue une manche de plus.</p>
    </article>`.replace(/ ([:;?!»])/g, '\u00A0$1');
}

// ---------- Affichage ----------

const VUES = { partie: vuePartie, nouvelle: vueNouvelle, manche: vueManche, historique: vueHistorique, regles: vueRegles };

function afficher() {
  ecran.innerHTML = VUES[vue.nom]();
  const enSaisie = vue.nom === 'manche';
  onglets.hidden = enSaisie;
  document.body.classList.toggle('saisie', enSaisie);
  if (enSaisie) return;
  const actif = vue.nom === 'nouvelle' ? 'partie' : vue.nom;
  onglets.innerHTML = [['partie', 'Partie'], ['historique', 'Historique'], ['regles', 'Règles']].map(([v, t]) =>
    `<button type="button" data-a="onglet" data-v="${v}"${actif === v ? ' aria-current="page"' : ''}>${t}</button>`).join('');
}

// ---------- Actions ----------

function ouvrirManche(index) {
  const p = partieVue();
  etat.courante = p.id;
  const manche = index === null ? nouvelleManche() : structuredClone(p.manches[index]);
  etat.brouillon = { partie: p.id, index, manche, depart: JSON.stringify(manche) };
  enregistrer();
  aller('manche');
}

function fermerManche() {
  etat.brouillon = null;
  enregistrer();
  aller('partie');
}

function changerCouleur(m, c) {
  const { totalPlis, totalPlisToutAtout } = REGLES;
  if ((c === 'ta') !== (m.couleur === 'ta')) {
    if (c === 'ta' && m.plis.points === null) m.plis.base = totalPlisToutAtout;
    if (c !== 'ta' && m.plis.base !== totalPlis) m.plis = { equipe: 0, points: null, base: totalPlis };
    if (c !== 'ta' && m.belotes[0] + m.belotes[1] > 1) m.belotes = [0, 0];
  }
  if (c === 'sa') m.belotes = [0, 0];
  m.couleur = c;
  m.annonces.liste = m.annonces.liste.filter((id) => valeurAnnonce(id, c));
}

// Actions du formulaire de manche : modifient la manche, puis tout est sauvegardé et réaffiché.
const SAISIE = {
  preneur: (m, v) => { m.preneur = Number(v); },
  couleur: changerCouleur,
  contrat: (m, v) => { m.contrat = Number(v) || v; m.annonceReussie = null; },
  mult: (m, v) => { m.mult = Number(v); },
  annonceReussie: (m, v) => { m.annonceReussie = v === '1'; },
  base: (m, v) => { m.plis = { ...m.plis, points: null, base: Number(v) }; },
  tousPlis: (m, v) => { m.tousPlis = m.tousPlis === Number(v) ? null : Number(v); },
  belote: (m, v) => { m.belotes = [0, 1].map((e) => (v === String(e) ? 1 : 0)); },
  beloteTA: (m, v) => { const [e, n] = v.split(',').map(Number); m.belotes[e] += n; },
  annonceEquipe: (m, v) => {
    if (v === '') { m.annonces = { equipe: null, liste: [] }; m.carre8 = false; } else m.annonces.equipe = Number(v);
  },
  suite: (m, v) => {
    const [id, n] = v.split(',');
    if (n === '1') m.annonces.liste.push(id);
    else m.annonces.liste.splice(m.annonces.liste.indexOf(id), 1);
  },
  // Un même carré n'existe qu'une fois dans le jeu.
  carre: (m, v) => {
    const { liste } = m.annonces;
    m.annonces.liste = liste.includes(v) ? liste.filter((id) => id !== v) : [...liste, v];
  },
  carre8: (m) => { m.carre8 = !m.carre8; },
};

const ACTIONS = {
  onglet: (v) => { formPartie = null; aller(v); },
  retour: () => { formPartie = null; aller('partie'); },
  nouvelle: () => { formPartie = null; aller('nouvelle'); },
  revanche: () => {
    const p = partieVue();
    formPartie = { joueurs: [...p.joueurs], cible: p.cible };
    aller('nouvelle');
  },
  reglages: () => {
    const p = partieVue();
    formPartie = { id: p.id, joueurs: [...p.joueurs], cible: p.cible };
    aller('nouvelle');
  },
  cible: (v) => { formPartie.cible = Number(v); afficher(); },
  commencer: () => {
    const f = formPartie;
    if (!f.cible) return;
    const joueurs = f.joueurs.map((n, i) => n.trim() || `Joueur ${i + 1}`);
    const maj = Date.now();
    if (f.id) {
      Object.assign(partie(f.id), { joueurs, cible: f.cible, maj });
      etat.courante = f.id;
    } else {
      const id = `${maj.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      etat.parties.unshift({ id, date: maj, maj, joueurs, cible: f.cible, manches: [] });
      etat.courante = id;
    }
    formPartie = null;
    enregistrer();
    aller('partie');
  },

  ajouter: () => ouvrirManche(null),
  modifier: (v) => ouvrirManche(Number(v)),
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
    if (index === null) p.manches.push(manche);
    else p.manches[index] = manche;
    p.maj = Date.now();
    fermerManche();
  },
  supprimerManche: () => {
    const { partie: id, index } = etat.brouillon;
    if (!confirm(`Supprimer la manche ${index + 1} ? Les totaux seront recalculés.`)) return;
    const p = partie(id);
    p.manches.splice(index, 1);
    p.maj = Date.now();
    fermerManche();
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
  if (SAISIE[a]) {
    SAISIE[a](etat.brouillon.manche, v);
    enregistrer();
    afficher();
    // Garde la position de VoiceOver après le réaffichage.
    ecran.querySelector(`[data-a="${a}"][data-v="${v}"]`)?.focus({ preventScroll: true });
  } else ACTIONS[a]?.(v);
});

// Saisie au clavier : on ne réaffiche que le nécessaire, pour garder le clavier ouvert.
document.addEventListener('input', (e) => {
  const { i, v } = e.target.dataset;
  if (i === 'joueur') formPartie.joueurs[Number(v)] = e.target.value;
  if (i === 'cible') {
    e.target.value = e.target.value.replace(/\D/g, '');
    formPartie.cible = Number(e.target.value) || null;
    ecran.querySelectorAll('[data-a=cible]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.v) === formPartie.cible));
    ecran.querySelector('[data-a=commencer]').disabled = !formPartie.cible;
  }
  if (i === 'plis') {
    const m = etat.brouillon.manche;
    e.target.value = e.target.value.replace(/\D/g, '');
    m.plis.equipe = Number(v);
    m.plis.points = e.target.value === '' ? null : Number(e.target.value);
    ecran.querySelector(`[data-i=plis][data-v="${1 - v}"]`).value = valeurPlis(m, 1 - v);
    ecran.querySelectorAll('[data-conv]').forEach((s) => { s.textContent = conversion(m, Number(s.dataset.conv)); });
    document.getElementById('resultat').innerHTML = resultat();
    enregistrer();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset?.i !== 'contrat') return;
  SAISIE.contrat(etat.brouillon.manche, e.target.value);
  enregistrer();
  afficher();
});
document.addEventListener('focusin', (e) => { if (e.target.dataset?.i === 'plis') e.target.select(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });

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

afficher();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
