import test from 'node:test';
import assert from 'node:assert/strict';
import {
  arrondi, calculer, calculerManche, convertir258, etatPartie, nouvelleManche, plisEquipe, probleme,
} from '../js/calcul.js';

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

test('capot non annoncé : le contrat se vérifie sur 162', () => {
  assert.equal(calculer({ contrat: 160, tous: 'preneur' }).reussi, true);
  assert.equal(calculer({ contrat: 200, tous: 'preneur' }).reussi, false);
  assert.equal(calculer({ contrat: 200, tous: 'preneur', beloteP: 20, annoncesP: 20 }).reussi, true);
});

test('capot non annoncé et coinché : (250 + contrat) × 2', () => {
  assert.equal(calculer({ contrat: 100, tous: 'preneur', mult: 2 }).preneur, 700);
});

test('capot coinché et surcoinché', () => {
  assert.equal(calculer({ contrat: 'capot', tous: 'preneur', mult: 2 }).preneur, 1000);
  assert.equal(calculer({ contrat: 'capot', mult: 4 }).defense, 2000);
});

test('générale : 1000, et un capot à deux ne suffit pas', () => {
  const ok = calculer({ contrat: 'generale', tous: 'preneur', seul: true, beloteP: 20 });
  assert.deepEqual([ok.reussi, ok.preneur, ok.defense], [true, 1020, 0]);
  const ko = calculer({ contrat: 'generale', tous: 'preneur', beloteP: 20, annoncesP: 50, mult: 2 });
  assert.deepEqual([ko.reussi, ko.preneur, ko.defense], [false, 0, 2050]);
});

const manche = (extra) => ({
  ...nouvelleManche(), preneur: 0, couleur: 'coeur', contrat: 90,
  plis: { equipe: 0, points: 95, base: 162 }, ...extra,
});

test('manche saisie par équipe, preneur dans l’une ou l’autre', () => {
  assert.deepEqual(calculerManche(manche()).points, [190, 70]);
  const autre = manche({ preneur: 3, plis: { equipe: 0, points: 67, base: 162 } });
  assert.deepEqual(calculerManche(autre).points, [70, 190]);
});

test('annonces à sans atout : as 200, 10 = 150, 9 = 0', () => {
  const avec = (id, couleur) =>
    calculerManche(manche({ couleur, annonces: { equipe: 0, liste: [id] } })).points[0] - 190;
  assert.deepEqual(['carreAs', 'carre10', 'carreValets', 'carre9'].map((i) => avec(i, 'sa')), [200, 150, 100, 0]);
  assert.deepEqual(['carreAs', 'carre10', 'carreValets', 'carre9'].map((i) => avec(i, 'ta')), [100, 100, 200, 150]);
});

test('carré de 8 : annonces annulées, belote gardée', () => {
  const m = manche({ carre8: true, belotes: [1, 0], annonces: { equipe: 0, liste: ['cent'] } });
  assert.deepEqual(calculerManche(m).points, [210, 70]);
});

test('pas de belote à sans atout', () => {
  assert.deepEqual(calculerManche(manche({ couleur: 'sa', belotes: [1, 0] })).points, [190, 70]);
});

test('tout atout saisi sur 258', () => {
  const m = manche({ couleur: 'ta', contrat: 80, plis: { equipe: 1, points: 128, base: 258 } });
  assert.equal(plisEquipe(m, 0), 82);
  assert.equal(calculerManche(m).reussi, true);
});

test('contrôle de la saisie', () => {
  assert.equal(probleme(nouvelleManche()), 'Choisis le preneur');
  assert.equal(probleme(manche()), null);
  assert.match(probleme(manche({ plis: { equipe: 0, points: 163, base: 162 } })), /Maximum 162/);
  assert.match(probleme(manche({ contrat: 'capot' })), /Capot réussi/);
});

test('fin de partie : la plus haute gagne, égalité = une manche de plus', () => {
  const partie = (cible, ...manches) => etatPartie({ cible, manches });
  assert.equal(partie(1000, manche()).gagnant, null);
  assert.equal(partie(190, manche()).gagnant, 0);
  const miroir = manche({ preneur: 2, plis: { equipe: 1, points: 95, base: 162 } });
  const egal = partie(200, manche(), miroir);
  assert.deepEqual([egal.totaux, egal.gagnant, egal.egalite], [[260, 260], null, true]);
});
