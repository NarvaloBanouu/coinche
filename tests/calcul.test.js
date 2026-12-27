import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alterner, arrondi, bilanPartie, calculer, calculerManche, cartesACompter, convertir258, donneurSuivant, equipeAnnonces, equipeDe, etatPartie, inverser, melanger, nouvelleManche, joueursHabituels, objectifPlis, ordreDesNoms, ordreValable, plisEquipe, probleme,
} from '../js/calcul.js';
import { CARTES, DERNIER_PLI } from '../js/config.js';
import { charger, lireExport } from '../js/stockage.js';

// Les 20 tests du cahier des charges, section 9.
const TOUS_P = { tous: 'preneur' };
const TOUS_D = { tous: 'defense' };
const cas = [
  [1, 90, 95, {}, true, 190, 70],
  [2, 100, 82, { beloteP: 20 }, true, 200, 80],
  [3, 90, 75, { beloteP: 20 }, false, 20, 250],
  [4, 200, 90, { annoncesP: 200 }, true, 490, 70],
  [5, 200, 81, { annoncesP: 200 }, false, 0, 560],
  [6, 80, 85, { beloteD: 20 }, true, 170, 100],
  [7, 90, 100, { annoncesD: 50 }, true, 190, 110],
  [8, 90, 89, {}, false, 0, 250],
  [9, 80, 86, {}, true, 170, 80],
  [10, 110, 85, { beloteP: 20 }, false, 20, 270],
  [11, 100, 100, { mult: 2 }, true, 520, 0],
  [12, 100, 90, { mult: 2 }, false, 0, 520],
  [13, 100, 100, { mult: 4 }, true, 1040, 0],
  [14, 100, 100, { mult: 2, beloteD: 20, annoncesD: 50 }, true, 570, 20],
  [15, 100, 162, TOUS_P, true, 350, 0],
  [16, 90, 0, TOUS_D, false, 0, 340],
  [17, 'capot', 162, TOUS_P, true, 500, 0],
  [18, 'capot', 140, {}, false, 0, 500],
  [19, 110, 85, { beloteP: 40, beloteD: 20 }, true, 240, 100],
  [20, 'capot', 140, { beloteP: 20 }, false, 0, 500],
];
for (const [n, contrat, plis, extra, reussi, P, D] of cas) {
  test(`cahier des charges n° ${n}`, () => {
    const r = calculer({ contrat, plis, ...extra });
    assert.deepEqual([r.reussi, r.preneur, r.defense], [reussi, P, D]);
  });
}

test('conversion à tout atout', () => {
  assert.equal(convertir258(129), 81);
  assert.equal(convertir258(130), 82);
  assert.equal(convertir258(258), 162);
  // Saisir les points d'une équipe ou de l'autre donne le même résultat.
  for (let x = 0; x <= 258; x++) assert.equal(convertir258(x) + convertir258(258 - x), 162);
});

test('arrondi à la dizaine', () => {
  assert.deepEqual([84, 85, 86, 76, 0, 162].map(arrondi), [80, 90, 90, 80, 0, 160]);
});

test('raisons en clair', () => {
  assert.equal(calculer({ contrat: 90, plis: 75 }).raison, 'Chuté : 75 aux plis, il en faut 82');
  assert.equal(calculer({ contrat: 110, plis: 85, beloteP: 20 }).raison, 'Chuté : 105 pour un contrat de 110');
});

test('capot non annoncé : le contrat se vérifie sur 250', () => {
  const r = calculer({ contrat: 220, tous: 'preneur' });
  assert.deepEqual([r.reussi, r.preneur, r.defense], [true, 470, 0]);
  assert.equal(r.raison, 'Réussi : tous les plis, 250 pour un contrat de 220');
  assert.equal(calculer({ contrat: 250, tous: 'preneur' }).reussi, true);
  assert.equal(calculer({ contrat: 260, tous: 'preneur' }).reussi, false);
  assert.equal(calculer({ contrat: 260, tous: 'preneur', beloteP: 20 }).reussi, true);
});

test('capot non annoncé et coinché : (250 + contrat) × 2', () => {
  assert.equal(calculer({ contrat: 100, tous: 'preneur', mult: 2 }).preneur, 700);
});

test('capot coinché et surcoinché', () => {
  assert.equal(calculer({ contrat: 'capot', tous: 'preneur', mult: 2 }).preneur, 1000);
  assert.equal(calculer({ contrat: 'capot', mult: 4 }).defense, 2000);
});

test('les 8 plis du preneur prennent les annonces de la défense, pas sa belote', () => {
  const jouer = (plus) => {
    const m = { ...nouvelleManche(), preneur: 0, couleur: 'coeur', contrat: 100, ...plus };
    m.annonces.listes[1].push('cinquante', 'tierce');
    m.belotes[1] = 1;
    return calculerManche(m).points;
  };
  assert.deepEqual(jouer({ contrat: 'capot', annonceReussie: true }), [570, 20]);
  assert.deepEqual(jouer({ contrat: 'generale', annonceReussie: true }), [1070, 20]);
  assert.deepEqual(jouer({ tousPlis: 0 }), [250 + 100 + 70, 20]);
  assert.deepEqual(jouer({ contrat: 'capot', annonceReussie: true, mult: 2 }), [1070, 20]);
  // Capot raté, ou contrat réussi sans les 8 plis : la défense garde ses annonces.
  assert.deepEqual(jouer({ contrat: 'capot', annonceReussie: false }), [0, 590]);
  assert.deepEqual(jouer({ plis: { equipe: 0, points: 122 } }), [220, 130]);
});

test('générale : 1000, et un capot à deux ne suffit pas', () => {
  const ok = calculer({ contrat: 'generale', tous: 'preneur', seul: true, beloteP: 20 });
  assert.deepEqual([ok.reussi, ok.preneur, ok.defense], [true, 1020, 0]);
  const ko = calculer({ contrat: 'generale', tous: 'preneur', beloteP: 20, annoncesP: 50, mult: 2 });
  assert.deepEqual([ko.reussi, ko.preneur, ko.defense], [false, 0, 2050]);
});

const manche = (extra) => ({
  ...nouvelleManche(), preneur: 0, couleur: 'coeur', contrat: 90,
  plis: { equipe: 0, points: 95 }, ...extra,
});

test('manche saisie par équipe, preneur dans l’une ou l’autre', () => {
  assert.deepEqual(calculerManche(manche()).points, [190, 70]);
  const autre = manche({ preneur: 3, plis: { equipe: 0, points: 67 } });
  assert.deepEqual(calculerManche(autre).points, [70, 190]);
});

test('annonces à sans atout : as 200, 10 = 150, 9 = 0', () => {
  const avec = (id, couleur) =>
    calculerManche(manche({ couleur, annonces: { listes: [[id], []], egalite: null } })).points[0] - 190;
  assert.deepEqual(['carreAs', 'carre10', 'carreValets', 'carre9'].map((i) => avec(i, 'sa')), [200, 150, 100, 0]);
  assert.deepEqual(['carreAs', 'carre10', 'carreValets', 'carre9'].map((i) => avec(i, 'ta')), [100, 100, 200, 150]);
});

test('carré de 8 : annonces annulées, belote gardée', () => {
  const m = manche({ carre8: true, belotes: [1, 0], annonces: { listes: [['cent'], []], egalite: null } });
  assert.deepEqual(calculerManche(m).points, [210, 70]);
});

test('pas de belote à sans atout', () => {
  assert.deepEqual(calculerManche(manche({ couleur: 'sa', belotes: [1, 0] })).points, [190, 70]);
});

test('valeur des cartes : le total fait 162 à chaque contrat', () => {
  const somme = (v) => Object.values(v).reduce((s, n) => s + n, 0);
  assert.equal(somme(CARTES.atout) + 3 * somme(CARTES.autres) + DERNIER_PLI, 162);
  assert.equal(4 * somme(CARTES.ta) + DERNIER_PLI, 162);
  assert.equal(4 * somme(CARTES.sa) + DERNIER_PLI, 162);
});

test('anciennes manches saisies sur 258 : converties sans changer le score', () => {
  const m = manche({ couleur: 'ta', contrat: 80, plis: { equipe: 1, points: 128, base: 258 } });
  const p = { id: 'a', date: 1, cible: 1000, joueurs: ['A', 'B', 'C', 'D'], manches: [m] };
  const lue = lireExport(JSON.stringify({ appli: 'coinche', version: 1, parties: [p] }))[0].manches[0];
  assert.deepEqual(lue.plis, { equipe: 1, points: 80 });
  assert.equal(calculerManche(lue).raison, 'Réussi : 82 pour un contrat de 80');
  globalThis.localStorage = { getItem: () => JSON.stringify({ parties: [p], courante: 'a', brouillon: { partie: 'a', index: null, manche: m } }) };
  const etat = charger();
  assert.deepEqual([etat.parties[0].manches[0].plis, etat.brouillon.manche.plis], [lue.plis, lue.plis]);
});

test('annonces des deux équipes : seule la plus forte marque', () => {
  const qui = (a, b, extra = {}) =>
    equipeAnnonces(manche({ annonces: { listes: [a, b], egalite: null }, ...extra }));
  assert.equal(qui([], []), null);
  assert.equal(qui(['tierce'], []), 0);
  assert.equal(qui(['tierce', 'tierce', 'tierce'], ['cinquante']), 1); // la meilleure, pas le total
  assert.equal(qui(['cent'], ['carreDames']), 1); // un carré de 100 bat un cent
  assert.equal(qui(['carreAs'], ['carre10']), 0); // même valeur, carte plus haute
  assert.equal(qui(['carreAs'], ['carreValets']), 1);
  assert.equal(qui(['carreAs'], ['carreValets'], { couleur: 'sa' }), 0);
  assert.equal(qui(['carre9'], ['tierce'], { couleur: 'sa' }), 1); // le carré de 9 ne vaut rien
  assert.equal(qui(['cent'], ['tierce'], { carre8: true }), null);
  const m = manche({ annonces: { listes: [['tierce', 'tierce'], ['cinquante', 'tierce']], egalite: null } });
  assert.deepEqual(calculerManche(m).points, [190, 140]); // 70 + 50 + 20
});

test('suites à égalité : les joueurs tranchent', () => {
  const m = (egalite) => manche({ annonces: { listes: [['tierce'], ['tierce']], egalite } });
  assert.match(probleme(m(null)), /égalité/);
  assert.deepEqual([0, 1, 'aucune'].map((x) => calculerManche(m(x)).points), [[210, 70], [190, 90], [190, 70]]);
});

test('anciennes annonces : reprises pour la bonne équipe', () => {
  const m = manche({ annonces: { equipe: 1, liste: ['cinquante'] } });
  const p = { id: 'a', date: 1, cible: 1000, joueurs: ['A', 'B', 'C', 'D'], manches: [m] };
  const lue = lireExport(JSON.stringify({ appli: 'coinche', version: 1, parties: [p] }))[0].manches[0];
  assert.deepEqual(lue.annonces, { listes: [[], ['cinquante']], egalite: null });
  assert.deepEqual(calculerManche(lue).points, [190, 120]);
  globalThis.localStorage = { getItem: () => JSON.stringify({ parties: [p], courante: 'a', brouillon: { partie: 'a', index: null, manche: m } }) };
  assert.deepEqual(charger().brouillon.manche.annonces, lue.annonces);
});

test('contrôle de la saisie', () => {
  assert.equal(probleme(nouvelleManche()), 'Choisis le preneur');
  assert.equal(probleme(manche()), null);
  assert.match(probleme(manche({ plis: { equipe: 0, points: 163 } })), /Maximum 162/);
  assert.match(probleme(manche({ contrat: 'capot' })), /Capot réussi/);
});

test('fin de partie : la plus haute gagne, égalité = une manche de plus', () => {
  const partie = (cible, ...manches) => etatPartie({ cible, manches });
  assert.equal(partie(1000, manche()).gagnant, null);
  assert.equal(partie(190, manche()).gagnant, 0);
  const miroir = manche({ preneur: 2, plis: { equipe: 1, points: 95 } });
  const egal = partie(200, manche(), miroir);
  assert.deepEqual([egal.totaux, egal.gagnant, egal.egalite], [[260, 260], null, true]);
});

test('équipes au hasard : personne ne manque, chaque équipe a la même chance', () => {
  const partenaires = { B: 0, C: 0, D: 0 };
  for (let i = 0; i < 30000; i++) {
    const l = melanger(['A', 'B', 'C', 'D']);
    assert.deepEqual([...l].sort(), ['A', 'B', 'C', 'D']);
    partenaires[l[l.indexOf('A') ^ 1]]++; // le voisin dans la même équipe
  }
  for (const n of Object.values(partenaires)) assert.ok(Math.abs(n - 10000) < 500, JSON.stringify(partenaires));
});

test('distribution : chacun son tour, dans l’ordre choisi', () => {
  for (const ordre of [[0, 2, 1, 3], [0, 3, 1, 2], [3, 1, 2, 0]]) {
    let d = ordre[0];
    const tour = ordre.map(() => { const x = d; d = donneurSuivant(d, ordre); return x; });
    assert.deepEqual(tour, ordre);
    assert.equal(d, ordre[0]);
  }
});

test('table : les partenaires se font face, et on ne peut qu’échanger gauche et droite', () => {
  const alterne = (o) => ordreValable(o) && o.every((j, i) => equipeDe(j) !== equipeDe(o[(i + 1) % 4]));
  for (const o of [[0, 2, 1, 3], [3, 1, 2, 0]]) {
    assert.ok(alterne(inverser(o)));
    assert.deepEqual(inverser(inverser(o)), o);
    for (const j of o) assert.equal(donneurSuivant(donneurSuivant(j, o), inverser(o)), j);
  }
  assert.deepEqual(inverser([0, 2, 1, 3]), [0, 3, 1, 2]);
  assert.deepEqual(alterner([0, 1, 2, 3]), [0, 2, 1, 3]);
  assert.deepEqual(alterner([0, 3, 1, 2]), [0, 3, 1, 2]);
});

test('ordre : il suit les noms quand les équipes changent, en alternant', () => {
  assert.deepEqual(ordreDesNoms(['Ana', 'Bob', 'Cléo', 'Dan'], ['Cléo', 'Ana ', 'bob', 'Dan']), [1, 2, 0, 3]);
  assert.deepEqual(ordreDesNoms(['Ana', 'Bob', 'Cléo', 'Dan'], ['Ana', 'Bob', 'Cléo', 'Dan']), [0, 2, 1, 3]);
  assert.equal(ordreDesNoms(['Ana', 'Bob', 'Cléo', 'Dan'], ['Dan', 'Bob', 'Ana', '']), null);
  assert.equal(ordreDesNoms(['Ana', 'Bob', 'Cléo', 'Dan'], ['Dan', 'Bob', 'Ana', 'Eve']), null);
});

test('sauvegardes : l’ancien sens devient un ordre, un ordre abîmé est remplacé', () => {
  const lire = (plus) => lireExport(JSON.stringify({ appli: 'coinche', parties: [{ id: 'a', date: 1, cible: 1000, joueurs: ['A', 'B', 'C', 'D'], manches: [], donneur: 1, ...plus }] }))[0];
  assert.deepEqual(lire({ sens: 1 }).ordre, [0, 2, 1, 3]);
  assert.deepEqual(lire({ sens: -1 }).ordre, [0, 3, 1, 2]);
  assert.deepEqual(lire({ ordre: [3, 1, 2, 0], ordreChoisi: true }).ordre, [3, 1, 2, 0]);
  assert.deepEqual(lire({ ordre: [0, 1, 2, 3] }).ordre, [0, 2, 1, 3]);
  assert.deepEqual(lire({ ordre: [3, 3, 0, 2] }).ordre, [0, 2, 1, 3]);
});

test('parties sans donneur : un donneur valable est choisi, le reste est intact', () => {
  const p = { id: 'a', date: 1, cible: 1000, joueurs: ['A', 'B', 'C', 'D'], manches: [manche()] };
  const [lue] = lireExport(JSON.stringify({ appli: 'coinche', version: 1, parties: [p] }));
  assert.ok([0, 1, 2, 3].includes(lue.donneur));
  assert.equal(lue.manches[0].donneur, null);
  assert.deepEqual(calculerManche(lue.manches[0]).points, [190, 70]);
});

// Comptage carte par carte
const TOUT = (couleur) => Object.fromEntries(cartesACompter(couleur).map((c) => [c.id, c.max]));

test('cartes : tout le jeu et le dernier pli font 162 pour chaque contrat', () => {
  for (const couleur of ['pique', 'coeur', 'carreau', 'trefle', 'ta', 'sa']) {
    const m = { ...nouvelleManche(), couleur, cartes: { compte: TOUT(couleur), dernier: 0 } };
    assert.equal(plisEquipe(m, 0), 162, couleur);
    assert.equal(plisEquipe(m, 1), 0, couleur);
  }
});

test('cartes : valeurs selon le contrat, le dernier pli va à la bonne équipe', () => {
  const cartes = { compte: { ValetAtout: 1, '9Atout': 1, As: 2, Valet: 3 }, dernier: 1 };
  const m = { ...nouvelleManche(), preneur: 0, contrat: 80, couleur: 'coeur', cartes };
  assert.equal(plisEquipe(m, 0), 20 + 14 + 22 + 6);
  assert.equal(plisEquipe(m, 1), 162 - 62);
  assert.equal(plisEquipe({ ...m, cartes: { ...cartes, dernier: 0 } }, 0), 72);
  assert.equal(plisEquipe({ ...m, plis: { equipe: 1, points: null } }, 1), 72);
  const compte = { Valet: 2, As: 3 };
  assert.equal(plisEquipe({ ...m, couleur: 'ta', cartes: { compte, dernier: 1 } }, 0), 28 + 18);
  assert.equal(plisEquipe({ ...m, couleur: 'sa', cartes: { compte, dernier: 1 } }, 0), 4 + 57);
});

test('cartes : saisie incomplète signalée, puis relue sans perte', () => {
  const m = { ...manche(), couleur: 'pique', tousPlis: null, plis: { equipe: 0, points: 95 }, cartes: { compte: { As: 0 }, dernier: 0 } };
  assert.equal(probleme(m), 'Touche les cartes gagnées');
  m.cartes = { compte: { As: 1 }, dernier: null };
  assert.equal(probleme(m), 'Qui a fait le dernier pli ?');
  m.cartes.dernier = 0;
  assert.equal(probleme(m), null);
  const relire = (cartes) => lireExport(JSON.stringify({ appli: 'coinche', version: 1, parties: [
    { id: 'a', date: 1, cible: 1000, donneur: 0, joueurs: ['A', 'B', 'C', 'D'], manches: [{ ...m, cartes }] }] }))[0].manches[0];
  assert.deepEqual(relire(m.cartes).cartes, m.cartes);
  // Illisible, ou saisi avec la version précédente : les points enregistrés restent.
  for (const c of [undefined, { compte: { As: 5 }, dernier: 0 }, { compte: { Joker: 1 }, dernier: 0 }, { liste: ['pique,As'], dernier: 0 }]) {
    assert.equal(relire(c).cartes, null);
    assert.equal(plisEquipe(relire(c), 0), 95);
  }
});

test('objectif aux plis : identique au vrai calcul pour tous les totaux possibles', () => {
  const listes = [[[], []], [['tierce'], []], [['carre9'], []], [['cent'], ['carreValets']], [['cinquante'], ['tierce']], [['carreValets', 'cent'], []]];
  let essais = 0;
  for (const couleur of ['coeur', 'ta', 'sa']) for (const contrat of [80, 90, 100, 150, 180, 220, 250, 300, 450]) {
    for (const belotes of [[0, 0], [1, 0], [0, 1]]) for (const l of listes) for (const preneur of [0, 2]) {
      const m = { ...nouvelleManche(), preneur, couleur, contrat, belotes, annonces: { listes: preneur ? [l[1], l[0]] : l, egalite: null } };
      const equipe = preneur ? 1 : 0;
      const but = objectifPlis(m);
      const seuil = but.points ?? Infinity;
      for (const points of [0, 81, 82, seuil - 1, seuil, 162].filter((n) => n >= 0 && n <= 162)) {
        assert.equal(calculerManche({ ...m, plis: { equipe, points } }).reussi, points >= seuil, JSON.stringify([couleur, contrat, belotes, l, points]));
        essais++;
      }
      assert.equal(calculerManche({ ...m, tousPlis: equipe }).reussi, but.manque === undefined);
    }
  }
  assert.ok(essais > 2000);
  assert.deepEqual(objectifPlis({ ...nouvelleManche(), preneur: 0, couleur: 'ta', contrat: 150, annonces: { listes: [['carre9'], []], egalite: null } }), { points: 82, bonus: 150 });
  assert.equal(objectifPlis({ ...nouvelleManche(), preneur: 0, couleur: 'pique', contrat: 'capot' }).tous, true);
});

test('bilan : courbe, preneurs et plus grosse manche', () => {
  const m = (preneur, points) => ({ ...nouvelleManche(), preneur, couleur: 'pique', contrat: 80, plis: { equipe: preneur < 2 ? 0 : 1, points } });
  const b = bilanPartie({ cible: 1000, manches: [m(0, 100), m(2, 60), m(0, 90), m(3, 110), m(1, 50)] });
  assert.deepEqual(b.courbe, [[0, 0], [180, 60], [420, 60], [590, 130], [640, 320], [640, 560]]);
  assert.deepEqual(b.joueurs, [{ pris: 2, reussis: 2 }, { pris: 1, reussis: 0 }, { pris: 1, reussis: 0 }, { pris: 1, reussis: 1 }]);
  assert.deepEqual([b.meilleurs, b.reussis, b.grosse], [[0], 3, { index: 1, equipe: 0, points: 240 }]);
  assert.deepEqual(bilanPartie({ cible: 1000, manches: [m(0, 50)] }).meilleurs, []);
});

test('joueurs habituels : par fréquence, sans doublon ni « Joueur 1 »', () => {
  const parties = [['Ana', 'Bob', 'Joueur 3', ''], ['bob ', 'Cléo', 'Dan', 'Joueur 4'], ['Bob', 'Dan', 'Eve', 'Fay']].map((joueurs) => ({ joueurs }));
  assert.deepEqual(joueursHabituels(parties), ['Bob', 'Dan', 'Ana', 'Cléo', 'Eve', 'Fay']);
  assert.equal(joueursHabituels(parties, 2).length, 2);
});
