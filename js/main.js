// アプリ本体: 画面の切り替え、セーブ、各モードの入口
import { World } from './render/view.js';
import { drawFace } from './render/figure.js';
import { Sound } from './audio.js';
import { Match, DIFF, lineScore } from './match.js';
import { Derby, derbyGame } from './derby.js';
import * as X from './challenge.js';
import { Campus } from './campus.js';
import { sane, when as whenC } from './core/campus.js';
import { Game } from './core/game.js';
import * as S from './core/season.js';
import * as C from './core/career.js';
import { TEAMS, STADIUMS, SKILLS, PITCHES, BAT_KEYS, POS_NAME, POS_FULL, rank, overall, makeLeague, makeFace, teamName } from './core/data.js';
import { RNG, clamp, fmtAvg, fmtERA, fmtIP, wait } from './core/util.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'kattobase.v1', SUS = 'kattobase.suspend';
const BACK = '<button class="back" data-a="back" aria-label="もどる"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l-8 8 8 8"/></svg></button>';
const onC = hex => { const c = parseInt(hex.slice(1), 16); return ((c >> 16) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11) > 160 ? '#141d33' : '#fff'; };
const nowTime = () => { const h = new Date().getHours(); return h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night'; };
const seg = (name, opts, v) => `<div class="segc" data-seg="${name}">${opts.map(([k, l]) => `<button data-v="${k}" class="${String(k) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;

class App {
  constructor() {
    this.ui = $('#ui'); this.d = this.load(); this.set = this.d.set; this.sound = new Sound(this.set); this.world = new World($('#gl'), $('#fx'), this.set); this.faces = {}; this.stack = []; this.campus = new Campus(this);
    this.safeTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0; this.world.safeTop = this.safeTop;
    this.ui.addEventListener('click', e => this.click(e)); for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { this.arm(); this.sound.init(); if (!this.match && !this.sound.cur && this.set.bgm > 0 && this.booted) this.sound.bgm(); }, { passive: true, capture: true }); // iOSはpointerdownだけでは音が始まらない
    try { history.replaceState({ app: 0 }, ''); } catch { } addEventListener('popstate', () => this.onBack());
    let last = performance.now(); const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000); last = t; if (document.hidden) return; if (this.match) this.match.update(dt); else if (!this.cover) this.world.render(dt, this.careerDraw); this.watch(dt); }; requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.match && !this.match.paused && this.match.ph !== 'end') this.match.pause(); });
  }
  // --- 端末の「戻る」 ---
  arm() { try { if (history.state?.app !== 1) history.pushState({ app: 1 }, ''); } catch { } }
  onBack() {
    if (this.match) { if (!this.match.paused) this.match.pause(); this.arm(); }
    else if (this.mod) { if ($('[data-a=unmodal]', this.mod)) this.unmodal(); this.arm(); }
    else if (this.cur && !this.cur.classList.contains('home')) { this.back ? this.back() : this.home(); this.arm(); }
  }
  // --- 保存 ---
  load() {
    const def = { v: 1, set: { diff: 'normal', se: .8, bgm: .6, voice: false, vibe: true, quality: 'auto', lag: 0 }, stars: 0, chal: null, team: 'sky', ex: { opp: 'volcano', inn: 3, ctl: 'full', time: 'auto' }, season: null, career: null, campus: null, album: null, made: [], orders: {}, rec: { derby: 0, dhr: 0, far: 0, w: 0, l: 0, t: 0, champ: 0, hr: 0 }, hist: [] };
    let raw = null; try { raw = localStorage.getItem(KEY); const j = JSON.parse(raw, (k, v) => typeof v === 'string' ? v.replace(/[<>"'&]/g, '') : v); if (j && j.v === 1) return this.clean({ ...def, ...j, set: { ...def.set, ...j.set }, ex: { ...def.ex, ...j.ex }, rec: { ...def.rec, ...j.rec } }, def); } catch { }
    if (raw) try { localStorage.setItem(KEY + '.bak', raw); } catch { } return def;
  }
  clean(d, def) { // 形の合わない部分だけ捨てる。全体は消さない
    const ok = id => TEAMS.some(t => t.id === id), A = Array.isArray; for (const g of ['set', 'rec', 'ex']) for (const k in def[g]) if (typeof def[g][k] === 'number' && !Number.isFinite(d[g][k] = +d[g][k])) d[g][k] = def[g][k];
    if (!ok(d.team)) d.team = def.team; if (!ok(d.ex.opp)) d.ex.opp = def.ex.opp; if (!DIFF[d.set.diff]) d.set.diff = 'normal'; if (!A(d.hist)) d.hist = []; if (!Number.isFinite(d.stars)) d.stars = 0; if (d.chal && !A(d.chal.st)) d.chal = null;
    d.made = A(d.made) ? d.made.filter(p => p && p.id && p.name && ok(p.club) && p.bat && p.face && A(p.skills) && POS_NAME[p.pos] && (p.pos !== 'P' || A(p.pit?.pitches))) : [];
    for (const k in d.orders) if (!ok(k) || !A(d.orders[k]?.order)) delete d.orders[k];
    if (d.season && !(ok(d.season.team) && d.season.table && A(d.season.days) && d.season.bs && d.season.ps && A(d.season.log))) d.season = null;
    if (d.career && !(d.career.hero?.bat && d.career.hero.face && d.career.bond && Number.isFinite(d.career.t))) d.career = null;
    if (d.campus && !sane(d.campus)) d.campus = null; if (!d.album || typeof d.album !== 'object' || A(d.album)) d.album = null; return d;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { } }
  saveSet() { this.save(); this.sound.vol(); }
  suspend(m) { try { if (m) localStorage.setItem(SUS, JSON.stringify(m)); else localStorage.removeItem(SUS); } catch { } }
  suspended() { try { return JSON.parse(localStorage.getItem(SUS)); } catch { return null; } }
  watch(dt) { // 端末が重そうなら画質を自動で下げる。下げても速くならなければ(省電力の30fps固定など)元に戻す
    const w = this.world; if (this.set.quality !== 'auto' || !this.match || this.match.paused) { this.fN = this.fT = 0; return; }
    this.fN++; this.fT += dt; if (this.fT < 4) return; const fps = this.fN / this.fT; this.fN = this.fT = 0;
    if (this.tryF) { if (fps < this.tryF * 1.15) { w.cap = this.oldCap; this.capped = true; w.resize(); } this.tryF = 0; return; }
    if (fps < 36 && !this.capped && w.dpr > 1) { this.oldCap = w.cap; this.tryF = fps; w.cap = w.dpr > 1.5 ? 1.5 : 1; w.resize(); }
  }
  // --- 球団(育成選手とオーダー変更を反映) ---
  teams() {
    const L = makeLeague(); for (const p of this.d.made) { const t = L.find(x => x.id === p.club); if (!t) continue; t.players[p.id] = p; if (p.pos === 'P') { t.sp = [p.id, ...t.sp.slice(0, 3)]; } else { const i = t.order.findIndex(o => o.pos === p.pos); t.bench.push(t.order[i].pid); t.order[i] = { pid: p.id, pos: p.pos }; } }
    for (const t of L) { const o = this.d.orders[t.id]; if (!o) continue; const all = [...t.order.map(x => x.pid), ...t.bench], ok = o.order.every(x => all.includes(x.pid)) && o.order.length === 9; if (ok) { const use = new Set(o.order.map(x => x.pid)); t.order = o.order.map(x => ({ ...x })); t.bench = all.filter(x => !use.has(x)); } } return L;
  }
  face(p, cap) { // 名鑑・会話用の顔アイコン
    const f = p.face, k = JSON.stringify(f) + cap; if (this.faces[k]) return this.faces[k]; const c = document.createElement('canvas'); c.width = c.height = 144; const x = c.getContext('2d'); x.translate(72, 80); x.fillStyle = f.hair; x.beginPath(); x.arc(0, -4, 60, 0, 7); x.fill(); x.fillStyle = f.skin; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 55, 8, 11, 0, 7); x.fill(); } x.save(); x.beginPath(); x.ellipse(0, 4, 54, 55, 0, 0, 7); x.clip(); x.translate(-56, -52); drawFace(x, f, 'normal', 112); x.restore(); x.lineWidth = 0; x.fillStyle = cap || f.hair;
    x.beginPath(); x.arc(0, -8, 60, Math.PI * 1.03, Math.PI * 1.97); x.closePath(); x.fill(); if (cap) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, -14, 60, 9, 0, 0, Math.PI); x.fill(); } else { x.beginPath(); x.moveTo(-56, -14); x.quadraticCurveTo(-20, 6, -8, -16); x.quadraticCurveTo(20, 8, 56, -14); x.fill(); } return this.faces[k] = c.toDataURL(); }
  fc(p, cap) { return `<span class="fc" style="background-image:url(${this.face(p, cap)})"></span>`; }

  // --- 画面の土台 ---
  open(html, cls = '') { this.close(); const e = document.createElement('section'); e.className = cls; e.innerHTML = html; this.ui.append(e); this.cur = e; this.cover = cls === 'scr'; return e; }
  close() { this.cur?.remove(); this.cur = null; this.cover = false; }
  sheet(title, body, foot = '') { return this.open(`<header>${BACK}<h2>${title}</h2></header><div class="body">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`, 'scr'); }
  modal(html) { this.mod?.remove(); const e = this.mod = document.createElement('div'); e.className = 'modal'; e.innerHTML = `<div>${html}</div>`; this.ui.append(e); return e; }
  unmodal() { this.mod?.remove(); this.mod = null; }
  click(e) {
    const s = e.target.closest('[data-seg] button'); if (s) { const g = s.parentElement; $$('button', g).forEach(b => b.classList.toggle('on', b === s)); this.sound.ui(0); this.onSeg?.(g.dataset.seg, s.dataset.v); return; }
    const b = e.target.closest('[data-a]'); if (!b) return; const [a, ...r] = b.dataset.a.split(':'); this.sound.ui(a === 'back' ? 1 : 0); if (a === 'back') return this.back ? this.back() : this.home(); this[a]?.(...r, b);
  }

  cp(m, ...r) { r.pop(); this.campus[m](...r); } // 大学編の画面へ渡す
  road() { this.campus.road(); }
  // ---------- ホーム ----------
  home() {
    this.match = null; this.careerDraw = null; this.back = null; this.onSeg = null; this.unmodal(); const su = this.suspended(), T = this.teams(), me = T.find(t => t.id === this.d.team), w = this.world, se = this.d.season, ca = this.d.career, cu = this.d.campus; this.campus.stop();
    w.stadium(STADIUMS[me.stadium], { time: nowTime(), home: me, away: T.find(t => t.id !== me.id) }); w.hideAll(); const p = me.players[me.order[3].pid], f = w.fig('B', 'bat'); f.setMirror(false); f.key = ''; f.dress({ player: p, team: me, home: true }); f.bat.visible = true; f.root.position.set(-.82, 0, .12); f.root.rotation.y = Math.PI / 2; f.play('stance', { force: true, fade: 0 }); w.camera('title', {}, true); w.S.focus(0, 0, 6); clearInterval(this.hs); this.hs = setInterval(() => { if (this.cur?.classList.contains('home')) { f.play('swing', { force: true, fade: .05, hit: [.2, .85, .85], speed: .9 }); setTimeout(() => f.clip === 'swing' && this.cur?.classList.contains('home') && f.play('stance', { fade: .4 }), 1500); } }, 4600); if (this.sound.c && this.set.bgm > 0) this.sound.bgm(); this.sound.crowd(.08);
    this.open(`<h1 class="logo">カットバセ！<span>ナイン</span></h1><nav class="hm">
      ${su ? `<button class="c-sun full" data-a="resume"><b>試合のつづき</b><small>${esc(su.label)}</small></button>` : ''}
      ${this.fresh0() ? '<button class="c-sun full first" data-a="lesson"><b>まずは10球、打ってみる</b><small>1分で打ち方がわかる練習</small></button>' : `<button class="c-chal full" data-a="chal"><b>今日の挑戦状</b><small>${this.chalDay().st.map(n => X.starHTML(n)).join('')}</small></button>`}
      <button class="big c-red" data-a="season"><b>ペナント</b><small>${se ? (se.phase === 'done' ? `${se.year}年目 終了` : se.phase === 'final' ? '日本一決定戦' : `${se.year}年目 ${se.day + 1}/${S.DAYS}試合`) : '6球団で日本一を争う'}</small></button>
      <button class="big c-blue" data-a="road"><b>一番星ロード</b><small>${cu && !cu.done ? `${esc(cu.hero.name)}　${whenC(cu.t).label}` : ca ? `${esc(ca.hero.name)}　${C.when(Math.min(ca.t, 27)).label}` : '育てる、恋する、プロへ'}</small></button>
      <button class="mid c-green" data-a="exhibit"><b>対戦</b><small>すぐに試合</small></button><button class="mid c-clay" data-a="derbySetup"><b>HR競争</b><small>最高${this.d.rec.derby}点</small></button><button class="mid c-ink" data-a="practice"><b>練習</b><small>打ち放題</small></button>
      <button class="sml" data-a="book"><b>名鑑</b></button><button class="sml" data-a="howto"><b>遊び方</b></button><button class="sml" data-a="settings"><b>設定</b></button></nav>`, 'home');
  }
  fresh0() { const r = this.d.rec; return !this.d.tut && r.w + r.l + r.t === 0 && !r.derby; }
  // ---------- はじめての練習 ----------
  async lesson() {
    const T = this.teams(), me = T.find(t => t.id === this.d.team), g = derbyGame(T, this.d.team, me.order[3].pid, 'easy', 'day'); this.close(); clearInterval(this.hs); this.sound.stop(); await this.fonts(g);
    this.match = new Derby(this, { game: g, practice: true, lesson: true, onEnd: s => {
      this.match.destroy(); this.match = null; this.d.tut = 1; this.save(); this.back = () => this.home(); this.sound.jingle('win');
      this.sheet('練習おわり', `<p class="big-res">${s.hr ? '柵越え' + s.hr + '本！' : s.fair ? 'ナイスバッティング' : 'もう大丈夫'}</p><div class="dl"><p>前に飛んだ打球 <b>${s.fair}本</b></p>${s.best ? `<p>最長飛距離 <b>${s.best}m</b></p>` : ''}</div><p class="note">最初の試合は3回制です。先攻なので、いきなりあなたの打席から始まります。</p>`, '<button class="btn" data-a="lesson">もう一度練習</button><button class="go" data-a="startEx">試合へ</button>');
    } });
  }
  // ---------- 今日の挑戦状 ----------
  chalDay() { const k = X.dayKey(); if (this.d.chal?.day !== k) this.d.chal = { day: k, st: [0, 0, 0] }; return this.d.chal; }
  chal() {
    this.back = () => this.home(); const c = this.chalDay(), Q = X.daily(c.day), T = this.teams(), ops = T.filter(t => t.id !== this.d.team), n = this.d.stars, nx = X.nextRank(n);
    this.sheet('今日の挑戦状', `<div class="dl rankbox"><p>称号 <b>${X.rankOf(n)}</b>　集めた星 <b>${n}</b></p><p class="note" style="margin:0">${nx ? `あと${nx[0] - n}個で「${nx[1]}」。` : ''}星10個ごとに、一番星ロードの主人公の初期能力が上がります（いま+${X.bonusOf(n)}）。</p></div>
      ${Q.map((q, i) => { const o = ops[q.opp]; return `<button class="chal" data-a="chalGo:${i}" style="--c:${o.c1}"><small>${q.t.bat ? '攻撃' : '守り'}　対 ${esc(teamName(o))}</small><b>${q.t.name}</b>${X.starHTML(c.st[i])}<p>${q.t.text}</p><ol>${q.t.goal.map((g, k) => `<li class="${c.st[i] > k ? 'ok' : ''}">${'★'.repeat(k + 1)} ${g}</li>`).join('')}</ol></button>`; }).join('')}
      <h3>むずかしさ</h3>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name]), this.set.diff)}<p class="note">何度でも挑めます。問題は毎日0時に変わります。</p>`); this.onSeg = (k, v) => { this.set.diff = v; this.save(); };
  }
  async chalGo(i) {
    const c = this.chalDay(), q = X.daily(c.day)[+i], T = this.teams(), me = T.find(t => t.id === this.d.team), g = X.scene(q, me, T.filter(t => t.id !== me.id), this.set.diff, nowTime()), t = q.t;
    await this.play(g, { control: 'full', mode: 'chal', noIntro: true, i: +i, brief: [t.name, '★★★ ' + t.goal[2]], onPA: X.track, judge: G => { const r = X.judge(G, t); return { ...r, line: r.st ? t.goal[r.st - 1] : 'もう一度挑もう' }; } });
  }
  end_chal(s, o, G) {
    const c = this.chalDay(), q = X.daily(c.day)[o.i], r = o.judge(G), was = c.st[o.i], up = Math.max(0, r.st - was), r0 = X.rankOf(this.d.stars), b0 = X.bonusOf(this.d.stars); c.st[o.i] = Math.max(was, r.st); this.d.stars += up; this.save(); const r1 = X.rankOf(this.d.stars), b1 = X.bonusOf(this.d.stars); this.back = () => this.chal(); if (up) this.sound.jingle(r1 !== r0 ? 'get' : 'up');
    this.sheet(q.t.name, `<p class="big-res ${r.st ? '' : 'lose'}">${r.st ? X.starHTML(r.st) : '挑戦失敗'}</p>${lineScore(s)}<div class="chal res"><ol>${q.t.goal.map((g, k) => `<li class="${r.st > k ? 'ok' : ''}">${'★'.repeat(k + 1)} ${g}</li>`).join('')}</ol></div>${r1 !== r0 ? `<div class="dl"><p style="text-align:center">新しい称号 <b>${r1}</b></p></div>` : ''}${b1 > b0 ? `<div class="dl" style="margin-top:8px"><p style="text-align:center">一番星ロードの初期能力 <b>+${b1}</b></p></div>` : ''}<p class="note" style="text-align:center">${up ? `星を${up}個ふやした。` : ''}集めた星は${this.d.stars}個。</p>`, `<button class="btn" data-a="chal">一覧へ</button><button class="go" data-a="chalGo:${o.i}">もう一度</button>`);
  }
  // ---------- 対戦 ----------
  tcard(t, on) { const c = onC(t.c1), P = t.order.map(o => t.players[o.pid]), avg = (a, f) => Math.round(a.reduce((s, x) => s + f(x), 0) / a.length), pit = avg([...t.sp, ...t.rp, t.cl].map(i => t.players[i]), overall); return `<button class="tcard ${on ? 'on' : ''}" data-t="${t.id}" style="--c:${t.c1};--t:${c}"><small>${esc(t.city)}</small><b>${esc(t.nick)}</b><p>${esc(t.blurb)}</p><dl>${[['打撃', avg(P, p => (p.bat.con + p.bat.pow) / 2)], ['機動', avg(P, p => p.bat.spd)], ['守備', avg(P, p => p.bat.fld)], ['投手', pit]].map(([k, v]) => `<dt>${k}</dt><dd><i style="width:${clamp((v - 35) * 1.9, 5, 100)}%"></i></dd>`).join('')}</dl></button>`; }
  pickTeams(e, sel, cur, cb) { const box = $(sel, e); const go = id => { $$('.tcard', box).forEach(c => c.classList.toggle('on', c.dataset.t === id)); cb(id); }; box.onclick = v => { const c = v.target.closest('.tcard'); if (c) { this.sound.ui(0); go(c.dataset.t); c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } }; $(`.tcard[data-t="${cur}"]`, box)?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  exhibit() {
    this.back = () => this.home(); const T = this.teams(), x = this.d.ex; if (x.opp === this.d.team) x.opp = T.find(t => t.id !== this.d.team).id;
    const e = this.sheet('対戦', `<h3>あなたの球団</h3><div class="teams" id="ta">${T.map(t => this.tcard(t, t.id === this.d.team)).join('')}</div><h3>相手</h3><div class="teams" id="tb">${T.map(t => this.tcard(t, t.id === x.opp)).join('')}</div>
      <h3>イニング</h3>${seg('inn', [[3, '3回'], [5, '5回'], [9, '9回']], x.inn)}<h3>操作する場面</h3>${seg('ctl', [['full', 'すべて'], ['highlight', '勝負どころ'], ['watch', '観戦']], x.ctl)}<p class="note" id="cn"></p><h3>むずかしさ</h3>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name]), this.set.diff)}<h3>時間帯</h3>${seg('time', [['auto', 'いま'], ['day', '昼'], ['dusk', '夕方'], ['night', '夜']], x.time)}`, '<button class="go" data-a="startEx">プレイボール</button>');
    const cn = () => { $('#cn', e).textContent = { full: '全打席・全投球を操作します。', highlight: 'チャンスとピンチだけ呼び出されます。9回でも数分で終わります。', watch: 'コンピューター同士の試合を眺めます。途中から操作にも移れます。' }[x.ctl]; }; cn();
    this.pickTeams(e, '#ta', this.d.team, id => { this.d.team = id; this.save(); }); this.pickTeams(e, '#tb', x.opp, id => { x.opp = id; this.save(); });
    this.onSeg = (k, v) => { if (k === 'diff') this.set.diff = v; else x[k] = k === 'inn' ? +v : v; cn(); this.save(); };
  }
  startEx() { this.guard(() => this.startEx2()); }
  startEx2() {
    const x = this.d.ex, T = this.teams(), h = T.find(t => t.id === this.d.team); let o = T.find(t => t.id === x.opp); if (o.id === h.id) { o = JSON.parse(JSON.stringify(o)); o.id += '2'; o.c1 = '#4a5468'; o.city = '紅白'; o.abbr = '紅白'; } const r = Math.floor(Math.random() * 4);
    const top = this.d.rec.w + this.d.rec.l + this.d.rec.t === 0, g = Game.create({ away: top ? h : o, home: top ? o : h, innings: x.inn, user: top ? 0 : 1, diff: this.set.diff, stadium: h.stadium, time: x.time === 'auto' ? nowTime() : x.time, rot: top ? [0, r] : [r, 0], meta: { mode: 'ex' } }); this.play(g, { control: x.ctl, mode: 'ex' });
  }
  // 試合を始める。mode ごとに終了後の行き先が変わる
  async play(g, o) {
    this.close(); this.unmodal(); clearInterval(this.hs); this.sound.stop(); await this.fonts(g); const label = `${g.s.sides[0].team.abbr} 対 ${g.s.sides[1].team.abbr}　`;
    this.match = new Match(this, { ...o, game: g, onProgress: G => o.mode !== 'chal' && this.suspend({ game: G.save(), o: { control: o.control, hero: o.hero, mode: o.mode, title: o.title, from: o.from, x: o.x }, label: label + `${G.s.inning}回${G.s.top ? '表' : '裏'} ${G.s.R.join('-')}` }), season: id => this.d.season?.bs[id], onEnd: G => { this.match.destroy(); this.match = null; if (o.mode === 'chal') return this.end_chal(G.s, o, G); this.suspend(null); this.d.rec.hr += Object.entries(G.s.sides[G.s.user]?.bs || {}).reduce((a, [, b]) => a + b.hr, 0); if (G.s.user >= 0) this.d.rec[G.s.winner < 0 ? 't' : G.s.winner === G.s.user ? 'w' : 'l']++; this.save(); this['end_' + o.mode](G.s, o); } });
  }
  async fonts(g) { const names = g.s.sides.map(s => s.team.city + s.team.nick + s.team.abbr + Object.values(s.team.players).map(p => p.name).join('')).join('') + '0123456789カットバセ！ナインHOMERUN製菓電機まんぷく食堂白球タイムズみなと銀行ーラ飴七回ビルはやて急★'; const t = document.fonts; if (!t?.load) return; await Promise.race([Promise.all([t.load('40px "Dela Gothic One"', names), t.load('800 40px "Shippori Mincho B1"', names + '計安失BSO')]).catch(() => { }), wait(2500)]); }
  async resume() { const s = this.suspended(); if (!s) return this.home(); try { await this.play(Game.load(s.game), { ...s.o, resume: true }); } catch (e) { console.warn(e); this.match = null; $$('.match', this.ui).forEach(x => x.remove()); this.suspend(null); this.home(); } }
  dropSus(mode) { if (this.suspended()?.o?.mode === mode) this.suspend(null); } // 進行が進んだ・消えたら、その中断は無効
  guard(fn) { // 途中の試合を黙って上書きしない
    const s = this.suspended(); if (!s) return fn(); this.fresh = () => { this.unmodal(); this.suspend(null); fn(); };
    this.modal(`<h2>途中の試合があります</h2><p style="text-align:center">${esc(s.label)}</p><div class="stack" style="margin-top:14px"><button class="go" data-a="resume">つづきから</button><button class="btn" data-a="fresh">消して新しく始める</button><button class="btn" data-a="unmodal">もどる</button></div>`);
  }
  pauseMenu(m, simple) {
    const g = m.g, s = g.s, u = s.user, fld = g.fi === u, mine = u >= 0 && !simple && !['career', 'campus'].includes(m.o.mode); const e = this.modal(`<h2>${simple ? '一時停止' : `${s.inning}回${s.top ? '表' : '裏'}`}</h2>${simple ? '' : lineScore(s)}<div class="stack" style="margin-top:14px"><button class="go" data-a="unpause">つづける</button>${mine && fld ? '<button class="btn" data-a="relief">投手交代</button>' : ''}${mine && !fld ? '<button class="btn" data-a="pinch">代打</button>' : ''}
      <div class="set"><span>むずかしさ</span>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name.replace('むずかしい', '難').replace('やさしい', '易').replace('ふつう', '普')]), s.diff)}<span>応援・BGM</span><input id="vb" type="range" min="0" max="1" step=".05" value="${this.set.bgm}" aria-label="応援・BGM"><span>効果音</span><input id="vs" type="range" min="0" max="1" step=".05" value="${this.set.se}" aria-label="効果音"></div>
      <button class="btn dk" data-a="quit">${simple || m.o.mode === 'chal' ? 'やめる' : '中断してホームへ'}</button></div>${simple || m.o.mode === 'chal' ? '' : '<p class="note">ここまでの試合は自動で保存されています。</p>'}`);
    this.onSeg = (k, v) => { s.diff = v; this.set.diff = v; this.save(); }; $('#vb', e).oninput = v => { this.set.bgm = +v.target.value; this.saveSet(); }; $('#vs', e).oninput = v => { this.set.se = +v.target.value; this.saveSet(); };
  }
  unpause() { this.unmodal(); this.match?.resume(); }
  quit() { const c = this.match.o.mode === 'chal'; this.match.destroy(); this.match = null; this.unmodal(); c ? this.chal() : this.home(); }
  relief() { const m = this.match, sd = m.g.def, t = sd.team; this.modal(`<h2>投手交代</h2><div class="rows">${sd.pen.map(id => { const p = t.players[id]; return `<button class="row" data-a="doRelief:${id}"><span class="no">${p.role === 'CL' ? '抑' : p.role === 'RP' ? '中' : '先'}</span>${this.fc(p, t.c1)}<span><b>${esc(p.name)}</b><small>${p.throws === 'L' ? '左' : '右'}　${p.pit.vel}km/h　${p.pit.pitches.slice(1).map(q => PITCHES[q.t].short).join('・')}</small></span><span class="rk"><i class="r${rank(p.pit.ctl)}">${rank(p.pit.ctl)}</i></span></button>`; }).join('') || '<p>控え投手がいません</p>'}</div><div style="margin-top:12px"><button class="btn" data-a="unpause">やめる</button></div>`); }
  doRelief(id) { const m = this.match; m.g.changePitcher(m.g.fi, id); this.unmodal(); m.resume(); m.banner('投手交代', m.g.pitcher.name, 'info'); }
  pinch() { const m = this.match, sd = m.g.off, t = sd.team; this.modal(`<h2>${esc(m.g.batter.name)}に代打</h2><div class="rows">${sd.bench.map(id => this.row(t.players[id], t, `doPinch:${id}`)).join('') || '<p>控え選手がいません</p>'}</div><div style="margin-top:12px"><button class="btn" data-a="unpause">やめる</button></div>`); }
  doPinch(id) { const m = this.match; m.g.pinchHit(m.g.bi, m.g.off.bat, id); this.unmodal(); m.resume(); m.banner('代打', m.g.batter.name, 'info'); }
  row(p, t, act, no, sel) { const P = p.pos === 'P', v = P ? [p.pit.ctl, p.pit.sta] : [p.bat.con, p.bat.pow, p.bat.spd, p.bat.fld]; return `<button class="row ${sel ? 'sel' : ''}" data-a="${act}"><span class="no">${no ?? POS_NAME[p.pos]}</span>${this.fc(p, t.c1)}<span><b>${esc(p.name)}</b><small>${POS_NAME[p.pos]}　${P ? `${p.throws === 'L' ? '左' : '右'}投 ${p.pit.vel}km/h` : p.bats === 'L' ? '左打' : '右打'}${p.made ? '　育成' : ''}</small></span><span class="rk">${v.map(x => `<i class="r${rank(x)}">${rank(x)}</i>`).join('')}</span></button>`; }

  // ---------- 試合結果 ----------
  resultHTML(s) {
    const u = s.user, w = s.winner, P = (id) => { for (const d of s.sides) if (d.team.players[id]) return d.team.players[id].name; return ''; }; let best = null; s.sides.forEach((d, i) => { const k = i === w ? 1 : .55; for (const id in d.bs) { const b = d.bs[id], v = (b.h * 2 + b.d + b.t * 2 + b.hr * 4 + b.rbi * 2 + b.sb) * k; if (!best || v > best.v) best = { v, id, d, l: `${b.ab}打数${b.h}安打${b.hr ? ` ${b.hr}本塁打` : ''} ${b.rbi}打点` }; } for (const id in d.ps) { const p = d.ps[id], v = (p.outs * .5 + p.k * .7 - p.r * 3 - p.h * .4) * k; if (v > best.v) best = { v, id, d, l: `${fmtIP(p.outs)}回 ${p.k}奪三振 ${p.r}失点` }; } }); const bp = best.d.team.players[best.id];
    const hrs = s.sides.flatMap(d => Object.entries(d.bs).filter(([, b]) => b.hr).map(([id, b]) => `${esc(P(id))}${b.hr > 1 ? '×' + b.hr : ''}`));
    const box = d => `<h3>${esc(teamName(d.team))}</h3><table><thead><tr><th class="nm">打者</th><th>打数</th><th>安打</th><th>本</th><th>打点</th><th>四死</th><th>三振</th></tr></thead><tbody>${d.order.concat(d.used.filter(i => d.team.players[i].pos !== 'P').map(pid => ({ pid }))).map(o => { const b = d.bs[o.pid]; return b ? `<tr><td class="nm">${esc(P(o.pid))}</td><td>${b.ab}</td><td>${b.h}</td><td>${b.hr}</td><td>${b.rbi}</td><td>${b.bb}</td><td>${b.k}</td></tr>` : ''; }).join('')}</tbody></table><table style="margin-top:8px"><thead><tr><th class="nm">投手</th><th>回</th><th>球数</th><th>安打</th><th>奪三振</th><th>失点</th></tr></thead><tbody>${d.pitchers.map(id => { const p = d.ps[id]; return `<tr><td class="nm">${esc(P(id))}</td><td>${fmtIP(p.outs)}</td><td>${p.np}</td><td>${p.h}</td><td>${p.k}</td><td>${p.r}</td></tr>`; }).join('')}</tbody></table>`;
    return `<p class="big-res ${u >= 0 && w >= 0 && w !== u ? 'lose' : ''}">${w < 0 ? '引き分け' : u < 0 ? esc(s.sides[w].team.abbr) + 'の勝ち' : w === u ? '勝利' : '敗戦'}</p>${lineScore(s)}<div class="dl" style="margin-top:12px"><p><b>${esc(bp.name)}</b>　この試合の主役<br>${best.l}</p>${w >= 0 ? `<p>勝 ${esc(P(s.wpId))}　敗 ${esc(P(s.lpId))}${s.svId ? `　S ${esc(P(s.svId))}` : ''}</p>` : ''}${hrs.length ? `<p>本塁打　${hrs.join('、')}</p>` : ''}</div>${box(s.sides[u === 1 ? 1 : 0])}${box(s.sides[u === 1 ? 0 : 1])}`;
  }
  end_ex(s) { this.back = () => this.home(); this.sheet('試合結果', this.resultHTML(s), '<button class="btn" data-a="home">ホーム</button><button class="go" data-a="startEx">もう一度</button>'); }

  // ---------- ペナント ----------
  season() { this.back = () => this.home(); const s = this.d.season; if (!s) return this.seasonNew(); if (s.phase === 'done') return this.seasonEnd(); this.seasonHub(); }
  seasonNew(yr = 1) {
    this.back = () => this.home(); const T = this.teams(), o = this.so = { innings: 3, diff: this.set.diff, year: +yr || 1 }; const e = this.sheet('ペナントをはじめる', `<h3>率いる球団</h3><div class="teams" id="ta">${T.map(t => this.tcard(t, t.id === this.d.team)).join('')}</div><h3>1試合のイニング</h3>${seg('innings', [[3, '3回'], [5, '5回'], [9, '9回']], o.innings)}<p class="note">全25試合。上位2球団が日本一決定戦へ進みます。試合ごとに「すべて操作」「勝負どころだけ」「おまかせ」を選べます。</p><h3>むずかしさ</h3>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name]), o.diff)}`, '<button class="go" data-a="seasonStart">開幕</button>');
    this.pickTeams(e, '#ta', this.d.team, id => { this.d.team = id; }); this.onSeg = (k, v) => { o[k] = k === 'innings' ? +v : v; };
  }
  seasonStart() { this.dropSus('season'); this.d.season = S.newSeason(this.d.team, this.so, this.so.year); this.save(); this.seasonHub(); }
  seasonHub(tab = 'rank') {
    this.back = () => this.home(); const s = this.d.season, T = this.T = this.teams(), tm = id => T.find(t => t.id === id), g = S.myGame(s), st = S.standings(s), nm = id => `<span class="dot" style="--c:${tm(id).c1}"></span>${esc(tm(id).abbr)}`; let top;
    if (g) { const op = tm(g.find(x => x !== s.team)), me = tm(s.team), n = s.phase === 'final' ? s.final.n : s.day, sp = t => t.players[t.sp[n % 4]].name; top = `<div class="vs" style="color:#fff"><div style="--c:${me.c1};color:${onC(me.c1)}"><small>${s.phase === 'final' ? `日本一決定戦　${s.final.w[s.final.t.indexOf(me.id)]}勝` : `${st.find(x => x.id === me.id).rank}位　先発 ${esc(sp(me))}`}</small><b>${esc(teamName(me))}</b></div><div style="--c:${op.c1};color:${onC(op.c1)}"><small>${s.phase === 'final' ? `${s.final.w[s.final.t.indexOf(op.id)]}勝` : `${st.find(x => x.id === op.id).rank}位　先発 ${esc(sp(op))}`}</small><b>${esc(teamName(op))}</b></div></div><div class="stack" style="margin-top:14px"><button class="go" data-a="seasonPlay:highlight">勝負どころだけ操作</button><div class="segc" style="background:none;padding:0;gap:10px"><button class="btn" data-a="seasonPlay:full">すべて操作</button><button class="btn" data-a="seasonAuto">おまかせ</button></div></div>`; }
    else top = `<div class="dl"><p>日本一決定戦<br><b>${s.final.t.map((id, i) => esc(teamName(tm(id))) + ' ' + s.final.w[i] + '勝').join('　')}</b></p></div><div class="stack" style="margin-top:12px"><button class="go" data-a="seasonAuto">結果を見る</button></div>`;
    const L = { rank: () => `<table><thead><tr><th></th><th class="nm">球団</th><th>勝</th><th>敗</th><th>分</th><th>率</th><th>差</th></tr></thead><tbody>${st.map(t => `<tr class="${t.id === s.team ? 'me' : ''}"><td>${t.rank}</td><td class="nm">${nm(t.id)}</td><td>${t.w}</td><td>${t.l}</td><td>${t.t}</td><td>${fmtAvg(t.w, t.w + t.l)}</td><td>${t.rank === 1 ? '-' : t.gb.toFixed(1)}</td></tr>`).join('')}</tbody></table>`,
      stat: () => [['avg', '打率', x => fmtAvg(x.h, x.ab)], ['hr', '本塁打', x => x.hr], ['rbi', '打点', x => x.rbi], ['era', '防御率', x => fmtERA(x.er, x.outs)], ['w', '勝利', x => x.w], ['k', '奪三振', x => x.k]].map(([k, l, f]) => `<h3>${l}</h3><table><tbody>${S.leaders(s, k).map((x, i) => `<tr class="${x.tm === s.team ? 'me' : ''}"><td style="width:32px">${i + 1}</td><td class="nm">${esc(x.n)}</td><td>${esc(tm(x.tm)?.abbr)}</td><td><b>${f(x)}</b></td></tr>`).join('') || '<tr><td>まだ記録がありません</td></tr>'}</tbody></table>`).join(''),
      log: () => s.log.length ? `<table><tbody>${s.log.slice().reverse().map(x => { const me = x.a === s.team ? 0 : 1; return `<tr><td style="width:44px">${x.d}</td><td class="nm">${nm(me ? x.a : x.h)}</td><td><b>${x.R[me]} - ${x.R[1 - me]}</b></td><td>${x.w > 0 ? '○' : x.w < 0 ? '●' : '△'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="note">まだ試合をしていません。</p>' };
    this.sheet(s.phase === 'final' ? '日本一決定戦' : `${s.year}年目　第${s.day + 1}戦`, `${top}<div style="margin:22px auto 12px">${seg('tab', [['rank', '順位'], ['stat', '個人成績'], ['log', '戦績']], tab)}</div><div id="tb">${L[tab]()}</div><button class="btn" style="margin-top:24px" data-a="seasonReset">このペナントをやめる</button>`);
    this.onSeg = (k, v) => { $('#tb', this.cur).innerHTML = L[v](); };
  }
  seasonReset() { this.modal('<h2>このペナントをやめますか</h2><p style="text-align:center">順位と成績は消えます。</p><div class="stack" style="margin-top:14px"><button class="btn" data-a="unmodal">やめない</button><button class="go" data-a="seasonKill">消して新しくはじめる</button></div>'); }
  seasonKill() { this.dropSus('season'); this.unmodal(); this.d.season = null; this.save(); this.seasonNew(); }
  seasonPlay(ctl) { this.guard(() => this.seasonPlay2(ctl)); }
  seasonPlay2(ctl) { const s = this.d.season, T = this.teams(), g = S.makeGame(s, S.myGame(s), T, { diff: this.set.diff }); this.play(g, { control: ctl, mode: 'season', title: s.phase === 'final' ? `日本一決定戦 第${s.final.n + 1}戦` : `第${s.day + 1}戦` }); }
  seasonAuto() { const s = this.d.season, T = this.teams(), G = S.makeGame(s, S.myGame(s) || S.todayGames(s)[0], T); this.end_season(G.autoGame()); }
  end_season(s) {
    const se = this.d.season; if (!se) return this.home(); this.dropSus('season'); S.record(se, s); let oth = []; if (se.phase === 'final') S.finalResult(se, s); else { oth = S.simOthers(se, this.teams()); S.nextDay(se); } if (se.phase === 'done') { if (se.champ === se.team) this.d.rec.champ++; this.d.hist.push({ y: se.year, team: se.team, champ: se.champ, rank: S.standings(se).find(t => t.id === se.team).rank }); } this.save(); const ab = id => TEAMS.find(t => t.id === id).abbr;
    this.back = () => this.season(); this.sheet('試合結果', this.resultHTML(s) + (oth.length ? `<h3>ほかの球場</h3><div class="dl">${oth.map(o => `<p>${ab(o.a)} <b>${o.R[0]} - ${o.R[1]}</b> ${ab(o.h)}</p>`).join('')}</div>` : ''), '<button class="go" data-a="season">つぎへ</button>');
  }
  seasonEnd() {
    const s = this.d.season, T = this.teams(), tm = id => T.find(t => t.id === id), win = s.champ === s.team, st = S.standings(s); this.sheet(`${s.year}年目の結果`, `<p class="big-res ${win ? '' : 'lose'}">${win ? '日本一' : esc(tm(s.champ).city) + 'が日本一'}</p><div class="dl"><p>${esc(teamName(tm(s.team)))}　公式戦 <b>${st.find(t => t.id === s.team).rank}位</b></p></div><h3>個人タイトル</h3><table><tbody>${s.awards.map(a => `<tr class="${a.tm === s.team ? 'me' : ''}"><td class="nm">${a.l}</td><td><b>${esc(a.n)}</b></td><td>${esc(tm(a.tm).abbr)}</td><td>${{ avg: x => fmtAvg(x.h, x.ab), hr: x => x.hr + '本', rbi: x => x.rbi + '点', sb: x => x.sb + '個', era: x => fmtERA(x.er, x.outs), w: x => x.w + '勝', k: x => x.k + '個', s: x => x.s + 'S' }[a.k](a.x)}</td></tr>`).join('')}</tbody></table>`, `<button class="btn" data-a="home">ホーム</button><button class="go" data-a="seasonNew:${s.year + 1}">${s.year + 1}年目へ</button>`); }

  // ---------- 一番星ロード ----------
  career() { if (!this.d.career) return this.careerNew(); if (this.d.career.done) return this.careerEnd(); this.careerHub(); }
  careerNew() {
    this.back = () => this.road(); const r = new RNG(), o = this.co = { name: '', pos: 'CF', bats: 'R', throws: 'R', type: 'con', slot: 'over', fs: Array.from({ length: 8 }, () => makeFace(r)), fi: 0 }; const e = this.sheet('主人公をつくる', '', '<button class="go" data-a="careerStart">星見坂高校へ入学</button>');
    const draw = () => { const P = o.pos === 'P'; if (!C.TYPES[P ? 'P' : 'B'][o.type]) o.type = P ? 'vel' : 'con'; $('.body', e).innerHTML = `<h3>名前</h3><input type="text" id="hn" maxlength="5" placeholder="例: 星野" value="${esc(o.name)}" autocomplete="off" aria-label="名前"><h3>顔</h3><div class="face">${o.fs.map((f, i) => `<button class="${i === o.fi ? 'on' : ''}" data-f="${i}" aria-label="顔${i + 1}" style="background-image:url(${this.face({ face: f }, C.SCHOOL.c1)})"></button>`).join('')}</div><h3>役割</h3>${seg('role', [['B', '野手'], ['P', '投手']], P ? 'P' : 'B')}${P ? `<h3>投げ方</h3>${seg('slot', [['over', '上手'], ['three', '斜め'], ['side', '横手']], o.slot)}` : `<h3>守備位置</h3>${seg('pos', ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'].map(k => [k, POS_NAME[k]]), o.pos)}`}<h3>タイプ</h3>${seg('type', Object.entries(C.TYPES[P ? 'P' : 'B']).map(([k, v]) => [k, v[0].replace('型', '')]), o.type)}<h3>利き</h3>${P ? seg('throws', [['R', '右投げ'], ['L', '左投げ']], o.throws) : seg('bats', [['R', '右打ち'], ['L', '左打ち']], o.bats)}`; $('#hn', e).oninput = v => { o.name = v.target.value; }; $('.face', e).onclick = v => { const b = v.target.closest('button'); if (b) { o.fi = +b.dataset.f; this.sound.ui(0); $$('.face button', e).forEach(x => x.classList.toggle('on', x === b)); } }; }; draw();
    this.onSeg = (k, v) => { if (k === 'role') { o.pos = v === 'P' ? 'P' : 'CF'; draw(); } else o[k] = v; if (k === 'throws') o.bats = v; };
  }
  careerStart() { const o = this.co; o.name = (o.name || '').trim() || '一番星'; if (o.pos === 'P') o.bats = o.throws; this.d.career = C.newCareer({ ...o, face: o.fs[o.fi], plus: X.bonusOf(this.d.stars) }); this.save(); this.careerHub(); this.talk(null, `星見坂高校 野球部。${o.name}の3年間がはじまる。目標は「最後の夏」を勝ち抜き、ドラフトで名前を呼ばれること。`, [['グラウンドへ', () => { }]]); }
  heroScene(clip = 'wait', mood = 'normal', { who, team, st, time, ...o } = {}) {
    const c = who || this.d.career, w = this.world, T = { ...(team || C.SCHOOL) }; w.stadium(STADIUMS[st || 'classic'], { time: time || 'day', home: T, away: TEAMS[0] }); w.hideAll(); const k = ['stance', 'swing'].includes(clip) ? 'bat' : 'field', f = w.fig('H', k); f.setMirror(!c.P && c.hero.bats === 'L' && k === 'bat' || c.hero.throws === 'L' && k === 'field'); f.key = ''; f.dress({ player: { ...c.hero, id: 'hero' + c.hero.name }, team: T, home: true, mood }); if (f.bat) f.bat.visible = k === 'bat'; const side = k === 'bat'; f.root.position.set(0, 0, -22); f.root.rotation.y = side ? (f.mirror ? -1 : 1) * -.55 : .12; f.play(clip, { force: true, fade: .1, hit: [.2, .9, .85], ...o }); w.camera('hero', { x: 0, z: -22, dx: 0, dz: 1, d: w.port ? 6.4 : 7.5, h: 1.25, ly: w.port ? .72 : .95 }, true); w.S.focus(0, -22, 6); w.S.base = .1; return f;
  }
  careerHub(flash = []) {
    this.back = () => this.home(); clearInterval(this.hs); const c = this.d.career, w = C.when(c.t), P = c.P, T = C.TRAIN[P ? 'P' : 'B'], cup = C.CUPS[c.t], next = Object.keys(C.CUPS).map(Number).find(t => t >= c.t), fr = C.failRate(c); this.heroScene(c.hurt ? 'sad' : 'wait', c.hurt ? 'sad' : 'normal');
    let big = false; const ab = (P ? ['vel', 'ctl', 'sta', 'brk', 'men'] : BAT_KEYS.map(k => k[0])).map(k => { const v = C.val(c, k), r = k === 'vel' ? rank((v - 120) * 2.6) : k === 'brk' ? rank(v * 7) : rank(v), u = flash.find(x => x[0] === k), R = x => rank(k === 'vel' ? (x - 120) * 2.6 : k === 'brk' ? x * 7 : x), ru = u && R(v - u[1]) !== R(v); if (ru) big = true; return `<div class="${ru ? 'up ru' : u ? 'up' : ''}">${T[k][1]}<b class="r${r}">${k === 'vel' || k === 'brk' ? '' : r}<span style="font-size:${k === 'vel' || k === 'brk' ? 17 : 14}px"> ${v}</span></b>${u ? `+${u[1]}` : '&nbsp;'}</div>`; }).join('');
    const md = [['絶不調', '#5a4a9c'], ['不調', '#2b72b8'], ['ふつう', '#5d7a3c'], ['好調', '#d9741a'], ['絶好調', '#d9263a']][c.mood + 2];
    this.open(`<div class="ctop">${BACK}<div class="d"><b>${w.label}</b><small>${cup ? esc(cup[0]) + '！' : next !== undefined ? `${esc(C.CUPS[next][0])}まで${next - c.t}か月` : ''}${c.hurt ? '　ケガ' : ''}</small><small>注目度 ${c.scout}</small></div><div class="hpb"><div>体力<u><i style="width:${c.hp}%"></i></u></div><div>調子<span class="mood" style="background:${md[1]}">${md[0]}</span></div></div></div>
      <div class="cbot"><div class="abm">${ab}</div>${cup ? `<button class="go" data-a="cup">${esc(cup[0])}に挑む</button><div class="sub3"><button class="btn" data-a="heroCard">能力</button><button class="btn" data-a="mates">仲間</button><button class="btn" data-a="cupAuto">おまかせ</button></div>` : `<div class="trs">${Object.keys(T).map(k => { const p = C.preview(c, k); return `<button class="${p.sy ? 'sy' : ''}" data-a="train:${k}"><b>${T[k][0]}</b><small>${T[k][1]}　Lv${p.lv}</small><span class="ms">${p.ms.map(m => `<i style="background-image:url(${this.face(C.MATES[m], m === 'hinata' ? '' : C.SCHOOL.c1)})"></i>`).join('')}</span></button>`; }).join('')}${P ? `<button data-a="pickBrk" class="c-clay" style="background:var(--clay)"><b>覚える球</b><small>${PITCHES[c.brk]?.name}</small></button>` : ''}</div><div class="sub3">${c.hurt ? '<button class="btn" data-a="train:heal">治療</button>' : '<button class="btn" data-a="train:rest">休む</button>'}<button class="btn" data-a="train:play">出かける</button><button class="btn" data-a="heroMenu">選手・仲間</button></div>${fr > 0 ? `<p class="note" style="text-align:center">体力が少ない。練習の失敗率 ${Math.round(fr)}%</p>` : ''}`}</div>`, 'car');
    if (big) { this.sound.jingle('get'); this.world.confetti(['#ffd21f', '#d9263a', '#fff']); } // 能力ランクが上がった
    if (c.ev !== null && c.ev !== undefined) { const e = C.EVENTS[c.ev]; this.talk(e.who, e.t, e.a.map(([l, fx, res]) => [l, () => { const o = C.applyFx(c, fx); c.ev = null; this.save(); this.talk(e.who, res, [['つぎへ', () => this.careerHub(o.up)]], o); return true; }])); }
  }
  // 会話ウィンドウ。選択肢の関数が true を返したら閉じない
  talk(who, text, opts, o) {
    const m = who && C.MATES[who], T = C.TRAIN[this.d.career?.P ? 'P' : 'B'], fx = o ? [...(o.up || []).map(([k, n]) => [`${T[k]?.[1] || k} +${n}`]), ...(o.hp ? [[`体力 ${o.hp > 0 ? '+' : ''}${o.hp}`, o.hp < 0]] : []), ...(o.mood ? [[`調子 ${o.mood > 0 ? '上昇' : '低下'}`, o.mood < 0]] : []), ...(o.scout ? [[`注目度 +${o.scout}`]] : []), ...(o.bond || []).filter(b => b[1]).map(([k, n]) => [`${C.MATES[k].name.split(' ')[1]}との絆 +${n}`]), ...(o.skill ? [[`特性「${SKILLS[o.skill[1]].name}」を習得`]] : []), ...(o.pitch ? [[`${PITCHES[o.pitch].name}を習得`]] : [])] : [];
    const e = this.modal(''); e.style.placeItems = 'end center'; e.style.background = 'rgba(10,16,30,.25)'; e.firstChild.className = 'talk'; e.firstChild.innerHTML = `${m ? `<h4><i style="background-image:url(${this.face(m, who === 'hinata' ? '' : C.SCHOOL.c1)})"></i>${esc(m.name)}（${m.role}）</h4>` : ''}<p>${esc(text)}</p>${fx.length ? `<div class="fx">${fx.map(([t, d]) => `<span class="${d ? 'dn' : ''}">${esc(t)}</span>`).join('')}</div>` : ''}<div class="stack" style="margin-top:8px">${opts.map(([l], i) => `<button class="${opts.length > 1 ? 'btn' : 'go'}" data-i="${i}">${esc(l)}</button>`).join('')}</div>`;
    if (o?.skill) this.sound.jingle('get'); else if (o?.up?.length) this.sound.jingle('up'); e.onclick = v => { const b = v.target.closest('[data-i]'); if (!b) return; this.sound.ui(0); this.unmodal(); opts[+b.dataset.i][1](); };
  }
  train(k) {
    const c = this.d.career, o = C.act(c, k), P = c.P, good = !o.bad; const clip = !good ? 'sad' : k === 'rest' || k === 'heal' ? 'stand' : k === 'play' ? 'joy' : P ? (k === 'sta' ? 'run' : k === 'men' ? 'stand' : 'pitch_' + c.hero.slot) : { con: 'swing', pow: 'swing', eye: 'stance', spd: 'run', arm: 'throw', fld: 'scoop' }[k]; const scr = this.cur; $('.cbot', scr).style.visibility = $('.back', scr).style.visibility = 'hidden'; const f = this.heroScene(clip, good ? 'normal' : 'sad'); if (clip === 'run') { clearInterval(this.ri); let n = 0; this.ri = setInterval(() => { f.phase += .3; if (n++ > 80) clearInterval(this.ri); }, 16); } if (clip === 'swing') setTimeout(() => this.sound.hit(.9), 130); if (clip.startsWith('pitch')) { setTimeout(() => this.sound.swing(), 1050); setTimeout(() => this.sound.mitt(1), 1450); }
    C.advance(c); if (c.t >= C.MONTHS) C.draft(c); this.save(); setTimeout(() => { if (this.cur !== scr) return; if (o.sync) this.world.confetti(['#ffd21f', '#d9263a', '#fff']); this.talk(null, o.text, [['つぎへ', () => { clearInterval(this.ri); c.done ? this.careerEnd() : this.careerHub(o.up); }]], o); }, clip.startsWith('pitch') ? 1500 : 750);
  }
  pickBrk() { const c = this.d.career, have = c.hero.pit.pitches; const e = this.modal(`<h2>みがく変化球</h2><div class="stack">${Object.keys(PITCHES).filter(k => k !== 'FA').map(k => { const h = have.find(p => p.t === k); return h ? `<button class="btn" data-k="${k}">${PITCHES[k].name}　変化${h.lv}</button>` : have.length < 6 ? `<button class="btn" data-k="${k}" style="opacity:.75">${PITCHES[k].name}　新しく覚える</button>` : ''; }).join('')}</div>`); e.onclick = v => { const b = v.target.closest('[data-k]'); if (!b) { if (v.target === e) this.unmodal(); return; } const k = b.dataset.k; if (!have.some(p => p.t === k)) have.push({ t: k, lv: 1 }); c.brk = k; this.save(); this.unmodal(); this.careerHub(); }; }
  heroMenu() { this.modal('<h2>選手・仲間</h2><div class="stack"><button class="btn" data-a="heroCard">能力を見る</button><button class="btn" data-a="mates">仲間との絆</button><button class="btn" data-a="careerQuit">育成をやめる</button><button class="go" data-a="unmodal">とじる</button></div>'); }
  heroCard() { const c = this.d.career; this.modal(this.pcard({ ...c.hero }, { ...C.SCHOOL }) + '<div style="margin-top:12px"><button class="go" data-a="unmodal">とじる</button></div>'); }
  mates() { const c = this.d.career; this.modal(`<h2>仲間との絆</h2><div class="rows">${Object.entries(C.MATES).map(([k, m]) => `<div class="row"><span class="no">${c.bond[k]}</span>${this.fc(m, k === 'hinata' ? '' : C.SCHOOL.c1)}<span><b>${esc(m.name)}</b><small>得意 ${m.sp.map(s => C.TRAIN[c.P ? 'P' : 'B'][s]?.[1]).filter(Boolean).join('・')}　${c.got[k] ? '特性を伝授ずみ' : '絆90で特性を伝授'}</small></span></div>`).join('')}</div><p class="note">絆が60をこえた仲間と得意な練習をすると、伸びが大きくなります（赤い練習）。</p><div style="margin-top:12px"><button class="go" data-a="unmodal">とじる</button></div>`); }
  careerQuit() { this.modal('<h2>育成をやめますか</h2><p style="text-align:center">この選手は残りません。</p><div class="stack" style="margin-top:14px"><button class="btn" data-a="unmodal">つづける</button><button class="go" data-a="careerKill">やめる</button></div>'); }
  careerKill() { this.dropSus('career'); this.unmodal(); this.d.career = null; this.save(); this.home(); }
  cup() { this.guard(() => this.cup2()); }
  cup2() { const c = this.d.career, n = c.cn || 0, q = C.cupGame(c, n, this.set.diff); this.play(q.game, { control: c.P ? 'pitcher' : 'batter', hero: 'hero', from: c.P ? 7 : 0, mode: 'career', title: q.name, x: { last: q.last } }); }
  cupAuto() { const c = this.d.career, q = C.cupGame(c, c.cn || 0, this.set.diff); this.end_career(q.game.autoGame(), { title: q.name, x: { last: q.last } }); }
  end_campus(s, o) { this.campus.endGame(s, o); }
  end_career(s, o) {
    if (!this.d.career) return this.home(); this.dropSus('career'); const c = this.d.career, r = C.afterGame(c, s, o.x.last), go = r.win && !o.x.last; if (go) c.cn = (c.cn || 0) + 1; else { c.cn = 0; C.advance(c); if (c.t >= C.MONTHS) C.draft(c); } this.save(); const T = C.TRAIN[c.P ? 'P' : 'B']; this.back = () => this.career();
    this.sheet(esc(o.title), `<p class="big-res ${r.win ? '' : 'lose'}">${c.champ && r.win ? '全国制覇' : r.win ? '勝利' : '敗戦'}</p>${lineScore(s)}<div class="dl" style="margin-top:12px"><p><b>${esc(c.hero.name)}</b><br>${r.line}</p><p>注目度 <b>+${r.pts}</b>${r.up.length ? '　' + r.up.map(([k, n]) => `${T[k][1]}+${n}`).join('　') : ''}</p></div>`, `<button class="go" data-a="career">${go ? 'つぎの試合へ' : 'つぎへ'}</button>`);
  }
  // 育成の山場: 会議の開始 → 指名 → 新しいユニフォームで喜ぶ。タップで先へ
  async draftShow(c, t, v = {}) {
    const V = { who: c, team: v.team, st: v.st };
    let skip; const tap = () => new Promise(r => { skip = r; }), hold = ms => Promise.race([wait(ms), tap()]); this.back = () => skip?.();
    const e = this.open('<div class="banner"></div>', 'car'), b = $('.banner', e); e.style.color = '#fff'; e.style.pointerEvents = 'auto'; e.onclick = () => skip?.();
    const show = (big, sub, cls, bg = '') => { b.className = 'banner'; b.innerHTML = `<b>${esc(big)}</b><span>${esc(sub)}</span>`; b.style.cssText = `top:auto;bottom:12%;animation-duration:3.4s;${bg && 'background:' + bg}`; void b.offsetWidth; b.className = 'banner in ' + cls + (big.length > 6 ? ' long' : ''); };
    this.heroScene('stand', 'normal', V); this.sound.stop(); show('ドラフト会議', v.sub || '3年間の答えが出る', 'info'); await hold(2000);
    show(c.done.rank ? `第${c.done.rank}巡選択希望選手` : '育成選択希望選手', teamName(t), '', t.c1); this.sound.ui(2); await hold(2300);
    const f = this.heroScene('joy', 'joy', V); f.key = ''; f.dress({ player: { ...c.hero, id: 'draft' }, team: t, home: true, mood: 'joy' });
    show(c.hero.name, `${POS_FULL[c.hero.pos]}　${v.from || '星見坂高校'}`, 'hr'); this.world.confetti([t.c1, '#ffffff', '#ffd21f']); this.world.S.cheer(1, 4); this.sound.jingle('win'); this.sound.cheer(1, 3); await hold(3200);
  }
  async careerEnd() {
    const c = this.d.career, t = TEAMS.find(t => t.id === c.done.club); if (!c.saved) { const p = C.graduate(c); this.d.made.push(p); this.join(p); c.saved = true; this.save(); await this.draftShow(c, t); } this.back = () => this.home();
    this.sheet('ドラフト会議', `<p class="big-res">${c.done.text}</p><div class="dl" style="margin-bottom:14px"><p style="text-align:center"><b>${esc(teamName(t))}</b>${c.champ ? '<br>夏の全国制覇を成しとげた' : ''}</p></div>${this.pcard(c.hero, t)}<p class="note">${esc(t.city)}の一員として、対戦とペナントに出場します。所属は「名鑑」の育成選手から変えられます。</p>`, '<button class="btn" data-a="home">ホーム</button><button class="go" data-a="careerAgain">もう一人育てる</button>');
  }
  join(p) { const o = this.d.orders[p.club]?.order, i = o ? o.findIndex(x => x.pos === p.pos) : -1; if (i >= 0) o[i] = { pid: p.id, pos: p.pos }; } // 保存ずみの打順にも入れる
  careerAgain() { this.d.career = null; this.save(); this.careerNew(); }

  // ---------- 名鑑 ----------
  pcard(p, t) {
    const P = p.pos === 'P', c = onC(t.c1), L = (k, r, w, v) => `<div><span>${k}</span><em class="r${r}">${r}</em><u class="r${r}"><i style="width:${clamp(w, 3, 100)}%"></i></u><span>${v}</span></div>`; const body = P ? [L('球速', rank((p.pit.vel - 120) * 2.6), (p.pit.vel - 120) * 2.4, p.pit.vel), L('制球', rank(p.pit.ctl), p.pit.ctl, p.pit.ctl), L('スタミナ', rank(p.pit.sta), p.pit.sta, p.pit.sta), ...p.pit.pitches.filter(q => q.t !== 'FA').map(q => L(PITCHES[q.t].short, rank(q.lv * 13 + 5), q.lv * 14.2, q.lv))] : BAT_KEYS.map(([k, l]) => L(l, rank(p.bat[k]), p.bat[k], p.bat[k]));
    return `<div class="pcard"><div class="ptop" style="--c:${t.c1};--t:${c}">${this.fc(p, t.c1)}<div><small>${POS_FULL[p.pos]}　${p.throws === 'L' ? '左投' : '右投'}${p.bats === 'L' ? '左打' : '右打'}　#${p.num}</small><b>${esc(p.name)}</b><small>${esc(t.city + t.nick)}${p.from ? '　' + esc(p.from) : ''}</small></div><div class="ov">${overall(p)}<small>総合</small></div></div><div class="abl">${body.join('')}</div>${p.skills.length ? `<div class="sk">${p.skills.map(k => `<p><b>${SKILLS[k].name}</b>${SKILLS[k].desc}</p>`).join('')}</div>` : ''}</div>`;
  }
  book(id = this.d.team) {
    if (typeof id !== 'string') id = this.d.team; this.back = () => this.home(); const T = this.teams(), t = T.find(x => x.id === id), mk = id === 'made'; this.sel = null; const e = this.sheet('選手名鑑', `<div class="segc" data-seg="bt" style="margin-bottom:14px">${[...T.map(x => [x.id, x.abbr]), ['made', '育成']].map(([k, l]) => `<button data-v="${k}" class="${k === id ? 'on' : ''}" style="font-size:13px">${esc(l)}</button>`).join('')}</div><div id="bl"></div>`); this.onSeg = (k, v) => this.book(v); const box = $('#bl', e);
    if (mk) { box.innerHTML = this.d.made.length ? `<div class="rows">${this.d.made.map((p, i) => this.row(p, TEAMS.find(x => x.id === p.club), `madeCard:${i}`)).join('')}</div>` : '<p class="note">まだいません。「一番星ロード」で育てた選手がここに並びます。</p>'; return; }
    const draw = () => { box.innerHTML = `<h3>打順　<small style="font:700 13px var(--body)">${this.edit ? '入れ替える2人を選ぶ' : ''}</small></h3><div class="rows">${t.order.map((o, i) => this.row({ ...t.players[o.pid], pos: o.pos }, t, `bk:${t.id}:${o.pid}`, i + 1, this.sel === o.pid)).join('')}</div><h3>控え</h3><div class="rows">${t.bench.map(i => this.row(t.players[i], t, `bk:${t.id}:${i}`, '', this.sel === i)).join('')}</div><button class="btn" style="margin:12px auto" data-a="bkEdit">${this.edit ? '入れ替えを終える' : '打順を入れ替える'}</button><h3>投手</h3><div class="rows">${[...t.sp, ...t.rp, t.cl].map((i, n) => this.row(t.players[i], t, `bk:${t.id}:${i}`, n < 4 ? '先' : n < 7 ? '中' : '抑')).join('')}</div>`; }; draw(); this.bkDraw = draw; this.bkT = t;
  }
  bkEdit() { this.edit = !this.edit; this.sel = null; this.bkDraw(); }
  bk(tid, pid) {
    const t = this.bkT; if (this.edit && t.players[pid].pos !== 'P') { if (!this.sel) { this.sel = pid; return this.bkDraw(); } const a = t.order.findIndex(o => o.pid === this.sel), b = t.order.findIndex(o => o.pid === pid); if (a >= 0 && b >= 0) [t.order[a], t.order[b]] = [t.order[b], t.order[a]]; else if (a >= 0) { t.bench = t.bench.map(x => x === pid ? this.sel : x); t.order[a] = { pid, pos: t.order[a].pos }; } else if (b >= 0) { t.bench = t.bench.map(x => x === this.sel ? pid : x); t.order[b] = { pid: this.sel, pos: t.order[b].pos }; } this.d.orders[tid] = { order: t.order }; this.sel = null; this.save(); return this.bkDraw(); }
    const s = this.d.season, b = s?.bs[pid], p = s?.ps[pid]; this.modal(this.pcard(t.players[pid], t) + (b || p ? `<div class="dl" style="margin-top:10px"><p>今季　${b && t.players[pid].pos !== 'P' ? `打率${fmtAvg(b.h, b.ab)}　${b.hr}本　${b.rbi}打点　${b.sb}盗塁` : p ? `防御率${fmtERA(p.er, p.outs)}　${p.w}勝${p.l}敗${p.s}S　${p.k}奪三振` : ''}</p></div>` : '') + '<div style="margin-top:12px"><button class="go" data-a="unmodal">とじる</button></div>');
  }
  madeCard(i) { const p = this.d.made[i], t = TEAMS.find(x => x.id === p.club); this.modal(this.pcard(p, t) + `<h3>所属</h3>${seg('club', TEAMS.map(x => [x.id, x.abbr]), p.club)}<div class="stack" style="margin-top:14px"><button class="go" data-a="madeClose">とじる</button><button class="btn" data-a="madeDel:${i}">引退させる</button></div>`); this.onSeg = (k, v) => { if (k === 'club') { p.club = v; this.join(p); this.save(); } else this.book(v); }; }
  madeClose() { this.unmodal(); this.book('made'); }
  madeDel(i) { const p = this.d.made[i]; this.modal(`<h2>${esc(p.name)}を引退させますか</h2><p style="text-align:center">名鑑から消え、元に戻せません。</p><div class="stack" style="margin-top:14px"><button class="btn" data-a="madeCard:${i}">やめておく</button><button class="go" data-a="madeKill:${i}">引退させる</button></div>`); }
  madeKill(i) { this.d.made.splice(i, 1); this.save(); this.madeClose(); }

  // ---------- ホームラン競争・練習 ----------
  derbySetup() { this.back = () => this.home(); this.drPick(false); }
  practice() { this.back = () => this.home(); this.drPick(true); }
  drPick(pr) { const T = this.teams(), t = T.find(x => x.id === this.d.team); this.sheet(pr ? '打撃練習' : 'ホームラン競争', `<p class="note" style="margin:0 auto 12px">${pr ? '球数制限なし。タイミングとコースの感覚をつかめます。' : `10球勝負。飛距離がそのまま得点になり、連発でボーナスがつきます。自己最高は${this.d.rec.derby}点（${this.d.rec.dhr}本）。`}</p><h3>むずかしさ</h3>${seg('diff', Object.entries(DIFF).map(([k, v]) => [k, v.name]), this.set.diff)}<h3>打者をえらぶ</h3><div class="rows">${t.order.map((o, i) => this.row({ ...t.players[o.pid], pos: o.pos }, t, `drStart:${o.pid}:${pr ? 1 : ''}`, i + 1)).join('')}</div>`); this.onSeg = (k, v) => { this.set.diff = v; this.save(); }; }
  async drStart(pid, pr) { const T = this.teams(), g = derbyGame(T, this.d.team, pid, this.set.diff, nowTime()); this.close(); clearInterval(this.hs); this.sound.stop(); await this.fonts(g); this.match = new Derby(this, { game: g, practice: !!pr, onEnd: s => { this.match.destroy(); this.match = null; const R = this.d.rec, best = s.pts > R.derby; R.derby = Math.max(R.derby, s.pts); R.dhr = Math.max(R.dhr, s.hr); R.far = Math.max(R.far, s.best); this.save(); this.back = () => this.home(); this.sheet('ホームラン競争', `<p class="big-res">${s.pts}点</p><div class="dl">${best && s.pts ? '<p style="text-align:center"><b>自己新記録</b></p>' : ''}<p>本塁打 <b>${s.hr}本</b></p><p>最長飛距離 <b>${s.best}m</b></p><p>最多連発 <b>${s.maxc}</b></p><p>自己最高 <b>${R.derby}点</b></p></div>`, `<button class="btn" data-a="home">ホーム</button><button class="go" data-a="drStart:${pid}:">もう一度</button>`); } }); }

  // ---------- 遊び方・設定 ----------
  howto() { this.back = () => this.home(); this.sheet('遊び方', `<div class="how"><div><b>打つ</b><p>画面のどこでも、指をすべらせるとカーソルが動きます。<strong>離すとスイング</strong>。指を離して待っていたなら、<strong>タップでスイング</strong>です。見送るときは指を置いたままにします。</p><p>黄色い輪は球が来る場所。<strong>輪が重なる瞬間に離す</strong>と芯に当たります。カーソルを球の少し下に置くと打球が上がります。</p></div><div><b>強振・ミート・バント</b><p>強振は打球が伸びるかわりに、カーソルもタイミングの幅も小さくなります。早く振ると引っぱり、遅いと流し打ちです。</p></div><div><b>ねらい球</b><p>「速い球」か「曲がる球」に決めておくと、当たればカーソルが広がり、外れるとせまくなります。%は、その投手がこの試合で投げた割合です。もう一度押すと解除できます。</p></div><div><b>投げる</b><p>球種を選び、画面をなぞって狙いを決めます。「投げる」を長押しすると輪がちぢみ、<strong>重なる瞬間に離す</strong>とベストピッチ。点線は変化の軌道です。打者は最近の6球を覚えています。<strong>同じ球や同じコースを続けると読まれます</strong>。低い球はゴロ、高い球はフライになりやすくなります。</p></div><div><b>守る</b><p>野手は自動で追います。塁のボタンを押すと送球先を選べます。「タップで飛びつく」が出たら、輪が重なる瞬間にタップするとファインプレーになります。</p></div><div><b>走る</b><p>打球中に「すすめ」「とまれ」で指示できます。投球の前に「盗塁」を押すとスタートします。%は成功の目安です。</p></div><div><b>選手を育てる</b><p>「一番星ロード」には、恋と仲間の物語をじっくり楽しむ<strong>大学編</strong>と、短時間で育てる<strong>高校編</strong>があります。大学編では練習で経験点をため、好きな能力や特性にかえます。街で出会った人とは、デートや贈り物で仲よくなれます。</p></div><div><b>数分だけ遊ぶ</b><p>「勝負どころ」を選ぶと、チャンスとピンチだけ呼び出されます。試合は1打席ごとに自動保存され、いつ閉じても続きから遊べます。</p></div><div><b>パソコンで遊ぶ</b><p>マウスで狙ってクリック、または矢印キーとスペースキー。Z・X・Cで打ち方、数字キーで球種を選べます。</p></div></div>`); }
  settings() {
    this.back = () => this.home(); const s = this.set, r = this.d.rec, R = (id, l) => `<label for="${id}">${l}</label><input id="${id}" type="range" min="0" max="1" step=".05" value="${s[id]}">`; const e = this.sheet('設定', `<div class="set">${R('bgm', '応援・BGM')}${R('se', '効果音')}<span>実況の声</span>${seg('voice', [[1, 'オン'], [0, 'オフ']], s.voice ? 1 : 0)}<span>振動</span>${seg('vibe', [[1, 'オン'], [0, 'オフ']], s.vibe ? 1 : 0)}<span>画質</span>${seg('quality', [['low', '軽い'], ['auto', '自動'], ['high', '高い']], s.quality)}<label for="lag">タイミング</label><input id="lag" type="range" min="-40" max="100" step="10" value="${s.lag || 0}"></div><p class="note" id="ln"></p><p class="note">画質は次に開いたときから変わります。</p><h3>記録</h3><div class="dl"><p>通算 <b>${r.w}勝 ${r.l}敗 ${r.t}分</b></p><p>日本一 <b>${r.champ}回</b>　チーム本塁打 <b>${r.hr}本</b></p><p>ホームラン競争 <b>${r.derby}点</b>　最長 <b>${r.far}m</b></p></div><h3>セーブデータ</h3><p class="note" style="margin-bottom:8px">データはこの端末のブラウザに保存されています。長く遊ばないとブラウザが消すことがあるので、ホーム画面に追加して遊ぶと安心です。機種変更のときは、文字列をコピーして新しい端末で読み込んでください。</p><textarea id="sv" rows="3" aria-label="セーブデータ" placeholder="ここに貼り付けて読み込み"></textarea><div class="segc" style="background:none;padding:0;gap:10px;margin-top:10px"><button class="btn" data-a="exportSave">コピー</button><button class="btn" data-a="importSave">読み込む</button></div><p class="note" id="sm"></p>`);
    for (const k of ['bgm', 'se']) $('#' + k, e).oninput = v => { s[k] = +v.target.value; this.saveSet(); if (k === 'bgm') { if (s.bgm > 0 && !this.sound.cur) this.sound.bgm(); } else this.sound.ui(0); }; const ln = () => { $('#ln', e).textContent = `タイミング ${s.lag > 0 ? '+' : ''}${s.lag || 0}ミリ秒。輪に合わせても「おそい」が続くなら右へ、「はやい」が続くなら左へ動かしてください。`; }; ln(); $('#lag', e).oninput = v => { s.lag = +v.target.value; this.save(); ln(); }; this.onSeg = (k, v) => { s[k] = k === 'quality' ? v : v === '1'; this.save(); if (k === 'voice' && s.voice) this.sound.say('プレイボール'); };
  }
  async exportSave() { const t = btoa(unescape(encodeURIComponent(JSON.stringify(this.d)))); $('#sv').value = t; try { await navigator.clipboard.writeText(t); $('#sm').textContent = 'コピーしました。'; } catch { $('#sv').select(); $('#sm').textContent = '上の文字列を選んでコピーしてください。'; } }
  importSave() { try { const j = JSON.parse(decodeURIComponent(escape(atob($('#sv').value.trim())))); if (j.v !== 1 || !j.set) throw 0; this.suspend(null); localStorage.setItem(KEY, JSON.stringify(j)); location.reload(); } catch { $('#sm').textContent = '読み込めませんでした。文字列が途中で切れていないか確かめてください。'; } }
}
const app = window.app = new App();
// 球場の広告や胸のロゴは絵として描くので、最初に使う文字だけ書体を先に読む
Promise.race([document.fonts?.load ? document.fonts.load('40px "Dela Gothic One"', 'カットバセ！ナイン製菓電機まんぷく食堂白球タイムズみなと銀行ーラ飴七回ビルはやて急★0123456789' + TEAMS.map(t => t.city + t.nick).join('')).catch(() => { }) : 0, wait(1800)]).then(async () => { try { app.home(); } catch (e) { console.error(e); try { localStorage.setItem(KEY + '.bak', localStorage.getItem(KEY)); } catch { } Object.assign(app.d, { team: 'sky', season: null, career: null, campus: null, made: [], orders: {} }); app.home(); } await wait(60); app.booted = true; $('#boot').classList.add('off'); setTimeout(() => $('#boot').remove(), 500); });
if ('serviceWorker' in navigator && location.protocol === 'https:' && /github\.io$|localhost/.test(location.hostname)) {
  // 新しい版が届いていたら、試合中でないときだけ切り替えて読み直す
  const sw = navigator.serviceWorker, had = !!sw.controller; let done = false; sw.addEventListener('controllerchange', () => { if (had && !done && !app.match) { done = true; location.reload(); } });
  sw.register('sw.js').then(r => { const go = () => { if (had && r.waiting && !app.match) r.waiting.postMessage('skip'); }; go(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', go)); return r.update(); }).catch(() => { });
}
