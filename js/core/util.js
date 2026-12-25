// 数学ユーティリティと、セーブ可能な乱数
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const hypot = Math.hypot;
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

export class RNG {
  constructor(seed) { this.s = (seed ?? (Math.random() * 2 ** 32)) >>> 0; }
  next() {
    let t = this.s = (this.s + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  gauss(sd = 1, mean = 0) {
    const u = 1 - this.next(), v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  weighted(items, wf) {
    const ws = items.map(wf); let r = this.next() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
}
export const uid = (() => { let n = 0; return p => p + (Date.now().toString(36) + (n++).toString(36)); })();
export const fmtAvg = (h, ab) => ab ? (h / ab >= 1 ? '1.000' : (h / ab).toFixed(3).slice(1)) : '.000';
export const fmtIP = outs => Math.floor(outs / 3) + (outs % 3 ? ' ' + (outs % 3) + '/3' : '');
export const fmtERA = (er, outs) => outs ? (er * 27 / outs).toFixed(2) : er ? '∞' : '0.00';
export const wait = ms => new Promise(r => setTimeout(r, ms));
