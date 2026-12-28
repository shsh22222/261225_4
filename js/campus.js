// 大学編「潮風の900日」の画面: 会話シーン、拠点、練習、街とデート、能力アップ、試合、エンディング
import * as K from './core/campus.js';
import { byId, SCENES, DATE_LINES, CHEER } from './core/story.js';
import { portrait, faceIcon } from './render/portrait.js';
import { backdrop } from './render/backdrop.js';
import { TEAMS, SKILLS, PITCHES, BAT_KEYS, POS_NAME, POS_FULL, rank, makeFace, teamName, overall } from './core/data.js';
import { RNG, clamp, wait } from './core/util.js';
import { lineScore } from './match.js';
import { bonusOf } from './challenge.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BACK = '<button class="back" data-a="back" aria-label="もどる"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l-8 8 8 8"/></svg></button>';
const seg = (name, opts, v) => `<div class="segc" data-seg="${name}">${opts.map(([k, l]) => `<button data-v="${k}" class="${String(k) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const NAMES = { ...Object.fromEntries(Object.entries({ ...K.GIRLS, ...K.MATES }).map(([k, v]) => [k, v.name])), kujo: '九条 司', kurobe: '黒部 理事', scout: 'ソフト帽の男', hakase: '宙野 博士' };
const COL = { minato: '#27345f', akari: '#c4560f', sumire: '#6d4fa8', rin: '#8a2a3a', kujo: '#3a3f4c', kurobe: '#4a4a52', scout: '#6a4c2c', hakase: '#2c6c58' };
const heart = (n, of = 5) => `<span class="hrt" aria-label="好感度${n}">${'♥'.repeat(n)}<i>${'♥'.repeat(of - n)}</i></span>`;
const chip = x => `<span class="${x.bad ? 'dn' : ''} ${x.k === 'love' ? 'lv' : x.k === 'skill' ? 'sk' : ''}" ${K.PT_COL[x.k] && !x.bad ? `style="--p:${K.PT_COL[x.k]}"` : ''}>${esc(x.t)}</span>`;
const costHTML = (c, q) => Object.entries(q).map(([k, n]) => `<i class="${c.pt[k] < n ? 'no' : ''}" style="--p:${K.PT_COL[k]}">${K.ptName(k, c.P)}${n}</i>`).join('');
const TIPS = {
  minato: ['「水分補給の時刻です。二百ミリリットル、どうぞ」', '「今日の調子を、数字で聞いてもいいですか」', '「……見ています。記録のために。ええ、記録のために」', '「昨日より、〇・二秒早くここに来ましたね」'],
  akari: ['「今日もいい声、出てるよー！」', '「がんばれー！　休むのも、がんばれー！」', '「ね、終わったら川まで競走しよ！」', '「見てるだけで、おなかすいてきちゃった」'],
  sumire: ['「足音が、昨日より明るいですわ」', '「わたくしのことは、お気になさらず。……少しだけ、なさって」', '「いまの一球、きれいなミの音でしたわ」', '「練習の音を聞きながら、譜面を書いておりますの」'],
  rin: ['「道具、ちゃんと拭いたか」', '「……差し入れ。べつに、ついでだし」', '「無理すんな。割れる前に、休ませな」', '「いい顔になってきたじゃん。……道具の話だよ」'],
};

export class Campus {
  constructor(app) { this.app = app; this.tok = 0; addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !app.mod && $('.vn') && !$('.vch.on') && !e.target.closest?.('button')) { e.preventDefault(); this.tap(); } }); }
  get c() { return this.app.d.campus; } get snd() { return this.app.sound; }
  get album() { const a = this.app.d.album ||= {}; a.seen ||= {}; a.end ||= {}; a.titles ||= {}; return a; }
  save() { this.app.save(); }
  stop() { this.tok++; clearInterval(this.ty); clearInterval(this.ri); this.pend = null; }

  // ---------- シナリオ選択 ----------
  road() {
    this.stop(); const a = this.app, c = this.c, h = a.d.career, n = Object.keys(this.album.seen).length; a.back = () => a.home(); a.world.render(.01);
    a.sheet('一番星ロード', `<button class="scn" data-a="cp:enter"><div class="im">${backdrop('gate', 'day', 4)}<div class="row4">${['sumire', 'minato', 'akari', 'rin'].map(g => portrait(g, g === 'akari' ? 'joy' : 'smile')).join('')}</div></div><div class="tx"><small>大学編</small><b>潮風の900日</b><p>廃部寸前の野球部で、日本一とプロをめざす。仲間、ライバル、そして恋。</p>${c ? `<em>つづきから　${esc(c.hero.name)}　${c.done ? '卒業' : K.when(c.t).label}</em>` : '<em>はじめる　通しで1〜2時間・いつでも中断できます</em>'}</div></button>
      <button class="scn mini" data-a="career"><div class="tx"><small>高校編</small><b>最後の夏</b><p>3年間をさっと育てる短い物語。</p><em>${h ? `つづきから　${esc(h.hero.name)}` : 'はじめる　20分ほど'}</em></div></button>
      <button class="btn" data-a="cp:albumSheet" style="margin-top:14px">思い出アルバム　${n}場面</button>`);
  }
  enter() { const c = this.c; if (!c) return this.create(); this.album.name = c.hero.name; if (c.done && c.saved) return this.ending(); this.loop(); }
  create() {
    const a = this.app, r = new RNG(), o = this.co = { name: '', pos: 'CF', bats: 'R', throws: 'R', type: 'con', slot: 'over', fs: Array.from({ length: 8 }, () => makeFace(r)), fi: 0 }; a.back = () => this.road(); const e = a.sheet('主人公をつくる', '', '<button class="go" data-a="cp:begin">潮ノ宮大学へ</button>');
    const draw = () => { const P = o.pos === 'P', T = K.TYPES[P ? 'P' : 'B']; if (!T[o.type]) o.type = P ? 'vel' : 'con'; $('.body', e).innerHTML = `<h3>名前</h3><input type="text" id="hn" maxlength="5" placeholder="例: 星野" value="${esc(o.name)}" autocomplete="off" aria-label="名前"><h3>顔</h3><div class="face">${o.fs.map((f, i) => `<button class="${i === o.fi ? 'on' : ''}" data-f="${i}" aria-label="顔${i + 1}" style="background-image:url(${a.face({ face: f }, K.UNIV.c1)})"></button>`).join('')}</div><h3>役割</h3>${seg('role', [['B', '野手'], ['P', '投手']], P ? 'P' : 'B')}${P ? `<h3>投げ方</h3>${seg('slot', [['over', '上手'], ['three', '斜め'], ['side', '横手']], o.slot)}` : `<h3>守備位置</h3>${seg('pos', ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'].map(k => [k, POS_NAME[k]]), o.pos)}`}<h3>得意</h3>${seg('type', Object.entries(T).map(([k, v]) => [k, v[0]]), o.type)}<h3>利き</h3>${P ? seg('throws', [['R', '右投げ'], ['L', '左投げ']], o.throws) : seg('bats', [['R', '右打ち'], ['L', '左打ち']], o.bats)}<p class="note">登場人物は全員20歳前後の大学生です。恋の相手はだれを選んでも、だれも選ばなくてもかまいません。</p>`; $('#hn', e).oninput = v => { o.name = v.target.value; }; $('.face', e).onclick = v => { const b = v.target.closest('button'); if (b) { o.fi = +b.dataset.f; this.snd.ui(0); $$('.face button', e).forEach(x => x.classList.toggle('on', x === b)); } }; }; draw();
    a.onSeg = (k, v) => { if (k === 'role') { o.pos = v === 'P' ? 'P' : 'CF'; draw(); } else o[k] = v; if (k === 'throws') o.bats = v; };
  }
  begin() { const o = this.co, a = this.app; o.name = (o.name || '').replace(/[<>"'&{}]/g, '').trim() || '一番星'; if (o.pos === 'P') o.bats = o.throws; a.dropSus('campus'); a.d.campus = K.newCampus({ ...o, face: o.fs[o.fi], plus: bonusOf(a.d.stars) }); this.album.name = o.name; this.save(); this.loop(); }

  // ---------- 会話シーン ----------
  async scene(id, o = {}) { // 途中で閉じても、次に開いたとき最初から見直せる(効果は最後にまとめて保存)
    const s = o.nodes ? { id: id, kind: o.kind || 'date', who: o.who, title: o.title || '', lines: o.nodes } : byId[id]; if (!s) return; const tok = ++this.tok, a = this.app, live = !o.replay, c = live ? this.c : this.dummy(s); if (live) this.snap = JSON.stringify(c);
    this.sc = { old: !live || !!this.album.seen[id], s, c, live, skip: false, tok, m: live ? K.when(c.t).m : 5, who: null, wear: null }; clearInterval(a.hs); a.back = () => this.leave(); const msg = s.kind === 'msg';
    const e = a.open(msg ? `<div class="vbg">${backdrop('room', 'night')}</div><div class="phone"><header>${faceIcon(s.who, 'smile')}<b>${esc(NAMES[s.who])}</b></header><div class="log" aria-live="polite"></div><div class="vch"></div></div>` : `<div class="vbg"></div><div class="vpt"></div><div class="vfx"></div><div class="vch"></div><div class="vbox"><h4></h4><p aria-live="polite"></p><i class="nx"></i></div><div class="vtop"><span>${esc(s.title)}</span><button data-vskip>スキップ</button></div>`, 'vn' + (msg ? ' msg' : '')); a.cover = true; if (!s.title && $('.vtop span', e)) $('.vtop span', e).remove();
    e.addEventListener('click', ev => { if (ev.target.closest('[data-vskip]')) { this.sc.skip = true; this.snd.ui(1); } else if (ev.target.closest('.vch button')) return; this.tap(); }); this.sc.e = e; if (!msg) this.bg(s.lines.find(n => n.t === 'bg') || { bg: 'gate', time: 'day' });
    this.snd.story?.(['breakup', 'lonely1', 'lonely2', 'jealous'].includes(s.id) ? 'sad' : ['route', 'conf', 'confng', 'meet', 'season', 'town', 'bd', 'ep', 'date', 'msg'].includes(s.kind) ? 'love' : 'day');
    await this.run(s.lines); await this.after(s); const H = this.sc.big ? 2800 : 1000, left = H - (performance.now() - (this.sc.last || 0)); if (this.sc.last && left > 60 && (this.sc.big || !this.sc.skip)) await this.pause(left); // 最後の効果を読む間 if (tok !== this.tok) return new Promise(() => { });
    if (live) { K.finish(c, id); if (!o.nodes) this.album.seen[id] = 1; this.save(); }
  }
  dummy(s) { const c = K.newCampus({ name: this.album.name || '一番星', pos: 'CF', bats: 'R', throws: 'R', type: 'con', seed: 1 }); for (const g in K.GIRLS) { c.met[g] = 1; c.step[g] = 3; c.love[g] = 60; } c.lover = s.who && K.GIRLS[s.who] ? s.who : 'minato'; c.flag.spring = 1; return c; }
  async after(s) { const { c, live } = this.sc; if (!live || !/^(fes|xm)_/.test(s.id) || !s.who || !K.canConfess(c, s.who)) return; const i = await this.choose([{ l: `想いを伝える　${heart(Math.round(K.confessRate(c, s.who) * 5))}`, html: 1 }, { l: 'まだ胸にしまっておく' }]); if (i === 0) await this.sub(this.confessId(s.who)); }
  confessId(g) { const c = this.c, r = new RNG(c.seed), ok = r.next() < K.confessRate(c, g); c.seed = r.s; return (ok ? 'conf_' : 'confng_') + g; }
  async sub(id) { const s = byId[id]; if (!s) return; await this.run(s.lines); if (this.sc.live) { K.finish(this.sc.c, id); this.album.seen[id] = 1; } await this.after(s); }
  leave() { this.app.modal('<h2>ここで中断しますか</h2><p style="text-align:center">この会話は、次に開いたとき最初から見られます。</p><div class="stack" style="margin-top:14px"><button class="go" data-a="unmodal">つづける</button><button class="btn" data-a="cp:quitScene">中断する</button></div>'); }
  quitScene() { const live = this.sc?.live; this.stop(); this.app.unmodal(); if (live && this.snap) this.app.d.campus = JSON.parse(this.snap); this.snd.bgm(); live ? this.app.home() : this.albumSheet(); }
  tap() { if (this.typing) return this.typing(); const p = this.pend; this.pend = null; p?.(); }
  pause(ms) { const t = this.sc.tok; return new Promise(r => { let done = false; const go = () => { if (!done && t === this.tok) { done = true; this.pend = null; r(); } }; this.pend = go; if (ms) setTimeout(go, ms); }); }
  txt(x) { return x.replaceAll('{名}', this.sc.c.hero.name); }
  bg(n) { const e = this.sc.e, w = this.sc.wear; this.sc.wear = n.wear || null; this.sc.bgn = n; $('.vbg', e).innerHTML = backdrop(n.bg, n.time, this.sc.m); if (this.sc.who && w !== this.sc.wear) this.sc.who = null; }
  pose(who, mood) {
    const { e, m, bgn, wear } = this.sc, el = $('.vpt', e); if (!el) return; const w = wear || (K.GIRLS[who] && [12, 1, 2].includes(m) && ['gate', 'street', 'river', 'sea', 'park', 'view', 'shrine', 'xmas'].includes(bgn?.bg) ? 'coat' : ''), key = who + mood + w; if (this.sc.key === key && this.sc.who === who) return; const same = this.sc.who === who; this.sc.key = key; this.sc.who = who; el.innerHTML = portrait(who, mood, w); el.classList.toggle('hop', same && ['joy', 'surprise'].includes(mood)); if (!same) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  }
  async say(name, col, text) {
    const { e, skip } = this.sc, h = $('.vbox h4', e), p = $('.vbox p', e), box = $('.vbox', e); h.textContent = name || ''; h.style.display = name ? '' : 'none'; h.style.background = col || '#141d33'; box.classList.toggle('nar', !name); box.classList.remove('rdy'); $('.vpt', e).classList.toggle('dim', !name && !!this.sc.who); const T = this.txt(text); if (skip) { p.textContent = T; return wait(20); }
    $('.vpt', e).classList.toggle('talk', !!name); let i = 0; p.textContent = ''; const rest = document.createElement('span'), sh = document.createElement('span'); rest.style.opacity = 0; rest.textContent = T; p.append(sh, rest); await new Promise(r => { const end = () => { clearInterval(this.ty); this.typing = null; p.textContent = T; r(); }; this.typing = end; clearInterval(this.ty); this.ty = setInterval(() => { i++; sh.textContent = T.slice(0, i); rest.textContent = T.slice(i); if (i % 3 === 0 && name) this.snd.blip?.(name); if (i >= T.length) end(); }, 26); });
    $('.vpt', e)?.classList.remove('talk'); box.classList.add('rdy'); if (this.sc.skip) return; await this.pause();
  }
  chips(list) {
    const { e, live } = this.sc; if (!live || !list.length) return; const el = $('.vfx', e); this.sc.last = performance.now(); this.sc.big = list.some(x => x.k === 'skill'); if (this.sc.big) { this.snd.jingle('get'); this.hearts(18); } else if (list.some(x => x.k === 'love' && !x.bad)) { this.hearts(6); this.snd.ui(2); } else if (list.some(x => !x.bad)) this.snd.ui(2); else this.snd.gauge('bad'); if (!el) { const l = $('.log', e); l.insertAdjacentHTML('beforeend', `<div class="vfx in">${list.map(chip).join('')}</div>`); l.scrollTop = 1e5; return; } const d = document.createElement('div'); d.innerHTML = list.map(chip).join(''); el.replaceChildren(d); setTimeout(() => d.remove(), 3600);
  }
  hearts(n) { const e = this.sc.e; for (let i = 0; i < n; i++) { const h = document.createElement('b'); h.className = 'hf'; h.textContent = '♥'; h.style.cssText = `left:${18 + Math.random() * 64}%;animation-delay:${Math.random() * .7}s;font-size:${18 + Math.random() * 26}px`; e.append(h); setTimeout(() => h.remove(), 3200); } }
  choose(opts) { // 選ばれた番号を返す
    const el = $('.vch', this.sc.e), t = this.sc.tok; el.innerHTML = opts.map((o, i) => `<button data-i="${i}">${o.html ? o.l : esc(this.txt(o.l))}${o.p ? `<small>成功 ${o.p}%</small>` : ''}</button>`).join(''); el.classList.add('on'); return new Promise(r => { el.onclick = v => { const b = v.target.closest('[data-i]'); if (!b || t !== this.tok) return; el.onclick = null; el.classList.remove('on'); el.innerHTML = ''; this.snd.ui(0); r(+b.dataset.i); }; });
  }
  async run(nodes) {
    const { s, c, tok } = this.sc, msg = s.kind === 'msg'; for (const n of nodes) {
      if (tok !== this.tok) return new Promise(() => { }); if (n.if && !K.cond(c, n.if)) continue;
      if (n.t === 'bg') { if (!msg && n !== this.sc.bgn) this.bg(n); }
      else if (n.t === 'say') { if (msg) await this.bubble(n); else { this.pose(n.who, n.mood); await this.say(NAMES[n.who], COL[n.who] || '#0b7d78', n.x); } }
      else if (n.t === 'nar') { if (msg) this.note(n.x); else await this.say('', '', n.x); }
      else if (n.t === 'fx') this.chips(K.apply(c, n.fx));
      else if (n.t === 'ch') {
        const o = n.opts[await this.choose(n.opts)]; if (!this.sc.old) this.sc.skip = false; // 初めて見る場面では、選んだあとの返事をかならず見せる
        if (msg) this.mine(o.l); let b = o; if (o.p) { const r = new RNG(c.seed + Math.imul(n.opts.indexOf(o) + 1, 7919)), ok = r.next() * 100 < o.p; c.seed = r.s; if (!ok) b = o.ng; } const f = K.apply(c, b.fx || ''); if (o.item && c.items[o.item]) c.items[o.item]--; if (!msg) this.chips(f); await this.run(b.lines); if (msg) this.chips(f);
      }
      else if (n.t === 'who') { const O = K.inviteOptions(c, n.pre, n.min), o = O[await this.choose(O)]; K.apply(c, o.fx); await this.sub(o.go); }
      else if (n.t === 'gift') await this.run([{ t: 'ch', opts: K.giftOptions(c, n.who) }]);
      else if (n.t === 'each') { for (const g in K.GIRLS) if (c.met[g] && c.love[g] >= n.min) await this.run(byId[n.pre + '_' + g].lines); }
    }
  }
  // --- 携帯のメッセージ ---
  async bubble(n) {
    const l = $('.log', this.sc.e), t = this.sc.tok, put = (x, k) => { const d = document.createElement('div'); d.className = 'bb ' + k; d.textContent = x; l.append(d); l.scrollTop = 1e5; return d; }; const X = this.txt(n.x), re = /「((?:[^「」]|「[^」]*」)*)」/g; let m, end = 0; while (m = re.exec(X)) { const d = put('・・・', 'th'); await wait(this.sc.skip ? 60 : 520 + Math.min(700, m[1].length * 14)); if (t !== this.tok) return; d.className = 'bb'; d.textContent = m[1]; l.scrollTop = 1e5; this.snd.ui(1); end = re.lastIndex; await wait(260); } const tail = X.slice(end).trim(); if (tail) this.note(tail);
  }
  mine(x) { const l = $('.log', this.sc.e), d = document.createElement('div'); d.className = 'bb me'; d.textContent = x; l.append(d); l.scrollTop = 1e5; }
  note(x) { const l = $('.log', this.sc.e), d = document.createElement('p'); d.textContent = this.txt(x); l.append(d); l.scrollTop = 1e5; }

  // ---------- 1ターンの流れ ----------
  async loop(flash) {
    const c = this.c; while (c.q.length) { const id = c.q[0], m = byId[id]?.kind === 'msg'; await this.scene(id); if (m) await this.endMsg(); } if (c.t >= K.TURNS) return this.finale(); this.hub(flash);
  }
  endMsg() { const e = this.sc.e, t = this.sc.tok, b = document.createElement('button'); b.className = 'go'; b.textContent = 'とじる'; $('.phone .vch', e).replaceChildren(b); $('.phone .vch', e).classList.add('on'); return new Promise(r => { b.onclick = () => { if (t === this.tok) { this.snd.ui(1); r(); } }; }); }
  hero3d(clip = 'wait', mood = 'normal', o = {}) { return this.app.heroScene(clip, mood, { who: this.c, team: K.UNIV, st: 'bay', time: this.c.t % 2 ? 'dusk' : 'day', ...o }); }
  hub(flash = []) {
    this.stop(); const a = this.app, c = this.c, w = K.when(c.t), P = c.P, T = K.TRAIN[P ? 'P' : 'B'], G = K.gameAt(c), nx = K.nextGame(c), fr = K.failRate(c), md = [['絶不調', '#5a4a9c'], ['不調', '#2b72b8'], ['ふつう', '#5d7a3c'], ['好調', '#d9741a'], ['絶好調', '#d9263a']][c.mood + 2]; a.back = () => a.home(); clearInterval(a.hs); this.hero3d(c.hurt ? 'sad' : 'wait', c.hurt ? 'sad' : 'normal'); if (a.set.bgm > 0) this.snd.bgm(); this.snd.crowd(.05);
    const g = c.lover || K.known(c).filter(k => c.love[k] >= 45).sort((x, y) => c.love[y] - c.love[x])[0], tip = g && TIPS[g][c.t % 4], up = K.affordable(c);
    const game = G && (() => { const n = c.gn || 0, R = G.rounds?.[n], op = R ? R[1] : G.opp; return `<div class="gm"><small>${esc(G.name)}${R ? '　' + R[0] : ''}</small><b>潮ノ宮大　対　${op[0]}大</b><p>${G.kujo ? (P ? '四番は九条司。力でねじふせろ。' : '先発は九条司。約束のマウンドだ。') : '調子と体力をととのえてのぞもう。'}　${c.coach >= 65 ? '監督の信頼が厚く、中軸をまかされた。' : c.coach < 22 ? 'まだ監督の信頼は薄い。結果で見せよう。' : ''}</p></div><button class="go" data-a="cp:game">${P ? '終盤のマウンドへ' : '試合にのぞむ'}</button><div class="sub3"><button class="btn ${up ? 'hot' : ''}" data-a="cp:growSheet">のばす</button><button class="btn" data-a="cp:items">持ち物</button><button class="btn" data-a="cp:gameAuto">おまかせ</button></div>`; })();
    a.open(`<div class="ctop">${BACK}<div class="d"><b>${w.label}</b><small>${G ? '試合の日' : K.camp(c) ? '夏合宿中！　経験点アップ' : nx !== undefined ? `${esc(K.GAMES[nx].name.replace('との練習試合', '戦').split(' ').pop())}まで${nx - c.t}回` : 'ドラフト会議まで あと少し'}${c.hurt ? '　ケガ' : ''}</small><small>${c.yen.toLocaleString()}円<span>　監督の評価 ${c.coach}</span></small></div><div class="hpb"><div>体力<u><i style="width:${c.hp / K.maxHp(c) * 100}%"></i></u></div><div>調子<span class="mood" style="background:${md[1]}">${md[0]}</span></div></div></div>
      ${tip ? `<button class="side" data-a="cp:people:${g}"><p>${esc(tip.replaceAll('{名}', c.hero.name))}</p>${portrait(g, c.lover === g ? 'smile' : 'normal', [12, 1, 2].includes(w.m) ? 'coat' : '')}</button>` : ''}
      <div class="cbot cu"><div class="pts">${K.PT.map(k => { const u = flash.find(x => x.k === k); return `<div class="${u ? 'up' : ''}" style="--p:${K.PT_COL[k]}"><i>${K.ptName(k, P)}</i><b>${c.pt[k]}</b></div>`; }).join('')}</div>${game || `<div class="trs">${Object.keys(T).map(k => { const p = K.preview(c, k); return `<button class="${p.tg.length ? 'sy' : ''}" data-a="cp:train:${k}"><b>${T[k][0]}<em>Lv${p.lv}</em></b><small>${Object.entries(p.gain).slice(0, 5).map(([q, n]) => k === 'gam' ? '' : `${K.ptName(q, P)}+${n}`).join(' ')}${k === 'gam' ? `全部+${p.gain.pw}` : ''}</small><span class="ms">${p.ms.concat(p.mi ? ['minato'] : []).slice(0, 4).map(m => faceIcon(m)).join('')}</span></button>`; }).join('')}</div>
      <div class="sub4">${c.hurt ? '<button class="btn hot" data-a="cp:act:heal">治療</button>' : '<button class="btn" data-a="cp:act:rest">休む</button>'}<button class="btn" data-a="cp:townSheet">街へ</button><button class="btn lv" data-a="cp:dateSheet">会う</button><button class="btn" data-a="cp:act:work">バイト</button></div><div class="sub3"><button class="btn ${up ? 'hot' : ''}" data-a="cp:growSheet">のばす</button><button class="btn" data-a="cp:items">持ち物</button><button class="btn" data-a="cp:menu">メニュー</button></div>${fr > 0 ? `<p class="note" style="text-align:center">体力が少ない。練習の失敗率 ${Math.round(fr)}%${c.items.charm ? '（お守りあり）' : ''}</p>` : ''}`}</div>`, 'car');
    this.guide();
  }
  guide() { // はじめの3ターンだけ、次にすることを教える
    const c = this.c, m = { 0: '練習をえらぶと「経験点」がたまります。顔が出ている練習は、仲間と絆が深まります。', 1: 'たまった経験点は「のばす」で能力にかえましょう。ためておいても消えません。', 2: '「街へ」出ると新しい出会いがあります。仲よくなると「会う」でデートに誘えます。' }[c.t]; if (!m || c.tip === c.t) return; const d = document.createElement('div'); d.className = 'guide'; d.textContent = m; $('.cbot', this.app.cur)?.before(d); c.tip = c.t;
  }
  async result(r, clip, mood) { // 行動の演出 → 結果
    const a = this.app, c = this.c, scr = a.cur; for (const q of ['.cbot', '.back', '.side', '.guide']) { const x = $(q, scr); if (x) x.style.visibility = 'hidden'; } const f = this.hero3d(clip, mood); if (clip === 'run') { let n = 0; clearInterval(this.ri); this.ri = setInterval(() => { f.phase += .3; if (n++ > 120) clearInterval(this.ri); }, 16); } if (clip === 'swing') setTimeout(() => this.snd.hit(.9), 130); if (clip.startsWith('pitch')) { setTimeout(() => this.snd.swing(), 1050); setTimeout(() => this.snd.mitt(1), 1450); }
    K.advance(c); this.save(); const t = this.tok; await wait(clip.startsWith('pitch') ? 1500 : 750); if (a.cur !== scr || t !== this.tok) return; if (r.tag?.length) a.world.confetti(['#ffd21f', '#0b7d78', '#fff']); if (r.fx.some(x => !x.bad)) this.snd.jingle('up');
    const e = a.modal(''); e.style.placeItems = 'end center'; e.style.background = 'rgba(10,16,30,.2)'; e.firstChild.className = 'talk'; e.firstChild.innerHTML = `${r.tag?.length ? `<div class="tagm">${r.tag.map(m => faceIcon(m, 'joy')).join('')}<b>息ぴったり！</b></div>` : ''}<p>${esc(r.text)}</p><div class="fx vfx in">${r.fx.map(chip).join('')}</div><button class="go" style="margin-top:8px">つぎへ</button>`; e.onclick = () => { this.snd.ui(0); a.unmodal(); clearInterval(this.ri); this.loop(r.fx); };
  }
  train(k) { const c = this.c, r = K.train(c, k), cl = K.TRAIN[c.P ? 'P' : 'B'][k][2]; this.result(r, r.bad ? 'sad' : cl === 'pitch' ? 'pitch_' + c.hero.slot : cl, r.bad ? 'sad' : 'normal'); }
  act(k) { const c = this.c, r = K[k](c); this.result(r, k === 'work' ? 'run' : 'stand', 'normal'); }

  // ---------- 街へ ----------
  townSheet() { const c = this.c; this.app.modal(`<h2>どこへ行く？</h2><div class="plc">${Object.entries(K.PLACES).map(([k, p]) => `<button data-a="cp:town:${k}"><div>${backdrop(p.bg, c.t % 2 ? 'dusk' : 'day', K.when(c.t).m)}${p.girl && c.met[p.girl] ? faceIcon(p.girl, 'smile') : ''}</div><b>${p.name}</b><small>${p.girl ? (c.met[p.girl] ? `${K.GIRLS[p.girl].short}に会えそう` : 'だれかいるかも') : '運だめし'}</small></button>`).join('')}</div><p class="note">体力が少し回復し、1回ぶんの時間が進みます。</p><button class="btn" data-a="unmodal" style="margin-top:8px">やめる</button>`); }
  async town(k) { const c = this.c; this.app.unmodal(); const id = K.town(c, k), fx = K.townFx(c, k); await this.scene(id); this.finishTurn(fx); }
  finishTurn(fx) { const c = this.c, f = fx ? K.apply(c, fx) : []; K.advance(c); this.save(); this.loop(f); }
  dateSheet() {
    const c = this.c, L = K.known(c); this.app.modal(`<h2>だれに会う？</h2><div class="grl">${L.map(g => { const ok = c.step[g] >= 1; return `<button data-a="cp:dateWith:${g}" ${ok ? '' : 'disabled'} style="--p:${COL[g]}">${faceIcon(g, ok ? 'smile' : 'normal')}<span><b>${esc(K.GIRLS[g].name)}</b><small>${ok ? K.relation(c, g) : '連絡先をまだ知らない'}</small>${heart(K.hearts(c, g))}</span></button>`; }).join('')}</div>${L.some(g => c.step[g] < 1) ? '<p class="note">「街へ」出て何度か会うと、連絡先を交換できます。</p>' : ''}<button class="btn" data-a="unmodal" style="margin-top:10px">やめる</button>`);
  }
  dateWith(g) {
    const c = this.c, G = K.GIRLS[g], cf = K.canConfess(c, g), two = c.lover && c.lover !== g; this.app.modal(`<h2>${esc(G.short)}と、どこへ？</h2>${two ? `<p class="warn">${esc(K.GIRLS[c.lover].short)}とつきあっています。見つかったら、ただではすみません。</p>` : ''}${cf ? `<button class="go lv" data-a="cp:confess:${g}">想いを伝える　${heart(Math.round(K.confessRate(c, g) * 5))}</button>` : ''}<div class="plc">${Object.entries(K.DATES).map(([k, d]) => { const l = c.likes[g + '.' + k]; return `<button data-a="cp:date:${g}:${k}" ${c.yen < d[1] ? 'disabled' : ''}><div>${backdrop(d[2], d[3], K.when(c.t).m)}</div><b>${d[0]}</b><small>${d[1] ? d[1].toLocaleString() + '円' : '無料'}${l ? `　<em>${'♥'.repeat(l)}</em>` : ''}</small></button>`; }).join('')}</div><p class="note">所持金 ${c.yen.toLocaleString()}円。行ったことのある場所には、${esc(G.short)}の反応が♥で残ります。</p><button class="btn" data-a="cp:dateSheet" style="margin-top:8px">もどる</button>`);
  }
  async date(g, k) {
    const c = this.c, D = K.DATES[k]; if (c.yen < D[1]) return; this.app.unmodal(); const q = K.date(c, g, k), [place, L] = DATE_LINES[k], r = new RNG(c.seed), A = r.shuffle(q.quiz[1]); c.seed = r.s; this.save();
    const nodes = [{ t: 'bg', bg: D[2], time: D[3] }, { t: 'nar', x: place }, { t: 'say', who: g, mood: L[g][0], x: L[g][1] }, { t: 'say', who: g, mood: 'side', x: q.quiz[0] }, { t: 'ch', opts: A.map(([l, v, m, x]) => ({ l, fx: `love.${g}${['-2', '+4', '+8'][v]}`, lines: [{ t: 'say', who: g, mood: m, x }] })) }, { t: 'nar', x: q.like === 3 ? '帰り道、足どりがいつもより軽かった。ここは、とても気に入ってくれたようだ。' : q.like === 2 ? '気がつけば、あっというまに夕方になっていた。' : '楽しそうにはしていたけれど、別の場所のほうが好みかもしれない。' }, { t: 'fx', fx: q.fx }]; await this.scene('date', { nodes, who: g, title: `${K.GIRLS[g].short}と${D[0]}` }); this.finishTurn('');
  }
  async confess(g) { this.app.unmodal(); await this.scene(this.confessId(g)); this.finishTurn(''); }

  // ---------- 能力アップ ----------
  growSheet(keep) {
    const a = this.app, c = this.c, P = c.P, y = keep === true ? $('.body', a.cur)?.scrollTop : 0; a.back = () => this.hub(); const KL = { vel: '球速', ctl: '制球', sta: 'スタミナ', ...Object.fromEntries(BAT_KEYS) };
    const row = k => { const v = K.val(c, k), q = K.cost(c, k), R = rank(K.rate(k, v)), nxt = [34, 46, 58, 70, 80, 90].find(x => x > K.rate(k, v)); return `<div class="gr"><span>${KL[k]}</span><em class="r${R}">${R}</em><strong>${v}${k === 'vel' ? '<small>km</small>' : ''}</strong><u class="r${R}"><i style="width:${clamp(K.rate(k, v), 3, 100)}%"></i></u><div class="cs">${q ? costHTML(c, q) : '最大'}</div><button data-a="cp:buy:${k}:1" ${K.can(c, q) ? '' : 'disabled'} aria-label="${KL[k]}を1上げる">+1</button><button data-a="cp:buy:${k}:5" ${K.can(c, q) ? '' : 'disabled'} aria-label="${KL[k]}を5上げる">+5</button></div>`; };
    const pit = P ? `<h3>変化球</h3>${c.hero.pit.pitches.slice(1).map(p => { const q = K.pitchCost(p); return `<div class="gr sk"><span>${PITCHES[p.t].name}</span><strong>変化${p.lv}</strong><div class="cs">${q ? costHTML(c, q) : '最大'}</div><button data-a="cp:pitch:${p.t}" ${K.can(c, q) ? '' : 'disabled'}>+1</button></div>`; }).join('')}${c.hero.pit.pitches.length < 6 ? `<button class="btn" data-a="cp:newPitch" ${K.can(c, K.newPitchCost()) ? '' : 'disabled'} style="margin-top:8px">新しい変化球を覚える <span class="cs in">${costHTML(c, K.newPitchCost())}</span></button>` : ''}` : '';
    const sk = K.buySkills(c).sort((x, y) => (c.hint[y] || 0) - (c.hint[x] || 0)); a.sheet('能力をのばす', `${K.abilities(c).map(row).join('')}${pit}<h3>特性</h3>${c.hero.skills.map(s => `<div class="gr sk on"><span>${SKILLS[s].name}<small>${SKILLS[s].desc}</small></span><strong>習得ずみ</strong></div>`).join('')}${sk.map(s => { const q = K.skillCost(c, s); return `<div class="gr sk"><span>${SKILLS[s].name}${c.hint[s] ? `<em class="hn">ヒント${c.hint[s]}</em>` : ''}<small>${SKILLS[s].desc}</small></span><div class="cs">${costHTML(c, q)}</div><button data-a="cp:skill:${s}" ${K.can(c, q) ? '' : 'disabled'}>習得</button></div>`; }).join('')}<p class="note">ヒントを集めると、特性を覚えるのに必要な経験点がへります（最大で半分）。</p>`, '<button class="go" data-a="back">もどる</button>');
    $('header', a.cur).insertAdjacentHTML('afterend', `<div class="pts bar">${K.PT.map(k => `<div style="--p:${K.PT_COL[k]}"><i>${K.ptName(k, P)}</i><b>${c.pt[k]}</b></div>`).join('')}<div class="ov"><i>総合</i><b>${overall(c.hero)}</b></div></div>`); if (y) $('.body', a.cur).scrollTop = y;
  }
  buy(k, n) { const c = this.c, r0 = rank(K.rate(k, K.val(c, k))), d = K.buy(c, k, +n); if (!d) return; const up = rank(K.rate(k, K.val(c, k))) !== r0; this.snd.jingle(up ? 'get' : 'up'); this.save(); this.growSheet(true); }
  pitch(t) { if (K.buyPitch(this.c, t)) { this.app.unmodal(); this.snd.jingle('up'); this.save(); this.growSheet(true); } }
  newPitch() { const c = this.c, have = c.hero.pit.pitches; this.app.modal(`<h2>覚える変化球</h2><div class="stack">${Object.keys(PITCHES).filter(k => k !== 'FA' && !have.some(p => p.t === k)).map(k => `<button class="btn" data-a="cp:pitch:${k}">${PITCHES[k].name}</button>`).join('')}<button class="btn" data-a="unmodal">やめる</button></div>`); }
  skill(s) { if (K.buySkill(this.c, s)) { this.snd.jingle('get'); this.app.world.confetti?.(['#ffd21f', '#0b7d78', '#fff']); this.save(); this.growSheet(true); } }

  // ---------- 持ち物・人間関係・メニュー ----------
  items() { const c = this.c, y = $('.modal>div')?.scrollTop; const e = this.app.modal(`<h2>持ち物と買い物</h2><p class="note" style="text-align:center;margin:0 0 10px">所持金 ${c.yen.toLocaleString()}円</p><div class="itm">${Object.entries(K.ITEMS).map(([k, it]) => `<div><span><b>${it[0]}</b><small>${it[2]}</small></span><i>${c.items[k] || 0}個</i>${it[3] && it[3] !== 'gift' ? `<button data-a="cp:use:${k}" ${c.items[k] ? '' : 'disabled'}>使う</button>` : '<u></u>'}<button class="b" data-a="cp:shop:${k}" ${c.yen < it[1] ? 'disabled' : ''}>${it[1].toLocaleString()}円</button></div>`).join('')}</div><div id="ir" class="fx vfx in"></div><button class="go" data-a="cp:closeItems" style="margin-top:12px">とじる</button>`); if (y) e.firstChild.scrollTop = y; }
  closeItems() { this.app.unmodal(); this.hub(); }
  use(k) { const f = K.useItem(this.c, k); if (!f) return; this.snd.jingle('up'); this.save(); this.items(); $('#ir').innerHTML = f.map(chip).join(''); }
  shop(k) { if (K.buyItem(this.c, k)) { this.snd.ui(2); this.save(); this.items(); } }
  menu() { this.app.modal('<h2>メニュー</h2><div class="stack"><button class="btn" data-a="cp:people">人間関係</button><button class="btn" data-a="cp:card">選手カード</button><button class="btn" data-a="cp:help">遊び方</button><button class="btn" data-a="cp:quit">この物語をやめる</button><button class="go" data-a="unmodal">とじる</button></div>'); }
  card() { const c = this.c; this.app.modal(this.app.pcard({ ...c.hero }, K.UNIV) + '<div style="margin-top:12px"><button class="go" data-a="unmodal">とじる</button></div>'); }
  help() { this.app.modal(`<h2>遊び方</h2><div class="hlp"><p><b>経験点をためて、のばす</b>練習やできごとで5種類の経験点がたまります。「のばす」で好きな能力や特性にかえられます。</p><p><b>仲間との絆</b>同じ練習をすると深まります。60をこえた仲間が得意な練習にいると「息ぴったり」で大きくのびます（赤い練習）。</p><p><b>恋</b>街で会う、デートに誘う、贈り物をする、メッセージに答えると好感度が上がります。3つの物語を見て気持ちが高まると、想いを伝えられます。</p><p><b>恋人</b>体力の上限がふえ、試合中に声援がとどきます。長く会わなかったり、ほかの人と出かけたりすると、別れることもあります。</p><p><b>試合</b>打者は自分の打席だけ、投手は終盤だけを操作します。監督の評価が高いほど、よい役割をまかされます。</p></div><button class="go" data-a="unmodal" style="margin-top:12px">とじる</button>`); }
  people(f) {
    const c = this.c; this.app.modal(`<h2>人間関係</h2><div class="ppl">${Object.entries(K.GIRLS).filter(([g]) => c.met[g]).sort((a, b) => (b[0] === f) - (a[0] === f) || c.love[b[0]] - c.love[a[0]]).map(([g, G]) => `<div class="${c.lover === g ? 'lov' : ''}">${faceIcon(g, c.lover === g ? 'shy' : 'smile')}<span><b>${esc(G.name)}</b><small>${G.age}歳　${esc(G.role)}</small><small>誕生日 ${G.bday}　${K.relation(c, g)}</small>${heart(K.hearts(c, g))}</span><p>${esc(G.text)}</p></div>`).join('')}<h3>野球部</h3>${Object.entries(K.MATES).map(([m, M]) => `<div>${faceIcon(m)}<span><b>${esc(M.name)}</b><small>${esc(M.role)}　得意 ${M.at.map(k => K.TRAIN[c.P ? 'P' : 'B'][k][0]).join('・')}</small><u class="bd"><i style="width:${c.bond[m]}%"></i></u><small class="rl">絆 ${c.bond[m]}</small></span><p>${esc(M.text)}</p></div>`).join('')}</div><button class="go" data-a="unmodal" style="margin-top:12px">とじる</button>`);
  }
  quit() { this.app.modal('<h2>この物語をやめますか</h2><p style="text-align:center">主人公は残りません。アルバムの思い出は残ります。</p><div class="stack" style="margin-top:14px"><button class="btn" data-a="unmodal">つづける</button><button class="go" data-a="cp:kill">やめる</button></div>'); }
  kill() { this.stop(); this.app.dropSus('campus'); this.app.unmodal(); this.app.d.campus = null; this.save(); this.road(); }

  // ---------- 試合 ----------
  game() { this.app.guard(() => { const c = this.c, q = K.campusGame(c, this.app.set.diff), w = c.lover || 'daigo', L = CHEER[w]; this.stop(); this.app.play(q.game, { control: c.P ? 'pitcher' : 'batter', hero: 'hero', from: c.P ? q.from : 0, mode: 'campus', title: q.name, x: { last: q.last, cheer: { who: w, name: NAMES[w], love: !!c.lover, line: L[(c.t + (c.gn || 0)) % L.length].replaceAll('{名}', c.hero.name) } } }); }); }
  gameAuto() { const c = this.c, q = K.campusGame(c, this.app.set.diff); this.endGame(q.game.autoGame(), { title: q.name, x: { last: q.last } }); }
  endGame(s, o) {
    const a = this.app; if (!this.c) return a.home(); this.stop(); a.dropSus('campus'); const c = this.c, r = K.afterGame(c, s, o.x.last); this.save(); a.back = () => this.loop(); const nat = r.win && c.flag.champ && c.log.at(-1).t === 53;
    a.sheet(esc(o.title), `<p class="big-res ${r.win ? '' : 'lose'}">${nat ? '日本一' : r.win ? '勝利' : '敗戦'}</p>${lineScore(s)}<div class="dl" style="margin-top:12px"><p><b>${esc(c.hero.name)}</b><br>${r.line || '出場なし'}</p></div><div class="fx vfx in">${r.fx.map(chip).join('')}</div>`, `<button class="go" data-a="cp:next">${r.go ? 'つぎの試合へ' : 'つぎへ'}</button>`); if (r.win) this.snd.jingle('win');
  }
  next() { this.loop(); }

  // ---------- 結末 ----------
  async finale() {
    const a = this.app, c = this.c; if (!c.done) K.draft(c); const t = TEAMS.find(x => x.id === c.done.club); if (!c.saved) { const p = K.graduate(c), al = this.album, T = K.title(c); a.d.made.push(p); a.join(p); c.saved = true; if (c.lover) al.end[c.lover] = (al.end[c.lover] || 0) + 1; al.titles[T] = (al.titles[T] || 0) + 1; this.save(); this.stop(); await a.draftShow(c, t, { team: K.UNIV, from: '潮ノ宮大学', sub: '九百日の答えが出る', st: 'bay' }); }
    await this.scene('ep_' + (c.lover || 'none')); this.ending();
  }
  ending() {
    this.stop(); const a = this.app, c = this.c, t = TEAMS.find(x => x.id === c.done.club), w = c.log.filter(x => x.win).length, g = c.lover; a.back = () => a.home(); if (a.set.bgm > 0) this.snd.bgm();
    a.sheet('九百日のおわりに', `<div class="fin">${backdrop(g ? K.PLACES[K.GIRLS[g].place].bg : 'ground', 'dusk', 4)}${g ? portrait(g, 'joy') : portrait('daigo', 'joy')}<div><small>あなたの物語</small><b>${esc(K.title(c))}</b></div></div><p class="big-res" style="margin-top:14px">${c.done.text}</p><div class="dl"><p style="text-align:center"><b>${esc(teamName(t))}</b></p><p>試合 <b>${w}勝${c.log.length - w}敗</b>${c.flag.champ ? '　全国制覇' : c.flag.spring || c.flag.fall ? '　リーグ優勝' : ''}</p><p>${g ? `となりにいる人 <b>${esc(K.GIRLS[g].name)}</b>　デート${c.dates}回` : `いちばんの仲間 <b>${esc(K.MATES[Object.keys(K.MATES).sort((x, y) => c.bond[y] - c.bond[x])[0]].name)}</b>`}</p></div><div style="margin-top:14px">${a.pcard(c.hero, t)}</div><p class="note">${esc(t.city)}の一員として、対戦とペナントに出場します。所属は「名鑑」の育成選手から変えられます。</p>`, '<button class="btn" data-a="home">ホーム</button><button class="go" data-a="cp:again">もう一度、春から</button>');
  }
  again() { this.app.d.campus = null; this.save(); this.create(); }

  // ---------- アルバム ----------
  albumSheet() {
    this.stop(); const a = this.app, al = this.album, S = SCENES.filter(s => s.title), has = s => al.seen[s.id]; a.back = () => this.road(); const list = (T, L, ic = '') => { const n = L.filter(has).length; return `<div class="alb"><h3>${ic}${T}<small>${n}/${L.length}</small></h3><div>${L.map(s => has(s) ? `<button data-a="cp:replay:${s.id}">${esc(s.title)}</button>` : '<span>？？？</span>').join('')}</div></div>`; };
    a.sheet('思い出アルバム', `${Object.entries(K.GIRLS).map(([g, G]) => list(`${esc(G.name)}${al.end[g] ? `　<em>♥ 結ばれた ${al.end[g]}回</em>` : ''}`, S.filter(s => s.who === g), faceIcon(g, al.end[g] ? 'shy' : 'normal'))).join('')}${list('野球部の仲間', S.filter(s => s.kind === 'mate'))}${list('九百日の物語', S.filter(s => ['story', 'after'].includes(s.kind) && !s.who || s.id === 'ep_none' || s.kind === 'season' && !s.who))}<h3>集めた結末</h3><div class="dl">${Object.keys(al.titles).map(t => `<p><b>${esc(t)}</b></p>`).join('') || '<p>まだありません</p>'}</div>`);
  }
  async replay(id) { await this.scene(id, { replay: true }); this.snd.bgm(); this.albumSheet(); }
}
