// ペナント: 6球団25試合 + 上位2球団の日本一決定戦(先に2勝)
import { RNG } from './util.js';
import { TEAMS } from './data.js';
import { Game, addStats, newBat, newPit } from './game.js';

const ROUNDS = [[[0, 5], [1, 4], [2, 3]], [[5, 3], [4, 2], [0, 1]], [[1, 5], [2, 0], [3, 4]], [[5, 4], [0, 3], [1, 2]], [[2, 5], [3, 1], [4, 0]]];
export const DAYS = 25;
export function newSeason(teamId, o, year = 1) {
  const r = new RNG(), perm = r.shuffle(TEAMS.map(t => t.id)), days = [];
  for (let c = 0; c < 5; c++) for (const R of ROUNDS) days.push(R.map(([a, h]) => c % 2 ? [perm[h], perm[a]] : [perm[a], perm[h]]));
  const table = {}; for (const t of TEAMS) table[t.id] = { w: 0, l: 0, t: 0, rs: 0, ra: 0, st: 0 };
  return { v: 1, year, team: teamId, innings: o.innings, diff: o.diff, day: 0, days, table, bs: {}, ps: {}, log: [], phase: 'regular', final: null };
}
export const standings = s => Object.entries(s.table).map(([id, t]) => ({ id, ...t, pct: t.w + t.l ? t.w / (t.w + t.l) : 0 })).sort((a, b) => b.pct - a.pct || b.w - a.w || (b.rs - b.ra) - (a.rs - a.ra)).map((t, i, A) => ({ ...t, rank: i + 1, gb: ((A[0].w - t.w) + (t.l - A[0].l)) / 2 }));
export function todayGames(s) { if (s.phase === 'final') { const f = s.final; return [f.n % 2 ? [f.t[0], f.t[1]] : [f.t[1], f.t[0]]]; } return s.days[s.day] || []; }
export const myGame = s => todayGames(s).find(g => g.includes(s.team));
export function makeGame(s, [a, h], teams, extra = {}) {
  const T = id => teams.find(t => t.id === id), n = s.phase === 'final' ? DAYS + s.final.n : s.day, user = a === s.team ? 0 : h === s.team ? 1 : -1;
  return Game.create({ away: T(a), home: T(h), innings: s.innings, diff: s.diff, user, rot: [n % 4, n % 4], time: ['night', 'day', 'night', 'dusk', 'night'][n % 5], needWinner: s.phase === 'final', ...extra });
}
export function record(s, gs) { // 1試合の結果を反映
  const [a, h] = gs.sides.map(d => d.team.id), W = gs.winner;
  if (s.phase === 'regular') { [[a, 0], [h, 1]].forEach(([id, i]) => { const t = s.table[id]; t.rs += gs.R[i]; t.ra += gs.R[1 - i]; if (W < 0) { t.t++; } else if (W === i) { t.w++; t.st = t.st > 0 ? t.st + 1 : 1; } else { t.l++; t.st = t.st < 0 ? t.st - 1 : -1; } });
    gs.sides.forEach((d, i) => { for (const id in d.bs) { const q = s.bs[id] || (s.bs[id] = { ...newBat(), n: d.team.players[id].name, tm: d.team.id }); addStats(q, d.bs[id]); } for (const id in d.ps) { const q = s.ps[id] || (s.ps[id] = { ...newPit(), n: d.team.players[id].name, tm: d.team.id }); addStats(q, d.ps[id]); } }); }
  if (gs.user >= 0) s.log.push({ d: s.phase === 'final' ? 'F' + (s.final.n + 1) : s.day + 1, a, h, R: gs.R.slice(), w: W < 0 ? 0 : W === gs.user ? 1 : -1 });
  return { a, h, R: gs.R.slice() };
}
export function simOthers(s, teams) { const res = []; for (const g of todayGames(s)) if (!g.includes(s.team)) { const G = makeGame(s, g, teams); res.push(record(s, G.autoGame())); } return res; }
export function nextDay(s) {
  if (s.phase === 'regular') { s.day++; if (s.day >= DAYS) { const t = standings(s); s.phase = 'final'; s.final = { t: [t[0].id, t[1].id], w: [0, 0], n: 0 }; s.awards = awards(s); } }
}
export function finalResult(s, gs) { const f = s.final, win = gs.sides[gs.winner].team.id, i = f.t.indexOf(win); f.w[i]++; f.n++; if (f.w[i] >= 2) { s.phase = 'done'; s.champ = win; } }
export function leaders(s, key, n = 5) {
  const games = Math.max(1, s.day), B = Object.entries(s.bs).map(([id, x]) => ({ id, ...x })), P = Object.entries(s.ps).map(([id, x]) => ({ id, ...x }));
  const q = B.filter(x => x.pa >= games * s.innings * .26), qp = P.filter(x => x.outs >= games * s.innings * .5);
  const S = { avg: [q, x => x.ab ? x.h / x.ab : 0], hr: [B, x => x.hr], rbi: [B, x => x.rbi], sb: [B, x => x.sb], era: [qp, x => -(x.outs ? x.er * 27 / x.outs : 99)], w: [P, x => x.w], k: [P, x => x.k], s: [P, x => x.s] }[key];
  return S[0].slice().sort((a, b) => S[1](b) - S[1](a)).slice(0, n);
}
export function awards(s) { const f = (k, l) => { const x = leaders(s, k, 1)[0]; return x ? { k, l, id: x.id, n: x.n, tm: x.tm, x } : null; }; return [f('avg', '首位打者'), f('hr', '本塁打王'), f('rbi', '打点王'), f('sb', '盗塁王'), f('era', '最優秀防御率'), f('w', '最多勝'), f('k', '最多奪三振'), f('s', '最多セーブ')].filter(Boolean); }
