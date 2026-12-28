// 試合の進行・ルール・AI・成績。状態 s はすべて素のJSONなので、そのまま中断セーブできる。
import { RNG, clamp, hypot, lerp } from './util.js';
import { PITCHES, STADIUMS, POS_NAME, FIELD_POS } from './data.js';
import { ZONE, REL_Z, flightTime, pitchPos, ballPath, launch, inZone, carry } from './physics.js';
import { Play, runPlay, has, runSpeed } from './play.js';

export const newBat = () => ({ g: 0, pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, r: 0, bb: 0, k: 0, sb: 0, cs: 0, sac: 0, dp: 0 });
export const newPit = () => ({ g: 0, gs: 0, outs: 0, h: 0, r: 0, er: 0, bb: 0, k: 0, hr: 0, np: 0, bf: 0, w: 0, l: 0, s: 0 });
export const addStats = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; };

const sideState = (team, spIdx, spare) => {
  const sp = team.sp[spIdx % team.sp.length];
  return { team, order: team.order.map(o => ({ ...o })), bat: 0, pit: sp, used: [], bench: team.bench.slice(), pen: [...team.rp, team.cl].filter(x => x !== sp && !(spare || []).includes(x)), bs: {}, ps: { [sp]: { ...newPit(), g: 1, gs: 1 } }, st: { [sp]: 1 }, form: {}, pitchers: [sp] };
};

export class Game {
  // o: {away, home, innings, stadium, seed, diff, user: 0|1|-1, tie, rot:[i,j]}
  static create(o) {
    const s = {
      v: 1, seed: (o.seed ?? Math.random() * 2 ** 32) >>> 0, innings: o.innings || 9, maxExtra: o.maxExtra ?? 3, needWinner: !!o.needWinner, stadium: o.stadium || o.home.stadium || 'city', time: o.time || 'night',
      inning: 1, top: true, outs: 0, balls: 0, strikes: 0, bases: [null, null, null], line: [[0], []], R: [0, 0], H: [0, 0], E: [0, 0],
      sides: [sideState(o.away, o.rot?.[0] || 0, o.spare?.[0]), sideState(o.home, o.rot?.[1] || 0, o.spare?.[1])], user: o.user ?? -1, auto: [o.user !== 0, o.user !== 1], diff: o.diff || 'normal', over: false, lastV: 0, lastT: '', pn: 0, feed: [], wp: null, lp: null, sv: null, meta: o.meta || {},
    };
    const g = new Game(s);
    for (const side of s.sides) for (const p of Object.values(side.team.players)) side.form[p.id] = g.rng.chance(.12) ? 2 : g.rng.chance(.25) ? 1 : g.rng.chance(.3) ? -1 : 0;
    s.seed = g.rng.s; return g;
  }
  constructor(s) { this.s = s; this.rng = new RNG(s.seed); this.st = STADIUMS[s.stadium]; }
  save() { this.s.seed = this.rng.s; return JSON.stringify(this.s); }
  static load(j) { return new Game(typeof j === 'string' ? JSON.parse(j) : j); }

  get bi() { return this.s.top ? 0 : 1; } get fi() { return 1 - this.bi; }
  get off() { return this.s.sides[this.bi]; } get def() { return this.s.sides[this.fi]; }
  pl(side, id) { return side.team.players[id]; }
  get batter() { return this.pl(this.off, this.off.order[this.off.bat].pid); }
  get pitcher() { return this.pl(this.def, this.def.pit); }
  onBase() { return this.s.bases.map(b => b && this.pl(this.off, b.id)); }
  get fielders() { const o = { P: this.pitcher }; for (const x of this.def.order) if (x.pos !== 'DH') o[x.pos] = this.pl(this.def, x.pid); return o; }
  bst(id, side = this.off) { return side.bs[id] || (side.bs[id] = { ...newBat(), g: 1 }); }
  get pst() { return this.def.ps[this.def.pit]; }
  get stamina() { return this.def.st[this.def.pit]; }
  get risp() { return !!(this.s.bases[1] || this.s.bases[2]); }
  form(side, p) { return side.form[p.id] || 0; }

  // 状況と特性を反映した実効能力
  eff() {
    const s = this.s, b = this.batter, p = this.pitcher, f = this.form(this.off, b) * 2.5, fp = this.form(this.def, p) * 2;
    let con = b.bat.con + f, pow = b.bat.pow + f, eye = b.bat.eye + f;
    if (this.risp && has(b, 'clutch')) { con += 10; pow += 8; }
    if (has(b, 'comeback') && s.inning >= s.innings - 2 && s.R[this.bi] < s.R[this.fi]) { con += 9; pow += 9; }
    if (has(b, 'first') && s.balls + s.strikes === 0) con += 13;
    if (has(b, 'tough') && s.strikes === 2) con += 12;
    if (b.bats === p.throws) con -= 3; else con += 1;
    const st = this.stamina, tired = clamp((.34 - st) / .34);
    let ctl = p.pit.ctl + fp - tired * 26, vel = p.pit.vel + fp * .3 - tired * 7, mv = 1 - tired * .16;
    if (has(p, 'pinch') && this.risp) { ctl += 10; vel += 2; mv += .06; }
    if (has(p, 'finish') && s.strikes === 2) mv += .15;
    const late = s.inning >= s.innings - 2, faced = (this.off.bs[b.id]?.pa ?? 0) >= 1; // 大学編の特性
    if (has(b, 'data') && faced) { con += 8; eye += 8; } if (has(p, 'data') && faced) { ctl += 7; mv += .05; }
    if (late || this.risp) { if (has(b, 'cheer')) { con += 6; pow += 6; } if (has(p, 'cheer')) { ctl += 6; vel += 2; } }
    if (has(b, 'rhythm')) con += 6; if (has(p, 'rhythm')) ctl += 6;
    if (late && s.R[this.bi] <= s.R[this.fi] && has(b, 'star')) { con += 10; pow += 10; } if (late && s.R[this.fi] <= s.R[this.bi] && has(p, 'star')) { ctl += 9; vel += 3; mv += .08; }
    return { con, pow, eye, ctl, vel, mv, tired };
  }

  // ---- 投球 ----
  aiPitch() {
    const s = this.s, r = this.rng, p = this.pitcher, e = this.eff(), two = s.strikes === 2, behind = s.balls - s.strikes >= 2 || s.balls === 3;
    const pt = r.weighted(p.pit.pitches, x => x.t === 'FA' ? (behind ? 7 : two ? 3 : 4.6) : (1 + x.lv * .42) * (x.t === s.lastT ? .7 : 1) * (behind ? .55 : 1));
    const m = p.throws === 'R' ? 1 : -1, br = PITCHES[pt.t].br;
    let x, y;
    if (behind) { x = r.gauss(.13); y = ZONE.cy + r.gauss(.12); }
    else {
      const waste = two && s.balls < 3 ? .62 : (s.tk?.[this.bi] || 0) >= 4 ? .10 : s.balls < 2 ? .42 : .2, // 見送りが続く打者には、早めにストライクを取りにいく
        edge = r.chance(waste) ? 1.32 : .8;
      if (br[1] < -.2) { x = r.range(-.8, .8) * ZONE.hw; y = lerp(ZONE.cy, ZONE.lo, edge * r.range(.75, 1.1)); }
      else if (pt.t === 'FA') { x = (r.chance(.5) ? 1 : -1) * ZONE.hw * edge * r.range(.7, 1); y = r.chance(.45) ? lerp(ZONE.cy, ZONE.hi, edge * .9) : lerp(ZONE.cy, ZONE.lo, r.range(.3, .95)); }
      else { x = Math.sign(br[0] || 1) * m * ZONE.hw * edge * r.range(.6, 1.05); y = lerp(ZONE.cy, ZONE.lo, r.range(0, 1)); }
    }
    return { t: pt.t, x, y, rel: 'ai' };
  }
  // plan: {t, x, y, rel:'perfect'|'good'|'bad'|'ai'}
  throwPitch(plan) {
    const r = this.rng, p = this.pitcher, e = this.eff(), P = PITCHES[plan.t], lv = (p.pit.pitches.find(q => q.t === plan.t) || { lv: 3 }).lv, m = p.throws === 'R' ? 1 : -1;
    const q = { perfect: [.3, 1.5], good: [.65, 0], bad: [1.7, -9], ai: [1, 0] }[plan.rel] || [1, 0];
    let sd = clamp(.232 - e.ctl * .00142, .06, .26) * q[0];
    let x = plan.x + r.gauss(sd), y = plan.y + r.gauss(sd * .92);
    if (plan.rel === 'bad') { x = lerp(x, r.gauss(.07), .5); y = lerp(y, ZONE.cy + .06, .5); }
    if (plan.rel === 'ai' && r.chance(.035 + e.tired * .06)) { x = r.gauss(.08); y = ZONE.cy + r.gauss(.08); } // 失投
    y = clamp(y, .06, 2);
    const kmh = Math.round((e.vel - 2.5 + q[1] + r.gauss(1)) * P.sf), k = (.55 + lv * .12) * e.mv * (plan.rel === 'bad' ? .55 : 1);
    const slot = { over: [.5, 1.98], three: [.72, 1.78], side: [.95, 1.25] }[p.slot || 'over'];
    const pitch = {
      t: plan.t, lv, kmh, T: flightTime(kmh), rel: [-m * slot[0], slot[1], REL_Z], tgt: [x, y], aim: [plan.x, plan.y], q: plan.rel,
      br: [P.br[0] * m * k, plan.t === 'FA' ? P.br[1] + (has(p, 'fire') ? .06 : 0) : P.br[1] * k], late: P.late + (has(p, 'sharp') && plan.t !== 'FA' ? 1.1 : 0), wob: P.wob || 0, ph: r.range(0, 6),
    };
    pitch.zone = inZone(x, y);
    const c = 1 / (40 + p.pit.sta * .95) * (has(p, 'iron') ? .8 : 1);
    this.def.st[p.id] = Math.max(0, this.stamina - c); this.pst.np++; this.s.pn++;
    return pitch;
  }

  // ---- 打撃 ----
  aimK(aim, pitch) { return !aim ? 1 : (PITCHES[pitch.t].sf >= .93) === (aim === 'f') ? 1.2 : .78; }
  cursor(mode, e = this.eff(), user = false, k = 1) { // ミートカーソルの半径[m]
    const r = k * clamp(.078 + e.con * .00098, .08, .19) * (mode === 'power' ? (user ? .58 : .66) : mode === 'bunt' ? 1.5 : 1);
    return { rx: r * 1.12, ry: r * .80 };
  }
  timingW(e = this.eff()) { return .034 + e.con * .00017; }
  aiSwing(pitch, skill = 1) {
    const s = this.s, r = this.rng, e = this.eff(), [x, y] = pitch.tgt, b = this.batter;
    if (this.buntSign) {
      if (hypot(Math.max(0, Math.abs(x) - ZONE.hw), Math.max(0, y - ZONE.hi, ZONE.lo - y)) > .12) return null;
      return { mode: 'bunt', dt: 0, cx: x + r.gauss(.055), cy: y + r.gauss(.055) };
    }
    const ox = Math.max(0, Math.abs(x) - ZONE.hw), oy = Math.max(0, y - ZONE.hi, ZONE.lo - y), out = hypot(ox, oy);
    const two = s.strikes === 2, mag = hypot(pitch.br[0], pitch.br[1]);
    let ps;
    if (out === 0) { const heart = 1 - Math.max(Math.abs(x) / ZONE.hw, Math.abs(y - ZONE.cy) / (ZONE.hi - ZONE.cy)); ps = (two ? .91 : .62 + heart * .24) - (s.balls === 3 && s.strikes === 0 ? .55 : 0) - (s.balls + s.strikes === 0 ? .12 : 0); }
    else ps = (two ? .80 : .56) * Math.exp(-out / (.085 + mag * .06)) * clamp(1.5 - e.eye * .0098, .4, 1.3);
    if (!r.chance(ps)) return null;
    const mode = !two && r.chance(clamp((e.pow - 48) * .011, .03, .5)) && s.balls >= s.strikes ? 'power' : 'meet';
    const dv = s.lastV ? Math.abs(pitch.kmh - s.lastV) : 8, H = s.seen || [], f = H.filter(q => q[0] === pitch.t).length / 6, l = H.filter(q => hypot(q[1] - x, q[2] - y) < .15).length / 6, k = clamp(1.36 - e.con * .0062, .7, 1.25) / skill * (1.16 - .36 * f - .36 * l) * (pitch.q === 'bad' ? .72 : 1);
    const sx = (.081 + (two ? .006 : 0) + mag * .07 + Math.max(0, pitch.kmh - 138) * .0013 + out * .3) * k, st = (.0262 + dv * .00032 + Math.max(0, pitch.kmh - 140) * .0003) * k;
    return { mode, dt: r.gauss(st, -.003 - (s.lastV ? clamp((s.lastV - pitch.kmh) * .0003, -.008, .008) : 0)), cx: x + r.gauss(sx), cy: y + r.gauss(sx * .78) - .010 - pitch.br[1] * .05 - .035 * f * l }; // 読まれた球は、すくい上げられる
  }
  // swing: {mode, dt(+が振り遅れ), cx, cy} → null(空振り) か 打球
  contact(pitch, sw) {
    const r = this.rng, e = this.eff(), b = this.batter, p = this.pitcher, PU = sw.user && sw.mode === 'power', c = this.cursor(sw.mode, e, sw.user, this.aimK(sw.aim, pitch)), W = this.timingW(e) * (PU ? .72 : 1), [x, y] = pitch.tgt;
    const u = (x - sw.cx) / c.rx, w = (y - sw.cy) / c.ry, d = hypot(u, w), tq = sw.dt / W, side = b.bats === 'R' ? 1 : -1;
    const info = { d, tq, u, w };
    if (sw.mode === 'bunt') {
      if (d > 1.15) return { miss: true, info };
      if (d > .8 && r.chance(.55)) return { foulBack: true, info };
      const sa = r.gauss(17) + (r.chance(.5) ? 24 : -24), v0 = launch(34 + d * 16 + r.gauss(4), -16 + d * 26 * Math.sign(w || 1), sa);
      return this.mkHit([x, Math.max(y, .3), -.2], v0, 0, 0, { ...info, ev: 30, la: -10, sa, bunt: true });
    }
    if (d > 1.16 || Math.abs(tq) > 1.9) return { miss: true, info };
    if (r.chance(clamp((d - .42) * 1.15, 0, .85)) || Math.abs(tq) > 1.15 && r.chance(.5)) return { foulBack: true, info };
    const perfect = d < .34 && Math.abs(tq) < .3; info.perfect = perfect;
    let sa = side * ((tq - clamp(-w, 0, .9) * .30) * 41 + clamp(x * side * 26, -9, 9)) + r.gauss(3.5); // 上をたたくほど引っぱりのゴロになる
    const wideOk = has(b, 'wide') && tq > .2, pullOk = has(b, 'pull') && tq < -.2;
    const q = clamp(1 - .40 * (u * u + (w - .22) * (w - .22)), .3, 1) * clamp(1 - (wideOk || pullOk ? .08 : .19) * tq * tq, .45, 1);
    let ev = (129 + e.pow * .43 + (PU ? 7 : sw.mode === 'power' ? 10 : 0) + (pitch.kmh - 140) * .12 + (perfect ? 5 : 0) + (pullOk ? 5 : 0) - (has(p, 'heavy') ? 5 : 0) + (has(b, 'tool') ? 4 : 0) - (has(p, 'tool') ? 4 : 0)) * q * (1 + r.gauss(.03));
    const la = (PU ? 16 : sw.mode === 'power' ? 17 : 10) + w * 31 + clamp((y - ZONE.cy) * 26, -8, 8) + r.gauss(perfect ? 2.5 : 5) + (perfect && sw.mode === 'power' ? 5 : 0);
    if (has(b, 'arch') && sw.mode === 'power' && la > 15) ev += 4;
    const v0 = launch(ev, clamp(la, -45, 82), sa), spin = la > 0 ? clamp(.35 + la * .021, 0, 1.05) : -.2;
    return this.mkHit([x, y, -.35], v0, spin, sa * side > 0 ? .5 * side : -.5 * side, { ...info, ev: Math.round(ev), la, sa });
  }
  mkHit(p0, v0, spin, side, info) {
    if (Math.abs(info.sa) > 100) return { foulBack: true, info };
    const path = ballPath(this.st, p0, v0, spin, { side });
    return { path, info, p0, v0, spin, carry: info.la > 8 ? carry(this.st, p0, v0, spin) : 0 };
  }
  mkPlay(hit, steal, extra = {}) {
    const p = new Play({ st: this.st, rng: this.rng, fielders: this.fielders, batter: this.batter, bases: this.onBase(), outs: this.s.outs, path: hit ? hit.path : null, kind: hit ? (hit.info.bunt ? 'bunt' : 'hit') : 'steal', steal, ...extra });
    p.path0 = hit && hit.path; return p;
  }
  // ---- 作戦AI ----
  aiSteal() {
    const s = this.s, [a, b, c] = this.onBase(), r = this.rng; if (s.outs === 2 && s.strikes === 2 && s.balls === 3) return null;
    if (a && !b && Math.abs(s.R[0] - s.R[1]) < 5) { const v = runSpeed(a), arm = this.fielders.C.bat.arm, p = clamp((v - 7.85) * .17 - (arm - 60) * .0014, 0, .14); if (r.chance(p)) return [true, false, false]; }
    return null;
  }
  aiBunt() {
    const s = this.s, [a, b, c] = s.bases, w = this.batter.bat; if (s.strikes === 2) return false;
    return s.outs === 0 && (a || b) && !c && s.inning >= Math.min(3, s.innings) && Math.abs(s.R[0] - s.R[1]) <= 2 && w.pow + w.con < 118 && this.rng.chance(.55);
  }

  // ---- 結果の反映 ----
  // どの apply* も {call, pa, text, runs, half, over, ...} を返す
  applyTake(pitch) {
    const s = this.s; (s.tk ||= [0, 0])[this.bi]++; const b = this.batter, side = b.bats === 'R' ? -1 : 1, [x, y] = pitch.tgt; this.after(pitch);
    if (x * side > .60 && x * side < 1.1 && y > .25 && y < 1.75) return this.walk('hbp');
    if (pitch.zone) { s.strikes++; return s.strikes >= 3 ? this.strikeout(false) : { call: 'strike' }; }
    s.balls++; return s.balls >= 4 ? this.walk('bb') : { call: 'ball' };
  }
  after(pitch) { const s = this.s; if (PITCHES[pitch.t].sf >= .93) this.pst.fb = (this.pst.fb || 0) + 1; s.lastV = pitch.kmh; s.lastT = pitch.t; (s.seen ||= []).push([pitch.t, +pitch.tgt[0].toFixed(2), +pitch.tgt[1].toFixed(2)]); if (s.seen.length > 6) s.seen.shift(); }
  applyMiss(pitch) { this.after(pitch); this.swung(); this.s.strikes++; return this.s.strikes >= 3 ? this.strikeout(true) : { call: 'swing' }; }
  swung() { (this.s.tk ||= [0, 0])[this.bi] = 0; }
  applyFoul(pitch, bunt) { if (pitch) this.after(pitch); this.swung(); if (this.s.strikes < 2) this.s.strikes++; else if (bunt) { this.s.strikes++; return this.strikeout(true); } return { call: 'foul' }; }
  strikeout(sw) {
    const b = this.batter, st = this.bst(b.id); st.pa++; st.ab++; st.k++; this.pst.k++; this.pst.bf++; this.pst.outs++; this.s.outs++;
    return this.endPA({ call: 'k', swing: sw, text: sw ? '空振り三振' : '見逃し三振', good: false });
  }
  walk(kind) {
    const s = this.s, b = this.batter, st = this.bst(b.id), was = s.bases.slice(); st.pa++; st.bb++; this.pst.bb++; this.pst.bf++;
    const me = { id: b.id, by: this.def.pit }; let runs = 0;
    if (was[0]) { if (was[1]) { if (was[2]) { this.score(was[2], true); st.rbi++; runs = 1; } s.bases[2] = was[1]; } s.bases[1] = was[0]; } s.bases[0] = me;
    return this.endPA({ call: kind, text: (kind === 'bb' ? 'フォアボール' : 'デッドボール') + (runs ? ' 押し出し' : ''), good: true, runs });
  }
  score(rn, earned) {
    const s = this.s, bi = this.bi, before = s.R[bi] - s.R[1 - bi]; s.R[bi]++; s.line[bi][s.inning - 1] = (s.line[bi][s.inning - 1] || 0) + 1; this.bst(rn.id).r++;
    const ps = this.def.ps[rn.by] || this.pst; ps.r++; if (earned && !rn.u) ps.er++;
    if (before === 0) { s.wp = [bi, this.off.pit]; s.lp = [1 - bi, rn.by]; }
    else if (before === -1) { s.wp = s.lp = null; }
  }
  applyPlay(play, hit) {
    const s = this.s, r = play.result(), b = this.batter, was = {}; if (play.kind !== 'steal') this.swung();
    for (const x of s.bases) if (x) was[x.id] = x;
    if (r.why === 'FOUL') { return play.kind === 'steal' ? {} : this.applyFoul(null, play.kind === 'bunt'); }
    if (!s.top && s.inning >= s.innings && r.type !== 'HR') { const need = s.R[0] - s.R[1] + 1; if (r.runs.length > need) r.runs.length = need; } // サヨナラは決勝点まで
    const ref = p => was[p.id] || { id: p.id, by: this.def.pit, ...(r.type === 'E' && { u: 1 }) }, out = { runs: r.runs.length, res: r };
    s.outs += r.outs; this.pst.outs += r.outs; if (r.error) s.E[this.fi]++;
    if (play.kind === 'steal') {
      for (const rn of play.r) if (rn.go) { if (rn.out) this.bst(rn.player.id).cs++; else this.bst(rn.player.id).sb++; }
      const cs = play.r.some(x => x.go && x.out); for (const p of r.runs) this.score(ref(p), false);
      s.bases = r.bases.map(p => p && ref(p)); out.call = 'steal'; out.text = cs ? '盗塁失敗' : '盗塁成功'; out.good = !cs;
      if (s.outs >= 3) Object.assign(out, this.endHalf()); this.checkWalkoff(out); this.note(out, true); return out;
    }
    const st = this.bst(b.id), T = r.type; st.pa++; this.pst.bf++;
    const sac = play.kind === 'bunt' && T === 'GO' && r.adv && !r.dp, hitN = { '1B': 1, '2B': 2, '3B': 3, HR: 4 }[T] || 0;
    if (!sac && !r.sf) st.ab++; else st.sac++;
    if (hitN) { st.h++; this.pst.h++; s.H[this.bi]++; if (hitN === 2) st.d++; if (hitN === 3) st.t++; if (hitN === 4) { st.hr++; this.pst.hr++; } }
    if (r.dp) st.dp++;
    if (T !== 'E' && !r.dp) st.rbi += r.runs.length;
    for (const p of r.runs) this.score(ref(p), !r.error);
    s.bases = r.bases.map(p => p && ref(p));
    out.call = 'play'; out.type = T; out.good = hitN > 0 || T === 'E' || sac || r.sf || r.runs.length > 0; out.hitN = hitN; out.sac = sac; out.dist = hit?.carry;
    out.text = describe(r, play, sac);
    return this.endPA(out);
  }
  endPA(o) {
    const s = this.s; this.buntSign = false; o.pa = true; o.batter = this.batter.id; o.side = this.bi; this.note(o);
    this.off.bat = (this.off.bat + 1) % 9; s.balls = s.strikes = 0;
    if (s.outs >= 3) Object.assign(o, this.endHalf()); this.checkWalkoff(o); return o;
  }
  note(o, extra) {
    const s = this.s, b = this.batter; o.line = `${extra ? '' : this.off.order[this.off.bat] ? (this.off.bat + 1) + '番 ' + b.name + ' ' : ''}${o.text}`;
    s.feed.push({ i: s.inning, t: s.top, x: o.line, r: o.runs || 0, sc: s.R.slice(), id: b.id }); if (s.feed.length > 160) s.feed.shift();
  }
  checkWalkoff(o) { const s = this.s; if (!s.over && !s.top && s.inning >= s.innings && s.R[1] > s.R[0]) { this.finish(); s.walkoff = o.text; o.over = true; o.walkoff = true; } }
  endHalf() {
    const s = this.s; s.outs = 0; s.balls = s.strikes = 0; s.bases = [null, null, null]; s.lastV = 0; s.seen = [];
    const last = s.inning >= s.innings;
    if (s.top) { if (last && s.R[1] > s.R[0]) { this.finish(); return { half: true, over: true }; } s.top = false; if (s.line[1].length < s.inning) s.line[1].push(0); }
    else {
      if (last && s.R[0] !== s.R[1] || !s.needWinner && s.inning >= s.innings + s.maxExtra) { this.finish(); return { half: true, over: true }; }
      s.inning++; s.top = true; s.line[0].push(0);
    }
    if (s.needWinner && s.inning > s.innings) { // 延長タイブレーク: 無死一・二塁
      const o = this.off, id = k => o.order[(o.bat + 9 - k) % 9].pid; s.bases = [{ id: id(1), by: this.def.pit, u: 1 }, { id: id(2), by: this.def.pit, u: 1 }, null];
    }
    return { half: true };
  }
  finish() {
    const s = this.s; if (s.over) return; s.over = true; const w = s.R[0] === s.R[1] ? -1 : s.R[0] > s.R[1] ? 0 : 1; s.winner = w; if (w < 0) return;
    const W = s.sides[w], L = s.sides[1 - w]; let wp = s.wp && s.wp[0] === w ? s.wp[1] : W.pit;
    if (wp === W.pitchers[0] && W.ps[wp].outs < Math.min(15, s.innings * 1.6) && W.pitchers.length > 1) wp = W.pitchers.slice(1).reduce((a, b) => W.ps[b].outs > W.ps[a].outs ? b : a);
    const lp = s.lp && s.lp[0] === 1 - w ? s.lp[1] : L.pit; W.ps[wp].w = 1; (L.ps[lp] || L.ps[L.pit]).l = 1; s.wpId = wp; s.lpId = L.ps[lp] ? lp : L.pit;
    const [ld, on] = W.ent?.[W.pit] || [0, 0], o3 = W.ps[W.pit].outs;
    if (W.pit !== wp && ld > 0 && (ld <= 3 && o3 >= 3 || ld <= on + 2 || o3 >= 9)) { W.ps[W.pit].s = 1; s.svId = W.pit; }
  }
  // ---- 交代 ----
  changePitcher(sideIdx, pid) {
    const sd = this.s.sides[sideIdx]; if (!sd.pen.includes(pid)) return; sd.used.push(sd.pit); sd.pen = sd.pen.filter(x => x !== pid); sd.pit = pid; sd.pitchers.push(pid);
    sd.ps[pid] = { ...newPit(), g: 1 }; sd.st[pid] = 1;
    (sd.ent ||= {})[pid] = [this.s.R[sideIdx] - this.s.R[1 - sideIdx], this.s.bases.filter(Boolean).length];
  }
  pinchHit(sideIdx, slot, pid) {
    const sd = this.s.sides[sideIdx]; if (!sd.bench.includes(pid)) return; sd.used.push(sd.order[slot].pid); sd.bench = sd.bench.filter(x => x !== pid); sd.order[slot] = { pid, pos: sd.order[slot].pos };
  }
  // 自動継投。交代したら新しい投手を返す
  manage() {
    const s = this.s, sd = this.def; if (!s.auto[this.fi] || !sd.pen.length || s.balls + s.strikes > 0) return null;
    const st = this.stamina, lead = s.R[this.fi] - s.R[this.bi], ps = this.pst, start = s.outs === 0 && !s.bases.some(Boolean), cl = sd.team.cl, late = s.inning >= s.innings;
    let next = null;
    if (late && start && lead > 0 && lead <= 3 && sd.pen.includes(cl) && sd.pit !== cl) next = cl;
    else if (st < .16 || start && st < .30 || ps.r >= 6 && st < .55 || sd.team.players[sd.pit].role !== 'SP' && start && st < .62) { const c = sd.pen.filter(x => x !== cl || late && Math.abs(lead) <= 3), all = c.length ? c : sd.pen; next = (Math.abs(lead) >= 5 ? all.at(-1) : all[0]) || null; }
    if (!next) return null; this.changePitcher(this.fi, next); return this.pitcher;
  }
  // CPUの代打: 終盤に追う展開で、控えのほうが明らかに打てるとき
  aiPinch() {
    const s = this.s, sd = this.off; if (this.bi === s.user || !sd.bench.length || s.balls + s.strikes > 0 || s.inning < s.innings - (s.innings > 5 ? 2 : 0) || s.R[this.bi] > s.R[this.fi]) return null;
    const v = p => p.bat.con + p.bat.pow * .8 + this.form(sd, p) * 4, now = this.batter, best = sd.bench.map(id => this.pl(sd, id)).filter(p => p.pos !== 'P').sort((a, b) => v(b) - v(a))[0];
    if (!best || now.made || v(best) < v(now) + 12 || !(this.risp || s.inning >= s.innings)) return null;
    this.pinchHit(this.bi, sd.bat, best.id); return best;
  }
  // 描画なしで1球進める
  autoPitch(skB = 1) {
    const ch = this.manage(); this.aiPinch(); if (this.s.balls + this.s.strikes === 0) this.buntSign = this.aiBunt(); if (this.s.strikes === 2) this.buntSign = false;
    const steal = this.aiSteal(), pitch = this.throwPitch(this.aiPitch()), sw = this.aiSwing(pitch, skB);
    let o;
    if (sw) {
      const h = this.contact(pitch, sw);
      if (h.miss) o = this.applyMiss(pitch); else if (h.foulBack) o = this.applyFoul(pitch, sw.mode === 'bunt');
      else { this.after(pitch); const p = this.mkPlay(h, steal); let n = 0; while (!p.done && n++ < 900) p.step(1 / 30); o = this.applyPlay(p, h); }
    } else o = this.applyTake(pitch);
    if (steal && !o.pa && o.call !== 'foul') { const p = this.mkPlay(null, steal); let n = 0; while (!p.done && n++ < 900) p.step(1 / 30); o.steal = this.applyPlay(p); if (o.steal.half || o.steal.over) Object.assign(o, { half: o.steal.half, over: o.steal.over }); }
    if (ch) o.newPitcher = ch; return o;
  }
  autoPA() { let o, n = 0; do o = this.autoPitch(); while (!o.pa && !o.half && !o.over && n++ < 40); return o; }
  autoGame() { let n = 0; this.s.auto = [true, true]; while (!this.s.over && n++ < 3000) this.autoPitch(); return this.s; }
}

const HAND = { P: '投', C: '捕', '1B': '一', '2B': '二', '3B': '三', SS: '遊', LF: '左', CF: '中', RF: '右' };
const POSN = { P: 'ピッチャー', C: 'キャッチャー', '1B': 'ファースト', '2B': 'セカンド', '3B': 'サード', SS: 'ショート', LF: 'レフト', CF: 'センター', RF: 'ライト' };
export function describe(r, play, sac) {
  const p = play.path0, i = p.li * 3, x = p.pts[i], z = p.pts[i + 2], ang = Math.atan2(x, -z) * 57.3, d = p.dist, T = r.type, run = r.runs.length;
  const of = ang < -27 ? 'レフト' : ang < -13 ? '左中間' : ang < 13 ? 'センター' : ang < 27 ? '右中間' : 'ライト';
  const fp = r.first ? POSN[r.first] : of, outf = ['LF', 'CF', 'RF'].includes(r.first) || !r.first;
  const TL = run && T !== 'HR' ? (run === 1 ? 'タイムリー' : `${run}点タイムリー`) : '', gap = of.includes('間'), liner = p.apex < 6 && !outf || p.apex < 8 && outf;
  if (T === 'HR') return ['ソロ', 'ツーラン', 'スリーラン', '満塁'][run - 1] + 'ホームラン';
  if (T === '1B') return play.kind === 'bunt' ? 'セーフティバント成功' + (TL && ' ' + TL) : outf ? of + (gap ? 'への' : '前') + TL + 'ヒット' : `${fp}への${TL}内野安打`;
  if (T === '2B') return of + (d > 75 && !gap ? 'オーバーの' : gap || of === 'センター' ? 'への' : '線への') + TL + 'ツーベース';
  if (T === '3B') return `${of}への${TL}スリーベース`;
  if (T === 'E') return POSN[r.error] + 'のエラー';
  if (sac) return '送りバント成功';
  if (T === 'FO') { if (r.dp) return fp + (liner ? 'ライナー' : 'フライ') + ' ダブルプレー'; if (r.sf) return fp + 'への犠牲フライ'; return fp + (liner ? 'ライナー' : p.foul ? 'へのファウルフライ' : 'フライ'); }
  if (r.dp) return r.chain.slice(0, 3).map(c => HAND[c]).join('') + 'のダブルプレー';
  if (T === 'FC') return fp + 'ゴロ フィルダースチョイス'.replace(' フィルダースチョイス', r.outs ? ' 封殺' : ' 野選');
  return fp + 'ゴロ';
}
