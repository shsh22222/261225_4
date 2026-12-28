import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../js/core/campus.js';
import { SCENES, MESSAGES, byId, DATE_LINES, QUIZ, CHEER } from '../js/core/story.js';
import { portrait, MOODS } from '../js/render/portrait.js';
import { backdrop, PLACES } from '../js/render/backdrop.js';
import { TEAMS, SKILLS, overall } from '../js/core/data.js';
import { RNG } from '../js/core/util.js';

const GI = Object.keys(K.GIRLS), CAST = [...GI, ...Object.keys(K.MATES), 'kujo', 'kurobe', 'scout', 'hakase'];
const make = (pos, seed) => K.newCampus({ name: '試験', pos, bats: 'R', throws: 'R', type: pos === 'P' ? 'vel' : 'con', slot: 'over', plus: 0, seed });

// 画面を通さずに場面をひとつ終わらせる(選択肢は乱数で決める)
function read(c, id, r, seen) {
  const s = byId[id]; assert.ok(s, `場面がない: ${id}`); seen.add(id);
  const run = nodes => {
    for (const n of nodes) {
      if (n.if && !K.cond(c, n.if)) continue;
      if (n.t === 'fx') K.apply(c, n.fx);
      else if (n.t === 'ch' || n.t === 'gift') { const o = r.pick(n.t === 'ch' ? n.opts : K.giftOptions(c, n.who)), b = o.p && r.next() * 100 >= o.p ? o.ng : o; K.apply(c, b.fx || ''); if (o.item && c.items[o.item]) c.items[o.item]--; run(b.lines); }
      else if (n.t === 'who') { const o = r.pick(K.inviteOptions(c, n.pre, n.min)); K.apply(c, o.fx); if (byId[o.go]) read(c, o.go, r, seen); }
      else if (n.t === 'each') { for (const g of GI) if (c.met[g] && c.love[g] >= n.min) read(c, `${n.pre}_${g}`, r, seen); }
    }
  };
  run(s.lines); K.finish(c, id);
}
function play(pos, seed, girl) { // 最後まで遊ぶ。毎ターン保存と読み込みをはさむ
  let c = make(pos, seed), steps = 0; const r = new RNG(seed * 31 + 7), seen = new Set(), P = pos === 'P';
  while (c.t < K.TURNS && steps++ < 400) {
    while (c.q.length) read(c, c.q[0], r, seen);
    const t0 = c.t; c = JSON.parse(JSON.stringify(c)); assert.ok(K.sane(c), `${c.t}ターン目の保存データ`);
    for (let k = 0; k < 40; k++) { const a = K.abilities(c).filter(x => K.can(c, K.cost(c, x))); if (!a.length) break; K.buy(c, r.pick(a), 1); }
    if (K.gameAt(c)) { const q = K.campusGame(c, 'normal'), o = K.afterGame(c, q.game.autoGame(), q.last); assert.equal(typeof o.win, 'boolean'); if (!o.go) assert.ok(c.t > t0); continue; }
    if (c.hurt) K.heal(c);
    else if (c.hp < 34) K.rest(c);
    else if (girl && K.canConfess(c, girl)) { const w = r.next() < K.confessRate(c, girl); read(c, `${w ? 'conf_' : 'confng_'}${girl}`, r, seen); }
    else if (girl && K.dateable(c).includes(girl) && r.next() < .3) { const d = K.date(c, girl, r.pick(Object.keys(K.DATES).filter(k => K.DATES[k][1] <= c.yen))); K.apply(c, `${d.fx} love.${girl}+8`); }
    else if (r.next() < .2) { const p = r.pick(Object.keys(K.PLACES)); read(c, K.town(c, p), r, seen); K.apply(c, K.townFx(c, p)); }
    else K.train(c, r.pick(Object.keys(K.TRAIN[P ? 'P' : 'B'])));
    K.advance(c);
  }
  while (c.q.length) read(c, c.q[0], r, seen);
  return { c, seen };
}

test('大学編は投手でも野手でも卒業まで進み、結末がつく', () => {
  let love = 0; const o = [];
  for (let i = 0; i < 12; i++) {
    const g = i % 3 === 2 ? null : GI[i % 4], { c } = play(i % 2 ? 'P' : 'CF', i + 1, g); assert.equal(c.t, K.TURNS);
    const d = K.draft(c); assert.ok(d.text); assert.ok(TEAMS.some(t => t.id === d.club)); assert.ok(K.title(c)); assert.ok(byId['ep_' + (c.lover || 'none')]);
    const p = K.graduate(c); assert.ok(p.made); assert.ok(p.name); if (p.pit) assert.ok(p.pit.vel <= 165); o.push(overall(p)); if (c.lover) { love++; assert.ok(GI.includes(c.lover)); }
  }
  assert.ok(love >= 3, `恋人ができた回数 ${love}`); const m = o.reduce((a, b) => a + b) / o.length; assert.ok(m > 50 && m < 86, `平均の総合力 ${m}`);
});
test('同じ種と同じ行動なら、同じ結果になる', () => {
  const a = play('SS', 5, 'rin').c, b = play('SS', 5, 'rin').c; a.hero.id = b.hero.id; assert.deepEqual(a, b); // 選手の番号だけは毎回ちがう
});
test('登場人物の恋の相手は、全員20歳以上の大学生', () => { for (const g of GI) assert.ok(K.GIRLS[g].age >= 20, g); });
test('台本: 人物・表情・背景・飛び先・効果がすべて存在する', () => {
  const fx = /^(?:(?:pw|tc|rn|df|mn|all|hp|mood|coach|scout|yen|sus|hurt|cd)[+-]?\d*|love\.(?:choco|lover|\w+)[+-]\d+|bond\.\w+[+-]\d+|hint\.[\w/]+(?:\+\d)?|(?:skill|flag|lover|met|item)\.\w+(?:\+\d+)?|(?:step|mstep)\.\w+\+\d+|part)$/;
  const chk = (id, x) => { for (const w of (x || '').split(/\s+/).filter(Boolean)) { assert.match(w, fx, `${id}: ${w}`); const m = /^(love|bond|skill|lover|met|item|hint)\.([\w/]+)/.exec(w); if (!m) continue; const [, k, v] = m; if (k === 'bond') assert.ok(K.MATES[v], `${id}: ${w}`); if (['lover', 'met'].includes(k)) assert.ok(K.GIRLS[v], `${id}: ${w}`); if (k === 'item') assert.ok(K.ITEMS[v], `${id}: ${w}`); if (k === 'love') assert.ok(K.GIRLS[v] || ['lover', 'choco'].includes(v), `${id}: ${w}`); if (['skill', 'hint'].includes(k)) for (const q of v.split('/')) assert.ok(SKILLS[q], `${id}: ${w}`); } };
  let lines = 0; const walk = (id, nodes) => { for (const n of nodes) {
    if (n.t === 'bg') assert.ok(PLACES.includes ? PLACES.includes(n.bg) : PLACES[n.bg], `${id}: 背景 ${n.bg}`);
    if (n.t === 'say') { lines++; assert.ok(CAST.includes(n.who), `${id}: 人物 ${n.who}`); assert.ok(Array.isArray(MOODS) ? MOODS.includes(n.mood) : MOODS[n.mood], `${id}: 表情 ${n.mood}`); assert.ok(n.x.length <= 90, `${id}: 長すぎるせりふ ${n.x}`); }
    if (n.t === 'fx') chk(id, n.fx); if (n.t === 'ch') { assert.ok(n.opts.length >= 2 && n.opts.length <= 5, `${id}: 選択肢の数`); for (const o of n.opts) { chk(id, o.fx); walk(id, o.lines); if (o.p) { assert.ok(o.ng, `${id}: 失敗したときの分岐`); chk(id, o.ng.fx); walk(id, o.ng.lines); } } }
    if (n.t === 'each') for (const g of GI) assert.ok(byId[`${n.pre}_${g}`]); } };
  for (const s of [...SCENES, ...MESSAGES]) { assert.ok(s.lines.length, s.id); walk(s.id, s.lines); } assert.ok(lines > 300, `せりふ ${lines}`);
  for (const g of GI) { for (let i = 1; i <= 5; i++) assert.ok(byId[`r_${g}_${i}`], `r_${g}_${i}`); for (const k of ['conf', 'confng', 'ep', 'bd']) assert.ok(byId[`${k}_${g}`], `${k}_${g}`); assert.equal(QUIZ[g].length, 4); assert.ok(CHEER[g].length); for (const d in K.DATES) assert.ok(DATE_LINES[d][1][g], `${d} ${g}`); }
});
test('立ち絵と背景は、どの人物・表情・場所・時刻でも描ける', () => {
  for (const w of CAST) for (const m of Array.isArray(MOODS) ? MOODS : Object.keys(MOODS)) assert.doesNotMatch(portrait(w, m), /undefined|NaN/, `${w} ${m}`);
  for (const p of Array.isArray(PLACES) ? PLACES : Object.keys(PLACES)) for (const t of ['day', 'dusk', 'night']) assert.doesNotMatch(backdrop(p, t, 12), /undefined|NaN/, `${p} ${t}`);
});
