// 選手の3Dモデル。形は全員共通の1メッシュ(剛体スキニング)で、色・顔・背番号は1枚のテクスチャに描き分ける。
// ポーズは手足の目標位置で指定し、2ボーンIKで関節を解く。図の正面は +z、左手側が +x。
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, smooth } from '../core/util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BONES = ['pelvis', 'chest', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const UA = .27, FA = .255, TH = .385, SH = .37;
// パレット番号
const C = { skin: 0, hair: 1, jersey: 2, trim: 3, pants: 4, belt: 5, sock: 6, shoe: 7, cap: 8, brim: 9, glove: 10, under: 11, helmet: 12, gear: 13, white: 14, dark: 15, sole: 16, lace: 17 };
const swUV = i => [(256 + 32 * (i % 8) + 16) / 512, 1 - (32 * Math.floor(i / 8) + 16) / 512];

class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.si = []; this.ix = []; this.o = []; }
  add(geo, bone, col, { pos, rot, scl, uv, line } = {}) {
    const m = new THREE.Matrix4().compose(V(...(pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), V(...(scl || [1, 1, 1])));
    const g = geo.clone().applyMatrix4(m), P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3, sw = swUV(col);
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const q = uv ? uv(P.getX(i), P.getY(i), P.getZ(i), N.getZ(i)) : sw; this.u.push(q[0], q[1]); this.si.push(BI[bone], 0, 0, 0); this.o.push(line ?? (geo.type === 'CircleGeometry' ? -2 : 1));
    }
    const I = g.index; if (I) for (let i = 0; i < I.count; i++) this.ix.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) this.ix.push(base + i);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); g.setAttribute('aO', new THREE.Float32BufferAttribute(this.o, 1)); g.setIndex(this.ix); return g;
  }
}
const sph = (r, a = 12, b = 9, ...o) => new THREE.SphereGeometry(r, a, b, ...o);
const cap = (r, l, s = 10) => new THREE.CapsuleGeometry(r, l, 3, s);

const geoCache = {};
// kind: field(帽子+グラブ) / bat(ヘルメット) / catch(防具) / ump
function buildGeo(kind) {
  if (geoCache[kind]) return geoCache[kind];
  const b = new Builder(), HR = .235;
  // 頭
  const HC = [0, .225, .01];
  b.add(sph(HR, 20, 16), 'head', C.skin, { pos: HC, scl: [1, 1.02, .96], uv: (x, y) => [(128 + x / HR * 122) / 512, 1 - (128 - (y - HC[1]) / HR * 122) / 512] });
  b.add(sph(.05, 8, 6), 'head', C.skin, { pos: [HR * .98, .2, 0], scl: [.55, 1, .8] }).add(sph(.05, 8, 6), 'head', C.skin, { pos: [-HR * .98, .2, 0], scl: [.55, 1, .8] });
  b.add(sph(.026, 8, 6), 'head', C.skin, { pos: [0, .19, HR * .985], scl: [1.1, .85, .7], line: -1 });
  b.add(sph(HR * 1.045, 18, 12, Math.PI * .97, Math.PI * 1.06, 0, Math.PI * .72), 'head', C.hair, { pos: [0, .235, -.005] });
  b.add(cap(.05, .03), 'head', C.skin, { pos: [0, -.01, 0] });
  if (kind === 'field' || kind === 'ump') {
    b.add(sph(HR * 1.085, 20, 9, 0, 6.2832, 0, Math.PI * .47), 'head', C.cap, { pos: [0, .262, -.002], rot: [-.10, 0, 0] });
    b.add(new THREE.CylinderGeometry(.175, .18, .018, 18, 1, false, -Math.PI / 2, Math.PI), 'head', C.brim, { pos: [0, .285, HR * .74], scl: [1.1, 1, 1.12], rot: [.13, 0, 0] });
    b.add(sph(.02, 6, 5), 'head', C.brim, { pos: [0, .515, -.026] });
    b.add(new THREE.CircleGeometry(.075, 12), 'head', C.white, { pos: [0, .39, HR * .985], rot: [-.52, 0, 0], uv: (x, y) => [(448 + x / .075 * 60) / 512, 1 - (192 - (y - .39) / .067 * 60) / 512] });
  } else {
    b.add(sph(HR * 1.13, 20, 10, 0, 6.2832, 0, Math.PI * .5), 'head', C.helmet, { pos: [0, .25, -.012], rot: [-.08, 0, 0] });
    b.add(sph(HR * 1.13, 14, 8, Math.PI * .97, Math.PI * 1.06, Math.PI * .45, Math.PI * .24), 'head', C.helmet, { pos: [0, .25, -.012] });
    if (kind === 'bat') {
      b.add(new THREE.CylinderGeometry(.17, .175, .02, 16, 1, false, -Math.PI / 2, Math.PI), 'head', C.helmet, { pos: [0, .285, HR * .80], scl: [1.12, 1, 1], rot: [.12, 0, 0] });
      b.add(new THREE.CircleGeometry(.075, 12), 'head', C.white, { pos: [0, .39, HR * 1.045], rot: [-.5, 0, 0], uv: (x, y) => [(448 + x / .075 * 60) / 512, 1 - (192 - (y - .39) / .067 * 60) / 512] });
    } else { // マスク
      for (const y of [.10, .17, .24, .31]) b.add(new THREE.TorusGeometry(HR * 1.12, .011, 5, 14, Math.PI * .8), 'head', C.dark, { pos: [0, y, .02], rot: [Math.PI / 2, 0, Math.PI * .1] });
      for (const a of [-.55, 0, .55]) b.add(new THREE.CylinderGeometry(.009, .009, .24, 5), 'head', C.dark, { pos: [Math.sin(a) * HR * 1.13, .205, .02 + Math.cos(a) * HR * 1.13] });
    }
  }
  // 胴: 背番号と胸ロゴを貼る
  const prof = [[.02, -.03], [.135, -.03], [.140, .03], [.150, .12], [.172, .24], [.178, .31], [.150, .375], [.075, .415], [.02, .42]].map(q => new THREE.Vector2(q[0], q[1]));
  b.add(new THREE.LatheGeometry(prof, 24), 'chest', C.jersey, { scl: [1.12, 1, .82], uv: (x, y, z) => { const a = Math.atan2(x, z); let u = .25 + a / 6.2832; if (u < 0) u += 1; if (z < -.0001 && x <= 0 && u < .0001) u = 1; return [clamp(u, .001, .999), .001 + clamp((y + .03) / .45) * .498]; } });
  if (kind === 'catch') b.add(new THREE.LatheGeometry(prof.slice(1, 8).map(q => new THREE.Vector2(q.x * 1.1, q.y)), 14, -Math.PI * .42, Math.PI * .84), 'chest', C.gear, { scl: [1.12, .98, .88], pos: [0, 0, .012] });
  if (kind === 'ump') b.add(sph(.1, 8, 6), 'chest', C.dark, { pos: [0, .1, .1], scl: [1.2, 1.2, .5] });
  // 腰
  b.add(sph(.155, 14, 9), 'pelvis', C.pants, { scl: [1.08, .78, .9], pos: [0, 0, 0] }).add(new THREE.CylinderGeometry(.147, .150, .04, 16), 'pelvis', C.belt, { scl: [1.1, 1, .86], pos: [0, .075, 0] });
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1;
    b.add(cap(.064, UA - .07), 'ua' + s, C.under, { pos: [0, -UA / 2, 0] }).add(cap(.080, .10), 'ua' + s, C.jersey, { pos: [0, -.06, 0] }).add(new THREE.CylinderGeometry(.083, .083, .02, 10), 'ua' + s, C.trim, { pos: [0, -.135, 0] });
    b.add(cap(.054, FA - .08), 'fa' + s, C.skin, { pos: [0, -FA / 2, 0] }).add(new THREE.CylinderGeometry(.059, .059, .05, 10), 'fa' + s, C.trim, { pos: [0, -FA + .06, 0] });
    const glove = (kind === 'field' || kind === 'catch') && s === 'L';
    if (glove) {
      const big = kind === 'catch' ? 1.2 : 1;
      b.add(sph(.115, 12, 8), 'ha' + s, C.glove, { pos: [0, -.10, .02], scl: [1.0 * big, 1.12 * big, .5] }).add(sph(.045, 8, 6), 'ha' + s, C.glove, { pos: [-.10 * big, -.07, .04], scl: [.8, 1.4, .8] });
      b.add(sph(.07, 8, 6), 'ha' + s, C.dark, { pos: [0, -.10, .062], scl: [1, 1.1, .25] });
    } else b.add(sph(.064, 10, 8), 'ha' + s, kind === 'bat' ? C.white : C.skin, { pos: [0, -.03, 0], scl: [.92, 1.1, 1] });
    b.add(cap(.090, TH - .11), 'th' + s, C.pants, { pos: [0, -TH / 2, 0] });
    b.add(cap(.070, SH - .20), 'sh' + s, C.pants, { pos: [0, -.11, 0] }).add(cap(.056, SH - .14), 'sh' + s, C.sock, { pos: [0, -SH / 2 - .03, 0] });
    if (kind === 'catch') b.add(sph(.075, 8, 6), 'sh' + s, C.gear, { pos: [0, -.02, .045], scl: [1, 1.1, .7] }).add(cap(.055, .2), 'sh' + s, C.gear, { pos: [0, -.18, .04] });
    b.add(sph(.078, 12, 8), 'ft' + s, C.shoe, { pos: [0, -.028, .055], scl: [.84, .66, 1.7] }).add(new THREE.BoxGeometry(.105, .022, .24), 'ft' + s, C.sole, { pos: [0, -.075, .055] });
    b.add(new THREE.BoxGeometry(.02, .02, .10), 'ft' + s, C.lace, { pos: [sg * .058, -.03, .03] });
  }
  return geoCache[kind] = b.build();
}

let gradMap;
const matFor = tex => {
  if (!gradMap) { gradMap = new THREE.DataTexture(Uint8Array.from({ length: 64 }, (_, i) => { const t = Math.min(1, Math.max(0, (i / 63 - .52) / .10)); return 178 + 77 * t * t * (3 - 2 * t); }), 64, 1, THREE.RedFormat); gradMap.minFilter = gradMap.magFilter = THREE.LinearFilter; gradMap.needsUpdate = true; }
  return new THREE.MeshToonMaterial({ map: tex, gradientMap: gradMap });
};
const outlineMat = (() => { let m; return () => { if (m) return m; m = new THREE.MeshBasicMaterial({ color: 0x1a1420, side: THREE.BackSide }); m.onBeforeCompile = s => { s.uniforms.uW = m.userData.uW; s.vertexShader = 'uniform float uW; attribute float aO;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uW * aO;'); }; m.userData.uW = { value: .009 }; return m; }; })();
export const setOutline = w => { outlineMat().userData.uW.value = w; };

let batGeo, batMat;
const makeBat = () => {
  if (!batGeo) {
    batGeo = new THREE.LatheGeometry([[0, -.03], [.024, -.03], [.024, -.012], [.013, 0], [.0135, .22], [.022, .42], [.033, .60], [.034, .78], [.026, .84], [0, .85]].map(q => new THREE.Vector2(...q)), 10);
    batGeo.setAttribute('aO', new THREE.Float32BufferAttribute(new Float32Array(batGeo.attributes.position.count).fill(.8), 1));
    batMat = new THREE.MeshToonMaterial({ color: 0xd9a055, gradientMap: gradMap });
  }
  const g = new THREE.Group(), m = new THREE.Mesh(batGeo, batMat); m.castShadow = true; const o = new THREE.Mesh(batGeo, outlineMat()); g.add(m, o); g.userData.mat = m; return g;
};

const shade = (hex, k) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k); return '#' + c.getHexString(); };
const lum = hex => { const c = parseInt(hex.slice(1), 16); return ((c >> 16) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11) / 255; };

// ---------- 顔と衣装 ----------
export function drawFace(x, f, mood = 'normal', S = 256) {
  const k = S / 256; x.save(); x.scale(k, k); x.fillStyle = f.skin; x.fillRect(0, 0, 256, 256); x.lineCap = 'round'; x.lineJoin = 'round';
  const ink = '#2a1712', ey = 132, ex = 42;
  if (f.cheek || mood === 'joy') { x.fillStyle = 'rgba(240,96,80,.28)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 66, 164, 17, 11, 0, 0, 7); x.fill(); } }
  for (const s of [-1, 1]) {
    const cx = 128 + s * ex; x.fillStyle = ink; x.strokeStyle = ink;
    if (mood === 'joy') { x.lineWidth = 8; x.beginPath(); x.arc(cx, ey + 8, 15, Math.PI * 1.12, Math.PI * 1.88); x.stroke(); }
    else if (mood === 'sad') { x.lineWidth = 7; x.beginPath(); x.moveTo(cx - 14, ey + s * 5); x.lineTo(cx + 14, ey - s * 5); x.stroke(); }
    else {
      const sh = [[13, 20], [15, 16], [11, 19], [16, 13], [12, 17]][f.eye];
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, ey, sh[0] + 5, sh[1] + 2, 0, 0, 7); x.fill();
      x.fillStyle = ink; x.beginPath(); x.ellipse(cx - s * 2, ey + 1, sh[0] - 1, sh[1] - 1, 0, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx - 5, ey - 6, 4.6, 5.6, 0, 0, 7); x.fill();
      x.lineWidth = 6; x.beginPath(); x.moveTo(cx - sh[0] - 5, ey - sh[1] + 5 + (s > 0 ? 0 : 3)); x.quadraticCurveTo(cx, ey - sh[1] - 7, cx + sh[0] + 5, ey - sh[1] + 5 + (s > 0 ? 3 : 0)); x.stroke();
    }
    x.strokeStyle = f.hair; x.lineWidth = [11, 8, 14, 10][f.brow]; const by = ey - 36, tilt = [5, -2, 7, 2][f.brow] * (mood === 'sad' ? -1.4 : 1);
    x.beginPath(); x.moveTo(cx - s * 19, by + tilt); x.lineTo(cx + s * 19, by - tilt); x.stroke();
  }
  if (f.black) { x.fillStyle = 'rgba(30,20,20,.8)'; for (const s of [-1, 1]) x.fillRect(128 + s * 46 - 15, 158, 30, 9); }
  if (f.beard) { x.fillStyle = f.hair; x.globalAlpha = f.beard > 1 ? .8 : .35; x.beginPath(); x.ellipse(128, 226, 46, 24, 0, 0, 7); x.fill(); x.globalAlpha = 1; }
  x.strokeStyle = '#7a2b22'; x.fillStyle = '#7a2b22'; x.lineWidth = 6;
  if (mood === 'joy') { x.beginPath(); x.arc(128, 184, 21, 0, Math.PI); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(112, 185, 32, 7); }
  else if (mood === 'sad') { x.beginPath(); x.arc(128, 206, 15, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
  else { const m = f.mouth; x.beginPath(); if (m === 0) { x.moveTo(114, 192); x.lineTo(142, 192); } else if (m === 1) { x.moveTo(112, 189); x.quadraticCurveTo(128, 202, 144, 189); } else if (m === 2) { x.moveTo(113, 193); x.quadraticCurveTo(132, 199, 144, 186); } else { x.moveTo(116, 195); x.quadraticCurveTo(128, 187, 140, 195); } x.stroke(); }
  x.restore();
}
const FONT = '"Dela Gothic One","Hiragino Sans","Noto Sans JP",sans-serif';
export class Figure {
  constructor(kind = 'field') {
    this.kind = kind; this.root = new THREE.Group(); this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 512;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const g = buildGeo(kind); this.bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; this.root.add(b); return b; });
    this.sk = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
    this.mesh = new THREE.SkinnedMesh(g, matFor(this.tex)); this.mesh.castShadow = true; this.line = new THREE.SkinnedMesh(g, outlineMat());
    for (const m of [this.mesh, this.line]) { m.frustumCulled = false; this.root.add(m); m.bind(this.sk, new THREE.Matrix4()); }
    this.bat = null; if (kind === 'bat') { this.bat = makeBat(); this.root.add(this.bat); }
    this.pose = clonePose(POSES.stand); this.from = null; this.fade = 0; this.clip = null; this.t = 0; this.phase = Math.random() * 6; this.mirror = false; this.look = null; this.runK = 0;
  }
  setKind(kind) { if (kind === this.kind) return; this.kind = kind; const g = buildGeo(kind); this.mesh.geometry = g; this.line.geometry = g; if (kind === 'bat' && !this.bat) { this.bat = makeBat(); this.root.add(this.bat); } if (this.bat) this.bat.visible = kind === 'bat'; this.key = ''; }
  // o: {player, team, home, mood}
  dress(o) {
    const { player: p, team: t, home, mood = 'normal' } = o, key = p.id + '|' + t.id + home + mood + this.kind + this.mirror; if (this.key === key) return; this.key = key; this.o = o;
    const x = this.cv.getContext('2d'), c1 = t.c1, c2 = t.c2, white = '#fbfaf5', f = p.face, body = home ? white : c1, ink = home ? c1 : (lum(c2) > .45 ? c2 : white);
    x.clearRect(0, 0, 512, 512);
    const pal = [f.skin, f.hair, body, home ? c1 : ink, home ? white : '#eceae3', shade(c1, -.18), c1, '#26222b', c1, lum(c2) < .3 ? c2 : shade(c1, -.10), '#a3592b', home ? c1 : shade(c1, -.12), shade(c1, .02), shade(c1, -.04), white, '#17141c', '#d8d4ca', white];
    if (this.kind === 'ump') { pal[2] = pal[11] = '#2b3242'; pal[3] = '#8b93a5'; pal[4] = '#8d919b'; pal[5] = '#15171d'; pal[6] = '#15171d'; pal[8] = pal[9] = '#161a24'; }
    pal.forEach((c, i) => { x.fillStyle = c; x.fillRect(256 + 32 * (i % 8), 32 * Math.floor(i / 8), 32, 32); });
    x.save(); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); if (this.mirror) { x.translate(256, 0); x.scale(-1, 1); } drawFace(x, f, mood); x.restore();
    // 帽子マーク
    x.fillStyle = this.kind === 'bat' ? pal[C.helmet] : pal[C.cap]; x.fillRect(384, 128, 128, 128);
    x.save(); x.translate(448, 192); if (this.mirror) x.scale(-1, 1); x.fillStyle = this.kind === 'ump' ? '#8b93a5' : lum(c1) > .62 ? '#2b2118' : lum(c2) > .4 ? c2 : white; x.font = `84px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.mark || (t.nick ? t.nick[0] : ''), 0, 6); x.restore();
    // ユニフォーム: 左半分=胸, 右半分=背中 (u=.25 が正面, .75 が背中)
    x.fillStyle = pal[2]; x.fillRect(0, 256, 512, 256); 
    if (this.kind !== 'ump') {
      if (home && t.id.charCodeAt(0) % 2) { x.strokeStyle = c1; x.globalAlpha = .22; x.lineWidth = 2; for (let i = 6; i < 512; i += 16) { x.beginPath(); x.moveTo(i, 256); x.lineTo(i, 512); x.stroke(); } x.globalAlpha = 1; }
      x.fillStyle = pal[3]; x.fillRect(125, 268, 6, 244); for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(128, 318 + i * 52, 4.5, 0, 7); x.fillStyle = home ? '#d8d4ca' : pal[5]; x.fill(); }
      x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
      const txt = (s, cx, cy, sx, sy) => { x.save(); x.translate(cx, cy); x.scale(this.mirror ? -sx : sx, sy); x.fillText(s, 0, 0); x.restore(); };
      x.font = `38px ${FONT}`; txt(t.city || '', 128, 372, (t.city || '').length > 2 ? .78 : 1, 1.15);
      x.font = `27px ${FONT}`; txt(p.name, 384, 322, p.name.length > 3 ? .8 : 1, 1); x.font = `100px ${FONT}`; txt(String(p.num), 384, 402, .92, 1.18);
    }
    this.tex.needsUpdate = true;
  }
  setMirror(m) { this.mirror = m; this.root.scale.x = m ? -1 : 1; }
  place(x, z, yaw) { this.root.scale.set(this.mirror ? -1 : 1, 1, 1); this.root.position.set(x, this.root.position.y, z); if (yaw !== undefined) this.root.rotation.y = yaw; }
  play(name, o = {}) { // クリップ再生
    if (this.clip === name && !o.force) return; this.from = clonePose(this.pose); this.fade = o.fade ?? .12; this.fadeT = 0; this.clip = name; this.t = o.at || 0; this.spd = o.speed || 1; this.arg = o; }
  update(dt) {
    this.t += dt * (this.spd || 1); const tgt = sampleClip(this.clip || 'stand', this.t, this);
    if (this.from && this.fadeT < this.fade) { this.fadeT += dt; mixPose(this.pose, this.from, tgt, smooth(this.fadeT / this.fade)); } else { copyPose(this.pose, tgt); this.from = null; }
    this.solve();
  }
  solve() {
    const P = this.pose, B = this.bones; const pel = B[0], che = B[1], hd = B[2];
    pel.position.set(...P.hip); pel.quaternion.setFromEuler(E1.set(P.hr[0], P.hr[1], P.hr[2], 'YXZ'));
    che.position.set(0, .085, 0).applyQuaternion(pel.quaternion).add(pel.position); che.quaternion.setFromEuler(E1.set(P.cr[0], P.cr[1], P.cr[2], 'YXZ'));
    hd.position.set(0, .435, 0).applyQuaternion(che.quaternion).add(che.position); hd.quaternion.setFromEuler(E1.set(P.hd[0], P.hd[1], P.hd[2], 'YXZ'));
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, o = i ? 6 : 3, a = P[i ? 're' : 'le'];
      T1.set(s * .185, .335, 0).applyQuaternion(che.quaternion).add(che.position); T2.set(...P[i ? 'rh' : 'lh']);
      if (a) T3.set(...a); else T3.set(s * .55, -.8, -.45).applyQuaternion(che.quaternion);
      ik(T1, T2, T3, UA, FA, B[o], B[o + 1], B[o + 2], -1);
      const l = i ? 12 : 9; T1.set(s * .088, -.03, 0).applyQuaternion(pel.quaternion).add(pel.position); T2.set(...P[i ? 'rf' : 'lf']);
      const fr = P[i ? 'rfr' : 'lfr']; T3.set(Math.sin(fr[0]) + s * (P.kn || .12), .15, Math.cos(fr[0]));
      ik(T1, T2, T3, TH, SH, B[l], B[l + 1], B[l + 2], 1); B[l + 2].quaternion.setFromEuler(E1.set(fr[1], fr[0], 0, 'YXZ'));
    }
    if (this.bat && this.bat.visible) {
      T1.set(...P.bat).normalize(); const g = P.grip || P.lh; this.bat.position.set(g[0] - T1.x * .06, g[1] - T1.y * .06, g[2] - T1.z * .06); this.bat.quaternion.setFromUnitVectors(UP, T1);
    }
  }
  handWorld(right, out) { return this.root.localToWorld(out.copy(this.bones[right ? 8 : 5].position)); }
  dispose() { this.tex.dispose(); this.mesh.material.dispose(); this.sk.dispose(); }
}
const E1 = new THREE.Euler(), T1 = V(), T2 = V(), T3 = V(), D1 = V(), D2 = V(), PX = V(), PZ = V(), MID = V(), UP = V(0, 1, 0), M1 = new THREE.Matrix4();
function orient(bone, dir, pole) { D2.copy(dir).negate(); PZ.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (PZ.lengthSq() < 1e-6) PZ.set(0, 0, 1); PZ.normalize(); PX.crossVectors(D2, PZ); M1.makeBasis(PX, D2, PZ); bone.quaternion.setFromRotationMatrix(M1); }
function ik(root, tgt, pole, l1, l2, b1, b2, b3, bend) {
  D1.subVectors(tgt, root); let d = D1.length(); if (d < 1e-4) { D1.set(0, -1, 0); d = 1e-4; } D1.divideScalar(d); const dm = clamp(d, Math.abs(l1 - l2) + .02, l1 + l2 - .002);
  const a = (l1 * l1 - l2 * l2 + dm * dm) / (2 * dm), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  pole.addScaledVector(D1, -pole.dot(D1)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize();
  MID.copy(root).addScaledVector(D1, a).addScaledVector(pole, h); tgt.copy(root).addScaledVector(D1, dm);
  b1.position.copy(root); b2.position.copy(MID); b3.position.copy(tgt);
  const pz = bend > 0 ? pole.clone() : pole.clone().negate();
  D1.subVectors(MID, root).normalize(); orient(b1, D1, pz); D1.subVectors(tgt, MID).normalize(); orient(b2, D1, pz); if (bend < 0) b3.quaternion.copy(b2.quaternion);
}

// ---------- ポーズ ----------
const KEYS = ['hip', 'hr', 'cr', 'hd', 'lh', 'rh', 'lf', 'rf', 'lfr', 'rfr', 'bat', 'le', 're', 'grip'];
const base = { hip: [0, .79, 0], hr: [0, 0, 0], cr: [.02, 0, 0], hd: [0, 0, 0], lh: [.27, .82, .04], rh: [-.27, .82, .04], lf: [.11, .085, 0], rf: [-.11, .085, 0], lfr: [.15, 0], rfr: [-.15, 0], bat: [0, 1, 0], le: null, re: null, grip: null, kn: .12 };
const P = o => ({ ...base, ...o });
export const POSES = {
  stand: P({}),
  wait: P({ hip: [0, .74, -.02], cr: [.18, 0, 0], lh: [.16, 1.0, .28], rh: [-.12, 1.0, .28], lf: [.17, .085, 0], rf: [-.17, .085, 0] }),
  ready: P({ hip: [0, .58, -.12], hr: [.3, 0, 0], cr: [.72, 0, 0], hd: [-.05, 0, 0], lh: [.13, .55, .40], rh: [-.17, .58, .36], lf: [.27, .085, .02], rf: [-.27, .085, -.02], lfr: [.35, 0], rfr: [-.35, 0], kn: .3 }),
  high: P({ cr: [-.12, 0, 0], hd: [-.5, 0, 0], lh: [.10, 1.86, .22], rh: [-.10, 1.55, .26], lf: [.16, .085, .1], rf: [-.14, .085, -.1] }),
  chestc: P({ hip: [0, .74, 0], cr: [.12, .1, 0], lh: [.06, 1.28, .47], rh: [-.10, 1.18, .40], lf: [.16, .085, .22], rf: [-.16, .085, -.12] }),
  scoop: P({ hip: [0, .47, -.12], hr: [.5, 0, 0], cr: [1.12, 0, 0], hd: [.3, 0, 0], lh: [.06, .20, .52], rh: [-.10, .30, .50], lf: [.26, .085, .12], rf: [-.26, .085, -.06], lfr: [.3, 0], rfr: [-.4, 0], kn: .35 }),
  stretch: P({ hip: [0, .55, .15], cr: [.35, -.25, 0], hd: [-.1, 0, 0], lh: [.12, 1.08, .92], rh: [-.35, .9, .1], lf: [.06, .085, .74], rf: [-.12, .10, -.38], rfr: [-.8, .5] }),
  dive: P({ hip: [0, .20, .1], hr: [1.42, 0, 0], cr: [1.34, 0, 0], hd: [.55, 0, 0], lh: [.10, .20, 1.08], rh: [-.30, .16, .75], lf: [.12, .22, -.62], rf: [-.12, .14, -.64], lfr: [0, 1.2], rfr: [0, 1.2] }),
  slide: P({ hip: [0, .17, 0], hr: [-.95, 0, 0], cr: [-.72, 0, 0], hd: [-.1, 0, 0], lh: [.45, .55, -.30], rh: [-.42, .22, -.42], lf: [.06, .14, .74], rf: [-.16, .12, .30], lfr: [0, -.6], rfr: [-1.1, 0] }),
  crouch: P({ hip: [0, .36, -.1], hr: [.2, 0, 0], cr: [.28, 0, 0], hd: [0, 0, 0], lh: [.02, .78, .46], rh: [-.20, .42, .16], lf: [.25, .085, .05], rf: [-.25, .085, .05], lfr: [.6, .1], rfr: [-.6, .1], kn: .85 }),
  ump: P({ hip: [0, .60, -.1], hr: [.2, 0, 0], cr: [.5, 0, 0], hd: [.0, 0, 0], lh: [.24, .56, .2], rh: [-.24, .56, .2], lf: [.24, .085, .1], rf: [-.24, .085, -.05], kn: .3 }),
  stance: P({ hip: [-.04, .72, -.01], hr: [.05, -.18, 0], cr: [.16, -.42, 0], hd: [.02, 1.12, 0], grip: [-.20, 1.22, .20], bat: [-.42, .88, -.28], lf: [.26, .085, .02], rf: [-.26, .085, 0], lfr: [.35, 0], rfr: [0, 0], le: [.3, -.9, .4], re: [-.8, -.5, -.3] }),
  bunt: P({ hip: [.02, .62, .02], hr: [.1, .75, 0], cr: [.35, .85, 0], hd: [.05, 1.1, 0], lh: [.24, .98, .34], rh: [.32, 1.02, .66], grip: [.24, .98, .34], bat: [.18, .10, .95], lf: [.26, .085, -.05], rf: [-.18, .085, .10], lfr: [.8, 0], rfr: [.7, 0] }),
  joy1: P({ hip: [0, .70, 0], cr: [.1, 0, 0], lh: [.30, 1.2, .25], rh: [-.30, 1.2, .25], lf: [.18, .085, 0], rf: [-.18, .085, 0] }),
  joy2: P({ hip: [0, 1.0, 0], cr: [-.12, 0, 0], hd: [-.3, 0, 0], lh: [.34, 1.98, .05], rh: [-.34, 1.98, .05], lf: [.16, .30, -.12], rf: [-.16, .26, .1] }),
  sad: P({ hip: [0, .74, 0], cr: [.42, 0, 0], hd: [.75, 0, 0], lh: [.20, .74, .2], rh: [-.20, .74, .2] }),
};
export function clonePose(p) { const o = { kn: p.kn }; for (const k of KEYS) o[k] = p[k] ? p[k].slice() : null; return o; }
function copyPose(o, p) { o.kn = p.kn; for (const k of KEYS) { const s = p[k]; if (!s) { o[k] = null; continue; } const d = o[k] || (o[k] = []); for (let i = 0; i < s.length; i++) d[i] = s[i]; } }
function mixPose(o, a, b, t) { o.kn = lerp(a.kn, b.kn, t); for (const k of KEYS) { const x = a[k], y = b[k]; if (!x || !y) { const s = t > .5 ? y : x; o[k] = s ? s.slice() : null; continue; } const d = o[k] && o[k] !== x && o[k] !== y ? o[k] : (o[k] = []); for (let i = 0; i < y.length; i++) d[i] = lerp(x[i], y[i], t); } return o; }

// ---------- クリップ ----------
const seq = (frames, loop) => ({ frames: frames.map(([t, p, e]) => ({ t, p: P(p), e })), loop });
export const RELEASE_T = 1.10; // 投球クリップのリリース時刻
const pitchClip = slot => {
  const cock = { over: [-.36, 1.52, .42], three: [-.46, 1.36, .42], side: [-.58, 1.05, .35] }[slot], rel = { over: [-.34, 1.66, 1.50], three: [-.58, 1.40, 1.50], side: [-.74, .98, 1.42] }[slot], roll = { over: .32, three: .12, side: -.34 }[slot], low = slot === 'side' ? .5 : 0;
  return seq([
    [0, { hip: [0, .78, 0], cr: [.06, -.25, 0], hr: [0, -.25, 0], lh: [.03, 1.16, .30], rh: [-.03, 1.13, .27], lf: [.10, .085, .10], rf: [-.10, .085, 0] }],
    [.28, { hip: [0, .80, -.02], hr: [0, -.9, 0], cr: [.02, -.9, 0], hd: [0, .1, 0], lh: [-.10, 1.30, .24], rh: [-.14, 1.27, .20], lf: [.02, .40, .28], rf: [-.03, .085, 0], rfr: [-1.3, 0], lfr: [-.6, .2] }],
    [.50, { hip: [0, .79, 0], hr: [0, -1.35, 0], cr: [-.03, -1.3, 0], hd: [0, .15, 0], lh: [-.12, 1.28, .22], rh: [-.16, 1.24, .17], lf: [-.10, .72, .30], rf: [-.02, .085, 0], rfr: [-1.5, 0], lfr: [-1.0, .4] }],
    [.72, { hip: [0, .70, .26], hr: [.05, -1.25, 0], cr: [0, -1.35, 0], hd: [0, .15, 0], lh: [.05, 1.22, .72], rh: [-.12, .86, -.22], lf: [.02, .30, .78], rf: [-.02, .085, .02], rfr: [-1.5, 0], lfr: [-.5, 0] }],
    [.92, { hip: [0, .60, .74], hr: [.1, -.45, 0], cr: [.02, -1.0, .05], hd: [0, .1, 0], lh: [.28, 1.10, 1.18], rh: cock, lf: [.07, .085, 1.36], rf: [-.05, .13, .24], rfr: [-1.0, .7], lfr: [0, 0], re: [-1, .25, -.4] }],
    [1.02, { hip: [0, .62, .90], hr: [.12, .05, 0], cr: [.08 + low * .4, -.25, roll * .6], hd: [0, 0, 0], lh: [.34, 1.00, 1.18], rh: [lerp(cock[0], rel[0], .4) - .06, lerp(cock[1], rel[1], .6), .86], lf: [.07, .085, 1.36], rf: [-.08, .18, .42], rfr: [-.6, 1.0], re: [-1, .3, .2] }],
    [RELEASE_T, { hip: [0, .66, .98], hr: [.2, .25, 0], cr: [.42 + low * .4, .35, roll], hd: [-.1, 0, 0], lh: [.30, .98, 1.12], rh: rel, lf: [.07, .085, 1.36], rf: [-.12, .24, .52], rfr: [-.3, 1.2], re: [-1, .1, .3] }],
    [1.26, { hip: [0, .66, 1.10], hr: [.35, .5, 0], cr: [.95, .75, .1], hd: [.15, 0, 0], lh: [.32, .95, 1.10], rh: [.22, .62, 1.72], lf: [.07, .085, 1.36], rf: [-.24, .48, .72], rfr: [0, 1.0] }],
    [1.50, { hip: [-.04, .64, 1.22], hr: [.25, .2, 0], cr: [.70, .3, 0], hd: [-.2, 0, 0], lh: [.20, .80, 1.62], rh: [.02, .66, 1.68], lf: [.12, .085, 1.36], rf: [-.28, .16, 1.24], rfr: [0, .2] }],
    [1.85, { hip: [0, .60, 1.18], hr: [.25, 0, 0], cr: [.62, 0, 0], hd: [-.15, 0, 0], lh: [.14, .72, 1.62], rh: [-.16, .70, 1.58], lf: [.24, .085, 1.32], rf: [-.26, .085, 1.30], kn: .3 }],
  ]);
};
const CLIPS = {
  pitch_over: pitchClip('over'), pitch_three: pitchClip('three'), pitch_side: pitchClip('side'),
  throw: seq([
    [0, { hip: [0, .72, 0], cr: [.1, -.5, 0], lh: [.05, 1.15, .32], rh: [-.10, 1.12, .28], lf: [.12, .085, .15], rf: [-.12, .085, -.1] }],
    [.12, { hip: [0, .72, .05], hr: [0, -.8, 0], cr: [0, -1.0, 0], hd: [0, 0, 0], lh: [.22, 1.25, .50], rh: [-.36, 1.45, -.18], lf: [.06, .16, .42], rf: [-.08, .085, -.18], re: [-1, .2, -.4], rfr: [-1, 0] }],
    [.21, { hip: [0, .68, .22], hr: [.1, .1, 0], cr: [.35, .45, .1], hd: [0, 0, 0], lh: [.32, 1.0, .35], rh: [-.32, 1.62, .55], lf: [.08, .085, .52], rf: [-.12, .14, -.12], re: [-1, .2, .2], rfr: [-.4, .8] }],
    [.40, { hip: [0, .66, .30], hr: [.2, .4, 0], cr: [.7, .7, 0], lh: [.30, .9, .35], rh: [.16, .68, .72], lf: [.08, .085, .52], rf: [-.2, .24, .05], rfr: [0, .9] }],
    [.70, { hip: [0, .74, .25], cr: [.25, .2, 0], lh: [.2, .95, .5], rh: [-.12, .9, .5], lf: [.12, .085, .45], rf: [-.14, .085, .15] }]]),
  joy: seq([[0, POSES.joy1], [.22, POSES.joy2], [.46, POSES.joy1], [.60, POSES.joy1]], true),
  strike: seq([[0, POSES.ump], [.18, { ...POSES.ump, hip: [0, .74, 0], cr: [.05, -.3, 0], rh: [-.2, 1.2, .2], lh: [.18, .95, .2] }], [.34, { hip: [0, .72, .05], cr: [.1, .25, 0], hd: [0, .1, 0], rh: [-.42, 1.72, .42], lh: [.18, .95, .25], lf: [.22, .085, .15], rf: [-.22, .085, 0], re: [-1, .1, 0] }], [.8, { hip: [0, .72, .05], cr: [.1, .2, 0], rh: [-.40, 1.68, .40], lh: [.18, .95, .25], lf: [.22, .085, .15], rf: [-.22, .085, 0], re: [-1, .1, 0] }], [1.2, POSES.ump]]),
};
const CON_T = .10; // スイング開始から捕球面での接触まで
export const SWING_CONTACT = CON_T;
function swingClip(hit) { // hit: 図のローカル座標での芯の位置
  const gr = [.10, clamp(hit[1] + .10, .72, 1.12), .36], d = [hit[0] - gr[0], hit[1] - gr[1], hit[2] - gr[2]];
  const lean = clamp(.34 - (hit[1] - .8) * .5, .12, .6), hy = clamp(.68 + (hit[1] - .8) * .2, .56, .74);
  return seq([
    [0, { ...POSES.stance }],
    [.045, { ...POSES.stance, hip: [.02, hy + .02, .02], hr: [.05, .15, 0], cr: [lean, -.25, 0], grip: [-.10, 1.10, .26], bat: [-.80, .42, -.10], lf: [.38, .085, .02], lfr: [.6, 0] }],
    [CON_T, { hip: [.09, hy, .03], hr: [.05, .85, 0], cr: [lean, .55, 0], hd: [.15, .8, 0], grip: gr, bat: d, lf: [.40, .085, .02], rf: [-.24, .13, .03], lfr: [.9, 0], rfr: [.8, .7], le: [.6, -.6, .2], re: [-.5, -.8, .1] }],
    [.145, { hip: [.10, hy, .03], hr: [.03, 1.1, 0], cr: [lean * .8, 1.0, 0], hd: [.1, .95, 0], grip: [.34, gr[1] + .08, .32], bat: [.90, .08, .30], lf: [.40, .085, .02], rf: [-.22, .15, .04], lfr: [1, 0], rfr: [1.1, .8], le: [.4, -.9, .1], re: [-.2, -.9, .3] }],
    [.21, { hip: [.10, hy + .02, .02], hr: [0, 1.3, 0], cr: [.02, 1.45, 0], hd: [0, 1.15, 0], grip: [.34, 1.24, .02], bat: [.35, .35, -.85], lf: [.40, .085, .02], rf: [-.20, .16, .05], lfr: [1.1, 0], rfr: [1.3, .9], le: [.5, -.6, -.4], re: [.5, -.7, .4] }],
    [.32, { hip: [.10, .72, .02], hr: [0, 1.4, 0], cr: [-.06, 1.75, 0], hd: [-.05, 1.25, 0], grip: [.22, 1.36, -.14], bat: [-.62, .15, -.75], lf: [.40, .085, .02], rf: [-.18, .17, .05], lfr: [1.1, 0], rfr: [1.4, .9], le: [.4, -.4, -.8], re: [.6, -.4, .3] }],
    [.75, { hip: [.08, .74, .02], hr: [0, 1.35, 0], cr: [-.05, 1.6, 0], hd: [-.1, 1.3, 0], grip: [.20, 1.30, -.14], bat: [-.62, -.10, -.75], lf: [.38, .085, .02], rf: [-.18, .15, .05], lfr: [1.1, 0], rfr: [1.4, .8], le: [.4, -.4, -.8], re: [.6, -.4, .3] }]]);
}
const tmp = clonePose(POSES.stand), hands = p => { if (p.grip) { const L = Math.hypot(...p.bat) || 1; if (p !== POSES.bunt && !p.split) { p.lh = p.grip.slice(); p.rh = p.grip.map((g, i) => g + p.bat[i] / L * .085); } } return p; };
function sampleSeq(c, t) {
  const f = c.frames, end = f[f.length - 1].t; if (c.loop) t %= end; if (t <= 0) return f[0].p; if (t >= end) return f[f.length - 1].p;
  let i = 0; while (f[i + 1].t < t) i++; const k = (t - f[i].t) / (f[i + 1].t - f[i].t); return mixPose(tmp, f[i].p, f[i + 1].p, lerp(k, smooth(k), .5));
}
const run = clonePose(POSES.stand), idle = clonePose(POSES.stand);
function runPose(ph, k = 1) {
  const s = Math.sin(ph), c = Math.cos(ph), A = .40 * k;
  run.hip = [0, .755 + Math.abs(c) * .035 * k, 0]; run.hr = [.08 * k, s * .22, 0]; run.cr = [.30 * k, -s * .28, 0]; run.hd = [-.02, 0, 0];
  run.lf = [.085, .085 + Math.max(0, c) * .34 * k + Math.max(0, -s) * .13 * k, s * A]; run.rf = [-.085, .085 + Math.max(0, -c) * .34 * k + Math.max(0, s) * .13 * k, -s * A];
  run.lfr = [0, s < 0 ? -s * .9 * k : -.2 * s]; run.rfr = [0, s > 0 ? s * .9 * k : .2 * s];
  run.lh = [.24, 1.02 - s * .06, .10 - s * .30 * k]; run.rh = [-.24, 1.02 + s * .06, .10 + s * .30 * k]; run.kn = .08; run.le = run.re = run.grip = null; run.bat = [0, 1, 0]; return run;
}
function sampleClip(name, t, fig) {
  if (name === 'run') return runPose(fig.phase, fig.runK || 1);
  if (name === 'swing') { if (fig.arg.hit && fig._h !== fig.arg.hit) { fig._h = fig.arg.hit; fig._c = swingClip(fig.arg.hit); } return hands(sampleSeq(fig._c, t)); }
  if (CLIPS[name]) return sampleSeq(CLIPS[name], t);
  const p = POSES[name] || POSES.stand; copyPose(idle, p); const br = Math.sin(t * 2.2 + fig.phase) * .008; idle.hip[1] += br; idle.split = false;
  if (name === 'stance') { const w = Math.sin(t * 3.4 + fig.phase); idle.grip[1] += w * .012; idle.bat[0] += w * .07; idle.bat[2] += Math.cos(t * 3.4 + fig.phase) * .06; idle.hip[0] += w * .012; return hands(idle); }
  if (name === 'bunt') return idle;
  if (!p.grip) { idle.lh[1] += br * .8; idle.rh[1] += br * .8; }
  if (fig.look !== null && fig.look !== undefined) idle.hd[1] = clamp(fig.look, -1.1, 1.1);
  return idle;
}
