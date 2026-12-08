/* Imaani's Ladybug Adventure (v3: + Sparkle Squad cheer team and Makeover studio) — a learning game for little ones.
   v1 lives in ../ladybug/ and is left as it was. */
'use strict';

const CONFIG = { name: 'Imaani', age: 4 };
(() => {
  const q = new URLSearchParams(location.search);
  if (q.get('name')) CONFIG.name = q.get('name').slice(0, 20);
  if (q.get('age')) CONFIG.age = Math.max(1, Math.min(9, parseInt(q.get('age'), 10) || CONFIG.age));
})();

const ROUNDS = 5, MAXLVL = 3;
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
function tap(e, fn) {
  let busy = false;
  e.addEventListener('pointerdown', ev => { ev.preventDefault(); if (busy) return; busy = true; setTimeout(() => busy = false, 250); fn(ev); });
}

/* ---------- saved progress ---------- */
const KEY = 'imaani-v3';
const store = {
  all() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} },
  get(k, d) { const v = store.all()[k]; return v == null ? d : v; },
  set(k, v) { const s = store.all(); s[k] = v; store.save(s); },
};
const level = id => store.get('lvl-' + id, 1);
const stars = id => store.get('stars-' + id, 0);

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
  pop() { tone(900 + rnd(400), 0, 0.08, 'square', 0.08); tone(1600, 0.03, 0.06, 'sine', 0.06); },
  tick(n) { tone(440 + n * 60, 0, 0.15, 'sine', 0.16); },
  jump() { const a = audio(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.15); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.25); },
  coin() { tone(988, 0, 0.08, 'square', 0.08); tone(1319, 0.08, 0.25, 'square', 0.08); },
  bump() { tone(120, 0, 0.2, 'sawtooth', 0.12); },
  flip() { tone(600, 0, 0.06, 'sine', 0.12); },
  fanfare() { [[523,0],[523,.15],[523,.3],[659,.45],[784,.7],[659,.95],[784,1.1],[1047,1.3]].forEach(([f,t]) => tone(f, t, 0.3, 'square', 0.08)); },
  birthday() {
    const N = { G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784 };
    const song = [['G4',.75],['G4',.25],['A4',1],['G4',1],['C5',1],['B4',2],['G4',.75],['G4',.25],['A4',1],['G4',1],['D5',1],['C5',2],
                  ['G4',.75],['G4',.25],['G5',1],['E5',1],['C5',1],['B4',1],['A4',2],['F5',.75],['F5',.25],['E5',1],['C5',1],['D5',1],['C5',2]];
    let t = 0; const beat = 0.42;
    song.forEach(([n, d]) => { tone(N[n], t, d * beat * 0.95, 'triangle', 0.2); t += d * beat; });
    return t;
  },
};

/* ---------- background music (original little tune, made on the fly) ---------- */
const music = {
  on: store.get('music', true), playing: false, timer: null, next: 0, step: 0, gain: null,
  start() {
    if (!this.on || this.playing) return;
    const a = audio(); if (!a) return;
    this.playing = true; this.next = a.currentTime + 0.1; this.step = 0;
    this.gain = a.createGain(); this.gain.gain.value = 1; this.gain.connect(a.destination);
    this.timer = setInterval(() => this.tick(), 40);
  },
  stop() { this.playing = false; clearInterval(this.timer); if (this.gain) { try { this.gain.disconnect(); } catch (e) {} this.gain = null; } },
  toggle() { this.on = !this.on; store.set('music', this.on); this.on ? this.start() : this.stop(); document.querySelectorAll('.mbtn').forEach(b => b.textContent = this.on ? '🎵' : '🔇'); },
  // 8 bars: C F G C Am F G C, eighth notes
  chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [60, 64, 67]],
  pats: [[0, 1, 2, 1, 3, -1, 2, -1], [2, -1, 1, 0, 1, 2, 3, -1], [0, 2, 1, 2, 3, 2, 1, -1], [3, 2, 1, 0, 1, -1, 0, -1]],
  tick() {
    const a = ac; if (!a || !this.gain) return;
    const eighth = 60 / 112 / 2;
    while (this.next < a.currentTime + 0.25) {
      const bar = Math.floor(this.step / 8) % 8, pos = this.step % 8, ch = this.chords[bar];
      const pat = this.pats[bar % 4], idx = pat[pos];
      const f = m => 440 * Math.pow(2, (m - 69) / 12);
      if (idx >= 0) this.note(f(idx === 3 ? ch[0] + 12 : ch[idx]) * 2, this.next, eighth * 0.9, 'square', 0.022);
      if (pos % 4 === 0) this.note(f(ch[0] - 12), this.next, eighth * 3.5, 'triangle', 0.07);
      if (pos % 2 === 1) this.note(f(ch[pos % 4 === 1 ? 1 : 2]), this.next, eighth * 0.6, 'triangle', 0.03);
      this.next += eighth; this.step++;
    }
  },
  note(freq, t, dur, type, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.gain); o.start(t); o.stop(t + dur + 0.05);
  },
};
function musicButton() {
  const b = el('button', 'round mbtn musicbtn', music.on ? '🎵' : '🔇');
  tap(b, () => { audio(); music.toggle(); });
  return b;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) music.stop(); else if (music.on && ac) music.start(); });

/* ---------- voice (prefers a female English voice; can be changed in ⚙️) ---------- */
const FEMALE = /female|woman|samantha|karen|moira|tessa|fiona|serena|kate|martha|susan|victoria|allison|ava|zoe|libby|sonia|hazel|emma|amy|joanna|salli|kimberly|ivy|kendra|aria|jenny|catherine|stephanie|flo|shelley|sandy|grandma|nicky|x-gba|x-gbc|x-gbg|x-sfg|x-iob|x-iog|x-tpc|x-tpf|en-gb-language|uk english female/i;
const MALE = /\bmale\b|daniel|arthur|oliver|rishi|fred|alex\b|\btom\b|aaron|gordon|reed|rocko|eddy|grandpa|ralph|albert|junior|x-gbb|x-gbd|x-iol|x-iom|x-tpd|david|george|ryan|guy|thomas|brian|matthew|joey|justin|russell|geraint/i;
let voices = [], voice = null;
function loadVoice() {
  if (!('speechSynthesis' in window)) return;
  voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  const saved = store.get('voice', '');
  const score = v => (FEMALE.test(v.name) ? 10 : 0) - (MALE.test(v.name) ? 20 : 0) + (/en-GB/i.test(v.lang) ? 3 : 0) + (v.localService ? 1 : 0);
  voice = voices.find(v => v.name === saved) || voices.slice().sort((a, b) => score(b) - score(a))[0] || null;
}
if ('speechSynthesis' in window) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
function isFemale(v) { return FEMALE.test(v.name) && !MALE.test(v.name); }
function say(text, opts = {}) {
  if (!('speechSynthesis' in window)) return;
  try {
    if (!opts.queue) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-GB';
    u.rate = opts.rate || 0.9;
    u.pitch = voice && isFemale(voice) ? 1.15 : 1.45;   // raise pitch if we only have a male voice
    speechSynthesis.speak(u);
  } catch (e) {}
}
function voicePanel() {
  loadVoice();
  const p = el('div', 'panel');
  const close = el('button', 'close', 'Done'); tap(close, () => p.remove());
  p.append(close, el('h2', null, 'Grown-ups: choose Ladybug\'s voice'));
  if (!voices.length) p.append(el('p', null, 'This browser has no voices. On a Fire tablet, check Settings → Accessibility → Text-to-Speech.'));
  voices.forEach(v => {
    const row = el('div', 'vrow' + (voice && v.name === voice.name ? ' sel' : ''));
    row.append(el('span', 'nm', `${v.name} <small>(${v.lang})</small> ${isFemale(v) ? '<span class="tag">female</span>' : ''}`));
    const tr = el('button', null, '▶ Try'); tap(tr, () => { const old = voice; voice = v; say(`Hello ${CONFIG.name}! I'm Ladybug!`); voice = old; });
    const use = el('button', null, 'Use'); tap(use, () => { voice = v; store.set('voice', v.name); say('Yay! I will use this voice.'); p.remove(); voicePanel(); });
    row.append(tr, use); p.append(row);
  });
  const rs = el('button', null, 'Reset progress (levels and stars)'); rs.style.cssText = 'margin-top:3vmin;font-size:3vmin;padding:1.5vmin 3vmin;border-radius:2vmin;background:#eee';
  tap(rs, () => { const v = store.get('voice', ''); store.save({ voice: v }); p.remove(); showTitle(); });
  p.append(rs);
  document.body.appendChild(p);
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
  } else if (mood === 'sad') $hero.classList.add('sad');
}
['idle', 'jump', 'happy', 'ball'].forEach(n => { new Image().src = `assets/lb-${n}.png`; });

/* ---------- effects ---------- */
const PRAISE = ['Well done!', 'Brilliant!', 'Amazing!', 'You did it!', 'Super star!', 'Yay!', 'Fantastic!', `Clever ${CONFIG.name}!`, 'Wow!'];
const TRY = ['Oops! Try again!', 'Nearly! Try again!', 'Have another go!'];
const COLS = ['#e3262b', '#ffcf1f', '#3aa0ff', '#5ad15a', '#ff7ad9', '#ff8a1f', '#9b5cff'];
function confetti(n = 60) {
  for (let i = 0; i < n; i++) {
    const c = el('div', 'confetti');
    c.style.left = Math.random() * 100 + 'vw'; c.style.background = pick(COLS);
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

/* ---------- screens ---------- */
let cleanup = [];
function screen() {
  cleanup.forEach(f => f()); cleanup = [];
  $app.innerHTML = ''; $fx.innerHTML = '';
  document.querySelectorAll('.balloons,.bub,.topbar,.gear,.musicbtn,.panel,#run,.puzlayer').forEach(e => e.remove());
  $hero.classList.remove('hidden');
  squad.hide();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function topbar(progress, total = ROUNDS, home = true) {
  const bar = el('div', 'topbar');
  const h = el('button', 'round', '🏠'); tap(h, () => { sfx.pop(); showHome(); });
  if (!home) h.style.visibility = 'hidden';
  bar.appendChild(h);
  let st = null;
  if (progress) { st = el('div', 'stars'); bar.appendChild(st); }
  const right = el('div'); right.style.cssText = 'display:flex;gap:2vmin';
  const mb = musicButton(); mb.classList.remove('musicbtn');
  const spk = el('button', 'round', '🔊'); right.append(mb, spk); bar.appendChild(right);
  let speakFn = () => {}; tap(spk, () => speakFn());
  document.body.appendChild(bar);
  return {
    stars(n) { if (st) st.textContent = total > 10 ? `⭐ ${n} / ${total}` : '⭐'.repeat(n) + '☆'.repeat(Math.max(0, total - n)); },
    onSpeak(fn) { speakFn = fn; },
  };
}

/* ---------- title ---------- */
function showTitle() {
  screen();
  $hero.classList.add('hidden');
  const img = el('img'); img.src = 'assets/lb-ball.png'; img.style.cssText = 'height:28vmin;animation:spin 6s linear infinite;margin-bottom:2vmin';
  const t = el('h1', 'title', `${CONFIG.name}'s<br>Ladybug Adventure`);
  const s = el('p', 'sub', `Happy Birthday ${CONFIG.name}! 🎂 With the Sparkle Squad!`);
  const b = el('button', 'big', '▶ PLAY');
  tap(b, () => { audio(); sfx.yay(); music.start(); say(`Hello ${CONFIG.name}! Happy birthday! Let's play!`); showHome(); });
  $app.append(img, t, s, b);
  const mb = musicButton(); mb.style.cssText = 'position:fixed;left:2vmin;bottom:2vmin;z-index:5'; document.body.appendChild(mb);
  const g = el('button', 'round gear', '⚙️'); tap(g, voicePanel); document.body.appendChild(g);
  setTimeout(() => squad.party(0), 300);
  g.style.bottom = 'auto'; g.style.top = '2vmin';
}

/* ---------- home ---------- */
const GAMES = [
  { id: 'colours', icon: '🎈', label: 'Colours', run: () => playColours() },
  { id: 'count',   icon: '🐞', label: 'Numbers', run: () => playCount() },
  { id: 'letters', icon: '🔤', label: 'Letters', run: () => playLetters() },
  { id: 'sounds',  icon: '👂', label: 'Sounds', run: () => playSounds() },
  { id: 'run',     icon: '🏃‍♀️', label: 'Bug Run', run: () => playRun() },
  { id: 'shapes',  icon: '🔷', label: 'Shapes', run: () => playShapes() },
  { id: 'memory',  icon: '🃏', label: 'Memory', run: () => playMemory() },
  { id: 'puzzle',  icon: '🧩', label: 'Puzzle', run: () => playPuzzle() },
  { id: 'studio',  icon: '💄', label: 'Makeover', run: () => playStudio() },
  { id: 'bubbles', icon: '', label: 'Bubbles', run: () => playBubbles() },
  { id: 'cake',    icon: '🎂', label: 'Party!', run: () => playCake() },
];
function bubbleIcon() {
  return `<svg viewBox="0 0 100 100" style="width:9.5vmin;height:9.5vmin"><circle cx="40" cy="55" r="30" fill="#bfe9ff" stroke="#6cc4f5" stroke-width="4"/><circle cx="74" cy="28" r="16" fill="#bfe9ff" stroke="#6cc4f5" stroke-width="4"/><circle cx="30" cy="44" r="7" fill="#fff"/><circle cx="69" cy="23" r="4" fill="#fff"/></svg>`;
}
function showHome() {
  screen();
  const tb = topbar(false, 0, false);
  const greet = `What shall we play, ${CONFIG.name}? Tap a picture!`;
  tb.onSpeak(() => say(greet));
  const m = el('div', 'menu');
  GAMES.forEach(g => {
    const t = el('button', 'tile' + (g.id === 'cake' ? ' cake' : g.id === 'run' ? ' run' : g.id === 'studio' ? ' studio' : ''), `<div class="ic">${g.icon || bubbleIcon()}</div>${g.label}`);
    if (!['bubbles', 'cake', 'studio'].includes(g.id)) {
      const L = level(g.id);
      t.appendChild(el('div', 'lvl', '●'.repeat(L) + '○'.repeat(MAXLVL - L)));
    }
    if (stars(g.id)) t.appendChild(el('div', 'got', '⭐'));
    tap(t, () => { sfx.pop(); say(g.label); g.run(); });
    m.appendChild(t);
  });
  $app.appendChild(m);
  hero('What shall we play?');
  say(greet);
}

/* ---------- round runner ---------- */
async function runRounds(id, makeRound) {
  const tb = topbar(true);
  const L = level(id);
  let done = 0; tb.stars(0);
  const token = {}; cleanup.push(() => token.dead = true);
  while (done < ROUNDS) {
    const ok = await makeRound(done, tb, L);
    if (token.dead) return;
    if (ok) { done++; tb.stars(done); }
  }
  await wait(400); if (token.dead) return;
  finish(id);
}
async function finish(id) {
  screen();
  const g = GAMES.find(x => x.id === id);
  store.set('stars-' + id, stars(id) + 1);
  const before = level(id);
  const up = before < MAXLVL;
  if (up) store.set('lvl-' + id, before + 1);
  sfx.fanfare(); confetti(90);
  $app.append(el('div', 'reward', '🌟'), el('p', 'title', 'You won a star!'));
  if (up) $app.append(el('p', 'lvlup', `Level ${before + 1} unlocked! ${'●'.repeat(before + 1)}`));
  const again = el('button', 'big', up ? `Play level ${before + 1}` : 'Play again');
  const home = el('button', 'round', '🏠'); home.style.cssText = 'margin-top:4vmin;width:16vmin;height:16vmin';
  tap(again, () => { sfx.pop(); g.run(); });
  tap(home, () => { sfx.pop(); showHome(); });
  $app.append(again, home);
  hero('Hooray!', 'happy'); squad.party(0);
  say(`Hooray! ${pick(PRAISE)} You won a star!` + (up ? ` Level ${before + 1} is ready!` : ''));
}
function ask(o) {
  return new Promise(resolve => {
    let tries = 0, over = false;
    cleanup.push(() => { over = true; resolve(false); });
    o.items.forEach(it => {
      tap(it.node, async () => {
        if (over) return;
        if (it.right) {
          over = true;
          if (it.node.getAnimations) it.node.getAnimations().forEach(a => a.cancel());
          it.node.classList.add(o.rightClass || 'right');
          const [x, y] = centre(it.node); starAt(x, y);
          sfx.yay(); confetti(25); squad.cheer();
          const p = pick(PRAISE);
          hero(p, 'happy'); say(o.praise ? o.praise + ' ' + p : p);
          await wait(o.pause || 1800);
          resolve(true);
        } else {
          tries++;
          sfx.oops(); hero(pick(TRY), 'sad');
          it.node.classList.remove('wrong'); void it.node.offsetWidth; it.node.classList.add('wrong');
          say((o.wrongSay ? o.wrongSay(it) + ' ' : 'Try again! ') + o.speech);
          if (tries >= 2) o.items.forEach(x => { if (!x.right && x.node !== it.node) x.node.classList.add('wrong'); });
        }
      });
    });
  });
}
function cards(list, cls = 'card') {
  const row = el('div', 'choices');
  const items = list.map(x => { const c = el('button', cls, x.html); if (x.color) c.style.color = x.color; row.appendChild(c); return { node: c, right: !!x.right, data: x }; });
  return { row, items };
}

/* ---------- 1. colours ---------- */
const COLOURS = [
  { n: 'red', c: '#e3262b' }, { n: 'blue', c: '#2f7cf6' }, { n: 'yellow', c: '#ffd21f' },
  { n: 'green', c: '#3cbf4a' }, { n: 'orange', c: '#ff8a1f' }, { n: 'purple', c: '#9b5cff' },
  { n: 'pink', c: '#ff7ad9' }, { n: 'brown', c: '#8b5a2b' }, { n: 'white', c: '#ffffff' }, { n: 'black', c: '#222222' },
];
const COL = n => COLOURS.find(c => c.n === n);
const MIXES = [['red', 'yellow', 'orange'], ['blue', 'yellow', 'green'], ['red', 'blue', 'purple'], ['red', 'white', 'pink']];
function playColours() {
  screen(); let last = null;
  runRounds('colours', async (round, tb, L) => {
    $app.innerHTML = ''; document.querySelectorAll('.balloons').forEach(e => e.remove());
    if (L >= 3 && round % 2 === 1) {      // colour mixing
      const [a, b, r] = pick(MIXES);
      const speech = `What colour do ${a} and ${b} make?`;
      $app.appendChild(el('div', 'prompt', 'Mix the colours!'));
      $app.appendChild(el('div', 'mix', `<div class="blob" style="background:${COL(a).c}"></div>+<div class="blob" style="background:${COL(b).c}"></div>= ?`));
      const opts = shuffle([r, ...shuffle(['orange', 'green', 'purple', 'pink', 'brown'].filter(x => x !== r)).slice(0, 2)]);
      const { row, items } = cards(opts.map(o => ({ html: `<div class="blob" style="background:${COL(o).c}"></div>`, right: o === r })), 'card sm');
      $app.appendChild(row);
      tb.onSpeak(() => say(speech)); hero(speech); say(speech);
      return ask({ items, speech, praise: `${a} and ${b} make ${r}!`, pause: 2600 });
    }
    const pool = L === 1 ? COLOURS.slice(0, 7) : COLOURS;
    const count = L === 1 ? 3 : L === 2 ? 4 : 5;
    let target; do { target = pick(pool); } while (target === last); last = target;
    const set = shuffle([target, ...shuffle(pool.filter(c => c !== target)).slice(0, count - 1)]);
    const dark = ['yellow', 'white'].includes(target.n);
    const p = el('div', 'prompt', `Pop the <span class="word" style="background:${target.c};color:${dark ? '#3a1d0b' : '#fff'}">${target.n.toUpperCase()}</span> balloon!`);
    p.style.cssText = 'position:fixed;top:13vh;left:0;right:0;margin:0';
    $app.appendChild(p);
    const layer = el('div', 'balloons'); document.body.appendChild(layer);
    const speech = `Pop the ${target.n} balloon!`;
    const items = set.map((c, i) => {
      const b = el('div', 'balloon'); b.style.background = c.c; b.style.borderBottomColor = c.c;
      if (c.n === 'white') b.style.border = '.3vmin solid #ccc';
      const left = 22 + (i + 0.5) * (72 / count);
      b.style.left = `calc(${left}vw - 10vmin)`; b.style.top = `${36 + (i % 2) * 8}vh`;
      const drift = L >= 2 ? [{ transform: 'translate(-4vw,0)' }, { transform: 'translate(4vw,-4vmin)' }] : [{ transform: 'translateY(0)' }, { transform: 'translateY(-3vmin)' }];
      b.animate(drift, { duration: (L >= 2 ? 1700 : 1200) + i * 250, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      layer.appendChild(b);
      return { node: b, right: c === target };
    });
    tb.onSpeak(() => say(speech)); hero(speech); say(speech);
    return ask({ items, speech, rightClass: 'pop', praise: `That's ${target.n}!` });
  });
}

/* ---------- 2. numbers ---------- */
const SPOTS = [[32, 46], [68, 46], [24, 66], [76, 66], [38, 84], [62, 84], [40, 62], [60, 62], [50, 46], [50, 95]];
const NUMWORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function bugSVG(n, cls = 'bigbug') {
  const pos = shuffle(SPOTS).slice(0, n);
  return `<svg class="${cls}" viewBox="0 0 100 105">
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
    ${pos.map((s, i) => `<circle class="spot" cx="${s[0]}" cy="${s[1]}" r="6.5" fill="#1d1d1d"/>`).join('')}</svg>`;
}
const miniBug = '<svg viewBox="0 0 40 36" style="width:9vmin;height:8vmin"><ellipse cx="20" cy="8" rx="7" ry="6" fill="#1d1d1d"/><ellipse cx="20" cy="21" rx="15" ry="13" fill="#e3262b" stroke="#1d1d1d" stroke-width="2"/><line x1="20" y1="9" x2="20" y2="34" stroke="#1d1d1d" stroke-width="2"/><circle cx="13" cy="18" r="3" fill="#1d1d1d"/><circle cx="27" cy="18" r="3" fill="#1d1d1d"/><circle cx="14" cy="27" r="2.5" fill="#1d1d1d"/><circle cx="26" cy="27" r="2.5" fill="#1d1d1d"/></svg>';
function numChoices(n, max, k) {
  const s = new Set([n]); while (s.size < k) s.add(Math.max(1, Math.min(max, n + rnd(5) - 2)) || 1 + rnd(max));
  let guard = 0; while (s.size < k && guard++ < 50) s.add(1 + rnd(max));
  return [...s].sort((a, b) => a - b);
}
function playCount() {
  screen(); let last = 0;
  runRounds('count', async (round, tb, L) => {
    $app.innerHTML = '';
    if (L >= 3 && round % 2 === 1) {      // adding up
      const a = 1 + rnd(4), b = 1 + rnd(3), n = a + b;
      const speech = `${a} ladybugs, and ${b} more. How many altogether?`;
      $app.appendChild(el('div', 'prompt', 'How many altogether?'));
      $app.appendChild(el('div', 'sumrow', miniBug.repeat(a) + ' + ' + miniBug.repeat(b)));
      const { row, items } = cards(numChoices(n, 8, 3).map(o => ({ html: String(o), right: o === n })), 'card sm');
      $app.appendChild(row);
      tb.onSpeak(() => say(speech)); hero('Add them up!'); say(speech);
      return ask({ items, speech, praise: `${a} and ${b} make ${n}!`, pause: 2400 });
    }
    const max = L === 1 ? 5 : 10, min = L === 1 ? 1 : 4;
    let n; do { n = min + rnd(max - min + 1); } while (n === last); last = n;
    const speech = 'How many spots does the ladybug have?';
    $app.appendChild(el('div', 'prompt', 'How many spots? 🐞'));
    const wrap = el('div', 'bugwrap', bugSVG(n));
    let counted = 0;
    wrap.querySelectorAll('.spot').forEach(s => tap(s, () => {
      if (s.dataset.done) return; s.dataset.done = 1; counted++;
      s.setAttribute('fill', '#ffd21f'); sfx.tick(counted); say(String(counted));
    }));
    const nums = el('div', 'nums');
    const items = numChoices(n, max, L === 1 ? 3 : 4).map(o => { const c = el('button', 'card', String(o)); nums.appendChild(c); return { node: c, right: o === n }; });
    wrap.appendChild(nums); $app.appendChild(wrap);
    tb.onSpeak(() => say(speech + ' Tap the spots to count them.'));
    hero('Count the spots!'); say(speech + ' Tap the spots to count them!');
    const count = [...Array(n)].map((_, i) => i + 1).join(', ');
    return ask({ items, speech, praise: `${count}. ${NUMWORDS[n]} spots!`, pause: 1800 + n * 250 });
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
const NAME_LETTERS = [...new Set(CONFIG.name.toUpperCase().replace(/[^A-Z]/g, ''))].filter(k => LETTERS[k]);
const CARDCOLS = ['#e3262b', '#2f7cf6', '#3cbf4a', '#9b5cff', '#ff8a1f'];
function playLetters() {
  screen(); let last = null;
  runRounds('letters', async (round, tb, L) => {
    $app.innerHTML = '';
    // the letters of her name come up more often
    const pool = Object.keys(LETTERS).concat(NAME_LETTERS, NAME_LETTERS);
    let K; do { K = pick(pool); } while (K === last); last = K;
    const [emo, word] = LETTERS[K];
    const k = K.toLowerCase();
    const n = L === 1 ? 3 : 4;
    const others = shuffle(Object.keys(LETTERS).filter(x => x !== K)).slice(0, n - 1);
    const inName = NAME_LETTERS.includes(K) ? ` It's in ${CONFIG.name}!` : '';
    let speech, promptHTML, show = x => x;
    if (L === 1) { speech = `Find the letter ${K}. ${K} is for ${word}.`; promptHTML = `Find <span class="word" style="background:#fff;font-size:9vmin">${K}</span> <span style="font-size:9vmin">${emo}</span>`; }
    else if (L === 2) { speech = `Find the little letter ${k}. ${k} is for ${word}.`; promptHTML = `Find little <span class="word" style="background:#fff;font-size:9vmin">${k}</span> <span style="font-size:9vmin">${emo}</span>`; show = x => x.toLowerCase(); }
    else { speech = `Big ${K}. Find its little letter!`; promptHTML = `Big <span class="word" style="background:#fff;font-size:9vmin">${K}</span> → little ?`; show = x => x.toLowerCase(); }
    $app.appendChild(el('div', 'prompt', promptHTML));
    const { row, items } = cards(shuffle([K, ...others]).map((x, i) => ({ html: show(x), right: x === K, color: CARDCOLS[(i + round) % 5] })));
    $app.appendChild(row);
    tb.onSpeak(() => say(speech)); hero(`${K} is for ${word}!`); say(speech);
    return ask({ items, speech: L === 1 ? `Find the letter ${K}.` : `Find little ${k}.`, praise: `${K} for ${word}!${inName}` });
  });
}

/* ---------- 4. sounds (intro phonics, Jolly Phonics order) ---------- */
// say-able sound + example words with pictures
const PHON = {
  s: ['sss', [['☀️', 'sun'], ['🐍', 'snake'], ['🧦', 'sock']]],
  a: ['a', [['🍎', 'apple'], ['🐜', 'ant']]],
  t: ['tuh', [['🐯', 'tiger'], ['⛺', 'tent'], ['🐢', 'turtle']]],
  p: ['puh', [['🐷', 'pig'], ['🐧', 'penguin'], ['🍕', 'pizza']]],
  n: ['nnn', [['👃', 'nose'], ['🥜', 'nut']]],
  m: ['mmm', [['🌙', 'moon'], ['🐵', 'monkey'], ['🍈', 'melon']]],
  d: ['duh', [['🐶', 'dog'], ['🦆', 'duck'], ['🍩', 'doughnut']]],
  g: ['guh', [['🐐', 'goat'], ['🎁', 'gift'], ['🍇', 'grapes']]],
  o: ['o', [['🐙', 'octopus']]],
  c: ['kuh', [['🐱', 'cat'], ['🚗', 'car'], ['🎂', 'cake']]],
  e: ['eh', [['🥚', 'egg'], ['🐘', 'elephant']]],
  u: ['uh', [['☂️', 'umbrella']]],
  r: ['rrr', [['🐰', 'rabbit'], ['🌈', 'rainbow'], ['🤖', 'robot']]],
  h: ['huh', [['🎩', 'hat'], ['🐴', 'horse'], ['🏠', 'house']]],
  b: ['buh', [['🐝', 'bee'], ['⚽', 'ball'], ['🚌', 'bus']]],
  f: ['fff', [['🐟', 'fish'], ['🐸', 'frog'], ['🦊', 'fox']]],
  l: ['lll', [['🦁', 'lion'], ['🍃', 'leaf'], ['🍋', 'lemon']]],
};
const PH_ORDER = ['s', 'a', 't', 'p', 'n', 'm', 'd', 'g', 'o', 'c', 'e', 'u', 'r', 'h', 'b', 'f', 'l'];
const CVC = [['c a t', '🐱'], ['d o g', '🐶'], ['s u n', '☀️'], ['p i g', '🐷'], ['h a t', '🎩'], ['b u s', '🚌'], ['b e d', '🛏️'],
             ['h e n', '🐔'], ['f o x', '🦊'], ['b u g', '🐛'], ['b o x', '📦'], ['v a n', '🚐'], ['m a p', '🗺️'], ['p e n', '🖊️'], ['b a t', '🦇'], ['r a t', '🐀']];
const snd = l => PHON[l] ? PHON[l][0] : l;
async function sayBlend(word, row) {
  const ls = word.split(' ');
  const spans = row ? [...row.children] : [];
  for (let i = 0; i < ls.length; i++) {
    spans.forEach((s, j) => s.classList.toggle('on', j === i));
    say(ls[i] === 'i' ? 'ih' : snd(ls[i]), { rate: 0.7 });
    await wait(850);
  }
  spans.forEach(s => s.classList.remove('on'));
}
function playSounds() {
  screen(); let last = null;
  runRounds('sounds', async (round, tb, L) => {
    $app.innerHTML = '';
    const known = PH_ORDER.slice(0, L === 1 ? 6 : PH_ORDER.length);
    if (L === 3 && round % 2 === 1) {   // blending CVC words
      let w; do { w = pick(CVC); } while (w === last); last = w;
      const word = w[0].replace(/ /g, '');
      $app.appendChild(el('div', 'prompt', 'Sound it out!'));
      const brow = el('div', 'blend', w[0].split(' ').map(x => `<span>${x}</span>`).join(''));
      $app.appendChild(brow);
      const opts = shuffle([w, ...shuffle(CVC.filter(x => x !== w)).slice(0, 2)]);
      const { row, items } = cards(opts.map(o => ({ html: o[1], right: o === w })), 'card sm emo');
      $app.appendChild(row);
      const go = async () => { await sayBlend(w[0], brow); say(`What word is it?`, { queue: true }); };
      tb.onSpeak(go); hero('Sound it out!');
      tap(brow, go);
      go();
      return ask({ items, speech: 'Listen again.', wrongSay: () => '', praise: `${w[0].split(' ').map(snd).join(', ')}. ${word}!`, pause: 2600 });
    }
    let l; do { l = pick(known); } while (l === last); last = l;
    const [s, words] = PHON[l];
    const [emo, ex] = pick(words);
    if (L === 1 || (L >= 2 && round % 2 === 0)) {   // hear the sound, find the letter
      const speech = `Which letter says ${s}? ${s}, like ${ex}.`;
      $app.appendChild(el('div', 'prompt', `Which letter says… <button class="round" style="width:14vmin;height:14vmin">👂</button> <span style="font-size:9vmin">${emo}</span>`));
      const others = shuffle(known.filter(x => x !== l)).slice(0, L === 1 ? 2 : 3);
      const { row, items } = cards(shuffle([l, ...others]).map((x, i) => ({ html: x, right: x === l, color: CARDCOLS[(i + round) % 5] })));
      $app.appendChild(row);
      tap($app.querySelector('.prompt .round'), () => say(speech));
      tb.onSpeak(() => say(speech)); hero(`${ex} starts with ${l}!`); say(speech);
      return ask({ items, speech: `Which letter says ${s}?`, wrongSay: it => `That one says ${snd(it.data.html)}.`, praise: `${l} says ${s}! ${s}, ${ex}!` });
    }
    // see the letter, find the picture that starts with it
    const speech = `${l} says ${s}. Which one starts with ${s}?`;
    $app.appendChild(el('div', 'prompt', `<span class="word" style="background:#fff;font-size:11vmin;color:#2f7cf6">${l}</span> starts…`));
    const wrongs = shuffle(Object.keys(PHON).filter(x => x !== l)).slice(0, 2).map(x => ({ l: x, w: pick(PHON[x][1]) }));
    const opts = shuffle([{ l, w: [emo, ex] }, ...wrongs]);
    const { row, items } = cards(opts.map(o => ({ html: o.w[0], right: o.l === l, word: o.w[1] })), 'card emo');
    $app.appendChild(row);
    tb.onSpeak(() => say(speech)); hero(`Find ${s}!`); say(speech);
    return ask({ items, speech: `Which one starts with ${s}?`, wrongSay: it => `That's ${it.data.word}.`, praise: `${ex} starts with ${s}!` });
  });
}

/* ---------- 5. shapes ---------- */
const SHAPES = {
  circle: '<circle cx="50" cy="50" r="42"/>', square: '<rect x="10" y="10" width="80" height="80" rx="4"/>',
  triangle: '<polygon points="50,8 94,90 6,90"/>', star: '<polygon points="50,5 61,38 96,38 68,59 79,93 50,72 21,93 32,59 4,38 39,38"/>',
  heart: '<path d="M50 90 C10 62 4 40 14 24 C24 8 44 10 50 26 C56 10 76 8 86 24 C96 40 90 62 50 90Z"/>',
  rectangle: '<rect x="4" y="26" width="92" height="48" rx="4"/>', diamond: '<polygon points="50,4 92,50 50,96 8,50"/>',
  oval: '<ellipse cx="50" cy="50" rx="44" ry="30"/>', hexagon: '<polygon points="27,8 73,8 96,50 73,92 27,92 4,50"/>',
  crescent: '<path d="M62 8 A44 44 0 1 0 62 92 A34 34 0 1 1 62 8Z"/>',
};
function shapeSVG(k, col) { return `<svg viewBox="0 0 100 100"><g fill="${col}" stroke="#3a1d0b" stroke-width="3">${SHAPES[k]}</g></svg>`; }
function playShapes() {
  screen(); let last = null;
  runRounds('shapes', async (round, tb, L) => {
    $app.innerHTML = '';
    if (L >= 3 && round % 2 === 1) {   // what comes next?
      const [a, b] = shuffle(['circle', 'square', 'triangle', 'star', 'heart']).slice(0, 2);
      const ca = pick(COLOURS.slice(0, 7)).c, cb = pick(COLOURS.slice(0, 7)).c;
      const pat = Math.random() < 0.5 ? [a, b, a, b, a] : [a, a, b, a, a];
      const next = b;   // both patterns (ABABA, AABAA) continue with B
      const speech = 'What comes next?';
      $app.appendChild(el('div', 'prompt', 'What comes next?'));
      $app.appendChild(el('div', 'patrow', pat.map(x => shapeSVG(x, x === a ? ca : cb)).join('') + '<div class="q">?</div>'));
      const third = pick(Object.keys(SHAPES).filter(x => x !== a && x !== b));
      const { row, items } = cards(shuffle([[next, cb], [a, ca], [third, cb]]).map(([k, c]) => ({ html: shapeSVG(k, c), right: k === next && c === cb })), 'card sm');
      $app.appendChild(row);
      tb.onSpeak(() => say(speech)); hero(speech); say(speech + ' Look at the pattern.');
      return ask({ items, speech, praise: `The ${next} comes next!` });
    }
    const pool = L === 1 ? ['circle', 'square', 'triangle', 'star', 'heart'] : Object.keys(SHAPES);
    let k; do { k = pick(pool); } while (k === last); last = k;
    const n = L === 1 ? 3 : 4;
    const set = shuffle([k, ...shuffle(pool.filter(x => x !== k)).slice(0, n - 1)]);
    const speech = `Find the ${k}!`;
    $app.appendChild(el('div', 'prompt', `Find the ${k.toUpperCase()}!`));
    const { row, items } = cards(set.map(s => ({ html: shapeSVG(s, pick(COLOURS.slice(0, 8)).c), right: s === k })), n > 3 ? 'card sm' : 'card');
    $app.appendChild(row);
    tb.onSpeak(() => say(speech)); hero(speech); say(speech);
    return ask({ items, speech, praise: `That's the ${k}!` });
  });
}

/* ---------- 6. memory ---------- */
function playMemory() {
  screen();
  const L = level('memory');
  const pairs = L === 1 ? 3 : L === 2 ? 6 : 8;
  const cols = L === 1 ? 3 : 4;
  let faces;
  if (L === 3) {   // match big and little letters
    faces = shuffle(Object.keys(LETTERS)).slice(0, pairs).flatMap(K => [{ k: K, html: K }, { k: K, html: K.toLowerCase() }]);
  } else {
    faces = shuffle(['🐞', '🦋', '🐝', '🌸', '🍓', '🐠', '🌈', '⭐', '🐱', '🐶']).slice(0, pairs).flatMap(e => [{ k: e, html: e }, { k: e, html: e }]);
  }
  faces = shuffle(faces);
  const tb = topbar(true, pairs);
  tb.stars(0);
  const speech = L === 3 ? 'Find a big letter and its little letter!' : 'Find two the same!';
  tb.onSpeak(() => say(speech));
  const rows = Math.ceil(faces.length / cols);
  const size = Math.min(62 / rows, 70 / cols);
  const grid = el('div', 'memgrid'); grid.style.gridTemplateColumns = `repeat(${cols}, ${size}vmin)`; grid.style.marginTop = '10vmin';
  let open = [], found = 0, lock = false;
  faces.forEach(f => {
    const c = el('button', 'mem', `<span>${f.html}</span>`);
    c.style.width = c.style.height = size + 'vmin'; c.style.fontSize = size * 0.6 + 'vmin';
    tap(c, async () => {
      if (lock || c.classList.contains('up') || c.classList.contains('done')) return;
      c.classList.add('up'); sfx.flip();
      if (L === 3) say(f.html === f.k ? `big ${f.k}` : `little ${f.k.toLowerCase()}`);
      open.push([c, f]);
      if (open.length < 2) return;
      lock = true;
      const [[c1, f1], [c2, f2]] = open; open = [];
      if (f1.k === f2.k) {
        await wait(300);
        c1.classList.add('done'); c2.classList.add('done'); found++; tb.stars(found);
        sfx.yay(); const [x, y] = centre(c2); starAt(x, y); squad.cheer(1);
        hero(pick(PRAISE), 'happy'); say(pick(PRAISE));
        lock = false;
        if (found === pairs) { await wait(1500); if (document.body.contains(grid)) finish('memory'); }
      } else {
        await wait(1100); sfx.oops();
        c1.classList.remove('up'); c2.classList.remove('up'); lock = false;
      }
    });
    grid.appendChild(c);
  });
  $app.appendChild(grid);
  hero(speech); say(speech);
}

/* ---------- 7. Ladybug Run ---------- */
function playRun() {
  screen();
  $hero.classList.add('hidden');
  const L = level('run');
  const GOAL = 6 + (L - 1) * 2;
  const mode = pick(['letters', 'numbers', 'shapes', 'colours']);
  const cv = el('canvas'); cv.id = 'run'; document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const W = 960, H = 540, GROUND = 440;
  let scale = 1, ox = 0, oy = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    scale = Math.min(innerWidth / W, innerHeight / H) * dpr;
    ox = (cv.width - W * scale) / 2; oy = (cv.height - H * scale) / 2;
  }
  resize(); addEventListener('resize', resize);
  const sheet = new Image(); sheet.src = 'assets/lb-sheet.png';

  // what to collect
  let pool, target, label, speak;
  if (mode === 'letters') {
    pool = (L === 1 ? 'ABCDEFGHIJ' : 'ABCDEFGHIJKLMNOPRSTUWZ').split('');
    target = pick(NAME_LETTERS.length ? NAME_LETTERS.concat(pool) : pool);
    label = x => (L >= 2 && mode === 'letters') ? x : x; speak = x => `the letter ${x}`;
  } else if (mode === 'numbers') {
    pool = L === 1 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
    target = pick(pool); label = String; speak = x => `number ${x}`;
  } else if (mode === 'shapes') {
    pool = ['circle', 'square', 'triangle', 'star', 'heart']; target = pick(pool); speak = x => `${x}s`;
  } else {
    pool = COLOURS.slice(0, 7); target = pick(pool); speak = x => `${x.n} things`;
  }
  const tName = speak(target);
  const intro = `Ladybug Run! Collect ${tName}! Tap to jump.`;

  const tb = topbar(true, GOAL);
  tb.stars(0);
  tb.onSpeak(() => say(`Collect ${tName}!`));
  say(intro);

  const lb = { y: GROUND, vy: 0, jumps: 0, hurt: 0, frame: 0 };
  let items = [], rocks = [], pops = [], t = 0, got = 0, speed = 4 + L * 0.8, nextItem = 60, nextRock = 240, scroll = 0, over = false, msg = 160;
  const jump = () => {
    if (over) return;
    audio();
    if (lb.jumps < 2) { lb.vy = lb.jumps ? -12 : -15; lb.jumps++; sfx.jump(); }
  };
  const onDown = e => { if (e.target.closest && e.target.closest('.topbar')) return; e.preventDefault(); jump(); };
  window.addEventListener('pointerdown', onDown);
  const onKey = e => { if (e.code === 'Space' || e.code === 'ArrowUp') jump(); };
  window.addEventListener('keydown', onKey);

  function spawnItem() {
    const right = Math.random() < 0.45;
    let v; do { v = pick(pool); } while (!right && v === target);
    if (right) v = target;
    const lane = pick([GROUND - 70, GROUND - 170, GROUND - 250]);
    items.push({ x: W + 60, y: lane, v, bob: Math.random() * 6 });
  }
  function drawItem(it) {
    const y = it.y + Math.sin((t + it.bob * 20) / 12) * 6;
    ctx.save(); ctx.translate(it.x, y);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3a1d0b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (mode === 'letters' || mode === 'numbers') {
      ctx.fillStyle = '#e3262b'; ctx.font = '900 50px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(it.v), 0, 3);
    } else if (mode === 'colours') {
      ctx.fillStyle = it.v.c; ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#2f7cf6'; ctx.lineWidth = 3; drawShape(it.v);
    }
    ctx.restore();
  }
  function drawShape(k) {
    const s = 0.55; ctx.save(); ctx.scale(s, s); ctx.translate(-50, -50);
    const p = new Path2D(SHAPE_PATHS[k]); ctx.fill(p); ctx.stroke(p); ctx.restore();
  }
  function drawBg() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fd3ff'); g.addColorStop(1, '#e0f6ff');
    ctx.fillStyle = g; ctx.fillRect(-600, -600, W + 1200, GROUND + 600);
    // hills
    ctx.fillStyle = '#a6e38c';
    for (let i = -3; i < 6; i++) { const x = i * 400 - (scroll * 0.3) % 400; ctx.beginPath(); ctx.ellipse(x + 200, GROUND + 30, 260, 130, 0, Math.PI, 0); ctx.fill(); }
    // flowers
    for (let i = -8; i < 20; i++) {
      const x = i * 90 - (scroll * 0.7) % 90;
      ctx.fillStyle = ['#ff7ad9', '#ffd21f', '#fff', '#e3262b'][(i + 20) % 4];
      ctx.beginPath(); ctx.arc(x, GROUND - 6, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb21f'; ctx.beginPath(); ctx.arc(x, GROUND - 6, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7ccf5a'; ctx.fillRect(-600, GROUND, W + 1200, 600);
    ctx.fillStyle = '#93dd70'; ctx.fillRect(-600, GROUND, W + 1200, 10);
    ctx.fillStyle = '#6bb84c';
    for (let i = -12; i < 30; i++) { const x = i * 60 - scroll % 60; ctx.fillRect(x, GROUND + 30, 26, 6); }
  }
  function drawRock(r) {
    ctx.fillStyle = '#8b7d6b'; ctx.strokeStyle = '#3a1d0b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(r.x, GROUND - 22, 34, 26, 0, Math.PI, 0); ctx.lineTo(r.x + 34, GROUND); ctx.lineTo(r.x - 34, GROUND); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a89a86'; ctx.beginPath(); ctx.ellipse(r.x - 10, GROUND - 32, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  function drawLadybug() {
    const air = lb.y < GROUND - 1;
    const f = air ? 12 : 4 + (Math.floor(t / 7) % 4);
    const sx = (f % 4) * 192, sy = Math.floor(f / 4) * 192;
    if (lb.hurt && Math.floor(t / 4) % 2) return;
    if (sheet.complete) ctx.drawImage(sheet, sx, sy, 192, 192, 120, lb.y - 175, 192, 192);
  }
  function step() {
    if (over) return;
    t++; scroll += speed;
    // physics
    lb.vy += 0.75; lb.y += lb.vy;
    if (lb.y >= GROUND) { lb.y = GROUND; lb.vy = 0; lb.jumps = 0; }
    if (lb.hurt) lb.hurt--;
    if (--nextItem <= 0) { spawnItem(); nextItem = 70 + rnd(50) - L * 8; }
    if (L >= 2 && --nextRock <= 0) { rocks.push({ x: W + 60 }); nextRock = 200 + rnd(160) - L * 20; }
    items.forEach(it => it.x -= speed); rocks.forEach(r => r.x -= speed);
    items = items.filter(it => it.x > -60); rocks = rocks.filter(r => r.x > -60 && !r.hit);
    // collisions (ladybug body centred at x≈216)
    const bx = 216, by = lb.y - 80;
    items.forEach(it => {
      if (it.dead) return;
      if (Math.abs(it.x - bx) < 60 && Math.abs(it.y - by) < 85) {
        it.dead = true;
        const isRight = mode === 'colours' ? it.v === target : it.v === target;
        if (isRight) {
          got++; tb.stars(got); sfx.coin(); if (got % 2 === 0) squad.cheer(1); pops.push({ x: it.x, y: it.y, t: 30, ch: '⭐' });
          const what = mode === 'colours' ? it.v.n : mode === 'shapes' ? it.v : String(it.v);
          say(got === GOAL ? 'Yay!' : `${what}! ${got}!`);
          if (got >= GOAL) win();
        } else {
          sfx.oops(); pops.push({ x: it.x, y: it.y, t: 30, ch: '💨' });
          const what = mode === 'colours' ? it.v.n : mode === 'shapes' ? `a ${it.v}` : String(it.v);
          say(`Oops, that's ${what}. Collect ${tName}!`);
        }
      }
    });
    items = items.filter(it => !it.dead);
    rocks.forEach(r => {
      if (!lb.hurt && Math.abs(r.x - bx) < 50 && lb.y > GROUND - 45) { lb.hurt = 50; sfx.bump(); r.hit = false; lb.vy = -8; say('Bump! Jump over the rocks!'); }
    });
    // draw
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#7ccf5a'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#9bd8ff'; ctx.fillRect(0, 0, cv.width, oy + GROUND * scale);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    drawBg(); rocks.forEach(drawRock); items.forEach(drawItem); drawLadybug();
    pops.forEach(p => { ctx.globalAlpha = p.t / 30; ctx.font = '60px system-ui'; ctx.textAlign = 'center'; ctx.fillText(p.ch, p.x, p.y - (30 - p.t) * 2); ctx.globalAlpha = 1; p.t--; });
    pops = pops.filter(p => p.t > 0);
    // target sign
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = '#3a1d0b'; ctx.lineWidth = 4;
    roundRect(W / 2 - 170, 92, 340, 80, 24); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a1d0b'; ctx.font = '900 34px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('Collect', W / 2 - 145, 132);
    drawItem({ x: W / 2 + 110, y: 132, v: target, bob: 0 });
    if (msg > 0) { msg--; ctx.globalAlpha = Math.min(1, msg / 30); ctx.font = '900 38px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Tap to jump! Tap twice to jump higher!', W / 2, 230); ctx.globalAlpha = 1; }
    raf = requestAnimationFrame(step);
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  async function win() {
    over = true; confetti(60);
    await wait(1200);
    if (document.body.contains(cv)) finish('run');
  }
  let raf = requestAnimationFrame(step);
  cleanup.push(() => { over = true; cancelAnimationFrame(raf); window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); removeEventListener('resize', resize); });
}
const SHAPE_PATHS = {
  circle: 'M50 8 A42 42 0 1 1 49.9 8Z', square: 'M10 10H90V90H10Z', triangle: 'M50 8L94 90H6Z',
  star: 'M50 5L61 38H96L68 59L79 93L50 72L21 93L32 59L4 38H39Z',
  heart: 'M50 90 C10 62 4 40 14 24 C24 8 44 10 50 26 C56 10 76 8 86 24 C96 40 90 62 50 90Z',
};

/* ---------- jigsaw puzzle of Ladybug ---------- */
function playPuzzle() {
  screen();
  const L = level('puzzle');
  const n = L + 1;                         // 2x2, 3x3, 4x4
  const tb = topbar(true, n * n); tb.stars(0);
  const speech = 'Put Ladybug back together! Drag the pieces onto the picture.';
  tb.onSpeak(() => say(speech));
  const vw = innerWidth, vh = innerHeight, port = vh > vw;
  $hero.classList.add('hidden');
  const B = Math.round(port ? Math.min(vw * 0.8, vh * 0.4) : Math.min(vh * 0.68, (vw - 80) / 2));
  const s = B / n;
  const bx = Math.round(port ? (vw - B) / 2 : vw - B - vw * 0.04), by = Math.round(port ? vh * 0.12 : vh * 0.17);
  const layer = el('div', 'puzlayer'); layer.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none';
  const board = el('div'); board.style.cssText = `position:absolute;left:${bx}px;top:${by}px;width:${B}px;height:${B}px;border-radius:12px;background:#fff;box-shadow:0 0 0 8px #3a1d0b,0 12px 0 8px rgba(0,0,0,.2)`;
  const ghost = el('div'); ghost.style.cssText = `position:absolute;inset:0;background:url(assets/puzzle-ladybug.jpg) 0 0/${B}px ${B}px;opacity:${L === 3 ? 0.15 : 0.3};border-radius:12px`;
  board.appendChild(ghost);
  for (let i = 1; i < n; i++) {
    board.appendChild(el('div', null)).style.cssText = `position:absolute;left:${i * s}px;top:0;bottom:0;border-left:2px dashed rgba(58,29,11,.35)`;
    board.appendChild(el('div', null)).style.cssText = `position:absolute;top:${i * s}px;left:0;right:0;border-top:2px dashed rgba(58,29,11,.35)`;
  }
  layer.appendChild(board);
  document.body.appendChild(layer);
  // lay the pieces out, mixed up, in the free space beside (or below) the board
  const area = port ? { x: 0, y: by + B + 16, w: vw, h: vh - (by + B + 16) } : { x: 0, y: vh * 0.15, w: bx - 16, h: vh * 0.85 };
  const gw = (area.w - n * s) / (n + 1), gh = Math.max(4, (area.h - n * s) / (n + 1));
  const slots = shuffle([...Array(n * n)].map((_, i) => i));
  let si = 0;
  function spot() {
    const k = slots[si++], c = k % n, r = Math.floor(k / n);
    const jx = (Math.random() - 0.5) * Math.min(gw, 20), jy = (Math.random() - 0.5) * Math.min(gh, 20);
    return [area.x + gw + c * (s + gw) + jx, area.y + gh + r * (s + gh) + jy];
  }
  let placed = 0, zTop = 10;
  const pieces = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const p = el('div');
    p.style.cssText = `position:absolute;width:${s}px;height:${s}px;background:url(assets/puzzle-ladybug.jpg) ${-c * s}px ${-r * s}px/${B}px ${B}px;border-radius:10px;box-shadow:0 6px 0 rgba(0,0,0,.25),0 0 0 3px #fff;pointer-events:auto;touch-action:none;cursor:grab`;
    const [x, y] = spot(); p.style.left = x + 'px'; p.style.top = y + 'px';
    const home = [bx + c * s, by + r * s];
    let drag = null;
    p.addEventListener('pointerdown', e => {
      if (p.dataset.done) return;
      e.preventDefault(); audio();
      try { p.setPointerCapture(e.pointerId); } catch (er) {}
      drag = [e.clientX - p.offsetLeft, e.clientY - p.offsetTop];
      p.style.zIndex = ++zTop; p.style.transform = 'scale(1.06)'; sfx.flip();
    });
    p.addEventListener('pointermove', e => {
      if (!drag) return;
      p.style.left = e.clientX - drag[0] + 'px'; p.style.top = e.clientY - drag[1] + 'px';
    });
    const drop = () => {
      if (!drag) return; drag = null; p.style.transform = '';
      const dx = p.offsetLeft - home[0], dy = p.offsetTop - home[1];
      if (Math.hypot(dx, dy) < s * 0.4) {
        p.dataset.done = 1; p.style.left = home[0] + 'px'; p.style.top = home[1] + 'px';
        p.style.boxShadow = 'none'; p.style.borderRadius = '0'; p.style.zIndex = 1; p.style.cursor = 'default';
        placed++; tb.stars(placed); sfx.coin();
        const rc = p.getBoundingClientRect(); starAt(rc.left + s / 2, rc.top + s / 2);
        if (placed === n * n) done();
        else if (placed === 1 || Math.random() < 0.4) { const w = pick(PRAISE); hero(w, 'happy'); say(w); squad.cheer(1); }
      } else if (Math.hypot(dx, dy) < s * 1.2) { say('Nearly! Try another spot.'); }
    };
    p.addEventListener('pointerup', drop); p.addEventListener('pointercancel', drop);
    layer.appendChild(p); pieces.push(p);
  }
  async function done() {
    ghost.style.opacity = 0;
    board.style.transition = 'transform .5s'; board.style.transform = 'scale(1.05) rotate(-2deg)';
    sfx.fanfare(); confetti(80); hero('You did it!', 'happy');
    say(`You made Ladybug! Well done ${CONFIG.name}!`);
    await wait(2600);
    if (document.body.contains(layer)) finish('puzzle');
  }
  hero('Drag the pieces!'); say(speech);
}

/* ---------- Makeover studio: hair, make-up and outfits for the Sparkle Squad ---------- */
const STUDIO = {
  style:  { icon: '💇', label: 'hair style', opts: ['puffs', 'long', 'bob', 'pony'], preview: true },
  hair:   { icon: '🎨', label: 'hair colour', opts: ['#2b1a12', '#1d1d2b', '#d9622b', '#f2c94c', '#6b4bd6', '#ff5fb0', '#3aa0ff', '#3cbf4a', '#e3262b', '#f5f5f5'] },
  lips:   { icon: '💄', label: 'lipstick', opts: ['#c0304a', '#ff2e8a', '#ff7ad9', '#e3262b', '#9b5cff', '#ff8a1f', '#b05a3c'] },
  blush:  { icon: '🌸', label: 'cheeks', opts: ['', '#ff7a9a', '#ff2e8a', '#ff8a1f', '#9b5cff', '#3aa0ff'] },
  shadow: { icon: '👁️', label: 'eye shadow', opts: ['', '#ff7ad9', '#9b5cff', '#3aa0ff', '#3cbf4a', '#ffd21f', '#c0c0ff'] },
  outfit: { icon: '👗', label: 'outfit', opts: ['#ffc61a', '#ff5fb0', '#3a5bd9', '#1fb59a', '#e3262b', '#9b5cff', '#ffffff', '#222222', '#ff8a1f'] },
  acc:    { icon: '👑', label: 'accessory', opts: ['', 'crown', 'tiara', 'bow', 'flower', 'glasses', 'headphones'], preview: true },
  sparkle:{ icon: '✨', label: 'sparkles', opts: [false, true], preview: true },
};
const TRIMS = { '#ffc61a': '#fff3a1', '#ff5fb0': '#ffd6ec', '#3a5bd9': '#b9c7ff', '#1fb59a': '#b8f5e6', '#e3262b': '#ffd0d0', '#9b5cff': '#e3d4ff', '#ffffff': '#ffb8e0', '#222222': '#ffd21f', '#ff8a1f': '#ffe0b8' };
function playStudio() {
  screen();
  $hero.classList.add('hidden');
  const tb = topbar(false);
  const speech = 'Who shall we give a makeover? Pick a friend!';
  tb.onSpeak(() => say(speech));
  $app.appendChild(el('div', 'prompt', 'Pick a friend! 💄'));
  const row = el('div', 'pickrow');
  SQUAD.forEach((c, i) => {
    const b = el('button', 'pickgirl', squadSVG(lookOf(i)) + c.name);
    tap(b, () => { sfx.pop(); say(`Hi ${CONFIG.name}! I'm ${c.name}!`); studio(i); });
    row.appendChild(b);
  });
  $app.appendChild(row);
  say(speech);
}
function studio(i) {
  screen();
  $hero.classList.add('hidden');
  const tb = topbar(false);
  const base = SQUAD[i];
  let look = store.get('look-' + i, {});
  const cur = () => Object.assign({}, base, look);
  const wrap = el('div', 'studio');
  const mirror = el('div', 'mirror');
  const draw = () => { mirror.innerHTML = squadSVG(cur()); };
  draw();
  const tools = el('div', 'tools');
  const tabs = el('div', 'tabs'), opts = el('div', 'opts');
  let tab = 'hair';
  const keys = Object.keys(STUDIO);
  function showTab(k) {
    tab = k;
    [...tabs.children].forEach((b, j) => b.classList.toggle('sel', keys[j] === k));
    opts.innerHTML = '';
    const t = STUDIO[k];
    t.opts.forEach(v => {
      const b = el('button');
      if (t.preview) {
        b.innerHTML = (v === '' || v === false) && k !== 'style' ? '🚫' : squadSVG(Object.assign(cur(), { [k]: v }));
        if ((v === '' || v === false) && k !== 'style') b.classList.add('none');
      } else if (v === '') { b.textContent = '🚫'; b.classList.add('none'); }
      else b.style.background = v;
      if ((cur()[k] || '') === v || (k === 'sparkle' && !!cur()[k] === v)) b.classList.add('sel');
      tap(b, () => {
        look = Object.assign({}, look, { [k]: v });
        if (k === 'outfit') look.trim = TRIMS[v] || '#fff';
        store.set('look-' + i, look);
        if (squad.box) { squad.box.remove(); squad.box = null; }
        draw(); showTab(k);
        sfx.pop(); [1568, 2093].forEach((f, j) => tone(f, j * 0.07, 0.1, 'sine', 0.06));
        const [x, y] = centre(mirror); starAt(x + (Math.random() - 0.5) * 100, y - 60, pick(['✨', '💖', '⭐']));
        if (Math.random() < 0.35) say(pick(['Ooh, pretty!', 'I love it!', 'So sparkly!', 'Beautiful!', 'Wow!']));
      });
      opts.appendChild(b);
    });
    say(`Choose a ${t.label}!`);
  }
  keys.forEach(k => { const b = el('button', null, STUDIO[k].icon); tap(b, () => { sfx.flip(); showTab(k); }); tabs.appendChild(b); });
  const btns = el('div', 'studiobtns');
  const show = el('button', 'big', '🎤 Show time!');
  const done = el('button', 'big ok', '✔ Done');
  tap(show, () => {
    audio(); music.start();
    mirror.classList.add('dancing'); confetti(60); sfx.fanfare();
    say(`Ta-da! ${base.name} looks amazing! Thank you ${CONFIG.name}!`);
    setTimeout(() => mirror.classList.remove('dancing'), 4000);
  });
  tap(done, () => { sfx.yay(); squad.box && squad.box.remove(); squad.box = null; playStudio(); });
  btns.append(show, done);
  tools.append(tabs, opts, btns);
  wrap.append(mirror, tools);
  $app.appendChild(wrap);
  tb.onSpeak(() => say(`Give ${base.name} a makeover! Tap the pictures to change her hair, make-up and clothes.`));
  showTab('hair');
  say(`Let's give ${base.name} a makeover! Tap the pictures to change her hair, make-up and clothes.`);
  cleanup.push(() => { if (squad.box) { squad.box.remove(); squad.box = null; } });
}

/* ---------- 8. bubbles ---------- */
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
    const an = b.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${Math.random() * 16 - 8}vw,-125vh)` }], { duration: 6000 + rnd(4000), easing: 'linear' });
    an.onfinish = () => b.remove();
    tap(b, () => {
      an.pause(); sfx.pop(); popped++;
      const [x, y] = centre(b); starAt(x, y, pick(['✨', '⭐', '💖']));
      b.style.transition = '.2s'; b.style.opacity = 0;
      setTimeout(() => b.remove(), 220);
      if (popped % 10 === 0) { say(`${popped} bubbles! ${pick(PRAISE)}`); hero(`${popped} bubbles!`, 'happy'); confetti(30); }
    });
  }
  const iv = setInterval(spawn, 700); spawn(); spawn();
  cleanup.push(() => clearInterval(iv));
}

/* ---------- 9. birthday cake ---------- */
function playCake() {
  screen();
  const tb = topbar(false);
  const age = CONFIG.age, name = CONFIG.name;
  const speech = 'Tap the candles to blow them out!';
  tb.onSpeak(() => say(speech));
  $app.appendChild(el('div', 'prompt hbd', `Happy Birthday ${name}!`));
  const spacing = 70 / Math.max(age, 1);
  let candles = '';
  for (let i = 0; i < age; i++) {
    const x = 15 + spacing * (i + 0.5);
    const col = ['#ff7ad9', '#2f7cf6', '#ffd21f', '#3cbf4a', '#9b5cff'][i % 5];
    candles += `<rect x="${x - 2.5}" y="26" width="5" height="18" fill="${col}" stroke="#3a1d0b" stroke-width="1"/>
      <g class="flame"><ellipse cx="${x}" cy="20" rx="7" ry="10" fill="transparent"/><path d="M${x} 11 C${x + 5} 18 ${x + 4} 24 ${x} 25 C${x - 4} 24 ${x - 5} 18 ${x} 11Z" fill="#ffb21f"/><path d="M${x} 16 C${x + 2} 20 ${x + 2} 23 ${x} 24 C${x - 2} 23 ${x - 2} 20 ${x} 16Z" fill="#fff3a1"/></g>`;
  }
  const box = el('div', 'cakebox', `<svg viewBox="0 0 100 80">
    <ellipse cx="50" cy="76" rx="46" ry="4" fill="#fff" stroke="#3a1d0b" stroke-width="1"/>
    <rect x="12" y="44" width="76" height="31" rx="4" fill="#ff9fd0" stroke="#3a1d0b" stroke-width="1.5"/>
    <path d="M12 52 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 4 0 V46 H12Z" fill="#fff"/>
    <text x="50" y="70" text-anchor="middle" font-size="9" font-weight="900" fill="#e3262b" font-family="system-ui">${name}</text>
    ${candles}</svg>`);
  $app.appendChild(box);
  hero('Blow out the candles!'); say(`Happy birthday ${name}! ` + speech);
  let left = age;
  box.querySelectorAll('.flame').forEach(f => tap(f, async () => {
    if (f.classList.contains('out')) return;
    f.classList.add('out'); left--; sfx.pop();
    const [x, y] = centre(f); starAt(x, y, '💨');
    if (left > 0) { say(String(age - left)); return; }
    await wait(300);
    hero(`Happy Birthday ${name}!`, 'happy'); squad.party(0);
    const len = sfx.birthday();
    let n = 0; const iv = setInterval(() => { confetti(40); if (++n > len) clearInterval(iv); }, 1000);
    cleanup.push(() => clearInterval(iv));
    await wait(len * 1000 + 300);
    if (!document.body.contains(box)) return;
    store.set('stars-cake', 1);
    say(`Happy birthday ${name}! You are ${NUMWORDS[age]} today!`);
    const again = el('button', 'big', '🕯️ Light them again'); again.style.marginTop = '3vmin';
    tap(again, () => { sfx.pop(); playCake(); });
    $app.appendChild(again);
  }));
}

/* ---------- go ---------- */
$heroImg.addEventListener('dragstart', e => e.preventDefault());
showTitle();
