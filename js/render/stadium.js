// 球場。グラウンドの芝・土・白線はフラグメントシェーダーで計算して描くので、どこまで寄ってもくっきりする
import * as THREE from '../vendor/three.module.min.js';
import { wallR, FOUL_W, BH } from '../core/physics.js';
import { TAU, RNG, lerp, clamp } from '../core/util.js';

const FONT = '"Dela Gothic One","Hiragino Sans","Noto Sans JP",sans-serif';
export const TIMES = {
  day:   { sky: ['#1f7fd6', '#6cc0f2', '#d7f0fb'], sun: '#fff6e2', sunI: 2.7, hemi: ['#cfeaff', '#8fae6a', 1.55], pos: [40, 90, 30], fog: '#cfe9f5', night: 0, cloud: '#ffffff', cloud2: '#cfe6f5' },
  dusk:  { sky: ['#3a3f86', '#e8745a', '#ffd08a'], sun: '#ffc489', sunI: 2.5, hemi: ['#ffdcc8', '#a39a78', 1.9], pos: [-80, 46, 20], fog: '#f3b48c', night: .55, cloud: '#ffb08a', cloud2: '#b3608a' },
  night: { sky: ['#070d24', '#122654', '#2f4f86'], sun: '#f4f8ff', sunI: 2.5, hemi: ['#b9cdf5', '#56754a', 1.25], pos: [30, 80, 40], fog: '#1b2f5c', night: 1, cloud: '#33487a', cloud2: '#1c2c58' },
};
const cnv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; };

export class Stadium {
  constructor(st, o) {
    this.st = st; this.o = o; this.g = new THREE.Group(); this.u = { uT: { value: 0 }, uEx: { value: .12 } }; this.excite = .12; this.target = .12;
    this.T = TIMES[o.time || 'day']; this.lights(); this.sky(); this.ground(); this.stands(); this.board(); this.towers();
  }
  lights() {
    const T = this.T; this.hemi = new THREE.HemisphereLight(...T.hemi); this.sun = new THREE.DirectionalLight(T.sun, T.sunI);
    this.sunOff = new THREE.Vector3(...T.pos); this.sun.castShadow = this.o.shadow !== false; const s = this.sun.shadow; s.mapSize.set(1024, 1024); s.camera.near = 10; s.camera.far = 260; s.bias = -.0012; s.normalBias = .02;
    this.focus(0, 0, 8); this.g.add(this.hemi, this.sun, this.sun.target);
  }
  focus(x, z, r) { const c = this.sun.shadow.camera; if (Math.abs(c.right - r) > .5) { c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); } this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).add(this.sunOff); }
  sky() {
    const T = this.T, r = new RNG(this.o.seed || 7);
    const c = cnv(2048, 1024, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h * .54); T.sky.forEach((k, i) => g.addColorStop([0, .62, 1][i], k)); x.fillStyle = g; x.fillRect(0, 0, w, h);
      if (T.night) for (let i = 0; i < 420 * T.night; i++) { x.fillStyle = `rgba(255,255,255,${r.range(.2, .95) * T.night})`; const s = r.range(.8, 2.4); x.fillRect(r.range(0, w), r.range(0, h * .4), s, s); }
      const puff = (cx, cy, s) => { for (const [k, dy] of [[T.cloud2, .16], [T.cloud, 0]]) { x.fillStyle = k; x.beginPath(); for (const [px, py, pr] of [[0, 0, 1], [-1.1, .25, .72], [1.15, .22, .8], [-2, .45, .45], [2.1, .45, .5], [.5, -.35, .75]]) { x.moveTo(cx + px * s, cy + (py + dy) * s); x.arc(cx + px * s, cy + (py + dy) * s, pr * s, 0, 7); } x.fill(); x.fillRect(cx - 2.2 * s, cy + (.45 + dy) * s, 4.5 * s, .42 * s); } };
      x.globalAlpha = T.night === 1 ? .35 : .95; for (let i = 0; i < 15; i++) puff(r.range(0, w), h * r.range(.24, .42), r.range(14, 42)); x.globalAlpha = 1;
      if (T.night === 1) { x.fillStyle = '#fdf6d8'; x.beginPath(); x.arc(w * .60, h * .2, 26, 0, 7); x.fill(); x.fillStyle = T.sky[0]; x.beginPath(); x.arc(w * .60 + 11, h * .2 - 6, 23, 0, 7); x.fill(); }
      // 遠景: 山と街並み
      const hz = h * .5; for (const [k, a, bh] of [[.35, .5, 46], [.6, .9, 28]]) { x.fillStyle = mix(T.fog, T.night ? '#0b1330' : '#4f86a0', k); x.beginPath(); x.moveTo(0, hz + 20); for (let i = 0; i <= w; i += 16) x.lineTo(i, hz - (Math.sin(i / 2048 * TAU * 3 + a * 5) * .4 + Math.sin(i / 2048 * TAU * 7 + a) * .35 + .9) * bh * .55); x.lineTo(w, hz + 20); x.fill(); }
      x.fillStyle = mix(T.fog, T.night ? '#0a1026' : '#38627c', .8); for (let i = 0; i < w;) { const bw = r.range(9, 24), bh = r.range(9, r.chance(.14) ? 54 : 27); x.fillRect(i, hz - bh, bw, bh + 30); if (T.night) { const f = x.fillStyle; for (let a = 4; a < bw - 4; a += 6) for (let b = 5; b < bh - 2; b += 8) if (r.chance(.4)) { x.fillStyle = r.chance(.7) ? '#ffe49a' : '#bfe0ff'; x.fillRect(i + a, hz - bh + b, 2.4, 3.4); } x.fillStyle = f; } i += bw + r.range(0, 9); }
      x.fillStyle = T.fog; x.fillRect(0, hz + 18, w, h);
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 20), new THREE.MeshBasicMaterial({ map: tex(c), side: THREE.BackSide, fog: false, depthWrite: false })); m.position.y = -10; m.renderOrder = -10; this.g.add(m); this.skyM = m;
  }
  ground() {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff }), st = this.st, u = this.u, pal = this.o.grass || ['#4fae48', '#62bd54'];
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uLine: { value: st.line }, uCen: { value: st.center }, gA: { value: new THREE.Color(pal[0]) }, gB: { value: new THREE.Color(pal[1]) }, dA: { value: new THREE.Color(this.o.dirt || '#c98a55') } });
      s.vertexShader = 'varying vec2 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = vec2(position.x, -position.y);');
      s.fragmentShader = `varying vec2 vG; uniform float uLine,uCen; uniform vec3 gA,gB,dA;
        float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
        float bx(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return max(d.x,d.y);}
        ` + s.fragmentShader.replace('#include <color_fragment>', `
        vec2 p=vG; float aa=max(fwidth(p.x),fwidth(p.y))*.75+.0008; float r=length(p); vec2 q=vec2(p.x-p.y,-p.x-p.y)*.70710678; // q.x:一塁線 q.y:三塁線
        float th=atan(p.x,-p.y);
        #define AA(d) (1.-smoothstep(-aa,aa,d))
        // 芝: 放射状と同心円の刈り込み
        float inF=step(max(-q.x,-q.y),0.); float s1=step(.5,fract(r/11.)), s2=step(.5,fract(th*7.0/3.14159+.5));
        float m=mix(step(.5,fract(q.x/7.2)),abs(s1-s2),smoothstep(44.,46.,r)); vec3 g=mix(gA,gB,mix(m,.35+.3*m,1.-inF));
        g*=.94+.10*ns(p*.7)+.05*ns(p*7.)*(1.-smoothstep(.0,.05,aa));
        // 土
        float n=ns(p*1.3)*.5+ns(p*9.)*.5*(1.-smoothstep(.01,.08,aa)); vec3 d=dA*(.92+.15*n);
        vec2 mo=p-vec2(0.,-18.44); float dirt=0.;
        float arc=max(length(mo)-29.0, max(-q.x-1.6,-q.y-1.6)); // 内野の弧
        float dia=max(max(-(q.x-1.6),-(q.y-1.6)),max(q.x-25.6,q.y-25.6)); // 内側の芝
        dirt=max(dirt,AA(arc)*(1.-AA(dia)));
        dirt=max(dirt,AA(r-4.2)); dirt=max(dirt,AA(length(mo)-2.75));
        // ウォーニングトラック
        float at=abs(th); float R=at<.7853982? uLine+(uCen-uLine)*pow(max(cos(2.*th),0.),.85) : (at-.7853982>1.5707963? ${FOUL_W.toFixed(1)} : min(uLine,${FOUL_W.toFixed(1)}/max(sin(at-.7853982),.001)));
        dirt=max(dirt,AA(R-4.6-r)); 
        vec3 c=mix(g,d,dirt);
        // 芝と土の境目
        c=mix(c,c*.86,AA(abs(dia)-.05)*AA(arc));
        // 白線
        float w=.055, L=0.;
        L=max(L,AA(max(abs(q.y)-w,max(-(q.x-.75),q.x-uLine)))); L=max(L,AA(max(abs(q.x)-w,max(-(q.y-.75),q.y-uLine))));
        for(float s=-1.;s<2.;s+=2.){ float b=bx(p,vec2(s*.98,.0),vec2(.61,.92)); L=max(L,AA(abs(b)-.04)); }
        L=max(L,AA(max(abs(length(p-vec2(0.,.0))-4.2)-.0,1.)));
        float cb=bx(p,vec2(0.,1.75),vec2(.60,.80)); L=max(L,AA(max(abs(cb)-.04,-(p.y-.95))));
        // 走路の3フィートライン
        L=max(L,AA(max(abs(q.y+.92)-w,max(-(q.x-13.7),q.x-27.4))));
        // 本塁・投手板・塁(下地)
        vec2 hp=p-vec2(0.,-.02); float hb=max(max(abs(hp.x)-.216,-hp.y-.216),(abs(hp.x)+hp.y-.216)); float white=AA(hb); white=max(white,AA(bx(p,vec2(0.,-18.44),vec2(.305,.076))));
        c=mix(c,vec3(.93,.92,.88),L*.92); c=mix(c,vec3(.16,.10,.08),AA(hb-.035)*.5*(1.-white)); c=mix(c,vec3(1.),white);
        c*=1.-.25*smoothstep(6.,0.,R-r)*step(r,R);
        diffuseColor.rgb=c;`);
    };
    const m = new THREE.Mesh(new THREE.CircleGeometry(190, 64), mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.g.add(m); this.gm = m;
    // マウンドの盛り上がりは影と土色で表現し、塁は立体にする
    const bm = new THREE.MeshLambertMaterial({ color: 0xffffff }), bg = new THREE.BoxGeometry(.42, .09, .42);
    for (const [x, z] of [[BH - .2, -BH], [0, -2 * BH], [-BH + .2, -BH]]) { const b = new THREE.Mesh(bg, bm); b.position.set(x, .045, z); b.rotation.y = Math.PI / 4; b.castShadow = b.receiveShadow = true; this.g.add(b); }
    // ファウルポール
    const pm = new THREE.MeshBasicMaterial({ color: '#ffd21f' }), pg = new THREE.CylinderGeometry(.14, .14, 16, 6); const k = st.line * Math.SQRT1_2; for (const s of [-1, 1]) { const q = new THREE.Mesh(pg, pm); q.position.set(s * k, 8, -k); this.g.add(q); }
  }
  ring(n, f) { const P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const th = -Math.PI + TAU * i / n; f(th, i / n).forEach(([r, y, u, v]) => { P.push(Math.sin(th) * r, y, -Math.cos(th) * r); U.push(u, v); }); } const k = P.length / 3 / (n + 1); for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
  stands() {
    const st = this.st, o = this.o, H = th => Math.abs(th) <= Math.PI / 4 + .01 ? st.wall : 1.5, c1 = o.home.c1, r = new RNG(11), T = this.T;
    // 弧長に沿ったUV
    const N = 240, arc = []; let L = 0, px, pz; for (let i = 0; i <= N; i++) { const th = -Math.PI + TAU * i / N, R = wallR(st, th), x = Math.sin(th) * R, z = -Math.cos(th) * R; if (i) L += Math.hypot(x - px, z - pz); arc.push(L); px = x; pz = z; }
    const arcAt = t => { const f = t * N, i = Math.min(N - 1, Math.floor(f)); return lerp(arc[i], arc[i + 1], f - i); };
    // フェンス: 架空の広告
    const ads = [['カットバセ製菓', '#fff', '#d7263d'], ['ナイン電機', '#ffe03a', '#123a8c'], ['まんぷく食堂', '#fff', '#e2711d'], ['白球タイムズ', '#123', '#f3efe2'], ['みなと銀行', '#fff', '#0b7a75'], ['ホームラン飴', '#d7263d', '#ffe9a8'], ['七回ビール', '#fff', '#2a1a5e'], ['はやて急行', '#fff', '#1577c2']];
    const fc = cnv(4096, 128, (x, w, h) => { ads.forEach(([s, a, b], i) => { x.fillStyle = b; x.fillRect(i * 512, 0, 512, h); x.fillStyle = a; x.font = `76px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, i * 512 + 256, 70, 472); }); x.fillStyle = '#ffd21f'; x.fillRect(0, 0, w, 10); });
    const ft = tex(fc, true), k = 1 / 128;
    const fence = new THREE.Mesh(this.ring(N, (th, t) => { const R = wallR(st, th), h = H(th), u = arcAt(t) * k; return [[R, 0, u, 0], [R, h, u, 1], [R + .5, h, u, .98]]; }), new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide })); this.g.add(fence);
    { const hw = .075, R = wallR(st, hw) - .08, h = st.wall + .02, pad = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 8, 1, true, Math.PI - hw, hw * 2), new THREE.MeshLambertMaterial({ color: '#1c4632', side: THREE.DoubleSide })); pad.position.y = h / 2; this.g.add(pad); } // 投手の背後は無地にして球を見やすく
    // スタンド: 段々のしま模様
    const sc = cnv(512, 256, (x, w, h) => { x.fillStyle = T.night ? '#5a6480' : '#aab4bd'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(20,25,45,${i % 2 ? .20 : .05})`; x.fillRect(0, i * 16, w, 7); } x.fillStyle = T.night ? '#8b94ad' : '#dfe4e6'; for (let i = 0; i < 4; i++) x.fillRect(i * 128, 0, 7, h); });
    const stT = tex(sc, true), sm = new THREE.MeshLambertMaterial({ map: stT, side: THREE.DoubleSide });
    this.D1 = 19; const D1 = this.D1, rise = .5;
    this.g.add(new THREE.Mesh(this.ring(N, (th, t) => { const R = wallR(st, th) + .5, h = H(th), u = arcAt(t) / 40; return [[R, h - .3, u, 0], [R + D1, h + D1 * rise, u, 1]]; }), sm));
    // 2階席と屋根(内野側)
    const inf = th => clamp((Math.abs(th) - .95) / .12), facia = tex(cnv(1024, 64, (x, w, h) => { x.fillStyle = c1; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `36px ${FONT}`; x.textBaseline = 'middle'; for (let i = 0; i < 2; i++) x.fillText(o.home.city + o.home.nick + '  ★', 20 + i * 512, 34, 480); }), true);
    this.g.add(new THREE.Mesh(this.ring(N, (th, t) => { const R = wallR(st, th) + .5 + D1, h = H(th) + D1 * rise, u = arcAt(t) / 60, q = inf(th); return [[R, h, u, 0], [R, h + .8 + 2.4 * q, u, 1]]; }), new THREE.MeshLambertMaterial({ map: facia, side: THREE.DoubleSide })));
    this.g.add(new THREE.Mesh(this.ring(N, (th, t) => { const R = wallR(st, th) + .5 + D1, h = H(th) + D1 * rise, u = arcAt(t) / 40, q = inf(th); return [[R, h + .8 + 2.4 * q, u, 0], [R + 14 * q + .01, h + .8 + 11 * q, u, 1]]; }), sm));
    const roofM = new THREE.MeshLambertMaterial({ color: T.night ? '#39456b' : '#f2f5f6', side: THREE.DoubleSide });
    this.g.add(new THREE.Mesh(this.ring(N, th => { const R = wallR(st, th) + .5 + D1, h = H(th) + D1 * rise, q = inf(th); return [[R + 15 * q, h + 12.5 * q, 0, 0], [R + 14.5 * q, h + 19 * q, 0, 0], [R - 2 * q, h + 17 * q + .01, 0, 0], [R - 2 * q, h + 16 * q, 0, 0]]; }), roofM));
    this.crowd(H, rise, r, arcAt);
  }
  crowd(H, rise, r, arcAt) {
    const st = this.st, o = this.o, dens = o.low ? .5 : .95, items = [];
    const put = (th, R0, y0, rows, step, up, d) => { for (let j = 0; j < rows; j++) { const rr = R0 + j * step; items.push([th + r.range(-.002, .002), rr, y0 + j * step * up, d]); } };
    const N = 1500; let last = -9; for (let i = 0; i < N; i++) { const t = i / N, a = arcAt(t); if (a - last < .82) continue; last = a; const th = -Math.PI + TAU * t; if (Math.abs(th) < .10) continue; if (a % 12 < 1) continue; const R = wallR(st, th); put(th, R + 1.6, H(th) + .35, 12, 1.42, rise, 0); if (Math.abs(th) > 1.1 && i % 2) put(th, R + this.D1 + 1.6, H(th) + this.D1 * rise + 4, 7, 1.7, .56, 1); }
    const use = items.filter(() => r.chance(dens)), n = use.length;
    // 観客アトラス 8人x2(座る/立つ)
    const at = cnv(512, 256, x => { const R = new RNG(5), sk = ['#ffd9b8', '#f3bd8f', '#e2a474', '#fccfa6'], hr = ['#1c1512', '#3b281b', '#5a3a22', '#888', '#141418', '#fff', '#222', '#6b4a2a']; for (let i = 0; i < 8; i++) for (let u = 0; u < 2; u++) { const cx = i * 64 + 32, y = u * 128; x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(cx - 19, y + 60, 38, 70, 12); x.fill(); x.strokeStyle = '#ffffff'; x.lineWidth = 11; x.lineCap = 'round'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 16, y + 70); if (u) { x.lineTo(cx + s * 25, y + 22); } else { x.lineTo(cx + s * 21, y + 98); } x.stroke(); x.fillStyle = sk[i % 4]; x.beginPath(); x.arc(cx + s * (u ? 25 : 21), y + (u ? 16 : 102), 6.5, 0, 7); x.fill(); } x.fillStyle = sk[i % 4]; x.beginPath(); x.arc(cx, y + 42, 16, 0, 7); x.fill(); x.fillStyle = hr[i]; x.beginPath(); x.arc(cx, y + 38, 17, Math.PI * .98, Math.PI * 2.02); x.fill(); if (i % 3 === 0) x.fillRect(cx - 22, y + 36, 44, 5); x.fillStyle = '#3a2018'; if (u) { x.beginPath(); x.arc(cx, y + 48, 5, 0, 7); x.fill(); } else x.fillRect(cx - 4, y + 49, 8, 2.5); } });
    const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1.12, 1.95); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.instanceCount = n;
    const P = new Float32Array(n * 4), K = new Float32Array(n * 3), A = new Float32Array(n * 2), col = new THREE.Color(), C1 = o.home.c1, C2 = o.away.c1, mis = ['#ffffff', '#ffffff', '#f4d35e', '#ee964b', '#7fb7be', '#d8d8e0', '#36405e', '#e8e4d8'];
    use.forEach(([th, R, y, up], i) => { P.set([Math.sin(th) * R, y + .62, -Math.cos(th) * R, Math.atan2(-Math.sin(th), Math.cos(th))], i * 4); const fan = th > .08 && th < 2.0 ? C1 : th < -.08 && th > -2.0 ? C2 : null, p = Math.abs(th) < 1.0 ? .86 : .5; col.set(fan && r.chance(p) ? (r.chance(.8) ? fan : '#ffffff') : r.pick(mis)); K.set([col.r, col.g, col.b], i * 3); A.set([r.int(0, 7), r.range(0, 6.28) + (Math.abs(th) < 1.2 ? 0 : 3)], i * 2); });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(K, 3)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 2));
    const T = this.T, mat = new THREE.ShaderMaterial({
      uniforms: { ...this.u, map: { value: (t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })(tex(at)) }, lit: { value: new THREE.Color(T.night === 1 ? '#c3cdf0' : T.night ? '#ffd9c2' : '#ffffff') } }, 
      vertexShader: `attribute vec4 aP; attribute vec3 aC; attribute vec2 aA; uniform float uT,uEx; varying vec2 vU; varying vec3 vC;
        void main(){ float ph=aA.y; float b=sin(uT*(5.+mod(aA.x,3.))+ph*.6); float ex=clamp(uEx*1.5-fract(ph*7.3)*.55,0.,1.); float up=step(1.-ex*1.15,b*.5+.5); vec3 p=position; p.y+=max(0.,b)*ex*.42; p.x+=sin(uT*2.2+ph)*.05;
        float c=cos(aP.w),s=sin(aP.w); vec3 w=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+aP.xyz; vU=vec2((uv.x*.94+.03+aA.x)/8., uv.y*.5+(1.-up)*.5); vC=aC; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 lit; varying vec2 vU; varying vec3 vC; void main(){ vec4 t=texture2D(map,vU); if(t.a<.5) discard; float w=step(.985,min(t.r,min(t.g,t.b))); vec3 c=mix(t.rgb,vC,w)*lit; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.g.add(m);
  }
  board() {
    const st = this.st, R = st.center + 20, dark = new THREE.MeshLambertMaterial({ color: '#173326' });
    const eye = new THREE.Mesh(new THREE.BoxGeometry(27, 13.5, 1), dark); eye.position.set(0, 6.5, -(st.center + 1.4)); this.g.add(eye);
    const body = new THREE.Mesh(new THREE.BoxGeometry(47, 19, 2), new THREE.MeshLambertMaterial({ color: '#10241b' })); body.position.set(0, 23.5, -R - 1.2); this.g.add(body);
    this.bc = document.createElement('canvas'); this.bc.width = 1024; this.bc.height = 400; this.bt = tex(this.bc); const m = new THREE.Mesh(new THREE.PlaneGeometry(45, 17.6), new THREE.MeshBasicMaterial({ map: this.bt })); m.position.set(0, 23.5, -R - .15); this.g.add(m);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 26, 1.4), dark); p.position.set(s * 17, 8, -R - 1.5); this.g.add(p); }
    this.drawBoard(null);
  }
  drawBoard(s, msg) { // 手書き文字風の盤面スコアボード
    const x = this.bc.getContext('2d'), W = 1024, H = 400; x.fillStyle = '#12261c'; x.fillRect(0, 0, W, H); x.strokeStyle = '#2c4a3a'; x.lineWidth = 2; x.textBaseline = 'middle'; x.textAlign = 'center'; const f = (n, w = 700) => `${w} ${n}px "Shippori Mincho B1","Hiragino Mincho ProN","Noto Serif JP",serif`;
    if (msg) { x.fillStyle = '#ffe14a'; x.font = `150px ${FONT}`; x.fillText(msg, W / 2, H / 2, W - 60); this.bt.needsUpdate = true; return; }
    const cols = 12, x0 = 190, cw = 62, y0 = 40, rh = 88; for (let i = 0; i <= 13; i++) { x.beginPath(); x.moveTo(x0 + i * cw, 14); x.lineTo(x0 + i * cw, y0 + rh * 2 + 14); x.stroke(); } for (let j = 0; j < 3; j++) { x.beginPath(); x.moveTo(14, y0 + 10 + j * rh); x.lineTo(W - 14, y0 + 10 + j * rh); x.stroke(); }
    x.fillStyle = '#d9e6dc'; x.font = f(30); const n = s ? Math.max(9, s.innings, s.inning) : 9, off = Math.max(0, n - 10); for (let i = 0; i < 10; i++) if (i + off < n) x.fillText(i + 1 + off, x0 + (i + .5) * cw, 30); x.fillText('計', x0 + 10.5 * cw, 30); x.fillText('安', x0 + 11.5 * cw, 30); x.fillText('失', x0 + 12.5 * cw, 30);
    if (s) for (let j = 0; j < 2; j++) { const y = y0 + 10 + rh * (j + .5), t = s.sides[j].team; x.fillStyle = '#fff'; x.font = f(56, 800); x.fillText(t.abbr, 100, y, 160); for (let i = 0; i < 10; i++) { const v = s.line[j][i + off]; if (v !== undefined && (i + off < s.inning)) { x.fillStyle = v ? '#ffe14a' : '#fff'; x.fillText(v, x0 + (i + .5) * cw, y); } } x.fillStyle = '#ffe14a'; x.fillText(s.R[j], x0 + 10.5 * cw, y); x.fillStyle = '#fff'; x.fillText(s.H[j], x0 + 11.5 * cw, y); x.fillText(s.E[j], x0 + 12.5 * cw, y); }
    x.font = f(34); x.fillStyle = '#d9e6dc'; [['B', 3, '#3ddc68', s?.balls], ['S', 2, '#ffd52e', s?.strikes], ['O', 2, '#ff4b3e', s?.outs]].forEach(([c, k, col, v], i) => { const y = 262 + i * 46; x.fillStyle = '#d9e6dc'; x.fillText(c, 60, y); for (let a = 0; a < k; a++) { x.fillStyle = a < (v || 0) ? col : '#24392e'; x.beginPath(); x.arc(110 + a * 46, y, 16, 0, 7); x.fill(); } });
    if (s) { const sd = s.sides[s.top ? 0 : 1], o = sd.order; x.font = f(38, 800); x.fillStyle = '#fff'; o.forEach((q, i) => { x.fillStyle = i === sd.bat ? '#ffe14a' : '#fff'; x.fillText(sd.team.players[q.pid].name, 320 + (i % 5) * 148, i < 5 ? 290 : 350, 132); }); } else { x.font = `84px ${FONT}`; x.fillStyle = '#ffe14a'; x.fillText('カットバセ！ナイン', 620, 310, 760); }
    this.bt.needsUpdate = true;
  }
  towers() {
    const T = this.T, pg = new THREE.CylinderGeometry(.5, .8, 40, 6), pm = new THREE.MeshLambertMaterial({ color: T.night ? '#3d4869' : '#c9d3da' }), lc = tex(cnv(256, 128, (x, w, h) => { x.fillStyle = '#39415c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.fillStyle = T.night ? '#fffdf0' : '#dfe7ec'; x.beginPath(); x.arc(16 + i * 32, 16 + j * 32, 12, 0, 7); x.fill(); } }));
    const lg = new THREE.PlaneGeometry(15, 7.5), lm = new THREE.MeshBasicMaterial({ map: lc, side: THREE.DoubleSide, fog: false }), gl = tex(cnv(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,240,.85)'); g.addColorStop(.3, 'rgba(220,235,255,.28)'); g.addColorStop(1, 'rgba(200,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
    for (const th of [-.36, .36, -1.02, 1.02, -2.2, 2.2]) { const R = wallR(this.st, th) + (Math.abs(th) > .9 ? 38 : 26), x = Math.sin(th) * R, z = -Math.cos(th) * R; const p = new THREE.Mesh(pg, pm); p.position.set(x, 20, z); const l = new THREE.Mesh(lg, lm); l.position.set(x, 41, z); l.lookAt(0, 0, -30); this.g.add(p, l); if (T.night) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: T.night })); s.scale.set(44, 34, 1); s.position.set(x * .985, 41, z * .985); this.g.add(s); } }
  }
  cheer(v, hold = 2) { this.target = Math.max(v, this.target); this.hold = hold; }
  update(dt) { this.u.uT.value += dt; if (this.hold > 0) this.hold -= dt; else this.target = lerp(this.target, this.base || .14, 1 - Math.exp(-dt * .8)); this.excite = lerp(this.excite, this.target, 1 - Math.exp(-dt * 5)); this.u.uEx.value = this.excite; }
  dispose() { const kill = t => { if (!t) return; t.dispose(); if (t.image?.getContext) t.image.width = t.image.height = 0; }; // iOSはcanvasの総量に上限がある
    this.g.traverse(o => { o.geometry?.dispose?.(); if (o.material) { kill(o.material.map); kill(o.material.uniforms?.map?.value); o.material.dispose?.(); } }); this.sun.shadow.map?.dispose(); }
}
function mix(a, b, t) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); }
