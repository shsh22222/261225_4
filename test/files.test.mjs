import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { stampOf } from '../tools/stamp.mjs';
const R = new URL('../', import.meta.url), rd = f => readFileSync(new URL(f, R), 'utf8');

test('オフライン用の一覧に全ファイルが入っている', () => {
  const sw = rd('sw.js'), list = [...sw.matchAll(/'([^']+\.(?:js|css|png|html|webmanifest))'/g)].map(m => m[1]);
  for (const f of list) assert.ok(existsSync(new URL(f, R)), f);
  for (const d of ['js', 'js/core', 'js/render']) for (const f of readdirSync(new URL(d + '/', R))) if (f.endsWith('.js')) assert.ok(list.includes(`${d}/${f}`), `${d}/${f}`);
});
test('index.html と manifest が指すファイルが存在する', () => {
  for (const m of rd('index.html').matchAll(/(?:src|href)="([^":]+)"/g)) assert.ok(existsSync(new URL(m[1], R)), m[1]);
  for (const i of JSON.parse(rd('manifest.webmanifest')).icons) assert.ok(existsSync(new URL(i.src, R)), i.src);
});
test('sw.js の版番号が中身と合っている(違うときは npm run stamp)', () => { const s = stampOf(); assert.equal(s.now, s.want); });
