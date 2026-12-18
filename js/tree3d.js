// 圣诞树留言墙 · 3D 树（Three.js r169，本地 vendor，无 CDN）
// 程序化生成：分层树冠 + 针叶簇 + 层次积雪 + 发光灯串 + 树顶 + 雪地礼物 + 飘雪 + 辉光
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { EffectComposer } from '../vendor/EffectComposer.js';
import { RenderPass } from '../vendor/RenderPass.js';
import { UnrealBloomPass } from '../vendor/UnrealBloomPass.js';
import { OutputPass } from '../vendor/OutputPass.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

// ---------------- 配置：结构 / 默认 / 预设（后端 worker.js 里有同样的校验表，改这里要同步改那边）----------------
export const SCHEMA = {
  shape: { style: ['e', ['classic', 'slim', 'round', 'spiral', 'lowpoly']], height: ['n', .6, 1.6], width: ['n', .5, 1.6], tiers: ['i', 3, 9], sharp: ['n', 0, 1], density: ['n', .2, 1], trunkW: ['n', .5, 2], trunkH: ['n', .5, 2], snow: ['n', 0, 1] },
  color: { needle: ['c'], needle2: ['c'], grad: ['b'], trunk: ['c'], snow: ['c'] },
  light: { on: ['b'], mode: ['e', ['warm', 'multi', 'mono', 'grad']], c1: ['c'], c2: ['c'], bright: ['n', 0, 2], blink: ['e', ['steady', 'breath', 'twinkle', 'chase', 'random']], density: ['n', .2, 1] },
  orn: { palette: ['e', ['classic', 'ice', 'pink', 'gold', 'neon', 'rainbow', 'custom']], c1: ['c'], c2: ['c'], density: ['n', 0, 1], size: ['n', .5, 1.6], mat: ['e', ['gloss', 'matte', 'metal', 'glass']], types: ['s', ['ball', 'star', 'candy', 'snowflake', 'bell', 'gift']] },
  top: { type: ['e', ['star', 'snowflake', 'halo', 'bow', 'moon', 'none']], color: ['c'], glow: ['n', 0, 2] },
  scene: { bg: ['e', ['night', 'aurora', 'forest', 'fireplace', 'solid']], bgColor: ['c'], snow: ['n', 0, 1], gifts: ['i', 0, 12], giftPalette: ['e', ['classic', 'ice', 'pink', 'gold', 'neon', 'rainbow']], yaw: ['i', -180, 180], pitch: ['i', -10, 40], zoom: ['n', .7, 1.4], spin: ['n', 0, 2] },
};
export const DEFAULT = {
  v: 1,
  shape: { style: 'classic', height: 1, width: 1, tiers: 5, sharp: .55, density: .75, trunkW: 1, trunkH: 1, snow: .55 },
  color: { needle: '#164a2c', needle2: '#3a9659', grad: true, trunk: '#6b4226', snow: '#f4f8ff' },
  light: { on: true, mode: 'warm', c1: '#ffd27a', c2: '#ff6b9a', bright: 1.1, blink: 'twinkle', density: .7 },
  orn: { palette: 'classic', c1: '#e5484d', c2: '#f5c451', density: .6, size: 1, mat: 'gloss', types: ['ball', 'star', 'candy', 'bell'] },
  top: { type: 'star', color: '#ffd34d', glow: 1.2 },
  scene: { bg: 'night', bgColor: '#16233a', snow: .6, gifts: 6, giftPalette: 'classic', yaw: 20, pitch: 12, zoom: 1, spin: .6 },
};
const clone = o => JSON.parse(JSON.stringify(o));
const merge = (base, over) => { const o = clone(base); for (const g in over || {}) if (o[g] && typeof o[g] === 'object' && !Array.isArray(o[g])) Object.assign(o[g], over[g]); return o; };
export const THEMES = {
  classic: { name: '经典', cfg: clone(DEFAULT) },
  frost: { name: '冰雪', cfg: merge(DEFAULT, { shape: { snow: .92, sharp: .6 }, color: { needle: '#9fd0e6', needle2: '#ffffff', grad: true, trunk: '#7d8896', snow: '#ffffff' }, light: { mode: 'mono', c1: '#bfe8ff', blink: 'breath', bright: 1.2 }, orn: { palette: 'ice', mat: 'glass', types: ['ball', 'snowflake', 'star'] }, top: { type: 'snowflake', color: '#dff4ff', glow: 1.4 }, scene: { bg: 'aurora', snow: .85, giftPalette: 'ice' } }) },
  pink: { name: '粉色梦幻', cfg: merge(DEFAULT, { shape: { style: 'round', height: .92, width: 1.25, tiers: 4, sharp: .2, snow: .4 }, color: { needle: '#f08cba', needle2: '#ffe0ee', grad: true, trunk: '#b97a8a', snow: '#fff4fa' }, light: { mode: 'grad', c1: '#ff9ad5', c2: '#fff0b3', blink: 'breath', bright: 1.1 }, orn: { palette: 'pink', mat: 'matte', types: ['ball', 'gift', 'candy', 'bell'] }, top: { type: 'bow', color: '#ff6fae', glow: .9 }, scene: { bg: 'solid', bgColor: '#3a1c3e', giftPalette: 'pink', snow: .5 } }) },
  gold: { name: '金色奢华', cfg: merge(DEFAULT, { shape: { style: 'slim', height: 1.3, width: .7, tiers: 7, sharp: .65, snow: .3 }, color: { needle: '#8a6420', needle2: '#f2d47e', grad: true, trunk: '#3d2414', snow: '#fff6dc' }, light: { mode: 'warm', blink: 'breath', bright: 1.35, density: .85 }, orn: { palette: 'gold', mat: 'metal', types: ['ball', 'star', 'bell'], density: .7 }, top: { type: 'halo', color: '#ffd76a', glow: 1.6 }, scene: { bg: 'fireplace', giftPalette: 'gold', snow: .35 } }) },
  neon: { name: '赛博霓虹', cfg: merge(DEFAULT, { shape: { style: 'lowpoly', tiers: 4, sharp: .85, snow: .2 }, color: { needle: '#0f9fd8', needle2: '#ff2bd6', grad: true, trunk: '#2a2f3a', snow: '#9ffcff' }, light: { mode: 'grad', c1: '#00f0ff', c2: '#ff2bd6', blink: 'chase', bright: 1.5, density: .8 }, orn: { palette: 'neon', mat: 'glass', types: ['star', 'snowflake', 'gift', 'ball'] }, top: { type: 'star', color: '#00f0ff', glow: 2 }, scene: { bg: 'solid', bgColor: '#070616', giftPalette: 'neon', snow: .3 } }) },
};
export const SHAPES = {
  classic: { name: '经典', s: { style: 'classic', height: 1, width: 1, tiers: 5, sharp: .55 } },
  slim: { name: '细高', s: { style: 'slim', height: 1.35, width: .62, tiers: 7, sharp: .65 } },
  round: { name: '圆胖', s: { style: 'round', height: .9, width: 1.3, tiers: 4, sharp: .2 } },
  spiral: { name: '螺旋', s: { style: 'spiral', height: 1.15, width: .95, tiers: 6, sharp: .5 } },
  lowpoly: { name: '极简几何', s: { style: 'lowpoly', height: 1, width: 1, tiers: 4, sharp: .85 } },
};
export const PALETTES = {
  classic: ['#d81e2c', '#f4c430', '#1e5bd8', '#eeeeee', '#2e9e4f'],
  ice: ['#bfe6ff', '#ffffff', '#7cc4ff', '#a9b8ff', '#d8f3ff'],
  pink: ['#ff8fc7', '#ffd1e8', '#ffffff', '#e7a6ff', '#ffb3a7'],
  gold: ['#f4c95d', '#d4a24c', '#fff1c1', '#b8860b', '#ffffff'],
  neon: ['#ff2bd6', '#00f0ff', '#7c4dff', '#39ff14', '#ffe600'],
  rainbow: ['#ff4d4d', '#ffa94d', '#ffe14d', '#5ee06e', '#4dc3ff', '#a77dff'],
};
// 校验 + 规整：不合法的值回落到默认（前端用；后端严格拒绝）
export function normalize(c) {
  const o = clone(DEFAULT);
  if (!c || typeof c !== 'object') return o;
  for (const g in SCHEMA) for (const k in SCHEMA[g]) {
    const v = c[g]?.[k], [t, a, b] = SCHEMA[g][k];
    if (v === undefined) continue;
    if (t === 'n' && typeof v === 'number' && isFinite(v)) o[g][k] = Math.min(b, Math.max(a, v));
    else if (t === 'i' && Number.isInteger(v)) o[g][k] = Math.min(b, Math.max(a, v));
    else if (t === 'b' && typeof v === 'boolean') o[g][k] = v;
    else if (t === 'c' && typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) o[g][k] = v.toLowerCase();
    else if (t === 'e' && a.includes(v)) o[g][k] = v;
    else if (t === 's' && Array.isArray(v)) { const s = a.filter(x => v.includes(x)); if (s.length) o[g][k] = s; }
  }
  return o;
}
export function randomize() {
  const R = Math.random, pick = a => a[Math.floor(R() * a.length)], hsl = (h, s, l) => '#' + new THREE.Color().setHSL(h, s, l).getHexString();
  const c = clone(pick(Object.values(THEMES)).cfg), h = R();
  Object.assign(c.shape, pick(Object.values(SHAPES)).s, { density: .5 + R() * .5, snow: R(), trunkW: .7 + R() * .8, trunkH: .7 + R() * .8 });
  c.shape.height = +(c.shape.height * (.9 + R() * .2)).toFixed(2); c.shape.width = +(c.shape.width * (.9 + R() * .2)).toFixed(2);
  if (R() < .6) Object.assign(c.color, { needle: hsl(h, .45 + R() * .4, .22 + R() * .25), needle2: hsl((h + .04 + R() * .12) % 1, .5, .5 + R() * .3), grad: R() < .8 });
  Object.assign(c.light, { mode: pick(SCHEMA.light.mode[1]), c1: hsl(R(), .9, .65), c2: hsl(R(), .9, .65), blink: pick(SCHEMA.light.blink[1]), bright: .8 + R() * .8, density: .4 + R() * .6 });
  const ts = SCHEMA.orn.types[1].filter(() => R() < .55);
  Object.assign(c.orn, { palette: pick(SCHEMA.orn.palette[1].slice(0, 6)), mat: pick(SCHEMA.orn.mat[1]), types: ts.length ? ts : ['ball'], density: .3 + R() * .7, size: .8 + R() * .5 });
  Object.assign(c.top, { type: pick(['star', 'star', 'snowflake', 'halo', 'bow', 'moon']), color: hsl(R(), .8, .7), glow: .6 + R() * 1.4 });
  Object.assign(c.scene, { bg: pick(SCHEMA.scene.bg[1]), bgColor: hsl(R(), .5, .12), snow: R(), gifts: Math.floor(R() * 13), giftPalette: pick(SCHEMA.scene.giftPalette[1]) });
  for (const g of ['shape', 'light', 'orn', 'top', 'scene']) for (const k in c[g]) if (typeof c[g][k] === 'number' && SCHEMA[g][k][0] === 'n') c[g][k] = +c[g][k].toFixed(2);
  return normalize(c);
}

// ---------------- 能力检测 ----------------
export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
function detectTier(gl) {
  const f = localStorage.getItem('xt_q'); if (f === 'high' || f === 'low') return f;
  let r = '';
  try { const d = gl.getExtension('WEBGL_debug_renderer_info'); r = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; } catch { }
  if (/swiftshader|llvmpipe|software|mali-4|mali-t[67]|adreno \(tm\) [2-4]\d\d|powervr sgx/i.test(r)) return 'low';
  if ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return 'low';
  return 'high';
}

// ---------------- 小工具 ----------------
const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const lerp = (a, b, t) => a + (b - a) * t;
const C = v => new THREE.Color(v);
function mergeGeo(list) { // 合并若干几何体（非索引），保留 position/normal
  const parts = list.map(g => { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.normal) n.computeVertexNormals(); return n; });
  let cnt = 0; parts.forEach(p => cnt += p.attributes.position.count);
  const pos = new Float32Array(cnt * 3), nor = new Float32Array(cnt * 3); let o = 0;
  parts.forEach(p => { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const glowTex = (() => { let t; return () => t || (t = canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.75)'); g.addColorStop(.45, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); })); })();

// ---------------- 形状模型：外轮廓 env(u) ----------------
function shapeModel(s) {
  const H = 3.1 * s.height, Rb = 1.2 * s.width, trunkH = .55 * s.trunkH, y0 = trunkH * .72, N = s.tiers, st = s.style;
  const prof = u => st === 'round' ? Math.pow(Math.max(0, 1 - u), .62) * (.9 + .1 * (1 - u)) : st === 'slim' ? Math.pow(Math.max(0, 1 - u), .85) : Math.max(0, 1 - u);
  const tiers = [];
  for (let k = 0; k < N; k++) {
    const uB = k / N * .88, uT = k === N - 1 ? 1 : Math.min(1, uB + (1 / N) * (1.55 + .6 * s.sharp));
    const R = Rb * prof(uB) * (k === 0 ? 1 : 1.02), r = k === N - 1 ? 0 : Rb * prof(uT) * (.78 - .55 * s.sharp);
    tiers.push({ k, uB, uT, R, r, yb: y0 + uB * H, yt: y0 + uT * H });
  }
  const tierRad = (t, v) => lerp(t.R, t.r, v) + t.R * .06 * Math.sin(Math.PI * v) * (1 - s.sharp * 1.6);
  const env = u => {
    if (st === 'spiral') return Rb * .95 * Math.max(0, 1 - u);
    let m = 0; for (const t of tiers) if (u >= t.uB && u <= t.uT) m = Math.max(m, tierRad(t, (u - t.uB) / (t.uT - t.uB)));
    return m;
  };
  return { H, Rb, trunkH, y0, top: y0 + H, tiers, tierRad, env, style: st, N };
}

// ---------------- 背景 ----------------
function bgColors(sc) {
  switch (sc.bg) {
    case 'aurora': return ['#0d2340', '#07142a', '#030812'];
    case 'forest': return ['#2b4566', '#142438', '#0a121e'];
    case 'fireplace': return ['#5a2c16', '#2a130a', '#120804'];
    case 'solid': { const c = C(sc.bgColor), a = c.clone().offsetHSL(0, 0, .06), b = c.clone().offsetHSL(0, 0, -.05); return ['#' + a.getHexString(), '#' + c.getHexString(), '#' + b.getHexString()]; }
    default: return ['#21466f', '#0d1d33', '#050b16'];
  }
}
function makeBg(sc) {
  const [c1, c2, c3] = bgColors(sc);
  return canvasTex(512, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, c1); g.addColorStop(.6, c2); g.addColorStop(1, c3); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = rng(7);
    if (sc.bg !== 'fireplace' && sc.bg !== 'solid') for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(255,255,255,${.2 + r() * .7})`; x.beginPath(); x.arc(r() * w, r() * h * .7, r() * 1.6 + .3, 0, TAU); x.fill(); }
    if (sc.bg === 'aurora') {
      x.globalCompositeOperation = 'lighter';
      [['rgba(80,255,170,', 260, 0], ['rgba(120,140,255,', 330, 2], ['rgba(60,220,255,', 200, 4]].forEach(([col, y, ph]) => {
        for (let k = 0; k < 26; k++) { x.strokeStyle = col + (.026 - k * .0009) + ')'; x.lineWidth = 6 + k * 5; x.beginPath(); for (let i = 0; i <= 40; i++) { const px = i / 40 * w, py = y + Math.sin(i / 40 * 5 + ph) * 60 + Math.sin(i / 40 * 13 + ph) * 18; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
      });
      x.globalCompositeOperation = 'source-over';
    }
    if (sc.bg === 'forest') {
      x.fillStyle = 'rgba(255,250,230,.9)'; x.shadowColor = 'rgba(255,240,200,.8)'; x.shadowBlur = 40; x.beginPath(); x.arc(390, 170, 34, 0, TAU); x.fill(); x.shadowBlur = 0;
      [['#1b2c44', 640, 70], ['#132236', 700, 95], ['#0c1726', 760, 120]].forEach(([col, base, sz]) => {
        x.fillStyle = col; for (let px = -40; px < w + 60; px += sz * (.55 + r() * .35)) { const th = sz * (1.6 + r() * 1.2); x.beginPath(); x.moveTo(px, base - th); x.lineTo(px + sz * .42, base); x.lineTo(px - sz * .42, base); x.fill(); }
        x.fillRect(0, base - 2, w, h - base + 2);
      });
    }
    if (sc.bg === 'fireplace') {
      const f = x.createRadialGradient(w * .5, h * 1.05, 10, w * .5, h * 1.05, h * .8); f.addColorStop(0, 'rgba(255,150,60,.55)'); f.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = f; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const rr = 8 + r() * 26; const b = x.createRadialGradient(0, 0, 0, 0, 0, rr); b.addColorStop(0, 'rgba(255,200,120,.35)'); b.addColorStop(1, 'rgba(255,200,120,0)'); x.save(); x.translate(r() * w, r() * h * .75); x.fillStyle = b; x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.fill(); x.restore(); }
    }
    if (sc.bg === 'solid') { const v = x.createRadialGradient(w / 2, h * .45, 50, w / 2, h * .45, h * .75); v.addColorStop(0, 'rgba(255,255,255,.07)'); v.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = v; x.fillRect(0, 0, w, h); }
  });
}

// ---------------- 几何体库 ----------------
function starShape(o, i, n = 5) { const s = new THREE.Shape(); for (let k = 0; k <= n * 2; k++) { const r = k % 2 ? i : o, a = Math.PI / 2 + k * Math.PI / n; k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return s; }
function heartShape() { const s = new THREE.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-.2, -.6, -1, -.2, -1, .3); s.bezierCurveTo(-1, .8, -.4, 1, 0, .55); s.bezierCurveTo(.4, 1, 1, .8, 1, .3); s.bezierCurveTo(1, -.2, .2, -.6, 0, -.9); return s; }
function flakeGeo(L = 1, t = .09) {
  const parts = [];
  for (let k = 0; k < 3; k++) { const b = new THREE.BoxGeometry(L * 2, t, t * .7); b.rotateZ(k * Math.PI / 3); parts.push(b); }
  for (let k = 0; k < 6; k++) for (const d of [.55]) { for (const sg of [-1, 1]) { const b = new THREE.BoxGeometry(L * .42, t * .8, t * .6); b.translate(L * .21, 0, 0); b.rotateZ(sg * .8); b.translate(L * d, 0, 0); b.rotateZ(k * Math.PI / 3); parts.push(b); } }
  return mergeGeo(parts);
}
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const ext = (sh, d) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: d * .35, bevelSize: d * .3, bevelSegments: 2, curveSegments: 10 }); g.center(); return g; };
  const bellPts = [[0, 1.05], [.18, 1.02], [.34, .85], [.42, .45], [.5, .05], [.75, -.32], [.8, -.42], [.6, -.4], [0, -.38]].map(([a, b]) => new THREE.Vector2(a, b));
  const bell = mergeGeo([new THREE.LatheGeometry(bellPts, 16), new THREE.SphereGeometry(.2, 10, 8).translate(0, -.48, 0)]);
  const hook = new THREE.CurvePath(); hook.add(new THREE.LineCurve3(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, .45, 0)));
  hook.add(new THREE.CubicBezierCurve3(new THREE.Vector3(0, .45, 0), new THREE.Vector3(0, 1.05, 0), new THREE.Vector3(.62, 1.05, 0), new THREE.Vector3(.62, .55, 0)));
  const candy = new THREE.TubeGeometry(hook, 40, .16, 8, false);
  GEO = {
    ball: new THREE.SphereGeometry(1, 20, 14),
    cap: new THREE.CylinderGeometry(.28, .3, .3, 10).translate(0, 1.02, 0),
    star: ext(starShape(1, .45), .3),
    heart: ext(heartShape(), .35),
    snowflake: flakeGeo(1, .14),
    bell, candy,
    gift: new THREE.BoxGeometry(1.5, 1.4, 1.5),
    ribbon: mergeGeo([new THREE.BoxGeometry(1.56, 1.44, .3), new THREE.BoxGeometry(.3, 1.44, 1.56)]),
    tuft: new THREE.ConeGeometry(.5, 1, 5, 1).translate(0, .5, 0),
    tetra: new THREE.TetrahedronGeometry(1, 0),
    blob: new THREE.IcosahedronGeometry(1, 1),
  };
  return GEO;
}
let STRIPE = null;
const stripeTex = () => STRIPE || (STRIPE = (() => { const t = canvasTex(64, 64, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#d81e2c'; for (let i = -64; i < 128; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 10, 0); x.lineTo(i + 10 + 64, 64); x.lineTo(i + 64, 64); x.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1); return t; })());
const EMO = { sock: '🧦', deer: '🦌', santa: '🎅' }, EMO_T = {};
const emoTex = k => EMO_T[k] || (EMO_T[k] = canvasTex(128, 128, (x) => { x.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(EMO[k], 64, 70); }));
const BALL = ['#e5484d', '#f5c451', '#4aa8ff', '#c86bff', '#ff8fb1', '#41d18a', '#ff9f43']; // 与 2D 版同色
const MSG_COL = { star: '#ffd34d', bell: '#f5c451', gift: '#e5484d', candy: '#ffffff', snow: '#e8f6ff', heart: '#ff4d6d' };

function ornMaterial(mat, low) {
  if (mat === 'matte') return new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0 });
  if (mat === 'metal') return new THREE.MeshStandardMaterial({ roughness: .22, metalness: 1, envMapIntensity: 1.5 });
  if (mat === 'glass') return low ? new THREE.MeshStandardMaterial({ roughness: .05, metalness: .1, transparent: true, opacity: .6, envMapIntensity: 1.8 })
    : new THREE.MeshPhysicalMaterial({ roughness: .04, metalness: 0, transparent: true, opacity: .5, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 2, iridescence: .6, iridescenceIOR: 1.3 });
  return low ? new THREE.MeshStandardMaterial({ roughness: .2, metalness: .25, envMapIntensity: 1.2 }) : new THREE.MeshPhysicalMaterial({ roughness: .16, metalness: .15, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.3 });
}

// ---------------- 着色器：灯（加法混合发光点）、飘雪、祝福光晕 ----------------
const LIGHT_VS = `attribute vec3 acol;attribute float phase;attribute float idx;uniform float time,size,bright,mode,scale;varying vec3 vC;varying float vI;
float h1(float n){return fract(sin(n)*43758.5453);}
void main(){float k=1.;
 if(mode>.5&&mode<1.5)k=.5+.5*sin(time*1.6);
 else if(mode>1.5&&mode<2.5)k=.3+.7*(.5+.5*sin(time*(2.+phase*2.)+phase*6.283));
 else if(mode>2.5&&mode<3.5)k=.12+.88*pow(.5+.5*sin(idx*.55-time*5.),4.);
 else if(mode>3.5){float hh=h1(floor(time*2.2+phase*7.)+phase*13.);k=hh>.45?1.:.1;}
 vI=k*bright;vC=acol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
 gl_PointSize=max(2.,size*scale*(.55+.6*k)*(.7+.3*bright)/-mv.z);}`;
const LIGHT_FS = `varying vec3 vC;varying float vI;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;if(d>1.)discard;
 float core=smoothstep(.34,0.,d);float glow=pow(1.-d,2.4)*.6;vec3 col=vC*(glow+core*2.2)*vI+vec3(core*core*1.2)*vI;gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const SNOW_VS = `attribute float speed;attribute float phase;uniform float time,scale,size,top;varying float vA;
void main(){vec3 p=position;p.y=mod(p.y-time*speed,top)-.3;p.x+=sin(time*.6+phase*6.)*.25;p.z+=cos(time*.5+phase*8.)*.25;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=max(1.,size*scale*(.5+phase*.9)/-mv.z);vA=.55+.45*phase;}`;
const SNOW_FS = `varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vec3(1.),vA*smoothstep(1.,.2,d));
 #include <colorspace_fragment>
}`;
const HALO_VS = `attribute vec3 acol;attribute float phase;uniform float time,scale,size;varying vec3 vC;varying float vK;
void main(){vK=.55+.45*sin(time*2.2+phase*6.283);vC=acol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*scale*(.85+.25*vK)/-mv.z;}`;
const HALO_FS = `varying vec3 vC;varying float vK;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float ring=smoothstep(.62,.78,d)*smoothstep(1.,.84,d);float g=pow(1.-d,3.)*.35;gl_FragColor=vec4(vC*(ring*.55+g)*vK,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const BLINK = { steady: 0, breath: 1, twinkle: 2, chase: 3, random: 4 };

// ======================================================================
export async function create(container, opts = {}) {
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches || !!opts.still;
  const canvas = document.createElement('canvas');
  canvas.className = 't3c'; canvas.setAttribute('aria-label', '3D 圣诞树，拖动旋转，双指缩放，双击复位'); canvas.setAttribute('role', 'img');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
  const gl = renderer.getContext(); if (!gl) throw new Error('no webgl');
  let tier = opts.quality || detectTier(gl);
  const maxPR = tier === 'low' ? 1.25 : 2;
  let pr = Math.min(devicePixelRatio || 1, maxPR);
  renderer.setPixelRatio(pr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), .04).texture; pmrem.dispose();
  scene.environment = envTex; if ('environmentIntensity' in scene) scene.environmentIntensity = .55;

  const hemi = new THREE.HemisphereLight('#9fb8ff', '#2a3348', .75); scene.add(hemi);
  const dir = new THREE.DirectionalLight('#e4ecff', 1.15); dir.position.set(3, 6, 5); scene.add(dir);
  const rim = new THREE.DirectionalLight('#8fb6ff', .6); rim.position.set(-4, 3, -4); scene.add(rim);
  const warm = new THREE.PointLight('#ffcf80', 0, 7, 1.4); scene.add(warm);
  const topL = new THREE.PointLight('#ffd34d', 0, 2.6, 1.8); scene.add(topL);

  let composer = null, bloom = null;
  function setupComposer() {
    if (composer || tier === 'low') return;
    try {
      composer = new EffectComposer(renderer); composer.setPixelRatio(pr);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .85, .5, 1.45); composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (e) { composer = null; bloom = null; }
  }
  setupComposer();

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false; controls.rotateSpeed = .7; controls.zoomSpeed = .8;
  controls.minPolarAngle = Math.PI / 2 - .8; controls.maxPolarAngle = Math.PI / 2 + .2;
  if (opts.interactive === false) controls.enabled = false;
  // 页内的树：竖向滑动交给页面滚动（否则手机上手指落在树上就滚不动页面），横向拖动仍旋转
  if (opts.scrollY) { canvas.style.touchAction = 'pan-y'; canvas.dataset.pany = '1'; }

  let cfg = normalize(opts.cfg), M = null, messages = [], scale = 1, W = 1, Hh = 1, baseDist = 6;
  const root = new THREE.Group(); scene.add(root);
  const parts = { tree: new THREE.Group(), lights: new THREE.Group(), orns: new THREE.Group(), msgs: new THREE.Group(), top: new THREE.Group(), ground: new THREE.Group(), snow: new THREE.Group() };
  Object.values(parts).forEach(g => root.add(g));
  const uniforms = { time: { value: 0 }, scale: { value: 1 } };
  const lightU = { ...uniforms, size: { value: .16 }, bright: { value: 1 }, mode: { value: 2 } };
  let topSpin = null, msgItems = [], msgMeshes = {}, haloGeo = null, snowMat = null, autoRotate = opts.autoRotate ?? (localStorage.getItem('xt_spin') !== 'off');
  const dirty = { v: true };

  function clear(g) { g.traverse(o => { if (o.geometry && !Object.values(GEO || {}).includes(o.geometry)) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && m.map !== STRIPE && !Object.values(EMO_T).includes(m.map) && m.map !== glowTex()) m.map.dispose(); m.alphaMap?.dispose(); m.dispose(); }); } }); g.clear(); }

  // ---- 树冠 ----
  function buildTree() {
    clear(parts.tree);
    const s = cfg.shape, col = cfg.color, r = rng(1234 + s.tiers * 7 + Math.round(s.sharp * 100)), G = geos();
    const nA = C(col.needle), nB = col.grad ? C(col.needle2) : C(col.needle).offsetHSL(0, 0, .06), snowC = C(col.snow), tmp = new THREE.Color();
    const needleAt = (u, j) => tmp.copy(nA).lerp(nB, Math.min(1, Math.max(0, u))).offsetHSL((j - .5) * .02, 0, (j - .5) * .08);
    // 树干
    const tH = M.y0 + .35, tr = new THREE.Mesh(new THREE.CylinderGeometry(.11 * s.trunkW, .17 * s.trunkW, tH, 14, 3), new THREE.MeshStandardMaterial({ color: col.trunk, roughness: .95 }));
    tr.position.y = tH / 2; parts.tree.add(tr);
    const low = M.style === 'lowpoly', spiral = M.style === 'spiral';
    const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: low ? .6 : .85, metalness: low ? .1 : .02, flatShading: low, side: THREE.DoubleSide, envMapIntensity: low ? .8 : .35 });
    if (spiral) {
      // 螺旋：细芯 + 沿螺旋带的针叶簇 + 花环
      const core = new THREE.Mesh(new THREE.ConeGeometry(M.Rb * .11, M.H, 12, 1, true), new THREE.MeshStandardMaterial({ color: tmp.copy(C(col.trunk)).lerp(nA, .3).multiplyScalar(.7), roughness: .9 }));
      core.position.y = M.y0 + M.H / 2; parts.tree.add(core);
    } else {
      const seg = low ? 7 : (tier === 'low' ? 28 : 44);
      for (const t of M.tiers) {
        const hk = t.yt - t.yb, pts = [new THREE.Vector2(t.R * .12, t.yb + hk * .12), new THREE.Vector2(t.R * .7, t.yb + hk * .03), new THREE.Vector2(t.R, t.yb - .03)];
        const m = low ? 2 : 8;
        for (let j = 1; j <= m; j++) { const v = j / m; pts.push(new THREE.Vector2(Math.max(.001, M.tierRad(t, v)), t.yb + v * hk)); }
        if (t.k < M.N - 1) pts.push(new THREE.Vector2(.001, t.yt + .001));
        const g = new THREE.LatheGeometry(pts, seg); if (low) g.rotateY(t.k * .7);
        const p = g.attributes.position, cols = new Float32Array(p.count * 3), nS = Math.round(7 + t.R * 5);
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const rad = Math.hypot(x, z), th = Math.atan2(z, x);
          const f = Math.max(0, 1 - (y - t.yb) / (hk * .4)), under = rad < t.R * .75 && y < t.yb + hk * .15;
          if (!low && rad > .01) {
            const sc = 1 + f * .075 * Math.sin(th * nS + t.k * 1.7) + .025 * Math.sin(th * 5 + y * 7) * Math.sin(th * 3.1 + y * 3);
            x *= sc; z *= sc; y -= f * .06 * (.5 + .5 * Math.sin(th * nS + t.k * 1.7));
            p.setXYZ(i, x, y, z);
          }
          const u = (y - M.y0) / M.H, j = .5 + .5 * Math.sin(th * 13.7 + y * 21.3) * Math.cos(th * 7.1 - y * 9);
          needleAt(u, j); if (under) tmp.multiplyScalar(.45);
          const dust = !under && f > .25 && f < .95 && Math.sin(th * nS + t.k * 1.7) > .2 && j > 1 - s.snow * .9;
          if (dust) tmp.lerp(snowC, .55 + .35 * s.snow);
          cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
        parts.tree.add(new THREE.Mesh(g, foliageMat));
      }
    }
    // 针叶簇
    const q = tier === 'low' ? .45 : 1;
    const nTuft = Math.round((spiral ? 4200 : low ? 260 : 3400) * s.density * q);
    if (nTuft > 0) {
      const im = new THREE.InstancedMesh(low ? G.tetra : G.tuft, new THREE.MeshStandardMaterial({ roughness: low ? .5 : .8, flatShading: low, envMapIntensity: .4 }), nTuft);
      const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
      const tierW = M.tiers.map(t => t.R * (t.yt - t.yb)), tw = tierW.reduce((a, b) => a + b, 0);
      const turns = M.N * .8 + 1.5;
      for (let i = 0; i < nTuft; i++) {
        let x, y, z, th, rad, u, scl;
        if (spiral) {
          const sp = Math.pow(r(), .85); th = sp * turns * TAU + (r() - .5) * .9; u = Math.min(.99, sp + (r() - .5) * .03);
          rad = M.env(u) * (.55 + .45 * Math.sqrt(r())); y = M.y0 + u * M.H + (r() - .5) * .08; scl = (.16 + .2 * M.env(u) / M.Rb) * (.7 + .6 * r());
        } else {
          let w = r() * tw, k = 0; while (k < tierW.length - 1 && w > tierW[k]) { w -= tierW[k]; k++; }
          const t = M.tiers[k], v = Math.pow(r(), .75); th = r() * TAU; rad = M.tierRad(t, v) * (low ? 1.0 : .93); y = t.yb + v * (t.yt - t.yb) - (1 - v) * .03; u = (y - M.y0) / M.H;
          scl = (.15 + .2 * t.R / M.Rb) * (.7 + .6 * r()) * (1 - v * .4);
        }
        x = Math.cos(th) * rad; z = Math.sin(th) * rad;
        d.set(Math.cos(th), -.3 + (r() - .5) * .5 + (spiral ? .2 : 0), Math.sin(th)).normalize();
        o.position.set(x, y, z); o.quaternion.setFromUnitVectors(up, d);
        if (low) { o.scale.setScalar(scl * .35); o.rotation.set(r() * 3, r() * 3, r() * 3); } else o.scale.set(scl * .2, scl * .78, scl * .2);
        o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        needleAt(u, r()); tmp.offsetHSL(0, 0, .04); im.setColorAt(i, tmp);
      }
      parts.tree.add(im);
    }
    // 积雪：每层边缘一圈 + 表面零散雪团
    if (s.snow > .01) {
      const blobs = [], rr2 = rng(99);
      if (spiral) {
        const turns = M.N * .8 + 1.5, n = Math.round(420 * s.snow * q);
        for (let i = 0; i < n; i++) { const sp = rr2(), th = sp * turns * TAU + (rr2() - .5) * .6, u = sp, rad = M.env(u) * (.6 + .4 * rr2()); blobs.push([Math.cos(th) * rad, M.y0 + u * M.H + .06, Math.sin(th) * rad, .05 + .06 * rr2()]); }
      } else {
        for (const t of M.tiers) {
          const n = Math.round(t.R * 30 * (.3 + s.snow) * (tier === 'low' ? .6 : 1)), nS = Math.round(7 + t.R * 5);
          for (let i = 0; i < n; i++) {
            const th = i / n * TAU + rr2() * .1, wav = Math.sin(th * nS + t.k * 1.7), rad = t.R * (.9 + .075 * wav), y = t.yb - .03 - .06 * (.5 + .5 * wav) + .05;
            if (rr2() > .35 + s.snow * .65) continue;
            blobs.push([Math.cos(th) * rad, y, Math.sin(th) * rad, (.045 + .05 * rr2()) * (.6 + .6 * s.snow) * (t.R / M.Rb * .5 + .6)]);
          }
          const ns = Math.round(70 * t.R * s.snow * q);
          for (let i = 0; i < ns; i++) { const v = .08 + rr2() * .55, th = rr2() * TAU, rad = M.tierRad(t, v) * .97; blobs.push([Math.cos(th) * rad, t.yb + v * (t.yt - t.yb) + .03, Math.sin(th) * rad, .035 + .04 * rr2()]); }
        }
      }
      if (blobs.length) {
        const im = new THREE.InstancedMesh(G.blob, new THREE.MeshStandardMaterial({ color: C(col.snow).multiplyScalar(.8), roughness: .95 }), blobs.length), o = new THREE.Object3D();
        blobs.forEach(([x, y, z, sz], i) => { o.position.set(x, y, z); o.scale.set(sz * 1.35, sz * .5, sz * 1.35); o.rotation.y = x * 3; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
        parts.tree.add(im);
      }
    }
  }

  // ---- 灯串 ----
  function lightColor(u, i, rr) {
    const L = cfg.light;
    if (L.mode === 'multi') return C(['#ff4d4d', '#ffd84d', '#4dd2ff', '#7dff7a', '#ff7ae0', '#ffa040'][i % 6]);
    if (L.mode === 'mono') return C(L.c1);
    if (L.mode === 'grad') return C(L.c1).lerp(C(L.c2), u);
    return C('#ffd59a').offsetHSL((rr - .5) * .03, 0, (rr - .5) * .06);
  }
  function buildLights() {
    clear(parts.lights); const L = cfg.light;
    warm.intensity = 0;
    if (!L.on) return;
    const q = tier === 'low' ? .6 : 1, N = Math.max(24, Math.round(L.density * 280 * q)), rr = rng(42);
    const spiral = M.style === 'spiral', turns = spiral ? M.N * .8 + 1.5 : 4.5 + L.density * 3.5;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), ph = new Float32Array(N), idx = new Float32Array(N), wire = [];
    const at = sp => { const u = .03 + .93 * sp, th = sp * turns * TAU + (spiral ? .3 : 0), rad = M.env(u) * (spiral ? .98 : 1.0) + .03; return [Math.cos(th) * rad, M.y0 + u * M.H - (spiral ? 0 : .02), Math.sin(th) * rad, u]; };
    for (let i = 0; i < N; i++) { const [x, y, z, u] = at(i / (N - 1)); pos.set([x, y, z], i * 3); const c = lightColor(u, i, rr()); col.set([c.r, c.g, c.b], i * 3); ph[i] = rr(); idx[i] = i; }
    for (let i = 0; i <= 500; i++) { const [x, y, z] = at(i / 500); wire.push(x, y - .015, z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('acol', new THREE.BufferAttribute(col, 3)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1)); g.setAttribute('idx', new THREE.BufferAttribute(idx, 1));
    lightU.bright.value = L.bright; lightU.mode.value = REDUCED ? 0 : BLINK[L.blink]; lightU.size.value = .2;
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: lightU, vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.renderOrder = 5; parts.lights.add(pts);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    parts.lights.add(new THREE.Line(wg, new THREE.LineBasicMaterial({ color: '#1b2a1c', transparent: true, opacity: .55 })));
    // 灯光照亮树冠
    const avg = new THREE.Color(0, 0, 0); for (let i = 0; i < N; i++) avg.r += col[i * 3] / N, avg.g += col[i * 3 + 1] / N, avg.b += col[i * 3 + 2] / N;
    warm.color.copy(avg).multiplyScalar(1 / Math.max(.001, Math.max(avg.r, avg.g, avg.b))); warm.intensity = 1.3 * L.bright; warm.position.set(0, M.y0 + M.H * .38, M.Rb * 1.6);
  }

  // ---- 装饰挂件 ----
  function placeOnTree(u, th, size) { const rad = M.env(u) * (M.style === 'spiral' ? .95 : 1) + size * .55; return new THREE.Vector3(Math.cos(th) * rad, M.y0 + u * M.H - size * .3, Math.sin(th) * rad); }
  function orientFor(type, o, th, rr) {
    if (type === 'star' || type === 'snowflake' || type === 'heart') { o.rotation.set(0, -th + Math.PI / 2, (rr() - .5) * .5); }
    else if (type === 'candy') { o.rotation.set(0, -th + Math.PI / 2 + Math.PI / 2 * (rr() < .5 ? 1 : -1), (rr() - .5) * .3); }
    else if (type === 'gift') o.rotation.set(0, rr() * TAU, 0);
    else o.rotation.set(0, rr() * TAU, 0);
  }
  const TYPE_SCALE = { ball: 1, star: 1.15, candy: 1.05, snowflake: 1.05, bell: 1.05, gift: .62, heart: 1 };
  function buildOrns() {
    clear(parts.orns); const O = cfg.orn; if (O.density <= .01) return;
    const q = tier === 'low' ? .6 : 1, N = Math.round(O.density * 110 * q * (M.Rb / 1.2) * (M.H / 3.1) ** .5), rr = rng(777), G = geos();
    const pal = O.palette === 'custom' ? [O.c1, O.c2] : PALETTES[O.palette], mat = ornMaterial(O.mat, tier === 'low');
    const by = {}; O.types.forEach(t => by[t] = []);
    for (let i = 0; i < N; i++) { const t = O.types[i % O.types.length]; by[t].push({ u: .05 + .85 * Math.pow(rr(), .9), th: rr() * TAU, c: pal[Math.floor(rr() * pal.length)] }); }
    const sz = .062 * O.size, o = new THREE.Object3D(), tmp = new THREE.Color();
    for (const t in by) {
      const list = by[t]; if (!list.length) continue;
      const m = t === 'candy' ? new THREE.MeshPhysicalMaterial({ map: stripeTex(), roughness: .25, clearcoat: tier === 'low' ? 0 : 1 }) : mat;
      const im = new THREE.InstancedMesh(G[t], m, list.length), rib = t === 'gift' ? new THREE.InstancedMesh(G.ribbon, new THREE.MeshStandardMaterial({ color: '#ffe08a', metalness: .6, roughness: .3 }), list.length) : null;
      const cap = t === 'ball' ? new THREE.InstancedMesh(G.cap, new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: .3 }), list.length) : null;
      list.forEach((it, i) => {
        const s = sz * TYPE_SCALE[t] * (.8 + rr() * .4); o.position.copy(placeOnTree(it.u, it.th, s)); orientFor(t, o, it.th, rr); o.scale.setScalar(s); o.updateMatrix();
        im.setMatrixAt(i, o.matrix); im.setColorAt(i, t === 'candy' ? tmp.set('#ffffff') : tmp.set(it.c)); rib?.setMatrixAt(i, o.matrix); cap?.setMatrixAt(i, o.matrix);
      });
      parts.orns.add(im); if (rib) parts.orns.add(rib); if (cap) parts.orns.add(cap);
    }
  }

  // ---- 收到的祝福（可点击）----
  function msgType(m) { return { ball: 'ball', star: 'star', bell: 'bell', gift: 'gift', candy: 'candy', snow: 'snowflake', heart: 'heart' }[m.orn] || (EMO[m.orn] ? 'emo' : 'star'); }
  function msgPlace(m) { const r = rng(hashStr(m.id)), u = .07 + .8 * r(), th = r() * TAU; return { u, th }; }
  function buildMsgs() {
    clear(parts.msgs); msgItems = []; msgMeshes = {};
    const G = geos(), sz = .085, by = {};
    messages.forEach(m => { const t = msgType(m); (by[t] = by[t] || []).push(m); });
    const mat = new THREE.MeshPhysicalMaterial({ roughness: .18, metalness: .2, clearcoat: tier === 'low' ? 0 : 1, envMapIntensity: 1.3, emissive: '#000' });
    const tmp = new THREE.Color(), o = new THREE.Object3D(), rr = rng(5);
    const hp = [], hc = [], hph = [];
    for (const t in by) {
      const list = by[t];
      if (t === 'emo') {
        list.forEach(m => { const { u, th } = msgPlace(m), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoTex(m.orn), transparent: true, depthWrite: false })); const s = sz * 2.4; sp.position.copy(placeOnTree(u, th, s * .4)); sp.scale.setScalar(s); parts.msgs.add(sp); msgItems.push({ m, pos: sp.position.clone(), th, obj: sp, base: sp.position.clone() }); });
        continue;
      }
      const im = new THREE.InstancedMesh(G[t], t === 'candy' ? new THREE.MeshPhysicalMaterial({ map: stripeTex(), roughness: .25 }) : mat, Math.max(list.length, 1));
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const rib = t === 'gift' ? new THREE.InstancedMesh(G.ribbon, new THREE.MeshStandardMaterial({ color: '#ffe08a', metalness: .6, roughness: .3 }), list.length) : null;
      const cap = t === 'ball' ? new THREE.InstancedMesh(G.cap, new THREE.MeshStandardMaterial({ color: '#e8c76a', metalness: 1, roughness: .25 }), list.length) : null;
      list.forEach((m, i) => {
        const { u, th } = msgPlace(m), s = sz * TYPE_SCALE[t]; o.position.copy(placeOnTree(u, th, s)); orientFor(t, o, th, rr); o.scale.setScalar(s); o.updateMatrix();
        im.setMatrixAt(i, o.matrix); rib?.setMatrixAt(i, o.matrix); cap?.setMatrixAt(i, o.matrix);
        im.setColorAt(i, tmp.set(t === 'ball' ? BALL[hashStr(m.id) % BALL.length] : MSG_COL[m.orn] || '#ffd34d'));
        msgItems.push({ m, pos: o.position.clone(), th, im, rib, cap, i, rot: o.rotation.clone(), s, base: o.position.clone() });
      });
      im.count = list.length; parts.msgs.add(im); if (rib) parts.msgs.add(rib); if (cap) parts.msgs.add(cap);
    }
    msgItems.forEach(it => { hp.push(it.pos.x, it.pos.y, it.pos.z); const c = it.m.mine ? C('#7cffb2') : C('#fff1b8'); hc.push(c.r, c.g, c.b); hph.push(rr()); });
    if (msgItems.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); g.setAttribute('acol', new THREE.Float32BufferAttribute(hc, 3)); g.setAttribute('phase', new THREE.Float32BufferAttribute(hph, 1));
      const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, size: { value: .3 } }, vertexShader: HALO_VS, fragmentShader: HALO_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      p.renderOrder = 6; parts.msgs.add(p); haloGeo = g;
    }
    dirty.v = true;
  }
  function swayMsgs(t) {
    const o = new THREE.Object3D(), touched = new Set();
    for (const it of msgItems) {
      const a = Math.sin(t * 1.6 + it.th * 3) * .12, drop = it.drop ? Math.max(0, it.drop - t) : 0;
      if (it.obj) { it.obj.position.copy(it.base); it.obj.position.y += drop * 1.5; continue; }
      o.position.copy(it.base); o.position.y += drop * 1.5; o.rotation.copy(it.rot); o.rotation.z += a; o.scale.setScalar(it.s * (it.pop ? 1 + .5 * Math.max(0, it.pop - t) : 1)); o.updateMatrix();
      it.im.setMatrixAt(it.i, o.matrix); it.rib?.setMatrixAt(it.i, o.matrix); it.cap?.setMatrixAt(it.i, o.matrix); touched.add(it.im); it.rib && touched.add(it.rib); it.cap && touched.add(it.cap);
    }
    touched.forEach(m => m.instanceMatrix.needsUpdate = true);
  }

  // ---- 树顶 ----
  function buildTop() {
    clear(parts.top); topSpin = null; const T = cfg.top; topL.intensity = 0; if (T.type === 'none') return;
    const G = geos(), y = M.top + .12, col = C(T.color);
    const em = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .45 + T.glow * (composer ? .55 : 1.1), metalness: .5, roughness: .3 });
    const g = new THREE.Group(); g.position.y = y; parts.top.add(g);
    if (T.type === 'star') { const m = new THREE.Mesh(G.star, em); m.scale.setScalar(.27); m.position.y = .2; g.add(m); topSpin = g; }
    if (T.type === 'snowflake') { const m = new THREE.Mesh(G.snowflake, em); m.scale.setScalar(.26); m.position.y = .22; g.add(m); topSpin = g; }
    if (T.type === 'halo') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.24, .035, 12, 48), em); ring.rotation.x = Math.PI / 2 - .35; ring.position.y = .42; g.add(ring);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), em); orb.position.y = .1; g.add(orb); topSpin = g;
    }
    if (T.type === 'bow') {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .15 + T.glow * .35, roughness: .45 });
      for (const sg of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(.13, .045, 10, 24), mat); l.scale.set(1.2, .7, .7); l.position.set(sg * .14, .1, 0); l.rotation.z = sg * .35; g.add(l);
        const tail = new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .02), mat); tail.position.set(sg * .07, -.08, .02); tail.rotation.z = sg * .35; g.add(tail); }
      g.add(new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 10), mat).translateY(.1));
    }
    if (T.type === 'moon') {
      const s = new THREE.Shape(), R = .3, c = .12, r2 = Math.hypot(.15 - c, .26), a2 = Math.atan2(.26, .15 - c);
      for (let i = 0; i <= 24; i++) { const a = Math.PI / 3 + i / 24 * (Math.PI * 4 / 3); const px = Math.cos(a) * R, py = Math.sin(a) * R; i ? s.lineTo(px, py) : s.moveTo(px, py); }
      for (let i = 0; i <= 24; i++) { const a = -a2 - i / 24 * (TAU - 2 * a2); s.lineTo(c + Math.cos(a) * r2, Math.sin(a) * r2); }
      const geo = new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }); geo.center();
      const m = new THREE.Mesh(geo, em); m.position.y = .26; m.rotation.z = -.3; g.add(m); topSpin = g;
    }
    if (T.glow > .01) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col.clone().lerp(C('#ffffff'), .3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: Math.min(.85, (composer ? .14 : .3) + T.glow * (composer ? .18 : .3)) }));
      sp.scale.setScalar(.55 + T.glow * .45); sp.position.y = T.type === 'halo' ? .3 : .22; sp.renderOrder = 7; g.add(sp);
      topL.color.copy(col); topL.intensity = (composer ? .35 : .8) * T.glow; topL.position.set(0, y + .3, .3);
    }
  }

  // ---- 场景：背景 / 雪地 / 礼物 / 飘雪 ----
  function buildGround() {
    clear(parts.ground); const sc = cfg.scene, G = geos(), col = cfg.color.snow, rr = rng(31);
    if (scene.background && scene.background.dispose) scene.background.dispose();
    scene.background = makeBg(sc); const [, , c3] = bgColors(sc);
    scene.fog = new THREE.FogExp2(C(c3).lerp(C(bgColors(sc)[1]), .5), .055);
    const fire = sc.bg === 'fireplace';
    hemi.color.set(fire ? '#ffcf9e' : '#9fb8ff'); hemi.groundColor.set(fire ? '#3a1c10' : '#2a3348'); dir.color.set(fire ? '#ffb070' : '#e4ecff'); dir.position.set(fire ? -4 : 3, fire ? 3 : 6, fire ? 4 : 5);
    // 雪地（带起伏，边缘淡出）
    const gg = new THREE.CircleGeometry(9, 80, 0, TAU); gg.rotateX(-Math.PI / 2);
    const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z); p.setY(i, d < 1.4 ? 0 : (Math.sin(x * 1.3) * Math.cos(z * 1.1) * .08 + Math.sin(x * 3.1 + z * 2.3) * .03) * Math.min(1, (d - 1.4) / 2)); }
    gg.computeVertexNormals();
    const fade = canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
    fade.colorSpace = THREE.NoColorSpace;
    const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: C(col).multiplyScalar(.45), roughness: 1, alphaMap: fade, transparent: true, depthWrite: true }));
    parts.ground.add(ground);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = .01; sh.scale.setScalar(M.Rb * 2.8); parts.ground.add(sh);
    // 礼物
    const n = sc.gifts; if (n > 0) {
      const pal = PALETTES[sc.giftPalette], body = new THREE.InstancedMesh(G.gift, new THREE.MeshStandardMaterial({ roughness: .55, metalness: .05 }), n);
      const rib = new THREE.InstancedMesh(G.ribbon, new THREE.MeshStandardMaterial({ color: '#fff3c4', metalness: .4, roughness: .35 }), n);
      const knot = new THREE.InstancedMesh(G.blob, new THREE.MeshStandardMaterial({ color: '#fff3c4', metalness: .4, roughness: .35 }), n);
      const o = new THREE.Object3D(), tmp = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const th = i / n * TAU + rr() * .5 + .3, rad = .38 + M.Rb * (.35 + rr() * .55), w = .14 + rr() * .1, h = .11 + rr() * .1;
        o.position.set(Math.cos(th) * rad, h * .7, Math.sin(th) * rad); o.rotation.set(0, rr() * TAU, 0); o.scale.set(w, h, w * (.8 + rr() * .4)); o.updateMatrix(); body.setMatrixAt(i, o.matrix); rib.setMatrixAt(i, o.matrix);
        body.setColorAt(i, tmp.set(pal[i % pal.length])); rib.setColorAt(i, tmp.set(i % 2 ? '#ffffff' : '#ffd76a'));
        o.position.y = h * 1.42; o.scale.set(w * .32, w * .22, w * .32); o.updateMatrix(); knot.setMatrixAt(i, o.matrix);
      }
      parts.ground.add(body, rib, knot);
    }
  }
  function buildSnow() {
    clear(parts.snow); const s = cfg.scene.snow; snowMat = null; if (s <= .01) return;
    const N = Math.round(s * (tier === 'low' ? 500 : 1400)), rr = rng(8), top = 8;
    const pos = new Float32Array(N * 3), sp = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos.set([(rr() - .5) * 12, rr() * top, (rr() - .5) * 12], i * 3); sp[i] = .25 + rr() * .45; ph[i] = rr(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('speed', new THREE.BufferAttribute(sp, 1)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    snowMat = new THREE.ShaderMaterial({ uniforms: { ...uniforms, size: { value: .045 }, top: { value: top } }, vertexShader: SNOW_VS, fragmentShader: SNOW_FS, transparent: true, depthWrite: false });
    const p = new THREE.Points(g, snowMat); p.frustumCulled = false; p.renderOrder = 8; parts.snow.add(p);
  }

  // ---- 相机 ----
  const target = new THREE.Vector3();
  function fitDist() { const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), hh = (M.top + .75) * .56, ww = (M.Rb + .55) * 1.05; return Math.max(hh / half, ww / (half * camera.aspect)) + M.Rb * .5; }
  function homePose() {
    const sc = cfg.scene; target.set(0, (M.top + .6) * .47, 0); baseDist = fitDist();
    const d = baseDist / sc.zoom, yaw = THREE.MathUtils.degToRad(sc.yaw), pit = THREE.MathUtils.degToRad(sc.pitch);
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pit) * d, target.y + Math.sin(pit) * d, Math.cos(yaw) * Math.cos(pit) * d);
  }
  let anim = null;
  function reset(instant) {
    const to = homePose(); controls.target.copy(target); controls.minDistance = baseDist * .45; controls.maxDistance = baseDist * 1.7;
    if (instant || REDUCED) { camera.position.copy(to); controls.update(); dirty.v = true; return; }
    anim = { from: camera.position.clone(), to, t0: performance.now(), dur: 700 };
  }

  function applySpin() { controls.autoRotate = autoRotate && !REDUCED && cfg.scene.spin > 0 && opts.interactive !== false; controls.autoRotateSpeed = cfg.scene.spin * 1.6; }
  let prevCfg = null;
  function build(full) {
    const pc = prevCfg, ch = g => full || !pc || JSON.stringify(pc[g]) !== JSON.stringify(cfg[g]);
    M = shapeModel(cfg.shape);
    const shp = ch('shape');
    if (shp || ch('color')) buildTree();
    if (shp || ch('light')) buildLights();
    if (shp || ch('orn')) buildOrns();
    if (shp) buildMsgs();
    if (shp || ch('top')) buildTop();
    if (shp || ch('scene') || ch('color')) buildGround();
    if (full || !pc || pc.scene.snow !== cfg.scene.snow) buildSnow();
    const camCh = !pc || ['yaw', 'pitch', 'zoom'].some(k => pc.scene[k] !== cfg.scene[k]) || shp;
    applySpin(); prevCfg = clone(cfg);
    if (camCh) reset(!pc || full);
    dirty.v = true;
  }

  // ---- 尺寸 / 渲染循环 ----
  function resize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight); if (w === W && h === Hh) return;
    const oldBase = baseDist; W = w; Hh = h;
    renderer.setSize(w, h, false); composer?.setSize(w, h); bloom?.resolution.set(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    scale = h * pr / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); uniforms.scale.value = scale; lightU.scale.value = scale;
    if (M) { const nb = fitDist(); if (oldBase && camera.position.distanceTo(controls.target) > 0) { const v = camera.position.clone().sub(controls.target).multiplyScalar(nb / oldBase); camera.position.copy(controls.target).add(v); } baseDist = nb; controls.minDistance = nb * .45; controls.maxDistance = nb * 1.7; controls.update(); }
    dirty.v = true;
  }
  function syncScale() { uniforms.scale.value = scale; lightU.scale.value = scale; parts.msgs.children.forEach(c => { if (c.material?.uniforms?.scale) c.material.uniforms.scale.value = scale; }); if (snowMat) snowMat.uniforms.scale.value = scale; }
  let drawn = 0;
  function draw() { if (topSpin) topSpin.rotation.y = Math.atan2(camera.position.x, camera.position.z) + Math.sin(t * .8) * .35; syncScale(); composer ? composer.render() : renderer.render(scene, camera); drawn++; }

  let raf = 0, running = true, visible = true, last = performance.now(), t = 0, slow = 0, frames = 0, disposed = false;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!running || !visible || document.hidden) { last = now; return; }
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (anim) { const k = Math.min(1, (now - anim.t0) / anim.dur), e = 1 - Math.pow(1 - k, 3); camera.position.lerpVectors(anim.from, anim.to, e); if (k >= 1) anim = null; dirty.v = true; }
    const moved = controls.update();
    if (REDUCED) { if (moved || dirty.v) { draw(); dirty.v = false; } return; }
    t += dt; uniforms.time.value = t; lightU.time.value = t;
    swayMsgs(t); draw();
    // 自适应降级：持续掉帧就关辉光、降像素比、减少飘雪
    frames++; if (dt > .045) slow++;
    if (frames >= 90) { if (slow > 50) degrade(); frames = 0; slow = 0; }
  }
  let degradeLevel = 0;
  function degrade() {
    degradeLevel++;
    if (degradeLevel === 1 && composer) { composer.dispose?.(); composer = null; bloom = null; }
    else if (degradeLevel <= 2) { pr = Math.max(1, pr * .75); renderer.setPixelRatio(pr); W = 0; resize(); }
    else if (degradeLevel === 3) { tier = 'low'; build(true); }
  }
  raf = requestAnimationFrame(loop);
  const ro = new ResizeObserver(() => resize()); ro.observe(container);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0 }); io.observe(container);
  let spinT = 0;
  controls.addEventListener('start', () => { clearTimeout(spinT); controls.autoRotate = false; anim = null; });
  controls.addEventListener('end', () => { clearTimeout(spinT); spinT = setTimeout(() => { if (!disposed) applySpin(); }, 2500); });
  controls.addEventListener('change', () => { dirty.v = true; });

  // ---- 点挂件：屏幕空间最近邻（手指友好），背面的不算 ----
  const v3 = new THREE.Vector3();
  function project(it) {
    v3.copy(it.obj ? it.obj.position : it.base).project(camera);
    const rect = canvas.getBoundingClientRect();
    const cx = camera.position.x - it.base.x, cz = camera.position.z - it.base.z, nx = Math.cos(it.th), nz = Math.sin(it.th);
    const facing = (nx * cx + nz * cz) / Math.hypot(cx, cz) > -.12;
    return { x: rect.left + (v3.x + 1) / 2 * rect.width, y: rect.top + (1 - v3.y) / 2 * rect.height, ok: facing && v3.z < 1 };
  }
  function pickAt(px, py, touch) {
    let best = null, bd = touch ? 30 : 22;
    for (const it of msgItems) { const p = project(it); if (!p.ok) continue; const d = Math.hypot(p.x - px, p.y - py); if (d < bd) { bd = d; best = it; } }
    return best;
  }
  let down = null, lastTap = 0, lastXY = [0, 0];
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), touch: e.pointerType !== 'mouse' }; });
  // 在 click 里打开祝福：如果在 pointerup 就弹层，触屏随后补发的 click 会落在遮罩上把弹层立刻关掉
  let tapHit = null;
  canvas.addEventListener('pointerup', e => {
    tapHit = null;
    if (!down || opts.interactive === false) return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t, touch = down.touch; down = null;
    if (d > 8 || dt > 450) return;
    const hit = pickAt(e.clientX, e.clientY, touch);
    if (hit && opts.onPick) { tapHit = hit; lastTap = 0; return; }
    const now = performance.now();
    if (touch && now - lastTap < 320 && Math.hypot(e.clientX - lastXY[0], e.clientY - lastXY[1]) < 40) { reset(); lastTap = 0; } else { lastTap = now; lastXY = [e.clientX, e.clientY]; }
  });
  canvas.addEventListener('click', () => { const h = tapHit; tapHit = null; if (h && opts.onPick) { h.pop = t + .5; dirty.v = true; opts.onPick(h.m.id); } });
  canvas.addEventListener('dblclick', e => { if (!pickAt(e.clientX, e.clientY, false)) reset(); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !down) canvas.style.cursor = pickAt(e.clientX, e.clientY, false) ? 'pointer' : 'grab'; });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; opts.onFail?.('context lost'); });

  messages = (opts.messages || []).slice(0, 500);
  build(true); resize(); reset(true); draw();

  const api = {
    tier: () => tier, bloom: () => !!composer, frames: () => drawn, pixelRatio: () => renderer.getPixelRatio(), config: () => clone(cfg),
    setConfig(c) { cfg = normalize(c); build(false); },
    setMessages(list) { messages = (list || []).slice(0, 500); buildMsgs(); },
    addMessage(m) { if (messages.some(x => x.id === m.id)) return; messages.push(m); buildMsgs(); const it = msgItems.find(x => x.m.id === m.id); if (it && !REDUCED) it.drop = t + 1; },
    removeMessage(id) { messages = messages.filter(m => m.id !== id); buildMsgs(); },
    setAutoRotate(b) { autoRotate = !!b; localStorage.setItem('xt_spin', b ? 'on' : 'off'); applySpin(); },
    autoRotate: () => autoRotate && !REDUCED,
    reduced: REDUCED,
    view() { const v = camera.position.clone().sub(controls.target), L = v.length(); return { yaw: Math.round(THREE.MathUtils.radToDeg(Math.atan2(v.x, v.z))), pitch: Math.max(-10, Math.min(40, Math.round(THREE.MathUtils.radToDeg(Math.asin(v.y / L))))), zoom: Math.max(.7, Math.min(1.4, Math.round(baseDist / L * 100) / 100)) }; },
    reset: () => reset(false),
    pause(b) { running = !b; },
    projectMsg(id) { const it = msgItems.find(x => x.m.id === id); return it ? project(it) : null; },
    visibleMsgs() { return msgItems.map(it => ({ id: it.m.id, ...project(it) })).filter(p => p.ok); },
    snapshot(w, h) { // 渲染一帧到指定尺寸并拷到 2D canvas（同一任务内恢复，屏幕不闪）
      const out = document.createElement('canvas'); out.width = w; out.height = h;
      const oW = W, oH = Hh, oPR = pr;
      renderer.setPixelRatio(1); composer?.setPixelRatio(1); renderer.setSize(w, h, false); composer?.setSize(w, h);
      camera.aspect = w / h; camera.updateProjectionMatrix(); const sOld = scale; scale = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      if (Math.abs(w / h - oW / oH) > .01) { const v = camera.position.clone().sub(controls.target); const keep = v.length(); const nb = fitDist(); v.setLength(keep * nb / baseDist * .86); camera.position.copy(controls.target).add(v); camera.updateMatrixWorld(); draw(); camera.position.copy(controls.target).add(v.setLength(keep)); }
      else draw();
      out.getContext('2d').drawImage(canvas, 0, 0, w, h);
      renderer.setPixelRatio(oPR); composer?.setPixelRatio(oPR); W = 0; Hh = 0; scale = sOld; container.clientWidth ? resize() : (renderer.setSize(oW, oH, false), composer?.setSize(oW, oH), camera.aspect = oW / oH, camera.updateProjectionMatrix());
      draw(); return out;
    },
    dispose() {
      if (disposed) return; disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose();
      Object.values(parts).forEach(clear); scene.background?.dispose?.(); envTex.dispose(); composer?.dispose?.();
      renderer.dispose(); try { renderer.forceContextLoss(); } catch { } canvas.remove();
    },
  };
  return api;
}

// 离屏截图：没有正在显示的 3D 树时（例如在「我」页面生成海报）
export async function snapshotOffscreen(cfg, messages, w, h) {
  const box = document.createElement('div'); box.style.cssText = `position:fixed;left:-${w + 50}px;top:0;width:${w}px;height:${h}px;pointer-events:none`;
  document.body.appendChild(box);
  try { const t = await create(box, { cfg, messages, interactive: false, autoRotate: false, still: true }); const c = t.snapshot(w, h); t.dispose(); return c; }
  finally { box.remove(); }
}
