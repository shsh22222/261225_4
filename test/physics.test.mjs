import test from 'node:test';
import assert from 'node:assert/strict';
import { ballPath, launch, carry, pitchPos, flightTime, inZone, ZONE, REL_Z, wallR } from '../js/core/physics.js';
import { STADIUMS } from '../js/core/data.js';

const st = STADIUMS.city;

test('160km/h・28度の打球は120〜140m飛ぶ', () => {
  const d = carry(st, [0, .8, 0], launch(160, 28, 0), .9);
  assert.ok(d > 120 && d < 140, `飛距離 ${d}m`);
});
test('打球が速いほど遠くへ飛ぶ', () => {
  const d = [110, 130, 150, 170].map(ev => carry(st, [0, .8, 0], launch(ev, 27, 0), .9));
  for (let i = 1; i < d.length; i++) assert.ok(d[i] > d[i - 1] + 8, d.join(' '));
});
test('強い打球はスタンドに入り、弱い打球は入らない', () => {
  assert.ok(ballPath(st, [0, .8, 0], launch(172, 28, 0), .9).hr);
  assert.ok(!ballPath(st, [0, .8, 0], launch(120, 28, 0), .9).hr);
});
test('ゴロは柵の内側で止まる', () => {
  const p = ballPath(st, [0, .8, 0], launch(120, -8, 10), -.2);
  assert.ok(!p.hr && p.dist < wallR(st, 10 * Math.PI / 180) + 1);
});
test('投球は離した位置から始まり、狙った点に着く', () => {
  const T = flightTime(145), p = { T, rel: [-.5, 1.98, REL_Z], tgt: [.1, .7], br: [.3, -.2], late: 1.6, wob: 0, ph: 0 };
  const a = pitchPos(p, 0), b = pitchPos(p, T);
  assert.ok(Math.hypot(a[0] + .5, a[1] - 1.98) < .05); assert.ok(Math.hypot(b[0] - .1, b[1] - .7) < .02, b.join());
  assert.ok(T > .38 && T < .5);
});
test('ストライクゾーンの判定', () => {
  assert.ok(inZone(0, ZONE.cy)); assert.ok(!inZone(ZONE.hw + .05, ZONE.cy)); assert.ok(!inZone(0, ZONE.hi + .1));
});
