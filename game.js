/* FIGHT NIGHT — a 16-bit style beat-'em-up made from Subhaan's fighters.
   Plain canvas + Web Audio, no libraries. Logical screen 960x540, scaled to fit. */
'use strict';

// ---------------------------------------------------------------- constants
const W = 960, H = 540;
const CELL = 192, BASE = 0.94;          // sprite sheet cell size + feet baseline
const GROUND_TOP = 350, GROUND_BOT = 525;
const DRAW = 0.9;                        // global sprite scale
const GRAV = 1500;
const F = { IDLE: [0, 1, 2, 3], WALK: [4, 5, 6, 7], PUNCH: [8, 9], KICK: [10, 11], JUMP: 12, HURT: 13, DOWN: 14, SPECIAL: 15 };

const CHARS = {
  'boy-wonder': { name: 'BOY WONDER', size: 0.93, col: '#ff8a1c', fx: 'fire',  cx: 0.5, best: 'Fire Fist' },
  'kai':        { name: 'KAI',        size: 1.0,  col: '#5fe8ff', fx: 'beam',  cx: 0.5, best: 'Eye Lightning' },
  'champion':   { name: 'CHAMPION',   size: 1.0,  col: '#3d8bff', fx: 'blue',  cx: 0.5, best: 'Power Uppercut' },
  'challenger': { name: 'CHALLENGER', size: 1.0,  col: '#ff9a2e', fx: 'fire',  cx: 0.5, best: 'Flame Kick' },
  'brawler':    { name: 'BRAWLER',    size: 1.0,  col: '#7af2ff', fx: 'bolt',  cx: 0.5, best: 'Thunder Fist' },
  'gigabyte':   { name: 'GIGABYTE GRIND', size: 0.96, col: '#c27bff', fx: 'wind', cx: 0.5, best: 'Fan Vortex' },
  'ladybug':    { name: 'LADYBUG RUSH', size: 0.76, col: '#ff3346', fx: 'roll', cx: 0.5, best: 'Shell Roll' },
};
const ORDER = ['boy-wonder', 'kai', 'champion', 'challenger', 'brawler', 'gigabyte', 'ladybug'];
// Level themes are tied to the boss you face there
const THEMES = {
  'kai':        { title: 'NEON ALLEY',     paint: paintAlley,   key: 0 },
  'champion':   { title: 'CHAMPION GYM',   paint: paintGym,     key: 3 },
  'challenger': { title: 'THE BACK GARDEN', paint: paintGarden, key: 5 },
  'brawler':    { title: 'SUNSET ROOFTOP', paint: paintRoof,    key: 2 },
  'gigabyte':   { title: 'CYBER CORE',     paint: paintCyber,   key: 7 },
  'ladybug':    { title: 'BUG PARK',       paint: paintPark,    key: 4 },
  'boy-wonder': { title: 'WONDER DOJO',    paint: paintDojo,    key: 1 },
};
// Each boss's own crew of goons (weak, medium, captain). Missing crews fall back to tinted clones of the boss.
const GOONS = {
  'challenger': ['picket', 'spray-tech', 'chain-linker'],
  'champion':   ['hand-wrap', 'strategist', 'quick-speed'],
  'gigabyte':   ['circuit-rat', 'tech-sarge', 'data-bruiser'],
  'brawler':    ['graffiti-prowler', 'scrap-tire', 'chain-link'],
  'ladybug':    ['spot-puppet', 'tyre-shell', 'yoyo-goon'],
  'boy-wonder': ['shield-bearer', 'concrete-fist', 'thorn-brute'],
  'kai':        ['tag-runner', 'glow-stick', 'static'],
};
const TIERS = [
  { tint: [120, 130, 170], hp: 28, dmg: 0.7, spd: 95,  scale: 0.84, cd: [1.5, 2.4], name: 'SHADOW' },
  { tint: [70, 200, 110],  hp: 44, dmg: 1.0, spd: 115, scale: 0.86, cd: [1.1, 1.9], name: 'VENOM' },
  { tint: [255, 196, 40],  hp: 85, dmg: 1.35, spd: 120, scale: 0.94, cd: [0.9, 1.5], name: 'GOLDEN' },
];

// ---------------------------------------------------------------- canvas / scaling
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let view = { s: 1, ox: 0, oy: 0, dpr: 1 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const iw = window.innerWidth, ih = window.innerHeight;
  cv.width = Math.round(iw * dpr); cv.height = Math.round(ih * dpr);
  const s = Math.min(iw / W, ih / H);
  view = { s, ox: (iw - W * s) / 2, oy: (ih - H * s) / 2, dpr };
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- assets
const IMG = {};
function loadImg(k, src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => { IMG[k] = i; res(); }; i.onerror = () => res(); i.src = src; });
}
const tintCache = {};
function tinted(id, tier) {
  const k = id + ':' + tier;
  if (tintCache[k]) return tintCache[k];
  const src = IMG[id];
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height); const p = d.data; const t = TIERS[tier].tint;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const l = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
    const m = 0.62;
    p[i] = p[i] * (1 - m) + t[0] * (0.25 + l) * m * 0.95;
    p[i + 1] = p[i + 1] * (1 - m) + t[1] * (0.25 + l) * m * 0.95;
    p[i + 2] = p[i + 2] * (1 - m) + t[2] * (0.25 + l) * m * 0.95;
  }
  x.putImageData(d, 0, 0);
  return (tintCache[k] = c);
}

// ---------------------------------------------------------------- audio (synth, no files)
const Snd = {
  ac: null, master: null, music: null, on: true, musicTimer: null, step: 0, nextT: 0, key: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ac = new AC(); this.master = this.ac.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ac.destination);
    this.music = this.ac.createGain(); this.music.gain.value = 0.22; this.music.connect(this.master);
  },
  tone(freq, dur, type = 'square', vol = 0.2, slide = 0, dest) {
    if (!this.ac || !this.on) return;
    const t = this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.3, hp = 800) {
    if (!this.ac || !this.on) return;
    const t = this.ac.currentTime, n = Math.floor(this.ac.sampleRate * dur);
    const b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ac.createBufferSource(); s.buffer = b;
    const f = this.ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = this.ac.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  hit() { this.noise(0.12, 0.45, 300); this.tone(140, 0.12, 'square', 0.18, 0.5); },
  big() { this.noise(0.3, 0.55, 150); this.tone(90, 0.35, 'sawtooth', 0.25, 0.4); },
  whoosh() { this.noise(0.08, 0.12, 2500); },
  jump() { this.tone(300, 0.15, 'square', 0.1, 2); },
  special() { this.tone(200, 0.5, 'sawtooth', 0.2, 4); this.tone(400, 0.5, 'square', 0.12, 3); },
  coin() { this.tone(988, 0.08, 'square', 0.15); setTimeout(() => this.tone(1319, 0.25, 'square', 0.15), 80); },
  select() { this.tone(660, 0.08, 'square', 0.15); },
  ko() { this.tone(400, 0.6, 'triangle', 0.3, 0.25); },
  // simple chiptune loop
  startMusic(key) {
    this.key = key || 0; this.stopMusic(); if (!this.ac) return;
    this.step = 0; this.nextT = this.ac.currentTime + 0.1;
    this.musicTimer = setInterval(() => this.sched(), 50);
  },
  stopMusic() { if (this.musicTimer) clearInterval(this.musicTimer); this.musicTimer = null; },
  sched() {
    if (!this.ac) return;
    const spb = 60 / 150 / 2; // eighth notes at 150bpm
    const bass = [0, 0, 12, 0, 10, 0, 7, 0, 5, 5, 17, 5, 3, 3, 7, 10];
    const lead = [12, -1, 15, -1, 17, 15, 12, -1, 10, -1, 12, -1, 7, -1, 10, -1, 12, -1, 15, -1, 19, 17, 15, -1, 17, -1, 15, 12, 10, -1, 12, -1];
    while (this.nextT < this.ac.currentTime + 0.2) {
      const s = this.step, base = 110 * Math.pow(2, this.key / 12);
      if (this.on) {
        const t = this.nextT;
        const bn = bass[s % 16], f1 = base * Math.pow(2, bn / 12) / 2;
        this.sch(f1, t, spb * 0.9, 'triangle', 0.5);
        const ln = lead[s % 32];
        if (ln >= 0 && (Math.floor(s / 32) % 2 === 1 || s % 4 !== 3)) this.sch(base * 2 * Math.pow(2, ln / 12), t, spb * 0.8, 'square', 0.12);
        if (s % 4 === 0) this.schNoise(t, 0.05, 0.25, 4000);
        if (s % 8 === 4) this.schNoise(t, 0.1, 0.35, 1200);
      }
      this.nextT += spb; this.step++;
    }
  },
  sch(freq, t, dur, type, vol) {
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + dur + 0.02);
  },
  schNoise(t, dur, vol, hp) {
    const n = Math.floor(this.ac.sampleRate * dur), b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ac.createBufferSource(); s.buffer = b; const f = this.ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = this.ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.music); s.start(t);
  },
};

// ---------------------------------------------------------------- input
const input = { mx: 0, my: 0, pressed: {}, keys: {} };
const BTN = {
  punch:   { x: W - 100, y: H - 82,  r: 44, label: 'P',  col: '#ff4d4d' },
  kick:    { x: W - 205, y: H - 62,  r: 40, label: 'K',  col: '#3fa9ff' },
  jump:    { x: W - 160, y: H - 165, r: 36, label: 'J',  col: '#3ddc84' },
  special: { x: W - 62,  y: H - 190, r: 36, label: '★', col: '#ffcc00' },
};
const PAUSE_BTN = { x: W / 2, y: 26, r: 22 };
const MENU = {
  pause: [{ id: 'resume', label: 'RESUME', col: '#3ddc84' }, { id: 'restart', label: 'RESTART STAGE', col: '#ffb000' }, { id: 'menu', label: 'MAIN MENU', col: '#ff3d5a' }],
  over:  [{ id: 'restart', label: 'TRY AGAIN', col: '#3ddc84' }, { id: 'menu', label: 'MAIN MENU', col: '#ff3d5a' }],
  ending:[{ id: 'menu', label: 'MAIN MENU', col: '#3ddc84' }],
};
function menuRects(kind) { const it = MENU[kind]; return it.map((m, i) => ({ ...m, x: W / 2 - 150, y: kind === 'ending' ? H - 78 : H / 2 + 10 + i * 72 - (it.length > 2 ? 40 : 0), w: 300, h: 58 })); }
function menuHit(kind) {
  const pr = input.pressed, n = MENU[kind].length;
  if (game.menuKind !== kind) { game.menuKind = kind; game.menuSel = 0; }
  if (pr.up) { game.menuSel = (game.menuSel + n - 1) % n; Snd.select(); }
  if (pr.down) { game.menuSel = (game.menuSel + 1) % n; Snd.select(); }
  if (pr.punch || pr.start) return MENU[kind][game.menuSel].id;
  if (!pr.tap) return null;
  for (const r of menuRects(kind)) if (input.tapX >= r.x && input.tapX <= r.x + r.w && input.tapY >= r.y && input.tapY <= r.y + r.h) return r.id;
  return null;
}
function drawMenu(kind) {
  menuRects(kind).forEach((r, i) => {
    const on = game.menuKind === kind && game.menuSel === i;
    ctx.fillStyle = r.col; rrect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.lineWidth = on ? 8 : 4; ctx.strokeStyle = on ? '#ffe600' : '#fff'; ctx.stroke();
    if (on) txt('▶', r.x - 26, r.y + r.h / 2 + 2, 28, '#ffe600');
    txt(r.label, r.x + r.w / 2, r.y + r.h / 2 + 2, 26, '#fff');
  });
}
function goMenu() { game.trueEnd = false; game.vsLostAll = false; game.pauseFrom = null; game.vsActive = false; Snd.stopMusic(); game.player = null; game.state = 'title'; game.stateT = 0; }
function restartStage() { game.lives = Math.max(game.lives, 3); game.player = null; startLevel(); }
const SOUND_BTN = { x: W - 28, y: 26, r: 20 };
let joy = null;           // {id, ox, oy, x, y}
const btnTouches = {};    // pointerId -> button name
let touchUsed = false;

function toLogical(e) {
  return { x: (e.clientX - view.ox) / view.s, y: (e.clientY - view.oy) / view.s };
}
function press(name) { input.pressed[name] = true; }
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); Snd.init();
  if (e.pointerType !== 'mouse') touchUsed = true;
  const p = toLogical(e);
  press('tap'); input.tapX = p.x; input.tapY = p.y;
  if (game.state === 'vs') {
    for (const [n, b] of Object.entries(VSBTN)) {
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 12) { press(n); btnTouches[e.pointerId] = n; return; }
    }
    if (Math.hypot(p.x - VS_PAUSE.x, p.y - VS_PAUSE.y) < 32) { press('pause'); return; }
    if (p.x < W * 0.5 && !joy) { joy = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y }; }
  }
  if (game.state === 'play') {
    for (const [n, b] of Object.entries(BTN)) {
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 14) { press(n); btnTouches[e.pointerId] = n; return; }
    }
    if (Math.hypot(p.x - PAUSE_BTN.x, p.y - PAUSE_BTN.y) < 34) { press('pause'); return; }
    if (p.x < W * 0.55 && !joy) { joy = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y }; }
  }
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
}, { passive: false });
cv.addEventListener('pointermove', (e) => {
  if (joy && e.pointerId === joy.id) { const p = toLogical(e); joy.x = p.x; joy.y = p.y; }
}, { passive: false });
function endPointer(e) {
  if (joy && e.pointerId === joy.id) joy = null;
  delete btnTouches[e.pointerId];
}
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
document.addEventListener('contextmenu', (e) => e.preventDefault());

const KEYMAP = {
  KeyJ: 'punch', KeyZ: 'punch', KeyK: 'kick', KeyX: 'kick', Space: 'jump', KeyC: 'jump',
  KeyL: 'special', KeyV: 'special', KeyO: 'super', KeyI: 'super', Enter: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute',
};
window.addEventListener('keydown', (e) => {
  Snd.init();
  if (!e.repeat) {
    if (KEYMAP[e.code]) press(KEYMAP[e.code]);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') press('left');
    if (e.code === 'ArrowRight' || e.code === 'KeyD') press('right');
    if (e.code === 'ArrowUp' || e.code === 'KeyW') press('up');
    if (e.code === 'ArrowDown' || e.code === 'KeyS') press('down');
  }
  input.keys[e.code] = true;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });

// Bluetooth / USB controllers (PS4, PS5, Xbox) via the standard Gamepad mapping
const PADMAP = { 0: 'punch', 1: 'kick', 2: 'jump', 3: 'special', 6: 'super', 7: 'super', 9: 'pause', 8: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const padPrev = {};
input.pad = false;
function readPad() {
  let mx = 0, my = 0, any = false, blockHeld = false;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    any = true;
    const prev = padPrev[gp.index] || (padPrev[gp.index] = {});
    gp.buttons.forEach((b, i) => {
      const down = b.pressed || b.value > 0.5;
      if (down && !prev[i]) {
        Snd.init();
        if (PADMAP[i]) press(PADMAP[i]);
        if (i === 9) press('start');
      }
      prev[i] = down;
    });
    // analog stick with deadzone, plus D-pad
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.abs(ax) > 0.25) mx += ax;
    if (Math.abs(ay) > 0.25) my += ay;
    // stick flicks also act as left/right/up/down presses for menus
    const dir = Math.abs(ax) > 0.6 ? (ax < 0 ? 'left' : 'right') : Math.abs(ay) > 0.6 ? (ay < 0 ? 'up' : 'down') : null;
    if (dir && prev.dir !== dir) press(dir);
    prev.dir = dir;
    const b = gp.buttons;
    if ((b[4] && b[4].pressed) || (b[5] && b[5].pressed)) blockHeld = true;
    if (b[14] && b[14].pressed) mx -= 1; if (b[15] && b[15].pressed) mx += 1;
    if (b[12] && b[12].pressed) my -= 1; if (b[13] && b[13].pressed) my += 1;
  }
  input.pad = any; input.padBlock = blockHeld;
  return [Math.max(-1, Math.min(1, mx)), Math.max(-1, Math.min(1, my))];
}

function readMove() {
  let [mx, my] = input.padAxes || [0, 0];
  const k = input.keys;
  if (k.ArrowLeft || k.KeyA) mx -= 1; if (k.ArrowRight || k.KeyD) mx += 1;
  if (k.ArrowUp || k.KeyW) my -= 1; if (k.ArrowDown || k.KeyS) my += 1;
  if (joy) {
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy);
    if (d > 10) { const m = Math.min(1, d / 55); mx = dx / d * m; my = dy / d * m; }
  }
  input.mx = mx; input.my = my;
}

// ---------------------------------------------------------------- helpers
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function txt(s, x, y, size, col = '#fff', align = 'center', outline = '#000', ow = 0) {
  ctx.font = `900 ${size}px "Arial Black", "Helvetica Neue", Impact, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (outline) { ctx.lineWidth = ow || Math.max(3, size / 7); ctx.strokeStyle = outline; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ---------------------------------------------------------------- fighters
let uid = 0;
function makeFighter(id, team, x, y, opts = {}) {
  const ch = CHARS[id];
  const scale = DRAW * ch.size * (opts.scale || 1);
  return {
    uid: ++uid, id, team, x, y, z: 0, vx: 0, vy: 0, vz: 0, face: team === 'p' ? 1 : -1,
    state: 'idle', t: 0, anim: 0, scale,
    hp: opts.hp || 100, maxhp: opts.hp || 100, dmgMul: opts.dmg || 1, spd: opts.spd || 210,
    tier: opts.tier, boss: !!opts.boss, meter: 0, combo: 0, comboT: 0, hitIds: new Set(),
    inv: 0, hurtCount: 0, cd: rand(0.6, 1.4), specCd: rand(3, 5), dead: false, gone: false,
    sheet: opts.tier !== undefined ? tinted(id, opts.tier) : IMG[id],
    airAtk: false, finisher: false, flash: 0,
  };
}

const ATK = {
  punch: { dur: 0.28, a: 0.07, b: 0.16, range: 82, dmg: 6, kb: 40 },
  kick:  { dur: 0.42, a: 0.16, b: 0.28, range: 100, dmg: 10, kb: 130 },
  air:   { range: 92, dmg: 11, kb: 160 },
};

function setState(f, s) { f.state = s; f.t = 0; f.hitIds.clear(); }

function frameOf(f) {
  switch (f.state) {
    case 'idle': return F.IDLE[Math.floor(f.anim * 6) % 4];
    case 'walk': return [4, 0, 6, 2][Math.floor(f.anim * 8) % 4];
    case 'punch': return f.t < ATK.punch.dur * 0.35 ? 8 : 9;
    case 'kick': return f.t < ATK.kick.dur * 0.35 ? 10 : 11;
    case 'jump': return f.airAtk ? 11 : 12;
    case 'hurt': return 13;
    case 'down': return f.z > 6 ? 13 : 14;
    case 'getup': return 13;
    case 'special': case 'roll': return 15;
    case 'win': return 12;
    default: return 0;
  }
}

function canAct(f) { return ['idle', 'walk'].includes(f.state); }

function startAttack(f, kind) {
  if (f.z > 0 || !canAct(f)) {
    if (f.state === 'jump' && !f.airAtk && (kind === 'kick' || kind === 'punch')) { f.airAtk = true; f.hitIds.clear(); Snd.whoosh(); }
    return;
  }
  if (kind === 'punch') {
    f.combo = f.comboT > 0 ? f.combo + 1 : 1; f.comboT = 0.55;
    f.finisher = f.combo >= 3; if (f.finisher) f.combo = 0;
  }
  setState(f, kind); f.vx = 0; f.vy = 0; Snd.whoosh();
}

function startSpecial(f) {
  if (!canAct(f) || f.z > 0) return false;
  const ch = CHARS[f.id];
  if (ch.fx === 'roll') { setState(f, 'roll'); f.vx = 520 * f.face; f.inv = 0.7; }
  else { setState(f, 'special'); f.vx = 0; f.vy = 0; f.inv = 0.4; }
  f.fired = false; Snd.special();
  game.flash = 0.12;
  return true;
}

function hurt(t, a, dmg, kb, knock, dir) {
  if (t.dead || t.state === 'down' || t.state === 'getup' || t.inv > 0) return false;
  t.hp -= dmg; t.flash = 0.12;
  spark(t.x, t.y, t.z + 95 * t.scale, CHARS[a ? a.id : t.id].col, dmg > 15 ? 22 : 12);
  game.hitstop = dmg > 15 ? 0.09 : 0.05; game.shake = Math.min(12, 3 + dmg * 0.4);
  if (a && a.team === 'p') { a.meter = Math.min(100, a.meter + 6 + dmg * 0.3); game.score += 10 * Math.round(dmg); game.hits++; game.hitsT = 1.3; }
  const d = dir || (a ? Math.sign(t.x - a.x) || 1 : 1);
  t.face = -d;
  const bossArmor = t.boss && !knock && t.hp > 0 && Math.random() < 0.6;
  if (t.hp <= 0) { t.hp = 0; knockDown(t, d, Math.max(kb, 180)); Snd.big(); return true; }
  if (knock || (!t.boss && ++t.hurtCount >= 4)) { knockDown(t, d, kb); Snd.big(); return true; }
  Snd.hit();
  if (bossArmor) { t.vx = d * 40; return true; }
  setState(t, 'hurt'); t.vx = d * kb; t.vy = 0;
  return true;
}
function knockDown(t, dir, kb) {
  setState(t, 'down'); t.vx = dir * Math.max(140, kb * 1.6); t.vz = 330; t.z = Math.max(t.z, 1); t.hurtCount = 0; t.airAtk = false;
}

function attackBox(f) {
  // returns {kind, range, dmg, kb, knock} if this fighter's hitbox is active now
  const s = f.scale / DRAW;
  if (f.state === 'punch' && f.t >= ATK.punch.a && f.t <= ATK.punch.b)
    return { range: ATK.punch.range * s, dmg: (f.finisher ? 10 : ATK.punch.dmg), kb: f.finisher ? 170 : ATK.punch.kb, knock: f.finisher };
  if (f.state === 'kick' && f.t >= ATK.kick.a && f.t <= ATK.kick.b)
    return { range: ATK.kick.range * s, dmg: ATK.kick.dmg, kb: ATK.kick.kb, knock: false };
  if (f.state === 'jump' && f.airAtk)
    return { range: ATK.air.range * s, dmg: ATK.air.dmg, kb: ATK.air.kb, knock: true, air: true };
  if (f.state === 'roll')
    return { range: 70 * s, dmg: 20, kb: 220, knock: true, back: true };
  return null;
}

function resolveHits(f) {
  const box = attackBox(f); if (!box) return;
  for (const o of game.ents) {
    if (o === f || o.team === f.team || o.dead || f.hitIds.has(o.uid)) continue;
    const dx = (o.x - f.x) * f.face, dy = Math.abs(o.y - f.y);
    const near = box.back ? Math.abs(o.x - f.x) < box.range : dx > -12 && dx < box.range;
    if (near && dy < 26 && Math.abs(o.z - f.z) < 110) {
      f.hitIds.add(o.uid);
      const dmg = box.dmg * (f.team === 'p' ? 1 : f.dmgMul) * (f.boss ? 1.25 : 1);
      hurt(o, f, dmg, box.kb, box.knock, f.face);
    }
  }
}

function fireSpecial(f) {
  const ch = CHARS[f.id];
  const isP = f.team === 'p';
  const dmg = isP ? 26 : 13 * f.dmgMul;
  game.shots.push({
    x: f.x + f.face * 60 * f.scale, y: f.y, z: 95 * f.scale, vx: f.face * (ch.fx === 'wind' ? 430 : 620),
    team: f.team, dmg, col: ch.col, fx: ch.fx, life: 1.6, hit: new Set(), owner: f, t: 0,
  });
  if (ch.fx === 'blue' || ch.fx === 'fire') game.shake = 6;
}

function updateFighter(f, dt) {
  f.t += dt; f.anim += dt;
  if (f.inv > 0) f.inv -= dt; if (f.flash > 0) f.flash -= dt;
  if (f.comboT > 0) f.comboT -= dt;
  switch (f.state) {
    case 'punch': if (f.t > ATK.punch.dur * (f.finisher ? 1.4 : 1)) setState(f, 'idle'); break;
    case 'kick': if (f.t > ATK.kick.dur) setState(f, 'idle'); break;
    case 'hurt': f.vx *= 0.85; if (f.t > 0.32) setState(f, 'idle'); break;
    case 'special':
      if (!f.fired && f.t > 0.18) { f.fired = true; fireSpecial(f); }
      if (f.t > 0.55) setState(f, 'idle'); break;
    case 'roll':
      f.vx = 520 * f.face; f.anim += dt * 3;
      if (f.t > 0.6) { setState(f, 'idle'); f.vx = 0; }
      break;
    case 'down':
      if (f.z <= 0) { f.vx *= 0.86; }
      if (f.t > (f.hp <= 0 ? 0.9 : 1.0) && f.z <= 0) {
        if (f.hp <= 0) { f.dead = true; f.deadT = 0; onDeath(f); }
        else { setState(f, 'getup'); f.inv = 0.8; }
      }
      break;
    case 'getup': if (f.t > 0.3) setState(f, 'idle'); break;
    case 'jump': if (f.z <= 0 && f.t > 0.05) { f.airAtk = false; setState(f, 'idle'); f.vx = 0; Snd.tone(90, 0.06, 'square', 0.1); } break;
  }
  // physics
  if (f.z > 0 || f.vz > 0) { f.vz -= GRAV * dt; f.z += f.vz * dt; if (f.z <= 0) { f.z = 0; f.vz = 0; if (f.state === 'down') { game.shake = Math.max(game.shake, 4); dust(f.x, f.y); } } }
  f.x += f.vx * dt; f.y += f.vy * dt;
  f.y = clamp(f.y, GROUND_TOP, GROUND_BOT);
  f.x = clamp(f.x, game.camX + 30, game.camX + W - 30);
  resolveHits(f);
}

// ---------------------------------------------------------------- player
function updatePlayer(p, dt) {
  if (p.dead) return;
  const pr = input.pressed;
  if (canAct(p)) {
    const mx = input.mx, my = input.my;
    p.vx = mx * p.spd; p.vy = my * p.spd * 0.62;
    if (Math.abs(mx) > 0.1) p.face = Math.sign(mx);
    const moving = Math.abs(mx) > 0.1 || Math.abs(my) > 0.1;
    if (moving && p.state !== 'walk') { p.state = 'walk'; }
    if (!moving && p.state !== 'idle') { p.state = 'idle'; }
  }
  if (pr.jump && canAct(p)) { setState(p, 'jump'); p.vz = 600; p.z = 1; p.vx = input.mx * p.spd; p.vy = input.my * p.spd * 0.5; Snd.jump(); }
  if (pr.punch) startAttack(p, 'punch');
  if (pr.kick) startAttack(p, 'kick');
  if (pr.special) {
    if (p.meter >= 100) { if (startSpecial(p)) p.meter = 0; }
    else Snd.tone(120, 0.08, 'square', 0.1);
  }
  updateFighter(p, dt);
}

// ---------------------------------------------------------------- enemy AI
function updateEnemy(e, dt) {
  if (e.dead) { e.deadT += dt; if (e.deadT > 1.0) e.gone = true; return; }
  const p = game.player;
  e.cd -= dt; e.specCd -= dt;
  if (canAct(e) && p && !p.dead) {
    const side = e.x < p.x ? -1 : 1;
    const attackers = game.ents.filter((o) => o.team === 'e' && !o.dead && o.engaged).length;
    if (!e.engaged && attackers < game.maxAttackers && Math.random() < dt * 2) e.engaged = true;
    const want = e.engaged ? 68 * (e.scale / DRAW) : 200 + (e.uid % 3) * 40;
    const tx = p.x + side * want, ty = e.engaged ? p.y : clamp(p.y + ((e.uid % 2) ? 40 : -40), GROUND_TOP, GROUND_BOT);
    const dx = tx - e.x, dy = ty - e.y;
    const spd = e.spd;
    let vx = Math.abs(dx) > 8 ? Math.sign(dx) * spd : 0;
    let vy = Math.abs(dy) > 5 ? Math.sign(dy) * spd * 0.6 : 0;
    e.face = p.x > e.x ? 1 : -1;
    const inRange = Math.abs(p.x - e.x) < 92 * (e.scale / DRAW) && Math.abs(p.y - e.y) < 20;
    if (e.boss && e.specCd <= 0 && Math.abs(p.y - e.y) < 30 && Math.abs(p.x - e.x) > 150 && p.state !== 'down') {
      startSpecial(e); e.specCd = rand(3.5, 6) - game.level * 0.3; e.cd = 1.0; return updateFighter(e, dt);
    }
    if (e.engaged && inRange && e.cd <= 0 && p.state !== 'down') {
      startAttack(e, Math.random() < (e.boss ? 0.5 : 0.7) ? 'punch' : 'kick');
      const c = e.boss ? [0.6, 1.1] : TIERS[e.tier].cd;
      e.cd = rand(c[0], c[1]) * (1 - Math.min(0.35, game.level * 0.06));
      e.finisher = e.boss && Math.random() < 0.25;
      vx = vy = 0;
    }
    if (e.state === 'idle' || e.state === 'walk') {
      e.vx = vx; e.vy = vy;
      e.state = (vx || vy) ? 'walk' : 'idle';
    }
  }
  updateFighter(e, dt);
}

function onDeath(f) {
  if (f.team === 'e') {
    game.score += f.boss ? 1000 : 100 * (f.tier + 1);
    game.kos++;
    if (!f.boss && f.tier >= 1 && Math.random() < 0.35) game.items.push({ x: f.x, y: f.y, kind: Math.random() < 0.5 ? '🍗' : '🍔', t: 0 });
    if (f.boss) { game.bossDown = true; Snd.ko(); banner('K.O.!', 2.2, '#ffde00'); game.slow = 1.6; }
  } else {
    Snd.ko(); game.lives--;
    if (game.lives > 0) { setTimeout(() => respawn(), 1300); }
    else { setTimeout(() => { game.state = 'over'; game.stateT = 0; game.menuKind = null; Snd.stopMusic(); }, 1600); }
  }
}

function respawn() {
  const p = game.player; if (!p || game.state !== 'play') return;
  p.dead = false; p.hp = p.maxhp; p.inv = 2.5; setState(p, 'jump'); p.z = 200; p.vz = 0; p.meter = 100;
  p.x = clamp(p.x, game.camX + 120, game.camX + W - 120);
  // push enemies back
  for (const e of game.ents) if (e.team === 'e' && !e.dead) { hurt(e, null, 0, 200, true, Math.sign(e.x - p.x) || 1); }
}

// ---------------------------------------------------------------- effects
function spark(x, y, z, col, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(120, 420);
    game.parts.push({ x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, life: rand(0.2, 0.45), max: 0.45, col: i % 3 ? col : '#fff', size: rand(3, 7) });
  }
  game.parts.push({ x, y, z, ring: true, life: 0.18, max: 0.18, col: '#fff', size: 10 });
}
function dust(x, y) {
  for (let i = 0; i < 10; i++) game.parts.push({ x: x + rand(-30, 30), y, z: 4, vx: rand(-80, 80), vz: rand(20, 90), life: rand(0.3, 0.6), max: 0.6, col: 'rgba(220,210,190,0.7)', size: rand(6, 12), dust: true });
}
function banner(text, dur, col = '#fff', sub = '') { game.banner = { text, t: 0, dur, col, sub }; }

// ---------------------------------------------------------------- level / waves
const game = {
  state: 'loading', stateT: 0, sel: 0, selConfirm: false,
  level: 0, bosses: [], ents: [], shots: [], parts: [], items: [], player: null,
  camX: 0, lockX: 0, phase: 0, waveQ: [], spawnT: 0, maxAttackers: 2,
  score: 0, lives: 3, hits: 0, hitsT: 0, kos: 0, shake: 0, hitstop: 0, flash: 0, slow: 0,
  banner: null, bg: null, paused: false, muted: false, bossDown: false,
};
const LOCKS = [0, 960, 1920, 2880];
const WORLD = 3840;

function buildWaves(L) {
  const extra = Math.floor(L / 2);
  return [
    Array(3 + extra).fill(0),
    [0, 1, 0, 1, ...Array(extra).fill(1)],
    [1, 0, 1, 2, ...(L >= 2 ? [1] : []), ...(L >= 4 ? [2] : [])],
  ];
}

function startGame(heroId) {
  game.heroId = heroId;
  game.bosses = ORDER.filter((c) => c !== heroId).slice(0, 6);
  game.level = 0; game.score = 0; game.lives = 3;
  startLevel();
}

function startLevel() {
  const L = game.level, bossId = game.bosses[L];
  game.bossId = bossId;
  game.ents = []; game.shots = []; game.parts = []; game.items = [];
  game.camX = 0; game.lockX = 0; game.phase = 0; game.bossDown = false; game.cleared = false;
  game.maxAttackers = 2 + Math.min(2, Math.floor(L / 2));
  game.waves = buildWaves(L);
  const prevMeter = game.player ? game.player.meter : 0;
  game.player = makeFighter(game.heroId, 'p', 180, 440, { hp: 120, spd: 230 });
  game.player.meter = prevMeter;
  game.ents.push(game.player);
  game.bg = buildBackground(bossId, L);
  game.state = 'intro'; game.stateT = 0;
  Snd.startMusic(THEMES[bossId].key);
}

function beginPhase(i) {
  game.phase = i; game.lockX = LOCKS[i];
  if (i < 3) {
    game.waveQ = game.waves[i].slice(); game.spawnT = 0.3;
    banner(i === 0 ? 'FIGHT!' : 'WAVE ' + (i + 1), 1.3, i === 2 ? '#ffcc00' : '#fff');
  } else {
    game.waveQ = []; startVs();
  }
}

function spawnEnemy(tier) {
  const T = TIERS[tier], L = game.level;
  const pool = [game.bossId];
  const side = Math.random() < 0.65 ? 1 : -1;
  const x = side > 0 ? game.camX + W + 40 : game.camX - 40;
  const e = makeFighter(pool[0], 'e', x, rand(GROUND_TOP + 10, GROUND_BOT - 10), {
    tier, scale: T.scale, hp: Math.round(T.hp * (1 + L * 0.18)), dmg: T.dmg * (1 + L * 0.1), spd: T.spd + L * 6,
  });
  const crew = GOONS[game.bossId], gid = crew && crew[tier] && IMG['goon-' + crew[tier]] ? 'goon-' + crew[tier] : null;
  if (gid) { e.sheet = IMG[gid]; e.scale = DRAW * [0.9, 0.95, 1.02][tier]; }
  e.x = x; e.face = -side; e.enter = true;
  game.ents.push(e);
}

function spawnBoss() {
  const L = game.level;
  const b = makeFighter(game.bossId, 'e', game.camX + W + 60, 440, { boss: true, scale: 1.14, hp: Math.round(200 + L * 45), dmg: 1.1 + L * 0.12, spd: 125 + L * 8 });
  b.enter = true;
  game.boss = b; game.ents.push(b);
  banner(CHARS[game.bossId].name, 2.0, '#ff3d3d', 'BOSS FIGHT!');
  Snd.big();
}

function updateLevel(dt) {
  const p = game.player;
  // spawn queue
  if (game.waveQ.length) {
    game.spawnT -= dt;
    const alive = game.ents.filter((e) => e.team === 'e' && !e.dead).length;
    if (game.spawnT <= 0 && alive < 3 + Math.min(2, game.level)) { spawnEnemy(game.waveQ.shift()); game.spawnT = rand(0.5, 1.3); }
  }
  const enemiesLeft = game.ents.some((e) => e.team === 'e' && !e.dead);
  // camera
  const atLock = game.camX >= game.lockX - 1;
  const waveDone = !game.waveQ.length && !enemiesLeft && game.phase < 3 && atLock && game.started;
  let maxCam = game.lockX;
  if (waveDone) {
    maxCam = LOCKS[game.phase + 1];
    if (!game.goShown) { game.goShown = true; game.goT = 0; if (p.hp < p.maxhp) p.hp = Math.min(p.maxhp, p.hp + 15); }
  }
  const target = clamp(p.x - W * 0.42, 0, Math.min(maxCam, WORLD - W));
  if (target > game.camX) game.camX = Math.min(target, game.camX + 420 * dt);
  if (!game.started && game.stateT > 0.2) { game.started = true; beginPhase(0); }
  if (game.started && game.phase < 3 && waveDone && game.camX >= LOCKS[game.phase + 1] - 1) { game.goShown = false; beginPhase(game.phase + 1); }
  // enemies walking in from off-screen are allowed outside clamp briefly
  for (const e of game.ents) if (e.enter && e.x > game.camX + 20 && e.x < game.camX + W - 20) e.enter = false;
  if (game.bossDown && !game.cleared && !game.slow) {
    game.cleared = true;
    setTimeout(() => { if (game.state === 'play') { game.state = 'clear'; game.stateT = 0; Snd.coin(); } }, 1200);
  }
}

// ---------------------------------------------------------------- main update
function update(dt) {
  input.padAxes = readPad();
  const pr = input.pressed;
  if (pr.mute) { Snd.on = !Snd.on; }
  game.stateT += dt;
  if (game.banner) { game.banner.t += dt; if (game.banner.t > game.banner.dur) game.banner = null; }

  if (game.state === 'title') {
    if (pr.tap || pr.start || pr.punch) {
      if (pr.tap && Math.hypot(input.tapX - SOUND_BTN.x, input.tapY - SOUND_BTN.y) < 30) { Snd.on = !Snd.on; }
      else { Snd.init(); Snd.select(); game.state = 'select'; game.stateT = 0; game.sel = 0; }
    }
  } else if (game.state === 'select') updateSelect(pr);
  else if (game.state === 'intro') {
    if (game.stateT > 2.6 || (game.stateT > 0.6 && (pr.tap || pr.start || pr.punch))) { game.state = 'play'; game.stateT = 0; game.started = false; game.goShown = false; }
  } else if (game.state === 'vs') {
    updateVs(dt);
  } else if (game.state === 'play') {
    if (pr.pause) { game.state = 'pause'; game.menuKind = null; Snd.stopMusic(); }
    else updatePlay(dt);
  } else if (game.state === 'pause') {
    const m = menuHit('pause');
    if (m === 'resume' || pr.pause) { game.state = game.pauseFrom === 'vs' ? 'vs' : 'play'; game.pauseFrom = null; Snd.startMusic(THEMES[game.bossId].key); }
    else if (m === 'restart') { if (game.pauseFrom === 'vs') { game.pauseFrom = null; startVs(); Snd.startMusic(THEMES[game.bossId].key); } else restartStage(); }
    else if (m === 'menu') { game.pauseFrom = null; game.vsActive = false; goMenu(); }
  } else if (game.state === 'clear') {
    if (game.stateT > 1.2 && (pr.tap || pr.start || pr.punch)) {
      game.level++;
      if (game.level >= game.bosses.length) { game.state = 'ending'; game.stateT = 0; Snd.startMusic(12); }
      else startLevel();
    }
  } else if (game.state === 'over') {
    const m = game.stateT > 1.0 ? menuHit('over') : null;
    if (m === 'restart') { game.score = Math.floor(game.score / 2); if (game.vsLostAll) { game.vsLostAll = false; game.lives = 3; startVs(); Snd.startMusic(THEMES[game.bossId].key); } else restartStage(); }
    else if (m === 'menu') goMenu();
  } else if (game.state === 'ending') {
    if (game.stateT > 3 && menuHit('ending')) goMenu();
  }
  input.pressed = {};
}

function updateSelect(pr) {
  if (pr.left) { game.sel = (game.sel + 6) % 7; Snd.select(); }
  if (pr.right) { game.sel = (game.sel + 1) % 7; Snd.select(); }
  if (pr.tap && input.tapX < 130 && input.tapY < 64) { goMenu(); return; }
  if (pr.tap) {
    const slot = selectSlotAt(input.tapX, input.tapY);
    if (slot >= 0) { if (slot === game.sel && game.stateT > 0.3) pr.start = true; else { game.sel = slot; Snd.select(); } }
    if (input.tapY > H - 90 && input.tapX > W / 2 - 150 && input.tapX < W / 2 + 150) pr.start = true;
  }
  if ((pr.start || pr.punch) && game.stateT > 0.3) { Snd.coin(); game.player = null; startGame(ORDER[game.sel]); }
}
function selectSlots() {
  const out = []; const w = 128, gap = 6, tot = 7 * w + 6 * gap, x0 = (W - tot) / 2;
  for (let i = 0; i < 7; i++) out.push({ x: x0 + i * (w + gap), y: 120, w, h: 290 });
  return out;
}
function selectSlotAt(x, y) { const s = selectSlots(); for (let i = 0; i < 7; i++) { const r = s[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i; } return -1; }

function updatePlay(dt) {
  if (game.hitstop > 0) { game.hitstop -= dt; return; }
  if (game.slow > 0) { game.slow -= dt; dt *= 0.35; if (game.slow < 0) game.slow = 0; }
  readMove();
  updatePlayer(game.player, dt);
  for (const e of game.ents) if (e.team === 'e') {
    updateEnemy(e, dt);
    if (e.enter) { e.x += (e.face) * 120 * dt; }
  }
  // the clamp in updateFighter would snap entering enemies; undo for those still entering
  game.ents = game.ents.filter((e) => !e.gone);
  // projectiles
  for (const s of game.shots) {
    s.t += dt; s.life -= dt; s.x += s.vx * dt;
    for (const o of game.ents) {
      if (o.team === s.team || o.dead || s.hit.has(o.uid)) continue;
      if (Math.abs(o.x - s.x) < 50 && Math.abs(o.y - s.y) < 34) { s.hit.add(o.uid); hurt(o, s.owner, s.dmg, 260, true, Math.sign(s.vx)); }
    }
    if (Math.random() < 0.7) game.parts.push({ x: s.x - Math.sign(s.vx) * rand(10, 40), y: s.y, z: s.z + rand(-14, 14), vx: -s.vx * 0.1, vz: rand(-40, 40), life: 0.3, max: 0.3, col: s.col, size: rand(4, 9) });
  }
  game.shots = game.shots.filter((s) => s.life > 0 && s.x > game.camX - 100 && s.x < game.camX + W + 100);
  // items
  const p = game.player;
  for (const it of game.items) {
    it.t += dt;
    if (!p.dead && Math.abs(it.x - p.x) < 40 && Math.abs(it.y - p.y) < 26) { it.got = true; p.hp = Math.min(p.maxhp, p.hp + 40); Snd.coin(); game.score += 50; }
  }
  game.items = game.items.filter((i) => !i.got);
  // particles
  for (const q of game.parts) { q.life -= dt; if (!q.ring) { q.x += (q.vx || 0) * dt; q.z += (q.vz || 0) * dt; if (!q.dust) q.vz -= 600 * dt; } }
  game.parts = game.parts.filter((q) => q.life > 0);
  if (game.hitsT > 0) { game.hitsT -= dt; if (game.hitsT <= 0) game.hits = 0; }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  if (game.flash > 0) game.flash -= dt;
  updateLevel(dt);
}

// ---------------------------------------------------------------- drawing
function drawFighter(f, ox) {
  if (f.gone) return;
  if (f.dead && Math.floor(f.deadT * 12) % 2) return;
  if (f.inv > 0 && f.state !== 'roll' && f.state !== 'special' && Math.floor(f.inv * 14) % 2) return;
  const fr = frameOf(f), s = f.scale;
  const sx = (fr % 4) * CELL, sy = Math.floor(fr / 4) * CELL;
  const X = f.x - ox, Y = f.y - f.z - (f.state === 'walk' && Math.floor(f.anim * 8) % 2 ? 3 * s : 0);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(X, f.y + 2, 38 * s * (f.state === 'down' && f.z <= 0 ? 1.8 : 1), 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(X, Y);
  ctx.scale(f.face, 1);
  if (f.state === 'roll') { ctx.translate(0, -60 * s); ctx.rotate(f.t * 22); ctx.translate(0, 60 * s); }
  const dw = CELL * s;
  ctx.drawImage(f.sheet, sx, sy, CELL, CELL, -0.5 * dw, -BASE * dw, dw, dw);
  if (f.flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
  }
  ctx.restore();
  if (f.flash > 0) {
    // white hit flash: redraw additively
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55;
    ctx.translate(X, Y); ctx.scale(f.face, 1);
    ctx.drawImage(f.sheet, sx, sy, CELL, CELL, -0.5 * dw, -BASE * dw, dw, dw);
    ctx.restore();
  }
}

function drawShot(s, ox) {
  const X = s.x - ox, Y = s.y - s.z, dir = Math.sign(s.vx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 1 + Math.sin(s.t * 40) * 0.15;
  if (s.fx === 'beam' || s.fx === 'bolt') {
    ctx.strokeStyle = s.col; ctx.lineWidth = 6; ctx.shadowColor = s.col; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(X - dir * 70, Y);
    for (let i = 1; i <= 6; i++) ctx.lineTo(X - dir * 70 + dir * i * 16, Y + rand(-14, 14));
    ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  const r = (s.fx === 'wind' ? 46 : 32) * pulse;
  const g = ctx.createRadialGradient(X, Y, 2, X, Y, r);
  g.addColorStop(0, '#fff'); g.addColorStop(0.35, s.col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(X, Y, r * (s.fx === 'wind' ? 0.8 : 1.3), r, 0, 0, Math.PI * 2); ctx.fill();
  if (s.fx === 'wind') {
    ctx.strokeStyle = s.col; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X, Y, 18 + i * 12, s.t * 12 + i, s.t * 12 + i + 3.6); ctx.stroke(); }
  }
  ctx.restore();
}

function drawParts(ox) {
  for (const q of game.parts) {
    const a = clamp(q.life / q.max, 0, 1);
    ctx.globalAlpha = a;
    if (q.ring) {
      ctx.strokeStyle = q.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(q.x - ox, q.y - q.z, (1 - a) * 46 + 8, 0, Math.PI * 2); ctx.stroke();
      // star burst
      ctx.fillStyle = '#fff59a'; const X = q.x - ox, Y = q.y - q.z, R = 26 * a + 10;
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const ang = i * Math.PI / 5, rr = i % 2 ? R * 0.4 : R; ctx.lineTo(X + Math.cos(ang) * rr, Y + Math.sin(ang) * rr); } ctx.fill();
    } else {
      ctx.fillStyle = q.col; ctx.fillRect(q.x - ox - q.size / 2, q.y - q.z - q.size / 2, q.size, q.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawWorld() {
  const shx = game.shake ? rand(-game.shake, game.shake) : 0, shy = game.shake ? rand(-game.shake, game.shake) * 0.6 : 0;
  ctx.save(); ctx.translate(shx, shy);
  const ox = game.camX;
  // parallax far layer + near layer
  const bg = game.bg;
  const fx = (ox * 0.35) % bg.far.width;
  ctx.drawImage(bg.far, -fx, 0); if (bg.far.width - fx < W) ctx.drawImage(bg.far, bg.far.width - fx, 0);
  ctx.drawImage(bg.near, ox, 0, W, H, 0, 0, W, H);
  // sortable things
  const list = [];
  for (const e of game.ents) list.push({ y: e.y, f: () => drawFighter(e, ox) });
  for (const s of game.shots) list.push({ y: s.y + 1, f: () => drawShot(s, ox) });
  for (const it of game.items) list.push({ y: it.y, f: () => { ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(it.kind, it.x - ox, it.y + 4 - Math.abs(Math.sin(it.t * 4)) * 6); } });
  list.sort((a, b) => a.y - b.y).forEach((o) => o.f());
  drawParts(ox);
  ctx.restore();
  if (game.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${game.flash * 3})`; ctx.fillRect(0, 0, W, H); }
}

function bar(x, y, w, h, v, col, back = '#300') {
  ctx.fillStyle = '#000'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, col);
  ctx.fillStyle = g; ctx.fillRect(x, y, w * clamp(v, 0, 1), h);
}

function portrait(id, x, y, size, tier) {
  const img = tier !== undefined ? tinted(id, tier) : IMG[id];
  ctx.save(); ctx.fillStyle = '#111'; ctx.fillRect(x, y, size, size); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(x, y, size, size);
  ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
  const c = CHARS[id], hy = (CELL * BASE - CELL * 0.88 * Math.min(1, c.size + 0.1)) + 4; // approx head top
  ctx.drawImage(img, 0, hy, CELL, CELL * 0.42, x - size * 0.45, y, size * 2.3, size * 2.3 * 0.42);
  ctx.restore();
}

function drawHUD() {
  const p = game.player;
  portrait(game.heroId, 18, 14, 54);
  txt(CHARS[game.heroId].name, 82, 22, 16, '#fff', 'left');
  bar(82, 34, 250, 16, p.hp / p.maxhp, p.hp / p.maxhp < 0.3 ? '#ff3b3b' : '#ffd400');
  // special meter
  const full = p.meter >= 100;
  bar(82, 56, 170, 9, p.meter / 100, full ? (Math.floor(game.stateT * 8) % 2 ? '#fff' : '#ff3df0') : '#38c7ff', '#012');
  if (full) txt('SPECIAL READY!', 262, 61, 11, '#ffcc00', 'left');
  txt('x' + game.lives, 352, 42, 18, '#fff', 'left');
  txt(String(game.score).padStart(7, '0'), W / 2, 58, 18, '#fff');
  txt('STAGE ' + (game.level + 1), W - 30, 50, 13, '#aaf', 'right');
  // pause button
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(PAUSE_BTN.x - 8, PAUSE_BTN.y - 9, 5, 18); ctx.fillRect(PAUSE_BTN.x + 3, PAUSE_BTN.y - 9, 5, 18);
  // boss bar
  const b = game.boss && game.ents.includes(game.boss) ? game.boss : null;
  if (b && game.phase === 3) {
    txt(CHARS[b.id].name, W - 82, 22, 16, '#ff6b6b', 'right');
    bar(W - 332, 34, 250, 16, b.hp / b.maxhp, '#ff2d55');
    portrait(b.id, W - 72, 14, 54);
  } else if (game.started && game.phase < 3) {
    txt('WAVE ' + (game.phase + 1) + '/3', W - 30, 26, 16, '#fff', 'right');
  }
  // GO arrow
  if (game.goShown && Math.floor(game.stateT * 3) % 2) { txt('GO ➜', W - 110, H / 2 - 60, 44, '#ffde00'); }
  // combo counter
  if (game.hits >= 3) {
    const sc = 1 + Math.max(0, game.hitsT - 1.1) * 2;
    txt(game.hits + ' HIT', 90, 150, 40 * sc, '#ffde00', 'left'); txt('COMBO!', 90, 188, 26, '#ff7a00', 'left');
  }
  // banner
  if (game.banner) {
    const bn = game.banner, k = Math.min(1, bn.t * 6), sc = 2 - k;
    ctx.save(); ctx.translate(W / 2, H / 2 - 50); ctx.scale(sc, sc);
    ctx.globalAlpha = bn.t > bn.dur - 0.25 ? (bn.dur - bn.t) / 0.25 : 1;
    if (bn.sub) txt(bn.sub, 0, -52, 26, '#fff');
    txt(bn.text, 0, 0, 72, bn.col, 'center', '#000', 10);
    ctx.restore();
  }
}

function drawControls() {
  if (!touchUsed) {
    ctx.globalAlpha = 0.75;
    txt(input.pad ? 'Controller: Move: stick / D-pad   Punch: ✕   Kick: ○   Jump: □   Special: △   Pause: Options'
      : 'Move: ←↑↓→   Punch: J   Kick: K   Jump: Space   Special: L   Pause: P', W / 2, H - 16, 13, '#fff');
    ctx.globalAlpha = 1; return;
  }
  // joystick
  if (joy) {
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 58, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.7; const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 55) / (d || 1);
    ctx.beginPath(); ctx.arc(joy.ox + dx * m, joy.oy + dy * m, 28, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  } else {
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(120, H - 110, 58, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(120, H - 110, 26, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  const held = new Set(Object.values(btnTouches));
  // buttons go see-through when a fighter is standing behind them
  const boxes = game.ents.filter((f) => !f.dead).map((f) => { const X = f.x - game.camX, h = 175 * f.scale, w = 70 * f.scale; return { x0: X - w, x1: X + w, y0: f.y - f.z - h, y1: f.y - f.z + 10 }; });
  for (const [n, b] of Object.entries(BTN)) {
    const ready = n !== 'special' || game.player.meter >= 100;
    const covers = boxes.some((q) => b.x + b.r > q.x0 && b.x - b.r < q.x1 && b.y + b.r > q.y0 && b.y - b.r < q.y1);
    ctx.globalAlpha = held.has(n) ? 0.9 : covers ? 0.2 : ready ? 0.55 : 0.25;
    ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = covers && !held.has(n) ? 0.45 : 1; txt(b.label, b.x, b.y + 2, b.r * 0.8, '#fff'); ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- screens
// Title group shot: [id, x, feetY, scale, faceLeft]  (back row first so the front row overlaps it)
const TITLE_CREW = [
  ['champion', 135, 470, 1.04, false], ['gigabyte', 330, 452, 0.98, false], ['brawler', 630, 452, 1.0, true], ['challenger', 825, 470, 1.04, true],
  ['kai', 265, 532, 1.2, false], ['boy-wonder', 480, 540, 1.34, false], ['ladybug', 700, 534, 1.18, true],
];
function drawTitle() {
  const bg = titleBg();
  ctx.drawImage(bg.far, -(game.stateT * 30) % bg.far.width, 0); ctx.drawImage(bg.far, bg.far.width - (game.stateT * 30) % bg.far.width, 0);
  ctx.drawImage(bg.near, 0, 0, W, H, 0, 0, W, H);
  ctx.fillStyle = 'rgba(10,0,30,0.5)'; ctx.fillRect(0, 0, W, H);
  // spotlight glow behind the crew
  const sg = ctx.createRadialGradient(W / 2, H - 60, 20, W / 2, H - 60, 520);
  sg.addColorStop(0, 'rgba(255,120,40,0.45)'); sg.addColorStop(1, 'rgba(255,60,120,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  // the crew
  TITLE_CREW.forEach(([id, x, fy, sc, flip], i) => {
    if (!IMG[id]) return;
    const back = i < 4, dw = CELL * sc * CHARS[id].size;
    const fr = F.IDLE[Math.floor(game.stateT * 6 + i * 1.7) % 4];
    ctx.save(); ctx.translate(x, fy);
    if (flip) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 2, dw * 0.22, dw * 0.05, 0, 0, 7); ctx.fill();
    if (back) ctx.filter = 'brightness(0.78)';
    ctx.drawImage(IMG[id], (fr % 4) * CELL, Math.floor(fr / 4) * CELL, CELL, CELL, -dw / 2, -dw * BASE, dw, dw);
    ctx.restore();
  });
  // logo
  const L = IMG['logo'];
  if (L) {
    const bob = Math.sin(game.stateT * 2.2) * 4, w = 470, h = L.height * w / L.width;
    ctx.save(); ctx.translate(W / 2, 128 + bob); ctx.rotate(-0.03 + Math.sin(game.stateT * 1.3) * 0.01);
    ctx.drawImage(L, -w / 2, -h / 2, w, h); ctx.restore();
  }
  txt('A SUBHAAN PRODUCTION', W / 2, 262, 17, '#8ff', 'center');
  if (Math.floor(game.stateT * 2) % 2 === 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(ctx, W / 2 - 190, 290, 380, 46, 12); ctx.fill();
    txt(touchUsed || 'ontouchstart' in window ? 'TAP TO START' : 'PRESS ENTER OR CLICK', W / 2, 314, 28, '#fff');
  }
  txt('© 2026  7 FIGHTERS · 6 STAGES', W - 12, H - 14, 12, '#ccc', 'right');
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(SOUND_BTN.x, SOUND_BTN.y, SOUND_BTN.r, 0, 7); ctx.fill();
  txt(Snd.on ? '♪' : '×', SOUND_BTN.x, SOUND_BTN.y + 1, 20, '#fff', 'center', null);
}
let _tbg = null;
function titleBg() { return _tbg || (_tbg = buildBackground('kai', 0)); }

function drawSelect() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b0a3a'); g.addColorStop(1, '#4a0f4e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 20; i++) { ctx.fillStyle = `rgba(255,61,240,${0.05 + (i % 3) * 0.03})`; ctx.fillRect(0, i * 28 + ((game.stateT * 40) % 28), W, 2); }
  txt('CHOOSE YOUR FIGHTER', W / 2, 60, 40, '#ffde00');
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(ctx, 16, 16, 110, 44, 10); ctx.fill(); txt('◀ BACK', 71, 39, 18, '#fff');
  const slots = selectSlots();
  slots.forEach((r, i) => {
    const id = ORDER[i], sel = i === game.sel;
    ctx.fillStyle = sel ? 'rgba(255,222,0,0.22)' : 'rgba(0,0,0,0.35)'; rrect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.lineWidth = sel ? 5 : 2; ctx.strokeStyle = sel ? '#ffde00' : 'rgba(255,255,255,0.35)'; ctx.stroke();
    const fr = sel ? F.IDLE[Math.floor(game.stateT * 7) % 4] : 0, s = 0.78 * CHARS[id].size * (sel ? 1.06 : 1);
    const dw = CELL * s;
    ctx.drawImage(IMG[id], (fr % 4) * CELL, 0, CELL, CELL, r.x + r.w / 2 - dw / 2, r.y + r.h - 46 - dw * BASE, dw, dw);
    const nm = CHARS[id].name.split(' ');
    nm.forEach((n, k) => txt(n, r.x + r.w / 2, r.y + r.h - 34 + k * 17 - (nm.length - 1) * 8, 14, sel ? '#ffde00' : '#fff'));
  });
  const c = CHARS[ORDER[game.sel]];
  const mv = MOVES[ORDER[game.sel]];
  txt(mv.sp.map((m) => m.n).join('  ·  '), W / 2, 432, 18, c.col);
  txt('SUPER: ' + mv.su.n, W / 2, 456, 15, '#fff');
  ctx.fillStyle = '#ff2d55'; rrect(ctx, W / 2 - 140, H - 82, 280, 60, 14); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
  txt('FIGHT!', W / 2, H - 52, 34, '#fff');
}

function drawIntro() {
  drawWorldStatic();
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
  const id = game.bossId, k = Math.min(1, game.stateT * 2);
  txt('STAGE ' + (game.level + 1), W / 2 - 160, 140, 54, '#fff');
  txt(THEMES[id].title, W / 2 - 160, 205, 34, '#ffde00');
  txt('BOSS', W / 2 - 160, 300, 22, '#aaa');
  txt(CHARS[id].name, W / 2 - 160, 340, 40, '#ff3d3d');
  const dw = CELL * 1.6 * CHARS[id].size;
  ctx.drawImage(IMG[id], (Math.floor(game.stateT * 6) % 4) * CELL, 0, CELL, CELL, W - 120 - dw * 0.75 + (1 - k) * 300, H - 30 - dw * BASE, dw, dw);
}
function drawWorldStatic() {
  const bg = game.bg; ctx.drawImage(bg.far, 0, 0); ctx.drawImage(bg.near, 0, 0, W, H, 0, 0, W, H);
}

function drawOverlay(title, sub, col, dy = -30) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
  txt(title, W / 2, H / 2 + dy, 70, col, 'center', '#000', 10);
  if (sub && Math.floor(game.stateT * 2) % 2 === 0) txt(sub, W / 2, H / 2 + 50, 24, '#fff');
}

function drawEnding() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffcf3d'); g.addColorStop(1, '#ff3d7a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const r = seeded(i)(); ctx.fillStyle = ['#fff', '#3df', '#f3d', '#3f6'][i % 4]; ctx.fillRect((r * W + game.stateT * 60 * (i % 5 + 1)) % W, (i * 37 + game.stateT * 120 * (1 + (i % 3))) % H, 8, 14); }
  const id = game.heroId, dw = CELL * 1.35;
  ctx.drawImage(IMG[id], (12 % 4) * CELL, 3 * CELL, CELL, CELL, W / 2 - dw / 2, H - 50 - dw * BASE + 40 - Math.abs(Math.sin(game.stateT * 4)) * 30, dw, dw);
  if (game.trueEnd && IMG['feraldon']) {   // the defeated mutant, knocked out in the background
    const fw = CELL * 2.2;
    ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(W - 240, H - 20); ctx.scale(-1, 1);
    ctx.drawImage(IMG['feraldon'], 2 * CELL, 3 * CELL, CELL, CELL, -fw / 2, -fw * BASE, fw, fw); ctx.restore();
    for (let i = 0; i < 3; i++) txt('★', W - 280 + Math.cos(game.stateT * 4 + i * 2.1) * 40, H - 150 + Math.sin(game.stateT * 4 + i * 2.1) * 10, 22, '#fff36b');
  }
  txt(game.trueEnd ? 'TRUE ENDING!' : 'YOU WIN!', W / 2, 90, 80, '#fff', 'center', '#000', 12);
  txt(game.trueEnd ? CHARS[id].name + ' DEFEATED FERALDON AND SAVED FIGHT NIGHT!' : CHARS[id].name + ' IS THE FIGHT NIGHT CHAMPION!', W / 2, 160, 24, '#fff');
  txt('SCORE ' + game.score, W / 2, 200, 22, '#000', 'center', null);
  
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  const k = view.dpr * view.s;
  ctx.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.imageSmoothingEnabled = true;
  switch (game.state) {
    case 'title': drawTitle(); break;
    case 'select': drawSelect(); break;
    case 'intro': drawIntro(); break;
    case 'play': drawWorld(); drawHUD(); drawControls(); break;
    case 'vs': drawVs(); break;
    case 'pause': if (game.pauseFrom === 'vs') drawVs(); else { drawWorld(); drawHUD(); } drawOverlay('PAUSED', '', '#fff', -130); drawMenu('pause'); break;
    case 'clear': if (game.bossDown && vs && game.bossId === vs.b.id) drawVs(); else { drawWorld(); drawHUD(); } drawOverlay('STAGE CLEAR!', 'TAP FOR NEXT STAGE', '#3dff8a'); break;
    case 'over': if (game.vsLostAll) drawVs(); else drawWorld(); drawOverlay('GAME OVER', '', '#ff3d3d', -100); if (game.stateT > 1) drawMenu('over'); break;
    case 'ending': drawEnding(); if (game.stateT > 3) drawMenu('ending'); break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- backgrounds (procedural pixel-ish scenes)
function buildBackground(bossId, L) {
  const far = document.createElement('canvas'); far.width = 1920; far.height = H;
  const near = document.createElement('canvas'); near.width = WORLD; near.height = H;
  const theme = THEMES[bossId] || THEMES.kai;
  theme.paint(far.getContext('2d'), near.getContext('2d'), seeded(L * 97 + 13));
  return { far, near };
}
function sky(c, w, stops) { const g = c.createLinearGradient(0, 0, 0, H); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, w, H); }
function skyline(c, w, r, col, minH, maxH, winCol, base = GROUND_TOP) {
  let x = 0; while (x < w) {
    const bw = 60 + r() * 110, bh = minH + r() * (maxH - minH);
    c.fillStyle = col; c.fillRect(x, base - bh, bw, bh);
    if (winCol) { c.fillStyle = winCol; for (let wy = base - bh + 12; wy < base - 20; wy += 18) for (let wx = x + 8; wx < x + bw - 10; wx += 16) if (r() < 0.35) c.fillRect(wx, wy, 7, 9); }
    x += bw + 4 + r() * 20;
  }
}
function floor(c, w, top, cols, lineCol, tiles) {
  const g = c.createLinearGradient(0, top, 0, H); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]); c.fillStyle = g; c.fillRect(0, top, w, H - top);
  c.strokeStyle = lineCol; c.lineWidth = 2;
  for (let y = top + 18, k = 1; y < H; y += 14 + k * 5, k++) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  if (tiles) for (let x = -400; x < w + 400; x += tiles) { c.beginPath(); c.moveTo(x, top); c.lineTo(x + (x - w / 2) * 0.0 - 220, H); c.stroke(); }
}
function neon(c, x, y, text, col, size = 26) {
  c.save(); c.font = `900 ${size}px "Arial Black", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(text).width + 30;
  c.fillStyle = 'rgba(0,0,0,0.6)'; rrect(c, x - w / 2, y - size * 0.8, w, size * 1.6, 8); c.fill();
  c.shadowColor = col; c.shadowBlur = 18; c.strokeStyle = col; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#fff'; c.fillText(text, x, y); c.fillStyle = col; c.globalAlpha = 0.6; c.fillText(text, x, y);
  c.restore();
}
function paintAlley(f, n, r) {
  sky(f, 1920, ['#0c0620', '#2a1250', '#5b1f6b']);
  f.fillStyle = '#fff'; for (let i = 0; i < 80; i++) f.fillRect(r() * 1920, r() * 180, 2, 2);
  skyline(f, 1920, r, '#1b1033', 120, 280, '#ffd76b');
  skyline(f, 1920, r, '#140b26', 60, 170, '#ff6bd5');
  // near: brick walls with gaps
  const wallTop = 120;
  for (let x = 0; x < WORLD; x += 480) {
    const w = 360 + r() * 80;
    n.fillStyle = '#4a2530'; n.fillRect(x, wallTop, w, GROUND_TOP - wallTop);
    n.fillStyle = '#3a1b24';
    for (let y = wallTop; y < GROUND_TOP; y += 16) for (let bx = x + ((y / 16) % 2) * 16; bx < x + w; bx += 32) n.fillRect(bx, y, 30, 2), n.fillRect(bx, y, 2, 14);
    n.fillStyle = 'rgba(0,0,0,0.25)'; n.fillRect(x, wallTop, w, 18);
    neon(n, x + w / 2, wallTop + 70 + r() * 60, ['FIGHT', 'ARCADE', 'NOODLES', 'KAI\'S GYM', 'K.O.', 'OPEN 24/7', 'SUBHAAN'][Math.floor(r() * 7)], ['#ff3df0', '#38f4ff', '#ffde00', '#3dff8a'][Math.floor(r() * 4)]);
    // graffiti tag
    n.save(); n.globalAlpha = 0.5; n.font = 'italic 900 34px Impact, sans-serif'; n.fillStyle = ['#3df', '#f3d', '#3f6'][Math.floor(r() * 3)]; n.fillText(['BOOM!', 'POW', 'WONDER', 'ZAP!'][Math.floor(r() * 4)], x + 30 + r() * 100, GROUND_TOP - 40); n.restore();
    // fence in the gap
    n.strokeStyle = 'rgba(160,160,190,0.45)'; n.lineWidth = 2;
    for (let fx = x + w; fx < x + 480; fx += 12) { n.beginPath(); n.moveTo(fx, 200); n.lineTo(fx + 40, GROUND_TOP); n.moveTo(fx + 40, 200); n.lineTo(fx, GROUND_TOP); n.stroke(); }
    // bins & tyres
    n.fillStyle = '#2d4a3a'; n.fillRect(x + w - 90, GROUND_TOP - 60, 70, 60); n.fillStyle = '#1e3328'; n.fillRect(x + w - 95, GROUND_TOP - 66, 80, 10);
    n.fillStyle = '#111'; n.beginPath(); n.ellipse(x + 40, GROUND_TOP - 16, 26, 16, 0, 0, 7); n.fill(); n.fillStyle = '#333'; n.beginPath(); n.ellipse(x + 40, GROUND_TOP - 16, 10, 6, 0, 0, 7); n.fill();
  }
  floor(n, WORLD, GROUND_TOP, ['#2c2838', '#17141f'], 'rgba(255,255,255,0.05)');
  for (let i = 0; i < 26; i++) { n.fillStyle = 'rgba(120,80,255,0.18)'; n.beginPath(); n.ellipse(r() * WORLD, GROUND_TOP + 40 + r() * 160, 40 + r() * 50, 8 + r() * 6, 0, 0, 7); n.fill(); }
}
function paintGym(f, n, r) {
  sky(f, 1920, ['#2a1d12', '#3b2a1a']);
  for (let x = 0; x < 1920; x += 240) { f.fillStyle = '#20150c'; f.fillRect(x + 60, 40, 120, 160); f.fillStyle = '#6b8fb8'; f.fillRect(x + 66, 46, 108, 148); f.fillStyle = '#20150c'; f.fillRect(x + 118, 46, 4, 148); f.fillRect(x + 66, 118, 108, 4); }
  n.fillStyle = '#5a3d24'; n.fillRect(0, 90, WORLD, GROUND_TOP - 90);
  for (let x = 0; x < WORLD; x += 60) { n.fillStyle = x % 120 ? '#553a22' : '#5f4228'; n.fillRect(x, 90, 58, GROUND_TOP - 90); }
  for (let x = 120; x < WORLD; x += 520) {
    // poster
    n.fillStyle = '#e8d9b0'; n.fillRect(x, 130, 90, 120); n.fillStyle = '#c21f2f'; n.fillRect(x + 6, 136, 78, 30);
    n.fillStyle = '#fff'; n.font = '900 14px Impact'; n.textAlign = 'center'; n.fillText('CHAMPION', x + 45, 156); n.fillStyle = '#222'; n.fillText('FIGHT NIGHT', x + 45, 230);
    n.fillStyle = '#333'; n.beginPath(); n.arc(x + 45, 195, 20, 0, 7); n.fill();
    // punching bag
    const bx = x + 260; n.strokeStyle = '#999'; n.lineWidth = 3; n.beginPath(); n.moveTo(bx, 90); n.lineTo(bx, 150); n.stroke();
    n.fillStyle = '#b3202c'; rrect(n, bx - 24, 150, 48, 120, 20); n.fill(); n.fillStyle = '#7a1520'; n.fillRect(bx - 24, 190, 48, 8);
    // lamp
    n.fillStyle = '#222'; n.fillRect(x + 380, 90, 4, 30); n.fillStyle = '#ffe9a3'; n.beginPath(); n.moveTo(x + 360, 120); n.lineTo(x + 404, 120); n.lineTo(x + 394, 106); n.lineTo(x + 370, 106); n.fill();
  }
  // ring at the boss area
  const rx = 2880 + 120; n.fillStyle = '#1d3d8f'; n.fillRect(rx, GROUND_TOP - 70, 720, 70);
  ['#ff2d2d', '#fff', '#2d6bff'].forEach((c, i) => { n.fillStyle = c; n.fillRect(rx, GROUND_TOP - 160 + i * 30, 720, 6); });
  n.fillStyle = '#ccc'; n.fillRect(rx - 10, GROUND_TOP - 180, 16, 180); n.fillRect(rx + 714, GROUND_TOP - 180, 16, 180);
  floor(n, WORLD, GROUND_TOP, ['#9a6634', '#6e451f'], 'rgba(0,0,0,0.18)', 90);
}
function paintGarden(f, n, r) {
  sky(f, 1920, ['#8a9bb0', '#c4ced8', '#e3e7ea']);
  for (let i = 0; i < 18; i++) { const x = r() * 1920, y = 30 + r() * 140; f.fillStyle = 'rgba(255,255,255,0.75)'; for (let k = 0; k < 5; k++) { f.beginPath(); f.ellipse(x + k * 28, y + (k % 2) * 8, 40, 22, 0, 0, 7); f.fill(); } }
  // houses
  for (let x = 0; x < 1920; x += 260) { const h = 120 + r() * 40; f.fillStyle = '#8e6f5e'; f.fillRect(x + 20, GROUND_TOP - 70 - h, 200, h); f.fillStyle = '#5b3d33'; f.beginPath(); f.moveTo(x + 10, GROUND_TOP - 70 - h); f.lineTo(x + 120, GROUND_TOP - 140 - h); f.lineTo(x + 230, GROUND_TOP - 70 - h); f.fill(); f.fillStyle = '#d9e6f2'; f.fillRect(x + 50, GROUND_TOP - 40 - h, 40, 36); f.fillRect(x + 150, GROUND_TOP - 40 - h, 40, 36); }
  // fence
  for (let x = 0; x < WORLD; x += 70) { n.fillStyle = x % 140 ? '#8a5a35' : '#7d5130'; n.fillRect(x, 170, 66, GROUND_TOP - 170); n.fillStyle = '#6a4326'; n.fillRect(x, 200, 70, 6); n.fillRect(x, 290, 70, 6); }
  for (let x = 300; x < WORLD; x += 900) { n.fillStyle = '#4e6b3c'; n.fillRect(x, 150, 220, 200); n.fillStyle = '#3c5230'; n.beginPath(); n.moveTo(x - 15, 150); n.lineTo(x + 110, 100); n.lineTo(x + 235, 150); n.fill(); n.fillStyle = '#2a1d12'; n.fillRect(x + 80, 230, 60, 120); }
  for (let i = 0; i < 60; i++) { const x = r() * WORLD; n.fillStyle = '#2f6b2a'; n.fillRect(x, GROUND_TOP - 30, 6, 30); n.fillStyle = ['#ff4d6d', '#ffd23d', '#fff', '#b06bff'][i % 4]; n.beginPath(); n.arc(x + 3, GROUND_TOP - 32, 8, 0, 7); n.fill(); }
  const g = n.createLinearGradient(0, GROUND_TOP, 0, H); g.addColorStop(0, '#5fae4a'); g.addColorStop(1, '#3d8530'); n.fillStyle = g; n.fillRect(0, GROUND_TOP, WORLD, H - GROUND_TOP);
  for (let x = 0; x < WORLD; x += 120) { n.fillStyle = 'rgba(255,255,255,0.06)'; n.fillRect(x, GROUND_TOP, 60, H - GROUND_TOP); }
  n.fillStyle = '#b8ad9c'; for (let x = 0; x < WORLD; x += 90) { n.fillRect(x + 4, 440, 82, 40); } n.fillStyle = 'rgba(0,0,0,0.15)'; for (let x = 0; x < WORLD; x += 90) n.fillRect(x + 4, 476, 82, 4);
}
function paintRoof(f, n, r) {
  sky(f, 1920, ['#2b1a5a', '#c2457a', '#ff9a4a', '#ffd27a']);
  f.fillStyle = '#ffe9a8'; f.beginPath(); f.arc(1400, 260, 80, 0, 7); f.fill();
  skyline(f, 1920, r, '#3a2050', 140, 300, '#ffcf7a');
  skyline(f, 1920, r, '#24133a', 80, 200, null);
  n.fillStyle = '#5d5568'; n.fillRect(0, GROUND_TOP - 40, WORLD, 40); n.fillStyle = '#4a4354'; n.fillRect(0, GROUND_TOP - 46, WORLD, 8);
  for (let x = 200; x < WORLD; x += 640) {
    n.fillStyle = '#7a5a3a'; n.fillRect(x, 170, 90, 120); n.fillStyle = '#5a4028'; n.beginPath(); n.moveTo(x - 8, 170); n.lineTo(x + 45, 140); n.lineTo(x + 98, 170); n.fill(); n.fillStyle = '#3a2a1a'; n.fillRect(x + 10, 290, 8, 30); n.fillRect(x + 72, 290, 8, 30);
    n.fillStyle = '#9aa0a8'; n.fillRect(x + 260, GROUND_TOP - 110, 110, 70); n.fillStyle = '#6f757d'; for (let k = 0; k < 6; k++) n.fillRect(x + 268 + k * 17, GROUND_TOP - 100, 10, 50);
    n.strokeStyle = '#333'; n.lineWidth = 4; n.beginPath(); n.moveTo(x + 470, GROUND_TOP - 46); n.lineTo(x + 470, 120); n.moveTo(x + 450, 150); n.lineTo(x + 490, 150); n.moveTo(x + 455, 175); n.lineTo(x + 485, 175); n.stroke();
    n.fillStyle = '#ff2d2d'; n.beginPath(); n.arc(x + 470, 118, 5, 0, 7); n.fill();
  }
  floor(n, WORLD, GROUND_TOP, ['#6d6577', '#4a4352'], 'rgba(0,0,0,0.15)', 140);
}
function paintCyber(f, n, r) {
  sky(f, 1920, ['#02030f', '#06123a', '#0b2466']);
  f.strokeStyle = 'rgba(56,244,255,0.15)'; f.lineWidth = 1; for (let x = 0; x < 1920; x += 40) { f.beginPath(); f.moveTo(x, 0); f.lineTo(x, GROUND_TOP); f.stroke(); } for (let y = 0; y < GROUND_TOP; y += 40) { f.beginPath(); f.moveTo(0, y); f.lineTo(1920, y); f.stroke(); }
  f.fillStyle = 'rgba(56,244,255,0.25)'; f.font = '14px monospace'; for (let i = 0; i < 120; i++) f.fillText(r() < 0.5 ? '1' : '0', r() * 1920, r() * GROUND_TOP);
  for (let x = 0; x < WORLD; x += 150) {
    n.fillStyle = '#0d1326'; n.fillRect(x + 10, 110, 120, GROUND_TOP - 110); n.strokeStyle = '#1f2d55'; n.lineWidth = 2; n.strokeRect(x + 10, 110, 120, GROUND_TOP - 110);
    for (let y = 124; y < GROUND_TOP - 10; y += 16) { n.fillStyle = '#16203d'; n.fillRect(x + 18, y, 104, 10); n.fillStyle = ['#38f4ff', '#3dff8a', '#ff3df0', '#ffde00'][Math.floor(r() * 4)]; if (r() < 0.6) n.fillRect(x + 22 + r() * 80, y + 3, 4, 4); }
  }
  for (let x = 400; x < WORLD; x += 800) neon(n, x, 80, ['GIGABYTE', 'GRIND', 'SYSTEM OK', 'LEVEL UP'][Math.floor(r() * 4)], '#c27bff', 30);
  const g = n.createLinearGradient(0, GROUND_TOP, 0, H); g.addColorStop(0, '#0a0f24'); g.addColorStop(1, '#03050f'); n.fillStyle = g; n.fillRect(0, GROUND_TOP, WORLD, H - GROUND_TOP);
  n.strokeStyle = 'rgba(56,244,255,0.5)'; n.lineWidth = 2;
  for (let y = GROUND_TOP, k = 0; y < H; y += 10 + k * 4, k++) { n.beginPath(); n.moveTo(0, y); n.lineTo(WORLD, y); n.stroke(); }
  for (let x = 0; x < WORLD; x += 80) { n.beginPath(); n.moveTo(x, GROUND_TOP); n.lineTo(x - 120, H); n.stroke(); }
}
function paintPark(f, n, r) {
  sky(f, 1920, ['#3aa7ff', '#8fd3ff', '#d4f0ff']);
  f.fillStyle = '#fff6b0'; f.beginPath(); f.arc(300, 90, 50, 0, 7); f.fill();
  for (let i = 0; i < 10; i++) { const x = r() * 1920, y = 40 + r() * 100; f.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { f.beginPath(); f.ellipse(x + k * 30, y, 36, 20, 0, 0, 7); f.fill(); } }
  for (let x = 0; x < 1920; x += 120) { f.fillStyle = '#4aa64a'; f.beginPath(); f.ellipse(x + 60, GROUND_TOP - 40, 90, 70 + r() * 40, 0, 0, 7); f.fill(); }
  for (let x = 80; x < WORLD; x += 420) {
    n.fillStyle = '#6b4226'; n.fillRect(x + 40, 150, 30, GROUND_TOP - 150);
    n.fillStyle = '#2f8f3a'; [[55, 120, 90], [10, 160, 60], [100, 160, 60], [55, 70, 60]].forEach(([dx, dy, rr]) => { n.beginPath(); n.arc(x + dx, dy, rr, 0, 7); n.fill(); });
    // giant flower + ladybug
    const fx = x + 260; n.fillStyle = '#2f7a2a'; n.fillRect(fx, 200, 8, GROUND_TOP - 200);
    n.fillStyle = ['#ff4d8d', '#ffd23d', '#b06bff'][Math.floor(r() * 3)]; for (let k = 0; k < 6; k++) { n.beginPath(); n.ellipse(fx + 4 + Math.cos(k) * 26, 196 + Math.sin(k) * 26, 20, 14, k, 0, 7); n.fill(); } n.fillStyle = '#ffde00'; n.beginPath(); n.arc(fx + 4, 196, 16, 0, 7); n.fill();
    n.fillStyle = '#e8202f'; n.beginPath(); n.ellipse(fx + 40, 280, 22, 16, 0, 0, 7); n.fill(); n.fillStyle = '#111'; n.fillRect(fx + 39, 264, 2, 32); [[-10, -4], [8, -6], [-8, 6], [10, 6]].forEach(([a, b]) => { n.beginPath(); n.arc(fx + 40 + a, 280 + b, 4, 0, 7); n.fill(); }); n.beginPath(); n.arc(fx + 60, 278, 8, 0, 7); n.fill();
  }
  const g = n.createLinearGradient(0, GROUND_TOP, 0, H); g.addColorStop(0, '#78c850'); g.addColorStop(1, '#4e9a35'); n.fillStyle = g; n.fillRect(0, GROUND_TOP, WORLD, H - GROUND_TOP);
  n.fillStyle = '#d9b37a'; n.fillRect(0, 410, WORLD, 60); n.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 300; i++) n.fillRect(r() * WORLD, 412 + r() * 56, 4, 3);
}
function paintDojo(f, n, r) {
  sky(f, 1920, ['#2a0f0f', '#5a1d1d']);
  for (let x = 0; x < 1920; x += 320) { f.fillStyle = '#3a1414'; f.beginPath(); f.moveTo(x, GROUND_TOP); f.lineTo(x + 160, 120); f.lineTo(x + 320, GROUND_TOP); f.fill(); }
  n.fillStyle = '#e9dcc0'; n.fillRect(0, 110, WORLD, GROUND_TOP - 110);
  for (let x = 0; x < WORLD; x += 120) { n.fillStyle = '#5a2e1a'; n.fillRect(x, 110, 10, GROUND_TOP - 110); } n.fillRect(0, 110, WORLD, 12); n.fillRect(0, 220, WORLD, 6);
  for (let x = 300; x < WORLD; x += 700) { n.fillStyle = '#c21f2f'; n.beginPath(); n.arc(x, 170, 30, 0, 7); n.fill(); neon(n, x + 250, 170, 'WONDER', '#ff8a1c', 24); }
  floor(n, WORLD, GROUND_TOP, ['#c9a46a', '#9b7a45'], 'rgba(0,0,0,0.15)', 110);
}

// ---------------------------------------------------------------- loop
let last = 0;
function frame(t) {
  const dt = Math.min(1 / 30, (t - last) / 1000 || 0); last = t;
  try { update(dt); render(); } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}

(async function boot() {
  const ids = Object.keys(CHARS);
  const goons = [].concat(...Object.values(GOONS));
  await Promise.all([...ids.map((id) => loadImg(id, 'assets/' + id + '.png')), loadImg('boy-wonder-portrait', 'assets/boy-wonder-portrait.png'), loadImg('logo', 'assets/logo.png'), loadImg('feraldon', 'assets/feraldon.png'),
    ...goons.map((g) => loadImg('goon-' + g, 'assets/goon-' + g + '.png'))]);
  document.getElementById('loading').remove();
  game.state = 'title'; game.stateT = 0;
  // test hook for automated checks
  window.__game = game;
  requestAnimationFrame(frame);
})();
