// 大学編「潮風の900日」: 2年の春から4年の秋まで62ターン。経験点で選手をのばし、仲間と恋を育て、ドラフトを目指す
import { RNG, clamp, uid } from './util.js';
import { SKILLS, PITCHES, BAT_KEYS, makeTeam, makeFace, overall, TEAMS, battingOrder } from './data.js';
import { Game } from './game.js';
import { SCENES, MESSAGES, QUIZ, byId } from './story.js';

export const TURNS = 62;
export const when = t => { const i = Math.min(TURNS - 1, t) >> 1, m = (i + 3) % 12 + 1, y = 2 + Math.floor(i / 12); return { y, m, half: t % 2, label: `${y}年生 ${m}月${t % 2 ? '後半' : '前半'}` }; };
export const UNIV = { id: 'univ', city: '潮ノ宮', nick: '大学', abbr: '潮ノ宮', c1: '#0b7d78', c2: '#ffd21f', mark: '潮', trait: {}, stadium: 'bay' };
const AMAGI = ['天城', '#23262f', '#c22438'];
// 試合: ターン → 名前、相手の強さ、相手
export const GAMES = {
  5: { name: '天城大との練習試合', lv: 43, opp: AMAGI, kujo: 1 }, 12: { name: '秋季リーグ戦', lv: 45, opp: ['青嵐', '#1f5fa8', '#ffffff'] }, 26: { name: '春季リーグ戦', lv: 49, opp: ['紅葉台', '#a83a1a', '#ffe9c0'] }, 36: { name: '秋季リーグ戦', lv: 52, opp: ['北斗', '#3a3f6a', '#d9e4ff'] },
  50: { name: '春季リーグ 優勝決定戦', lv: 57, opp: AMAGI, kujo: 1 }, 53: { name: '全国大学選手権', lv: 54, opp: ['関東国際', '#6a2a7a', '#ffffff'], rounds: [['準々決勝', ['九州学芸', '#c2452a', '#ffffff']], ['準決勝', ['関東国際', '#6a2a7a', '#ffffff']], ['決勝', ['京洛', '#2a2a30', '#e8c14a']]], need: 'spring' }, 60: { name: '秋季リーグ 最終戦', lv: 59, opp: AMAGI, kujo: 1 },
};
export const gameAt = c => { const g = GAMES[c.t]; return g && (!g.need || c.flag[g.need]) ? g : null; };
export const nextGame = c => Object.keys(GAMES).map(Number).find(t => t >= c.t && (!GAMES[t].need || c.flag[GAMES[t].need]));
// 経験点: 5種類
export const PT = ['pw', 'tc', 'rn', 'df', 'mn'];
export const ptName = (k, P) => ({ pw: '力', tc: '技', rn: '走', df: P ? '変' : '守', mn: '心' }[k]);
export const PT_COL = { pw: '#d9263a', tc: '#0f86b3', rn: '#2f9a5a', df: '#c4681a', mn: '#7a4fb0' };
export const TRAIN = {
  B: { bat: ['打ちこみ', { tc: 10, pw: 4 }, 'swing'], wt: ['筋トレ', { pw: 11, mn: 3 }, 'stance'], run: ['走塁', { rn: 11, tc: 3 }, 'run'], fld: ['ノック', { df: 11, rn: 3 }, 'scoop'], zen: ['イメトレ', { mn: 9, tc: 2 }, 'stand'], gam: ['紅白戦', { pw: 4, tc: 4, rn: 4, df: 4, mn: 4 }, 'swing'] },
  P: { bat: ['投げこみ', { tc: 11, df: 3 }, 'pitch'], wt: ['筋トレ', { pw: 11, mn: 3 }, 'stand'], run: ['走りこみ', { rn: 11, pw: 3 }, 'run'], fld: ['変化球', { df: 11, tc: 3 }, 'pitch'], zen: ['イメトレ', { mn: 9, tc: 2 }, 'stand'], gam: ['紅白戦', { pw: 4, tc: 4, rn: 4, df: 4, mn: 4 }, 'pitch'] },
};
export const TYPES = { B: { con: ['巧打', { con: 8, eye: 4 }], pow: ['長打', { pow: 10, arm: 2 }], spd: ['俊足', { spd: 10, fld: 3 }], fld: ['堅守', { fld: 9, arm: 5 }] }, P: { vel: ['速球', { vel: 5 }], ctl: ['制球', { ctl: 9 }], brk: ['変化球', { brk: 1 }] } };
// 仲間
export const MATES = {
  daigo: { name: '轟 大吾', short: '大吾', role: '捕手・2年', at: ['wt', 'bat'], hint: ['arch', 'heavy'], pos: 'C', text: '食べることと、野球部をなくさないことに命をかける' },
  hayate: { name: '風見 はやて', short: 'はやて', role: '外野手・1年', at: ['run', 'gam'], hint: ['steal', 'iron'], pos: 'CF', text: '足だけなら全国区。落ち着きは県予選負け' },
  reiichi: { name: '鳳 麗一', short: '麗一', role: '遊撃手・2年', at: ['fld', 'bat'], hint: ['glove', 'sharp'], pos: 'SS', text: 'ホテル王の三男。泥だらけになるために家を出た' },
  sogen: { name: '雲水 宗玄', short: '宗玄', role: '三塁手・2年', at: ['zen', 'wt'], hint: ['clutch', 'pinch'], pos: '3B', text: '寺の跡とり。打席でも心は波ひとつ立たない' },
  yukimura: { name: '雪村 監督', short: '監督', role: '元ソフト日本代表', at: ['gam', 'fld'], hint: ['tough', 'finish'], text: 'かつて日の丸のマウンドに立った鉄腕' },
};
// 恋の相手
export const GIRLS = {
  minato: { name: '水無瀬 みなと', short: 'みなと', age: 20, role: '野球部マネージャー', bday: '11月3日', bt: 14, place: 'library', key: 'tc', hint: ['first', 'finish'], skill: 'data', gift: 'book', col: '#27345f', text: '数字で野球を愛する分析係。無表情だが、野球の話だけ早口になる' },
  akari: { name: '夏目 あかり', short: 'あかり', age: 20, role: '応援部チアリーダー', bday: '6月6日', bt: 4, place: 'river', key: 'rn', hint: ['comeback', 'iron'], skill: 'cheer', gift: 'cake', col: '#d9661a', text: '声の大きさはキャンパス一。負け試合でも最後まで踊る' },
  sumire: { name: '月城 すみれ', short: 'すみれ', age: 21, role: '音大ピアノ科', bday: '2月20日', bt: 21, place: 'hall', key: 'mn', hint: ['wide', 'pinch'], skill: 'rhythm', gift: 'flower', col: '#7a5bb0', text: '駅前の自由ピアノを弾く人。野球は「ナインという曲」だと思っていた' },
  rin: { name: '楠木 りん', short: 'りん', age: 22, role: 'くすのき工房 三代目', bday: '9月8日', bt: 10, place: 'shop', key: 'pw', hint: ['pull', 'fire'], skill: 'tool', gift: 'gloves', col: '#8a2a3a', text: 'バットとグラブの職人見習い。口は悪いが、手はうそをつかない' },
};
export const PLACES = {
  library: { name: '図書館', girl: 'minato', bg: 'library' }, river: { name: '河川敷', girl: 'akari', bg: 'river' }, hall: { name: '駅前ホール', girl: 'sumire', bg: 'hall' }, shop: { name: 'くすのき工房', girl: 'rin', bg: 'shop' }, shrine: { name: '潮ノ宮神社', girl: null, bg: 'shrine' },
};
// デート先: [名前, 費用, 背景, 時間, 好み minato/akari/sumire/rin (1〜3), 行ける月]
export const DATES = {
  cafe: ['喫茶店', 900, 'cafe', 'day', [2, 2, 2, 1]], sea: ['海辺の散歩', 0, 'sea', 'dusk', [1, 2, 3, 2]], game: ['プロ野球観戦', 2600, 'stand', 'night', [3, 3, 1, 2]], cinema: ['映画館', 1800, 'cinema', 'day', [2, 1, 2, 3]],
  aqua: ['水族館', 2200, 'aqua', 'day', [2, 2, 3, 1]], park: ['遊園地', 3400, 'park', 'day', [1, 3, 2, 2]], street: ['商店街めぐり', 600, 'street', 'dusk', [1, 2, 2, 3]], view: ['展望台の夜景', 1000, 'view', 'night', [3, 1, 2, 3]],
};
const GI = ['minato', 'akari', 'sumire', 'rin'];
export const ITEMS = {
  jelly: ['ゼリー飲料', 800, '体力が30回復', { hp: 30 }], massage: ['マッサージ券', 1900, '体力が70回復', { hp: 70 }], meshi: ['勝負めし', 900, '調子が1段階上がる', { mood: 1 }], theory: ['打撃と投球の理論書', 1800, '特性のヒントをひとつ得る', { hintAny: 1 }], charm: ['必勝お守り', 1500, '次の失敗を一度だけ防ぐ', null],
  book: ['野球統計年鑑', 1600, 'みなとが喜びそうな贈り物', 'gift'], cake: ['いちごのホールケーキ', 1600, 'あかりが喜びそうな贈り物', 'gift'], flower: ['すみれの花束', 1600, 'すみれが喜びそうな贈り物', 'gift'], gloves: ['革の作業手袋', 1600, 'りんが喜びそうな贈り物', 'gift'],
};
const JOBS = [['引っこし屋', 'pw', 5600, -20], ['自転車便', 'rn', 5000, -16], ['塾の先生', 'mn', 4600, -9], ['寿司屋の皿洗い', 'tc', 4300, -11], ['海の家の売り子', 'df', 4800, -14]];

// ---- 作成 ----
export function newCampus(o) {
  const r = new RNG(o.seed), P = o.pos === 'P', bat = {}; for (const [k] of BAT_KEYS) bat[k] = P ? 20 : r.int(27, 33);
  const hero = { id: uid('h'), name: o.name, given: '', pos: o.pos, bats: o.bats, throws: o.throws, num: o.num || r.int(1, 18), bat, skills: [], face: o.face || makeFace(r), form: 0, made: true };
  if (P) { hero.pit = { vel: 130, ctl: r.int(30, 35), sta: r.int(32, 37), pitches: [{ t: 'FA', lv: 4 }, { t: 'SL', lv: 1 }] }; hero.role = 'SP'; hero.slot = o.slot || 'over'; }
  const ty = TYPES[P ? 'P' : 'B'][o.type]; if (ty) for (const k in ty[1]) { if (k === 'vel' || k === 'ctl') hero.pit[k] += ty[1][k]; else if (k === 'brk') hero.pit.pitches[1].lv += ty[1][k]; else bat[k] += ty[1][k]; }
  if (o.plus) { if (P) { hero.pit.ctl += o.plus; hero.pit.sta += o.plus; } else for (const [k] of BAT_KEYS) bat[k] += o.plus; }
  const c = { v: 1, seed: r.s, t: 0, hero, P, hp: 90, mood: 1, hurt: 0, coach: 15, scout: 0, yen: 4000, pt: { pw: 8, tc: 8, rn: 8, df: 8, mn: 8 }, lv: {}, hint: {}, bond: Object.fromEntries(Object.keys(MATES).map(k => [k, 5])), love: { minato: 5, akari: 0, sumire: 0, rin: 0 }, met: { minato: 1 }, step: { minato: 0, akari: 0, sumire: 0, rin: 0 }, last: {}, mstep: {}, lover: null, ex: {}, sus: 0, lonely: 0, cd: 0, items: {}, likes: {}, dates: 0, place: {}, seen: {}, flag: {}, q: [], log: [], gn: 0, news: '', done: null };
  place(c); due(c); return c;
}
export function sane(c) { return !!(c && c.v === 1 && c.hero?.bat && c.hero.face && Array.isArray(c.hero.skills) && c.pt && c.love && c.bond && c.flag && c.step && Array.isArray(c.q) && Number.isFinite(c.t) && Number.isFinite(c.hp) && (!c.P || Array.isArray(c.hero.pit?.pitches))); }
const rng = c => { const r = new RNG(c.seed); r.done = () => { c.seed = r.s; }; return r; };
const roll = (c, f) => { const r = rng(c), v = f(r); r.done(); return v; };
export function place(c) { roll(c, r => { const ks = Object.keys(TRAIN.B); c.place = {}; for (const m in MATES) c.place[m] = r.chance(.45) ? r.pick(MATES[m].at) : r.chance(.75) ? r.pick(ks) : null; c.place.minato = r.chance(.5) ? r.pick(ks) : null; }); }
export const camp = c => [8, 9, 32, 33, 56, 57].includes(c.t); // 夏合宿

// ---- 経験点と能力 ----
export const maxHp = c => c.lover ? 110 : 100;
const unit = v => v < 40 ? 4 : v < 50 ? 5.5 : v < 60 ? 8 : v < 70 ? 12 : v < 80 ? 18 : v < 90 ? 28 : 44;
const MIX = { con: { tc: .65, mn: .35 }, pow: { pw: 1 }, spd: { rn: 1 }, arm: { pw: .5, df: .5 }, fld: { df: .7, rn: .3 }, eye: { mn: .6, tc: .4 }, vel: { pw: .7, rn: .3 }, ctl: { tc: .7, mn: .3 }, sta: { rn: .7, pw: .3 } };
const SMIX = { clutch: 'mn tc', wide: 'tc tc', pull: 'pw tc', first: 'tc mn', comeback: 'mn mn', tough: 'mn tc', arch: 'pw pw', steal: 'rn rn', laser: 'pw df', glove: 'df df', fire: 'pw pw', sharp: 'df df', pinch: 'mn mn', iron: 'rn rn', finish: 'df tc', heavy: 'pw rn' };
const split = (n, m) => { const o = {}; for (const k in m) o[k] = Math.max(1, Math.round(n * m[k])); return o; };
export const abilities = c => c.P ? ['vel', 'ctl', 'sta'] : BAT_KEYS.map(k => k[0]);
export const val = (c, k) => k === 'vel' ? c.hero.pit.vel : k === 'ctl' || k === 'sta' ? c.hero.pit[k] : c.hero.bat[k];
export const rate = (k, v) => k === 'vel' ? (v - 120) * 2.6 : v; // ランク表示用
export function cost(c, k) { const v = val(c, k); if (v >= (k === 'vel' ? 163 : 99)) return null; return split(k === 'vel' ? unit(rate(k, v)) * 2.9 : unit(v), MIX[k]); }
export const pitchCost = p => p.lv >= 7 ? null : split([0, 16, 24, 34, 48, 66, 90][p.lv], { df: .8, tc: .2 });
export const newPitchCost = () => split(34, { df: .7, tc: .3 });
export const skillCost = (c, s) => { const [a, b] = SMIX[s].split(' '), n = 84 * [1, .8, .64, .5][Math.min(3, c.hint[s] || 0)]; return a === b ? { [a]: Math.round(n) } : { [a]: Math.round(n * .55), [b]: Math.round(n * .45) }; };
export const buySkills = c => Object.keys(SMIX).filter(s => SKILLS[s].for === (c.P ? 'P' : 'B') && !c.hero.skills.includes(s));
export const can = (c, q) => !!q && Object.entries(q).every(([k, n]) => c.pt[k] >= n);
const pay = (c, q) => { if (!can(c, q)) return false; for (const k in q) c.pt[k] -= q[k]; return true; };
export function buy(c, k, n = 1) { let d = 0; while (d < n && pay(c, cost(c, k))) { if (c.P) c.hero.pit[k]++; else c.hero.bat[k]++; d++; } return d; }
export function buyPitch(c, t) { const p = c.hero.pit.pitches.find(x => x.t === t); if (p) { if (!pay(c, pitchCost(p))) return false; p.lv++; return true; } if (c.hero.pit.pitches.length > 5 || !PITCHES[t] || !pay(c, newPitchCost())) return false; c.hero.pit.pitches.push({ t, lv: 1 }); return true; }
export function buySkill(c, s) { if (c.hero.skills.includes(s) || !SMIX[s] || !pay(c, skillCost(c, s))) return false; c.hero.skills.push(s); return true; }
export const affordable = c => abilities(c).some(k => can(c, cost(c, k))) || c.P && c.hero.pit.pitches.slice(1).some(p => can(c, pitchCost(p))) || buySkills(c).some(s => c.hint[s] && can(c, skillCost(c, s)));

// ---- 効果 "hp+10 love.akari+6" を適用して、表示用の一覧を返す ----
const HAPPY = ['絶不調', '不調', 'ふつう', '好調', '絶好調'];
export const moodName = m => HAPPY[clamp(m, -2, 2) + 2];
export const loveCap = (c, g) => c.lover === g ? 100 : c.step[g] >= 3 ? 80 : c.step[g] === 2 ? 60 : c.step[g] === 1 ? 45 : 30;
export function apply(c, fx) {
  const out = [], push = (t, bad, k) => out.push({ t, bad: !!bad, k });
  for (const w of (typeof fx === 'string' ? fx.split(/\s+/) : [])) {
    const m = /^([a-z]+)(?:\.([\w/]+))?(?:([+-]\d+))?$/.exec(w); if (!m) continue; const [, k, a, ns] = m, n = +(ns || 1), s = n > 0 ? '+' : '';
    if (PT.includes(k)) { c.pt[k] = Math.max(0, c.pt[k] + n); push(`${ptName(k, c.P)} ${s}${n}`, n < 0, k); }
    else if (k === 'all') { for (const q of PT) c.pt[q] = Math.max(0, c.pt[q] + n); push(`すべての経験点 ${s}${n}`, n < 0); }
    else if (k === 'hp') { c.hp = clamp(c.hp + n, 0, maxHp(c)); push(`体力 ${s}${n}`, n < 0); }
    else if (k === 'mood') { const w0 = c.mood; c.mood = clamp(c.mood + n, -2, 2); if (c.mood !== w0) push(`調子 ${n > 0 ? '上昇' : '低下'}`, n < 0); }
    else if (k === 'coach') { c.coach = clamp(c.coach + n, 0, 100); push(`監督の評価 ${s}${n}`, n < 0); }
    else if (k === 'scout') { c.scout = Math.max(0, c.scout + n); push(`注目度 ${s}${n}`, n < 0); }
    else if (k === 'yen') { c.yen = Math.max(0, c.yen + n); push(`${n > 0 ? '+' : '-'}${Math.abs(n).toLocaleString()}円`, n < 0); }
    else if (k === 'love' && a === 'choco') { for (const g of GI) if (c.flag['ch_' + g]) { out.push(...apply(c, `love.${g}${s}${n}`)); delete c.flag['ch_' + g]; } delete c.flag.choco; }
    else if (k === 'love') { const g = a === 'lover' ? c.lover : a; if (!GIRLS[g]) continue; const w0 = c.love[g]; c.love[g] = n > 0 ? Math.max(w0, Math.min(loveCap(c, g), w0 + n)) : clamp(w0 + n, 0, 100); c.last[g] = c.t; push(`${GIRLS[g].short} ♥ ${n > 0 ? 'アップ' : 'ダウン'}`, n < 0, 'love'); }
    else if (k === 'bond') { const w0 = c.bond[a]; c.bond[a] = clamp(w0 + n, 0, 100); if (c.bond[a] !== w0) push(`${MATES[a].short}との絆 ${s}${c.bond[a] - w0}`, n < 0); }
    else if (k === 'hint') { const h = a.split('/')[c.P ? 1 : 0] || a; if (!SKILLS[h] || c.hero.skills.includes(h)) { c.pt.mn += 12; push(`${ptName('mn')} +12`, false, 'mn'); } else { c.hint[h] = Math.min(3, (c.hint[h] || 0) + n); push(`ヒント「${SKILLS[h].name}」Lv${c.hint[h]}`, false, 'hint'); } }
    else if (k === 'skill') { if (SKILLS[a] && !c.hero.skills.includes(a)) { c.hero.skills.push(a); push(`特性「${SKILLS[a].name}」を習得`, false, 'skill'); } }
    else if (k === 'hurt') { c.hurt = Math.max(c.hurt, n); push(`ケガ（${n}ターン）`, true); }
    else if (k === 'flag') c.flag[a] = 1;
    else if (k === 'lover') { c.lover = a; c.lonely = 0; c.love[a] = Math.max(c.love[a], 70); c.last[a] = c.t; push(`${GIRLS[a].short}と恋人になった`, false, 'skill'); }
    else if (k === 'part') { const g = c.lover; if (g) { c.ex[g] = 1; c.lover = null; c.love[g] = Math.min(c.love[g], 35); c.cd = 0; push(`${GIRLS[g].short}と別れた`, true); } }
    else if (k === 'step') { c.step[a] = Math.max(c.step[a], n); }
    else if (k === 'mstep') { c.mstep[a] = Math.max(c.mstep[a] || 0, n); }
    else if (k === 'met') { c.met[a] = 1; c.last[a] = c.t; if (n > 0 && !c.love[a]) c.love[a] = 5; }
    else if (k === 'item') { c.items[a] = (c.items[a] || 0) + n; push(`${ITEMS[a][0]}を手に入れた`); }
    else if (k === 'cd') c.cd = c.t + n;
    else if (k === 'sus') c.sus = Math.max(0, n > 0 ? c.sus + n : 0);
  }
  return out;
}

// ---- 練習など、1ターンの行動 ----
export const mateAt = (c, k) => Object.keys(MATES).filter(m => c.place[m] === k);
export const tag = (c, m, k) => c.bond[m] >= 60 && MATES[m].at.includes(k);
export const failRate = c => clamp((36 - c.hp) * 1.8, 0, 82);
export const lvOf = (c, k) => Math.min(5, 1 + Math.floor((c.lv[k] || 0) / 4) + (c.flag.machine && ['bat', 'fld'].includes(k) ? 1 : 0));
export function preview(c, k) {
  const ms = mateAt(c, k), tg = ms.filter(m => tag(c, m, k)), lv = lvOf(c, k), base = TRAIN[c.P ? 'P' : 'B'][k][1], mi = c.place.minato === k && c.met.minato, lk = c.lover && GIRLS[c.lover].key in base;
  const x = (1 + (lv - 1) * .14) * (1 + c.mood * .1) * (1 + ms.length * .1 + tg.length * .45 + (mi ? .08 : 0)) * (camp(c) ? 1.4 : 1) * (lk ? 1.12 : 1) * (c.hurt ? .5 : 1) * (c.hero.pos !== 'P' ? 1 : 1);
  return { ms, tg, lv, mi, x, gain: Object.fromEntries(Object.entries(base).map(([q, n]) => [q, Math.round(n * x * 1.02)])) };
}
export function train(c, k) {
  const p = preview(c, k), bad = !c.items.charm && roll(c, r => r.next() * 100) < failRate(c), cost = k === 'zen' ? roll(c, r => r.int(5, 9)) : k === 'gam' ? roll(c, r => r.int(22, 28)) : roll(c, r => r.int(15, 21)), risky = failRate(c) > 25; c.lv[k] = (c.lv[k] || 0) + 1;
  if (bad) { const hurt = roll(c, r => r.chance(.45)); return { bad: true, text: hurt ? '疲れた体が悲鳴をあげた。ケガをしてしまった。' : '疲れで集中できず、練習にならなかった。', fx: apply(c, `hp-10 mood-1 coach-1${hurt ? ' hurt+4' : ''}`) }; }
  let used = ''; if (c.items.charm && risky) { c.items.charm--; used = 'お守りが守ってくれた。'; }
  const g = Object.entries(p.gain).map(([q, n]) => `${q}+${Math.max(1, Math.round(n * roll(c, r => r.range(.88, 1.14))))}`).join(' ');
  const fx = apply(c, `${g} hp-${cost} ${p.ms.map(m => `bond.${m}+${roll(c, r => r.int(6, 9))}`).join(' ')} ${p.mi ? 'love.minato+2' : ''} ${k === 'gam' ? 'coach+4' : roll(c, r => r.chance(.4)) ? 'coach+1' : ''}`);
  if (p.tg.length && roll(c, r => r.chance(.3))) fx.push(...apply(c, `hint.${MATES[p.tg[0]].hint.join('/')}+1`));
  return { tag: p.tg, text: used + (p.tg.length ? `${p.tg.map(m => MATES[m].short).join('、')}と息がぴたりと合った。最高の練習だ。` : p.ms.length ? `${MATES[p.ms[0]].short}と声をかけ合って汗を流した。` : 'ひとり黙々と打ちこんだ。'), fx };
}
export function rest(c) { const h = roll(c, r => r.int(46, 62)); return { text: c.lover && roll(c, r => r.chance(.4)) ? `${GIRLS[c.lover].short}に「ちゃんと寝て」と言われたので、素直に寝た。` : 'たっぷり眠って、体が軽くなった。', fx: apply(c, `hp+${h}${roll(c, r => r.chance(.3)) ? ' mood+1' : ''}`) }; }
export function heal(c) { c.hurt = Math.max(0, c.hurt - 3); return { text: c.hurt ? '治療を受けた。もう少しで治りそうだ。' : 'ケガがすっかり治った。', fx: apply(c, 'hp+34') }; }
export function work(c) { const [n, k, y, h] = roll(c, r => r.pick(JOBS)); return { text: `${n}のアルバイトで働いた。`, fx: apply(c, `yen+${y} ${k}+7 hp${h}`) }; }
export function useItem(c, id) { const it = ITEMS[id]; if (!c.items[id] || !it[3] || it[3] === 'gift') return null; c.items[id]--; const e = it[3]; if (e.hintAny) { const s = buySkills(c).filter(x => (c.hint[x] || 0) < 3), h = s.length ? roll(c, r => r.pick(s)) : null; return h ? apply(c, `hint.${h}/${h}+1`) : apply(c, 'mn+14'); } return apply(c, Object.entries(e).map(([k, n]) => `${k}+${n}`).join(' ')); }
export function buyItem(c, id) { const it = ITEMS[id]; if (c.yen < it[1]) return false; c.yen -= it[1]; c.items[id] = (c.items[id] || 0) + 1; return true; }

// ---- 街と恋 ----
export const known = c => GI.filter(g => c.met[g]);
export const dateable = c => GI.filter(g => c.met[g] && c.step[g] >= 1);
export const hearts = (c, g) => clamp(Math.floor(c.love[g] / 20), 0, 5);
export const relation = (c, g) => !c.met[g] ? 'まだ出会っていない' : c.lover === g ? '恋人' : c.ex[g] && c.love[g] < 50 ? '元恋人' : c.step[g] >= 3 ? '気になる人' : c.step[g] === 2 ? '仲のいい友だち' : c.step[g] === 1 ? '友だち' : '知り合い';
export const canConfess = (c, g) => !c.lover && c.step[g] >= 3 && c.love[g] >= 62 && c.t >= c.cd;
export const confessRate = (c, g) => clamp((c.love[g] - 48) / 26, .3, 1);
export function town(c, id) { // 街へ出る。会話シーンのidを返す
  const g = PLACES[id].girl; if (!g) return roll(c, r => r.pick(SCENES.filter(s => s.kind === 'shrine'))).id; if (!c.met[g]) return 'meet_' + g;
  const pool = SCENES.filter(s => s.kind === 'town' && s.who === g), un = pool.filter(s => !c.seen[s.id]); return roll(c, r => r.pick(un.length ? un : pool)).id;
}
export const townFx = (c, id) => { const g = PLACES[id].girl; return `hp+${g ? 14 : 18}${g ? ` ${GIRLS[g].key}+8` : ' mn+6'}`; };
export function date(c, g, id) { // デート。質問つきの場面を組み立てる
  const D = DATES[id], like = D[4][GI.indexOf(g)], used = c.dq ||= {}, qs = QUIZ[g], left = qs.map((_, i) => i).filter(i => !(used[g] || []).includes(i)), i = roll(c, r => r.pick(left.length ? left : qs.map((_, i) => i))); used[g] = [...(left.length > 1 ? used[g] || [] : []), i]; c.yen -= D[1]; c.dates++; c.likes[g + '.' + id] = like;
  let fx = `love.${g}+${[0, 5, 8, 12][like]} hp+12 mood+1`; const two = c.lover && c.lover !== g; if (two) { c.sus++; } if (roll(c, r => r.chance(c.lover === g ? .55 : .3))) fx += ` hint.${GIRLS[g].hint.join('/')}+1`; return { place: id, like, quiz: qs[i], fx, two };
}
const contact = (c, g) => c.t - (c.last[g] ?? c.t);

// 誕生日の贈り物の選択肢
export function giftOptions(c, g) {
  const out = [], fav = GIRLS[g].gift; for (const id in ITEMS) if (ITEMS[id][3] === 'gift' && c.items[id]) out.push({ l: `${ITEMS[id][0]}を贈る`, item: id, fx: `love.${g}+${id === fav ? 16 : 8}${id === fav ? ' mood+1' : ''}`, lines: [{ t: 'nar', x: id === fav ? '包みをあけた瞬間、目が大きくひらいた。ずっと欲しかったものだったらしい。' : '少し驚いてから、大事そうに胸にかかえてくれた。' }] });
  if (c.yen >= 1200) out.push({ l: 'ケーキをごちそうする', fx: `love.${g}+7 yen-1200`, lines: [{ t: 'nar', x: 'いちごのケーキを二つ。ろうそくの火を、一緒に吹き消した。' }] });
  out.push({ l: '「おめでとう」と伝える', fx: `love.${g}+4`, lines: [{ t: 'nar', x: '飾らない言葉だったけれど、ちゃんと伝わったようだ。' }] }); return out;
}
// 夏祭りやクリスマスに誘える相手
export const inviteOptions = (c, pre, min) => [...GI.filter(g => c.met[g] && (c.lover === g || c.step[g] >= 1 && c.love[g] >= min)).map(g => ({ l: `${GIRLS[g].short}を誘う`, go: `${pre}_${g}`, fx: c.lover && c.lover !== g ? 'sus+1' : '', who: g })), { l: '野球部のみんなで過ごす', go: `${pre}_mates`, fx: '' }];

// ---- ターンを進める。起きる場面を q に積む ----
export function advance(c) {
  c.t++; if (c.hurt) c.hurt--; if (c.t % 2 === 0) c.yen += 2000; if (c.t % 5 === 0 && c.mood > 0 && !c.lover) c.mood--;
  for (const g of GI) if (c.met[g] && c.lover !== g && contact(c, g) > 9 && c.love[g] > [5, 18, 36, 54][Math.min(3, c.step[g])]) c.love[g]--;
  if (c.lover && contact(c, c.lover) > 3) c.love[c.lover] = Math.max(0, c.love[c.lover] - 3); // 会わないと気持ちがはなれる
  if (c.t < TURNS) { place(c); due(c); }
}
const add = (c, id) => { if (byId[id] && !c.q.includes(id)) c.q.push(id); };
export function due(c) {
  c.q = []; const y = c.t % 24, g = c.lover; for (const s of SCENES) if (s.kind === 'story' && s.t === c.t && !c.seen[s.id] && (!s.if || cond(c, s.if))) add(c, s.id);
  if (c.flag.after) { add(c, c.flag.after); delete c.flag.after; }
  if (GAMES[c.t] && gameAt(c)) return; const busy = () => c.q.length > 0;
  if (!busy() && y === 7 && known(c).length) add(c, 'ask_fes'); else if (!busy() && y === 17 && known(c).length) add(c, 'ask_xmas'); else if (y === 18) add(c, 'newyear'); else if (y === 20 && known(c).some(k => c.love[k] >= 20)) add(c, 'valentine'); else if (y === 22 && c.flag.choco) add(c, 'white');
  for (const k of GI) if (!busy() && y === GIRLS[k].bt && c.met[k] && c.love[k] >= 12) add(c, 'bd_' + k);
  if (busy()) return;
  if (c.t >= 6 && !c.met.sumire) return add(c, 'meet_sumire'); if (c.t >= 10 && !c.met.rin) return add(c, 'meet_rin');
  if (g) {
    if (c.love[g] < 45) return add(c, 'breakup'); if (c.sus > 0 && roll(c, r => r.chance(.3 + c.sus * .2))) return add(c, 'jealous');
    if (contact(c, g) >= 6) { c.last[g] = c.t - 1; c.lonely++; return add(c, c.lonely > 1 ? 'lonely2' : 'lonely1'); }
    if (c.step[g] === 4 && c.love[g] >= 82 && c.t >= 40 && !c.seen[`r_${g}_5`]) return add(c, `r_${g}_5`); if (c.step[g] === 3 && c.love[g] >= 74 && !c.seen[`r_${g}_4`]) return add(c, `r_${g}_4`);
  }
  for (const k of GI) { const n = c.step[k] + 1, need = [0, 14, 32, 50][n]; if (c.met[k] && n <= 3 && c.love[k] >= need && c.t - (c['r' + k] ?? -9) >= 3) { c['r' + k] = c.t; return add(c, `r_${k}_${n}`); } }
  for (const m in MATES) { const n = (c.mstep[m] || 0) + 1; if (n <= 3 && c.bond[m] >= [0, 18, 45, 75][n] && !c.seen[`m_${m}_${n}`]) return add(c, `m_${m}_${n}`); }
  const x = roll(c, r => r.next()); if (x < .34) { const ms = MESSAGES.filter(s => c.met[s.who] && c.step[s.who] >= 1 && !c.seen[s.id] && (!s.if || cond(c, s.if))), mine = ms.filter(s => s.who === c.lover), l = mine.length ? mine : ms; if (l.length) return add(c, roll(c, r => r.pick(l)).id); }
  if (x < .62) { const pool = SCENES.filter(s => s.kind === 'random' && !c.seen[s.id] && (!s.if || cond(c, s.if))); if (pool.length) add(c, roll(c, r => r.pick(pool)).id); }
}
export function cond(c, s) { // "P" "!P" "lover" "lover.rin" "flag.x" "t>20" を , でつなぐ
  return s.split(',').every(q => { const no = q[0] === '!', k = no ? q.slice(1) : q, [a, b] = k.split('.'); let v; const m = /^(t|scout|coach|yen)([<>])(\d+)$/.exec(k); if (m) v = m[2] === '>' ? c[m[1]] > +m[3] : c[m[1]] < +m[3]; else v = a === 'P' ? c.P : a === 'B' ? !c.P : a === 'lover' ? (b ? c.lover === b : !!c.lover) : a === 'flag' ? !!c.flag[b] : a === 'met' ? !!c.met[b] : a === 'bond' ? c.bond[b] >= 60 : a === 'hurt' ? c.hurt > 0 : false; return no ? !v : v; });
}
export function finish(c, id) { c.seen[id] = 1; if (id === 'jealous' && c.lover) { c.jl = (c.jl || 0) + 1; c.love[c.lover] = Math.max(0, c.love[c.lover] - 12 * (c.jl - 1)); } const i = c.q.indexOf(id); if (i >= 0) c.q.splice(i, 1); }

// ---- 試合 ----
const star = (t, pos, o, up) => { const i = t.order.findIndex(x => x.pos === pos); if (i < 0) return; const p = t.players[t.order[i].pid]; p.name = o.name; p.face = o.face; if (o.skill && !p.skills.includes(o.skill)) p.skills = [o.skill, ...p.skills].slice(0, 2); for (const k in o.up || {}) p.bat[k] = clamp(p.bat[k] + o.up[k], 15, 97); for (const k in p.bat) p.bat[k] = clamp(Math.round(p.bat[k] + up), 15, 97); };
const FACES = { daigo: { skin: '#f0b98a', hair: '#1c1512', brow: 2, eye: 3, mouth: 1, cheek: true, beard: 0 }, hayate: { skin: '#fccfa6', hair: '#8a5a2b', brow: 0, eye: 1, mouth: 2, cheek: true, beard: 0 }, reiichi: { skin: '#ffe6d2', hair: '#e0b84a', brow: 1, eye: 4, mouth: 1, cheek: false, beard: 0 }, sogen: { skin: '#e8b084', hair: '#5a6a72', brow: 2, eye: 3, mouth: 0, cheek: false, beard: 0 }, kujo: { skin: '#fbe0cc', hair: '#c4cbd6', brow: 1, eye: 4, mouth: 0, cheek: false, beard: 0 } };
export function univTeam(c) {
  const lv = 43 + c.t * .27, t = makeTeam({ ...UNIV }, 4321 + Math.floor(c.t / 12), lv), B = m => (c.bond[m] - 40) * .1, h = { ...c.hero, id: 'hero' }; t.players.hero = h;
  star(t, 'C', { name: '轟', face: FACES.daigo, skill: 'arch', up: { pow: 12, spd: -8 } }, B('daigo')); star(t, 'CF', { name: '風見', face: FACES.hayate, skill: 'steal', up: { spd: 20, pow: -8 } }, B('hayate')); star(t, 'SS', { name: '鳳', face: FACES.reiichi, skill: 'glove', up: { fld: 10 } }, B('reiichi')); star(t, '3B', { name: '雲水', face: FACES.sogen, skill: 'clutch', up: { eye: 12, con: 6 } }, B('sogen'));
  if (c.P) { h.pos = 'P'; t.sp = ['hero', ...t.sp.slice(1)]; }
  else { const i = t.order.findIndex(o => o.pos === h.pos), old = t.order[i]; const line = t.order.map((o, j) => ({ ...t.players[j === i ? 'hero' : o.pid], _p: o.pos })); if (!['C', 'CF', 'SS', '3B'].includes(old.pos)) t.bench.push(old.pid); else { const d = line.findIndex(x => x._p === 'DH'); t.bench.push(t.order[d].pid); line[d] = { ...t.players[old.pid], _p: 'DH' }; } t.order = battingOrder(line).map(p => ({ pid: p.id, pos: p._p })); const hi = t.order.findIndex(o => o.pid === 'hero'), to = c.coach >= 65 ? 3 : c.coach >= 40 ? 2 : c.coach >= 22 ? 5 : 7, a = t.order[hi]; t.order[hi] = t.order[to]; t.order[to] = a; }
  return t;
}
export function campusGame(c, diff) {
  const G = gameAt(c), n = c.gn || 0, R = G.rounds?.[n], rv = R ? R[1] : G.opp, base = G.lv + n * 2, mine = univTeam(c), opp = makeTeam({ id: 'riv' + n, city: rv[0], nick: '大学', abbr: rv[0], c1: rv[1], c2: rv[2], mark: rv[0][0], trait: {} }, 7000 + c.t * 17 + n, base);
  if (G.kujo) { const p = opp.players[opp.sp[0]], b = opp.players[opp.order[3].pid]; if (c.P) { b.name = '九条'; b.face = FACES.kujo; for (const k of ['con', 'pow', 'eye']) b.bat[k] = clamp(b.bat[k] + 9, 20, 92); b.skills = ['clutch', 'wide']; } else { p.name = '九条'; p.face = FACES.kujo; p.pit.vel += 5; p.pit.ctl = clamp(p.pit.ctl + 7, 20, 92); p.skills = ['fire', 'pinch']; } }
  for (const t of [mine, opp]) for (const p of Object.values(t.players)) if (p.pit && p.id !== 'hero') p.pit.vel = Math.round(p.pit.vel - 5 + (base - 50) * .2);
  const user = c.t === 5 ? 0 : 1, game = Game.create({ away: user ? opp : mine, home: user ? mine : opp, innings: 9, user, diff, seed: Math.imul(c.seed ^ (c.t * 8 + n + 1), 2654435761) >>> 0, needWinner: true, stadium: c.t === 53 ? 'city' : 'bay', time: ['day', 'dusk', 'night'][(c.t + n) % 3] }); game.s.sides[user].form.hero = clamp(c.mood, -2, 2);
  return { game, name: R ? `${G.name} ${R[0]}` : G.name, last: !G.rounds || n >= G.rounds.length - 1, from: c.coach >= 60 ? 6 : 7 };
}
export function afterGame(c, gs, last) {
  const sd = gs.sides[gs.user], win = gs.winner === gs.user, o = { win, line: '', pts: 0 };
  if (c.P) { const p = sd.ps.hero; if (p) { o.pts = Math.round(p.outs * .8 + p.k * 1.5 - p.r * 3); o.line = `${Math.floor(p.outs / 3)}回${p.outs % 3 ? p.outs % 3 + '/3' : ''} 被安打${p.h} 奪三振${p.k} 失点${p.r}`; } } else { const b = sd.bs.hero; if (b) { o.pts = Math.round(b.h * 5 + b.d * 3 + b.t * 5 + b.hr * 10 + b.rbi * 3 + b.bb * 2 - b.k); o.line = `${b.ab}打数${b.h}安打 ${b.hr}本塁打 ${b.rbi}打点`; } }
  o.pts = clamp(o.pts, 1, 60); const n = Math.round(3 + o.pts * .15 + (win ? 2 : 0)); o.fx = apply(c, `all+${n} scout+${o.pts + (win ? 8 : 0)} coach+${win ? 6 : 2} hp-12 mood${win ? '+1' : '-1'}${c.lover ? ' love.lover+4' : ''}`);
  c.log.push({ t: c.t, win, line: o.line, R: gs.R.slice(), u: gs.user }); const go = win && !last; if (go) c.gn++; else {
    c.gn = 0; const t = c.t; if (win) c.flag['w' + t] = 1; if (t === 50 && win) { c.flag.spring = 1; c.flag.saved = 1; } if (t === 53 && win) c.flag.champ = 1; if (t === 60 && win) { c.flag.fall = 1; c.flag.saved = 1; }
    c.flag.after = `g${t}${win ? 'w' : 'l'}`; advance(c);
  } o.go = go; return o;
}

// ---- ドラフトと結末 ----
export function draft(c) {
  const o = overall(c.hero), s = o + Math.min(18, c.scout * .06) + (c.flag.champ ? 4 : 0) + (c.flag.spring || c.flag.fall ? 2 : 0), club = roll(c, r => r.pick(TEAMS)).id, g = s >= 93 ? 1 : s >= 85 ? 2 : s >= 77 ? 3 : s >= 69 ? 4 : s >= 61 ? 5 : s >= 53 ? 7 : 0;
  c.done = { ovr: o, score: Math.round(s), rank: g, club, text: g === 1 ? 'ドラフト1位指名' : g ? `ドラフト${g}位指名` : '育成ドラフト指名' }; return c.done;
}
export function title(c) { const L = !!c.lover, r = c.done.rank; return L && c.seen[`r_${c.lover}_5`] && c.flag.champ && r === 1 ? '恋も白球も、頂点へ' : c.flag.champ && r === 1 ? '海から昇った一番星' : L && c.seen[`r_${c.lover}_5`] ? `${GIRLS[c.lover].short}と歩く道` : c.flag.champ ? '日本一の潮ノ宮' : r && r <= 2 ? 'プロが恋した才能' : L ? '恋と汗の900日' : c.flag.saved ? 'グラウンドを守った人' : Object.values(c.bond).filter(b => b >= 75).length >= 3 ? '最高の仲間たち' : 'まだ途中の青春'; }
export function graduate(c) { const p = JSON.parse(JSON.stringify(c.hero)); p.id = uid('m'); p.made = true; p.club = c.done.club; p.from = '潮ノ宮大 ' + c.done.text.replace('ドラフト', '').replace('指名', ''); if (c.lover) p.love = c.lover; if (p.pit) { p.role = 'SP'; p.pit.pitches.sort((a, b) => (a.t === 'FA' ? -1 : b.t === 'FA' ? 1 : b.lv - a.lv)); } return p; }
