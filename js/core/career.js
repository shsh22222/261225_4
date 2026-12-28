// 育成「一番星ロード」: 高校3年間28か月で選手を育て、ドラフトを目指す
import { RNG, clamp, uid } from './util.js';
import { SKILLS, PITCHES, BAT_KEYS, makeTeam, makeFace, overall, TEAMS, battingOrder } from './data.js';
import { Game } from './game.js';

export const MONTHS = 28;
export const when = t => { const m = (t + 3) % 12 + 1, y = Math.floor(t / 12) + 1; return { y, m, label: `${y}年目 ${m}月` }; };
export const SCHOOL = { id: 'school', city: '星見坂', nick: '高校', abbr: '星見坂', c1: '#14407e', c2: '#ffd84a', mark: '星', trait: {}, stadium: 'classic' };
// 大会: 月 → [名前, 相手の強さ, 勝ち抜き数]
export const CUPS = { 6: ['秋季大会', 40, 1], 15: ['夏の県大会', 46, 1], 18: ['秋季大会', 49, 1], 23: ['春のセンバツ', 54, 1], 27: ['最後の夏', 55, 3] };
export const RIVALS = [['黒鉄', '#2a2d34', '#e8c14a'], ['翠嵐', '#0f7a55', '#ffffff'], ['龍ヶ崎', '#7a1530', '#ffffff'], ['白峰', '#5a7fa8', '#ffffff'], ['海王', '#0a4d8c', '#ffe27a'], ['橘丘', '#d9641a', '#ffffff'], ['紫苑', '#5b3a8a', '#ffffff']];
export const MATES = {
  taiyo: { name: '相楽 太陽', role: '主砲', sp: ['pow', 'vel'], skill: ['arch', 'fire'], face: { skin: '#e2a474', hair: '#2a1d16', brow: 2, eye: 3, mouth: 1, cheek: true, beard: 0 } },
  rei: { name: '氷室 玲', role: 'エース', sp: ['arm', 'brk'], skill: ['laser', 'sharp'], face: { skin: '#ffd9b8', hair: '#5a6a8a', brow: 1, eye: 4, mouth: 0, cheek: false, beard: 0 } },
  tsubasa: { name: '早乙女 翼', role: '韋駄天', sp: ['spd', 'sta'], skill: ['steal', 'iron'], face: { skin: '#fccfa6', hair: '#7b4f2a', brow: 0, eye: 1, mouth: 2, cheek: true, beard: 0 } },
  hinata: { name: '朝倉 ひなた', role: 'マネージャー', sp: ['con', 'ctl'], skill: ['clutch', 'pinch'], face: { skin: '#ffd9b8', hair: '#3b281b', brow: 3, eye: 0, mouth: 1, cheek: true, beard: 0 } },
  dojima: { name: '堂島 監督', role: '監督', sp: ['fld', 'eye', 'men'], skill: ['glove', 'finish'], face: { skin: '#c98a5c', hair: '#8b8b90', brow: 2, eye: 3, mouth: 3, cheek: false, beard: 1 } },
};
export const TRAIN = {
  B: { con: ['ティー打撃', '巧打', 'eye'], pow: ['ウエイト', '長打', 'arm'], spd: ['ダッシュ', '走力', 'fld'], arm: ['遠投', '肩力', 'pow'], fld: ['ノック', '守備', 'spd'], eye: ['見きわめ', '選球', 'con'] },
  P: { vel: ['全力投球', '球速', 'sta'], ctl: ['コース練習', '制球', 'men'], sta: ['走り込み', 'スタミナ', 'vel'], brk: ['変化球', '変化', 'ctl'], men: ['座禅', '精神', 'ctl'] },
};
export const TYPES = {
  B: { con: ['アベレージ型', { con: 9, eye: 5 }], pow: ['スラッガー型', { pow: 11, arm: 3 }], spd: ['スピード型', { spd: 12, fld: 3 }], fld: ['守備職人型', { fld: 10, arm: 5 }] },
  P: { vel: ['速球派', { vel: 5 }], ctl: ['技巧派', { ctl: 10 }], brk: ['変化球派', { brk: 2 }] },
};
export function newCareer(o) { // {name, pos, bats, throws, type, slot, face}
  const r = new RNG(), P = o.pos === 'P', bat = {}; for (const [k] of BAT_KEYS) bat[k] = P ? 20 : r.int(24, 31);
  const hero = { id: uid('h'), name: o.name, given: '', pos: o.pos, bats: o.bats, throws: o.throws, num: o.num || r.int(1, 18), bat, skills: [], face: o.face || makeFace(r), form: 0, made: true };
  if (P) { hero.pit = { vel: 128, ctl: r.int(28, 34), sta: r.int(30, 36), pitches: [{ t: 'FA', lv: 4 }, { t: 'SL', lv: 1 }] }; hero.role = 'SP'; hero.slot = o.slot || 'over'; }
  const c = { v: 1, seed: r.s, t: 0, hero, P, hp: 90, mood: 1, hurt: 0, scout: 0, bond: Object.fromEntries(Object.keys(MATES).map(k => [k, 10])), lv: {}, men: 10, got: {}, place: {}, log: [], ev: null, res: [], done: null, brk: 'SL' };
  if (o.plus) { if (P) { hero.pit.ctl += o.plus; hero.pit.sta += o.plus; } else for (const [k] of BAT_KEYS) bat[k] += o.plus; } // 挑戦状の星のごほうび
  const ty = TYPES[P ? 'P' : 'B'][o.type]; if (ty) for (const k in ty[1]) grow(c, k, ty[1][k]); place(c); return c;
}
const rng = c => { const r = new RNG(c.seed); r.done = () => { c.seed = r.s; }; return r; };
export function place(c) { const r = rng(c), ks = Object.keys(TRAIN[c.P ? 'P' : 'B']); c.place = {}; for (const m in MATES) { const sp = MATES[m].sp.find(k => ks.includes(k)); c.place[m] = r.chance(.42) && sp ? sp : r.chance(.85) ? r.pick(ks) : null; } r.done(); }
export const val = (c, k) => { const h = c.hero; return k === 'vel' ? h.pit.vel : k === 'ctl' ? h.pit.ctl : k === 'sta' ? h.pit.sta : k === 'brk' ? h.pit.pitches.slice(1).reduce((a, x) => a + x.lv, 0) : k === 'men' ? c.men : h.bat[k]; };
export function grow(c, k, n) { // 能力上昇。上に行くほど伸びにくい
  const h = c.hero, soft = v => v >= 88 ? .28 : v >= 78 ? .48 : v >= 66 ? .72 : 1; c.fr ||= {}; c.fr[k] = c.fr[k] || 0;
  if (k === 'vel') { c.fr[k] += n * .36 * (h.pit.vel > 153 ? .28 : h.pit.vel > 146 ? .6 : 1); const d = Math.trunc(c.fr[k]); c.fr[k] -= d; h.pit.vel = clamp(h.pit.vel + d, 120, 165); return d; }
  if (k === 'brk') { c.fr[k] += n * .16; const d = Math.trunc(c.fr[k]); c.fr[k] -= d; const p = h.pit.pitches.find(x => x.t === c.brk) || h.pit.pitches[1]; const was = p.lv; p.lv = clamp(p.lv + d, 1, 7); return p.lv - was; }
  const cur = val(c, k); c.fr[k] += n * soft(cur); const d = Math.trunc(c.fr[k]); c.fr[k] -= d; const nv = clamp(cur + d, 1, 99); if (k === 'men') c.men = nv; else if (k === 'ctl' || k === 'sta') h.pit[k] = nv; else h.bat[k] = nv; return nv - cur;
}
export const mateAt = (c, k) => Object.keys(MATES).filter(m => c.place[m] === k);
export const sync = (c, m, k) => c.bond[m] >= 60 && MATES[m].sp.includes(k);
export const failRate = c => clamp((38 - c.hp) * 1.9, 0, 85);
export function preview(c, k) { const ms = mateAt(c, k), sy = ms.filter(m => sync(c, m, k)).length, lv = Math.min(5, 1 + Math.floor((c.lv[k] || 0) / 3)); return { ms, sy, lv, gain: (3.6 + lv * .75) * (1 + c.mood * .12) * (1 + ms.length * .14 + sy * .55) * (c.hurt ? .5 : 1) }; }
// 1か月ぶんの行動。結果を返す
export function act(c, k) {
  const r = rng(c), out = { k, up: [], bond: [], text: '', bad: false }, T = TRAIN[c.P ? 'P' : 'B'];
  if (k === 'rest') { const h = r.int(48, 66); c.hp = clamp(c.hp + h, 0, 100); if (r.chance(.25)) c.mood = clamp(c.mood + 1, -2, 2); out.text = 'ぐっすり眠って体が軽い'; out.hp = h; }
  else if (k === 'play') { c.hp = clamp(c.hp + 22, 0, 100); c.mood = clamp(c.mood + (r.chance(.6) ? 2 : 1), -2, 2); const m = r.pick(Object.keys(MATES).slice(0, 4)); bond(c, m, 12, out); out.text = `${MATES[m].name}と出かけて気分転換`; out.hp = 22; }
  else if (k === 'heal') { c.hurt = Math.max(0, c.hurt - 2); c.hp = clamp(c.hp + 30, 0, 100); out.text = c.hurt ? '治療を受けた。もう少しかかりそう' : 'ケガが治った'; out.hp = 30; }
  else {
    const p = preview(c, k), fail = r.next() * 100 < failRate(c); c.lv[k] = (c.lv[k] || 0) + 1; const cost = r.int(17, 23) + (k === 'men' || k === 'eye' ? -11 : 0);
    if (fail) { out.bad = true; c.mood = clamp(c.mood - 1, -2, 2); if (r.chance(.45)) { c.hurt = 3; out.text = '無理がたたってケガをした'; } else out.text = '疲れで集中できず、練習にならなかった'; c.hp = clamp(c.hp - 8, 0, 100); }
    else { const add = (q, n) => { const d = grow(c, q, n); if (d) out.up.push([q, d]); }; add(k, p.gain * r.range(.9, 1.15)); add(T[k][2], p.gain * .36); for (const m of p.ms) bond(c, m, 9 + r.int(0, 4), out); out.sync = p.sy; out.text = p.sy ? `${MATES[p.ms.find(m => sync(c, m, k))].name.split(' ')[1]}と息ぴったりの練習` : `${T[k][0]}に打ちこんだ`; c.hp = clamp(c.hp - cost, 0, 100); out.hp = -cost; }
  }
  if (c.hurt && k !== 'heal') c.hurt--; r.done(); return out;
}
function bond(c, m, n, out) { const was = c.bond[m]; c.bond[m] = clamp(was + n, 0, 100); out?.bond.push([m, c.bond[m] - was]); if (c.bond[m] >= 90 && !c.got[m]) { c.got[m] = 1; const s = MATES[m].skill[c.P ? 1 : 0]; if (!c.hero.skills.includes(s)) { c.hero.skills.push(s); out && (out.skill = [m, s]); } } }
export function advance(c) { c.t++; place(c); const r = rng(c); c.ev = null; if (c.t < MONTHS && !CUPS[c.t] && r.chance(.42)) { const pool = EVENTS.filter((e, i) => !c.res.includes(i) && (!e.if || e.if(c))); if (pool.length) { const e = r.pick(pool); c.ev = EVENTS.indexOf(e); c.res.push(c.ev); } } r.done(); }
// e: 効果 {ability, hp, mood, scout, bond:[who,n], skill, pitch}
export function applyFx(c, e) {
  const out = { up: [], bond: [], text: '' }; for (const k in e) { const v = e[k]; if (k === 'hp') { c.hp = clamp(c.hp + v, 0, 100); out.hp = v; } else if (k === 'mood') { c.mood = clamp(c.mood + v, -2, 2); out.mood = v; } else if (k === 'scout') { c.scout += v; out.scout = v; } else if (k === 'bond') bond(c, v[0], v[1], out); else if (k === 'skill') { const s = v[c.P ? 1 : 0]; if (s && !c.hero.skills.includes(s)) { c.hero.skills.push(s); out.skill = [null, s]; } } else if (k === 'pitch') { if (c.P && !c.hero.pit.pitches.some(p => p.t === v)) { c.hero.pit.pitches.push({ t: v, lv: 2 }); c.brk = v; out.pitch = v; } } else if (k === 'all') { for (const q of Object.keys(TRAIN[c.P ? 'P' : 'B'])) { const d = grow(c, q, v); if (d) out.up.push([q, d]); } } else if (k === 'main') { const q = c.P ? v[1] : v[0], d = grow(c, q, v[2]); if (d) out.up.push([q, d]); } } return out;
}
export const EVENTS = [
  { who: 'taiyo', t: '「なあ、どっちが遠くまで飛ばせるか勝負しようぜ！」', a: [['受けて立つ', { main: ['pow', 'vel', 6], hp: -10, bond: ['taiyo', 12] }, '日が暮れるまで競い合った'], ['フォームを見てもらう', { main: ['con', 'ctl', 5], bond: ['taiyo', 8] }, '意外と的確なアドバイスだった']] },
  { who: 'rei', t: '「……君のくせ、教えてやろうか」', a: [['ぜひ頼む', { main: ['eye', 'ctl', 7], bond: ['rei', 14] }, '弱点がひとつ消えた'], ['自分で見つける', { main: ['con', 'men', 4], mood: 1 }, 'その意地が力になった']] },
  { who: 'rei', if: c => c.P, t: '「フォーク、投げてみるか。握りは教える」', a: [['教わる', { pitch: 'FO', bond: ['rei', 10] }, '落ちる球を手に入れた'], ['今の球を磨く', { main: ['con', 'brk', 9] }, '決め球に磨きがかかった']] },
  { who: 'tsubasa', if: c => c.P, t: '「緩い球があると打者は嫌がるよ。俺、いつもそれで打ち取られる」', a: [['カーブを試す', { pitch: 'CU', bond: ['tsubasa', 8] }, '緩急が使えるようになった'], ['チェンジアップを試す', { pitch: 'CH', bond: ['tsubasa', 8] }, '同じ腕の振りで投げられた']] },
  { who: 'tsubasa', t: '「朝練、河川敷まで競走な！」', a: [['全力で走る', { main: ['spd', 'sta', 8], hp: -14, bond: ['tsubasa', 12] }, '息は切れたが足が軽くなった'], ['ゆっくり行く', { hp: 8, bond: ['tsubasa', 4] }, '朝の川風が気持ちよかった']] },
  { who: 'hinata', t: '「最近、ちゃんと食べてる？　おにぎり作りすぎちゃって」', a: [['ありがたくもらう', { hp: 25, bond: ['hinata', 14] }, '塩加減が絶妙だった'], ['みんなで分ける', { hp: 12, mood: 1, bond: ['hinata', 9] }, 'チームに笑い声が広がった']] },
  { who: 'hinata', t: '「スコアブック、まとめてみたの。見る？」', a: [['じっくり見る', { main: ['eye', 'ctl', 6], bond: ['hinata', 12] }, '自分の傾向がはっきり見えた'], ['相手校を研究', { main: ['con', 'brk', 6], bond: ['hinata', 10] }, '対策ノートができた']] },
  { who: 'dojima', t: '「お前に足りないのは何だと思う」', a: [['基本です', { main: ['fld', 'ctl', 8], bond: ['dojima', 10] }, '千本ノックが始まった'], ['気持ちです', { all: 1.6, mood: 1, bond: ['dojima', 8] }, '監督がにやりと笑った']] },
  { who: 'dojima', t: '「今日は休みだ。グラウンドに来たら承知せんぞ」', a: [['素直に休む', { hp: 40 }, '体の芯から回復した'], ['こっそり素振り', { main: ['con', 'men', 7], hp: -8 }, '見つかったが、怒られなかった']] },
  { who: null, t: '商店街の人たちに声をかけられた。「応援してるよ、星見坂の星！」', a: [['手を振ってこたえる', { mood: 2, scout: 4 }, '期待が背中を押してくれる'], ['頭を下げて練習へ', { all: 1.3 }, '結果で返すと決めた']] },
  { who: null, t: '見慣れない男がメモを取りながら練習を見ている。プロのスカウトだ。', a: [['いつも通りにやる', { scout: 12 }, '落ち着いたプレーが目にとまった'], ['大きく見せる', { main: ['pow', 'vel', 6], scout: 5, hp: -8 }, '力んだが、伸びしろは伝わった']] },
  { who: null, t: '雨でグラウンドが使えない。', a: [['体育館で体幹', { all: 1.9, hp: -8 }, '地味だが効いた'], ['映像を見て研究', { main: ['eye', 'brk', 6] }, 'プロの技を盗んだ'], ['昼寝', { hp: 30 }, 'たまにはこんな日も']] },
  { who: 'taiyo', if: c => c.t > 12, t: '「俺たちの代で、てっぺん取るぞ」', a: [['当然だ', { mood: 2, bond: ['taiyo', 14] }, '拳をぶつけ合った'], ['まず次の一勝', { all: 1.7, bond: ['taiyo', 8] }, '地に足のついた目標だ']] },
  { who: null, if: c => c.t > 8, t: '古い道具小屋で、伝説のOBのノートを見つけた。', a: [['極意のページを読む', { skill: ['wide', 'heavy'] }, '体に電気が走った'], ['練習法のページを読む', { all: 2.6 }, '忘れられた練習法を試した']] },
  { who: 'tsubasa', if: c => c.t > 10, t: '「実はさ、膝が痛くて。みんなには言わないで」', a: [['監督に相談しよう', { bond: ['tsubasa', 20], mood: -1 }, '怒られたが、あとで礼を言われた'], ['一緒にリハビリする', { bond: ['tsubasa', 16], main: ['spd', 'sta', 5] }, '並んで歩く帰り道だった']] },
  { who: 'hinata', if: c => c.t > 14, t: '「大事な場面になると、いつも手を握ってる。くせ？」', a: [['緊張をごまかしてる', { skill: ['tough', 'pinch'], bond: ['hinata', 8] }, '認めたら、楽になった'], ['願かけだよ', { mood: 2, bond: ['hinata', 14] }, '「じゃあ私も握っとく」']] },
];
// ---- 試合 ----
export function schoolTeam(c, base, seed) {
  const t = makeTeam({ ...SCHOOL }, seed, base), h = { ...c.hero, id: 'hero' }; t.players.hero = h;
  if (c.P) { h.pos = 'P'; t.sp = ['hero', ...t.sp.slice(1)]; }
  else { const i = t.order.findIndex(o => o.pos === h.pos), old = t.order[i]; const line = t.order.map((o, j) => ({ ...t.players[j === i ? 'hero' : o.pid], _p: o.pos })); t.bench.push(old.pid); t.order = battingOrder(line).map(p => ({ pid: p.id, pos: p._p })); const hi = t.order.findIndex(o => o.pid === 'hero'); if (hi > 4) { const a = t.order[hi]; t.order[hi] = t.order[3]; t.order[3] = a; } }
  return t;
}
export function cupGame(c, n, diff) {
  const [name, lv, rounds] = CUPS[c.t], rv = RIVALS[(c.t * 3 + n * 2) % RIVALS.length], base = lv + n * 4, y = when(c.t).y;
  const mine = schoolTeam(c, 38 + y * 5 + (c.bond.taiyo + c.bond.rei) * .03, 901 + y), opp = makeTeam({ id: 'riv' + n, city: rv[0], nick: '高校', abbr: rv[0], c1: rv[1], c2: rv[2], mark: rv[0][0], trait: {} }, 5000 + c.t * 13 + n, base);
  for (const t of [mine, opp]) for (const p of Object.values(t.players)) if (p.pit && p.id !== 'hero') p.pit.vel = Math.round(p.pit.vel - 9 + (base - 45) * .25);
  const user = n % 2; return { game: Game.create({ away: user ? opp : mine, home: user ? mine : opp, innings: 9, user, diff, needWinner: true, stadium: 'classic', time: ['day', 'day', 'dusk'][n % 3] }), name: rounds > 1 ? `${name} ${['県大会決勝', '全国大会準決勝', '全国大会決勝'][n]}` : name, last: n >= rounds - 1 };
}
export function afterGame(c, gs, last) { // 試合の成績 → 経験と注目度
  const sd = gs.sides[gs.user], win = gs.winner === gs.user, out = { win, up: [], pts: 0, line: '' };
  if (c.P) { const p = sd.ps.hero; if (p) { out.pts = Math.round(p.outs * .9 + p.k * 1.6 - p.r * 3 + (win ? 8 : 0)); out.line = `${Math.floor(p.outs / 3)}回${p.outs % 3 ? p.outs % 3 + '/3' : ''} 被安打${p.h} 奪三振${p.k} 失点${p.r}`; } }
  else { const b = sd.bs.hero; if (b) { out.pts = Math.round(b.h * 5 + b.d * 3 + b.t * 5 + b.hr * 11 + b.rbi * 3 + b.bb * 2 - b.k + (win ? 8 : 0)); out.line = `${b.ab}打数${b.h}安打 ${b.hr}本塁打 ${b.rbi}打点`; } }
  out.pts = Math.max(1, out.pts); c.scout += out.pts; const fx = applyFx(c, { all: clamp(out.pts * .11, .5, 3.4), hp: -12, mood: win ? 1 : -1 }); out.up = fx.up; c.log.push({ t: c.t, win, R: gs.R.slice(), u: gs.user, line: out.line }); if (win && last && c.t === 27) c.champ = true; return out;
}
export function draft(c) {
  const o = overall(c.hero), s = o + Math.min(28, c.scout * .14) + (c.champ ? 5 : 0), r = rng(c), club = r.pick(TEAMS).id; r.done();
  const g = s >= 92 ? 1 : s >= 82 ? 2 : s >= 73 ? 3 : s >= 64 ? 5 : s >= 55 ? 7 : 0;
  c.done = { ovr: o, score: Math.round(s), rank: g, club, text: g === 1 ? 'ドラフト1位指名' : g ? `ドラフト${g}位指名` : '育成ドラフト指名' }; return c.done;
}
export function graduate(c) { const p = JSON.parse(JSON.stringify(c.hero)); p.id = uid('m'); p.made = true; p.club = c.done.club; p.from = c.done.text; p.at = Date.now(); if (p.pit) { p.role = 'SP'; p.pit.pitches.sort((a, b) => (a.t === 'FA' ? -1 : b.t === 'FA' ? 1 : b.lv - a.lv)); } return p; }
export function autoPlayCareer(pos, pick) { // バランス検証用
  const c = newCareer({ name: 'テスト', pos, bats: 'R', throws: 'R', type: pos === 'P' ? 'vel' : 'con' }); while (c.t < MONTHS) { if (CUPS[c.t]) { c.t++; place(c); c.scout += 14; continue; } if (c.ev !== null) { applyFx(c, EVENTS[c.ev].a[0][1]); c.ev = null; } act(c, pick(c)); advance(c); } return c;
}
