// sw.js の版番号を、配信するファイルの中身から計算して書き込む
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const R = new URL('../', import.meta.url);
export function stampOf() {
  const sw = readFileSync(new URL('sw.js', R), 'utf8'), h = createHash('sha256');
  for (const [, f] of sw.matchAll(/'([^']+\.(?:js|css|png|html|webmanifest))'/g)) h.update(f).update(readFileSync(new URL(f, R)));
  return { sw, now: /const VER = '([^']+)'/.exec(sw)[1], want: 'kattobase-' + h.digest('hex').slice(0, 10) };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) { const s = stampOf(); writeFileSync(new URL('sw.js', R), s.sw.replace(s.now, s.want)); console.log(s.now === s.want ? '変更なし ' + s.now : `${s.now} -> ${s.want}`); }
