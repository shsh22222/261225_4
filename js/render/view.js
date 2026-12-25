// 3Dの世界: レンダラー、カメラ、選手の配置、ボール、2Dエフェクト
import * as THREE from '../vendor/three.module.min.js';
import { Stadium } from './stadium.js';
import { Figure } from './figure.js';
import { clamp, lerp, smooth, hypot, TAU } from '../core/util.js';
import { SPOT, pathPoint } from '../core/play.js';
import { BASE_D, BASES } from '../core/physics.js';

const v3 = () => new THREE.Vector3();
const UMP = { id: 'ump', name: '', num: 0, face: { skin: '#f3bd8f', hair: '#2a1d16', brow: 0, eye: 3, mouth: 0, cheek: false, beard: 0 } };

export class World {
  constructor(cv, fx, set) {
    this.cv = cv; this.fxc = fx; this.x = fx.getContext('2d'); this.set = set;
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: set.quality !== 'low', powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = set.quality !== 'low'; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 1600);
    this.cp = v3(); this.cl = v3(); this.tp = v3(); this.tl = v3(); this.fov = 30; this.tf = 30; this.k = 6; this.shake = 0; this.t = 0; this.v = v3();
    this.parts = []; this.trail = []; this.slow = 0;
    const bc = document.createElement('canvas'); bc.width = 128; bc.height = 64; const x = bc.getContext('2d'); x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#d3242f'; x.lineWidth = 4; for (const o of [0, 64]) { x.beginPath(); x.arc(32 + o, o ? 64 : 0, 27, 0, 7); x.stroke(); }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.037, 16, 12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc) })); this.ball.material.map.colorSpace = THREE.SRGBColorSpace; { const o = new THREE.Mesh(this.ball.geometry, new THREE.MeshBasicMaterial({ color: 0x141d33, side: THREE.BackSide })); o.scale.setScalar(1.22); this.ball.add(o); } this.scene.add(this.ball);
    this.bsh = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: 0x0a1408, transparent: true, opacity: .42, depthWrite: false })); this.bsh.rotation.x = -Math.PI / 2; this.scene.add(this.bsh);
    this.figs = {}; this.runners = []; this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(cv.parentElement); this.resize();
  }
  resize() {
    const p = this.cv.parentElement, W = p.clientWidth || innerWidth, H = p.clientHeight || innerHeight, q = this.set.quality, d = Math.min(devicePixelRatio || 1, this.cap || 9, q === 'low' ? 1.25 : q === 'high' ? 2.5 : 2);
    this.W = W; this.H = H; this.dpr = d; this.r.setPixelRatio(d); this.r.setSize(W, H, false); this.fxc.width = W * Math.min(d, 2); this.fxc.height = H * Math.min(d, 2); this.fd = Math.min(d, 2); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); this.port = W < H; if (this.lastCam) this.camera(this.lastCam[0], this.lastCam[1], true);
  }
  stadium(st, o) {
    const key = [st.name, o.time, o.home.id, o.away.id].join(); if (this.skey === key) return; this.skey = key;
    if (this.S) { this.scene.remove(this.S.g); this.S.dispose(); }
    this.S = new Stadium(st, { ...o, low: this.set.quality === 'low', shadow: this.set.quality !== 'low' }); this.scene.add(this.S.g); this.scene.fog = new THREE.Fog(this.S.T.fog, 160, 620);
  }
  fig(id, kind) { let f = this.figs[id]; if (!f) { f = this.figs[id] = new Figure(kind); this.scene.add(f.root); } else f.setKind(kind); f.root.visible = true; return f; }
  hideAll() { for (const k in this.figs) this.figs[k].root.visible = false; this.ball.visible = this.bsh.visible = false; }
  // --- 配置 ---
  setDefense(g) {
    const s = g.def.team, home = g.fi === 1;
    for (const pos in SPOT) {
      const p = g.fielders[pos], f = this.fig(pos, pos === 'C' ? 'catch' : 'field'), was = f.mirror; f.setMirror(p.throws === 'L'); if (was !== f.mirror) f.key = ''; f.dress({ player: p, team: s, home });
      const [x, z] = SPOT[pos]; if (pos === 'P') { f.root.position.set(0, .0, -18.44); f.root.rotation.y = 0; f.play('stand', { fade: 0 }); } else if (pos === 'C') { f.place(0, 1.25, Math.PI); f.play('crouch', { fade: 0 }); } else { f.place(x, z, Math.atan2(-x, -z)); f.play('wait', { fade: 0 }); }
    }
    const u = this.fig('U', 'ump'); u.dress({ player: UMP, team: { id: 'u', c1: '#161a24', c2: '#8b93a5', nick: '' }, home: false }); u.place(.12, 2.35, Math.PI); u.play('ump', { fade: 0 });
  }
  setBatter(g) {
    const b = g.batter, f = this.fig('B', 'bat'), R = b.bats === 'R'; f.setMirror(!R); f.dress({ player: b, team: g.off.team, home: g.bi === 1 }); f.root.position.set(R ? -.82 : .82, 0, .12); f.root.rotation.y = R ? Math.PI / 2 : -Math.PI / 2; f.play('stance', { fade: .2, force: true }); f.bat.visible = true; f.look = null; return f;
  }
  setRunners(g) {
    const on = g.onBase(); for (let i = 0; i < 4; i++) { const p = on[i]; const id = 'R' + i; if (!p) { if (this.figs[id]) this.figs[id].root.visible = false; continue; } const f = this.fig(id, 'bat'); f.setMirror(false); f.dress({ player: p, team: g.off.team, home: g.bi === 1 }); f.bat.visible = false; const [x, z] = pathPoint((i + 1) * BASE_D + [2.6, 3.4, 2.2][i]); f.place(x, z, Math.atan2(-x, -z)); f.play('ready', { fade: .2 }); }
  }
  // --- プレー中の同期 ---
  syncPlay(p, dt) {
    const b = p.ball;
    for (const f of p.f) {
      const g = this.figs[f.pos]; if (!g) continue; g.place(f.x, f.z); { const z = 1 + clamp((hypot(f.x, f.z) - 38) / 50) * .4; g.root.scale.set(g.mirror ? -z : z, z, z); } // 遠い野手は少し大きく見せる
      const da = Math.atan2(Math.sin(f.face - g.root.rotation.y), Math.cos(f.face - g.root.rotation.y)); g.root.rotation.y += da * (1 - Math.exp(-dt * 14)); const e = p.t - f.actT;
      if (f.act === 'dive' && e < 1.0) { g.play('dive', { fade: .08 }); g.root.position.y = Math.max(0, Math.sin(clamp(e / .28) * Math.PI) * .28); g.root.rotation.y = f.face; }
      else {
        g.root.position.y = 0;
        if (f.act === 'throw' && e < .55) { if (g.clip !== 'throw' || g.at0 !== f.actT) { g.play('throw', { force: true, fade: .05, at: .06 }); g.at0 = f.actT; } g.root.rotation.y = f.face; }
        else if ((f.act === 'catch' || f.act === 'scoop') && e < .34) g.play(f.act === 'scoop' ? 'scoop' : f.high ? 'high' : 'chestc', { fade: .06 });
        else if (f.moving) { g.phase += f.moving * dt * 2.5; g.runK = clamp(f.moving / 6.4, .6, 1.1); g.play('run'); f.high = false; }
        else if (b.state === 'path' && p.chase && p.chase.f === f && p.chase.fly) { f.high = true; g.play(p.t * 60 > p.chase.k - 50 ? 'high' : 'wait'); }
        else if (b.state === 'path' && p.chase && p.chase.f === f) g.play('scoop', { fade: .15 });
        else if (b.state === 'thrown' && b.to === f && f.role === 1) g.play('stretch', { fade: .15 });
        else if (b.holder === f && !f.self) g.play('chestc'); else g.play(f.role ? 'chestc' : 'wait', { fade: .2 });
      }
    }
    p.r.forEach(r => {
      const id = r.from ? 'R' + (r.from - 1) : 'B', g = this.figs[id]; if (!g) return; if (r.scored && p.t - (r.st ??= p.t) > .7) { g.root.visible = false; return; }
      if (r.from === 0) { if (p.t < .30) return; if (g.kind === 'bat' && g.bat.visible) { g.bat.visible = false; g.setMirror(false); g.key = ''; g.dress({ ...g.o }); g.play('run', { fade: .15 }); } }
      const go = r.moving && !r.out, [x, z] = pathPoint(r.s), sx = r.from === 0 && r.s < 6 ? (r.player.bats === 'R' ? -.6 : .6) * (1 - r.s / 6) : 0;
      const goalB = Math.round(r.goalS / BASE_D), near = Math.abs(r.goalS - r.s); let yaw;
      if (go) { const q = pathPoint(clamp(r.s + r.dir * .5, 0, 4 * BASE_D)), w = pathPoint(clamp(r.s - r.dir * .3, 0, 4 * BASE_D)); yaw = Math.atan2(q[0] - w[0], q[1] - w[1]); }
      else yaw = Math.atan2(b.x - x, b.z - z);
      g.place(x + sx, z); const da = Math.atan2(Math.sin(yaw - g.root.rotation.y), Math.cos(yaw - g.root.rotation.y)); g.root.rotation.y += da * (1 - Math.exp(-dt * 12));
      if (r.out) { r.oT ??= p.t; if (p.t - r.oT < .5 && r.slid) g.play('slide'); else g.play('sad', { fade: .2 }); if (p.t - r.oT > 1.6) g.root.visible = false; return; }
      if (go && goalB > 1 && near < 2.9 && p.ballETA(goalB) < .75) { r.slid = p.t; g.play('slide', { fade: .1 }); }
      else if (r.slid && p.t - r.slid < .5) g.play('slide'); else if (go) { g.phase += r.v * dt * 2.35; g.runK = 1; g.play('run', { fade: .1 }); } else g.play('wait', { fade: .15 });
    });
    this.setBall(b.x, b.y, b.z, 2.6);
    this.S.focus(b.x * .8, b.z * .8, this.port ? 34 : 46);
  }
  setBall(x, y, z, scale = 1.35) { this.ball.visible = true; this.ball.position.set(x, y + .037 * (scale - 1), z); this.ball.scale.setScalar(scale); this.ball.rotation.x -= .5; this.ball.rotation.y += .21; this.bsh.visible = true; this.bsh.position.set(x, .02, z); this.bsh.scale.setScalar(.037 * scale * (1.25 + Math.min(y, 30) * .05)); }
  hideBall() { this.ball.visible = this.bsh.visible = false; this.trail.length = 0; }
  // --- カメラ ---
  camera(name, a = {}, snap = false, k = 6) {
    this.lastCam = [name, a]; const asp = this.W / this.H, P = this.tp, L = this.tl; let f = 30, up = this.port;
    if (name === 'bat') { const h = Math.max(2.75, 1.98 / asp), tan = Math.tan(13 * Math.PI / 180); f = 26; const D = h / (2 * tan); P.set(0, 2.2, D); L.set(0, .78 + h * (up ? .085 : .06), 0); }
    else if (name === 'pitch') { const h = Math.max(3.8, 2.4 / asp), D = 62, hud = (78 + (this.safeTop || 0)) / this.H; f = 2 * Math.atan(h / 2 / D) * 57.2958; P.set(1.5, 7.4, -D); L.set(0, up ? Math.max(.78 - h * .135, 1.76 - h * (.5 - hud)) : .78 - h * .16, 0); }
    else if (name === 'field') { const d = hypot(a.x, a.z); f = up ? clamp(46 - d * .17, 32, 45) : 37; P.set(a.x * .44, 11.5 + d * .085 + a.y * .10, 20 - d * .46); L.set(a.x * .94, a.y * .45 - (up ? d * .02 : 0), a.z * .94); }
    else if (name === 'hr') { f = up ? 44 : 36; P.set(a.x * .18, 5.5 + a.y * .10, 15 + a.z * .32); L.set(a.x * .96, a.y * .9, a.z * .96); }
    else if (name === 'hero') { f = up ? 34 : 28; P.set(a.x + a.dx * a.d, a.h ?? 1.5, a.z + a.dz * a.d); L.set(a.x, a.ly ?? 1.15, a.z); }
    else if (name === 'title') { f = up ? 36 : 27; const s = Math.sin(this.t * .22) * .35; P.set(1.45 + s, 1.0, up ? -5.2 : -5.4); L.set(up ? -.72 : -1.75, up ? .66 : 1.05, 0); }
    else if (name === 'menu') { f = up ? 52 : 42; const w = this.t * .06; P.set(Math.sin(w) * 62, 34, -44 + Math.cos(w) * 62); L.set(0, 2, -44); }
    else if (name === 'intro') { const q = smooth(a.q); f = up ? 52 : 42; P.set(lerp(70, 0, q), lerp(52, 9, q), lerp(-120, 24, q)); L.set(0, lerp(0, 3, q), lerp(-20, -40, q)); }
    this.tf = f; this.k = k; if (snap) { this.cp.copy(P); this.cl.copy(L); this.fov = f; }
  }
  // --- 投影 ---
  proj(x, y, z) { const v = this.v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.W, (1 - v.y) / 2 * this.H, v.z]; }
  plateAt(px, py, z = 0) { const v = this.v.set(px / this.W * 2 - 1, 1 - py / this.H * 2, .5).unproject(this.cam).sub(this.cam.position); const t = (z - this.cam.position.z) / v.z; return [this.cam.position.x + v.x * t, this.cam.position.y + v.y * t]; }
  pxPerM() { const a = this.proj(0, .8, 0), b = this.proj(.5, .8, 0); return hypot(b[0] - a[0], b[1] - a[1]) * 2; }
  // --- エフェクト(画面座標) ---
  burst(x, y, n, o = {}) { if (this.set.quality === 'low') n *= .5; for (let i = 0; i < n; i++) { const a = o.dir !== undefined ? o.dir + (Math.random() - .5) * (o.spread || 1) : Math.random() * TAU, s = (o.v || 260) * (.3 + Math.random() * .9); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g ?? 500, l: (o.l || .7) * (.6 + Math.random() * .6), t: 0, c: o.c ? o.c[Math.floor(Math.random() * o.c.length)] : '#fff', s: (o.s || 4) * (.5 + Math.random()), k: o.k || 'dot', r: Math.random() * 6, w: (Math.random() - .5) * 14, dr: o.dr ?? .985 }); } }
  ring(x, y, o = {}) { this.parts.push({ x, y, vx: 0, vy: 0, g: 0, l: o.l || .4, t: 0, c: o.c || '#fff', s: o.s || 120, k: 'ring', r: 0, w: 0, dr: 1 }); }
  confetti(cols) { for (let i = 0; i < (this.set.quality === 'low' ? 60 : 130); i++) this.parts.push({ x: Math.random() * this.W, y: -20 - Math.random() * this.H * .6, vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 130, g: 20, l: 4.5, t: 0, c: cols[i % cols.length], s: 6 + Math.random() * 5, k: 'conf', r: Math.random() * 6, w: (Math.random() - .5) * 10, dr: 1 }); }
  firework(x, y, c) { this.ring(x, y, { s: 90, c, l: .5 }); this.burst(x, y, 46, { v: 300, g: 160, l: 1.1, s: 4, c: [c, '#fff', c], dr: .955 }); }
  dust(x, z, n = 7) { const p = this.proj(x, .1, z); if (p[2] < 1) this.burst(p[0], p[1], n, { c: ['rgba(215,170,120,.75)', 'rgba(235,200,160,.6)'], v: 60, g: -30, l: .6, s: 9, dr: .94 }); }
  pushTrail(c = '#fff', w = 10) { const p = this.ball.position; this.trail.push([p.x, p.y, p.z, this.t]); if (this.trail.length > 34) this.trail.shift(); this.tc = c; this.tw = w; }
  drawFX(dt) {
    const x = this.x, D = this.fd; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, this.W, this.H);
    if (this.trail.length > 2) { const q = this.trail.map(p => this.proj(p[0], p[1], p[2])).filter(p => p[2] < 1); x.lineCap = 'round'; x.strokeStyle = this.tc; for (let i = 1; i < q.length; i++) { const k = i / q.length; x.globalAlpha = k * k * .75; x.lineWidth = this.tw * k + .5; x.beginPath(); x.moveTo(q[i - 1][0], q[i - 1][1]); x.lineTo(q[i][0], q[i][1]); x.stroke(); } x.globalAlpha = 1; }
    this.parts = this.parts.filter(p => (p.t += dt) < p.l); for (const p of this.parts) { p.vx *= p.dr; p.vy = p.vy * p.dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; const k = 1 - p.t / p.l; x.globalAlpha = p.k === 'conf' ? Math.min(1, k * 3) : k; x.fillStyle = x.strokeStyle = p.c; if (p.k === 'ring') { x.lineWidth = 9 * k + 1; x.beginPath(); x.arc(p.x, p.y, p.s * (1 - k * k * k), 0, 7); x.stroke(); } else if (p.k === 'conf') { x.save(); x.translate(p.x + Math.sin(p.r) * 12, p.y); x.rotate(p.r * .5); x.scale(1, Math.cos(p.r * 1.7)); x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .7); x.restore(); } else { x.beginPath(); x.arc(p.x, p.y, p.s * (p.g < 0 ? 1.6 - k * .6 : k), 0, 7); x.fill(); } } x.globalAlpha = 1;
  }
  render(dt, draw) {
    this.t += dt; if (this.lastCam && (this.lastCam[0] === 'title' || this.lastCam[0] === 'menu')) this.camera(this.lastCam[0], {}, false, 4);
    const q = 1 - Math.exp(-dt * this.k); this.cp.lerp(this.tp, q); this.cl.lerp(this.tl, q); this.fov = lerp(this.fov, this.tf, q); this.shake *= Math.exp(-dt * 7);
    this.cam.position.copy(this.cp); if (this.shake > .002) { this.cam.position.x += (Math.random() - .5) * this.shake; this.cam.position.y += (Math.random() - .5) * this.shake; }
    this.cam.lookAt(this.cl); if (Math.abs(this.cam.fov - this.fov) > .001) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld();
    for (const k in this.figs) { const f = this.figs[k]; if (f.root.visible) f.update(dt); }
    this.S?.update(dt); this.r.render(this.scene, this.cam); this.drawFX(dt); draw && draw(this.x);
  }
}
