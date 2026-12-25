// Animations. Elles ne déplacent jamais un bouton et ne bloquent jamais un appui.
// Seuls les moments rares sont animés : rien sur le pavé numérique ni sur les + et −.

const SORTIE = 'cubic-bezier(0.23, 1, 0.32, 1)'; // arrive vite, se pose en douceur
const TRAJET = 'cubic-bezier(0.77, 0, 0.175, 1)'; // se déplace d'un point à un autre

const app = document.getElementById('app');
const reduit = matchMedia('(prefers-reduced-motion: reduce)');

const bouger = (el, etapes, options) =>
  (el && !reduit.matches ? el.animate(etapes, { easing: SORTIE, fill: 'backwards', ...options }) : null);

// ---------- Tirage du donneur ----------

let tirage = null;

/** La lumière fait le tour de la table, ralentit, et s'arrête sur le donneur. */
export function tirerDonneur(ordre, donneur) {
  finirTirage();
  if (reduit.matches) return;
  const places = ordre.map((j) => app.querySelector(`.place[data-j="${j}"]`));
  const pas = 8 + ordre.indexOf(donneur);
  app.classList.add('tirage');
  const avancer = (n) => {
    places.forEach((p, i) => p?.classList.toggle('lumiere', i === n % 4));
    tirage = n < pas
      ? setTimeout(avancer, 60 + 170 * (n / pas) ** 2, n + 1)
      : setTimeout(() => {
        finirTirage();
        bouger(places[n % 4], [{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 300 });
      }, 260);
  };
  avancer(0);
}

function finirTirage() {
  if (tirage === null) return;
  clearTimeout(tirage);
  tirage = null;
  app.classList.remove('tirage');
  app.querySelectorAll('.lumiere').forEach((p) => p.classList.remove('lumiere'));
}
// Un appui n'importe où termine le tirage tout de suite.
document.addEventListener('click', finirTirage, true);

// ---------- Manche enregistrée ----------

/** Les totaux défilent de l'ancienne à la nouvelle valeur, et les jauges suivent. */
export function compterScores(avant, apres, cible) {
  if (reduit.matches) return;
  app.querySelectorAll('.total').forEach((el, e) => {
    if (avant[e] === apres[e]) return;
    const part = (n) => `scaleX(${Math.min(1, n / cible)})`;
    bouger(el.parentElement.querySelector('.jauge i'), [{ transform: part(avant[e]) }, { transform: part(apres[e]) }], { duration: 700 });
    const debut = performance.now();
    const image = (t) => {
      if (!el.isConnected) return;
      const x = Math.min(1, Math.max(0, (t - debut) / 700));
      const n = avant[e] + (apres[e] - avant[e]) * (1 - (1 - x) ** 3);
      el.textContent = x === 1 ? apres[e] : Math.round(n / 10) * 10;
      if (x < 1) requestAnimationFrame(image);
    };
    el.textContent = avant[e];
    requestAnimationFrame(image);
  });
}

/** La carte de la nouvelle manche arrive comme si on la distribuait. */
export function distribuerManche() {
  const ligne = app.querySelector('.manches li:last-child');
  if (!ligne) return;
  bouger(ligne.querySelector('.carte'),
    [{ transform: 'translate(140px, -36px) rotate(24deg)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }],
    { duration: 420 });
  ligne.querySelectorAll('.quoi, .pts').forEach((el, i) =>
    bouger(el, [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 180 + i * 50 }));
}

// ---------- Victoire ----------

/** Une seule pluie de cartes, derrière le contenu. */
export function feterVictoire() {
  if (reduit.matches) return;
  bouger(app.querySelector('.victoire'), [{ transform: 'scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 250 });
  const pluie = document.createElement('div');
  pluie.className = 'pluie';
  pluie.setAttribute('aria-hidden', 'true');
  const signes = ['♠', '♥', '♦', '♣'];
  const chutes = [];
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('span');
    s.textContent = `${signes[i % 4]}\uFE0E`;
    s.className = i % 2 === (i % 4 > 1 ? 0 : 1) ? 'rouge' : '';
    s.style.left = `${(i * 37) % 100}%`;
    s.style.fontSize = `${20 + ((i * 13) % 22)}px`;
    pluie.append(s);
  }
  app.append(pluie);
  [...pluie.children].forEach((s, i) => {
    const tour = (i % 2 ? 1 : -1) * (120 + ((i * 53) % 200));
    chutes.push(bouger(s, [
      { transform: 'translateY(-60px)', opacity: 1 },
      { opacity: 1, offset: 0.75 },
      { transform: `translateY(${app.offsetHeight + 40}px) rotate(${tour}deg)`, opacity: 0 },
    ], { duration: 1700 + ((i * 97) % 900), delay: (i * 61) % 700, easing: 'cubic-bezier(.35, .2, .7, 1)', fill: 'both' }).finished);
  });
  Promise.allSettled(chutes).then(() => pluie.remove());
}

// ---------- Petits effets ----------

/** Les noms glissent de leur ancienne place à la nouvelle. origine[i] : d'où vient le nom i. */
export function echangerNoms(origine) {
  const champs = [...app.querySelectorAll('[data-i=joueur]')];
  champs.forEach((c) => c.getAnimations().forEach((a) => a.cancel()));
  const place = champs.map((c) => c.getBoundingClientRect());
  champs.forEach((c, i) => {
    const de = place[origine[i]];
    const x = de.left - place[i].left;
    const y = de.top - place[i].top;
    const penche = i % 2 ? 5 : -5;
    bouger(c, [
      { transform: `translate(${x}px, ${y}px)` },
      { transform: `translate(${x / 2}px, ${y / 2}px) rotate(${penche}deg) scale(1.04)`, offset: 0.5 },
      { transform: 'none' },
    ], { duration: 440, delay: i * 35, easing: TRAJET });
  });
}

/** « Coinché » tombe comme un coup de tampon. */
export const tamponner = (bouton) =>
  bouger(bouton, [{ transform: 'scale(1.35) rotate(-7deg)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 220 });

/** Changement d'onglet : la page arrive du côté où l'on va. */
export const glisserPage = (sens) => {
  for (const el of document.getElementById('corps').children) {
    bouger(el, [{ transform: `translateX(${sens * 28}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200 });
  }
};
