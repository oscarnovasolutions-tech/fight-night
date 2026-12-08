/* Ladybug's Big Day — a learning game for little ones.
   Personalise with CONFIG below, or with the link: index.html?name=Aisha&age=4 */
'use strict';

const CONFIG = {
  name: '',      // birthday girl's name
  age: 4,        // candles on the cake
};
(() => {
  const q = new URLSearchParams(location.search);
  if (q.get('name')) CONFIG.name = q.get('name').slice(0, 20);
  if (q.get('age')) CONFIG.age = Math.max(1, Math.min(9, parseInt(q.get('age'), 10) || CONFIG.age));
})();

const ROUNDS = 5;
const $app = document.getElementById('app');
const $hero = document.getElementById('hero');
const $heroImg = document.getElementById('heroImg');
const $bubble = document.getElementById('bubble');
const $fx = document.getElementById('fx');

const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function tap(e, fn) {            // fast, single-fire tap on touch + mouse
  let busy = false;
  e.addEventListener('pointerdown', ev => { ev.preventDefault(); if (busy) return; busy = true; setTimeout(() => busy = false, 250); fn(ev); });
}

/* ---------- saved stickers ---------- */
const store = {
  get() { try { return JSON.parse(localStorage.getItem('ladybug-stickers') || '{}'); } catch (e) { return {}; } },
  add(k) { const s = store.get(); s[k] = (s[k] || 0) + 1; try { localStorage.setItem('ladybug-stickers', JSON.stringify(s)); } catch (e) {} },
};

/* ---------- sound ---------- */
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, start, dur, type = 'triangle', vol = 0.18) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + start, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  yay() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25)); },
  oops() { tone(330, 0, 0.18, 'sine', 0.15); tone(262, 0.15, 0.3, 'sine', 0.15); },
  pop() { const a = audio(); if (!a) return; tone(900 + rnd(400), 0, 0.08, 'square', 0.08); tone(1600, 0.03, 0.06, 'sine', 0.06); },
  tick(n) { tone(440 + n * 70, 0, 0.15, 'sine', 0.16); },
  fanfare() { [[523,0],[523,.15],[523,.3],[659,.45],[784,.7],[659,.95],[784,1.1],[1047,1.3]].forEach(([f,t]) => tone(f, t, 0.3, 'square', 0.08)); },
  birthday() {
    const N = { G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784 };
    const song = [['G4',.75],['G4',.25],['A4',1],['G4',1],['C5',1],['B4',2],
                  ['G4',.75],['G4',.25],['A4',1],['G4',1],['D5',1],['C5',2],
                  ['G4',.75],['G4',.25],['G5',1],['E5',1],['C5',1],['B4',1],['A4',2],
                  ['F5',.75],['F5',.25],['E5',1],['C5',1],['D5',1],['C5',2]];
    let t = 0; const beat = 0.42;
    song.forEach(([n, d]) => { tone(N[n], t, d * beat * 0.95, 'triangle', 0.2); t += d * beat; });
    return t;
  },
};

/* ---------- voice ---------- */
let voice = null;
function loadVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => /en-GB/i.test(v.lang) && /female|libby|sonia|serena|kate|martha|google uk english female/i.test(v.name))
       || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
function say(text) {
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice ? voice.lang : 'en-GB'; u.rate = 0.9; u.pitch = 1.25;
    speechSynthesis.speak(u);
  } catch (e) {}
}

/* ---------- Ladybug (the hero) ---------- */
let bubbleTimer;
function hero(text, mood) {
  if (text) {
    $bubble.textContent = text; $bubble.classList.add('show');
    clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => $bubble.classList.remove('show'), 2600);
  }
  $hero.classList.remove('jump', 'sad'); void $hero.offsetWidth;
  if (mood === 'happy') {
    $heroImg.src = 'assets/lb-jump.png'; $hero.classList.add('jump');
    setTimeout(() => $heroImg.src = 'assets/lb-happy.png', 600);
    setTimeout(() => $heroImg.src = 'assets/lb-idle.png', 1500);
  } else if (mood === 'sad') {
    $hero.classList.add('sad');
  }
}
['idle', 'jump', 'happy', 'ball'].forEach(n => { new Image().src = `assets/lb-${n}.png`; });

/* ---------- effects ---------- */
const PRAISE = ['Well done!', 'Brilliant!', 'Amazing!', 'You did it!', 'Super star!', 'Yay!', 'Fantastic!', 'Clever girl!'];
const TRY = ['Oops! Try again!', 'Nearly! Try again!', 'Have another go!'];
function confetti(n = 60) {
  const cols = ['#e3262b', '#ffcf1f', '#3aa0ff', '#5ad15a', '#ff7ad9', '#ff8a1f', '#9b5cff'];
  for (let i = 0; i < n; i++) {
    const c = el('div', 'confetti');
    c.style.left = Math.random() * 100 + 'vw'; c.style.background = pick(cols);
    c.style.animationDuration = 1.8 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * 0.6 + 's';
    if (Math.random() < 0.4) c.style.borderRadius = '50%';
    $fx.appendChild(c); setTimeout(() => c.remove(), 4500);
  }
}
function starAt(x, y, ch = '⭐') {
  const s = el('div', 'starburst', ch); s.style.left = x - 40 + 'px'; s.style.top = y - 40 + 'px';
  $fx.appendChild(s); setTimeout(() => s.remove(), 1000);
}
function centre(e) { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

/* ---------- screen helpers ---------- */
let cleanup = [];
function screen() {
  cleanup.forEach(f => f()); cleanup = [];
  $app.innerHTML = ''; $fx.innerHTML = '';
  document.querySelectorAll('.balloons,.bub,.topbar').forEach(e => e.remove());
  $hero.classList.remove('hidden');
}
function topbar(progress) {
  const bar = el('div', 'topbar');
  const home = el('button', 'round', '🏠'); tap(home, () => { sfx.pop(); showHome(); });
  bar.appendChild(home);
  let stars = null;
  if (progress) { stars = el('div', 'stars'); bar.appendChild(stars); }
  const spk = el('button', 'round', '🔊'); bar.appendChild(spk);
  let speakFn = () => {};
  tap(spk, () => speakFn());
  document.body.appendChild(bar);
  return {
    stars(n) { if (stars) stars.textContent = '⭐'.repeat(n) + '☆'.repeat(ROUNDS - n); },
    onSpeak(fn) { speakFn = fn; },
  };
}

/* ---------- title ---------- */
function showTitle() {
  screen();
  $hero.classList.add('hidden');
  const name = CONFIG.name;
  const img = el('img'); img.src = 'assets/lb-ball.png'; img.style.cssText = 'height:30vmin;animation:spin 6s linear infinite;margin-bottom:2vmin';
  const t = el('h1', 'title', "Ladybug's<br>Big Day");
  const s = el('p', 'sub', name ? `Happy Birthday ${name}! 🎂` : 'Happy Birthday! 🎂');
  const b = el('button', 'big', '▶ PLAY');
  tap(b, () => {
    audio(); sfx.yay();
    say(name ? `Happy birthday ${name}! Let's play!` : `Happy birthday! Let's play!`);
    showHome();
  });
  $app.append(img, t, s, b);
}

/* ---------- home ---------- */
const GAMES = [
  { id: 'colours', icon: '🎈', label: 'Colours', run: () => playColours() },
  { id: 'count',   icon: '🐞', label: 'Counting', run: () => playCount() },
  { id: 'letters', icon: '🔤', label: 'Letters', run: () => playLetters() },
  { id: 'shapes',  icon: '🔷', label: 'Shapes', run: () => playShapes() },
  { id: 'bubbles', icon: '🫧', label: 'Bubbles', run: () => playBubbles() },
  { id: 'cake',    icon: '🎂', label: 'Party!', run: () => playCake() },
];
function showHome() {
  screen();
  const stickers = store.get();
  const tb = topbar(false);
  tb.onSpeak(() => say('What shall we play? Tap a picture!'));
  document.querySelector('.topbar .round').style.visibility = 'hidden';
  const m = el('div', 'menu');
  GAMES.forEach(g => {
    const t = el('button', 'tile' + (g.id === 'cake' ? ' cake' : ''), `<div class="ic">${g.icon}</div>${g.label}`);
    if (g.id === 'bubbles') t.querySelector('.ic').innerHTML = bubbleIcon();
    if (stickers[g.id]) t.appendChild(el('div', 'got', '⭐'));
    tap(t, () => { sfx.pop(); say(g.label); g.run(); });
    m.appendChild(t);
  });
  $app.appendChild(m);
  hero('What shall we play?');
  say('What shall we play? Tap a picture!');
}
// 🫧 is newer emoji; draw our own so it shows on every tablet
function bubbleIcon() {
  return `<svg viewBox="0 0 100 100" width="12vmin" height="12vmin" style="width:12vmin;height:12vmin"><circle cx="40" cy="55" r="30" fill="#bfe9ff" stroke="#6cc4f5" stroke-width="4"/><circle cx="74" cy="28" r="16" fill="#bfe9ff" stroke="#6cc4f5" stroke-width="4"/><circle cx="30" cy="44" r="7" fill="#fff"/><circle cx="69" cy="23" r="4" fill="#fff"/></svg>`;
}

/* ---------- generic round runner ---------- */
async function runRounds(id, makeRound) {
  const tb = topbar(true);
  let done = 0; tb.stars(0);
  const token = {}; cleanup.push(() => token.dead = true);
  while (done < ROUNDS) {
    const ok = await makeRound(done, tb);
    if (token.dead) return;
    if (ok) { done++; tb.stars(done); }
  }
  await wait(400); if (token.dead) return;
  finish(id);
}
async function finish(id) {
  screen();
  store.add(id);
  sfx.fanfare(); confetti(90);
  const g = GAMES.find(x => x.id === id);
  $app.append(el('div', 'reward', '🌟'), el('p', 'title', 'You won a star!'));
  const again = el('button', 'big', 'Play again');
  const home = el('button', 'round', '🏠'); home.style.cssText = 'margin-top:4vmin;width:16vmin;height:16vmin';
  tap(again, () => { sfx.pop(); g.run(); });
  tap(home, () => { sfx.pop(); showHome(); });
  $app.append(again, home);
  hero('Hooray!', 'happy');
  say(`Hooray! ${pick(PRAISE)} You won a star!`);
}
// one question: shows prompt, waits for the right answer. Returns true when solved.
function ask(options) {
  // options: {promptHTML, speech, items:[{node, right}], container}
  return new Promise(resolve => {
    let tries = 0, over = false;
    cleanup.push(() => { over = true; resolve(false); });
    options.items.forEach(it => {
      tap(it.node, async () => {
        if (over) return;
        if (it.right) {
          over = true;
          if (it.node.getAnimations) it.node.getAnimations().forEach(a => a.cancel());
          it.node.classList.add(options.rightClass || 'right');
          const [x, y] = centre(it.node); starAt(x, y);
          sfx.yay(); confetti(25);
          const p = pick(PRAISE);
          hero(p, 'happy'); say(options.praise ? options.praise + ' ' + p : p);
          await wait(1700);
          resolve(true);
        } else {
          tries++;
          sfx.oops(); hero(pick(TRY), 'sad');
          it.node.classList.remove('wrong'); void it.node.offsetWidth; it.node.classList.add('wrong');
          say('Try again! ' + options.speech);
          if (tries >= 2) options.items.forEach(o => { if (!o.right && o.node !== it.node) o.node.classList.add('wrong'); });
        }
      });
    });
  });
}

/* ---------- 1. colours: pop the right balloon ---------- */
const COLOURS = [
  { n: 'red', c: '#e3262b' }, { n: 'blue', c: '#2f7cf6' }, { n: 'yellow', c: '#ffd21f' },
  { n: 'green', c: '#3cbf4a' }, { n: 'orange', c: '#ff8a1f' }, { n: 'purple', c: '#9b5cff' },
  { n: 'pink', c: '#ff7ad9' }, { n: 'brown', c: '#8b5a2b' },
];
function playColours() {
  screen(); let last = null;
  runRounds('colours', async (round, tb) => {
    $app.innerHTML = ''; document.querySelectorAll('.balloons').forEach(e => e.remove());
    const count = round < 2 ? 3 : 4;
    let target; do { target = pick(COLOURS); } while (target === last); last = target;
    const set = shuffle([target, ...shuffle(COLOURS.filter(c => c !== target)).slice(0, count - 1)]);
    const p = el('div', 'prompt', `Pop the <span class="word" style="background:${target.c};color:${target.n === 'yellow' ? '#3a1d0b' : '#fff'}">${target.n.toUpperCase()}</span> balloon!`);
    p.style.cssText = 'position:fixed;top:13vh;left:0;right:0;margin:0';
    $app.appendChild(p);
    const layer = el('div', 'balloons'); document.body.appendChild(layer);
    const speech = `Pop the ${target.n} balloon!`;
    const items = set.map((c, i) => {
      const b = el('div', 'balloon'); b.style.background = c.c; b.style.borderBottomColor = c.c;
      const left = 22 + (i + 0.5) * (70 / count);
      b.style.left = `calc(${left}vw - 10vmin)`; b.style.top = `${36 + (i % 2) * 8}vh`;
      b.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-3vmin)' }], { duration: 1200 + i * 200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      layer.appendChild(b);
      return { node: b, right: c === target };
    });
    tb.onSpeak(() => say(speech));
    hero(speech); say(speech);
    return ask({ items, speech, rightClass: 'pop', praise: `That's ${target.n}!` });
  });
}

/* ---------- 2. counting: spots on a ladybug ---------- */
const SPOTS = [[32, 46], [68, 46], [24, 66], [76, 66], [38, 84], [62, 84], [40, 62], [60, 62]];
const NUMWORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function bugSVG(n) {
  const spots = shuffle(SPOTS).slice(0, n).map((s, i) => `<circle class="spot" data-i="${i}" cx="${s[0]}" cy="${s[1]}" r="7" fill="#1d1d1d"/>`).join('');
  return `<svg class="bigbug" viewBox="0 0 100 105">
    <line x1="40" y1="14" x2="30" y2="2" stroke="#1d1d1d" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="60" y1="14" x2="70" y2="2" stroke="#1d1d1d" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="30" cy="2" r="3" fill="#1d1d1d"/><circle cx="70" cy="2" r="3" fill="#1d1d1d"/>
    <ellipse cx="50" cy="22" rx="18" ry="13" fill="#1d1d1d"/>
    <circle cx="43" cy="19" r="4" fill="#fff"/><circle cx="57" cy="19" r="4" fill="#fff"/>
    <circle cx="44" cy="20" r="2" fill="#000"/><circle cx="58" cy="20" r="2" fill="#000"/>
    <path d="M44 27 Q50 31 56 27" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="50" cy="64" rx="40" ry="38" fill="#e3262b" stroke="#1d1d1d" stroke-width="2.5"/>
    <line x1="50" y1="27" x2="50" y2="101" stroke="#1d1d1d" stroke-width="2.5"/>
    <ellipse cx="34" cy="44" rx="8" ry="5" fill="#fff" opacity=".35"/>
    ${spots}</svg>`;
}
function playCount() {
  screen(); let last = 0;
  runRounds('count', async (round, tb) => {
    $app.innerHTML = '';
    const max = round < 2 ? 4 : 6;
    let n; do { n = 1 + rnd(max); } while (n === last); last = n;
    const speech = 'How many spots does the ladybug have?';
    $app.appendChild(el('div', 'prompt', 'How many spots? 🐞'));
    const wrap = el('div', 'bugwrap', bugSVG(n));
    // tap the spots to count them out loud
    let counted = 0;
    wrap.querySelectorAll('.spot').forEach(s => tap(s, () => {
      if (s.dataset.done) return; s.dataset.done = 1; counted++;
      s.setAttribute('fill', '#ffd21f'); sfx.tick(counted); say(String(counted));
    }));
    let opts = new Set([n]); while (opts.size < 3) { const o = 1 + rnd(Math.max(max, 4)); opts.add(o); }
    opts = [...opts].sort((a, b) => a - b);
    const nums = el('div', 'nums');
    const items = opts.map(o => { const c = el('button', 'card', String(o)); nums.appendChild(c); return { node: c, right: o === n }; });
    wrap.appendChild(nums); $app.appendChild(wrap);
    tb.onSpeak(() => say(speech + ' Tap the spots to count them.'));
    hero('Count the spots!'); say(speech + ' Tap the spots to count them!');
    const count = [...Array(n)].map((_, i) => i + 1).join(', ');
    return ask({ items, speech, praise: `${count}. ${NUMWORDS[n]} spots!` });
  });
}

/* ---------- 3. letters ---------- */
const LETTERS = {
  A: ['🍎', 'Apple'], B: ['🐝', 'Bee'], C: ['🐱', 'Cat'], D: ['🐶', 'Dog'], E: ['🥚', 'Egg'],
  F: ['🐟', 'Fish'], G: ['🍇', 'Grapes'], H: ['🎩', 'Hat'], I: ['🍦', 'Ice cream'], J: ['🕹️', 'Joystick'],
  K: ['🔑', 'Key'], L: ['🦁', 'Lion'], M: ['🌙', 'Moon'], N: ['👃', 'Nose'], O: ['🐙', 'Octopus'],
  P: ['🐷', 'Pig'], Q: ['👸', 'Queen'], R: ['🌈', 'Rainbow'], S: ['☀️', 'Sun'], T: ['🐢', 'Turtle'],
  U: ['☂️', 'Umbrella'], V: ['🎻', 'Violin'], W: ['🍉', 'Watermelon'], Y: ['💛', 'Yellow'], Z: ['🦓', 'Zebra'],
};
function letterPool() {
  // her own initial comes up more often
  const keys = Object.keys(LETTERS);
  const init = (CONFIG.name || '').charAt(0).toUpperCase();
  return LETTERS[init] ? keys.concat([init, init, init]) : keys;
}
function playLetters() {
  screen(); let last = null;
  runRounds('letters', async (round, tb) => {
    $app.innerHTML = '';
    let L; do { L = pick(letterPool()); } while (L === last); last = L;
    const [emo, word] = LETTERS[L];
    const others = shuffle(Object.keys(LETTERS).filter(k => k !== L)).slice(0, 2);
    const set = shuffle([L, ...others]);
    const mine = CONFIG.name && CONFIG.name[0].toUpperCase() === L ? ` Just like ${CONFIG.name}!` : '';
    const speech = `Find the letter ${L}. ${L} is for ${word}.`;
    $app.appendChild(el('div', 'prompt', `Find <span class="word" style="background:#fff;font-size:9vmin">${L}</span> <span style="font-size:9vmin">${emo}</span>`));
    const row = el('div', 'choices');
    const cols = ['#e3262b', '#2f7cf6', '#3cbf4a', '#9b5cff', '#ff8a1f'];
    const items = set.map((k, i) => { const c = el('button', 'card', k); c.style.color = cols[(i + round) % cols.length]; row.appendChild(c); return { node: c, right: k === L }; });
    $app.appendChild(row);
    tb.onSpeak(() => say(speech));
    hero(`${L} is for ${word}!`); say(speech);
    return ask({ items, speech: `Find the letter ${L}.`, praise: `${L} for ${word}!${mine}` });
  });
}

/* ---------- 4. shapes ---------- */
const SHAPES = {
  circle:   '<circle cx="50" cy="50" r="42"/>',
  square:   '<rect x="10" y="10" width="80" height="80" rx="4"/>',
  triangle: '<polygon points="50,8 94,90 6,90"/>',
  star:     '<polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38"/>',
  heart:    '<path d="M50 90 C10 62 4 40 14 24 C24 8 44 10 50 26 C56 10 76 8 86 24 C96 40 90 62 50 90Z"/>',
  rectangle:'<rect x="4" y="26" width="92" height="48" rx="4"/>',
  diamond:  '<polygon points="50,4 92,50 50,96 8,50"/>',
  oval:     '<ellipse cx="50" cy="50" rx="44" ry="30"/>',
};
function shapeSVG(k, col) { return `<svg viewBox="0 0 100 100"><g fill="${col}" stroke="#3a1d0b" stroke-width="3">${SHAPES[k]}</g></svg>`; }
function playShapes() {
  screen(); let last = null;
  runRounds('shapes', async (round, tb) => {
    $app.innerHTML = '';
    const pool = round < 2 ? ['circle', 'square', 'triangle', 'star', 'heart'] : Object.keys(SHAPES);
    let k; do { k = pick(pool); } while (k === last); last = k;
    const set = shuffle([k, ...shuffle(pool.filter(x => x !== k)).slice(0, 2)]);
    const speech = `Find the ${k}!`;
    $app.appendChild(el('div', 'prompt', `Find the ${k.toUpperCase()}!`));
    const row = el('div', 'choices');
    const items = set.map(s => { const c = el('button', 'card', shapeSVG(s, pick(COLOURS).c)); row.appendChild(c); return { node: c, right: s === k }; });
    $app.appendChild(row);
    tb.onSpeak(() => say(speech));
    hero(speech); say(speech);
    return ask({ items, speech, praise: `That's the ${k}!` });
  });
}

/* ---------- 5. bubbles: free play ---------- */
function playBubbles() {
  screen();
  const tb = topbar(false);
  tb.onSpeak(() => say('Pop the bubbles!'));
  hero('Pop the bubbles!'); say('Pop all the bubbles!');
  const friends = ['🐞', '🦋', '⭐', '🐝', '🌸', '🍓', '🐠', ''];
  let popped = 0, alive = true;
  cleanup.push(() => alive = false);
  function spawn() {
    if (!alive) return;
    const size = 14 + rnd(12);
    const b = el('div', 'bub', Math.random() < 0.45 ? pick(friends) : '');
    b.style.width = b.style.height = size + 'vmin'; b.style.fontSize = size * 0.5 + 'vmin';
    b.style.left = 5 + Math.random() * 80 + 'vw'; b.style.top = '105vh';
    document.body.appendChild(b);
    const dur = 6000 + rnd(4000), sway = (Math.random() * 16 - 8);
    const an = b.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${sway}vw,-125vh)` }], { duration: dur, easing: 'linear' });
    an.onfinish = () => b.remove();
    tap(b, () => {
      an.pause(); sfx.pop(); popped++;
      const [x, y] = centre(b); starAt(x, y, pick(['✨', '⭐', '💖']));
      b.style.transition = '.2s'; b.style.transform = getComputedStyle(b).transform + ' scale(1.5)'; b.style.opacity = 0;
      setTimeout(() => b.remove(), 220);
      if (popped % 10 === 0) { say(`${popped} bubbles! ${pick(PRAISE)}`); hero(`${popped} bubbles!`, 'happy'); confetti(30); }
    });
  }
  const iv = setInterval(spawn, 700); spawn(); spawn();
  cleanup.push(() => clearInterval(iv));
}

/* ---------- 6. birthday cake ---------- */
function playCake() {
  screen();
  const tb = topbar(false);
  const age = CONFIG.age, name = CONFIG.name;
  const speech = `Tap the candles to blow them out!`;
  tb.onSpeak(() => say(speech));
  $app.appendChild(el('div', 'prompt hbd', name ? `Happy Birthday ${name}!` : 'Happy Birthday!'));
  const spacing = 70 / Math.max(age, 1);
  let candles = '';
  for (let i = 0; i < age; i++) {
    const x = 15 + spacing * (i + 0.5);
    const col = ['#ff7ad9', '#2f7cf6', '#ffd21f', '#3cbf4a', '#9b5cff'][i % 5];
    candles += `<rect x="${x - 2.5}" y="26" width="5" height="18" fill="${col}" stroke="#3a1d0b" stroke-width="1"/>
      <g class="flame" data-i="${i}"><ellipse cx="${x}" cy="20" rx="6" ry="9" fill="transparent"/><path d="M${x} 11 C${x + 5} 18 ${x + 4} 24 ${x} 25 C${x - 4} 24 ${x - 5} 18 ${x} 11Z" fill="#ffb21f"/><path d="M${x} 16 C${x + 2} 20 ${x + 2} 23 ${x} 24 C${x - 2} 23 ${x - 2} 20 ${x} 16Z" fill="#fff3a1"/></g>`;
  }
  const box = el('div', 'cakebox', `<svg viewBox="0 0 100 80">
    <ellipse cx="50" cy="76" rx="46" ry="4" fill="#fff" stroke="#3a1d0b" stroke-width="1"/>
    <rect x="12" y="44" width="76" height="31" rx="4" fill="#ff9fd0" stroke="#3a1d0b" stroke-width="1.5"/>
    <path d="M12 52 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 4 0 V46 H12Z" fill="#fff"/>
    <circle cx="24" cy="64" r="3.5" fill="#e3262b"/><circle cx="40" cy="67" r="3.5" fill="#e3262b"/><circle cx="58" cy="64" r="3.5" fill="#e3262b"/><circle cx="76" cy="67" r="3.5" fill="#e3262b"/>
    <circle cx="23" cy="63" r=".9" fill="#000"/><circle cx="25.5" cy="65" r=".9" fill="#000"/><circle cx="39" cy="66" r=".9" fill="#000"/><circle cx="41.5" cy="68" r=".9" fill="#000"/>
    <circle cx="57" cy="63" r=".9" fill="#000"/><circle cx="59.5" cy="65" r=".9" fill="#000"/><circle cx="75" cy="66" r=".9" fill="#000"/><circle cx="77.5" cy="68" r=".9" fill="#000"/>
    ${candles}</svg>`);
  $app.appendChild(box);
  hero('Blow out the candles!'); say(`Happy birthday${name ? ' ' + name : ''}! ` + speech);
  let left = age;
  box.querySelectorAll('.flame').forEach(f => tap(f, async () => {
    if (f.classList.contains('out')) return;
    f.classList.add('out'); left--; sfx.pop();
    const [x, y] = centre(f); starAt(x, y, '💨');
    if (left > 0) { say(String(age - left)); return; }
    await wait(300);
    hero(name ? `Happy Birthday ${name}!` : 'Happy Birthday!', 'happy');
    const len = sfx.birthday();
    let n = 0; const iv = setInterval(() => { confetti(40); if (++n > len) clearInterval(iv); }, 1000);
    cleanup.push(() => clearInterval(iv));
    await wait(len * 1000 + 300);
    if (!document.body.contains(box)) return;
    store.add('cake');
    say(`Happy birthday${name ? ' ' + name : ''}! You are ${NUMWORDS[age]} today!`);
    const again = el('button', 'big', '🕯️ Light them again'); again.style.marginTop = '3vmin';
    tap(again, () => { sfx.pop(); playCake(); });
    $app.appendChild(again);
  }));
}

/* ---------- go ---------- */
document.getElementById('heroImg').addEventListener('dragstart', e => e.preventDefault());
showTitle();
