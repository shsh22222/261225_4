// 効果音・歓声・応援・BGM。すべてWebAudioで合成(曲もオリジナル)
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 440 * 2 ** ((N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] - 4) * 12 - 9) / 12); };
// 応援歌: [音名, 拍] '-' は休み
const CHANTS = [
  { bpm: 138, m: 'G4 .5 G4 .5 A4 .5 B4 .5 D5 1 B4 1 A4 .5 A4 .5 B4 .5 A4 .5 G4 1 - 1 E4 .5 E4 .5 G4 .5 A4 .5 B4 1 A4 1 G4 .5 A4 .5 B4 .5 A4 .5 G4 1.5 - .5', d: 'x.x.x.xxx.x.xxx.' },
  { bpm: 150, m: 'A4 .75 A4 .25 A4 .5 C5 .5 D5 1 C5 1 A4 .75 A4 .25 G4 .5 A4 .5 E4 1 - 1 F4 .75 F4 .25 F4 .5 A4 .5 C5 1 A4 1 G4 .5 G4 .5 A4 .5 B4 .5 A4 1.5 - .5', d: 'x..xx.x.x..xx.xx' },
  { bpm: 128, m: 'D5 1 B4 .5 G4 .5 A4 1 D4 1 B4 .5 C5 .5 D5 .5 B4 .5 A4 1.5 - .5 E5 1 D5 .5 B4 .5 C5 1 A4 1 B4 .5 A4 .5 G4 .5 F#4 .5 G4 1.5 - .5', d: 'x.xxx.x.x.xxx.xx' },
  { bpm: 144, m: 'E4 .5 G4 .5 A4 1 A4 .5 C5 .5 A4 1 G4 .5 A4 .5 G4 .5 E4 .5 D4 1 - 1 E4 .5 G4 .5 A4 1 C5 .5 D5 .5 E5 1 D5 .5 C5 .5 A4 .5 G4 .5 A4 1.5 - .5', d: 'x.x.xxx.x.x.xxxx' },
  { bpm: 156, m: 'C5 .5 C5 .5 C5 .5 G4 .5 A4 .5 A4 .5 G4 1 F4 .5 F4 .5 A4 .5 C5 .5 D5 1 C5 1 C5 .5 C5 .5 E5 .5 D5 .5 C5 .5 A4 .5 G4 1 F4 .5 A4 .5 G4 .5 B4 .5 C5 1 - 1', d: 'x.xxx.xxx.xxx.x.' },
];
const BGM = { bpm: 112, ch: ['F3 A3 C4 E4', 'G3 B3 D4 F4', 'E3 G3 B3 D4', 'A3 C4 E4 G4'], ln: ['A4 . C5 . E5 D5 C5 .', 'B4 . D5 . . C5 B4 G4', 'G4 . B4 . D5 . B4 .', 'C5 B4 A4 . . . E4 G4', 'A4 . C5 . F5 E5 D5 C5', 'D5 . B4 . G4 . A4 B4', 'C5 . . B4 . G4 . E4', 'A4 . . . . . . .'], bs: ['F2', 'G2', 'E2', 'A2'] };

export class Sound {
  constructor(set) { this.set = set; this.cr = .1; }
  init() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; let c; try { c = this.c = new A(); } catch { return; }
    this.master = c.createGain(); const cmp = c.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; this.master.connect(cmp).connect(c.destination);
    this.se = c.createGain(); this.mu = c.createGain(); this.cg = c.createGain(); for (const g of [this.se, this.mu, this.cg]) g.connect(this.master); this.vol();
    const L = c.sampleRate * 2, b = this.nb = c.createBuffer(1, L, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1;
    // ざわめき: 帯域の違う3層を別々に揺らす
    const L2 = c.sampleRate * 5, cb = c.createBuffer(2, L2, c.sampleRate); for (let k = 0; k < 2; k++) { const e = cb.getChannelData(k); let a = 0; for (let i = 0; i < L2; i++) { a = a * .97 + (Math.random() * 2 - 1) * .03; e[i] = a * 6 * (.7 + .3 * Math.sin(i / L2 * 6.283 * (3 + k * 2)) * Math.sin(i / L2 * 6.283 * 7)); } for (let i = 0; i < 2000; i++) { const q = i / 2000; e[i] = e[i] * q + e[L2 - 2000 + i] * (1 - q); } }
    this.cl = []; for (const [f, q, g] of [[480, .7, .9], [1050, .9, .75], [2300, 1.1, .28]]) { const s = c.createBufferSource(); s.buffer = cb; s.loop = true; s.loopEnd = 5 - 2000 / c.sampleRate; s.playbackRate.value = .9 + Math.random() * .25; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const gg = c.createGain(); gg.gain.value = g; s.connect(bp).connect(gg).connect(this.cg); s.start(); this.cl.push(bp); }
    this.cg.gain.value = 0; document.addEventListener('visibilitychange', () => { document.hidden ? c.suspend() : c.resume(); });
  }
  vol() { if (!this.c) return; const s = this.set; this.se.gain.value = s.se * .9; this.mu.gain.value = s.bgm * .5; }
  crowd(v) { this.cr = v; if (this.c) this.cg.gain.setTargetAtTime(v * .42 * this.set.se, this.c.currentTime, .25); }
  cheer(v = 1, len = 2.4) { if (!this.c) return; const t = this.c.currentTime, g = this.cg.gain, s = this.set.se; g.cancelScheduledValues(t); g.setTargetAtTime(v * .95 * s, t, .10); g.setTargetAtTime(this.cr * .42 * s, t + len, .9); this.cl.forEach((b, i) => { const f = [480, 1050, 2300][i]; b.frequency.setTargetAtTime(f * (1 + v * .35), t, .12); b.frequency.setTargetAtTime(f, t + len, .8); }); if (v > .7) for (let i = 0; i < 5; i++) this.whistle(t + .2 + Math.random() * len); }
  whistle(t) { const o = this.osc('sine', 1900, t, .3, .012, this.cg); o.frequency.setValueAtTime(1700 + Math.random() * 500, t); o.frequency.linearRampToValueAtTime(2700, t + .12); o.frequency.linearRampToValueAtTime(1900, t + .3); }
  env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  osc(type, f, t, d, v, out, a = .004) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; this.env(g, t, a, v, d); o.connect(g).connect(out || this.se); o.start(t); o.stop(t + a + d + .05); return o; }
  noise(t, d, v, f, q = 1, type = 'bandpass', out) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.frequency.value = f; b.Q.value = q; this.env(g, t, .002, v, d); s.connect(b).connect(g).connect(out || this.se); s.start(t, Math.random()); s.stop(t + d + .05); return b; }
  hit(q) { // q: 0..1 芯に近いほど澄んだ音
    if (!this.c) return; const t = this.c.currentTime; this.noise(t, .05, .9, 2600, .6); this.noise(t, .11, .5, 900, .8); const base = 520 + q * 260; [[1, .55, .10], [2.42, .32, .07], [3.9, .2, .05]].forEach(([k, v, d]) => this.osc('triangle', base * k, t, d + q * .06, v, 0, .001)); if (q > .75) { [[2150, .16, .7], [3320, .10, .55], [5130, .05, .4]].forEach(([f, v, d]) => this.osc('sine', f, t, d, v, 0, .001)); this.osc('sine', 85, t, .16, .7, 0, .002); } }
  mitt(v = 1) { if (!this.c) return; const t = this.c.currentTime; this.noise(t, .06, .8 * v, 1250, .9); this.noise(t, .12, .45 * v, 380, .8); const o = this.osc('sine', 180, t, .10, .7 * v, 0, .001); o.frequency.exponentialRampToValueAtTime(75, t + .1); }
  swing() { if (!this.c) return; const t = this.c.currentTime, b = this.noise(t, .17, .28, 500, 1.4); b.frequency.setValueAtTime(400, t); b.frequency.exponentialRampToValueAtTime(1900, t + .10); }
  bounce(v = .3) { if (!this.c) return; const t = this.c.currentTime; this.noise(t, .05, v, 260, .8); }
  wall() { if (!this.c) return; const t = this.c.currentTime; this.osc('sine', 95, t, .22, .8); this.noise(t, .12, .5, 500, .7); }
  ui(k = 0) { if (!this.c) return; const t = this.c.currentTime; if (k === 0) { this.osc('triangle', 880, t, .06, .16); this.osc('triangle', 1320, t + .035, .08, .12); } else if (k === 1) { this.osc('triangle', 520, t, .09, .16); } else { [660, 880, 1320].forEach((f, i) => this.osc('triangle', f, t + i * .06, .16, .16)); } }
  gauge(q) { if (!this.c) return; const t = this.c.currentTime; if (q === 'perfect') [1046, 1568, 2093].forEach((f, i) => this.osc('sine', f, t + i * .03, .22, .18)); else this.osc('triangle', q === 'good' ? 700 : 240, t, .1, .15); }
  ump(k) { if (!this.c) return; const t = this.c.currentTime; if (k === 'strike') { this.osc('sawtooth', 210, t, .16, .10).frequency.linearRampToValueAtTime(330, t + .14); } else if (k === 'out') { this.osc('sawtooth', 190, t, .3, .13).frequency.linearRampToValueAtTime(120, t + .28); } }
  jingle(k) { // 短いファンファーレ
    if (!this.c) return; const t = this.c.currentTime, S = { hr: 'G4 .12 C5 .12 E5 .12 G5 .3 E5 .12 G5 .7', hit: 'G4 .09 B4 .09 D5 .25', k: 'E5 .1 C5 .1 A4 .3', win: 'C5 .16 C5 .08 C5 .08 E5 .24 G5 .24 E5 .16 G5 .16 C6 .8', lose: 'A4 .3 G4 .3 F4 .3 E4 .8', up: 'C5 .08 E5 .08 G5 .08 C6 .3', get: 'E5 .09 G5 .09 B5 .09 E6 .4' }[k].split(' '); let x = t; for (let i = 0; i < S.length; i += 2) { const d = +S[i + 1]; this.brass(hz(S[i]), x, d, .15, this.se); x += d; } }
  brass(f, t, d, v, out) { const c = this.c, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 5, t + .03); lp.frequency.linearRampToValueAtTime(f * 2.6, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .018); g.gain.setValueAtTime(v * .85, t + d * .8); g.gain.linearRampToValueAtTime(.0001, t + d + .03); for (const k of [-4, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = k; o.connect(lp); o.start(t); o.stop(t + d + .06); } lp.connect(g).connect(out); }
  drum(t, v, out) { const o = this.osc('sine', 150, t, .16, .55 * v, out, .001); o.frequency.exponentialRampToValueAtTime(58, t + .12); this.noise(t, .03, .16 * v, 900, .8, 'bandpass', out); }
  stop() { clearInterval(this.seq); this.seq = null; this.cur = null; if (this.bus) { const b = this.bus; b.gain.setTargetAtTime(0, this.c.currentTime, .12); setTimeout(() => b.disconnect(), 900); this.bus = null; } }
  loop(key, len, fn) { if (this.cur === key || !this.c) return; this.stop(); this.cur = key; const b = this.bus = this.c.createGain(); b.connect(this.mu); let t = this.c.currentTime + .12; const go = () => { while (t < this.c.currentTime + .7) { fn(t, b); t += len; } }; go(); this.seq = setInterval(go, 200); }
  chant(i) { const C = CHANTS[i % CHANTS.length], b = 60 / C.bpm, m = C.m.split(' '); this.loop('c' + i, 16 * b, (t, o) => { let x = t; for (let k = 0; k < m.length; k += 2) { const d = m[k + 1] * b; if (m[k] !== '-') { const f = hz(m[k]); this.brass(f, x, d * .86, .13, o); this.brass(f / 2, x, d * .8, .05, o); } x += d; } for (let k = 0; k < 32; k++) if (C.d[k % 16] === 'x') this.drum(t + k * b / 2, k % 8 ? .6 : 1, o); }); }
  bgm() { const b = 60 / BGM.bpm; this.loop('bgm', 32 * b, (t, o) => { for (let k = 0; k < 8; k++) { const T = t + k * 4 * b, ch = BGM.ch[k % 4].split(' '); for (let i = 0; i < 8; i++) { this.osc('triangle', hz(BGM.bs[k % 4]) * (i % 4 === 3 ? 2 : 1), T + i * b / 2, .18, .26, o); if (i % 2) ch.forEach(n => this.osc('square', hz(n), T + i * b / 2, .09, .022, o)); this.noise(T + i * b / 2, i % 2 ? .05 : .02, i % 2 ? .05 : .03, 7000, .8, 'highpass', o); if (i % 4 === 0) this.drum(T + i * b / 2, .55, o); if (i % 4 === 2) this.noise(T + i * b / 2, .11, .12, 1800, .6, 'bandpass', o); } BGM.ln[k].split(' ').forEach((n, i) => { if (n !== '.') { this.osc('triangle', hz(n), T + i * b / 2, .32, .13, o, .01); this.osc('sine', hz(n) * 2, T + i * b / 2, .2, .035, o, .01); } }); } }); }
  say(s, r = 1.15) { if (!this.set.voice || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'ja-JP'; u.rate = r; u.pitch = 1.05; u.volume = this.set.se; speechSynthesis.speak(u); } catch { } }
}
export const buzz = (set, p) => { if (set.vibe && navigator.vibrate) try { navigator.vibrate(p); } catch { } };
