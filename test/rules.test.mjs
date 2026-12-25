// 専門家レビューで見つかった不具合の再発防止
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/core/game.js';
import { makeLeague } from '../js/core/data.js';
import { TASKS, daily, scene, track, judge } from '../js/challenge.js';
const L = makeLeague(), copy = x => JSON.parse(JSON.stringify(x));

test('どの打球にも必ず誰かが追いつく(長すぎるプレーがない)', () => {
  let max = 0, n = 0; const mk = Game.prototype.mkPlay;
  Game.prototype.mkPlay = function (...a) { const p = mk.apply(this, a), st = p.step.bind(p); p.step = d => { st(d); if (p.done) { max = Math.max(max, p.t); n++; } }; return p; };
  try { for (let i = 0; i < 40; i++) Game.create({ away: L[i % 6], home: L[(i + 1) % 6], seed: i * 11 + 5, rot: [i % 4, 0] }).autoGame(); } finally { Game.prototype.mkPlay = mk; }
  assert.ok(n > 1500, `打球 ${n}`); assert.ok(max < 20, `最長 ${max.toFixed(1)}秒`);
});
test('毎打席バントしても勝てない', () => {
  const ai = Game.prototype.aiSwing; let R = 0, W = 0; const N = 30;
  Game.prototype.aiSwing = function (p, k) { if (this.bi !== 0) return ai.call(this, p, k); if (!p.zone) return null; return { mode: 'bunt', dt: 0, cx: p.tgt[0] + this.rng.gauss(.04), cy: p.tgt[1] + this.rng.gauss(.04) }; };
  try { for (let i = 0; i < N; i++) { const s = Game.create({ away: L[i % 6], home: L[(i + 1) % 6], seed: i + 900 }).autoGame(); R += s.R[0]; W += s.winner === 0; } } finally { Game.prototype.aiSwing = ai; }
  assert.ok(R / N < 3.5, `得点 ${R / N}`); assert.ok(W / N < .45, `勝率 ${W / N}`);
});
test('サヨナラは決勝点までで終わる。自責点は失点を超えない', () => {
  let wo = 0; for (let i = 0; i < 120; i++) { const s = Game.create({ away: L[i % 6], home: L[(i + 2) % 6], seed: i * 3 + 1, innings: 3 }).autoGame(); for (const d of s.sides) for (const p of Object.values(d.ps)) assert.ok(p.er <= p.r); if (!s.walkoff) continue; wo++; if (!s.walkoff.includes('ホームラン')) assert.equal(s.R[1] - s.R[0], 1, s.walkoff); }
  assert.ok(wo > 3, `サヨナラ ${wo}`);
});
test('今日の挑戦状: 同じ日は同じ3問で、攻撃と守りの両方が入る', () => {
  for (let d = 1; d <= 28; d++) { const k = `2027-02-${String(d).padStart(2, '0')}`, a = daily(k), b = daily(k); assert.deepEqual(a.map(q => q.t.id), b.map(q => q.t.id)); assert.equal(new Set(a.map(q => q.t.id)).size, 3); assert.ok(a.some(q => q.t.bat) && a.some(q => !q.t.bat)); }
});
test('挑戦状の全場面が正しく始まり、必ず決着する', () => {
  for (const t of TASKS) { const seen = new Set(); for (let i = 0; i < 40; i++) {
    const g = scene({ t, opp: i % 5, seed: i * 77 + 1 }, copy(L[0]), L.slice(1).map(copy), 'normal', 'day'), s = g.s; assert.equal(g.bi === 1, t.bat); assert.deepEqual(s.bases.map(b => +!!b), t.on);
    for (const k of [0, 1]) assert.equal(s.line[k].reduce((a, b) => a + b, 0), s.R[k]); const ids = [...s.bases.filter(Boolean).map(b => b.id), g.batter.id]; assert.equal(new Set(ids).size, ids.length);
    let o, n = 0; do { o = g.autoPitch(); track(g, o); } while (!o.half && !o.over && ++n < 400); assert.ok(n < 400); const r = judge(g, t); assert.ok(r.st >= 0 && r.st <= 3); seen.add(r.st); }
    assert.ok(seen.size > 1, `${t.id}: ${[...seen]}`); }
});
