// ホームラン競争と打撃練習。試合画面の打撃部分だけを使う
import { Match } from './match.js';
import { Game } from './core/game.js';
import { PITCHES } from './core/data.js';
import { ZONE, pathAt } from './core/physics.js';
import { RNG, lerp } from './core/util.js';

export class Derby extends Match {
  constructor(app, o) { super(app, { ...o, control: 'full', noIntro: true }); }
  build() { super.build(); this.el.classList.add('derby'); this.left = this.o.practice && !this.o.lesson ? Infinity : 10; this.st = { hr: 0, best: 0, sum: 0, combo: 0, maxc: 0, pts: 0, n: 0, fair: 0 }; this.dh = document.createElement('div'); this.dh.className = 'dhud'; this.el.append(this.dh); this.dhud(); this.rg = new RNG(); }
  dhud() { const s = this.st; this.dh.innerHTML = this.o.lesson ? `<p>あと<b>${this.left}球</b></p><p>前に飛んだ<b>${s.fair}</b></p>` : this.o.practice ? `<p>打球<b>${s.n}</b></p><p>柵越え<b>${s.hr}</b></p><p>最長<b>${s.best}m</b></p>` : `<p>残り<b>${this.left}</b></p><p>本塁打<b>${s.hr}</b></p><p>得点<b>${s.pts}</b></p>`; }
  isMine() { return true; } setAuto() { }
  startPA() { this.mine = true; this.marks = []; this.play = null; this.view(true); this.hud(); this.enterPre(); }
  view(snap) { super.view(snap); for (const k in this.w.figs) if (!['P', 'B'].includes(k)) this.w.figs[k].root.visible = false; }
  enterPre() { if (this.left <= 0) return this.finish(); const g = this.g; g.s.balls = g.s.strikes = g.s.outs = 0; g.def.st[g.def.pit] = 1; super.enterPre(); this.wait = .8; if (this.o.lesson) this.teach(); if (this.set.seenBat && !this.o.practice && this.st.n === 0) this.banner('ホームラン競争', '10球でどこまで飛ばせるか', 'info'); }
  // はじめての練習: 3段階で「離す瞬間」「カーソル」「強振」を順に教える
  teach() {
    const n = this.st.n, k = n < 4 ? 0 : n < 7 ? 1 : 2, L = [['輪が重なる瞬間に、指を離す', '画面のどこかに指を置いて待ちます。まずはタイミングだけ合わせましょう'], ['指をすべらせて、カーソルを輪に合わせる', '球の来る場所が黄色い輪で出ます'], ['「強振」でスタンドをねらう', 'カーソルの真ん中で、球の少し下をたたくと高く上がります']][k];
    this.D = { ...this.D, ts: [.5, .55, .6][k], assist: [1, .6, .5][k], win: 1.6 }; if (k === 2 && this.stepK !== 2) this.setMode('power', true); this.wait = this.stepK === k ? .9 : 2.6; this.stepK = k; this.tip(`<b>${k + 1}　${L[0]}</b><br>${L[1]}`);
  }
  updSteal() { this.r.steal.classList.add('dis'); }
  windup() { const r = this.rg, k = this.st.n, ps = this.g.pitcher.pit.pitches, t = this.o.practice ? r.pick(ps).t : r.chance(.45 + k * .04) && k > 1 ? r.pick(ps).t : 'FA'; super.windup({ t, x: r.gauss(this.o.practice ? .15 : .10), y: ZONE.cy + r.gauss(.10), rel: 'perfect' }); this.stealOn = null; }
  used() { this.left--; this.st.n++; }
  catchBall() { const p = this.pitch, sw = this.swung; this.snd.mitt(.7); this.w.hideBall(); this.mark(p); this.speed(p); if (sw) { this.feedback(); this.callout('空振り', 'st'); } else this.callout('見送り', 'ba'); if (sw || !this.o.practice || this.o.lesson) this.used(); this.st.combo = 0; this.dhud(); this.ph = 'call'; this.o1 = {}; this.t = 0; }
  impact(q) { const r = this.res; if (r.foulBack) { this.snd.hit(.1); this.mark(this.pitch); this.speed(this.pitch); this.feedback(); this.callout('ファウル', 'fo'); this.used(); this.st.combo = 0; this.dhud(); this.fb0 = [q[0], q[1], q[2], 4, 11, 9]; this.ph = 'foulb'; this.t = 0; return; } this.used(); super.impact(q); }
  startPlay(pl, hit) { this.hit = hit; this.play = pl; this.ph = 'dfly'; this.t = 0; this.show(null); this.camK = 0; this.r.spd.classList.add('mv'); }
  update(raw) {
    if (this.ph === 'dfly' && !this.paused) {
      let dt = Math.min(raw, .05); if (this.freeze > 0) { this.freeze -= raw; dt *= .04; } this.t += dt; const p = this.hit.path, w = this.w, b = {}; pathAt(p, this.t, b); w.setBall(b.x, b.y, b.z, 3); w.pushTrail(this.hot ? '#ffb02e' : '#fff', 8); if (this.t > .18) { w.camera(p.hr ? 'hr' : 'field', b, !this.camK, 5); this.camK = 1; }
      const land = p.hr ? p.stopped : Math.min(p.li + 25, p.n - 1); if (this.t * 60 >= land && !this.dl) { this.dl = this.t; this.judge(p, b); } if (this.dl && (this.t > this.dl + (p.hr ? 1.6 : .9) || this.skip && this.t > this.dl + .3)) { this.dl = 0; this.skip = false; this.view(true); this.enterPre(); if (this.ph === 'end') return; }
      w.render(dt, x => this.draw(x)); return;
    } super.update(raw);
  }
  judge(p, b) {
    if (!p.foul) this.st.fair++;
    const s = this.st, d = this.hit.carry; if (p.hr) { s.hr++; s.combo++; s.maxc = Math.max(s.maxc, s.combo); s.sum += d; s.best = Math.max(s.best, d); const pt = d + (s.combo - 1) * 30; s.pts += pt; this.banner('ホームラン', `${d}m${s.combo > 1 ? `　${s.combo}連発 +${(s.combo - 1) * 30}` : ''}`, 'hr'); this.snd.jingle('hr'); this.snd.cheer(1, 2.5); this.w.S.cheer(1, 2.5); const q = this.w.proj(b.x, b.y, b.z); this.w.firework(q[0], q[1], '#ffd21f'); if (s.combo > 1) this.w.confetti(['#ffd21f', '#d9263a', '#fff']); }
    else { s.combo = 0; this.callout(p.foul ? 'ファウル' : d > 70 ? `${d}m` : 'ゴロ', 'fo'); } this.dhud();
  }
  updAim() { this.q('.aim').classList.add('off'); }
  afterCall() { this.view(false); this.enterPre(); }
  finish() { this.ph = 'end'; this.t = 0; this.o.onEnd(this.st); }
  pause() { if (this.ph === 'end') return; this.paused = true; this.app.pauseMenu(this, true); }
  hud() { } cards() { }
  feedback() { super.feedback(); }
}
export function derbyGame(teams, tid, pid, diff, time) { const me = teams.find(t => t.id === tid), op = teams.find(t => t.id !== tid), t = JSON.parse(JSON.stringify(me)); const i = t.order.findIndex(o => o.pid === pid); const g = Game.create({ away: t, home: op, innings: 9, user: 0, diff, stadium: 'bay', time }); g.off.bat = Math.max(0, i); g.def.pit = op.sp[1]; g.def.ps[op.sp[1]] = g.def.ps[op.sp[0]]; g.def.st[op.sp[1]] = 1; return g; }
