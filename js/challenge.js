// 今日の挑戦状: 日付から決まる3つの名場面を、星1〜3で競う
import { RNG } from './core/util.js';
import { Game } from './core/game.js';

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// 結果 x: run=その回に動いた得点, win/tie/lose, outs=取ったアウト, pa=打席数, hit=最後の打席が安打, k=奪三振
// bat=true は自分の攻撃(裏)、false は自分の守り(表)。R=[相手, 自分]、on=走者のいる塁、slot=何番打者から始まるか
export const TASKS = [
  { id: 'gs', bat: true, name: '九回裏 満塁の一打', inn: 9, outs: 2, on: [1, 1, 1], R: [6, 3], slot: 3, text: '二死満塁、3点を追う。倒れればそこで終わり。', goal: ['1点を返す', '同点に追いつく', 'サヨナラ勝ち'], st: x => x.win ? 3 : x.run >= 3 ? 2 : x.run ? 1 : 0 },
  { id: 'one', bat: true, name: '一点を追う最終回', inn: 9, outs: 0, on: [1, 0, 0], R: [3, 2], slot: 1, text: '無死一塁。送るか、打つか、走るか。', goal: ['同点に追いつく', 'サヨナラ勝ち', '一死までにサヨナラ勝ち'], st: x => x.win ? (x.outs <= 1 ? 3 : 2) : x.run ? 1 : 0 },
  { id: 'last', bat: true, name: 'あと一人からの反撃', inn: 9, outs: 2, on: [0, 0, 0], R: [4, 3], slot: 2, text: '二死走者なし、1点を追う。最後の打者にはなれない。', goal: ['塁に出る', '同点に追いつく', 'サヨナラ勝ち'], st: x => x.win ? 3 : x.run ? 2 : x.pa > 1 ? 1 : 0 },
  { id: 'big', bat: true, name: '八回裏の大反撃', inn: 8, outs: 0, on: [0, 0, 0], R: [7, 3], slot: 0, text: '4点を追う八回裏。1番からの好打順で一気に返す。', goal: ['2点を返す', '4点で同点', '5点で逆転'], st: x => x.run >= 5 ? 3 : x.run >= 4 ? 2 : x.run >= 2 ? 1 : 0 },
  { id: 'third', bat: true, name: '三塁走者をかえせ', inn: 9, outs: 1, on: [0, 0, 1], R: [2, 2], slot: 4, text: '同点の九回裏、一死三塁。決め方はいくつもある。', goal: ['サヨナラ勝ち', '最初の打席で決める', '最初の打席、安打で決める'], st: x => x.win ? (x.pa === 1 ? (x.hit ? 3 : 2) : 1) : 0 },
  { id: 'jam', bat: false, name: '無死満塁の火消し', inn: 9, outs: 0, on: [1, 1, 1], R: [2, 5], slot: 3, text: '3点リードの九回表、無死満塁で中軸を迎えた。', goal: ['同点までで止める', '守りきって勝つ', '1点もやらずに勝つ'], st: x => x.win ? (x.run ? 2 : 3) : x.tie ? 1 : 0 },
  { id: 'close', bat: false, name: '一点差の守護神', inn: 9, outs: 0, on: [0, 0, 0], R: [2, 3], slot: 2, text: '九回表、相手は3番から。1点差を守りきれ。', goal: ['同点までで止める', '守りきって勝つ', '三者凡退で勝つ'], st: x => x.win ? (x.pa === 3 ? 3 : 2) : x.tie ? 1 : 0 },
  { id: 'pinch', bat: false, name: '一打逆転のピンチ', inn: 9, outs: 1, on: [0, 1, 1], R: [3, 4], slot: 4, text: '一死二・三塁、1点リード。外野の前に落ちれば逆転だ。', goal: ['同点までで止める', '守りきって勝つ', '三振を2つ奪って勝つ'], st: x => x.win ? (x.k >= 2 ? 3 : 2) : x.tie ? 1 : 0 },
  { id: 'kkk', bat: false, name: '三者三振に挑む', inn: 5, outs: 0, on: [0, 0, 0], R: [1, 1], slot: 2, sp: true, text: 'クリーンアップを力でねじ伏せる。狙うのは三振だけ。', goal: ['三振を1つ奪う', '三振を2つ奪う', '三振を3つ奪う'], st: x => Math.min(3, x.k) },
  { id: 'zero', bat: false, name: '同点の八回表', inn: 8, outs: 0, on: [1, 0, 0], R: [2, 2], slot: 0, text: '無死一塁で1番打者。ゴロを打たせれば一気に楽になる。', goal: ['1点までで止める', '無失点で切り抜ける', '打者3人以内で無失点'], st: x => x.run > 1 ? 0 : x.run ? 1 : x.pa <= 3 ? 3 : 2 },
];
// その日の3問: 攻撃1、守り1、どちらか1
export function daily(day) {
  const r = new RNG([...day].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7)), b = TASKS.filter(t => t.bat), p = TASKS.filter(t => !t.bat), a = r.pick(b), q = r.pick(p), rest = TASKS.filter(t => t !== a && t !== q);
  return [a, q, r.pick(rest)].map(t => ({ t, opp: r.int(0, 4), seed: r.int(1, 1e9) }));
}
// 場面をつくる。me は自分の球団、others は残りの5球団
export function scene(q, me, others, diff, time) {
  const t = q.t, op = others[q.opp % others.length], g = Game.create({ away: op, home: me, innings: 9, user: 1, diff, stadium: me.stadium, time, seed: (q.seed + Math.random() * 1e6) >>> 0, rot: [q.opp % 4, q.opp % 4], maxExtra: 0, meta: { mode: 'chal' } }), s = g.s, r = new RNG(q.seed);
  s.top = !t.bat; s.inning = t.inn; s.outs = t.outs; s.R = t.R.slice();
  s.line = [0, 1].map(i => { const n = i === 0 || t.bat ? t.inn : t.inn - 1, L = Array(n).fill(0); for (let k = 0; k < t.R[i]; k++) L[r.int(0, t.inn - 2)]++; return L; }); s.H = t.R.map(x => x + r.int(2, 5));
  if (!t.sp) { const cl = g.def.team.cl; if (g.def.pit !== cl) g.changePitcher(g.fi, cl); }
  g.off.bat = t.slot; s.bases = t.on.map((v, i) => { if (!v) return null; const back = t.on.slice(0, i).filter(Boolean).length + 1; return { id: g.off.order[(t.slot + 9 - back) % 9].pid, by: g.def.pit }; });
  s.chal = { R: t.R.slice(), outs: t.outs, bat: t.bat, k0: g.pst.k, pa: 0, k: 0, hit: false }; return g;
}
// 打席が終わるたびに呼ぶ
export function track(g, o) { const c = g.s.chal; if (!c || !o?.pa) return; c.pa++; if (o.call === 'k') c.k++; c.hit = (o.hitN || 0) > 0; c.outsNow = g.s.over || o.half ? c.outsNow : g.s.outs; }
export function judge(g, t) {
  const s = g.s, c = s.chal, i = c.bat ? 1 : 0, run = s.R[i] - c.R[i], d = s.R[1] - s.R[0];
  return { ...c, run, win: d > 0, tie: d === 0, lose: d < 0, outs: c.outsNow ?? c.outs, st: t.st({ ...c, run, win: d > 0, tie: d === 0, lose: d < 0, outs: c.outsNow ?? c.outs }) };
}
export const RANKS = [[0, '新入り'], [8, '代打の切り札'], [20, 'レギュラー'], [40, '主砲'], [70, 'エースで四番'], [110, '球界の顔'], [160, '生ける伝説']];
export const rankOf = n => RANKS.filter(r => n >= r[0]).at(-1)[1];
export const nextRank = n => RANKS.find(r => n < r[0]);
export const bonusOf = n => Math.min(6, Math.floor(n / 10)); // 育成の初期能力に足す値
export const starHTML = (n, of = 3) => `<span class="stars" aria-label="星${n}">${'★'.repeat(n)}<i>${'★'.repeat(of - n)}</i></span>`;
