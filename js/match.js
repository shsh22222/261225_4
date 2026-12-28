// 試合画面: 入力 → 試合エンジン → 3D表示 をつなぐ
import { clamp, lerp, hypot, fmtAvg, smooth, RAD } from './core/util.js';
import { portrait } from './render/portrait.js';
import { PITCHES, SKILLS, rank, STADIUMS, POS_NAME, POS_FULL } from './core/data.js';
import { ZONE, pitchPos, pathAt, BASE_D, BASES, carry } from './core/physics.js';
import { SPOT, pathPoint, STEAL_HEAD } from './core/play.js';
import { RELEASE_T, SWING_CONTACT } from './render/figure.js';
import { buzz } from './audio.js';

export const DIFF = {
  easy:   { name: 'やさしい', ts: .60, assist: .55, ai: .80, mark: 0, win: 1.35 },
  normal: { name: 'ふつう', ts: .72, assist: .28, ai: .98, mark: .30, win: 1.12 },
  hard:   { name: 'むずかしい', ts: .86, assist: .08, ai: 1.10, mark: .62, win: 1 },
  pro:    { name: 'プロ', ts: 1.0, assist: 0, ai: 1.20, mark: 9, win: 1 },
};
const SW = 1.5; // スイングの再生速度
const LEAD = SWING_CONTACT / SW;
const IDEAL = .97; // 投球でボタンを離す理想のタイミング
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Match {
  constructor(app, o) {
    Object.assign(this, { app, o, g: o.game, w: app.world, snd: app.sound, set: app.set, ph: 'idle', t: 0, mode: 'meet', cx: 0, cy: ZONE.cy, tx: 0, ty: .66, marks: [], ptype: 'FA', auto: false, keys: {}, live: true, hist: [] });
    this.lag = .016 + (this.set.lag || 0) / 1000; this.user = this.g.s.user; this.D = DIFF[this.g.s.diff] || DIFF.normal; this.build(); this.bind();
    const s = this.g.s; this.w.stadium(STADIUMS[s.stadium], { time: s.time, home: s.sides[1].team, away: s.sides[0].team }); this.w.S.base = .16; this.snd.stop(); this.snd.crowd(.22);
    if (this.user >= 0 && ['highlight', 'batter'].includes(o.control)) this.g.s.auto[this.user] = true;
    this.vside = -1;
    if (o.resume || o.noIntro) this.startPA(); else this.intro();
    if (o.brief) { this.r.auto.hidden = true; this.banner(...o.brief, 'info'); }
  }
  // ---------- 画面部品 ----------
  build() {
    const e = this.el = document.createElement('div'); e.className = 'match'; const s = this.g.s;
    e.innerHTML = `<div class="stage"></div>
    <header class="sb"><div class="inn"></div><div class="tm" data-i="0"><b></b><i></i></div><div class="tm" data-i="1"><b></b><i></i></div>
      <div class="bso"><p class="b"><u></u><u></u><u></u></p><p class="s"><u></u><u></u></p><p class="o"><u></u><u></u></p></div>
      <svg class="dia" viewBox="0 0 44 36" aria-label="走者"><rect x="17" y="3" width="11" height="11"/><rect x="5" y="15" width="11" height="11"/><rect x="29" y="15" width="11" height="11"/></svg><button class="pause" aria-label="メニュー"><span></span><span></span></button></header>
    <div class="who bat"></div><div class="who pit"></div><p class="say" aria-live="polite"></p>
    <div class="call"></div><div class="spd"></div><div class="fb"></div><div class="banner"><b></b><span></span></div>
    <div class="ctl cb"><div class="aim" role="group" aria-label="ねらい球"><b>ねらい</b><button data-g="f">速い球<small></small></button><button data-g="b">曲がる球<small></small></button></div><div class="seg" role="group"><button data-m="meet" class="on">ミート</button><button data-m="power">強振</button><button data-m="bunt">バント</button></div><button class="steal">盗塁</button></div>
    <div class="ctl cp"><div class="types"></div><button class="throw"><span>長押し</span><b>投げる</b></button></div>
    <div class="ctl cf"><button data-b="2">二塁</button><button data-b="3">三塁</button><button data-b="1">一塁</button><button data-b="4">本塁</button></div>
    <div class="ctl cr"><button data-r="-1">とまれ</button><button data-r="1">すすめ</button></div>
    <div class="tapc">タップで飛びつく</div><ol class="feed"></ol><div class="card"></div><div class="tip"></div><button class="autob">オート</button>`;
    this.app.ui.append(e); const q = k => e.querySelector(k); this.q = q;
    this.r = { stage: q('.stage'), inn: q('.inn'), t: [...e.querySelectorAll('.tm')], b: [...e.querySelectorAll('.bso .b u')], s: [...e.querySelectorAll('.bso .s u')], o: [...e.querySelectorAll('.bso .o u')], dia: [...e.querySelectorAll('.dia rect')], bat: q('.who.bat'), pit: q('.who.pit'), say: q('.say'), call: q('.call'), spd: q('.spd'), fb: q('.fb'), ban: q('.banner'), feed: q('.feed'), card: q('.card'), tip: q('.tip'), tap: q('.tapc'), thr: q('.throw'), types: q('.types'), steal: q('.steal'), auto: q('.autob') };
    s.sides.forEach((d, i) => { this.r.t[i].querySelector('b').textContent = d.team.abbr; this.r.t[i].style.setProperty('--c', d.team.c1); if (i === this.user) this.r.t[i].classList.add('me'); });
    if (this.o.control === 'watch') this.auto = true; if (this.user < 0) this.r.auto.hidden = true;
  }
  bind() {
    const S = this.r.stage, on = (el, ev, f, o) => { el.addEventListener(ev, f, o); (this.off ||= []).push(() => el.removeEventListener(ev, f, o)); };
    on(S, 'pointerdown', e => { e.preventDefault(); this.snd.init(); this.down(e); }); on(window, 'pointermove', e => this.move(e)); on(window, 'pointerup', e => this.up(e)); on(window, 'pointercancel', e => { if (this.drag?.id === e.pointerId) this.drag = null; });
    const tap = (sel, f) => this.el.querySelectorAll(sel).forEach(b => on(b, 'pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.snd.init(); f(b, e); }));
    tap('.seg button', b => this.setMode(b.dataset.m)); tap('.steal', () => this.reqSteal()); tap('.aim button', b => this.setAim(b.dataset.g)); tap('.throw', (b, e) => this.holdStart(e.pointerId)); tap('.pause', () => this.pause());
    tap('.cf button', b => { if (this.play) { this.play.userThrow = +b.dataset.b; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 300); this.snd.ui(0); } });
    tap('.cr button', b => { if (this.play) { this.play.push = +b.dataset.r; this.play.pushT = this.play.t + 1.3; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 300); this.snd.ui(0); } });
    tap('.autob', () => this.setAuto(!this.auto)); tap('.card', () => { this.skip = true; }); tap('.feed', () => { this.skip = true; });
    on(window, 'keydown', e => { if (e.repeat) return; this.keys[e.key] = 1; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.snd.init(); if (this.canPitch()) this.holdStart('key'); else this.down({ pointerId: 'key', clientX: 0, clientY: 0, pointerType: 'key' }); } if (e.key === 'Escape') this.pause(); if (this.canPitch() && /^[1-7]$/.test(e.key)) this.pickType(this.g.pitcher.pit.pitches[e.key - 1]?.t); if (this.userBat() && 'zxc'.includes(e.key)) this.setMode({ z: 'meet', x: 'power', c: 'bunt' }[e.key]); });
    on(window, 'keyup', e => { delete this.keys[e.key]; if ((e.key === ' ' || e.key === 'Enter') && this.hold?.id === 'key') this.holdEnd(); });
  }
  destroy() { this.live = false; this.off.forEach(f => f()); this.el.remove(); this.snd.stop(); this.snd.crowd(.08); this.w.S && (this.w.S.base = .14); this.w.trail.length = 0; this.w.parts.length = 0; }
  hud() {
    const s = this.g.s, R = this.r; R.inn.textContent = s.inning + (s.top ? '表' : '裏'); R.t.forEach((e, i) => { e.querySelector('i').textContent = s.R[i]; e.classList.toggle('atk', i === this.g.bi); });
    R.b.forEach((u, i) => u.classList.toggle('on', i < s.balls)); R.s.forEach((u, i) => u.classList.toggle('on', i < s.strikes)); R.o.forEach((u, i) => u.classList.toggle('on', i < s.outs));
    [1, 2, 0].forEach((b, i) => R.dia[i].classList.toggle('on', !!s.bases[b])); this.w.S.drawBoard(s);
  }
  cards() {
    const g = this.g, b = g.batter, p = g.pitcher, st = g.off.bs[b.id] || {}, ss = this.o.season?.(b.id), avg = ss?.ab ? fmtAvg(ss.h, ss.ab) + ` ${ss.hr}本` : null, today = st.pa ? `${st.ab}打数${st.h}安打${st.hr ? ' ' + st.hr + '本塁打' : ''}` : '第1打席';
    const f = g.form(g.off, b), ic = f > 0 ? '<em class="up">好調</em>' : f < 0 ? '<em class="dn">不調</em>' : '';
    this.r.bat.innerHTML = `<small>${g.off.bat + 1}番 ${POS_NAME[g.off.order[g.off.bat].pos]}　${b.bats === 'L' ? '左打' : '右打'}</small><b>${esc(b.name)}${ic}</b><span>${avg || today}</span><p><i class="r${rank(b.bat.con)}">巧${rank(b.bat.con)}</i><i class="r${rank(b.bat.pow)}">長${rank(b.bat.pow)}</i><i class="r${rank(b.bat.spd)}">走${rank(b.bat.spd)}</i></p>`; this.r.bat.style.setProperty('--c', g.off.team.c1);
    this.r.pit.innerHTML = `<small>${p.throws === 'L' ? '左投' : '右投'}　${g.pst.np}球</small><b>${esc(p.name)}</b><div class="sta"><u style="width:${Math.round(g.stamina * 100)}%" class="${g.stamina < .25 ? 'lo' : ''}"></u></div>`; this.r.pit.style.setProperty('--c', g.def.team.c1);
  }
  say(t, voice) { this.r.say.textContent = t; this.r.say.classList.remove('in'); void this.r.say.offsetWidth; this.r.say.classList.add('in'); if (voice) this.snd.say(voice === true ? t : voice); }
  banner(t, sub = '', cls = '') { const b = this.r.ban; b.className = 'banner'; void b.offsetWidth; b.querySelector('b').textContent = t; b.querySelector('span').textContent = sub; b.className = 'banner in ' + cls + (t.length > 6 ? ' long' : ''); }
  callout(t, cls = '') { const c = this.r.call; c.className = 'call'; void c.offsetWidth; c.textContent = t; c.className = 'call in ' + cls; }
  show(k) { for (const c of ['cb', 'cp', 'cf', 'cr']) this.q('.' + c).classList.toggle('on', c === k); }
  tip(t) { this.r.tip.innerHTML = t || ''; this.r.tip.classList.toggle('on', !!t); }

  // ---------- 誰が操作するか ----------
  userBat() { return !this.auto && this.mine && this.g.bi === this.user; }
  userPit() { return !this.auto && this.mine && this.g.fi === this.user; }
  canPitch() { return this.userPit() && this.ph === 'pre'; }
  isMine() {
    const g = this.g, s = g.s, c = this.o.control; if (this.user < 0 || c === 'watch' || c === 'full') return true;
    if (c === 'batter') return g.bi === this.user && g.batter.id === this.o.hero;
    if (c === 'pitcher') return g.fi === this.user && g.pitcher.id === this.o.hero && (this.o.from ? s.inning >= this.o.from : true);
    const d = Math.abs(s.R[0] - s.R[1]), late = s.inning >= s.innings - 1, L = (g.bi === this.user ? .15 : 0) + (late ? 1.35 : s.inning >= s.innings * .5 ? .95 : .62) * (d <= 1 ? 1.25 : d <= 3 ? .85 : .12) + (g.risp ? .75 : s.bases[0] ? .2 : 0) + (s.bases.every(Boolean) ? .5 : 0) + (s.outs === 2 && g.risp ? .1 : 0);
    // 出番が少なすぎる試合は呼び出しやすく、多すぎる試合は控えめにする
    const need = 1.72 + clamp(((s.hl || 0) - (s.inning - (s.top ? 1 : .5)) / s.innings * 7) * .26, -1.45, .6);
    return L >= need || (late && g.bi === this.user && s.R[this.user] < s.R[1 - this.user] && d <= 3);
  }
  setAuto(v) { this.auto = v; this.r.auto.classList.toggle('on', v); this.snd.ui(0); if (v && this.canPitch()) { this.show(null); this.ph = 'pre'; this.t = 0; this.wait = .3; } if (!v && this.o.control === 'watch') this.o.control = 'full'; if (this.ph === 'pre') this.enterPre(); }

  // ---------- 進行 ----------
  intro() {
    const s = this.g.s; this.ph = 'intro'; this.t = 0; this.w.hideAll(); this.w.setDefense(this.g); this.vside = this.g.fi; this.hud(); this.w.camera('intro', { q: 0 }, true); this.el.classList.add('quiet');
    const T = i => { const t = s.sides[i].team, p = t.players[s.sides[i].pit]; return `<div style="--c:${t.c1}"><small>${i ? '後攻' : '先攻'}</small><b>${esc(t.city)}</b><b>${esc(t.nick)}</b><span>先発 ${esc(p.name)}</span></div>`; };
    this.r.card.innerHTML = `<div class="vs">${T(0)}<i>対</i>${T(1)}<p>${this.o.title ? esc(this.o.title) + '　' : ''}${STADIUMS[s.stadium].name}　${s.innings}回制</p></div>`; this.r.card.className = 'card on vsc'; this.w.S.cheer(.6, 3); this.snd.cheer(.6, 2.5); this.say('まもなくプレイボール'); }
  startPA() {
    if (this.g.s.over) return this.finish();
    const g = this.g; this.marks = []; this.play = null; this.hit = null; this.stealOn = null; this.r.fb.className = 'fb'; this.o.onProgress?.(g);
    const np = g.manage(), ph = !np && g.aiPinch(); this.mine = this.isMine();
    if (!this.mine) return this.startFF();
    if (this.o.control === 'highlight') g.s.hl = (g.s.hl || 0) + 1;
    this.ffN = 0; this.r.feed.classList.remove('on'); this.el.classList.remove('quiet'); this.r.card.className = 'card';
    if (this.o.control === 'pitcher' && !g.s.gear) { g.s.gear = 1; const h = g.def.pit; g.def.st[h] = Math.max(g.def.st[h], .62); } // 終盤を任されたエースは力を取り戻す
    this.view(true); this.hud(); this.cards(); this.newPA = true;
    if (np) { this.banner('投手交代', `${np.name}　${np.throws === 'L' ? '左' : '右'}投げ ${np.pit.vel}km/h`, 'info'); this.say(`マウンドには${np.name}`); this.ph = 'hold'; this.t = 0; this.wait = 1.5; this.next = () => this.enterPre(); return; }
    if (ph) { this.banner('代打', `${ph.name}　${ph.bats === 'L' ? '左' : '右'}打ち`, 'info'); this.say(`代打、${ph.name}`, true); this.ph = 'hold'; this.t = 0; this.wait = 1.4; this.next = () => this.enterPre(); return; }
    const ch = this.o.x?.cheer; if (ch && !g.s.cheered && (g.risp || g.s.inning >= 7)) { // 大切な場面で声援がとどく
      g.s.cheered = 1; const u = g.s.sides[this.user]; u.form[this.o.hero] = Math.min(3, (u.form[this.o.hero] || 0) + (ch.love ? 2 : 1)); this.cards(); const d = document.createElement('div'); d.className = 'cutin' + (ch.love ? ' love' : ''); d.innerHTML = `<div>${portrait(ch.who, 'joy')}</div><p><b>${esc(ch.name)}</b>${esc(ch.line)}<small>${ch.love ? '力がみなぎってきた！' : '気合が入った！'}</small></p>`; this.el.append(d); setTimeout(() => d.remove(), 2700);
      this.snd.jingle('get'); this.snd.cheer(.7, 2); this.w.S.cheer(.7, 2.4); this.ph = 'hold'; this.t = 0; this.wait = 2.5; this.next = () => this.enterPre(); return;
    }
    if (this.o.control !== 'full' && this.o.control !== 'watch' || g.risp && g.s.balls + g.s.strikes === 0) this.say(this.situation(), false);
    this.enterPre();
  }
  situation() { const s = this.g.s, me = this.user < 0 ? this.g.bi : this.user, d = s.R[me] - s.R[1 - me], on = s.bases.map((b, i) => b ? ['一', '二', '三'][i] : '').join(''), base = on === '一二三' ? '満塁' : on ? on.split('').join('・') + '塁' : '走者なし'; return `${s.inning}回${s.top ? '表' : '裏'} ${['無死', '一死', '二死'][s.outs]}${base}　${d === 0 ? '同点' : Math.abs(d) + '点' + (d > 0 ? 'リード' : 'を追う')}`; }
  view(snap) { // 打席まわりの配置
    const g = this.g; if (this.vside !== g.fi || this.vpit !== g.def.pit || this.dirty) { this.w.setDefense(g); this.vside = g.fi; this.vpit = g.def.pit; this.dirty = false; } else this.w.setDefense(g);
    this.w.setBatter(g); this.w.setRunners(g); this.w.hideBall(); this.w.S.focus(0, -8, 14); const pit = this.userPit() || (this.auto && g.fi === this.user && this.o.control !== 'watch'); this.pv = pit;
    for (const k of ['C', 'U']) this.w.figs[k].root.visible = pit; if (this.w.figs.CF) this.w.figs.CF.root.visible = false; // 球と重なる中堅手は、打球が飛ぶまで隠す
    this.el.classList.toggle('pv', pit); this.el.classList.toggle('lh', g.batter.bats === 'L'); this.el.style.setProperty('--rows', Math.ceil(g.pitcher.pit.pitches.length / 2)); this.w.camera(pit ? 'pitch' : 'bat', {}, snap); this.chantK = g.off.team.id.length * 3 + g.off.bat; if (this.set.bgm > 0 && !pit) this.snd.chant(this.chantK % 5); else this.snd.stop(); }
  enterPre() {
    const g = this.g, s = g.s; this.ph = 'pre'; this.t = 0; this.wait = this.newPA ? lerp(1.05, 1.5, Math.random()) : lerp(.4, .8, Math.random()); this.newPA = false; this.swung = null; this.pitch = null; this.sw = null; this.hold = null; this.relQ = null; this.w.hideBall(); this.w.slow = 0; this.w.parts = this.w.parts.filter(p => p.k === 'conf');
    this.w.figs.P.play('stand', { fade: .2 }); this.w.figs.P.root.position.set(0, 0, -18.44); this.w.figs.P.root.rotation.y = 0; this.hud(); this.cards(); this.r.spd.className = 'spd';
    if (this.userBat()) { this.show('cb'); if (!this.drag) { this.cx = 0; this.cy = ZONE.cy; } this.updSteal(); this.updAim(); if (this.mode === 'bunt' && s.strikes === 2) this.setMode('meet', true); this.setMode(this.mode, true); if ((this.set.seenBat || 0) < 3) this.tip('<b>輪が重なる瞬間に指を離すとスイング</b><br>指をすべらせてカーソルを輪に合わせます。見送るときは指を置いたまま'); }
    else if (this.userPit()) { if (s.balls + s.strikes === 0) g.buntSign = g.aiBunt(); if (s.strikes === 2) g.buntSign = false; this.show('cp'); this.types(); if ((this.set.seenPit || 0) < 3) this.tip('<b>球種をえらび、画面をなぞってコースを決める</b><br>「投げる」を長押しし、輪が重なる瞬間に離すとベストピッチ'); }
    else { this.show(null); if (s.balls + s.strikes === 0) g.buntSign = g.aiBunt(); if (s.strikes === 2) g.buntSign = false; }
    if (g.stamina < .2 && this.userPit() && !this.tired) { this.tired = true; this.say(['career', 'campus'].includes(this.o.mode) ? '疲れが見えてきた。ここが踏ん張りどころ' : '投手が疲れています。メニューから交代できます'); }
  }
  setMode(m, q) { this.mode = m; this.el.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); if (!q) this.snd.ui(0); const f = this.w.figs.B; if (f && this.ph === 'pre' && this.userBat()) f.play(m === 'bunt' ? 'bunt' : 'stance', { fade: .15 }); }
  // ねらい球: 当たればミートの範囲が広がり、外れるとせまくなる
  setAim(g) { if (this.ph !== 'pre' && this.ph !== 'wind') return; this.aim = this.aim === g ? null : g; this.snd.ui(0); this.updAim(); }
  updAim() { const st = this.g.pst, n = st.np, f = n > 4 ? Math.round((st.fb || 0) / n * 100) : null; this.el.querySelectorAll('.aim button').forEach(b => { b.classList.toggle('on', b.dataset.g === this.aim); b.querySelector('small').textContent = f === null ? '' : (b.dataset.g === 'f' ? f : 100 - f) + '%'; }); this.q('.aim').classList.toggle('off', (this.set.seenBat || 0) < 3); }
  updSteal() { const b = this.g.s.bases, ok = b[0] && !b[1] || b[1] && !b[2]; this.r.steal.classList.toggle('dis', !ok); if (ok) { const [r0, r1] = this.g.onBase(), h = r1 && !b[2] ? r1 : r0, third = h === r1 && !b[2], p = 1 / (1 + Math.exp(((third ? 87 : 66) - h.bat.spd) / (third ? 12 : 11))); this.r.steal.innerHTML = `盗塁<small>${Math.max(5, Math.round(p * 20) * 5)}%</small>`; } this.r.steal.classList.toggle('on', !!this.stealOn); }
  reqSteal() { if (this.ph !== 'pre' && this.ph !== 'wind') return; const b = this.g.s.bases; if (this.stealOn) this.stealOn = null; else if (b[1] && !b[2]) this.stealOn = [!!b[0], true, false]; else if (b[0] && !b[1]) this.stealOn = [true, false, false]; this.snd.ui(0); this.updSteal(); }
  types() {
    const p = this.g.pitcher, m = p.throws === 'R' ? 1 : -1; if (!p.pit.pitches.some(q => q.t === this.ptype)) this.ptype = 'FA';
    this.r.types.innerHTML = p.pit.pitches.map(q => { const P = PITCHES[q.t], a = Math.atan2(-P.br[1], -P.br[0] * m) * 57.3, mag = clamp(hypot(...P.br) * 2.2, .35, 1); return `<button data-t="${q.t}" class="${q.t === this.ptype ? 'on' : ''}" style="--k:${P.col}"><svg viewBox="-12 -12 24 24"><g transform="rotate(${q.t === 'FA' ? -90 : a}) scale(${q.t === 'FA' ? .8 : mag})"><path d="M-10-2.6H2V-8L11 0 2 8V2.6H-10z"/></g></svg><b>${P.name}</b><small>${Math.round((p.pit.vel - 2) * P.sf)}km${q.t === 'FA' ? '' : ' <i>' + '●'.repeat(q.lv) + '</i>'}</small></button>`; }).join('');
    this.r.types.querySelectorAll('button').forEach(b => b.onpointerdown = e => { e.preventDefault(); this.pickType(b.dataset.t); });
  }
  pickType(t) { if (!t) return; this.ptype = t; this.r.types.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); this.snd.ui(0); }

  // ---------- 入力 ----------
  down(e) {
    if (!['pre', 'wind', 'fly', 'foulb', 'play'].includes(this.ph)) this.skip = true; if (this.chance && !this.chance.res) return this.diveTap();
    if (this.userBat()) { if (this.ph === 'fly' && !this.swung) { if (e.pointerType === 'mouse') this.hover(e); return this.swing(); } if (e.pointerType !== 'key') this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pre: true }; }
    else if (this.canPitch() || this.userPit() && this.ph === 'wind') this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, tm: performance.now(), pit: true };
  }
  hover(e) { const [x, y] = this.w.plateAt(e.clientX - this.box().left, e.clientY - this.box().top); this.cx = clamp(x, -.45, .45); this.cy = clamp(y, .3, 1.35); }
  box() { return this.r.stage.getBoundingClientRect(); }
  move(e) {
    if (e.pointerType === 'mouse' && this.userBat() && !this.drag && (this.ph === 'pre' || this.ph === 'wind' || this.ph === 'fly') && e.target === this.r.stage) return this.hover(e);
    const d = this.drag; if (!d || d.id !== e.pointerId) return; const k = (d.pit ? 1.1 : 1.35) / this.w.pxPerM(), dx = (e.clientX - d.x) * k, dy = (e.clientY - d.y) * k; d.x = e.clientX; d.y = e.clientY;
    if (d.pit) { if (this.ph === 'pre' || this.ph === 'wind' && this.t < .6) { this.tx = clamp(this.tx - dx, -.52, .52); this.ty = clamp(this.ty - dy, .22, 1.35); } } else { this.cx = clamp(this.cx + dx, -.45, .45); this.cy = clamp(this.cy - dy, .3, 1.35); }
  }
  up(e) {
    if (this.hold && this.hold.id === e.pointerId) return this.holdEnd(); const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null;
    if (d.pit) { if (performance.now() - d.tm < 220 && hypot(e.clientX - d.sx, e.clientY - d.sy) < 9 && this.ph === 'pre') { const b = this.box(), [x, y] = this.w.plateAt(e.clientX - b.left, e.clientY - b.top); if (Math.abs(x) < .75 && y > .05 && y < 1.6) { this.tx = clamp(x, -.52, .52); this.ty = clamp(y, .22, 1.35); this.snd.ui(0); } } return; }
    if (this.userBat() && this.ph === 'fly' && !this.swung) this.swing();
  }
  holdStart(id) { if (!this.canPitch() || this.hold) return; this.hold = { id }; this.r.thr.classList.add('hit'); this.tip(''); if ((this.set.seenPit || 0) < 3) { this.set.seenPit = (this.set.seenPit || 0) + 1; this.app.saveSet(); } this.windup({ t: this.ptype, x: this.tx, y: this.ty }); }
  holdEnd() { if (!this.hold) return; const t = this.t; this.hold = null; this.r.thr.classList.remove('hit'); if (this.ph !== 'wind' || this.relQ) return; const d = Math.abs(t - IDEAL); this.relQ = d < .05 ? 'perfect' : d < .13 ? 'good' : 'bad'; this.snd.gauge(this.relQ); this.callout({ perfect: 'ベストピッチ', good: 'グッド', bad: t < IDEAL ? 'はやい' : 'おそい' }[this.relQ], this.relQ); buzz(this.set, this.relQ === 'perfect' ? 25 : 10); }

  // ---------- 投球 ----------
  windup(plan) {
    this.skip = false; this.plan = plan; this.ph = 'wind'; this.t = 0; const P = this.w.figs.P, p = this.g.pitcher; P.play('pitch_' + (p.slot || 'over'), { force: true, fade: .12 }); this.trailOn = false; if (this.userBat()) this.w.figs.P.look = null;
    if (!this.userBat()) { const a = this.g.aiSteal(); if (a) this.stealOn = a; }
    this.ptsc = this.userBat() ? this.D.ts : this.userPit() ? .92 : .95;
  }
  release() {
    const g = this.g; if (this.userPit()) { this.plan.rel = this.relQ || 'bad'; if (!this.relQ) { this.callout('おそい', 'bad'); this.hold = null; this.r.thr.classList.remove('hit'); } this.plan.x = this.tx; this.plan.y = this.ty; }
    this.pitch = this.keep || g.throwPitch(this.plan); this.keep = null; this.ph = 'fly'; this.t = 0; this.w.trail.length = 0; this.landed = false; const h = this.w.figs.P.handWorld(true, this.w.tl.clone()); this.h0 = [h.x, h.y, h.z];
    if (!this.userBat()) { this.sw = g.aiSwing(this.pitch, g.bi === this.user ? 1 : this.D.ai); if (this.sw) this.sw.at = Math.max(.12, this.pitch.T + this.sw.dt - LEAD); if (g.buntSign) this.w.figs.B.play('bunt', { fade: .1 }); }
    this.snd.swing();
  }
  swing() {
    if (this.swung || this.ph !== 'fly') return; const pt = this.pitch, dt = (this.t + LEAD - pt.T - this.lag * this.D.ts) / this.D.win, k = this.D.assist, near = hypot(this.cx - pt.tgt[0], this.cy - pt.tgt[1]) < .42;
    this.sw = { mode: this.mode, dt, cx: near ? lerp(this.cx, pt.tgt[0], k) : this.cx, cy: near ? lerp(this.cy, pt.tgt[1], k) : this.cy, at: this.t, user: true, aim: this.aim }; this.doSwing(); if ((this.set.seenBat || 0) < 3) { this.set.seenBat = (this.set.seenBat || 0) + 1; this.app.saveSet(); } this.tip('');
  }
  doSwing() {
    const s = this.sw, g = this.g, pt = this.pitch, b = g.batter, f = this.w.figs.B; this.swung = true; const R = b.bats === 'R' ? 1 : -1, lx = clamp(-s.dt * 6, -.25, .35), lz = .82 + pt.tgt[0] * R;
    if (s.mode === 'bunt') f.play('bunt', { fade: .05 }); else { f.play('swing', { force: true, fade: .02, speed: SW, hit: [lx + .12, clamp(s.user ? s.cy : pt.tgt[1], .3, 1.25), clamp(lz, .55, 1.15)] }); this.snd.swing(); }
    this.res = g.contact(pt, s); this.cAt = Math.max(this.t + .02, pt.T + clamp(s.dt, -.035, .02)); if (this.res.miss) this.cAt = 1e9;
  }
  feedback() { // 打撃の手ごたえ
    if (!this.sw?.user) return; const s = this.sw, i = this.res.info, W = 1, tq = i.tq, pt = this.pitch, e = Math.abs(tq); const T = e < .3 ? 'ジャスト' : tq < 0 ? (e > 1 ? 'はやすぎ' : 'はやい') : (e > 1 ? 'おそすぎ' : 'おそい'), H = Math.abs(i.w) < .4 && Math.abs(i.u) < .5 ? '芯' : i.w > .4 ? 'ボールの下' : i.w < -.4 ? 'ボールの上' : i.u * (this.g.batter?.bats === 'R' ? 1 : -1) > 0 ? '先っぽ' : '根元';
    this.r.fb.innerHTML = `<div class="tb"><u style="left:${50 + clamp(tq / 1.9, -1, 1) * 48}%"></u></div><p><b>${T}</b><span>${H}</span></p>`; this.r.fb.className = 'fb in';
  }
  // ---------- 毎フレーム ----------
  update(raw) {
    if (!this.live) return; if (this.paused) { this.w.render(0, x => this.draw(x)); return; }
    let dt = Math.min(raw, .05) * (this.auto && this.o.control !== 'watch' ? 1.5 : this.fast ? 2 : 1); this.keysMove(raw);
    if (this.freeze > 0) { this.freeze -= raw; dt *= .04; }
    const w = this.w, g = this.g; let gdt = dt;
    switch (this.ph) {
      case 'intro': this.t += dt; w.camera('intro', { q: this.t / 4.2 }, true); if (this.t > .5 && this.skip || this.t > 4.4) { this.skip = false; this.r.card.className = 'card'; this.banner('プレイボール', '', 'info'); this.snd.ump('strike'); this.startPA(); } break;
      case 'hold': this.t += dt; if (this.t > this.wait || this.skip && this.t > .35) { const n = this.next; this.next = null; this.skip = false; n && n(); } break;
      case 'ff': this.stepFF(dt); break;
      case 'pre': this.t += dt; if (!this.userPit() && this.t > this.wait) this.windup(g.aiPitch()); break;
      case 'wind': {
        const k = this.userBat() ? lerp(1, this.D.ts, .5) : 1; gdt = dt * k; this.t += gdt; const h = w.figs.P.handWorld(true, w.v); if (this.t > .7) w.setBall(h.x, h.y, h.z, this.pv ? 2.2 : 1.5);
        if (this.stealOn && this.t > RELEASE_T - .55) this.moveSteal(gdt); if (this.hold && this.t > IDEAL + .13) { this.relQ = 'bad'; this.hold = null; this.r.thr.classList.remove('hit'); this.snd.gauge('bad'); this.callout('おそい', 'bad'); }
        if (this.t >= RELEASE_T) this.release(); break; }
      case 'fly': gdt = dt * this.ptsc; this.fly(gdt); break;
      case 'foulb': this.t += dt; { const b = this.fb0, q = this.t; w.setBall(b[0] + b[3] * q, Math.max(.04, b[1] + b[4] * q - 4.9 * q * q), b[2] + b[5] * q, 1.6); w.pushTrail('#fff', 6); } if (this.t > .95) this.afterCall(); break;
      case 'call': this.t += dt; if (this.t > (this.o1?.pa ? 1.5 : .85) || this.skip && this.t > .4) { this.skip = false; this.afterCall(); } break;
      case 'play': this.stepPlay(dt); break;
      case 'hr': this.stepHR(dt); break;
      case 'after': this.t += dt; if (this.play && !this.play.done) this.play.step(dt); if (this.t > this.wait || this.skip && this.t > .5) { this.skip = false; this.advance(this.o1); } break;
      case 'end': this.t += dt; if (this.t > 5 || this.skip && this.t > 1.4) { this.ph = 'done'; this.o.onEnd(g); return; } break;
    }
    if (!this.live) return; this.el.classList.toggle('inplay', this.ph === 'play' || this.ph === 'hr' || this.ph === 'after' && !!this.play); w.render(gdt, x => this.draw(x));
  }
  keysMove(dt) { const k = this.keys, x = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), y = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0); if (!x && !y) return; if (this.userPit()) { this.tx = clamp(this.tx - x * dt * .7, -.52, .52); this.ty = clamp(this.ty + y * dt * .7, .22, 1.35); } else { this.cx = clamp(this.cx + x * dt * .95, -.45, .45); this.cy = clamp(this.cy + y * dt * .95, .3, 1.35); } }
  moveSteal(dt) { this.stT = (this.stT || 0) + dt; this.g.onBase().forEach((p, i) => { if (!p || !this.stealOn[i]) return; const f = this.w.figs['R' + i], [x, z] = pathPoint((i + 1) * BASE_D + [2.6, 3.4, 2.2][i] + this.stT * 6.6), a = pathPoint((i + 1) * BASE_D), b = pathPoint((i + 2) * BASE_D); f.place(x, z, Math.atan2(b[0] - a[0], b[1] - a[1])); f.phase += dt * 16; f.play('run', { fade: .1 }); }); }
  fly(dt) {
    this.t += dt; const p = this.pitch, w = this.w, t = this.t, q = pitchPos(p, t); const k = smooth(t / .09); if (k < 1) for (let i = 0; i < 3; i++) q[i] = lerp(this.h0[i], q[i], k);
    if (this.stealOn) this.moveSteal(dt);
    if (this.sw && !this.swung && t >= this.sw.at) this.doSwing();
    const end = p.T * 1.06; if (t < Math.min(this.cAt || 1e9, end)) { w.setBall(q[0], Math.max(.04, q[1]), q[2], this.pv ? 2.2 : 1.5); w.pushTrail(p.t === 'FA' ? '#fff' : PITCHES[p.t].col, this.pv ? 7 : 11 * smooth(t / p.T)); }
    if (this.cAt && t >= this.cAt && !this.res.miss) { this.cAt = 0; return this.impact(q); }
    if (t >= end) { this.cAt = 0; this.catchBall(); }
  }
  catchBall() {
    const g = this.g, p = this.pitch, hard = clamp((p.kmh - 110) / 45, .3, 1); this.snd.mitt(hard); this.w.hideBall(); this.w.shake = .012 * hard; const [x, y] = this.w.proj(p.tgt[0], p.tgt[1], 0); this.w.burst(x, y, 8, { v: 90, l: .3, s: 3, g: 0 });
    this.mark(p); this.speed(p); const steal = this.stealOn; if (this.swung) this.feedback();
    const o = this.o1 = this.swung ? g.applyMiss(p) : g.applyTake(p); this.after1(o);
    if (steal && (!o.pa || o.call === 'k' && !o.half && !o.over)) { this.stealOn = null; this.stT = 0; const pl = g.mkPlay(null, steal); return this.startPlay(pl, null, true); }
    this.ph = 'call'; this.t = 0; this.stT = 0;
  }
  after1(o) {
    const c = o.call, g = this.g; this.hud();
    if (c === 'strike' || c === 'swing') { this.callout(c === 'swing' ? '空振り' : 'ストライク', 'st'); this.snd.ump('strike'); this.w.figs.U.play('strike', { force: true }); setTimeout(() => this.w.figs.U.play('ump'), 1000); if (g.s.strikes === 2) this.w.S.cheer(.35, 1.2); }
    else if (c === 'ball') this.callout('ボール', 'ba'); else if (c === 'foul') this.callout('ファウル', 'fo');
    else if (c === 'k') { const us = o.side === this.user; this.banner('三振', o.text, us ? 'bad' : 'k'); this.snd.ump('out'); this.snd.jingle('k'); this.snd.cheer(us ? .35 : .8, 1.4); this.w.S.cheer(us ? .3 : .8, 1.6); this.w.figs.U.play('strike', { force: true }); this.w.figs.B.play('sad', { fade: .4 }); this.say(o.text, true); if (!us) buzz(this.set, [20, 40, 30]); }
    else if (c === 'bb' || c === 'hbp') { this.banner(c === 'bb' ? 'フォアボール' : 'デッドボール', o.runs ? '押し出しで1点' : '', 'info'); this.say(o.text, true); if (o.runs) this.scored(o); }
  }
  speed(p) { const e = this.r.spd; e.innerHTML = `<b>${p.kmh}</b>km/h<span>${PITCHES[p.t].name}</span>`; e.className = 'spd'; void e.offsetWidth; e.className = 'spd in'; }
  mark(p) { this.marks.push({ x: p.tgt[0], y: p.tgt[1], c: PITCHES[p.t].col, n: this.marks.length + 1 }); this.hist.push(p.t); }
  impact(q) { // バットに当たった
    const g = this.g, r = this.res, p = this.pitch, i = r.info, [x, y] = this.w.proj(q[0], q[1], q[2]); this.mark(p); this.speed(p); this.feedback(); const us = g.bi === this.user;
    if (r.foulBack) { this.snd.hit(.1); this.w.burst(x, y, 8, { v: 200, l: .3 }); const o = this.o1 = g.applyFoul(p, this.sw.mode === 'bunt'); this.after1(o); this.fb0 = [q[0], q[1], q[2], (Math.random() - .5) * 9, 9 + Math.random() * 5, this.pv ? 6 : 9]; this.ph = 'foulb'; this.t = 0; this.stealOn = null; this.stT = 0; return; }
    const ev = i.ev, pow = clamp((ev - 80) / 85), hr = r.path.hr; this.snd.hit(i.perfect ? 1 : pow * .8); this.freeze = i.bunt ? 0 : i.perfect || hr ? .17 : .05 + pow * .04; this.w.shake = i.bunt ? 0 : .03 + pow * .07; const cols = i.perfect || hr ? ['#ffd21f', '#ff6a2b', '#fff'] : ['#fff', '#ffe9b0'];
    this.w.ring(x, y, { s: 60 + pow * 130, c: cols[0], l: .35 }); this.w.burst(x, y, 10 + pow * 26, { v: 180 + pow * 420, c: cols, l: .5, g: 100, s: 3 + pow * 3 }); if (i.perfect && this.sw.user) { this.callout('ジャストミート', 'perfect'); buzz(this.set, 45); } else if (this.sw.user) buzz(this.set, 15);
    g.after(p); this.w.trail.length = 0; this.hot = i.perfect || hr; const pl = g.mkPlay(r, this.stealOn, { userDive: !us }); this.stealOn = null; this.stT = 0; this.startPlay(pl, r); if (pow > .6 && i.la > 8 || hr) { this.w.S.cheer(.75, 2); this.snd.cheer(.75, 2); }
  }
  // ---------- 打球処理 ----------
  startPlay(pl, hit, steal) {
    this.play = pl; this.hit = hit; this.ph = 'play'; this.t = 0; this.isSteal = steal; this.chance = null; this.ei = 0; for (const k of ['C', 'U', 'CF']) this.w.figs[k].root.visible = this.pv || !!steal; this.w.figs.U.place(-2.6, 3.4, Math.PI * .85);
    const P = this.w.figs.P; if (P.clip.startsWith('pitch')) { P.play('wait', { fade: .3 }); }
    const def = this.g.fi === this.user && !this.auto && this.mine, off = this.g.bi === this.user && !this.auto && this.mine; this.uDef = def; this.show(def ? 'cf' : off && pl.r.some(r => r.from) || off ? 'cr' : null); this.camK = 0; if (steal) this.w.camera('field', { x: 0, y: 0, z: -24 }, true); this.r.spd.classList.add('mv');
  }
  stepPlay(dt) {
    const p = this.play, w = this.w; this.t += dt; let k = 1;
    if (this.chance && !this.chance.res) { const d = this.chance.at - p.t; if (d < .55 && d > -.02) { k = .28; this.r.tap.classList.add('on'); } if (d <= -.02) { this.chance.res = 'none'; this.r.tap.classList.remove('on'); } }
    if (!p.done) p.step(dt * k); const b = p.ball; w.syncPlay(p, dt * k); w.pushTrail(this.hot ? (this.t * 20 % 2 < 1 ? '#ffb02e' : '#ff5a2b') : '#ffffff', this.hot ? 9 : 5);
    const hr = this.hit?.path.hr, late = this.t > .18; if (late && !this.isSteal) { if (!this.camK) { this.camK = 1; for (const k of ['C', 'U', 'CF']) w.figs[k].root.visible = true; w.camera(hr ? 'hr' : 'field', b, true); } else w.camera(hr ? 'hr' : 'field', b, false, 5); }
    while (this.ei < p.ev.length) this.playEv(p.ev[this.ei++]);
    if (p.done) this.endPlay();
  }
  playEv(e) {
    const s = this.snd, w = this.w, us = this.g.bi === this.user;
    if (e.type === 'bounce' && e.n < 3) { s.bounce(.25 / (e.n + 1)); w.dust(e.x, e.z, 5); }
    else if (e.type === 'wall') { s.wall(); w.shake = .05; w.S.cheer(.8, 1.5); s.cheer(.7, 1.5); }
    else if (e.type === 'field' || e.type === 'flycatch' || e.type === 'receive') s.mitt(e.type === 'receive' ? .8 : .5);
    else if (e.type === 'throw') { s.swing(); if (e.speed > 143 && e.base > 1) this.say(`${POS_FULL[e.f.pos]}${e.f.player.name}、強肩！`); }
    else if (e.type === 'dive') { w.dust(e.f.x, e.f.z, 14); if (e.ok) { this.callout('ファインプレー', 'perfect'); w.S.cheer(.95, 2); s.cheer(.95, 2); this.fine = e.f; } }
    else if (e.type === 'error') { this.callout('エラー', 'bad'); this.say(POS_FULL[e.f.pos] + (e.wild ? 'の悪送球！' : 'がはじいた！'), true); }
    else if (e.type === 'out' && e.how !== 'fly') { this.callout('アウト', 'st'); s.ump('out'); w.dust(...BASES[e.B % 4], 9); }
    else if (e.type === 'safe' && e.close) { this.callout('セーフ', 'ba'); w.dust(...BASES[e.B % 4], 9); }
    else if (e.type === 'score') { const n = this.play.runs.length; this.callout(n > 1 ? n + '点目！' : 'ホームイン', us ? 'perfect' : 'fo'); s.cheer(.8, 1.6); w.S.cheer(.9, 2); if (us) s.ui(2); }
    else if (e.type === 'chance' && this.uDef && !e.f.down) { this.chance = { at: e.at, f: e.f, fly: e.fly }; }
  }
  diveTap() { const p = this.play, c = this.chance, d = c.at - p.t; if (d > .55) return; c.res = 'tap'; const ok = Math.abs(d - .02) < .05 + c.f.player.bat.fld * .0007; p.diveRes = ok ? true : null; if (p.dive && !ok) p.dive.ok = false; this.r.tap.classList.remove('on'); this.snd.gauge(ok ? 'perfect' : 'bad'); buzz(this.set, 20); }
  endPlay() {
    const g = this.g, p = this.play, b = g.batter; this.chance = null; this.r.tap.classList.remove('on'); this.show(null);
    if (p.dead === 'FOUL') { const o = g.applyPlay(p, this.hit) || {}; this.o1 = o; if (o.pa) this.after1(o); else if (o.call) this.after1(o); this.ph = 'after'; this.t = 0; this.wait = .55; return; }
    if (p.dead === 'HR') { this.ph = 'hr'; this.t = 0; this.hrS = 0; this.hrB = p.t; this.o1 = g.applyPlay(p, this.hit); const us = this.o1.side === this.user, gs = this.o1.runs === 4; this.banner(gs ? '満塁ホームラン' : 'ホームラン', `${this.hit.carry}m　${this.hit.info.ev}km/h`, us || this.user < 0 ? 'hr' : 'bad'); this.say(`${b.name}、${this.o1.text}！`, `入った！${b.name}、${this.o1.text}！`); this.snd.cheer(1, 5); this.w.S.cheer(1, 6); this.snd.jingle('hr'); if (us) buzz(this.set, [40, 60, 40, 60, 120]); this.w.S.drawBoard(null, 'HOME RUN'); return; }
    const o = this.o1 = g.applyPlay(p, this.hit), us = (o.side ?? g.bi) === this.user; this.ph = 'after'; this.t = 0; this.wait = 1.55; this.hud();
    if (o.call === 'steal') { this.banner(o.text, '', o.good === us ? 'good' : 'bad'); this.say(o.text, true); this.wait = 1.1; if (o.half || o.over) this.wait = 1.6; return; }
    if (this.isSteal) return; const T = o.type, dist = this.hit?.info; let t = { '1B': 'ヒット', '2B': 'ツーベース', '3B': 'スリーベース', E: 'エラー', FC: o.res.outs ? 'アウト' : '野選', GO: 'アウト', FO: 'アウト' }[T]; if (o.res.dp) t = 'ダブルプレー'; if (o.sac) t = '送りバント'; if (o.res.sf) t = '犠牲フライ'; if (o.runs && o.hitN) t = o.runs > 1 ? `${o.runs}点タイムリー` : 'タイムリー';
    this.banner(t, o.text, o.good === us || this.user < 0 ? 'good' : 'bad'); this.say(`${b.name}、${o.text}`, true); if (o.hitN) { this.snd.jingle('hit'); this.snd.cheer(us ? .8 : .45, 1.6); } if (o.runs) this.scored(o); if (this.fine) this.fine = null; if (o.res.dp) this.snd.cheer(.8, 1.6);
  }
  scored(o) { this.w.S.cheer(1, 2.6); const i = o.side; const e = this.r.t[i]; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (this.g.bi === this.user || i === this.user) this.w.confetti([this.g.s.sides[i].team.c1, '#fff', '#ffd21f']); }
  stepHR(dt) { // 本塁打の演出: スタンドイン → ダイヤモンド一周
    const w = this.w, h = this.hit, p = h.path; this.t += dt; const us = this.o1.side === this.user || this.user < 0; const T0 = p.stopped * p.dt - this.hrB + .55;
    if (this.t < T0) { const b = {}; pathAt(p, this.hrB + this.t, b); w.setBall(b.x, b.y, b.z, 3.2); w.pushTrail('#ffb02e', 9); w.camera('hr', b, false, 4); }
    else {
      const f = w.figs.B, t = this.t - T0; if (!this.hrS) { this.hrS = 1; w.hideBall(); f.bat.visible = false; f.setMirror(false); f.key = ''; f.dress({ ...f.o, mood: 'joy' }); f.root.visible = true; if (us) { w.confetti([this.g.s.sides[this.o1.side].team.c1, '#fff', '#ffd21f', '#ff5a7a']); } this.hud(); }
      const s = 1.35 * BASE_D + t * 5.6, [x, z] = pathPoint(s), n = pathPoint(s + 1), dx = n[0] - x, dz = n[1] - z; f.place(x, z, Math.atan2(dx, dz)); f.phase += dt * 11; f.runK = .75; f.play(t > 1.1 && t < 1.75 ? 'joy' : 'run', { fade: .12 }); w.camera('hero', { x, z, dx: dx * .85 - dz * .35, dz: dz * .85 + dx * .35, d: w.port ? 5.6 : 6.4, h: 1.25, ly: 1.3 }, this.hrS === 1, 12); this.hrS = 2; w.S.focus(x, z, 10);
      if (Math.random() < dt * 3.4) { w.firework(w.W * (.12 + Math.random() * .76), w.H * (.08 + Math.random() * .32), ['#ffd21f', '#ff5a7a', '#5ad1ff', '#8dff7a'][Math.floor(Math.random() * 4)]); }
    }
    if (this.t > T0 + 3.4 || this.skip && this.t > 1.2) { this.skip = false; w.figs.B.key = ''; if (this.o1.runs) this.scored(this.o1); this.advance(this.o1); }
  }
  afterCall() { const o = this.o1; if (o?.pa || o?.half || o?.over) return this.advance(o); this.view(false); this.enterPre(); }
  advance(o) {
    this.o.onPA?.(this.g, o);
    if (this.g.s.over || o?.over) return this.finish(); this.tired = false;
    if (o?.half) return this.change(); if (!o || (!o.pa && o.call !== 'steal') ) { this.view(true); return this.enterPre(); } if (o.call === 'steal' && !this.paDone(o)) { this.view(true); return this.enterPre(); } this.startPA();
  }
  paDone() { return this.g.s.balls + this.g.s.strikes === 0; }
  change() {
    const s = this.g.s; if (this.o.judge) return this.finish(); this.o.onProgress?.(this.g); if (this.o.control === 'highlight' || this.o.control === 'batter' || this.o.control === 'pitcher') return this.startPA();
    this.ph = 'hold'; this.t = 0; this.wait = 2.6; this.next = () => { this.r.card.className = 'card'; this.startPA(); }; this.show(null); this.el.classList.add('quiet'); this.w.hideBall(); this.w.camera('menu', {}, true); this.snd.stop(); this.hud(); this.r.fb.className = 'fb'; this.r.card.innerHTML = `<h3>${s.inning}回${s.top ? '表' : '裏'}　${esc(s.sides[this.g.bi].team.city)}の攻撃</h3>` + this.lineScore() + `<p class="nx">${[0, 1, 2].map(i => { const o = this.g.off.order[(this.g.off.bat + i) % 9]; return `<span>${(this.g.off.bat + i) % 9 + 1} ${esc(this.g.off.team.players[o.pid].name)}</span>`; }).join('')}</p>`; this.r.card.className = 'card on';
  }
  lineScore() { return lineScore(this.g.s); }
  // ---------- 早送り(自分の出番以外) ----------
  startFF() { this.ph = 'ff'; this.t = 0; this.ffT = 0; this.show(null); this.skip = false; this.el.classList.add('quiet'); this.r.feed.classList.add('on'); if (!this.ffN) this.r.feed.innerHTML = ''; this.ffN = 1; this.w.hideAll(); this.vside = -1; this.w.camera('menu', {}, true); this.snd.stop(); this.hud(); this.r.card.className = 'card'; this.r.fb.className = 'fb'; }
  stepFF(dt) {
    this.ffT -= dt; if (this.ffT > 0 && !this.skip) return; const g = this.g, was = `${g.s.inning}回${g.s.top ? '表' : '裏'}`; const o = g.autoPA(); this.ffT = this.skip ? .03 : o.runs ? .85 : .24;
    const li = document.createElement('li'); li.innerHTML = `<i>${was}</i><span></span>${o.runs ? `<b>${g.s.R[0]}-${g.s.R[1]}</b>` : ''}`; li.querySelector('span').textContent = o.line || o.text || ''; const bi = o.side ?? 0; li.style.setProperty('--c', g.s.sides[bi].team.c1); if (o.runs) { li.className = 'run'; this.w.S.cheer(.8, 1); if (!this.skip) this.snd.cheer(.6, .8); } this.r.feed.append(li); while (this.r.feed.children.length > 9) this.r.feed.firstChild.remove(); this.hud();
    if (g.s.over) { this.r.feed.classList.remove('on'); return this.finish(); } g.manage(); this.mine = this.isMine(); if (this.mine) { this.skip = false; this.ph = 'hold'; this.t = 0; this.wait = .55; this.next = () => { this.banner(this.o.control === 'highlight' ? (g.bi === this.user ? 'チャンス' : 'ピンチ') : '出番だ', this.situation(), 'info'); this.snd.ui(2); this.startPA(); }; }
  }
  // ---------- 試合終了 ----------
  finish() {
    const s = this.g.s; if (this.ph === 'end' || this.ph === 'done') return; this.ph = 'end'; this.t = 0; this.el.classList.remove('pv'); this.skip = false; this.show(null); this.r.feed.classList.remove('on'); this.r.card.className = 'card'; this.el.classList.add('quiet'); this.hud(); this.w.hideBall(); this.w.trail.length = 0; this.snd.stop(); for (const k of ['call', 'spd', 'fb']) this.r[k].className = k; const J = this.o.judge?.(this.g), wi = J ? (J.st ? this.user : 1 - this.user) : s.winner, us = wi === this.user, wo = !J && s.walkoff;
    if (J && !s.over) { s.line[s.top ? 0 : 1].pop(); s.over = true; } const sc = `${s.sides[0].team.abbr} ${s.R[0]} - ${s.R[1]} ${s.sides[1].team.abbr}`; this.banner(J ? (J.st ? '★'.repeat(J.st) : '挑戦失敗') : wo ? (us || this.user < 0 ? 'サヨナラ勝ち' : 'サヨナラ負け') : us ? '勝利！' : 'ゲームセット', J ? J.line : sc, us ? 'hr' : 'info low'); this.say(J ? (J.st ? '挑戦成功' : '挑戦失敗') : wo ? `サヨナラ！　${wo}` : '試合終了', true); this.snd.jingle(us || this.user < 0 ? 'win' : 'lose'); this.snd.cheer(us ? 1 : .5, 4); this.w.S.cheer(us ? 1 : .4, 5);
    const T = s.sides[wi < 0 ? 0 : wi], ps = [T.pit, ...T.order.map(o => o.pid)], w = this.w; w.hideAll(); [...'P C'.split(' '), '1B', '2B', '3B', 'SS', 'LF', 'CF'].forEach((k, i) => { const f = w.fig(k, 'field'); f.setMirror(false); f.key = ''; f.dress({ player: T.team.players[ps[i]], team: T.team, home: wi === 1, mood: wi < 0 ? 'normal' : 'joy' }); const q = [[0, 0], [-1, .5], [1, .5], [-.5, 1.6], [.5, 1.6], [-1.5, 2], [1.5, 2], [0, 2.7]][i]; f.place(q[0] * (w.port ? .98 : 1.35), -16 - q[1], -q[0] * .12); f.play(wi < 0 ? 'stand' : 'joy', { force: true, at: i * .13, fade: 0 }); });
    w.camera('hero', { x: 0, z: -17, dx: 0, dz: 1, d: w.port ? 9.6 : 9, h: 1.9, ly: w.port ? .75 : 1.4 }, true); w.S.focus(0, -17, 9); if (us) w.confetti([T.team.c1, '#fff', '#ffd21f']);
  }
  pause() { if (this.ph === 'end' || this.ph === 'done' || this.paused) return; this.paused = true; this.snd.ui(1); this.app.pauseMenu(this); }
  resume() { this.paused = false; this.D = DIFF[this.g.s.diff]; this.dirty = true; this.cards(); if (this.ph === 'pre' || this.ph === 'wind' && this.userPit()) { this.hold = null; this.r.thr.classList.remove('hit'); this.view(true); this.enterPre(); }
    else if (this.userBat() && !this.swung && (this.ph === 'wind' || this.ph === 'fly')) { if (this.ph === 'fly') this.keep = this.pitch; this.drag = null; this.w.hideBall(); this.windup(this.plan); } } // 停止中に来ていた球は投球動作から見せ直す

  // ---------- 2Dオーバーレイ ----------
  draw(x) {
    const w = this.w, ph = this.ph; if (ph === 'play' || ph === 'after' && this.play && !this.isHRcam) this.radar(x); if (ph !== 'pre' && ph !== 'wind' && ph !== 'fly' && ph !== 'call' && ph !== 'foulb') return;
    const Z = ZONE, P = (a, b) => w.proj(a, b, 0), a = P(-Z.hw, Z.hi), b = P(Z.hw, Z.lo), l = Math.min(a[0], b[0]), r = Math.max(a[0], b[0]), t = a[1], h = b[1] - a[1], W = r - l; x.lineJoin = 'round';
    x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(l, t, W, h); x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1; for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(l + W * i / 3, t); x.lineTo(l + W * i / 3, t + h); x.moveTo(l, t + h * i / 3); x.lineTo(r, t + h * i / 3); x.stroke(); } x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.strokeRect(l, t, W, h);
    const M = w.pxPerM(); for (const m of this.marks) { const q = P(m.x, m.y), now = m === this.marks.at(-1) && (ph === 'call' || ph === 'foulb'); x.globalAlpha = now ? 1 : .42; x.fillStyle = m.c; x.beginPath(); x.arc(q[0], q[1], .040 * M * (now ? 1.25 : 1), 0, 7); x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#10151f'; x.font = `800 ${Math.max(9, .052 * M)}px "Zen Maru Gothic",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m.n, q[0], q[1] + .5); } x.globalAlpha = 1;
    const p = this.pitch;
    if (this.userBat() && ph !== 'call' && ph !== 'foulb') { // ミートカーソルと到達点
      if (p && ph === 'fly' && t < 1e9) { const s = this.t / p.T, m0 = this.D.mark; if (s > m0) { const q = P(...p.tgt), k = clamp((s - m0) / (1 - m0)), R = .05 * M; x.globalAlpha = clamp(k * 3); const rr = R * (1 + Math.max(0, (p.T - LEAD + .016 * this.D.ts - this.t) / (p.T * (1 - Math.min(m0, .9)))) * 2.6); // 輪が重なる瞬間 = 離せば芯に当たる瞬間
        for (const [c, lw] of [['#141d33', 7], ['#ffd21f', 3.5]]) { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); x.arc(q[0], q[1], rr, 0, 7); x.stroke(); } x.fillStyle = '#ffd21f'; x.strokeStyle = '#141d33'; x.lineWidth = 2; x.beginPath(); x.arc(q[0], q[1], R * .42, 0, 7); x.fill(); x.stroke(); x.globalAlpha = 1; } }
      const c = this.g.cursor(this.mode, undefined, true, p && ph === 'fly' && this.t > p.T * .3 ? this.g.aimK(this.aim, p) : 1), q = P(this.cx, this.cy), col = this.mode === 'power' ? '#ff5a3c' : this.mode === 'bunt' ? '#6fe08a' : '#35c6ff'; x.save(); x.translate(q[0], q[1]); x.globalAlpha = this.swung ? .55 : 1; x.fillStyle = col + '3d'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.ellipse(0, 0, c.rx * M, c.ry * M, 0, 0, 7); x.fill(); x.stroke(); x.strokeStyle = col; x.lineWidth = 2.6; x.stroke(); x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, c.rx * M * .3, c.ry * M * .3, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.stroke(); x.restore();
    }
    if (this.userPit() && (ph === 'pre' || ph === 'wind' || ph === 'fly')) { // 狙いと変化の予告、リリースの輪
      const T = PITCHES[this.ptype], pi = this.g.pitcher, lv = (pi.pit.pitches.find(q => q.t === this.ptype) || { lv: 3 }).lv, m = pi.throws === 'R' ? 1 : -1, k = this.ptype === 'FA' ? 1 : .55 + lv * .12, q = P(this.tx, this.ty), o = P(this.tx - T.br[0] * m * k, this.ty - T.br[1] * k), R = .058 * M;
      x.lineCap = 'round'; x.strokeStyle = T.col; x.lineWidth = 4; x.setLineDash([2, 8]); x.beginPath(); x.moveTo(o[0], o[1]); x.quadraticCurveTo(lerp(o[0], q[0], .3), lerp(o[1], q[1], .15), q[0], q[1]); x.stroke(); x.setLineDash([]); x.fillStyle = T.col; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(q[0], q[1], R, 0, 7); x.fill(); x.stroke();
      if (ph === 'wind' && !this.relQ) { const s = this.t / IDEAL, rr = R * (1 + Math.max(0, 1 - s) * 4.2) * (s > 1 ? Math.max(.4, 1 - (s - 1) * 4) : 1); x.strokeStyle = Math.abs(this.t - IDEAL) < .05 ? '#ffe14a' : '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(q[0], q[1], rr + 3, 0, 7); x.stroke(); }
    }
  }
  radar(x) {
    const p = this.play, w = this.w, S = Math.min(118, w.W * .29), X = w.W - S - 12, Y = (w.port ? 70 : 62) + (this.app.safeTop || 0), st = this.g.st, k = S / (st.center * 1.12), ox = X + S / 2, oy = Y + S * .95, P = (a, b) => [ox + a * k, oy + b * k]; x.save(); x.globalAlpha = .9; x.fillStyle = '#1f5a34'; x.beginPath(); x.moveTo(ox, oy); for (let i = -45; i <= 45; i += 5) { const a = i * RAD, r = (st.line + (st.center - st.line) * Math.cos(2 * a)) * k; x.lineTo(ox + Math.sin(a) * r, oy - Math.cos(a) * r); } x.closePath(); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = '#b87a48'; x.beginPath(); BASES.slice(0, 4).forEach((b, i) => { const q = P(b[0] * 1.18, b[1] * 1.12); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); x.fill(); x.fillStyle = '#fff'; for (const b of BASES.slice(0, 4)) { const q = P(...b); x.fillRect(q[0] - 2, q[1] - 2, 4, 4); }
    x.globalAlpha = 1; for (const f of p.f) { const q = P(f.x, f.z); x.fillStyle = this.g.s.sides[1 - (this.o1?.side ?? this.g.bi)]?.team.c1 || '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 1; x.beginPath(); x.arc(q[0], q[1], 3.1, 0, 7); x.fill(); x.stroke(); } for (const r of p.r) if (!r.out && !r.scored) { const q = P(...pathPoint(r.s)); x.fillStyle = '#ffe14a'; x.strokeStyle = '#10151f'; x.beginPath(); x.arc(q[0], q[1], 4, 0, 7); x.fill(); x.stroke(); } const b = P(p.ball.x, p.ball.z); x.fillStyle = '#fff'; x.strokeStyle = '#e0242f'; x.lineWidth = 2; x.beginPath(); x.arc(b[0], b[1], 3.4, 0, 7); x.fill(); x.stroke(); x.restore();
    if (this.chance && !this.chance.res) { const d = this.chance.at - p.t; if (d < .55) { const b = p.ball, q = w.proj(b.x, b.y, b.z); x.strokeStyle = '#ffe14a'; x.lineWidth = 5; x.beginPath(); x.arc(q[0], q[1], 24 + Math.max(0, d) * 190, 0, 7); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(q[0], q[1], 26, 0, 7); x.stroke(); } }
  }
}
export function lineScore(s) {
  const n = Math.max(s.innings, s.inning), c = Array.from({ length: n }, (_, i) => i); return `<div class="ls"><table><thead><tr><th></th>${c.map(i => `<th>${i + 1}</th>`).join('')}<th>計</th><th>安</th><th>失</th></tr></thead><tbody>${[0, 1].map(j => `<tr><th>${esc(s.sides[j].team.abbr)}</th>${c.map(i => { const v = s.line[j][i]; const now = s.inning - 1 === i && (j === 0) === s.top && !s.over; return `<td class="${now ? 'now' : v ? 'has' : ''}">${v ?? (s.over && !s.chal && i === s.inning - 1 && j === 1 ? '×' : '')}</td>`; }).join('')}<td class="r">${s.R[j]}</td><td>${s.H[j]}</td><td>${s.E[j]}</td></tr>`).join('')}</tbody></table></div>`;
}
