// Painting tools: brush textures, toon materials, geometry builders, and the painterly screen filter.
import * as THREE from './three.js';
export const TAU = Math.PI * 2;
let seed = 7;
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const pick = a => a[Math.floor(rnd(a.length))];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const C = h => new THREE.Color(h);
export const mixc = (a, b, t) => C(a).lerp(C(b), t);

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function stroke(g, x, y, len, wid, ang, col, a = 1) {
  g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = a; g.fillStyle = col; g.beginPath();
  g.moveTo(-len / 2, 0); g.quadraticCurveTo(-len * .3, -wid * .62, len * .1, -wid / 2); g.quadraticCurveTo(len * .45, -wid * .35, len / 2, wid * .1);
  g.quadraticCurveTo(len * .2, wid * .6, -len * .15, wid / 2); g.quadraticCurveTo(-len * .45, wid * .35, -len / 2, 0); g.fill(); g.restore();
}
const grey = v => `rgb(${v},${v},${v})`;
function leafTex() {
  const c = canvas(256), g = c.getContext('2d');
  for (let i = 0; i < 34; i++) { const a = rnd(TAU), r = Math.sqrt(rnd(1)) * 82; stroke(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, rnd(46, 74), rnd(20, 32), a + rnd(-.9, .9), grey(Math.floor(rnd(196, 255)))); }
  return tex(c);
}
function grassTex() {
  const c = canvas(256), g = c.getContext('2d');
  for (let i = 0; i < 17; i++) { const x = 40 + i * 11, h = rnd(110, 236), l = rnd(-34, 34); g.fillStyle = grey(Math.floor(rnd(205, 255))); g.beginPath(); g.moveTo(x - 7, 256); g.quadraticCurveTo(x - 5 + l * .2, 256 - h * .6, x + l, 256 - h); g.quadraticCurveTo(x + 9 + l * .3, 256 - h * .5, x + 8, 256); g.fill(); }
  return tex(c);
}
function flowerTex() {
  const c = canvas(128), g = c.getContext('2d');
  for (const [x, y, r] of [[40, 42, 20], [86, 34, 16], [66, 84, 22], [104, 88, 13], [22, 92, 12]]) { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; stroke(g, x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * 1.1, r * .8, a, grey(255)); } g.fillStyle = 'rgb(255,205,70)'; g.beginPath(); g.arc(x, y, r * .3, 0, TAU); g.fill(); }
  return tex(c);
}
function noiseTex() {
  const c = canvas(256), g = c.getContext('2d'); g.fillStyle = grey(128); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { const x = rnd(256), y = rnd(256), l = rnd(18, 60), w = rnd(5, 14), a = rnd(-.5, .5), col = grey(Math.floor(rnd(70, 190))); for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) if (Math.abs(x + ox - 128) < 180 && Math.abs(y + oy - 128) < 180) stroke(g, x + ox, y + oy, l, w, a, col, .35); }
  const t = tex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const T = { leaf: leafTex(), grass: grassTex(), flower: flowerTex(), noise: noiseTex() };

const ramp = new THREE.DataTexture(new Uint8Array([112, 128, 172, 214, 236, 255]), 6, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
export const U = { time: { value: 0 }, wind: { value: 1 }, noise: { value: T.noise }, who: { value: new THREE.Vector4(0, 0, 0, 0) }, res: { value: new THREE.Vector2(1, 1) } };

// Every surface gets brush variation; scenery between the camera and the player thins out so she is never hidden.
export function paint({ map = null, cards = false, sway = 0, vertex = true, color = '#fff', see = true, rough = .34, glow = null } = {}) {
  const m = new THREE.MeshToonMaterial({ color, vertexColors: vertex, map, gradientMap: ramp, alphaTest: map ? .42 : 0, side: cards ? THREE.DoubleSide : THREE.FrontSide });
  if (glow) { m.emissive = C(glow); }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uWind: U.wind, uNoise: U.noise, uWho: U.who, uRes: U.res });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTime,uWind; varying vec3 vW; ${sway ? 'attribute float aSway;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${sway ? `float ph=position.x*.55+position.z*.4; float gust=.6+.4*sin(uTime*.5+position.x*.09); transformed.x+=aSway*uWind*gust*sin(uTime*1.7+ph)*${sway.toFixed(3)}; transformed.z+=aSway*uWind*gust*cos(uTime*1.3+ph)*${(sway * .6).toFixed(3)};` : ''}
      vW=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise; uniform vec4 uWho; uniform vec2 uRes; varying vec3 vW;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float n=texture2D(uNoise,vW.xz*.11+vW.y*vec2(.05,.13)).r+texture2D(uNoise,vW.xy*.37+vW.z*.21).r-1.; diffuseColor.rgb*=1.+n*${rough.toFixed(2)}; diffuseColor.rgb+=n*vec3(.03,.012,-.02); }
      ${see ? `if(uWho.z>2.5){float nk=smoothstep(2.2,4.2,vViewPosition.z); if(fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>nk+.01) discard;} if(vViewPosition.z<uWho.z-1.3){ vec2 d=(gl_FragCoord.xy/uRes-uWho.xy)*vec2(uRes.x/uRes.y,1.); float k=smoothstep(.2,.4,length(d)); if(fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>k+.02) discard; }` : ''}`);
    if (cards) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  };
  m.customProgramCacheKey = () => [cards, sway, see, rough].join();
  return m;
}
export const solid = (color, o = {}) => paint({ color, vertex: false, see: false, rough: .16, ...o });

// Merges many painted shapes into one mesh, so the whole world draws quickly on a tablet.
const ROD = new THREE.CylinderGeometry(1, 1, 1, 7);
export class Bake {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, col, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], jit = .05) {
    if (typeof scl === 'number') scl = [scl, scl, scl];
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), rot.isQuaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl)));
    if (this.m) g.applyMatrix4(this.m);
    const P = g.attributes.position.array, N = g.attributes.normal.array, k = C(col);
    for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); const j = 1 + (jit ? Math.sin(P[i] * 7.1 + P[i + 1] * 3.3 + P[i + 2] * 5.7) * jit : 0); this.c.push(k.r * j, k.g * j, k.b * j); }
    g.dispose(); return this;
  }
  rod(p, q, r, col) { const a = new THREE.Vector3(...p), v = new THREE.Vector3(...q).sub(a), L = v.length(); return this.add(ROD, col, a.addScaledVector(v, .5).toArray(), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(L)), [r, L, r]); }
  at(x, y, z, ry = 0, s = 1) { this.m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)); return this; }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat || paint()); m.castShadow = m.receiveShadow = true; return m;
  }
}
// Flat dabs of paint: leaves, grass, petals, thatch, moss.
export class Dabs {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.s = []; this.i = []; }
  quad(o, r, u, n, col, sB, sT, colB) {
    const b = this.p.length / 3, kb = colB || col;
    for (const [a, h] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { this.p.push(o.x + r.x * a + u.x * h, o.y + r.y * a + u.y * h, o.z + r.z * a + u.z * h); this.n.push(n.x, n.y, n.z); const k = h ? col : kb; this.c.push(k.r, k.g, k.b); this.u.push((a + 1) / 2, h); this.s.push(h ? sT : sB); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  leaf(pos, nrm, size, col, sway) {
    const d = new THREE.Vector3(nrm.x + rnd(-.8, .8), nrm.y + rnd(-.8, .8), nrm.z + rnd(-.8, .8)).normalize(), r = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(), u = d.clone().cross(r).multiplyScalar(size); r.multiplyScalar(size / 2);
    this.quad(pos.clone().addScaledVector(u, -.5), r, u, nrm, col, sway, sway);
  }
  blob(cx, cy, cz, rx, ry, rz, count, size, cols, sway = 1) {
    for (let i = 0; i < count; i++) {
      const y = rnd(-1, 1), a = rnd(TAU), q = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), r = rnd(.72, 1.03);
      const col = C(cols[0]).lerp(C(cols[1]), smooth(-.7, .35, y + rnd(-.3, .3))); if (y > .1 && rnd() < .5) col.lerp(C(cols[2]), rnd(.3, .95)); col.multiplyScalar(rnd(.88, 1.1));
      this.leaf(new THREE.Vector3(cx + n.x * rx * r, cy + n.y * ry * r, cz + n.z * rz * r), new THREE.Vector3(n.x, n.y * .8 + .32, n.z).normalize(), size * rnd(.75, 1.25), col, sway);
    }
  }
  mesh(mat, shadow = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
export const G = {
  box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 20, 14), low: new THREE.SphereGeometry(1, 10, 8), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), cone: new THREE.ConeGeometry(1, 1, 14),
  taper: (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n, 3), torus: (r, t, arc = TAU) => new THREE.TorusGeometry(r, t, 8, 28, arc), lathe: pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 24),
  round(w, h, d, r = .06) { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, TAU / 4); s.absarc(-x, y, r, TAU / 4, TAU / 2); s.absarc(-x, -y, r, TAU / 2, TAU * .75); s.absarc(x, -y, r, TAU * .75, TAU); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, d - r), bevelSize: r * .5, bevelThickness: r * .5, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(d - r) / 2); return g; },
  disc: r => new THREE.CircleGeometry(r, 24)
};

export function skyDome(top, mid, low, cloud, warm) {
  const c = canvas(2048, 1024), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 620); gr.addColorStop(0, top); gr.addColorStop(.55, mid); gr.addColorStop(.86, low); gr.addColorStop(1, low); g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 1500; i++) { const y = rnd(520); stroke(g, rnd(2048), y, rnd(90, 260), rnd(10, 30), rnd(-.12, .12), y < 260 ? pick([top, mid, '#8fc3cf']) : pick([mid, low, warm]), .1); }
  for (let k = 0; k < 20; k++) { const x = rnd(2048), y = rnd(190, 450), w = rnd(90, 230); for (let i = 0; i < 90; i++) { const t = rnd(-1, 1), hh = Math.sqrt(1 - t * t) * w * .34, dy = rnd(-1, .35); const px = x + t * w, py = y + dy * hh; for (const o of [0, 2048, -2048]) if (px + o > -130 && px + o < 2178) stroke(g, px + o, py, rnd(36, 90), rnd(16, 32), rnd(-.5, .5), dy < -.35 ? '#fffaf0' : dy < .05 ? cloud : warm, .34); } }
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), new THREE.MeshBasicMaterial({ map: tex(c), side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; return m;
}

// Kuwahara filter: turns the 3D picture into flat dabs with soft edges, stronger in the distance, gentle on the player.
export function painter(renderer) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4) });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), u = { t: { value: rt.texture }, d: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, n: { value: T.noise }, who: U.who, near: { value: .1 }, far: { value: 300 }, amt: { value: 1 }, warm: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
    uniform sampler2D t,d,n; uniform vec2 px; uniform vec4 who; uniform float near,far,amt,warm; varying vec2 v;
    vec3 tone(vec3 c){ c=max(c,0.)*1.02; return pow(c/(1.+c*.16),vec3(1./2.2)); }
    void main(){
      float z=texture2D(d,v).x; float e=near*far/(far-z*(far-near)); vec2 asp=vec2(px.y/px.x,1.);
      float me=(1.-smoothstep(.12,.3,length((v-who.xy)*asp)))*step(abs(e-who.z),1.4);
      float r=mix(1.05,2.1,smoothstep(7.,40.,e)); r=mix(r,.42,me)*amt*max(1.,1./px.y/900.);
      vec2 w=(texture2D(n,v*asp*2.3).rg-.5)*px*7.*smoothstep(6.,22.,e); vec3 best=vec3(0.); float bs=1e9; float tw=0.; vec3 sum=vec3(0.);
      for(int k=0;k<4;k++){ vec2 s=vec2(k==0||k==2?1.:-1.,k<2?1.:-1.); vec3 m=vec3(0.),q=vec3(0.);
        for(int i=0;i<4;i++)for(int j=0;j<4;j++){ vec3 c=tone(texture2D(t,v+w+s*vec2(float(i),float(j))*r*px).rgb); m+=c; q+=c*c; }
        m/=16.; q=abs(q/16.-m*m); float sg=q.r+q.g+q.b; float wt=1./(1e-5+pow(sg*90.,3.5)); wt=min(wt,1e5); sum+=m*wt; tw+=wt; }
      vec3 c=sum/tw; float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.2); c=mix(c,c*vec3(.93,.95,1.13)+vec3(.012,.0,.035),(1.-smoothstep(.1,.5,l))*.75); c=mix(c,c*vec3(1.03,1.01,.95),smoothstep(.45,.95,l)*warm);
      c=mix(c,smoothstep(0.,1.,c),.22); c*=1.+(texture2D(n,v*asp*1.7).r-.5)*.09; vec2 q=v-.5; c*=1.-dot(q,q)*.34; gl_FragColor=vec4(c,1.); }` });
  const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { u, size(w, h) { rt.setSize(w, h); u.px.value.set(1 / w, 1 / h); }, draw(scene, camera) { u.near.value = camera.near; u.far.value = camera.far; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(sc, cam); } };
}
