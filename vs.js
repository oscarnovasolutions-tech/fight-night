/* FIGHT NIGHT — 1v1 boss arena (Street Fighter style).
   Loaded after game.js and reuses its globals (game, ctx, IMG, CHARS, Snd, input, spark, txt, bar, ...).
   Controls:  P punch · K kick · B block (hold) · ★ special (alone / +forward / +down) · SUPER when the meter is full
              stick/arrows: walk, up = jump, down = crouch (crouch + kick = sweep) */
'use strict';

const FY = 468;                         // arena floor (feet line)
const ARENA_L = 60, ARENA_R = W - 60;
const ROUND_TIME = 60;

// Each fighter: 3 specials (★, ★+forward, ★+down) and a super. Designed from Subhaan's fighter cards.
const MOVES = {
  'boy-wonder': { sp: [{ n: 'FIRE FIST', type: 'shot', fx: 'fire' }, { n: 'WONDER DASH', type: 'dash' }, { n: 'RISING PHOENIX', type: 'rise' }],
                  su: { n: 'LEVEL UP!', type: 'rush' }, win: 'LEVEL UP! TOO EASY!' },
  'kai':        { sp: [{ n: 'EYE LIGHTNING', type: 'shot', fx: 'beam' }, { n: 'GRAFFITI SLIDE', type: 'dash', low: true }, { n: 'FIGHT-ON UPPERCUT', type: 'rise' }],
                  su: { n: 'NEON OVERDRIVE', type: 'beam' }, win: 'FIGHT ON!' },
  'champion':   { sp: [{ n: 'BLUE COMET', type: 'shot', fx: 'blue' }, { n: 'JAB RUSH', type: 'dash' }, { n: 'POWER UPPERCUT', type: 'rise' }],
                  su: { n: 'TITLE BELT BARRAGE', type: 'rush' }, win: 'STILL THE CHAMP!' },
  'challenger': { sp: [{ n: 'FIRE STEP', type: 'shot', fx: 'fire' }, { n: 'FLAME KICK', type: 'dash' }, { n: 'SPARK SPIN', type: 'rise' }],
                  su: { n: 'BACKYARD INFERNO', type: 'beam' }, win: 'CHALLENGE ACCEPTED!' },
  'brawler':    { sp: [{ n: 'THUNDER BALL', type: 'shot', fx: 'bolt' }, { n: 'THUNDER FIST', type: 'dash' }, { n: 'STORM SLAM', type: 'slam' }],
                  su: { n: 'BRASS KNUCKLE BLITZ', type: 'rush' }, win: "THAT'S HOW WE BRAWL!" },
  'gigabyte':   { sp: [{ n: 'FAN VORTEX', type: 'shot', fx: 'wind' }, { n: 'MIRROR GUARD', type: 'counter' }, { n: 'CIRCUIT SPIN', type: 'rise' }],
                  su: { n: 'MIRROR DRIVE', type: 'beam' }, win: 'MIRROR DRIVE: COMPLETE.' },
  'ladybug':    { sp: [{ n: 'LUCKY SWING', type: 'shot', fx: 'yoyo' }, { n: 'BUG TACKLE', type: 'dash', roll: true }, { n: 'LUCKY GUARD', type: 'counter' }],
                  su: { n: 'POLKA-DOT PANIC', type: 'rush' }, win: 'SPOTS AND DOTS!' },
};

// ---- Surprise final boss (not playable). Arrives by lightning after the last stage boss falls.
CHARS['feraldon'] = { name: 'FERALDON', size: 1.0, col: '#7dff4a', fx: 'beam', cx: 0.5, best: 'Toxic Roar' };
MOVES['feraldon'] = { sp: [{ n: 'TOXIC ROAR', type: 'shot', fx: 'beam' }, { n: 'SAVAGE POUNCE', type: 'dash' }, { n: 'QUAKE STOMP', type: 'slam' }],
                      su: { n: 'MUTANT FRENZY', type: 'rush' }, win: 'ROOOAAARRR!' };
const FINAL_ID = 'feraldon';
const isFinalStage = () => game.level >= game.bosses.length - 1;
// how far a fighter's hits reach (giants get long arms, but not silly-long) + extra for hitting a giant's wide body
const reachK = (f) => (f.big ? 1.55 : f.scale / DRAW);
const bodyX = (o) => (o.big ? 42 : 0);

const NORM = {
  punch:  { dur: 0.26, a: 0.06, b: 0.14, range: 88,  dmg: 5, stun: 0.26, fr: [8, 9] },
  kick:   { dur: 0.40, a: 0.14, b: 0.27, range: 112, dmg: 8, stun: 0.32, fr: [10, 11] },
  cpunch: { dur: 0.24, a: 0.06, b: 0.14, range: 84,  dmg: 4, stun: 0.24, fr: [8, 9], crouch: true },
  sweep:  { dur: 0.52, a: 0.16, b: 0.30, range: 118, dmg: 7, stun: 0.3, fr: [10, 11], crouch: true, knock: true },
};

const VSBTN = {
  punch:   { x: W - 92,  y: H - 80,  r: 42, label: 'P',  col: '#ff4d4d' },
  kick:    { x: W - 192, y: H - 58,  r: 38, label: 'K',  col: '#3fa9ff' },
  block:   { x: W - 196, y: H - 160, r: 36, label: '🛡', col: '#9aa4b8' },
  special: { x: W - 92,  y: H - 182, r: 38, label: '★', col: '#ffcc00' },
  jump:    { x: W - 290, y: H - 70,  r: 32, label: 'J',  col: '#3ddc84' },
  super:   { x: W - 300, y: H - 165, r: 36, label: 'SUPER', col: '#ff3df0' },
};
const VS_PAUSE = { x: W / 2, y: 104, r: 20 };

let vs = null;

// ---------------------------------------------------------------- setup
function vsFighter(id, side) {
  const ch = CHARS[id];
  return {
    id, side, x: side === 'p' ? 260 : W - 260, z: 0, vx: 0, vz: 0, face: side === 'p' ? 1 : -1,
    state: 'idle', t: 0, anim: Math.random(), hp: 100, maxhp: 100, meter: vs ? (side === 'p' ? vs.pm : vs.bm) || 0 : 0,
    scale: DRAW * ch.size * 1.1, sheet: IMG[id], mv: null, hit: false, inv: 0, flash: 0, stun: 0,
    blocking: false, crouch: false, airAtk: false, trail: [], cool: 0,
    ...(id === FINAL_ID ? { big: true, scale: DRAW * 2.05, hp: 190, maxhp: 190 } : {}),
  };
}

function startVs() {
  const L = game.level, wasFinal = !!(vs && vs.final && game.state === 'pause');
  vs = {
    p: null, b: null, round: 1, pw: 0, bw: 0, timer: ROUND_TIME, phase: 'splash', t: 0,
    shots: [], hitstop: 0, freeze: 0, freezeBy: null, callout: null, msg: null, beam: null, combo: null,
    ai: { t: 0, act: null, blockT: 0 },
    diff: { react: Math.max(0.12, 0.34 - L * 0.045), block: Math.min(0.62, 0.18 + L * 0.09), aggr: Math.min(0.9, 0.45 + L * 0.09),
            dmg: 0.8 + L * 0.07, spd: 165 + L * 8 },
    pm: 0, bm: 0,
  };
  game.vsActive = true;
  game.ents = []; game.shots = []; game.parts = []; game.items = [];
  game.camX = LOCKS[3];
  game.state = 'vs'; game.stateT = 0; game.banner = null;
  vsResetRound();
  vs.phase = 'splash'; vs.t = 0;
  if (wasFinal) { vsMakeFinal(); vsResetRound(); }
  Snd.big();
}

function vsResetRound() {
  if (vs.p) { vs.pm = vs.p.meter; vs.bm = vs.b.meter; }
  vs.p = vsFighter(game.heroId, 'p');
  vs.b = vsFighter(vs.final ? FINAL_ID : game.bossId, 'b');
  vs.shots = []; vs.beam = null; vs.combo = null; vs.callout = null; vs.freeze = 0;
  vs.timer = vs.final ? 99 : ROUND_TIME; vs.phase = 'ready'; vs.t = 0; vs.rb = false; vs.go = false;
  game.parts = [];
}

// ---------------------------------------------------------------- helpers
const vsOpp = (f) => (f === vs.p ? vs.b : vs.p);
function vsSet(f, s, mv) { f.state = s; f.t = 0; f.mv = mv || null; f.hit = false; f.fired = false; }
const vsFree = (f) => ['idle', 'walk', 'crouch', 'block'].includes(f.state) && f.z <= 0;
function vsSound(kind) { if (kind === 'block') Snd.tone(720, 0.05, 'square', 0.08); }

function vsCallout(f, text) { vs.callout = { text, side: f.side, t: 0, col: CHARS[f.id].col }; }

function vsSpecial(f, slot) {
  if (!vsFree(f) || f.cool > 0) return false;
  const mv = MOVES[f.id].sp[slot];
  if (mv.type === 'shot' && vs.shots.some((s) => s.owner === f)) return false;
  f.blocking = false; f.crouch = false;
  vsSet(f, 'special', mv); vsCallout(f, mv.n); Snd.special();
  if (mv.type === 'rise') { f.inv = 0.2; }
  if (mv.type === 'slam') { f.vz = 620; f.z = 1; f.vx = f.face * 160; }
  return true;
}

function vsSuper(f) {
  if (!vsFree(f) || f.meter < 100) return false;
  const mv = MOVES[f.id].su;
  f.meter = 0; f.blocking = false; f.crouch = false;
  vsSet(f, 'super', mv); f.inv = 0.6;
  vs.freeze = 0.7; vs.freezeBy = f; vsCallout(f, mv.n);
  Snd.special(); Snd.big(); game.flash = 0.15;
  return true;
}

function vsAttack(f, kind) {
  if (f.z > 0 && f.state === 'jump') { if (!f.airAtk) { f.airAtk = true; f.hit = false; Snd.whoosh(); } return; }
  if (!vsFree(f)) return;
  const k = f.crouch ? (kind === 'punch' ? 'cpunch' : 'sweep') : kind;
  f.blocking = false;
  vsSet(f, 'atk', NORM[k]); f.vx = 0; Snd.whoosh();
}

// a hit lands on d from a; returns true if it connected (blocked or not)
function vsHit(a, d, dmg, o = {}) {
  if (d.inv > 0 || d.state === 'down' || d.state === 'getup' || d.state === 'ko' || vs.phase !== 'fight') return false;
  // counter stance: reflect the hit
  if (d.state === 'special' && d.mv && d.mv.type === 'counter' && d.t < 0.55 && !o.proj) {
    vsSet(d, 'counterhit'); d.inv = 0.5; vsCallout(d, d.mv ? 'COUNTER!' : 'COUNTER!');
    game.flash = 0.1; Snd.big();
    vsDamage(d, a, 14, { knock: true });
    return true;
  }
  const facing = Math.sign(a.x - d.x) === d.face || Math.abs(a.x - d.x) < 4;
  if (d.blocking && d.z <= 0 && facing && !o.unblockable) {
    const chip = o.special ? Math.max(1, dmg * 0.15) : 0;
    d.hp = Math.max(1, d.hp - chip);
    vsSet(d, 'blockstun'); d.blocking = true; d.stun = 0.18 + (o.special ? 0.12 : 0);
    d.vx = -d.face * 170;
    a.meter = Math.min(100, a.meter + 3); d.meter = Math.min(100, d.meter + 5);
    spark(d.x + d.face * 30, FY, 95 * d.scale, '#8fd3ff', 8); vsSound('block'); vs.hitstop = 0.04;
    return true;
  }
  vsDamage(a, d, dmg, o);
  return true;
}

function vsDamage(a, d, dmg, o = {}) {
  const mul = a.side === 'b' ? vs.diff.dmg : 1;
  d.hp -= dmg * mul; d.flash = 0.12; d.blocking = false; d.crouch = false;
  a.meter = Math.min(100, a.meter + dmg * 0.9); d.meter = Math.min(100, d.meter + dmg * 0.6);
  spark(d.x, FY, d.z + 95 * d.scale, CHARS[a.id].col, dmg > 10 ? 22 : 12);
  vs.hitstop = dmg > 10 ? 0.1 : 0.06; game.shake = Math.min(12, 3 + dmg * 0.5);
  const dir = Math.sign(d.x - a.x) || -d.face;
  d.face = -dir;
  if (a.side === 'p') { game.score += 10 * Math.round(dmg); game.hits++; game.hitsT = 1.3; }
  if (d.hp <= 0) {
    d.hp = 0; vsSet(d, 'ko'); d.vx = dir * 260; d.vz = 420; d.z = Math.max(d.z, 1);
    Snd.ko(); vs.phase = 'ko'; vs.t = 0; game.slow = 1.2; vs.winner = a;
    return;
  }
  if (o.knock || d.z > 0) { vsSet(d, 'down'); d.vx = dir * 240; d.vz = 360; d.z = Math.max(d.z, 1); Snd.big(); return; }
  Snd.hit();
  vsSet(d, 'hurt'); d.stun = o.stun || 0.3; d.vx = dir * 150;
}

// ---------------------------------------------------------------- fighter update
function vsUpdateFighter(f, dt) {
  const o = vsOpp(f);
  f.t += dt; f.anim += dt;
  if (f.inv > 0) f.inv -= dt; if (f.flash > 0) f.flash -= dt; if (f.cool > 0) f.cool -= dt;
  if (f.state === 'walk' || f.state === 'idle' || f.state === 'crouch' || f.state === 'block') {
    if (f.z <= 0) f.face = o.x > f.x ? 1 : -1;
  }
  const mv = f.mv;
  switch (f.state) {
    case 'atk': {
      if (!f.hit && f.t >= mv.a && f.t <= mv.b) {
        const dx = (o.x - f.x) * f.face;
        if (dx > -10 && dx < mv.range * reachK(f) + bodyX(o) && o.z < (mv.crouch ? 30 : 80)) { f.hit = true; vsHit(f, o, mv.dmg, { stun: mv.stun, knock: mv.knock }); }
      }
      if (f.t > mv.dur) vsSet(f, f.crouch ? 'crouch' : 'idle');
      break;
    }
    case 'hurt': case 'blockstun':
      f.vx *= 0.86; f.stun -= dt; if (f.stun <= 0) vsSet(f, f.state === 'blockstun' && f.blocking ? 'block' : 'idle');
      break;
    case 'down':
      if (f.z <= 0) f.vx *= 0.85;
      if (f.t > 0.95 && f.z <= 0) { vsSet(f, 'getup'); f.inv = 0.6; }
      break;
    case 'getup': if (f.t > 0.35) vsSet(f, 'idle'); break;
    case 'counterhit': if (f.t > 0.35) vsSet(f, 'idle'); break;
    case 'ko': if (f.z <= 0) f.vx *= 0.85; break;
    case 'jump':
      if (f.airAtk && !f.hit) {
        const dx = (o.x - f.x) * f.face;
        if (dx > -10 && dx < 98 * reachK(f) + bodyX(o) && Math.abs(o.z - f.z) < (o.big ? 220 : 120)) { f.hit = true; vsHit(f, o, 8, { stun: 0.38 }); }
      }
      if (f.z <= 0 && f.t > 0.05) { vsSet(f, 'idle'); f.airAtk = false; f.vx = 0; Snd.tone(90, 0.06, 'square', 0.1); }
      break;
    case 'special': vsUpdateSpecial(f, o, dt); break;
    case 'super': vsUpdateSuper(f, o, dt); break;
    case 'win': break;
  }
  // physics
  if (f.z > 0 || f.vz > 0) {
    f.vz -= GRAV * dt; f.z += f.vz * dt;
    if (f.z <= 0) { f.z = 0; f.vz = 0; if (f.state === 'down' || f.state === 'ko') { game.shake = Math.max(game.shake, 5); dust(f.x, FY); } }
  }
  f.x += f.vx * dt;
  f.x = clamp(f.x, ARENA_L, ARENA_R);
  // trails for fast moves
  if ((f.state === 'special' && f.mv && ['dash', 'rise'].includes(f.mv.type)) || (f.state === 'super' && f.mv.type === 'rush' && !vs.freeze)) {
    f.trail.push({ x: f.x, z: f.z, fr: vsFrame(f), life: 0.18 });
  }
  f.trail.forEach((q) => (q.life -= dt)); f.trail = f.trail.filter((q) => q.life > 0);
}

function vsUpdateSpecial(f, o, dt) {
  const mv = f.mv, ch = CHARS[f.id];
  switch (mv.type) {
    case 'shot':
      if (!f.fired && f.t > 0.18) {
        f.fired = true;
        vs.shots.push({ x: f.x + f.face * 60 * f.scale, y: FY, z: 95 * f.scale, vx: f.face * (mv.fx === 'wind' ? 430 : 560),
          owner: f, dmg: 10, col: ch.col, fx: mv.fx, life: 2.2, t: 0 });
        if (mv.fx === 'fire' || mv.fx === 'blue') game.shake = 5;
      }
      if (f.t > 0.55) { vsSet(f, 'idle'); f.cool = 0.25; }
      break;
    case 'dash':
      f.vx = f.face * (f.t < 0.42 ? 640 : 0);
      if (!f.hit && f.t < 0.45 && Math.abs(o.x - f.x) < 70 * reachK(f) + bodyX(o) && o.z < (mv.low ? 30 : 100)) { f.hit = true; vsHit(f, o, 12, { knock: true, special: true }); f.vx = -f.face * 120; f.t = Math.max(f.t, 0.42); }
      if (f.t > 0.62) { vsSet(f, 'idle'); f.vx = 0; f.cool = 0.3; }
      break;
    case 'rise':
      if (f.t < 0.05 && f.z <= 0) { f.vz = 760; f.z = 1; f.vx = f.face * 90; }
      if (!f.hit && Math.abs(o.x - f.x) < 85 * reachK(f) + bodyX(o) && f.t < 0.5) { f.hit = true; vsHit(f, o, 13, { knock: true, special: true }); }
      if (f.t > 0.1 && f.z <= 0) { vsSet(f, 'idle'); f.vx = 0; f.cool = 0.45; }
      break;
    case 'slam':
      if (f.z <= 0 && f.t > 0.1 && !f.fired) {
        f.fired = true; f.vx = 0; game.shake = 12; dust(f.x, FY); dust(f.x + 60, FY); dust(f.x - 60, FY); Snd.big();
        vs.wave = { x: f.x, t: 0, col: ch.col };
        if (Math.abs(o.x - f.x) < 230 && o.z < 20) vsHit(f, o, 12, { knock: true, special: true });
      }
      if (f.fired && f.t > 0.1 && f.z <= 0 && f.t > 0.25) { vsSet(f, 'idle'); f.cool = 0.4; }
      break;
    case 'counter':
      f.vx = 0;
      if (f.t > 0.75) { vsSet(f, 'idle'); f.cool = 0.3; }
      break;
  }
}

function vsUpdateSuper(f, o, dt) {
  if (vs.freeze > 0) return;
  const mv = f.mv;
  if (mv.type === 'beam') {
    if (!vs.beam) { vs.beam = { owner: f, t: 0, tick: 0, col: CHARS[f.id].col }; game.shake = 10; }
    const bm = vs.beam;
    bm.t += dt; bm.tick -= dt;
    const ahead = (o.x - f.x) * f.face > 0;
    if (bm.tick <= 0 && ahead && o.z < 160) { bm.tick = 0.1; const wasDown = o.state === 'down'; if (!wasDown) vsHit(f, o, 4.5, { special: true, stun: 0.2, knock: bm.t > 0.6 }); }
    if (bm.t > 0.75) { vs.beam = null; vsSet(f, 'idle'); f.cool = 0.4; }
  } else { // rush
    if (vs.combo) {
      const c = vs.combo; c.t += dt; c.tick -= dt;
      f.x = clamp(o.x - f.face * (f.big || o.big ? 115 : 70), ARENA_L, ARENA_R); f.vx = 0; o.vx = 0;
      if (c.tick <= 0 && c.n < 8) {
        c.tick = 0.09; c.n++;
        o.hp -= 3.2 * (f.side === 'b' ? vs.diff.dmg : 1); o.flash = 0.08; f.meter = Math.min(100, f.meter);
        spark(o.x, FY, 70 + Math.random() * 60, CHARS[f.id].col, 10); Snd.hit(); game.shake = 6;
        if (o.hp <= 1) o.hp = 1;
      }
      if (c.n >= 8 && c.t > 0.85) { vs.combo = null; o.state = 'idle'; vsDamage(f, o, 10, { knock: true }); vsSet(f, 'idle'); f.cool = 0.4; }
      return;
    }
    f.vx = f.face * 900;
    if (Math.abs(o.x - f.x) < 80 + bodyX(o) + (f.big ? 40 : 0) && o.z < 120 && o.inv <= 0 && !['down', 'getup', 'ko'].includes(o.state)) {
      if (o.blocking && o.z <= 0 && Math.sign(f.x - o.x) === o.face) { vsHit(f, o, 8, { special: true }); vsSet(f, 'idle'); f.vx = -f.face * 200; return; }
      vs.combo = { t: 0, tick: 0, n: 0 }; vsSet(o, 'hurt'); o.stun = 9; f.vx = 0; game.flash = 0.1;
    } else if (f.t > 0.5) { vsSet(f, 'idle'); f.vx = 0; f.cool = 0.5; }
  }
}

// ---------------------------------------------------------------- player input
function vsPlayer(f, dt) {
  const pr = input.pressed, mx = input.mx, my = input.my;
  const holdBlock = !!(input.keys.KeyU || input.keys.ShiftLeft || input.keys.ShiftRight || input.padBlock || Object.values(btnTouches).includes('block'));
  if (vsFree(f)) {
    f.crouch = my > 0.6;
    f.blocking = holdBlock;
    if (pr.super) { if (vsSuper(f)) return; else Snd.tone(120, 0.08, 'square', 0.1); }
    if (pr.special) {
      const fwd = mx * f.face > 0.5, down = my > 0.6;
      if (vsSpecial(f, down ? 2 : fwd ? 1 : 0)) return;
    }
    if (pr.punch) { vsAttack(f, 'punch'); return; }
    if (pr.kick) { vsAttack(f, 'kick'); return; }
    if ((pr.jump || pr.up || my < -0.7) && !f.blocking) {
      vsSet(f, 'jump'); f.vz = 650; f.z = 1; f.vx = Math.abs(mx) > 0.3 ? Math.sign(mx) * 220 : 0; f.airAtk = false; Snd.jump(); return;
    }
    if (f.blocking) { if (f.state !== 'block') vsSet(f, 'block'); f.vx = 0; }
    else if (f.crouch) { if (f.state !== 'crouch') vsSet(f, 'crouch'); f.vx = 0; }
    else if (Math.abs(mx) > 0.2) { if (f.state !== 'walk') f.state = 'walk'; f.vx = Math.sign(mx) * (mx * f.face > 0 ? 210 : 160); }
    else { if (f.state !== 'idle') f.state = 'idle'; f.vx = 0; }
  } else {
    if (f.state === 'blockstun') f.blocking = holdBlock;
    if (f.state === 'jump' && (pr.punch || pr.kick)) vsAttack(f, 'kick');
  }
}

// ---------------------------------------------------------------- boss AI
function vsBoss(f, dt) {
  const p = vs.p, ai = vs.ai, D = vs.diff, moves = MOVES[f.id];
  const dist = Math.abs(p.x - f.x);
  ai.t -= dt; ai.blockT -= dt;
  if (!vsFree(f)) { if (f.state === 'blockstun') f.blocking = ai.blockT > 0; return; }
  f.crouch = false;
  // react to threats
  const threat = (p.state === 'atk' && dist < 150) || (p.state === 'special' && p.mv && p.mv.type === 'dash' && dist < 260) ||
    (p.state === 'super') || (p.state === 'jump' && p.airAtk && dist < 140);
  const shotIn = vs.shots.find((s) => s.owner === p && Math.abs(s.x - f.x) < 260 && Math.sign(f.x - s.x) === Math.sign(s.vx));
  if (ai.blockT > 0) { f.blocking = true; if (f.state !== 'block') vsSet(f, 'block'); f.vx = 0; return; }
  f.blocking = false;
  if ((threat || shotIn) && ai.t <= 0) {
    ai.t = D.react;
    if (shotIn && Math.random() < 0.35) { vsSet(f, 'jump'); f.vz = 650; f.z = 1; f.vx = f.face * 200; return; }
    if (Math.random() < D.block + (shotIn ? 0.2 : 0)) { ai.blockT = 0.4 + Math.random() * 0.25; f.blocking = true; vsSet(f, 'block'); f.vx = 0; return; }
  }
  // anti-air
  if (p.state === 'jump' && p.vz < 200 && dist < 170 && ai.t <= 0) {
    ai.t = D.react;
    if (Math.random() < 0.3 + game.level * 0.08) {
      const r = moves.sp.findIndex((m) => m.type === 'rise');
      if (r >= 0 && vsSpecial(f, r)) return;
      vsAttack(f, 'kick'); return;
    }
  }
  if (ai.t > 0 && ai.act) { vsDoMove(f, ai.act); return; }
  ai.t = 0.15 + Math.random() * 0.35 * (1.2 - D.aggr);
  // super
  if (f.meter >= 100 && (dist < 300 || moves.su.type === 'beam') && Math.random() < 0.5) { vsSuper(f); return; }
  const r = Math.random();
  if (dist > 320) {
    const shot = moves.sp.findIndex((m) => m.type === 'shot');
    if (r < 0.35 && shot >= 0) { vsSpecial(f, shot); return; }
    if (r < 0.5 && moves.sp[1].type === 'dash') { vsSpecial(f, 1); return; }
    ai.act = 'fwd';
  } else if (dist > 125) {
    if (r < 0.15 && moves.sp[1].type === 'dash') { vsSpecial(f, 1); return; }
    if (r < 0.25) { vsSet(f, 'jump'); f.vz = 650; f.z = 1; f.vx = f.face * 230; f.airAtk = false; ai.jumpAtk = true; return; }
    if (r < 0.35 && moves.sp[0].type === 'shot') { vsSpecial(f, 0); return; }
    ai.act = r < 0.85 * D.aggr + 0.2 ? 'fwd' : 'back';
  } else {
    if (r < D.aggr) {
      const q = Math.random();
      if (q < 0.4) vsAttack(f, 'punch');
      else if (q < 0.7) vsAttack(f, 'kick');
      else if (q < 0.82) { f.crouch = true; vsAttack(f, 'kick'); }
      else if (!vsSpecial(f, 2)) vsAttack(f, 'punch');
      return;
    }
    ai.act = Math.random() < 0.5 ? 'back' : 'wait';
  }
  vsDoMove(f, ai.act);
}
function vsDoMove(f, act) {
  if (act === 'fwd') { f.state = 'walk'; f.vx = f.face * vs.diff.spd; }
  else if (act === 'back') { f.state = 'walk'; f.vx = -f.face * vs.diff.spd * 0.7; }
  else { f.state = 'idle'; f.vx = 0; }
}

// ---------------------------------------------------------------- main update
function updateVs(dt) {
  const pr = input.pressed;
  if (pr.pause && (vs.phase === 'fight' || vs.phase === 'ready')) { game.pauseFrom = 'vs'; game.state = 'pause'; game.menuKind = null; Snd.stopMusic(); return; }
  readMove();
  vs.t += dt;
  if (game.banner) { /* handled by update() */ }
  if (vs.callout) { vs.callout.t += dt; if (vs.callout.t > 1.3) vs.callout = null; }
  if (vs.wave) { vs.wave.t += dt; if (vs.wave.t > 0.5) vs.wave = null; }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
  if (game.flash > 0) game.flash -= dt;
  if (game.hitsT > 0) { game.hitsT -= dt; if (game.hitsT <= 0) game.hits = 0; }
  for (const q of game.parts) { q.life -= dt; if (!q.ring) { q.x += (q.vx || 0) * dt; q.z += (q.vz || 0) * dt; if (!q.dust) q.vz -= 600 * dt; } }
  game.parts = game.parts.filter((q) => q.life > 0);

  switch (vs.phase) {
    case 'arrive': vsUpdateArrive(dt); return;
    case 'splash':
      if (vs.t > 2.2 || (vs.t > 0.8 && (pr.tap || pr.punch || pr.start))) { vs.phase = 'ready'; vs.t = 0; }
      return;
    case 'ready':
      if (!vs.rb) { vs.rb = true; banner('ROUND ' + vs.round, 1.2, '#fff', vs.pw === 1 && vs.bw === 1 ? 'FINAL ROUND' : ''); Snd.select(); }
      if (vs.t > 1.3 && !vs.go) { vs.go = true; banner('FIGHT!', 0.8, '#ffde00'); Snd.big(); }
      if (vs.t > 1.8) { vs.phase = 'fight'; vs.t = 0; vs.go = false; }
      vsIdleBoth(dt);
      return;
    case 'fight': break;
    case 'ko':
      if (game.slow > 0) { game.slow -= dt; dt *= 0.3; }
      vsUpdateFighter(vs.p, dt); vsUpdateFighter(vs.b, dt);
      if (vs.t > 1.6 && !vs.koShown) { vs.koShown = true; vsEndRound(); }
      return;
    case 'roundend':
      vsUpdateFighter(vs.p, dt); vsUpdateFighter(vs.b, dt);
      if (vs.t > 2.6) vsNext();
      return;
    case 'lost':
      if (vs.t > 1.0 && (pr.tap || pr.punch || pr.start)) {
        game.lives--;
        if (game.lives > 0) { vs.pw = 0; vs.bw = 0; vs.round = 1; vs.pm = 0; vs.bm = 0; vs.p = null; vsResetRound(); Snd.startMusic(THEMES[game.bossId].key); }
        else { game.vsActive = false; game.state = 'over'; game.stateT = 0; game.menuKind = null; game.vsLostAll = true; Snd.stopMusic(); }
      }
      return;
  }
  // fight
  if (vs.hitstop > 0) { vs.hitstop -= dt; return; }
  if (vs.freeze > 0) { vs.freeze -= dt; return; }
  vs.timer -= dt;
  if (vs.timer <= 0) { vs.timer = 0; vs.winner = vs.p.hp / vs.p.maxhp >= vs.b.hp / vs.b.maxhp ? vs.p : vs.b; vs.phase = 'ko'; vs.t = 1.0; vs.timeUp = true; banner('TIME!', 1.2, '#fff'); return; }
  vsPlayer(vs.p, dt);
  vsBoss(vs.b, dt);
  vsUpdateFighter(vs.p, dt);
  vsUpdateFighter(vs.b, dt);
  // keep bodies apart
  const p = vs.p, b = vs.b, gap = p.big || b.big ? 112 : 56;
  if (Math.abs(p.x - b.x) < gap && Math.abs(p.z - b.z) < 100 && !vs.combo) {
    const push = (gap - Math.abs(p.x - b.x)) / 2, s = Math.sign(p.x - b.x) || -1;
    p.x = clamp(p.x + s * push, ARENA_L, ARENA_R); b.x = clamp(b.x - s * push, ARENA_L, ARENA_R);
  }
  // projectiles
  for (const s of vs.shots) {
    s.t += dt; s.life -= dt; s.x += s.vx * dt;
    const o = vsOpp(s.owner);
    if (Math.abs(o.x - s.x) < 46 + bodyX(o) && o.z < 115 && !s.done) { s.done = true; vsHit(s.owner, o, s.dmg, { knock: false, special: true, proj: true, stun: 0.45 }); }
    if (Math.random() < 0.7) game.parts.push({ x: s.x - Math.sign(s.vx) * rand(10, 40), y: FY, z: s.z + rand(-14, 14), vx: -s.vx * 0.1, vz: rand(-40, 40), life: 0.3, max: 0.3, col: s.col, size: rand(4, 9) });
  }
  // fireballs cancel each other
  for (const a of vs.shots) for (const c of vs.shots) if (a !== c && a.owner !== c.owner && !a.done && !c.done && Math.abs(a.x - c.x) < 40) { a.done = c.done = true; spark(a.x, FY, a.z, '#fff', 16); Snd.big(); }
  vs.shots = vs.shots.filter((s) => !s.done && s.life > 0 && s.x > -60 && s.x < W + 60);
}

function vsIdleBoth(dt) {
  for (const f of [vs.p, vs.b]) { f.anim += dt; f.face = vsOpp(f).x > f.x ? 1 : -1; }
}

function vsEndRound() {
  const w = vs.winner, l = vsOpp(w);
  if (w === vs.p) vs.pw++; else vs.bw++;
  vsSet(w, 'win'); w.vx = 0;
  if (l.state !== 'ko') { vsSet(l, 'ko'); l.vx = 0; }
  const perfect = w.hp >= w.maxhp;
  if (w === vs.p) { game.score += 500 + Math.round(vs.timer) * 20 + (perfect ? 2000 : 0); }
  banner(w === vs.p ? 'YOU WIN!' : CHARS[w.id].name + ' WINS', 2.2, w === vs.p ? '#3dff8a' : '#ff3d3d', perfect ? 'PERFECT!' : vs.timeUp ? 'TIME UP' : '');
  vs.quote = { text: MOVES[w.id].win, side: w.side };
  vs.phase = 'roundend'; vs.t = 0; vs.koShown = false; vs.timeUp = false;
  if (w === vs.p) Snd.coin();
}

function vsNext() {
  vs.quote = null;
  if (vs.final && vs.pw >= 1) {          // Feraldon beaten: true ending
    game.vsActive = false; game.bossDown = true; game.trueEnd = true;
    game.level = game.bosses.length; game.state = 'ending'; game.stateT = 0; Snd.startMusic(12);
    return;
  }
  if (vs.final && vs.bw >= 1) { vs.phase = 'lost'; vs.t = 0; Snd.stopMusic(); return; }
  if (vs.pw >= 2 && !vs.final && isFinalStage()) { vsSurprise(); return; }
  if (vs.pw >= 2) {
    game.vsActive = false; game.bossDown = true;
    game.state = 'clear'; game.stateT = 0; Snd.coin();
    return;
  }
  if (vs.bw >= 2) { vs.phase = 'lost'; vs.t = 0; Snd.stopMusic(); return; }
  vs.round++;
  vsResetRound();
}

// ---------------------------------------------------------------- drawing
function vsFrame(f) {
  const mv = f.mv;
  switch (f.state) {
    case 'idle': return F.IDLE[Math.floor(f.anim * 6) % 4];
    case 'walk': return [4, 0, 6, 2][Math.floor(f.anim * 8) % 4];
    case 'crouch': case 'block': case 'blockstun': case 'counterhit': return f.state === 'counterhit' ? 9 : 0;
    case 'atk': return f.t < mv.dur * 0.35 ? mv.fr[0] : mv.fr[1];
    case 'jump': return f.airAtk ? 11 : 12;
    case 'hurt': return 13;
    case 'down': case 'ko': return f.z > 6 ? 13 : 14;
    case 'getup': return 13;
    case 'special':
      if (mv.type === 'rise') return f.t < 0.08 ? 15 : 11;
      if (mv.type === 'counter') return 0;
      if (mv.type === 'slam') return f.fired ? 15 : 12;
      return 15;
    case 'super': return vs.combo ? (Math.floor(vs.combo.t * 20) % 2 ? 9 : 11) : 15;
    case 'win': return f.big ? (Math.floor(f.anim * 3) % 2 ? 15 : 0) : Math.floor(f.anim * 3) % 2 ? 15 : 12;
    case 'arrive': return f.t < 0.55 ? 12 : f.t > 0.9 && f.t < 2.0 ? 15 : F.IDLE[Math.floor(f.anim * 6) % 4];
    default: return 0;
  }
}

function vsDrawSprite(f, fr, x, z, alpha, tint) {
  const s = f.scale, dw = CELL * s, sx = (fr % 4) * CELL, sy = Math.floor(fr / 4) * CELL;
  const crouch = f.crouch && (f.state === 'crouch' || f.state === 'block' || f.state === 'blockstun' || (f.state === 'atk' && f.mv.crouch));
  ctx.save();
  ctx.globalAlpha = alpha;
  if (tint) ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, FY - z);
  ctx.scale(f.face, crouch ? 0.72 : 1);
  if (f.state === 'special' && f.mv && f.mv.roll) { ctx.translate(0, -60 * s); ctx.rotate(f.t * 22); ctx.translate(0, 60 * s); }
  if (f.state === 'win') ctx.translate(0, -Math.abs(Math.sin(f.anim * 5)) * 12);
  ctx.drawImage(f.sheet, sx, sy, CELL, CELL, -0.5 * dw, -BASE * dw, dw, dw);
  ctx.restore();
}

function vsDrawFighter(f) {
  const s = f.scale;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(f.x, FY + 2, 40 * s * (f.state === 'down' || f.state === 'ko' ? 1.7 : 1), 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  // afterimages
  for (const q of f.trail) { ctx.save(); ctx.filter = 'none'; vsDrawSprite(f, q.fr, q.x, q.z, q.life * 2.2, true); ctx.restore(); }
  // aura for super / counter stance
  const col = CHARS[f.id].col;
  if ((f.state === 'super') || (f.state === 'special' && f.mv && f.mv.type === 'counter') || f.meter >= 100) {
    const r = 70 * s + Math.sin(f.anim * 18) * 6, g = ctx.createRadialGradient(f.x, FY - f.z - 90 * s, 10, f.x, FY - f.z - 90 * s, r * 1.4);
    g.addColorStop(0, col + 'aa'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f.meter >= 100 && f.state !== 'super' ? 0.35 : 0.8;
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(f.x, FY - f.z - 90 * s, r, r * 1.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  if (f.inv > 0 && f.state === 'getup' && Math.floor(f.inv * 14) % 2) return;
  const fr = vsFrame(f);
  vsDrawSprite(f, fr, f.x, f.z, 1, false);
  if (f.flash > 0) vsDrawSprite(f, fr, f.x, f.z, 0.55, true);
  // block shield
  if (f.state === 'block' || f.state === 'blockstun') {
    const cy = FY - f.z - (f.crouch ? 60 : 95) * s, cx = f.x + f.face * 46 * s;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = f.state === 'blockstun' ? '#ffffff' : '#7fd4ff'; ctx.lineWidth = 6; ctx.shadowColor = '#7fd4ff'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(cx, cy, 22 * s, (f.crouch ? 50 : 80) * s, 0, -Math.PI / 2, Math.PI / 2, f.face < 0); ctx.stroke();
    ctx.restore();
  }
}

function vsDrawBg() {
  const bg = game.bg, ox = LOCKS[3];
  const shx = game.shake ? rand(-game.shake, game.shake) : 0, shy = game.shake ? rand(-game.shake, game.shake) * 0.6 : 0;
  ctx.save(); ctx.translate(shx, shy);
  const fx = (ox * 0.35) % bg.far.width;
  ctx.drawImage(bg.far, -fx, 0); if (bg.far.width - fx < W) ctx.drawImage(bg.far, bg.far.width - fx, 0);
  ctx.drawImage(bg.near, ox, 0, W, H, 0, 0, W, H);
  return () => ctx.restore();
}

function drawVs() {
  const done = vsDrawBg();
  if (vs.phase === 'splash') { done(); return vsDrawSplash(); }
  if (vs.phase === 'arrive') { vsDrawArrive(done); return; }
  // super freeze darkening
  if (vs.freeze > 0) { ctx.fillStyle = `rgba(0,0,20,${Math.min(0.6, vs.freeze * 1.5)})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
  // beam
  if (vs.beam) {
    const bm = vs.beam, f = bm.owner, y = FY - 95 * f.scale, x0 = f.x + f.face * 50, x1 = f.face > 0 ? W + 40 : -40;
    const th = 46 + Math.sin(bm.t * 60) * 8;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = bm.col; ctx.globalAlpha = 0.85; ctx.fillRect(Math.min(x0, x1), y - th / 2, Math.abs(x1 - x0), th);
    ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.9; ctx.fillRect(Math.min(x0, x1), y - th / 6, Math.abs(x1 - x0), th / 3);
    ctx.restore();
  }
  if (vs.wave) {
    const wv = vs.wave, r = 40 + wv.t * 500;
    ctx.save(); ctx.globalAlpha = 1 - wv.t * 2; ctx.strokeStyle = wv.col; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(wv.x, FY, r, r * 0.18, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  const order = vs.freeze > 0 && vs.freezeBy ? [vsOpp(vs.freezeBy), vs.freezeBy] : [vs.b, vs.p];
  order.forEach(vsDrawFighter);
  for (const s of vs.shots) drawShot(s, 0);
  drawParts(0);
  done();
  if (game.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${game.flash * 3})`; ctx.fillRect(0, 0, W, H); }
  vsDrawHUD();
  if (vs.phase === 'lost') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    txt(CHARS[vs.b.id].name + ' WINS THE MATCH', W / 2, H / 2 - 70, 40, '#ff3d3d');
    txt(game.lives > 1 ? 'LIVES LEFT: ' + (game.lives - 1) : 'NO LIVES LEFT', W / 2, H / 2 - 10, 26, '#fff');
    if (Math.floor(vs.t * 2) % 2 === 0) txt(game.lives > 1 ? 'TAP / ✕ TO TRY AGAIN' : 'TAP / ✕ TO CONTINUE', W / 2, H / 2 + 50, 26, '#ffde00');
  }
  if (vs.phase === 'fight' || vs.phase === 'ready') vsDrawControls();
}

function vsDrawSplash() {
  const k = Math.min(1, vs.t * 2.5);
  ctx.fillStyle = 'rgba(10,0,30,0.7)'; ctx.fillRect(0, 0, W, H);
  // diagonal split
  ctx.save(); ctx.globalAlpha = 0.5;
  ctx.fillStyle = CHARS[game.heroId].col; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.56, 0); ctx.lineTo(W * 0.44, H); ctx.lineTo(0, H); ctx.fill();
  ctx.fillStyle = CHARS[game.bossId].col; ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.56, 0); ctx.lineTo(W * 0.44, H); ctx.lineTo(W, H); ctx.fill();
  ctx.restore();
  const big = (id, x, flip) => {
    const dw = CELL * 2.0 * CHARS[id].size;
    ctx.save(); ctx.translate(x, H + 20); ctx.scale(flip ? -1 : 1, 1);
    ctx.drawImage(IMG[id], (Math.floor(vs.t * 6) % 4) * CELL, 0, CELL, CELL, -dw / 2, -dw * BASE, dw, dw); ctx.restore();
  };
  big(game.heroId, 230 - (1 - k) * 400, false);
  big(game.bossId, W - 230 + (1 - k) * 400, true);
  txt(CHARS[game.heroId].name, 230, 60, 34, '#fff');
  txt(CHARS[game.bossId].name, W - 230, 60, 34, '#fff');
  const s = 1 + (1 - k) * 2;
  ctx.save(); ctx.translate(W / 2, H / 2 - 20); ctx.scale(s, s);
  txt('VS', 0, 0, 120, '#ffde00', 'center', '#000', 14); ctx.restore();
  txt('BOSS FIGHT · BEST OF 3', W / 2, H / 2 + 70, 22, '#fff');
}

function vsDrawHUD() {
  const p = vs.p, b = vs.b, bw = 340;
  // health bars (boss bar drains toward the right)
  portrait(p.id, 14, 12, 50); portrait(b.id, W - 64, 12, 50);
  bar(72, 22, bw, 22, p.hp / p.maxhp, p.hp < 30 ? '#ff3b3b' : '#ffd400');
  ctx.save(); ctx.translate(W - 72, 0); ctx.scale(-1, 1); bar(0, 22, bw, 22, b.hp / b.maxhp, b.hp < 30 ? '#ff3b3b' : '#ffd400'); ctx.restore();
  txt(CHARS[p.id].name, 74, 58, 15, '#fff', 'left');
  txt(CHARS[b.id].name, W - 74, 58, 15, '#fff', 'right');
  // round pips
  for (let i = 0; i < (vs.final ? 0 : 2); i++) {
    txt(i < vs.pw ? '★' : '☆', 72 + bw - 14 - i * 24, 60, 20, '#ffde00');
    txt(i < vs.bw ? '★' : '☆', W - 72 - bw + 14 + i * 24, 60, 20, '#ffde00');
  }
  // timer
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(ctx, W / 2 - 40, 10, 80, 58, 10); ctx.fill();
  txt(String(Math.ceil(vs.timer)), W / 2, 42, 40, vs.timer < 10 ? '#ff4d4d' : '#fff');
  // pause button
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(VS_PAUSE.x, VS_PAUSE.y, VS_PAUSE.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(VS_PAUSE.x - 7, VS_PAUSE.y - 8, 4, 16); ctx.fillRect(VS_PAUSE.x + 3, VS_PAUSE.y - 8, 4, 16);
  // super meters
  const meter = (f, x, right) => {
    const full = f.meter >= 100, w = 200;
    ctx.save(); if (right) { ctx.translate(x + w, 0); ctx.scale(-1, 1); x = 0; }
    bar(x, H - 26, w, 12, f.meter / 100, full ? (Math.floor(vs.t * 8) % 2 ? '#fff' : '#ff3df0') : '#38c7ff', '#012');
    ctx.restore();
  };
  const touch = touchUsed;
  meter(p, touch ? 300 : 24, false); meter(b, W - 224, true);
  if (p.meter >= 100) txt('SUPER READY!', touch ? 400 : 124, H - 44, 14, '#ff3df0');
  // combo
  if (game.hits >= 3) { txt(game.hits + ' HIT COMBO!', 24, 120, 30, '#ffde00', 'left'); }
  // move callout
  if (vs.callout) {
    const c = vs.callout, a = Math.min(1, (1.3 - c.t) * 3), k = Math.min(1, c.t * 8);
    ctx.save(); ctx.globalAlpha = a;
    const x = c.side === 'p' ? 40 : W - 40;
    ctx.translate(x, 160); ctx.scale(0.6 + k * 0.4, 0.6 + k * 0.4);
    txt(c.text, 0, 0, 30, c.col, c.side === 'p' ? 'left' : 'right', '#000', 7);
    ctx.restore();
  }
  // win quote
  if (vs.quote && vs.phase === 'roundend' && vs.t > 0.8) {
    const q = vs.quote, f = q.side === 'p' ? vs.p : vs.b;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; rrect(ctx, W / 2 - 260, H - 120, 520, 56, 12); ctx.fill();
    txt('"' + q.text + '"', W / 2, H - 92, 22, CHARS[f.id].col);
  }
  // banner (shared look)
  if (game.banner) {
    const bn = game.banner, k = Math.min(1, bn.t * 6), sc = 2 - k;
    ctx.save(); ctx.translate(W / 2, H / 2 - 50); ctx.scale(sc, sc);
    ctx.globalAlpha = bn.t > bn.dur - 0.25 ? Math.max(0, (bn.dur - bn.t) / 0.25) : 1;
    if (bn.sub) txt(bn.sub, 0, -56, 28, '#fff');
    txt(bn.text, 0, 0, 72, bn.col, 'center', '#000', 10);
    ctx.restore();
  }
}

function vsDrawControls() {
  if (!touchUsed) {
    ctx.globalAlpha = 0.75;
    txt(input.pad ? '✕ Punch  ○ Kick  □ Jump  R1 Block  △ Special (+→ / +↓)  R2 Super'
      : 'J Punch  K Kick  Space Jump  U Block  L Special (+→ / +↓)  O Super  ·  ↓ Crouch', W / 2, H - 50, 13, '#fff');
    ctx.globalAlpha = 1; return;
  }
  if (joy) {
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 58, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.7; const dx = joy.x - joy.ox, dy = joy.y - joy.oy, d = Math.hypot(dx, dy), m = Math.min(d, 55) / (d || 1);
    ctx.beginPath(); ctx.arc(joy.ox + dx * m, joy.oy + dy * m, 28, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  } else {
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(120, H - 120, 58, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(120, H - 120, 26, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  const held = new Set(Object.values(btnTouches));
  const boxes = [vs.p, vs.b].map((f) => { const h = 175 * f.scale, w = 70 * f.scale; return { x0: f.x - w, x1: f.x + w, y0: FY - f.z - h, y1: FY - f.z + 10 }; });
  for (const [n, bt] of Object.entries(VSBTN)) {
    const ready = n !== 'super' || vs.p.meter >= 100;
    const covers = boxes.some((q) => bt.x + bt.r > q.x0 && bt.x - bt.r < q.x1 && bt.y + bt.r > q.y0 && bt.y - bt.r < q.y1);
    ctx.globalAlpha = held.has(n) ? 0.9 : covers ? (ready ? 0.22 : 0.1) : ready ? 0.55 : 0.18;
    ctx.fillStyle = bt.col; ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.globalAlpha = covers && !held.has(n) ? 0.45 : ready ? 1 : 0.4; txt(bt.label, bt.x, bt.y + 2, n === 'super' ? 13 : bt.r * 0.75, '#fff'); ctx.globalAlpha = 1;
  }
}


// ================================================================ SURPRISE FINAL BOSS
function vsMakeFinal() {
  vs.final = true;
  vs.diff = { react: 0.24, block: 0.1, aggr: 0.72, dmg: 0.95, spd: 145 };
}

function vsSurprise() {
  vsMakeFinal();
  vs.phase = 'arrive'; vs.t = 0; vs.quote = null; vs.callout = null; vs.shots = []; vs.beam = null; vs.combo = null;
  vs.pw = 0; vs.bw = 0; vs.round = 1; vs.bolt = null; vs.struck = false; vs.roared = false; vs.warned = false;
  game.banner = null;
  Snd.stopMusic();
  vsSet(vs.p, 'idle'); vs.p.vx = 0;
}

function vsRoar() {
  Snd.noise(1.1, 0.6, 120);
  Snd.tone(70, 1.1, 'sawtooth', 0.32, -0.4); Snd.tone(105, 0.9, 'sawtooth', 0.22, -0.5); Snd.tone(52, 1.2, 'square', 0.2, -0.3);
}

function vsUpdateArrive(dt) {
  const t = vs.t, p = vs.p;
  p.anim += dt; if (p.state !== 'idle') { vsUpdateFighter(p, dt); } else p.face = 1;
  if (!vs.struck) {
    // the ground starts to rumble
    vsUpdateFighter(vs.b, dt);
    game.shake = Math.min(9, 1 + t * 5);
    if (Math.random() < 0.5) dust(rand(80, W - 80), FY);
    if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) Snd.tone(38 + Math.random() * 10, 0.18, 'sawtooth', 0.18);
    if (t > 0.5 && !vs.warned) { vs.warned = true; banner('WARNING!', 1.0, '#ff3030', 'SOMETHING IS COMING...'); }
    if (t > 1.9) {
      // LIGHTNING STRIKE — the beaten boss is blasted away and FERALDON lands in the flash
      vs.struck = true;
      const x = W - 250;
      vs.bolt = { x, t: 0, seed: 1 };
      game.flash = 0.4; game.shake = 18;
      Snd.noise(0.6, 0.7, 60); Snd.tone(1800, 0.25, 'sawtooth', 0.2, -0.9); Snd.big();
      for (let i = 0; i < 4; i++) spark(x + rand(-60, 60), FY, rand(10, 160), i % 2 ? '#fff' : '#7dff4a', 26);
      dust(x, FY); dust(x - 70, FY); dust(x + 70, FY);
      vs.b = vsFighter(FINAL_ID, 'b'); vs.b.x = x; vs.b.face = -1; vsSet(vs.b, 'arrive'); vs.b.anim = 0;
    }
    return;
  }
  const b = vs.b, ta = t - 1.9;
  b.t += dt; b.anim += dt; b.face = p.x > b.x ? 1 : -1;
  if (vs.bolt) { vs.bolt.t += dt; if (Math.random() < 0.5) vs.bolt.seed++; if (vs.bolt.t > 0.7) vs.bolt = null; }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 14);
  if (ta > 0.9 && !vs.roared) { vs.roared = true; vsRoar(); game.shake = 14; vsCallout(b, 'ROOOAAARRR!'); }
  if (ta > 1.0 && ta < 2.0) game.shake = Math.max(game.shake, 6);
  if (ta > 2.3 && !vs.named) { vs.named = true; banner('FERALDON', 2.2, '#7dff4a', 'FINAL BOSS'); Snd.big(); }
  if (ta > 4.6) {
    vs.named = false;
    vsResetRound();
    banner('FINAL BATTLE', 1.2, '#fff', 'DEFEAT THE MUTANT!');
    vs.rb = true;
    Snd.startMusic(THEMES[game.bossId].key);
  }
}

function vsDrawBolt(bolt) {
  const r = seeded(bolt.seed), x = bolt.x, a = Math.max(0, 1 - bolt.t / 0.7);
  const pts = []; let px = x + (r() - 0.5) * 120;
  for (let y = -10; y < FY; y += 34) { pts.push([px, y]); px += (r() - 0.5) * 70; px = px * 0.8 + x * 0.2; }
  pts.push([x, FY - 4]);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
  for (const [w, c] of [[26, 'rgba(125,255,74,0.35)'], [12, '#c8ffb0'], [4, '#fff']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath();
    pts.forEach(([X, Y], i) => (i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y))); ctx.stroke();
  }
  // a couple of forks
  for (let k = 0; k < 2; k++) {
    const st = pts[3 + k * 4] || pts[2]; let [fx, fy] = st;
    ctx.strokeStyle = '#e6ffd8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, fy);
    for (let i = 0; i < 4; i++) { fx += (k ? 1 : -1) * (14 + r() * 26); fy += 22 + r() * 18; ctx.lineTo(fx, fy); }
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(x, FY, 5, x, FY, 220);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.3, 'rgba(125,255,74,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, FY, 240, 70, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function vsDrawArrive(done) {
  const t = vs.t;
  // the sky darkens as the storm builds
  const dark = Math.min(0.55, t * 0.3);
  ctx.fillStyle = `rgba(5,0,20,${dark})`; ctx.fillRect(-20, -20, W + 40, H + 40);
  if (vs.struck) {
    const b = vs.b;
    // green mutant glow
    const s = b.scale, gy = FY - 120 * s;
    const g = ctx.createRadialGradient(b.x, gy, 10, b.x, gy, 260);
    g.addColorStop(0, 'rgba(125,255,74,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(b.x - 300, gy - 300, 600, 600); ctx.restore();
    // scorch mark
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(vs.bolt ? vs.bolt.x : b.x, FY + 4, 150, 22, 0, 0, 7); ctx.fill();
  }
  [vs.b, vs.p].forEach(vsDrawFighter);
  if (vs.bolt) vsDrawBolt(vs.bolt);
  drawParts(0);
  done();
  if (game.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, game.flash * 3)})`; ctx.fillRect(0, 0, W, H); }
  // red warning flashes while it rumbles
  if (!vs.struck && Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = 'rgba(255,0,0,0.12)'; ctx.fillRect(0, 0, W, H); }
  vsDrawHUD();
}
