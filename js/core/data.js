// 球種・特性・球団・選手の生成データ(すべて架空)
import { RNG, clamp, uid } from './util.js';

// br: 変化量[m]。x はグラブ側が+、y は直球軌道からのずれ。右投手を捕手側から見た向きで +x が一塁側
export const PITCHES = {
  FA: { name: 'ストレート', short: 'スト', sf: 1.00, br: [-0.02, 0.07], col: '#ff4d4d', late: 1.6 },
  TS: { name: 'ツーシーム', short: 'ツーシ', sf: 0.975, br: [-0.15, -0.07], col: '#ff8a3d', late: 2.4 },
  CT: { name: 'カットボール', short: 'カット', sf: 0.945, br: [0.14, -0.04], col: '#ffb02e', late: 3.2 },
  SL: { name: 'スライダー', short: 'スラ', sf: 0.88, br: [0.33, -0.12], col: '#ffd92e', late: 2.3 },
  CU: { name: 'カーブ', short: 'カーブ', sf: 0.76, br: [0.22, -0.44], col: '#6fd66f', late: 1.9 },
  SC: { name: 'スローカーブ', short: 'スロカ', sf: 0.65, br: [0.24, -0.58], col: '#35c9a5', late: 1.8 },
  FO: { name: 'フォーク', short: 'フォーク', sf: 0.885, br: [0.0, -0.42], col: '#35b6f2', late: 3.0 },
  CH: { name: 'チェンジアップ', short: 'チェンジ', sf: 0.80, br: [-0.09, -0.24], col: '#6a8dff', late: 2.0 },
  SI: { name: 'シンカー', short: 'シンカ', sf: 0.885, br: [-0.24, -0.30], col: '#a678ff', late: 2.4 },
  SH: { name: 'シュート', short: 'シュート', sf: 0.94, br: [-0.27, -0.05], col: '#ff74c4', late: 2.4 },
  KN: { name: 'ナックル', short: 'ナックル', sf: 0.68, br: [0.0, -0.22], col: '#c9d1d9', late: 1.8, wob: 0.13 },
};
export const PITCH_KEYS = Object.keys(PITCHES);

// 特性: core/game.js と core/play.js で実効果を持つ
export const SKILLS = {
  clutch:  { name: '勝負師',       for: 'B', desc: '得点圏で巧打・長打が上がる' },
  wide:    { name: '広角打法',     for: 'B', desc: '振り遅れても打球が失速しない' },
  pull:    { name: '引っぱり番長', for: 'B', desc: '引っぱった打球が伸びる' },
  first:   { name: '初球の鬼',     for: 'B', desc: '初球のミートカーソルが広がる' },
  comeback:{ name: '逆境',         for: 'B', desc: '終盤に負けていると打撃が上がる' },
  tough:   { name: '粘り打ち',     for: 'B', desc: '2ストライクからミートが上がる' },
  arch:    { name: '放物線',       for: 'B', desc: '強振の打球がスタンドへ伸びる' },
  steal:   { name: '韋駄天',       for: 'B', desc: '盗塁と走塁の加速が良い' },
  laser:   { name: 'レーザー送球', for: 'B', desc: '送球が速く正確' },
  glove:   { name: '職人グラブ',   for: 'B', desc: '守備範囲が広く、飛びつきに強い' },
  fire:    { name: '火の玉',       for: 'P', desc: 'ストレートがホップして見える' },
  sharp:   { name: '切れ味',       for: 'P', desc: '変化球が手元で鋭く曲がる' },
  pinch:   { name: '鉄仮面',       for: 'P', desc: 'ピンチで制球と球威が上がる' },
  iron:    { name: '鉄腕',         for: 'P', desc: 'スタミナの減りが遅い' },
  finish:  { name: '決め球',       for: 'P', desc: '2ストライクで球がよく動く' },
  heavy:   { name: '重い球',       for: 'P', desc: '打球が飛びにくい' },
  // 大学編だけで手に入る特性。投打どちらにも効く
  data:    { name: 'みなとの予測', for: 'R', desc: '同じ相手との2度目の対戦から力が上がる' },
  cheer:   { name: 'あかりの声',   for: 'R', desc: '7回以降とチャンス・ピンチで力が上がる' },
  rhythm:  { name: 'すみれの拍',   for: 'R', desc: 'ミートと制球がいつも安定する' },
  tool:    { name: 'りんの印',     for: 'R', desc: '打球が伸び、投げては打球を殺す' },
  star:    { name: '一番星',       for: 'R', desc: '同点か負けている終盤に、だれより輝く' },
};

export const POS_NAME = { P: '投', C: '捕', '1B': '一', '2B': '二', '3B': '三', SS: '遊', LF: '左', CF: '中', RF: '右', DH: '指' };
export const POS_FULL = { P: 'ピッチャー', C: 'キャッチャー', '1B': 'ファースト', '2B': 'セカンド', '3B': 'サード', SS: 'ショート', LF: 'レフト', CF: 'センター', RF: 'ライト', DH: 'DH' };
export const FIELD_POS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
export const BAT_KEYS = [['con', '巧打'], ['pow', '長打'], ['spd', '走力'], ['arm', '肩力'], ['fld', '守備'], ['eye', '選球']];

export const rank = v => v >= 90 ? 'S' : v >= 80 ? 'A' : v >= 70 ? 'B' : v >= 58 ? 'C' : v >= 46 ? 'D' : v >= 34 ? 'E' : 'F';

export const TEAMS = [
  { id: 'polar', city: '旭川', nick: 'ノースベアーズ', abbr: '旭川', c1: '#1d4fb8', c2: '#dff1ff', trait: { pit: 8, con: -2 }, stadium: 'dome', blurb: '投手王国。1点を守り切る' },
  { id: 'sky', city: '東京', nick: 'スカイランナーズ', abbr: '東京', c1: '#0f9fdc', c2: '#ffffff', trait: { spd: 14, con: 3, pow: -7 }, stadium: 'city', blurb: '走る野球で相手を崩す' },
  { id: 'fox', city: '金沢', nick: 'ゴールドフォックス', abbr: '金沢', c1: '#d79a00', c2: '#2b2118', trait: { fld: 10, con: 5, pit: 1, pow: -4 }, stadium: 'classic', blurb: '守備と巧打の職人集団' },
  { id: 'harbor', city: '神戸', nick: 'ハーバーナイツ', abbr: '神戸', c1: '#5f2f9e', c2: '#f4d8ff', trait: { pit: 4, eye: 7 }, stadium: 'bay', blurb: '選球眼と継投で勝つ' },
  { id: 'sun', city: '松山', nick: 'オレンジサンズ', abbr: '松山', c1: '#f0661a', c2: '#fff3d9', trait: { con: 7, spd: 3, pit: -3 }, stadium: 'classic', blurb: 'つながる打線' },
  { id: 'volcano', city: '鹿児島', nick: 'ボルケーノズ', abbr: '鹿児島', c1: '#cc1830', c2: '#1a1014', trait: { pow: 13, eye: -6, pit: -2 }, stadium: 'bay', blurb: '一発で試合を決める重量打線' },
];
export const teamName = t => t.city + t.nick;

export const STADIUMS = {
  city:    { name: '東京スカイパーク', line: 98, center: 120, wall: 3.2 },
  dome:    { name: '旭川スノーアリーナ', line: 101, center: 123, wall: 4.2 },
  classic: { name: '松風球場', line: 96, center: 119, wall: 2.8 },
  bay:     { name: 'ベイサイドスタジアム', line: 99, center: 121, wall: 3.6 },
};

const SURNAMES = ('相馬 青柳 赤松 秋元 朝倉 芦田 東 安達 雨宮 荒川 有馬 飯島 五十嵐 池内 石動 泉 磯部 市川 稲葉 今泉 岩瀬 上杉 宇野 梅原 江口 榎本 遠藤 大河原 大路 大和田 岡部 荻野 奥寺 小田切 落合 海堂 風間 片桐 勝田 金子 鎌田 神谷 河合 川端 神崎 菊地 北見 木下 桐生 久遠 日下部 工藤 倉橋 黒瀬 桑原 源田 小泉 古賀 小暮 児玉 後藤 駒井 西園寺 早乙女 榊 桜庭 佐久間 笹川 沢村 椎名 塩見 志賀 柴崎 島津 清水 白石 新庄 菅原 杉浦 須藤 瀬戸 相楽 高城 高梨 滝沢 武田 橘 立花 辰巳 谷口 千葉 土屋 堤 津田 鶴見 寺島 天童 堂島 遠山 徳永 戸田 富樫 内藤 長瀬 中条 永井 成瀬 南雲 新田 仁科 西尾 野上 野々村 萩原 橋爪 花村 羽生 速水 日高 氷室 平賀 広瀬 深町 藤堂 二階堂 古川 北条 星野 堀内 本郷 前園 牧野 町田 松永 三上 水沢 御堂 南 宮部 村雨 室井 望月 森下 八木 矢島 安井 柳 山吹 結城 湯川 横溝 吉良 六車 若林 鷲尾 渡会').split(' ');
const GIVEN = ('蒼 蓮 陽翔 湊 樹 大和 颯太 悠真 朔 隼人 翼 健太 大輝 拓海 直樹 亮 和真 誠 一輝 龍之介 翔平 涼介 慎吾 剛 光 大地 圭吾 恭平 駿 海斗').split(' ');
const HAIR = ['#1c1512', '#2a1d16', '#3b281b', '#5a3a22', '#7b4f2a', '#141418'];
const SKIN = ['#ffd9b8', '#fccfa6', '#f3bd8f', '#e2a474', '#c98a5c'];

export function makeFace(r) {
  return { skin: r.pick(SKIN), hair: r.pick(HAIR), brow: r.int(0, 3), eye: r.int(0, 4), mouth: r.int(0, 3), cheek: r.chance(.35), beard: r.chance(.12) ? r.int(1, 2) : 0, black: r.chance(.18) };
}
export function overall(p) {
  if (p.pos === 'P') {
    const v = clamp((p.pit.vel - 125) * 2.5, 0, 100), br = p.pit.pitches.filter(x => x.t !== 'FA').reduce((a, x) => a + x.lv, 0);
    return Math.round(v * .32 + p.pit.ctl * .3 + p.pit.sta * .12 + clamp(br * 6.6, 0, 100) * .26 + p.skills.length * 1.2);
  }
  const b = p.bat, w = { C: [.22, .2, .06, .18, .24, .1], SS: [.24, .15, .16, .13, .22, .1], '2B': [.27, .14, .17, .08, .22, .12], CF: [.26, .18, .2, .1, .16, .1] }[p.pos] || [.3, .3, .1, .08, .1, .12];
  return Math.round(['con', 'pow', 'spd', 'arm', 'fld', 'eye'].reduce((a, k, i) => a + b[k] * w[i], 0) + p.skills.length * 1.4 + 3);
}

const POS_BIAS = {
  C: { arm: 14, fld: 8, spd: -14, eye: 2 }, '1B': { pow: 13, spd: -10, fld: -4, arm: -6 }, '2B': { spd: 10, fld: 9, con: 4, pow: -10, arm: -4 },
  '3B': { pow: 7, arm: 9, fld: 2 }, SS: { fld: 14, spd: 9, arm: 9, pow: -9 }, LF: { pow: 8, con: 3, fld: -6 }, CF: { spd: 15, fld: 9, con: 4, pow: -3 },
  RF: { arm: 12, pow: 6, fld: 1 }, DH: { pow: 15, con: 4, fld: -22, spd: -12, arm: -10 }, P: { con: -30, pow: -30, fld: -5 },
};
const batSkills = Object.keys(SKILLS).filter(k => SKILLS[k].for === 'B'), pitSkills = Object.keys(SKILLS).filter(k => SKILLS[k].for === 'P');

export function makePlayer(r, pos, opt = {}) {
  const lvl = opt.level ?? 56, tr = opt.trait || {}, bias = POS_BIAS[pos] || {};
  const sd = opt.sd ?? 10;
  const bat = {};
  for (const [k] of BAT_KEYS) bat[k] = Math.round(clamp(r.gauss(sd, lvl + (bias[k] || 0) + (tr[k] || 0)), 12, 99));
  const used = opt.used || new Set();
  let name; do name = r.pick(SURNAMES); while (used.has(name)); used.add(name);
  const throws = ['C', '2B', '3B', 'SS'].includes(pos) ? 'R' : r.chance(pos === 'P' ? .3 : .22) ? 'L' : 'R';
  const p = {
    id: opt.id || uid('p'), name, given: r.pick(GIVEN), pos, throws, bats: throws === 'L' ? 'L' : r.chance(.34) ? 'L' : 'R',
    num: opt.num ?? r.int(1, 99), bat, skills: [], face: makeFace(r), form: opt.form ?? r.int(0, 3),
  };
  if (pos === 'P') {
    const role = opt.role || 'SP', pl = lvl + (tr.pit || 0);
    const types = r.shuffle(['SL', 'CU', 'FO', 'CH', 'CT', 'TS', 'SI', 'SH', 'SC']).slice(0, r.chance(.5) ? 3 : r.chance(.5) ? 4 : 2);
    if (r.chance(.03)) types[0] = 'KN';
    p.pit = {
      vel: Math.round(clamp(r.gauss(3.6, 144.5 + (pl - 56) * .22 + (role === 'SP' ? 0 : 2.5)), 131, 163)),
      ctl: Math.round(clamp(r.gauss(11, pl), 20, 98)),
      sta: Math.round(clamp(r.gauss(9, role === 'SP' ? 68 : 34), 15, 98)),
      pitches: [{ t: 'FA', lv: 4 }, ...types.map(t => ({ t, lv: Math.round(clamp(r.gauss(1.3, 3.2 + (pl - 56) * .06), 1, 7)) }))],
    };
    p.role = role; p.slot = r.pick(['over', 'over', 'over', 'three', 'three', 'side']);
  }
  const pool = pos === 'P' ? pitSkills : batSkills, n = r.next() < (lvl - 40) / 60 ? (r.chance(.3) ? 2 : 1) : 0;
  p.skills = r.shuffle(pool).slice(0, n);
  return p;
}

export function makeTeam(def, seed, base = 56) {
  const r = new RNG(seed), used = new Set(), nums = r.shuffle(Array.from({ length: 70 }, (_, i) => i + 1));
  const P = (pos, o = {}) => makePlayer(r, pos, { level: base + (o.d || 0), trait: def.trait, used, num: nums.pop(), id: def.id + '_' + nums.length, ...o });
  const field = [...FIELD_POS, 'DH'].map(pos => P(pos, { d: r.gauss(4, 3) }));
  // 看板選手を1人つくる
  const star = r.pick(field); for (const k of ['con', 'pow', 'eye']) star.bat[k] = Math.min(97, star.bat[k] + 15);
  if (star.skills.length < 2) star.skills = r.shuffle(batSkills).slice(0, 2);
  const bench = ['C', 'SS', 'CF', '1B'].map(pos => P(pos, { d: -6 }));
  const sp = [8, 3, 0, -3].map(d => P('P', { role: 'SP', d }));
  const rp = [2, -1, -3].map(d => P('P', { role: 'RP', d }));
  const cl = P('P', { role: 'CL', d: 9 });
  const players = {}; for (const p of [...field, ...bench, ...sp, ...rp, cl]) players[p.id] = p;
  return { ...def, players, order: battingOrder(field).map(p => ({ pid: p.id, pos: p.pos })), bench: bench.map(p => p.id), sp: sp.map(p => p.id), rp: rp.map(p => p.id), cl: cl.id };
}
// 打順: 1番は出塁+足、3・4番は長打、下位は残り
export function battingOrder(ps) {
  const rest = ps.slice(), out = Array(9), take = (i, f) => { rest.sort((a, b) => f(b.bat) - f(a.bat)); out[i] = rest.shift(); };
  take(3, b => b.pow * 1.2 + b.con); take(2, b => b.con * 1.2 + b.pow); take(0, b => b.spd + b.con * .7 + b.eye * .7);
  take(4, b => b.pow * 1.3 + b.con * .6); take(1, b => b.con + b.eye * .6 + b.spd * .4);
  for (const i of [5, 6, 7, 8]) take(i, b => b.con + b.pow);
  return out;
}
export const LEAGUE_SEED = 20260401;
export const makeLeague = () => TEAMS.map((t, i) => makeTeam(t, LEAGUE_SEED + i * 977));
