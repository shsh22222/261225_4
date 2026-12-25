import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, newBat, newPit, addStats } from '../js/core/game.js';
import { makeLeague } from '../js/core/data.js';

test('コンピューター同士の成績が現実の野球の範囲に収まる(90試合)', () => {
  const L = makeLeague(), B = newBat(), P = newPit(), N = 90; let R = 0, E = 0;
  for (let i = 0; i < N; i++) { const a = i % 6, s = Game.create({ away: L[a], home: L[(a + 1 + Math.floor(i / 6) % 5) % 6], seed: 1000 + i * 17, rot: [i % 4, (i + 1) % 4] }).autoGame(); R += s.R[0] + s.R[1]; E += s.E[0] + s.E[1]; for (const sd of s.sides) { Object.values(sd.bs).forEach(x => addStats(B, x)); Object.values(sd.ps).forEach(x => addStats(P, x)); } }
  const G = N * 2, r = { 打率: [B.h / B.ab, .235, .285], 得点: [R / G, 3.4, 5.4], 本塁打: [B.hr / G, .6, 1.3], 三振: [B.k / G, 5.8, 8.8], 四球: [B.bb / G, 2.4, 4.4], 失策: [E / G, .2, .8], 盗塁成功率: [B.sb / (B.sb + B.cs), .45, .85], 球数: [P.np / G, 115, 155] };
  for (const [k, [v, lo, hi]] of Object.entries(r)) assert.ok(v >= lo && v <= hi, `${k} ${v.toFixed(3)} (${lo}〜${hi})`);
});
