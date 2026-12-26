// Dessins des cartes pour le comptage. Ni rouge ni bleu : ce sont les couleurs des équipes.
const PIQUE = 'M24 3c3 8 16 13 16 24 0 6-4.5 9.5-9 9.5-2.5 0-4.3-1-5.3-2.7.4 5 2 8.2 4.8 11.2h-13c2.8-3 4.4-6.2 4.8-11.2-1 1.7-2.8 2.7-5.3 2.7C12.5 36.5 8 33 8 27 8 16 21 11 24 3z';
const yeux = '<g fill="#24302a"><circle cx="20.7" cy="23" r="1.2"/><circle cx="27.3" cy="23" r="1.2"/></g>';
const dessin = (contenu) => `<span class="figure" aria-hidden="true"><svg viewBox="0 0 48 48">${contenu}</svg></span>`;

const POINTS_DU_DIX = [[3, 0], [34, 0], [18.5, 6], [3, 12.5], [34, 12.5], [3, 25], [34, 25], [18.5, 31], [3, 37.5], [34, 37.5]];

export const FIGURES = {
  Roi: dessin(`<path fill="#17734f" d="M4 48c1-9 8-13 20-13s19 4 20 13z"/>
    <path fill="#fff6e0" stroke="#d9a02c" d="M12 37c4 5 20 5 24 0l2 5c-6 6-22 6-28 0z"/>
    <ellipse cx="24" cy="23" rx="9" ry="9.5" fill="#f3d2ae"/>
    <path fill="#6d472a" d="M14.5 21c0 14 4 20 9.5 20s9.5-6 9.5-20c-1 5-3 6.5-5.5 6.5h-8c-2.5 0-4.5-1.5-5.5-6.5z"/>
    <path d="M21 31h6" stroke="#f3d2ae" stroke-width="1.6" stroke-linecap="round"/>${yeux}
    <path fill="#eab038" stroke="#b67d14" stroke-linejoin="round" d="M13 17.5L10.5 5l7.5 5L24 1.5 30 10l7.5-5L35 17.5z"/>
    <path stroke="#b67d14" stroke-width="1.5" d="M13.5 14.5h21"/><circle cx="24" cy="10" r="1.8" fill="#17734f"/>`),
  Dame: dessin(`<path fill="#a4622f" d="M11 24C11 13 16 8 24 8s13 5 13 16c0 7 2 11 3 15H8c1-4 3-8 3-15z"/>
    <path fill="#84406f" d="M5 48c1-8 7-12 14-13 2 4 8 4 10 0 7 1 13 5 14 13z"/>
    <path fill="#f3d2ae" d="M20.5 29h7v6c-1 3.5-6 3.5-7 0z"/><ellipse cx="24" cy="22.5" rx="8" ry="9.5" fill="#f3d2ae"/>
    <path fill="#a4622f" d="M15.5 22c0-8 4-9 8.5-9s8.5 1 8.5 9c-2-3-5-5-8.5-5s-6.5 2-8.5 5z"/>${yeux}
    <path d="M22 28c1.3 1.2 2.7 1.2 4 0" fill="none" stroke="#a8434f" stroke-width="1.6" stroke-linecap="round"/>
    <path fill="#eab038" stroke="#b67d14" stroke-linejoin="round" d="M15 13.5L13.5 5l6 4L24 2l4.5 7 6-4-1.5 8.5c-5-2.5-13-2.5-18 0z"/>
    <path fill="none" stroke="#eab038" stroke-width="2" stroke-dasharray=".1 3" stroke-linecap="round" d="M18.5 37c2 4.5 9 4.5 11 0"/>`),
  Valet: dessin(`<path fill="#8a5a2b" d="M13 17h22v14c-2 3-6 3-6 0H19c0 3-4 3-6 0z"/>
    <path fill="#cf7a2c" d="M5 48c1-8 8-12 19-12s18 4 19 12z"/><path fill="#fff6e0" d="M17 36l7 7 7-7-3-2h-8z"/>
    <path fill="#f3d2ae" d="M20.5 30h7v5c-1 3-6 3-7 0z"/><ellipse cx="24" cy="23.5" rx="8" ry="9" fill="#f3d2ae"/>${yeux}
    <path d="M22 28.5h4" stroke="#8c5237" stroke-width="1.6" stroke-linecap="round"/>
    <path fill="#fff6e0" stroke="#d9a02c" d="M31 11c2-8 9-11 14-9 0 6-5 11-12 12z"/><path stroke="#d9a02c" d="M33 12c3-4 6-6 9-8"/>
    <path fill="#17734f" d="M10 18c0-8 6-12 14-12s14 4 14 11c-8 3-19 3-28 1z"/><path stroke="#eab038" stroke-width="2" d="M11 17.3c9 1.7 18 1.7 26.5-.6" fill="none"/>`),
  As: dessin(`<path fill="#24302a" d="${PIQUE}"/><path fill="none" stroke="#eab038" stroke-width="1.3" d="M24 12c2.5 5 9 8.5 9 15 0 3-2 4.5-4 4.5-2.5 0-4-2-5-4.5-1 2.5-2.5 4.5-5 4.5-2 0-4-1.5-4-4.5 0-6.5 6.5-10 9-15z"/>`),
  10: dessin(`<g fill="#24302a">${POINTS_DU_DIX.map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.23)" d="${PIQUE}"/>`).join('')}</g>`),
  9: '<span class="figure chiffre" aria-hidden="true">9</span>',
};
