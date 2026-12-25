// 打球が飛んでから(または盗塁スタートから)プレーが止まるまでの、守備・送球・走塁シミュレーション。
// 描画に依存しないので、試合画面とシーズンの自動消化で同じ計算を使う。
import { clamp, hypot } from './util.js';
import { BASE_D as D, BASES, BALL_R, ballPath, pathAt, wallR } from './physics.js';

export const SPOT = { P: [0, -17.6], C: [0, 1.15], '1B': [17.6, -27.5], '2B': [10.8, -39.5], '3B': [-18.8, -27], SS: [-11.2, -40], LF: [-37, -77], CF: [0, -94], RF: [37, -77] };
const OUTF = { LF: 1, CF: 1, RF: 1 };
export const has = (p, k) => p.skills.includes(k);
export const runSpeed = p => 6.35 + p.bat.spd * .0255 + (has(p, 'steal') ? .12 : 0);
const throwV = f => 26 + f.player.bat.arm * .155 + (has(f.player, 'laser') ? 2.2 : 0);
export function pathPoint(s) { // 塁間を線分でたどる
  const c = clamp(s / D, 0, 4), b = Math.min(3, Math.floor(c)), k = c - b, a = BASES[b], e = BASES[b + 1];
  return [a[0] + (e[0] - a[0]) * k, a[1] + (e[1] - a[1]) * k];
}
export const STEAL_HEAD = 1.2;

export class Play {
  // o: { st, rng, fielders:{pos:player}, batter, bases:[p,p,p], outs, path, kind, steal:[bool x3], shallow, userDive }
  constructor(o) {
    Object.assign(this, { st: o.st, rng: o.rng, path: o.path || null, kind: o.kind || 'hit', outs0: o.outs, outs: 0, userDive: !!o.userDive });
    this.t = 0; this.tick = 0; this.ev = []; this.log = []; this.runs = []; this.chain = []; this.error = null; this.dead = null; this.done = false;
    this.push = 0; this.pushT = 0; this.userThrow = 0; this.flyCaught = false; this.caughtBy = null; this.firstBy = null; this.diveRes = null; this.rest = 0;
    this.f = Object.keys(SPOT).map(pos => {
      const player = o.fielders[pos], b = player.bat, g = has(player, 'glove');
      const [x, z] = this.spot(pos, o);
      return { pos, player, x, z, hx: x, hz: z, tx: x, tz: z, v: 5.3 + b.spd * .0215 + (g ? .3 : 0), react: (OUTF[pos] ? .60 : .42) - b.fld * .0024 - (g ? .04 : 0) + (pos === 'P' ? .3 : pos === 'C' ? .38 : 0), act: 'ready', actT: 0, face: Math.atan2(-x, -z), down: 0, moving: 0 };
    });
    this.by = {}; for (const f of this.f) this.by[f.pos] = f;
    this.r = [];
    for (let b = 3; b >= 1; b--) if (o.bases[b - 1]) this.r.push(this.mkRunner(o.bases[b - 1], b, o));
    if (this.kind !== 'steal') this.r.push(this.mkRunner(o.batter, 0, o));
    this.ball = { x: 0, y: 1, z: 0, state: 'path', t0: 0, holder: null };
    if (this.kind === 'steal') {
      const c = this.by.C; this.ball.state = 'held'; this.ball.holder = c; c.since = 0; c.readyAt = .92 - c.player.bat.fld * .0022 + this.rng.gauss(.12); this.cover(c); this.placeBall();
    } else { pathAt(this.path, 0, this.ball); this.plan(); }
  }
  spot(pos, o) {
    let [x, z] = SPOT[pos];
    if (o.bases[0] && o.outs < 2 && (pos === '2B' || pos === 'SS')) { x *= .8; z += 2.5; }
    if (pos === '1B' && o.bases[0] && !o.bases[1]) { x = 18.6; z = -21.5; }
    if (o.shallow && !OUTF[pos] && pos !== 'P' && pos !== 'C') { z += 7; }
    if (o.kind === 'bunt' && (pos === '1B' || pos === '3B')) { x *= .75; z += 12; }
    return [x, z];
  }
  mkRunner(player, from, o) {
    const v = runSpeed(player), go = from && o.steal && o.steal[from - 1];
    const lead = from === 1 ? 4.0 : from === 2 ? 5.2 : from ? 3.4 : 0;
    return { player, from, s: from * D + lead + (go ? v * STEAL_HEAD - 2.2 + clamp(this.rng.gauss(1.0), -2.2, 2.2) : 0), v, goalS: (go ? from + 1 : from) * D, wake: go ? 0 : from ? .22 : player.bats === 'L' ? .36 : .44, out: false, scored: false, reached: from, must: false, go: !!go, bias: this.rng.gauss(.13), act: 'run', dir: 1 };
  }
  say(type, d = {}) { this.ev.push({ t: this.t, type, ...d }); }

  // --- 打球への入り方を決める ---
  plan() {
    const p = this.path, now = this.t - this.ball.t0, k0 = Math.max(0, Math.floor(now / p.dt));
    const air = p.land < 0 ? p.stopped : p.land, fly = k0 < air;
    let best = null, dive = null;
    const cands = [];
    for (const f of this.f) {
      const ready = Math.max(f.react - now, 0, f.down - this.t);
      const wf = fly || OUTF[f.pos] ? .8 : .5, lim = p.over >= 0 ? p.over : p.n;
      let kN = -1, kD = -1, slack = 0;
      for (let k = k0; k < lim; k++) {
        const j = k * 3, y = p.pts[j + 1]; if (y > 2.75) continue;
        const tk = k * p.dt - now, d = hypot(p.pts[j] - f.x, p.pts[j + 2] - f.z), can = (tk - ready - (OUTF[f.pos] ? .15 : fly && k <= air ? .28 : .42)) * f.v * (OUTF[f.pos] || air * p.dt > 2.2 ? 1 : .78);
        if (kD < 0 && y < 1.9 && d - wf - 1.55 <= can) kD = k;
        if (d - wf <= Math.max(can, 0) || d < .5) { if (y > 2.35 && d > 1) continue; kN = k; break; }
      }
      if (fly && kN >= 0 && kN <= air) { const j = air * 3; slack = air * p.dt - now - ready - .1 - (hypot(p.pts[j] - f.x, p.pts[j + 2] - f.z) - wf) / f.v; }
      cands.push({ f, kN, kD, slack, air: fly && kN >= 0 && kN <= air });
    }
    const flyers = cands.filter(c => c.air);
    const dist = p.dist;
    if (flyers.length) { // フライ: 余裕のある野手が捕る。外野優先
      const pri = c => c.slack + (OUTF[c.f.pos] ? (dist > 48 ? 2 : 0) : dist < 44 ? 1 : 0) + (c.f.pos === 'P' ? -1.6 : c.f.pos === 'C' ? -.4 : 0) + (c.f.pos === 'CF' ? .15 : 0);
      best = flyers.reduce((a, b) => pri(b) > pri(a) ? b : a);
    } else {
      const g = cands.filter(c => c.kN >= 0);
      if (g.length) best = g.reduce((a, b) => b.kN < a.kN ? b : a);
      else if (p.over < 0) { // 誰も転がっている間に追いつけない: 止まった球を最も早く拾える野手が取りに行く
        const e = p.n - 1, X = p.pts[e * 3], Z = p.pts[e * 3 + 2], at = c => Math.max(c.f.react - now, 0, c.f.down - this.t) + hypot(X - c.f.x, Z - c.f.z) / c.f.v;
        best = cands.reduce((a, b) => at(b) < at(a) ? b : a); best.kN = e; best.late = at(best);
      }
      // 飛びつけば届く野手
      const ds = cands.filter(c => c.kD >= 0 && (!best || c.f !== best.f || fly) && (fly && c.kD <= air || c.kD < (best ? best.kN : 1e9) - 16));
      if (ds.length && !p.foul || ds.length && fly && ds.some(c => c.kD <= air)) dive = (fly ? ds.filter(c => c.kD <= air)[0] : null) || ds.reduce((a, b) => b.kD < a.kD ? b : a);
      if (dive && this.t > .05 && this.diveUsed) dive = null;
    }
    this.chase = best && { f: best.f, k: best.kN, fly: best.air, slack: best.slack };
    this.dive = dive && { f: dive.f, k: dive.kD, fly: fly && dive.kD <= air };
    if (this.dive) this.diveUsed = true;
    this.flySure = !!(this.chase && this.chase.fly);
    this.air = air;
    const main = this.dive ? this.dive.f : best ? best.f : null;
    for (const c of [this.chase, this.dive]) if (c) { const j = c.k * 3; c.f.tx = p.pts[j]; c.f.tz = p.pts[j + 2]; }
    this.cover(main, this.chase && this.chase.f);
    if (this.dive) { // 成否。ユーザー守備時はタップ判定に差し替え可能
      const f = this.dive.f, pr = clamp(.12 + f.player.bat.fld * .0052 + (has(f.player, 'glove') ? .15 : 0), .1, .8);
      this.dive.p = pr; this.dive.ok = this.rng.chance(pr);
      this.say('chance', { f, at: this.dive.k * p.dt + this.ball.t0, fly: this.dive.fly });
    }
  }
  cover(main, second) {
    const busy = f => f === main || f === second, B = this.by, set = (b, f) => { this.cov[b] = f; const p = BASES[b === 4 ? 0 : b]; f.tx = p[0] + (b === 1 ? -.35 : b === 3 ? .35 : 0); f.tz = p[1] + (b === 4 ? -.5 : .2); f.role = b; };
    this.cov = {}; for (const f of this.f) f.role = 0;
    const free = l => l.map(k => B[k]).find(f => !busy(f) && !f.role) || null;
    const bx = this.path ? this.path.pts[this.path.li * 3] : 0;
    const f1 = free(['1B', 'P', '2B']); if (f1) set(1, f1);
    const f2 = free(this.kind === 'steal' ? ['SS', '2B'] : bx > 0 ? ['SS', '2B'] : ['2B', 'SS']); if (f2) set(2, f2);
    const f3 = free(['3B', 'SS', 'P']); if (f3) set(3, f3);
    const f4 = free(['C', 'P']); if (f4) set(4, f4);
    if (!this.path) return;
    const j = (this.chase ? this.chase.k : this.path.li) * 3, X = this.path.pts[j], Z = this.path.pts[j + 2], L = hypot(X, Z) || 1;
    for (const f of this.f) if (!f.role && !busy(f)) { // カバーリング
      const off = OUTF[f.pos] ? 9 : 6, gx = X + X / L * off, gz = Z + Z / L * off, R = wallR(this.st, Math.atan2(gx, -gz)) - 2, q = Math.min(1, R / hypot(gx, gz));
      const w = OUTF[f.pos] ? .75 : .35; f.tx = f.x + (gx * q - f.x) * w; f.tz = f.z + (gz * q - f.z) * w;
    }
  }
  // --- 毎フレーム ---
  step(dt) {
    if (this.done) return;
    this.t += dt; this.tick++;
    this.moveBall(); if (this.done) return;
    this.moveFielders(dt);
    this.tryCatch(); if (this.done) return;
    if (dt > .03 || this.tick % 3 === 0) for (const r of this.r) this.think(r);
    this.moveRunners(dt); if (this.done) return;
    this.checkOuts(); if (this.done) return;
    this.holder(dt);
    this.checkEnd(dt);
  }
  placeBall() { const h = this.ball.holder; this.ball.x = h.x + Math.sin(h.face) * .3; this.ball.z = h.z + Math.cos(h.face) * .3; this.ball.y = 1.15; }
  moveBall() {
    const b = this.ball;
    if (b.state === 'path') {
      const p = this.path, t = this.t - b.t0, k = t / p.dt; pathAt(p, t, b);
      while (p.bounces.length > (this.bi || 0) && p.bounces[this.bi || 0] <= k) { this.say('bounce', { x: b.x, z: b.z, n: this.bi || 0 }); this.bi = (this.bi || 0) + 1; }
      if (p.wallHit >= 0 && !this.wh && p.wallHit <= k) { this.wh = true; this.say('wall', { x: b.x, y: b.y, z: b.z }); }
      if (p.foul && k >= p.foulAt && !p.live) return this.finish('FOUL');
      if (p.over >= 0 && k >= p.over && !p.foul) return this.finish(p.hr ? 'HR' : 'GRD');
    } else if (b.state === 'thrown') {
      const q = clamp((this.t - b.t0) / b.dur), h = 9.8 * b.fly * b.fly / 8;
      b.x = b.a[0] + (b.b[0] - b.a[0]) * q; b.z = b.a[2] + (b.b[2] - b.a[2]) * q; b.y = b.a[1] + (b.b[1] - b.a[1]) * q + 4 * h * q * (1 - q);
      if (q >= 1) this.receive();
    } else this.placeBall();
  }
  moveFielders(dt) {
    for (const f of this.f) {
      f.moving = 0; if (this.t < f.react || this.t < f.down || f.stun > this.t) continue;
      if (this.ball.holder === f && !f.self) continue;
      const dx = f.tx - f.x, dz = f.tz - f.z, d = hypot(dx, dz), m = f.v * dt;
      if (d > .12) { const q = Math.min(1, m / d); f.x += dx * q; f.z += dz * q; f.face = Math.atan2(dx, dz); f.moving = f.v; if (f.act === 'ready') f.act = 'run'; }
      else { f.act = 'ready'; const b = this.ball; f.face = Math.atan2(b.x - f.x, b.z - f.z); }
    }
  }
  tryCatch() {
    const b = this.ball; if (b.state !== 'path') return;
    const k = (this.t - b.t0) / this.path.dt;
    if (this.dive && k >= this.dive.k) {
      const d = this.dive; this.dive = null; const f = d.f, ok = this.diveRes !== null ? this.diveRes : d.ok;
      f.x += (b.x - f.x) * .55; f.z += (b.z - f.z) * .55; f.act = 'dive'; f.actT = this.t; f.face = Math.atan2(b.x - f.x, b.z - f.z);
      this.say('dive', { f, ok });
      if (ok) { this.gain(f, d.fly, .62); return; }
      f.down = this.t + 1.1; f.tx = f.x; f.tz = f.z; this.plan(); return;
    }
    const c = this.chase;
    if (c && k >= c.k) {
      const f = c.f;
      if (hypot(b.x - f.x, b.z - f.z) > 1.7 || this.t < f.down) { if (k < this.path.n - 1 || this.t < f.down) this.plan(); return; }
      const fld = f.player.bat.fld, pe = clamp((c.fly ? (c.slack > .25 ? .004 : .03) : .019) * (1 + (58 - fld) / 34), .001, .07);
      if (this.rng.chance(pe) && !this.error) { // エラー: 前にこぼす
        if (this.path.foul) return this.finish('FOUL');
        if (OUTF[f.pos] && !c.fly) this.capHit();
        this.error = f.pos; this.say('error', { f });
        const a = this.rng.range(0, 6.28); this.relaunch([b.x, .8, b.z], [Math.cos(a) * 2.6, 1.6, Math.sin(a) * 2.6], f, .75); return;
      }
      this.gain(f, c.fly, 0);
    }
  }
  relaunch(p, v, stunF, stun) {
    this.path = ballPath(this.st, p, v, 0, { noWall: false }); this.path.foul = false; this.path.live = true; this.path.hr = false;
    this.ball.state = 'path'; this.ball.t0 = this.t; this.ball.holder = null; this.bi = 0; this.flown = true;
    if (stunF) stunF.down = this.t + stun; this.path.land = 0; this.plan();
  }
  gain(f, fly, delay) {
    const b = this.ball; b.state = 'held'; b.holder = f; f.since = this.t; this.chain.push(f.pos); if (!this.firstBy) { this.firstBy = f.pos; this.fieldAt = [b.x, b.z]; }
    if (f.act !== 'dive') { f.act = fly ? 'catch' : b.y < .7 ? 'scoop' : 'catch'; f.actT = this.t; }
    f.tx = f.x; f.tz = f.z; f.self = false;
    f.readyAt = this.t + delay + (OUTF[f.pos] ? (fly ? 1.12 : 1.42) : .70) - f.player.bat.fld * .0028;
    for (const o of this.f) if (o !== f && !o.role) { o.tx = o.x; o.tz = o.z; }
    this.say(fly ? 'flycatch' : 'field', { f });
    if (fly && !this.flown) {
      this.flyCaught = true; this.caughtBy = f.pos; const br = this.r.find(r => r.from === 0);
      if (br) this.out(br, 'fly', f);
      if (this.done) return;
      for (const r of this.r) if (!r.out && r.from > 0 && r.s > r.from * D + .3) r.must = true;
    }
    this.flown = true;
  }
  receive() {
    const b = this.ball, f = b.to;
    if (b.wild) { // 悪送球
      const dx = b.b[0] - b.a[0], dz = b.b[2] - b.a[2], L = hypot(dx, dz) || 1; this.error = this.error || b.from.pos; this.say('error', { wild: true, f: b.from });
      return this.relaunch([b.b[0], 1, b.b[2]], [dx / L * 9, 1, dz / L * 9], f, .35);
    }
    b.state = 'held'; b.holder = f; f.since = this.t; f.act = 'catch'; f.actT = this.t; f.self = false; this.chain.push(f.pos);
    f.readyAt = this.t + .62 - f.player.bat.fld * .0024; this.say('receive', { f });
  }
  throwTo(B) {
    const b = this.ball, h = b.holder, c = this.cov[B]; if (!c || c === h) return this.selfRun(B);
    const p = BASES[B % 4], d = hypot(p[0] - h.x, p[1] - h.z), v = throwV(h) * (d > 55 ? .84 : .96);
    if (OUTF[h.pos]) this.capHit(B);
    const fly = d / v, eta = hypot(c.tx - c.x, c.tz - c.z) / c.v;
    const wild = !this.error && this.rng.chance(clamp((.0065 + Math.max(0, d - 35) * .00012) * (1 + (55 - h.player.bat.fld) / 45) * (has(h.player, 'laser') ? .4 : 1), .001, .03));
    Object.assign(b, { state: 'thrown', holder: null, t0: this.t, a: [h.x, 1.6, h.z], b: [p[0], 1.15, p[1]], fly, dur: Math.max(fly, eta), to: c, from: h, base: B, wild });
    h.act = 'throw'; h.actT = this.t; h.face = Math.atan2(p[0] - h.x, p[1] - h.z); h.tx = h.x; h.tz = h.z; h.down = this.t + .35;
    this.say('throw', { f: h, base: B, speed: Math.round(throwV(h) * 3.9) });
  }
  capHit(B) { const r = this.r.find(q => q.from === 0); if (r && !this.hitCap && !this.flyCaught && (!B || B !== Math.ceil(r.s / D - .02))) this.hitCap = Math.max(1, Math.round(r.goalS / D)); }
  selfRun(B) { const h = this.ball.holder, p = BASES[B % 4]; h.self = true; h.selfB = B; h.tx = p[0]; h.tz = p[1]; h.role = B; h.act = 'run'; }

  // --- 判定補助 ---
  forced(r) {
    if (r.out || r.scored || this.flyCaught) return false;
    if (r.from === 0) return r.reached < 1;
    if (r.reached > r.from) return false;
    const prev = this.r.find(q => q.from === r.from - 1);
    return !!prev && !prev.out && (r.from - 1 === 0 || this.forced0(prev)) && this.kind !== 'steal';
  }
  forced0(r) { if (r.out) return false; if (r.from === 0) return true; const p = this.r.find(q => q.from === r.from - 1); return !!p && !p.out && this.forced0(p); }
  touching(B) { const b = this.ball; if (b.state !== 'held') return false; const p = BASES[B % 4]; return hypot(b.holder.x - p[0], b.holder.z - p[1]) < 1.05; }
  ballETA(B) {
    const b = this.ball, p = BASES[B % 4], now = this.t;
    if (b.state === 'held') { const d = hypot(b.holder.x - p[0], b.holder.z - p[1]); return d < 1 ? 0 : Math.max(0, b.holder.readyAt - now) + Math.min(d / (throwV(b.holder) * (d > 55 ? .84 : .96)), d / b.holder.v + .2) + .05; }
    if (b.state === 'thrown') { const q = Math.max(0, b.t0 + b.dur - now); return b.base === B ? q : q + .5 + hypot(b.b[0] - p[0], b.b[2] - p[1]) / 34; }
    const c = this.chase; if (!c) return 30;
    const j = c.k * 3, x = this.path.pts[j], z = this.path.pts[j + 2], d = hypot(x - p[0], z - p[1]);
    return Math.max(0, c.k * this.path.dt + b.t0 - now, (hypot(x - c.f.x, z - c.f.z) - .5) / c.f.v) + (OUTF[c.f.pos] ? (c.fly ? .96 : 1.26) : .56) + d / (throwV(c.f) * (d > 55 ? .84 : .96));
  }
  // --- 走者の判断 ---
  think(r) {
    if (r.out || r.scored || this.t < r.wake) return;
    const total = this.outs0 + this.outs, b = this.ball;
    if (r.must) { r.goalS = r.from * D; return; }
    const flying = b.state === 'path' && !this.flown && (this.t - b.t0) / this.path.dt < this.air;
    if (flying && r.from > 0 && total < 2 && (this.flySure || this.dive || this.path.foul)) {
      if (r.go && this.t < .5) return;
      const deep = this.path.dist > 62;
      const hold = this.path.foul || (this.flySure && (r.from === 3 || deep && r.from === 2)) ? 0 : this.flySure ? Math.min(8, this.path.dist * .11) : 11;
      r.goalS = r.from * D + hold; return;
    }
    if (flying && this.path.foul) { if (r.from > 0) r.goalS = r.from * D; return; }
    const base = r.s / D, on = Math.abs(base - Math.round(base)) * D < .06;
    const N = on ? Math.round(base) + 1 : Math.floor(base) + 1; if (N > 4) return;
    if (this.forced(r) && N === r.from + 1 || r.from === 0 && r.reached < 1 || total === 2 && r.from > 0 && N === r.from + 1 && this.kind !== 'steal' && this.air > 12 && !(b.state === 'held' || this.t > 1.5)) r.goalS = N * D;
    const goal = Math.round(r.goalS / D);
    const user = this.t < this.pushT ? this.push : 0;
    const margin = user > 0 ? -.75 : user < 0 ? 9 : (total === 2 && r.from > 0 ? -.35 : .05) + r.bias;
    const ahead = this.r.filter(q => q !== r && !q.out && !q.scored && q.from > r.from).sort((a, c) => a.from - c.from)[0];
    const clear = B => B === 4 || !ahead || Math.round(ahead.goalS / D) > B || ahead.s > B * D + 4 && ahead.goalS > ahead.s;
    const eta = B => (B * D - r.s) / r.v + (r.dir > 0 && !on ? 0 : .22);
    if (!on && r.goalS >= N * D - .01 && goal >= N) { // 走っている途中
      if (!(this.forced(r) && N === r.from + 1) && !(r.from === 0 && N === 1)) {
        const tr = eta(N), tb = this.ballETA(N), prog = r.s - (N - 1) * D;
        const follower = this.r.some(q => q !== r && !q.out && q.from < r.from && Math.round(q.goalS / D) >= N - 1);
        if ((user < 0 && prog < D * .5 || tb < tr - .38 && prog < D * .42 && user <= 0) && !follower && !r.go) { r.goalS = (N - 1) * D; return; }
      }
      if (goal === N && N < 4 && N * D - r.s < 6 && !r.go && clear(N + 1) && eta(N + 1) + margin + (N === 2 && r.from === 0 ? .8 : 0) < this.ballETA(N + 1)) r.goalS = (N + 1) * D;
      return;
    }
    if (!on && goal < N) { // 戻っている、または塁間で様子見
      if (goal !== N - 1 || r.goalS !== (N - 1) * D || user > 0) { if (clear(N) && eta(N) + margin < this.ballETA(N)) { r.goalS = N * D; return; } }
      r.goalS = (N - 1) * D; return;
    }
    // 塁上
    if (b.state === 'held' && this.t - b.holder.since > 1.2 && user <= 0) return;
    if (user < 0) return;
    if (clear(N) && eta(N) + margin - (this.flyCaught ? .12 : 0) + (N === 3 && !this.flyCaught ? r.from === 0 ? .8 : .1 : 0) < this.ballETA(N)) r.goalS = N * D;
  }
  moveRunners(dt) {
    for (const r of this.r) {
      r.moving = 0; if (r.out || r.scored || this.t < r.wake) continue;
      const d = r.goalS - r.s; if (Math.abs(d) < .001) { r.dir = 1; continue; }
      const m = r.v * dt * (d < 0 ? .92 : 1), prev = r.s; r.dir = Math.sign(d); r.moving = r.v;
      r.s = Math.abs(d) <= m ? r.goalS : r.s + r.dir * m;
      if (r.dir > 0) { const N = Math.floor(prev / D + 1e-6) + 1; if (r.s >= N * D - 1e-6) this.arrive(r, N, true); }
      else { const N = Math.ceil(prev / D - 1e-6) - 1; if (r.s <= N * D + 1e-6) { if (r.must && N === r.from) r.must = false; this.arrive(r, N, false); } }
      if (this.done) return;
    }
  }
  arrive(r, N, fwd) {
    const held = this.touching(N) && this.t - this.ball.holder.since > .07;
    if (this.kind === 'steal' && held && this.t - this.ball.holder.since < .10) return void (r.reached = Math.max(r.reached, N), this.say('safe', { r, B: N, close: true }));
    const need = !(r.from === 0 && N === 1) && (fwd || r.s <= N * D + .01);
    if (held && need && !(N === r.from && !fwd && !r.must && this.t - this.ball.holder.since < .07)) { this.out(r, 'tag', this.ball.holder, N); return; }
    if (fwd) {
      if (N > r.reached) r.reached = N;
      if (N === 4) { r.scored = true; r.s = 4 * D; this.runs.push({ p: r.player, t: this.t }); this.say('score', { r }); }
      else if (this.ball.state === 'held' || this.ball.state === 'thrown' && this.ball.base === N) this.say('safe', { r, B: N, close: this.ballETA(N) < .35 });
    }
  }
  checkOuts() {
    if (this.ball.state !== 'held') return;
    for (const r of this.r) {
      if (r.out || r.scored) continue;
      const N = r.from + 1;
      if (this.forced(r) && r.s < N * D - .02 && this.touching(N)) { this.out(r, 'force', this.ball.holder, N); if (this.done) return; }
      else if (r.must && r.s > r.from * D + .25 && this.touching(r.from)) { this.out(r, 'double', this.ball.holder, r.from); if (this.done) return; }
    }
  }
  out(r, how, f, B) {
    r.out = true; this.outs++; this.log.push({ p: r.player, from: r.from, how, pos: f.pos, B }); this.say('out', { r, how, f, B });
    if (this.outs0 + this.outs >= 3) {
      if (how === 'force' || how === 'fly' || r.from === 0 && r.reached < 1) this.runs = [];
      this.finish('OUT3');
    }
  }
  // --- 送球判断 ---
  options() {
    const h = this.ball.holder, res = [], total = this.outs0 + this.outs;
    for (const r of this.r) {
      if (r.out || r.scored) continue;
      let B, tag = true;
      if (r.must) { B = r.from; tag = false; }
      else if (Math.abs(r.goalS - r.s) > .3) { B = r.goalS > r.s ? Math.floor(r.s / D + 1e-6) + 1 : Math.ceil(r.s / D - 1e-6) - 1; tag = !(this.forced(r) && B === r.from + 1); }
      else continue;
      if (B < 1 || B > 4) continue;
      const tr = Math.abs(B * D - r.s) / r.v, p = BASES[B % 4], d = hypot(h.x - p[0], h.z - p[1]);
      const self = Math.max(0, d - .9) / h.v + .05, c = this.cov[B], thr = c && c !== h ? Math.max(d / (throwV(h) * (d > 55 ? .84 : .96)), hypot(c.tx - c.x, c.tz - c.z) / c.v) + .02 : 99;
      const useSelf = self < thr + .12 && d < 12, m = tr - Math.min(self, thr) - (tag ? .1 : 0);
      const val = B === 4 ? 3.2 : total === 2 ? 1 : B === 2 && !tag ? 1.7 : B === 3 ? 1.6 : 1;
      res.push({ r, B, m, self: useSelf, score: (m > .12 ? 1 : m > -.05 ? .55 : m > -.28 ? .16 : 0) * val + Math.min(m, 1) * (total === 2 ? .5 : .05) });
    }
    return res.sort((a, b) => b.score - a.score);
  }
  holder() {
    const b = this.ball; if (b.state !== 'held') return;
    const h = b.holder;
    if (h.self) { if (hypot(h.tx - h.x, h.tz - h.z) < .3) { h.self = false; h.readyAt = this.t + .25; } return; }
    if (this.t < h.readyAt || this.settled) return;
    if (this.userThrow) { const B = this.userThrow; this.userThrow = 0; const p = BASES[B % 4], d = hypot(h.x - p[0], h.z - p[1]); if (d > 1.05) { if (d < 4.5 || !this.cov[B] || this.cov[B] === h) this.selfRun(B); else this.throwTo(B); return; } }
    const o = this.options()[0];
    if (o && o.score > .14) { if (o.self) this.selfRun(o.B); else this.throwTo(o.B); return; }
    if (OUTF[h.pos] || hypot(h.x, h.z + 19) > 34) { // 内野へ返球。先頭走者の前の塁へ
      const lead = this.r.filter(r => !r.out && !r.scored).sort((a, c) => c.s - a.s)[0];
      const B = lead && lead.goalS - lead.s > .3 ? clamp(Math.floor(lead.s / D + .02) + 1, 2, 4) : lead && lead.s > 1.9 * D && lead.s < 2.5 * D ? 3 : 2;
      this.throwTo(this.cov[B] && this.cov[B] !== h ? B : 2); return;
    }
  }
  checkEnd(dt) {
    const still = this.r.every(r => r.out || r.scored || Math.abs(r.s - r.goalS) < .06 && Math.abs(r.s / D - Math.round(r.s / D)) < .01);
    if (still && this.ball.state === 'held' && !this.ball.holder.self && (this.t > this.ball.holder.readyAt - .3)) { this.rest += dt; if (this.rest > .3) this.finish('END'); } else if (still && this.ball.state === 'thrown' && !this.ball.wild && this.t - this.ball.t0 > .9) this.finish('END'); else this.rest = 0;
    if (this.t > 24) this.finish('END');
  }
  finish(why) {
    if (this.done) return; this.done = true; this.dead = why; const D4 = 4 * D;
    if (why === 'HR') { this.runs = this.r.filter(r => !r.out).map(r => ({ p: r.player, t: this.t })); this.trot = this.r.filter(r => !r.out); }
    if (why === 'GRD') for (const r of this.r) { r.s = Math.min(D4, (r.from + 2) * D); r.reached = r.from + 2; if (r.from + 2 >= 4 && !r.scored) { r.scored = true; this.runs.push({ p: r.player, t: this.t }); } }
    this.say('end', { why });
  }
  result() {
    const w = this.dead, br = this.r.find(r => r.from === 0), res = { why: w, outs: this.outs, log: this.log, runs: this.runs.map(r => r.p), bases: [null, null, null], chain: this.chain, error: this.error, first: this.firstBy, kind: this.kind, fly: this.flyCaught };
    if (w === 'FOUL') return res;
    if (w !== 'HR') for (const r of this.r) if (!r.out && !r.scored) {
      let b = clamp(Math.round(r.s / D), Math.max(1, r.from ? 1 : r.reached || 1), 3); while (b > 1 && res.bases[b - 1]) b--; while (b < 3 && res.bases[b - 1]) b++; res.bases[b - 1] = r.player;
    }
    if (!br) return res;
    const p0 = this.path0 || this.path; res.dist = p0.dist;
    if (w === 'HR') res.type = 'HR';
    else if (w === 'GRD') res.type = '2B';
    else if (this.flyCaught) res.type = 'FO';
    else if (br.out && br.reached < 1) res.type = 'GO';
    else if (this.error && !this.hitCap) res.type = 'E';
    else if (this.log.some(l => l.how === 'force' && l.from > 0)) res.type = 'FC';
    else res.type = ['1B', '1B', '2B', '3B', '3B'][Math.min(br.reached, this.hitCap || 4)];
    if (res.type === 'FO' && this.runs.length) res.sf = true;
    if (this.outs >= 2) res.dp = true;
    res.adv = this.r.some(r => r.from > 0 && !r.out && (r.scored || r.s > r.from * D + 5));
    return res;
  }
}
export function runPlay(o) { const p = new Play(o); p.path0 = p.path; let n = 0; while (!p.done && n++ < 900) p.step(1 / 30); return p; }
