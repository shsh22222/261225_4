import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/core/season.js';
import * as C from '../js/core/career.js';
import { makeLeague, overall } from '../js/core/data.js';

test('ペナントを最後まで進めると日本一が決まる', () => {
  const L = makeLeague(), s = S.newSeason('sky', { innings: 3, diff: 'normal' });
  while (s.phase === 'regular') { S.simOthers(s, L); S.record(s, S.makeGame(s, S.myGame(s), L).autoGame()); S.nextDay(s); }
  const st = S.standings(s); for (const t of st) assert.equal(t.w + t.l + t.t, S.DAYS); assert.equal(st.reduce((a, t) => a + t.w - t.l, 0), 0);
  let n = 0; while (s.phase === 'final' && n++ < 5) { const g = S.makeGame(s, S.todayGames(s)[0], L).autoGame(); S.record(s, g); S.finalResult(s, g); }
  assert.equal(s.phase, 'done'); assert.ok(L.some(t => t.id === s.champ)); assert.ok(s.awards.length >= 6);
});
test('シーズンの状態はそのまま保存できる', () => {
  const s = S.newSeason('fox', { innings: 3, diff: 'easy' }); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});
for (const pos of ['SS', 'P']) test(`一番星ロードを最後まで進められる(${pos})`, () => {
  const v = []; for (let i = 0; i < 12; i++) {
    const ks = Object.keys(C.TRAIN[pos === 'P' ? 'P' : 'B']), c = C.autoPlayCareer(pos, c => c.hurt ? 'heal' : C.failRate(c) > 15 ? 'rest' : ks.map(k => [k, C.preview(c, k).gain]).sort((a, b) => b[1] - a[1])[0][0]);
    const d = C.draft(c); assert.ok(d.text); assert.ok(TEAMS_HAS(d.club)); const p = C.graduate(c); assert.ok(p.made); if (p.pit) assert.ok(p.pit.vel <= 165); v.push(overall(p));
  }
  const m = v.reduce((a, b) => a + b) / v.length; assert.ok(m > 48 && m < 84, `平均 ${m}`);
});
const TEAMS_HAS = id => makeLeague().some(t => t.id === id);
test('大会の試合が最後まで進み、成績が反映される', () => {
  for (const pos of ['CF', 'P']) { const c = C.newCareer({ name: '試験', pos, bats: 'L', throws: 'R', type: pos === 'P' ? 'ctl' : 'pow' }); c.t = 6; const q = C.cupGame(c, 0, 'normal'), g = q.game.autoGame(), o = C.afterGame(c, g, q.last); assert.ok(o.line); assert.equal(typeof o.win, 'boolean'); assert.equal(c.log.length, 1); }
});
