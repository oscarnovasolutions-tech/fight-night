/* The Sparkle Squad — Imaani's original pop-star cheer team (v3).
   Four kid pop stars, each with her own colour, costume and prop. Drawn as SVG so they stay sharp on any tablet. */
'use strict';

const SQUAD = [
  { name: 'Starla', skin: '#8d5a3b', hair: '#2b1a12', style: 'puffs', outfit: '#ffc61a', trim: '#fff3a1', emblem: 'star', prop: 'mic', shoe: '#ff9f1a',
    lines: ['Go Imaani!', 'Superstar!', 'You shine!'] },
  { name: 'Rosie', skin: '#f6d2b8', hair: '#1d1d2b', style: 'long', outfit: '#ff5fb0', trim: '#ffd6ec', emblem: 'heart', prop: 'pompom', shoe: '#ff2e8a',
    lines: ['Yay Imaani!', 'Love it!', 'Woo-hoo!'] },
  { name: 'Luna', skin: '#c68e63', hair: '#6b4bd6', style: 'bob', outfit: '#3a5bd9', trim: '#b9c7ff', emblem: 'moon', prop: 'glow', shoe: '#2a3a99',
    lines: ['Amazing!', 'Over the moon!', 'Brilliant!'] },
  { name: 'Pip', skin: '#ffe0c7', hair: '#d9622b', style: 'pony', outfit: '#1fb59a', trim: '#b8f5e6', emblem: 'flower', prop: 'pompom', shoe: '#0f8a74',
    lines: ['Hooray!', 'Way to go!', 'High five!'] },
];

function emblemSVG(kind, x, y, s, col) {
  if (kind === 'star') return `<polygon transform="translate(${x} ${y}) scale(${s})" points="0,-10 2.9,-3.1 10,-3.1 4.3,1.2 6.5,8.1 0,4 -6.5,8.1 -4.3,1.2 -10,-3.1 -2.9,-3.1" fill="${col}"/>`;
  if (kind === 'heart') return `<path transform="translate(${x} ${y}) scale(${s})" d="M0 8 C-9 2 -10 -4 -6 -7 C-3 -9 0 -6 0 -4 C0 -6 3 -9 6 -7 C10 -4 9 2 0 8Z" fill="${col}"/>`;
  if (kind === 'moon') return `<path transform="translate(${x} ${y}) scale(${s})" d="M3 -9 A9 9 0 1 0 3 9 A7 7 0 1 1 3 -9Z" fill="${col}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><circle cx="0" cy="-5" r="4"/><circle cx="5" cy="-1" r="4"/><circle cx="3" cy="5" r="4"/><circle cx="-3" cy="5" r="4"/><circle cx="-5" cy="-1" r="4"/><circle r="3" fill="#ffd21f"/></g>`;
}
function propSVG(c, x, y) {
  if (c.prop === 'mic') return `<g transform="translate(${x} ${y})"><rect x="-2" y="-2" width="4" height="14" rx="2" fill="#555"/><circle cx="0" cy="-5" r="5.5" fill="#ddd" stroke="#888" stroke-width="1"/>${emblemSVG('star', 0, -5, 0.3, c.outfit)}</g>`;
  if (c.prop === 'glow') return `<g transform="translate(${x} ${y})"><rect x="-2.5" y="-14" width="5" height="22" rx="2.5" fill="#9ff7ff" stroke="#3ad6ff" stroke-width="1.5"/>${emblemSVG('moon', 0, -18, 0.5, '#fff3a1')}</g>`;
  // pom-pom
  let s = ''; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; s += `<circle cx="${Math.cos(a) * 5}" cy="${Math.sin(a) * 5}" r="4.2" fill="${i % 2 ? c.outfit : c.trim}"/>`; }
  return `<g transform="translate(${x} ${y})">${s}<circle r="4" fill="${c.trim}"/></g>`;
}
function hairBack(c) {
  if (c.style === 'long') return `<path d="M20 44 Q18 20 50 14 Q82 20 80 44 L84 98 Q50 106 16 98Z" fill="${c.hair}"/>`;
  if (c.style === 'bob') return `<path d="M18 48 Q16 16 50 13 Q84 16 82 48 Q84 66 72 70 L28 70 Q16 66 18 48Z" fill="${c.hair}"/>`;
  if (c.style === 'pony') return `<path d="M70 18 Q96 14 92 44 Q90 62 80 70 Q86 46 72 30Z" fill="${c.hair}"/><circle cx="72" cy="20" r="5" fill="${c.outfit}"/>`;
  return `<circle cx="22" cy="22" r="14" fill="${c.hair}"/><circle cx="78" cy="22" r="14" fill="${c.hair}"/>`;   // puffs
}
function hairFront(c) {
  if (c.style === 'bob') return `<path d="M20 42 Q22 14 50 14 Q78 14 80 42 Q70 30 58 32 Q50 24 40 32 Q28 28 20 42Z" fill="${c.hair}"/>`;
  if (c.style === 'long') return `<path d="M20 44 Q20 14 50 14 Q80 14 80 44 Q74 26 62 26 Q48 34 34 28 Q24 32 20 44Z" fill="${c.hair}"/>`;
  return `<path d="M21 40 Q22 14 50 14 Q78 14 79 40 Q72 26 60 28 Q50 22 42 28 Q30 26 21 40Z" fill="${c.hair}"/>`;
}
function squadSVG(c) {
  return `<svg viewBox="0 0 100 160" class="sq-svg">
    <g class="sq-body">
      ${hairBack(c)}
      <!-- legs -->
      <rect x="38" y="118" width="9" height="26" rx="4" fill="${c.skin}"/><rect x="53" y="118" width="9" height="26" rx="4" fill="${c.skin}"/>
      <rect x="40" y="128" width="6" height="12" fill="#fff" opacity=".85"/><rect x="54" y="128" width="6" height="12" fill="#fff" opacity=".85"/>
      <ellipse cx="41" cy="146" rx="8" ry="5" fill="${c.shoe}"/><ellipse cx="59" cy="146" rx="8" ry="5" fill="${c.shoe}"/>
      <!-- outfit -->
      <path d="M36 80 Q50 74 64 80 L74 122 Q50 130 26 122Z" fill="${c.outfit}" stroke="${c.trim}" stroke-width="2"/>
      <path d="M28 118 Q50 126 72 118" stroke="${c.trim}" stroke-width="3" fill="none" stroke-dasharray="2 3"/>
      ${emblemSVG(c.emblem, 50, 98, 0.8, c.trim)}
      <circle cx="38" cy="108" r="1.3" fill="#fff"/><circle cx="62" cy="104" r="1.3" fill="#fff"/><circle cx="56" cy="116" r="1.1" fill="#fff"/>
      <!-- arms -->
      <g class="sq-arm sq-al"><rect x="22" y="80" width="8" height="26" rx="4" fill="${c.skin}" transform="rotate(25 30 82)"/>${propSVG(c, 18, 104)}</g>
      <g class="sq-arm sq-ar"><rect x="70" y="80" width="8" height="26" rx="4" fill="${c.skin}" transform="rotate(-25 70 82)"/>${c.prop === 'pompom' ? propSVG(c, 82, 104) : ''}</g>
      <!-- head -->
      <rect x="45" y="68" width="10" height="10" fill="${c.skin}"/>
      <circle cx="50" cy="44" r="29" fill="${c.skin}"/>
      ${hairFront(c)}
      ${c.shadow ? `<ellipse cx="39" cy="42" rx="7" ry="4" fill="${c.shadow}" opacity=".7"/><ellipse cx="61" cy="42" rx="7" ry="4" fill="${c.shadow}" opacity=".7"/>` : ''}
      <ellipse cx="39" cy="48" rx="5" ry="6.5" fill="#2b1a12"/><ellipse cx="61" cy="48" rx="5" ry="6.5" fill="#2b1a12"/>
      <circle cx="41" cy="45.5" r="2" fill="#fff"/><circle cx="63" cy="45.5" r="2" fill="#fff"/>
      <ellipse cx="31" cy="57" rx="5" ry="3" fill="${c.blush || '#ff7a9a'}" opacity="${c.blush ? .8 : .55}"/><ellipse cx="69" cy="57" rx="5" ry="3" fill="${c.blush || '#ff7a9a'}" opacity="${c.blush ? .8 : .55}"/>
      <path d="M43 58 Q50 67 57 58 Z" fill="${c.lips || '#c0304a'}"/><path d="M46 61 Q50 64 54 61" fill="#ff8fa3"/>
      ${c.acc ? '' : emblemSVG(c.emblem, c.style === 'pony' ? 32 : 70, 22, 0.55, c.style === 'bob' ? '#fff3a1' : c.outfit)}
      ${accSVG(c)}
      ${c.sparkle ? `${emblemSVG('star', 27, 50, 0.35, '#fff')}${emblemSVG('star', 73, 51, 0.3, '#ffe066')}${emblemSVG('star', 70, 60, 0.22, '#fff')}` : ''}
    </g></svg>`;
}

function accSVG(c) {
  switch (c.acc) {
    case 'crown': return `<g transform="translate(50 15)"><path d="M-16 4 L-16 -8 L-8 -1 L0 -12 L8 -1 L16 -8 L16 4Z" fill="#ffd21f" stroke="#c99400" stroke-width="1.5"/><circle cx="0" cy="-3" r="2.6" fill="#ff5fb0"/><circle cx="-9" cy="0" r="1.8" fill="#3aa0ff"/><circle cx="9" cy="0" r="1.8" fill="#3cbf4a"/></g>`;
    case 'bow': return `<g transform="translate(70 20) rotate(15)"><path d="M0 0 L-13 -8 L-13 8Z" fill="#ff2e8a"/><path d="M0 0 L13 -8 L13 8Z" fill="#ff2e8a"/><circle r="4" fill="#ff7ad9"/></g>`;
    case 'glasses': return `<g fill="rgba(160,220,255,.45)" stroke="#ff2e8a" stroke-width="2.4"><path d="M39 38 l2.6 5.3 5.9.9 -4.3 4.1 1 5.9 -5.2-2.8 -5.2 2.8 1-5.9 -4.3-4.1 5.9-.9Z"/><path d="M61 38 l2.6 5.3 5.9.9 -4.3 4.1 1 5.9 -5.2-2.8 -5.2 2.8 1-5.9 -4.3-4.1 5.9-.9Z"/><line x1="46" y1="45" x2="54" y2="45"/></g>`;
    case 'flower': return `<g transform="translate(29 20)">${emblemSVG('flower', 0, 0, 1.1, '#ff7ad9')}</g>`;
    case 'headphones': return `<path d="M20 46 Q20 10 50 10 Q80 10 80 46" stroke="#9b5cff" stroke-width="5" fill="none"/><rect x="14" y="40" width="10" height="16" rx="4" fill="#9b5cff"/><rect x="76" y="40" width="10" height="16" rx="4" fill="#9b5cff"/>`;
    case 'tiara': return `<g transform="translate(50 17)"><path d="M-18 3 Q0 -6 18 3" stroke="#d8d8ff" stroke-width="3" fill="none"/>${emblemSVG('star', 0, -6, 0.75, '#fff3a1')}<circle cx="-10" cy="-1" r="2" fill="#9ff7ff"/><circle cx="10" cy="-1" r="2" fill="#9ff7ff"/></g>`;
    default: return '';
  }
}

/* ---------- the squad on screen ---------- */
const squad = {
  box: null, timer: null, last: -1,
  build() {
    if (this.box) return;
    this.box = el('div', 'squad');
    SQUAD.forEach((c, i) => {
      const g = el('div', 'sq', squadSVG(lookOf(i)) + `<div class="sq-bub"></div><div class="sq-name">${c.name}</div>`);
      g.style.animationDelay = i * 0.12 + 's';
      this.box.appendChild(g);
    });
    document.body.appendChild(this.box);
  },
  // a couple of the girls pop up and cheer, then slide away
  cheer(n = 2) {
    this.build();
    clearTimeout(this.timer);
    const kids = [...this.box.children];
    kids.forEach(k => k.classList.remove('on', 'dance'));
    let pickIdx = shuffle([0, 1, 2, 3]).filter(i => i !== this.last).slice(0, n);
    this.last = pickIdx[0];
    pickIdx.forEach((i, j) => {
      const k = kids[i];
      k.querySelector('.sq-bub').textContent = pick(SQUAD[i].lines).replace('Imaani', CONFIG.name);
      setTimeout(() => k.classList.add('on'), j * 150);
    });
    this.box.classList.add('show');
    squadSfx();
    this.timer = setTimeout(() => this.hide(), 2200);
  },
  // everyone dances (end of a game)
  party(ms = 3500) {
    this.build(); clearTimeout(this.timer);
    [...this.box.children].forEach((k, i) => { k.querySelector('.sq-bub').textContent = i === 0 ? `Go ${CONFIG.name}!` : pick(SQUAD[i].lines).replace('Imaani', CONFIG.name); k.classList.add('on', 'dance'); });
    this.box.classList.add('show');
    squadSfx(true);
    if (ms) this.timer = setTimeout(() => this.hide(), ms);
  },
  hide() {
    if (!this.box) return;
    this.box.classList.remove('show');
    [...this.box.children].forEach(k => k.classList.remove('on', 'dance'));
  },
};
function squadSfx(big) {
  // little "yay!" sparkle
  [1319, 1568, 2093].forEach((f, i) => tone(f, 0.05 + i * 0.06, 0.12, 'sine', 0.05));
  if (big) [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.3 + i * 0.1, 0.2, 'triangle', 0.06));
}

function lookOf(i) { return Object.assign({}, SQUAD[i], store.get('look-' + i, {})); }
