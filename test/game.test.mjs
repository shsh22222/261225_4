import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/core/game.js';
import { makeLeague, FIELD_POS } from '../js/core/data.js';
import { ZONE } from '../js/core/physics.js';

const L = makeLeague(), mk = (seed = 7, o = {}) => Game.create({ away: L[0], home: L[1], seed, ...o });
const P = (x, y) => ({ t: 'FA', tgt: [x, y], kmh: 145, zone: Math.abs(x) <= ZONE.hw && y >= ZONE.lo && y <= ZONE.hi });

test('6球団すべてに9人の打順と守備がそろっている', () => {
  assert.equal(L.length, 6);
  for (const t of L) { assert.equal(t.order.length, 9); const pos = t.order.map(o => o.pos); for (const k of FIELD_POS) assert.ok(pos.includes(k), `${t.abbr} ${k}`); assert.equal(new Set(t.order.map(o => o.pid)).size, 9); }
});
test('ボール4つで四球、ストライク3つで三振', () => {
  const g = mk(); for (let i = 0; i < 3; i++) assert.equal(g.applyTake(P(0, 1.4)).call, 'ball');
  assert.equal(g.applyTake(P(0, 1.4)).call, 'bb'); assert.ok(g.s.bases[0]);
  g.applyTake(P(0, .8)); g.applyTake(P(0, .8)); assert.equal(g.applyTake(P(0, .8)).call, 'k'); assert.equal(g.s.outs, 1);
});
test('満塁の四球は押し出し', () => {
  const g = mk(); let o; for (let n = 0; n < 4; n++) for (let i = 0; i < 4; i++) o = g.applyTake(P(0, 1.4));
  assert.equal(o.runs, 1); assert.equal(g.s.R[0], 1); assert.ok(g.s.bases.every(Boolean));
});
test('2ストライク後のファウルは三振にならず、バントのファウルは三振になる', () => {
  const g = mk(); for (let i = 0; i < 5; i++) assert.equal(g.applyFoul(P(0, .8)).call, 'foul'); assert.equal(g.s.strikes, 2);
  assert.equal(g.applyFoul(P(0, .8), true).call, 'k');
});
test('3アウトで攻守が替わる', () => {
  const g = mk(); let o; for (let i = 0; i < 9; i++) o = g.applyTake(P(0, .8)); assert.ok(o.half); assert.equal(g.s.top, false); assert.equal(g.s.outs, 0);
});
test('同じ種なら同じ試合になる', () => {
  const a = mk(42).autoGame(), b = mk(42).autoGame(); assert.deepEqual(a.R, b.R); assert.deepEqual(a.line, b.line);
});
test('途中で保存して読み込んでも続きが一致する', () => {
  const a = mk(99); for (let i = 0; i < 40; i++) a.autoPitch();
  const b = Game.load(JSON.parse(JSON.stringify(a.save()))); assert.deepEqual(a.autoGame().line, b.autoGame().line);
});
test('得点・打点・アウト数の帳尻が合う', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = mk(seed, { innings: 5 }).autoGame(); assert.ok(s.over);
    for (const i of [0, 1]) {
      const sd = s.sides[i], op = s.sides[1 - i], bs = Object.values(sd.bs), ps = Object.values(op.ps), sum = (a, k) => a.reduce((n, x) => n + x[k], 0);
      assert.equal(sum(bs, 'r'), s.R[i], '得点'); assert.equal(sum(ps, 'r'), s.R[i], '失点'); assert.equal(sum(bs, 'h'), s.H[i], '安打'); assert.equal(sum(ps, 'h'), s.H[i], '被安打');
      assert.ok(sum(bs, 'rbi') <= s.R[i]); assert.equal(s.line[i].reduce((a, b) => a + (b || 0), 0), s.R[i], 'スコアボード'); assert.equal(sum(bs, 'k'), sum(ps, 'k'));
    }
  }
});
