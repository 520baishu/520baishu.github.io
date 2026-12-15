/* =====================================================================
   松影平安夜 · 圣诞小屋（重制版）
   素材／设计语言来源：xuxufei12.github.io/christmas-parlour（墙色三选、松影壁纸、
   无极炉火、彩蛋抽屉、茶几特写导航、悬停提示、纯净壁纸模式、壁纸时钟）
   我们原有功能全部保留：相框导入本地照片、蜡烛、星星串、雪景球、靠枕、柴堆、
   返回「拾光圣诞树」、手机端两行 dock。
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ---------------------------------------------------------------- 基础 */
const stage = document.getElementById('stage');
const LITE = new URLSearchParams(location.search).has('lite');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LITE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.26;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f0d);
scene.fog = new THREE.FogExp2(0x0d1210, 0.017);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 90);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.75;
controls.panSpeed = 0.5;
controls.minDistance = 1.4;
controls.maxDistance = 17;
controls.minPolarAngle = 0.72;
controls.maxPolarAngle = Math.PI * 0.498;
controls.minAzimuthAngle = -0.66;
controls.maxAzimuthAngle = 0.66;
controls.target.set(0, 1.62, -0.6);
controls.enablePan = true;
controls.screenSpacePanning = true;

/* 环境反射：让黄铜、玻璃、木头有层次 */
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.32;

/* 后期：轻微泛光，灯串和小灯才会「发亮」 */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.86, 0.72);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------------------------------------------------------------- 调色板 */
const PAL = {
  gold: 0xf5d38c,
  amber: 0xff9c42,
  cream: 0xefe2c6,
  trim: 0xdcc9a4,
  wood: 0x5a3a29,
  woodDark: 0x3b261c,
  stone: 0x8d8477,
  stoneDark: 0x5f584e,
  brick: 0x9d6a52,
  green: 0x2f4a3c,
  pine: 0x24443a,
  wine: 0x7a2c2c,
  snow: 0xeaf2fb,
  wall: { holly: 0x547c70, clay: 0xae786d, oat: 0xd3c3a3 },
};
const WALL_LABEL = { holly: '冬青绿', clay: '玫瑰陶土', oat: '燕麦奶油' };

/* ---------------------------------------------------------------- 程序化贴图 */
const texCache = {};
function cvs(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return { c, x: c.getContext('2d') };
}
function finish(c, rx = 1, ry = 1, aniso = 4) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.aniso = aniso;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* 松影壁纸：底色 + 极淡竖向肌理 + 松枝剪影 */
function wallTex(hex) {
  if (texCache['w' + hex]) return texCache['w' + hex];
  const S = 1024, { c, x } = cvs(S);
  const base = new THREE.Color(hex);
  x.fillStyle = '#' + base.getHexString();
  x.fillRect(0, 0, S, S);

  // 竖向丝光
  for (let i = 0; i < 260; i++) {
    const px = Math.random() * S;
    x.strokeStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.016})`;
    x.lineWidth = 1 + Math.random() * 2;
    x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (Math.random() - 0.5) * 8, S); x.stroke();
  }
  // 松影：几束松枝剪影
  const dark = base.clone().multiplyScalar(0.72);
  const light = base.clone().lerp(new THREE.Color(0xffffff), 0.11);
  function bough(x0, y0, ang, len, w, depth) {
    if (depth <= 0 || len < 5) return;
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    x.strokeStyle = 'rgba(' + [dark.r, dark.g, dark.b].map(v => Math.round(v * 255)).join(',') + ',0.34)';
    x.lineWidth = w;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    // 针叶
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      const side = i % 2 ? 1 : -1;
      const a2 = ang + side * (0.95 + Math.random() * 0.3);
      const l2 = len * (0.3 - t * 0.12);
      x.lineWidth = Math.max(0.7, w * 0.4);
      x.beginPath(); x.moveTo(px, py);
      x.lineTo(px + Math.cos(a2) * l2, py + Math.sin(a2) * l2); x.stroke();
    }
    bough(x1, y1, ang - 0.5 - Math.random() * 0.2, len * 0.66, w * 0.62, depth - 1);
    bough(x1, y1, ang + 0.5 + Math.random() * 0.2, len * 0.62, w * 0.6, depth - 1);
  }
  for (let k = 0; k < 3; k++) {
    const anch = [[0.08, 0.02, 0.72], [0.95, 0.05, 2.36], [0.52, -0.02, 1.55]][k];
    bough(S * anch[0], S * anch[1], anch[2], 210, 13, 5);
  }
  // 极淡的月光斑
  const g = x.createRadialGradient(S * 0.72, S * 0.16, 10, S * 0.72, S * 0.16, S * 0.62);
  g.addColorStop(0, 'rgba(' + [light.r, light.g, light.b].map(v => Math.round(v * 255)).join(',') + ',0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  // 颗粒
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
    x.fillRect(Math.random() * S, Math.random() * S, 1.4, 1.4);
  }
  const t = finish(c, 2, 1.2);
  texCache['w' + hex] = t;
  return t;
}

/* 地板：深胡桃木长条 */
function floorTex() {
  if (texCache.floor) return texCache.floor;
  const W = 1024, H = 1024, { c, x } = cvs(W); c.height = H;
  x.fillStyle = '#4a2f22'; x.fillRect(0, 0, W, H);
  const rows = 8, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    const base = 0.86 + Math.random() * 0.26;
    x.fillStyle = 'rgb(' + Math.round(74 * base) + ',' + Math.round(47 * base) + ',' + Math.round(34 * base) + ')';
    x.fillRect(0, y, W, rh - 1);
    // 木纹
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.07})`;
      x.lineWidth = 0.6 + Math.random() * 1.6;
      const yy = y + Math.random() * rh;
      x.beginPath(); x.moveTo(0, yy);
      x.bezierCurveTo(W * 0.3, yy + (Math.random() - 0.5) * 7, W * 0.66, yy + (Math.random() - 0.5) * 7, W, yy + (Math.random() - 0.5) * 4);
      x.stroke();
    }
    // 板缝
    x.strokeStyle = 'rgba(20,10,6,0.55)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(0, y + rh - 1); x.lineTo(W, y + rh - 1); x.stroke();
    // 错缝
    const seam = Math.random() * W;
    x.beginPath(); x.moveTo(seam, y); x.lineTo(seam, y + rh); x.stroke();
  }
  const t = finish(c, 3.4, 2.6);
  texCache.floor = t;
  return t;
}

/* 砖：壁炉内壁 */
function brickTex() {
  if (texCache.brick) return texCache.brick;
  const S = 512, { c, x } = cvs(S);
  x.fillStyle = '#3a2a22'; x.fillRect(0, 0, S, S);
  const bh = 30, bw = 74;
  for (let r = 0; r * bh < S; r++) {
    for (let i = -1; i * bw < S + bw; i++) {
      const ox = (r % 2) * bw * 0.5;
      const px = i * bw + ox, py = r * bh;
      const v = 0.8 + Math.random() * 0.4;
      x.fillStyle = 'rgb(' + Math.round(150 * v) + ',' + Math.round(96 * v) + ',' + Math.round(74 * v) + ')';
      x.fillRect(px + 1.6, py + 1.6, bw - 3.2, bh - 3.2);
      x.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.12})`;
      x.fillRect(px + 3, py + 3, bw - 6, bh - 6);
    }
  }
  const t = finish(c, 1.6, 1.6);
  texCache.brick = t;
  return t;
}

/* 地毯：同心环 + 中心花窗 */
function rugTex() {
  if (texCache.rug) return texCache.rug;
  const S = 1024, { c, x } = cvs(S);
  x.fillStyle = '#6d2f30'; x.fillRect(0, 0, S, S);
  x.save(); x.translate(S / 2, S / 2);
  const rings = [[0.46, '#8c3d3a'], [0.42, '#c9a978'], [0.395, '#6d2f30'], [0.33, '#7f3a35'], [0.30, '#d8c096'], [0.14, '#8c3d3a'], [0.115, '#c9a978']];
  rings.forEach(([r, col]) => {
    x.beginPath(); x.arc(0, 0, r * S, 0, Math.PI * 2); x.lineWidth = S * 0.018; x.strokeStyle = col; x.stroke();
  });
  // 中心雪花
  x.strokeStyle = '#e6d6b0'; x.lineWidth = S * 0.009;
  for (let i = 0; i < 12; i++) {
    x.save(); x.rotate(i * Math.PI / 6);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -S * 0.105); x.stroke();
    x.beginPath(); x.moveTo(0, -S * 0.06); x.lineTo(S * 0.022, -S * 0.078); x.stroke();
    x.beginPath(); x.moveTo(0, -S * 0.06); x.lineTo(-S * 0.022, -S * 0.078); x.stroke();
    x.restore();
  }
  // 针织颗粒
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`;
    x.fillRect((Math.random() - 0.5) * S, (Math.random() - 0.5) * S, 2, 2);
  }
  x.restore();
  const t = finish(c, 1, 1);
  texCache.rug = t;
  return t;
}

/* 针织（袜子、靠枕） */
function knitTex(col) {
  const key = 'k' + col;
  if (texCache[key]) return texCache[key];
  const S = 256, { c, x } = cvs(S);
  const base = new THREE.Color(col);
  x.fillStyle = '#' + base.getHexString(); x.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 7) {
    x.strokeStyle = `rgba(0,0,0,${0.10 + Math.random() * 0.05})`;
    x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(0, i + 3.2); x.lineTo(S, i + 3.2); x.stroke();
  }
  const t = finish(c, 2, 2);
  texCache[key] = t;
  return t;
}

/* 火焰贴图 */
function flameTex() {
  if (texCache.flame) return texCache.flame;
  const W = 128, H = 256, { c, x } = cvs(256); c.width = W; c.height = H;
  x.clearRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter';
  const blob = (u, v, rx, ry, col) => {
    x.save();
    x.translate(W * u, H * v);
    x.scale(rx * W * 0.5, ry * H * 0.5);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, col);
    g.addColorStop(0.45, col.replace(/,[\d.]+\)$/, ',0.45)'));
    g.addColorStop(1, col.replace(/,[\d.]+\)$/, ',0)'));
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, 1, 0, 6.2832); x.fill();
    x.restore();
  };
  blob(0.5, 0.9, 0.62, 0.34, 'rgba(255,178,86,0.85)');
  blob(0.5, 0.78, 0.5, 0.34, 'rgba(255,150,52,0.72)');
  blob(0.46, 0.62, 0.34, 0.32, 'rgba(255,206,118,0.6)');
  blob(0.54, 0.5, 0.26, 0.28, 'rgba(255,224,150,0.5)');
  blob(0.5, 0.34, 0.17, 0.24, 'rgba(255,244,206,0.4)');
  blob(0.5, 0.2, 0.1, 0.18, 'rgba(255,252,236,0.3)');
  x.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.flame = t;
  return t;
}

/* 圆形柔光点（灯光、星尘、雪） */
function dotTex(soft = 0.42) {
  const key = 'd' + soft;
  if (texCache[key]) return texCache[key];
  const S = 128, { c, x } = cvs(S);
  const g = x.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(soft, 'rgba(255,246,224,0.62)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache[key] = t;
  return t;
}

/* 八芒星（树顶、星光） */
function starTex() {
  if (texCache.star) return texCache.star;
  const S = 256, { c, x } = cvs(S);
  x.translate(S / 2, S / 2);
  const g = x.createRadialGradient(0, 0, 2, 0, 0, S * 0.5);
  g.addColorStop(0, 'rgba(255,255,240,1)');
  g.addColorStop(0.2, 'rgba(255,226,150,0.9)');
  g.addColorStop(0.55, 'rgba(255,190,90,0.28)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, S * 0.5, 0, 7); x.fill();
  x.fillStyle = '#fffdf2';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, long = i % 2 === 0;
    x.save(); x.rotate(a);
    x.beginPath();
    x.moveTo(0, -S * (long ? 0.46 : 0.24));
    x.lineTo(S * 0.032, 0); x.lineTo(0, S * (long ? 0.46 : 0.24)); x.lineTo(-S * 0.032, 0);
    x.closePath(); x.fill();
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.star = t;
  return t;
}

/* 明信片/信纸 */
function paperTex() {
  if (texCache.paper) return texCache.paper;
  const S = 512, { c, x } = cvs(S);
  const g = x.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#fbf0d8'); g.addColorStop(0.6, '#f3e2c4'); g.addColorStop(1, '#e9d3ae');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 1600; i++) {
    x.fillStyle = `rgba(140,110,70,${Math.random() * 0.05})`;
    x.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  x.strokeStyle = 'rgba(150,116,74,0.22)'; x.lineWidth = 2;
  x.strokeRect(18, 18, S - 36, S - 36);
  const t = finish(c, 1, 1);
  texCache.paper = t;
  return t;
}

/* 窗外雪景 */
function outsideTex() {
  if (texCache.out) return texCache.out;
  const W = 512, H = 1024, { c, x } = cvs(512); c.width = W; c.height = H;
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#04070f'); g.addColorStop(0.3, '#081528'); g.addColorStop(0.58, '#0f2a45');
  g.addColorStop(0.8, '#1e4260'); g.addColorStop(1, '#38587a');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // 银河带
  x.save();
  x.translate(W * 0.52, H * 0.26); x.rotate(-0.46);
  const mw = x.createLinearGradient(0, -H * 0.2, 0, H * 0.2);
  mw.addColorStop(0, 'rgba(120,160,255,0)');
  mw.addColorStop(0.42, 'rgba(140,175,255,0.10)');
  mw.addColorStop(0.55, 'rgba(226,234,255,0.20)');
  mw.addColorStop(0.68, 'rgba(140,175,255,0.10)');
  mw.addColorStop(1, 'rgba(120,160,255,0)');
  x.fillStyle = mw; x.fillRect(-W, -H * 0.2, W * 2, H * 0.4);
  x.restore();
  // 星：细碎 + 少数亮星带光晕
  for (let i = 0; i < 460; i++) {
    const r = Math.pow(Math.random(), 2) * 1.9 + 0.25;
    const a = 0.2 + Math.random() * 0.75;
    x.fillStyle = 'rgba(' + (225 + Math.random() * 30) + ',' + (232 + Math.random() * 23) + ',255,' + a + ')';
    x.beginPath(); x.arc(Math.random() * W, Math.random() * H * 0.62, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 18; i++) {
    const sx = Math.random() * W, sy = Math.random() * H * 0.5, sr = 1.2 + Math.random() * 1.1;
    const hg = x.createRadialGradient(sx, sy, 0, sx, sy, sr * 7);
    hg.addColorStop(0, 'rgba(255,255,255,0.95)');
    hg.addColorStop(0.28, 'rgba(200,222,255,0.42)');
    hg.addColorStop(1, 'rgba(160,200,255,0)');
    x.fillStyle = hg; x.beginPath(); x.arc(sx, sy, sr * 7, 0, 7); x.fill();
  }
  // 月亮 + 月晕
  const mx = W * 0.745, my = H * 0.155, mr = 21;
  const halo = x.createRadialGradient(mx, my, mr * 0.7, mx, my, mr * 4.6);
  halo.addColorStop(0, 'rgba(226,238,255,0.34)');
  halo.addColorStop(0.35, 'rgba(180,206,250,0.20)');
  halo.addColorStop(1, 'rgba(150,190,255,0)');
  x.fillStyle = halo; x.beginPath(); x.arc(mx, my, mr * 4.6, 0, 7); x.fill();
  const mg = x.createRadialGradient(mx - mr * 0.3, my - mr * 0.35, mr * 0.2, mx, my, mr);
  mg.addColorStop(0, '#fffdf4'); mg.addColorStop(0.7, '#f2f6ff'); mg.addColorStop(1, '#d9e6fb');
  x.fillStyle = mg; x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill();
  // 远山
  x.fillStyle = '#1d3149';
  x.beginPath(); x.moveTo(0, H * 0.66);
  for (let i = 0; i <= 12; i++) x.lineTo(i * W / 12, H * (0.6 - Math.sin(i * 1.7) * 0.06 - Math.random() * 0.02));
  x.lineTo(W, H); x.lineTo(0, H); x.fill();
  // 雪地
  x.fillStyle = '#a9bcd7';
  x.beginPath(); x.moveTo(0, H * 0.8);
  for (let i = 0; i <= 10; i++) x.lineTo(i * W / 10, H * (0.79 + Math.sin(i * 2.1) * 0.015));
  x.lineTo(W, H); x.lineTo(0, H); x.fill();
  // 松林剪影
  function pine(px, py, s, col) {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(px, py - s);
    x.lineTo(px + s * 0.42, py); x.lineTo(px - s * 0.42, py); x.fill();
    x.beginPath(); x.moveTo(px, py - s * 1.28);
    x.lineTo(px + s * 0.33, py - s * 0.42); x.lineTo(px - s * 0.33, py - s * 0.42); x.fill();
  }
  for (let i = 0; i < 22; i++) {
    const px = Math.random() * W, py = H * (0.76 + Math.random() * 0.18);
    const s = 26 + Math.random() * 54;
    pine(px, py, s, 'rgba(7,15,21,0.95)');
  }
  /* 拱形蒙版：窗洞是「下部矩形 + 顶部半圆」，蒙版必须和拱窗几何严格对齐 */
  const SPRING = (4.11 - 3.1) / (4.11 - 0.09) * H;   // 起拱线：矩形与半圆的分界
  x.globalCompositeOperation = 'destination-in';
  x.beginPath();
  x.moveTo(0, H);
  x.lineTo(0, SPRING);
  x.arc(W / 2, SPRING, W / 2, Math.PI, 0, false);
  x.lineTo(W, H);
  x.closePath();
  x.fill();
  x.globalCompositeOperation = 'source-over';
  const t = finish(c, 1, 1);
  texCache.out = t;
  return t;
}
/* ---------------------------------------------------------------- 房间外壳 */
const ROOM = { w: 14, h: 6, d: 12, bx: -5.5, fz: 6.5 };
const pickables = [];
const hoverables = [];      // { obj, tip, egg, focus }
const G = {};               // 关键对象注册表

const wallMats = {};
['holly', 'clay', 'oat'].forEach(k => {
  const c = PAL.wall[k];
  wallMats[k] = new THREE.MeshStandardMaterial({
    map: wallTex(c), color: 0xffffff, roughness: 0.93, metalness: 0,
  });
});
let wallMode = 'holly';

const floorMat = new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.62, metalness: 0.04, color: 0xb9a08c });
const trimMat = new THREE.MeshStandardMaterial({ color: PAL.trim, roughness: 0.55, metalness: 0.05 });
const woodMat = new THREE.MeshStandardMaterial({ color: PAL.wood, roughness: 0.58, metalness: 0.03 });
const woodDarkMat = new THREE.MeshStandardMaterial({ color: PAL.woodDark, roughness: 0.6 });
const stoneMat = new THREE.MeshStandardMaterial({ color: PAL.stone, roughness: 0.86 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a35e, roughness: 0.28, metalness: 0.95 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdfeaff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.18, transmission: 0.6, thickness: 0.4 });

const add = (m, x = 0, y = 0, z = 0, parent = scene) => { m.position.set(x, y, z); parent.add(m); return m; };
function box(w, h, d, mat, x, y, z, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.position.set(x, y, z); parent.add(m); return m;
}
function cyl(rt, rb, h, mat, x, y, z, seg = 20, parent = scene) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.position.set(x, y, z); parent.add(m); return m;
}
function sph(r, mat, x, y, z, seg = 18, parent = scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0), 0, Math.PI * 2, 0, Math.PI), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.position.set(x, y, z); parent.add(m); return m;
}

/* 地板 */
const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMat), 0, 0, 0.5);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;

/* 三面墙 + 踢脚线 + 护墙板 */
const wallBack = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.h), wallMats.holly);
wallBack.position.set(0, ROOM.h / 2, -5.5); wallBack.receiveShadow = true; scene.add(wallBack);
const wallLeft = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.d, ROOM.h), wallMats.holly);
wallLeft.position.set(-7, ROOM.h / 2, 0.5); wallLeft.rotation.y = Math.PI / 2; wallLeft.receiveShadow = true; scene.add(wallLeft);
const wallRight = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.d, ROOM.h), wallMats.holly);
wallRight.position.set(7, ROOM.h / 2, 0.5); wallRight.rotation.y = -Math.PI / 2; wallRight.receiveShadow = true; scene.add(wallRight);
G.walls = [wallBack, wallLeft, wallRight];

/* 天花板 + 木梁 */
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshStandardMaterial({ color: 0x1b2521, roughness: 0.95 }));
ceil.position.set(0, ROOM.h, 0.5); ceil.rotation.x = Math.PI / 2; scene.add(ceil);
for (let i = 0; i < 4; i++) box(ROOM.w, 0.22, 0.3, woodDarkMat, 0, ROOM.h - 0.12, -3.6 + i * 3.1);

/* 护墙板（下半墙奶油色）+ 腰线 + 踢脚 */
const wainMat = new THREE.MeshStandardMaterial({ color: 0xe4d6b8, roughness: 0.62 });
[[0, -5.47, 0, ROOM.w], [-6.97, 0.5, Math.PI / 2, ROOM.d], [6.97, 0.5, -Math.PI / 2, ROOM.d]].forEach(([x, z, ry, wid]) => {
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(wid, 1.32), wainMat);
  pl.position.set(x, 0.66, z); pl.rotation.y = ry; pl.receiveShadow = true; scene.add(pl);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.1, 0.09), trimMat);
  rail.position.set(x === 0 ? 0 : x, 1.34, x === 0 ? z + 0.04 : z); rail.rotation.y = ry; scene.add(rail);
});
box(ROOM.w, 0.2, 0.1, trimMat, 0, 0.1, -5.44);
box(0.1, 0.2, ROOM.d, trimMat, -6.94, 0.1, 0.5);
box(0.1, 0.2, ROOM.d, trimMat, 6.94, 0.1, 0.5);

/* 地毯 */
const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.5), new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 0.95 }));
rug.rotation.x = -Math.PI / 2; rug.position.set(0.35, 0.014, 1.05); rug.receiveShadow = true; scene.add(rug);

/* ---------------------------------------------------------------- 壁炉 */
const FIRE = { x: -0.7, z: -4.98 };
const fireplace = new THREE.Group();
fireplace.position.set(FIRE.x, 0, FIRE.z);
scene.add(fireplace);
G.fireplace = fireplace;

/* 炉膛内壁 */
const brickMat = new THREE.MeshStandardMaterial({ map: brickTex(), color: 0x8d6a5a, roughness: 0.95 });
box(2.28, 2.0, 0.06, brickMat, 0, 1.0, 0.02, fireplace);
box(2.28, 2.0, 1.0, brickMat, 0, 1.0, -0.52, fireplace);
/* 炉口两侧石材 */
box(0.62, 3.05, 0.92, stoneMat, -1.42, 1.52, 0.1, fireplace);
box(0.62, 3.05, 0.92, stoneMat, 1.42, 1.52, 0.1, fireplace);
/* 石材纹理细节：几道石缝 */
for (let i = 0; i < 9; i++) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: 0x6f685d, roughness: 1 }));
  s.position.set(-1.42, 0.3 + i * 0.32, 0.57); fireplace.add(s);
  const s2 = s.clone(); s2.position.x = 1.42; fireplace.add(s2);
}
/* 过梁 */
box(3.5, 0.34, 1.02, stoneMat, 0, 3.02, 0.14, fireplace);
/* 壁炉台面 */
const mantel = box(3.72, 0.16, 1.16, woodDarkMat, 0, 3.22, 0.2, fireplace);
mantel.userData.egg = 'fire';
/* 炉底石台 */
box(3.6, 0.12, 1.35, stoneMat, 0, 0.06, 0.5, fireplace);
/* 炉栅 */
for (let i = 0; i < 6; i++) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.3, 0.035), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.8 }));
  g.position.set(-0.9 + i * 0.36, 0.26, 0.28); fireplace.add(g);
}
box(2.0, 0.04, 0.04, new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.5 }), 0, 0.4, 0.28, fireplace);

/* 木柴 */
const logMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.95 });
const logGlow = new THREE.MeshStandardMaterial({ color: 0x5b2b12, emissive: 0xff5a10, emissiveIntensity: 0.55, roughness: 0.9 });
G.logs = [];
for (let i = 0; i < 4; i++) {
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 1.45, 10), i < 2 ? logGlow : logMat);
  l.rotation.z = Math.PI / 2; l.rotation.y = (Math.random() - 0.5) * 0.28;
  l.position.set((Math.random() - 0.5) * 0.3, 0.34 + (i > 1 ? 0.2 : 0), 0.24 + (i % 2) * 0.12);
  fireplace.add(l); G.logs.push(l);
}

/* 火焰：九片 + 火星 */
const flames = [];
const flameGeo = new THREE.PlaneGeometry(1, 1);
for (let i = 0; i < 7; i++) {
  const m = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({
    map: flameTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72,
  }));
  const s = 0.42 + Math.random() * 0.3;
  m.scale.set(s * 0.8, s * 1.7, 1);
  m.position.set((Math.random() - 0.5) * 1.1, 0.46 + Math.random() * 0.16, 0.2 + Math.random() * 0.22);
  m.userData = { base: m.position.clone(), s, sp: 0.8 + Math.random() * 1.4, ph: Math.random() * 6.28 };
  fireplace.add(m); flames.push(m);
}
G.flames = flames;
const emberGeo = new THREE.BufferGeometry();
const emberN = 90, emberPos = new Float32Array(emberN * 3), emberV = new Float32Array(emberN);
for (let i = 0; i < emberN; i++) {
  emberPos[i * 3] = (Math.random() - 0.5) * 1.5;
  emberPos[i * 3 + 1] = 0.35 + Math.random() * 1.5;
  emberPos[i * 3 + 2] = 0.2 + Math.random() * 0.3;
  emberV[i] = 0.12 + Math.random() * 0.3;
}
emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
  size: 0.045, map: dotTex(0.3), color: 0xffb055, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9,
}));
fireplace.add(embers); G.embers = embers;

/* 壁炉火光 */
const fireLight = new THREE.PointLight(0xff8a3a, 3.4, 13, 1.7);
fireLight.position.set(FIRE.x, 0.95, FIRE.z + 0.55);
fireLight.castShadow = true;
fireLight.shadow.mapSize.set(512, 512);
fireLight.shadow.bias = -0.0035;
scene.add(fireLight);
G.fireLight = fireLight;

/* 炉火外溢的暖光晕 */
const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: dotTex(0.42), color: 0xffa04a, transparent: true,
  blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5,
}));
fireGlow.scale.set(2.7, 2.0, 1);
fireGlow.position.set(0, 0.82, 0.4);
fireplace.add(fireGlow);
G.fireGlow = fireGlow;

/* 壁炉上方：花环 */
const wreath = new THREE.Group();
wreath.position.set(FIRE.x, 3.92, FIRE.z + 0.34);
scene.add(wreath);
const wreathMat = new THREE.MeshStandardMaterial({ color: 0x22453a, roughness: 0.9 });
for (let i = 0; i < 46; i++) {
  const a = i / 46 * Math.PI * 2;
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), wreathMat);
  s.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0);
  s.scale.set(1, 1, 0.62); wreath.add(s);
}
for (let i = 0; i < 9; i++) {
  const a = i / 9 * Math.PI * 2 + 0.3;
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xb4342f : 0xd8b46a, roughness: 0.32, metalness: i % 2 ? 0.1 : 0.7 }));
  b.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.11); wreath.add(b);
}
const wreathBow = box(0.22, 0.16, 0.05, new THREE.MeshStandardMaterial({ color: PAL.wine, roughness: 0.7 }), 0, -0.55, 0.06, wreath);

/* 四只针织袜 */
const sockCols = [0x9c3a34, 0x2e5245, 0x9c3a34, 0x2e5245];
G.socks = [];
sockCols.forEach((col, i) => {
  const g = new THREE.Group();
  g.position.set(-0.95 + i * 0.64, 2.62, 0.42);
  const mat = new THREE.MeshStandardMaterial({ map: knitTex(col), color: 0xffffff, roughness: 0.96 });
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.42, 12), mat);
  leg.position.y = -0.02; g.add(leg);
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), mat);
  foot.scale.set(1, 0.72, 1.5); foot.position.set(0, -0.24, 0.11); g.add(foot);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.1, 12), new THREE.MeshStandardMaterial({ map: knitTex(0xf0e6cf), color: 0xffffff, roughness: 1 }));
  cuff.position.y = 0.2; g.add(cuff);
  g.traverse(o => { o.castShadow = true; });
  g.userData = { base: g.position.clone(), ph: i * 1.1 };
  fireplace.add(g); G.socks.push(g);
});

/* 壁炉架上的两支蜡烛 */
G.candles = [];
[-0.55, 1.95].forEach((cx, i) => {
  const g = new THREE.Group(); g.position.set(cx, 3.3, 0.28);
  cyl(0.055, 0.075, 0.34, new THREE.MeshStandardMaterial({ color: 0xf1e4c8, roughness: 0.8 }), 0, 0.17, 0, 14, g);
  cyl(0.05, 0.05, 0.5, brassMat, 0, 0.02, 0, 12, g);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.2), new THREE.MeshBasicMaterial({ map: flameTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  fl.position.set(0, 0.4, 0.02); g.add(fl);
  const li = new THREE.PointLight(0xffc874, 0.5, 3.4, 2); li.position.set(0, 0.44, 0.1); g.add(li);
  const key = i;
  g.userData = { egg: 'candle', flame: fl, light: li };
  fireplace.add(g); G.candles.push(g);
  hoverables.push({ obj: g, tip: '两根蜡烛，一直没灭过', egg: 'candle', focus: 'fire' });
});

/* 雪景球（我们原有功能） */
const globe = new THREE.Group();
globe.position.set(2.42, 3.3, 0.3);
{
  cyl(0.18, 0.2, 0.06, woodDarkMat, 0, 0.03, 0, 18, globe);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32, transmission: 0.85, thickness: 0.3 }));
  ball.position.y = 0.26; globe.add(ball);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), new THREE.MeshStandardMaterial({ color: 0x2f5245, roughness: 0.85 }));
  inner.scale.set(1, 0.82, 1); inner.position.y = 0.22; globe.add(inner);
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.008, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    f.position.set((Math.random() - 0.5) * 0.24, 0.14 + Math.random() * 0.24, (Math.random() - 0.5) * 0.24);
    globe.add(f);
  }
  globe.userData = { egg: 'globe' };
  fireplace.add(globe);
  hoverables.push({ obj: globe, tip: '晃一晃，里面的雪就落不下来', egg: 'globe', focus: 'fire' });
}

/* 壁炉台花串 */
const swagMat = new THREE.MeshStandardMaterial({ color: 0x274c3e, roughness: 0.92 });
for (let i = 0; i < 30; i++) {
  const t = i / 30, x = -1.7 + t * 3.4;
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), swagMat);
  s.position.set(x, 3.36 - Math.sin(t * Math.PI) * 0.12, 0.66);
  s.scale.set(1, 1, 0.8); fireplace.add(s);
}

/* ---------------------------------------------------------------- 拱窗 + 窗外 */
const win = new THREE.Group();
win.position.set(-6.9, 0, -1.35);
win.rotation.y = Math.PI / 2;
scene.add(win);
G.windowGroup = win;

const W = { w: 2.0, h: 3.0, y: 1.62 };
/* 窗外夜空：贴到墙内侧、按拱形裁好，真正露在窗洞里（墙是整片平面，没有洞） */
const outside = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 4.02), new THREE.MeshBasicMaterial({ map: outsideTex(), transparent: false, alphaTest: 0.4, depthWrite: true, side: THREE.FrontSide }));
outside.position.set(0, 2.1, -0.01); win.add(outside);
/* 极光片 */
const auroraMat = new THREE.ShaderMaterial({
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uOn: { value: 1 }, uHue: { value: 0.42 }, uBoost: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    precision highp float; varying vec2 vUv; uniform float uT,uOn,uHue,uBoost;
    vec3 hsv(float h,float s,float v){ vec3 k=mod(vec3(5.0,3.0,1.0)+h*6.0,6.0); return v-v*s*clamp(min(k,4.0-k),0.0,1.0); }
    float band(float x,float y,float o){
      float w = 0.16+0.07*sin(x*8.0+uT*0.7+o);
      float c = 0.62 + 0.10*sin(x*3.4+uT*0.35+o*2.0);
      float d = abs(y-c);
      return smoothstep(w,0.0,d) * (0.55+0.45*sin(x*11.0+uT*1.4+o*3.0));
    }
    void main(){
      float y = vUv.y, x = vUv.x;
      float a = band(x,y,0.0)*0.9 + band(x,y,1.7)*0.62 + band(x,y,3.1)*0.42;
      a *= smoothstep(1.02,0.42,y) * smoothstep(-0.05,0.16,y);
      vec3 col = mix(hsv(uHue,0.72,1.0), hsv(uHue+0.16,0.85,0.92), y*1.2);
      col += 0.22*hsv(uHue+0.42,0.6,1.0)*band(x,y,4.4);
      float alpha = clamp(a*0.40*uOn*uBoost,0.0,0.74);
      /* 拱形蒙版，别让极光糊到墙上 */
      vec2 q = vec2(vUv.x - 0.5, vUv.y - 0.75);
      float inside = (vUv.y < 0.75) ? step(abs(vUv.x - 0.5), 0.5) : step(length(q), 0.5);
      alpha *= inside;
      gl_FragColor = vec4(col*1.05, alpha);
    }`,
});
const aurora = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 4.0), auroraMat);
aurora.position.set(0, 2.1, -0.005); win.add(aurora);
G.auroraMat = auroraMat;

/* 窗外落雪 */
const snowN = 260;
const snowGeo = new THREE.BufferGeometry();
G.snowPos = new Float32Array(snowN * 3);
for (let i = 0; i < snowN; i++) {
  G.snowPos[i * 3] = (Math.random() - 0.5) * 1.8;
  G.snowPos[i * 3 + 1] = Math.random() * 3.0;
  G.snowPos[i * 3 + 2] = 0.006 + Math.random() * 0.004;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(G.snowPos, 3));
const outSnow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.035, map: dotTex(0.5), color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
win.add(outSnow); G.outSnow = outSnow;

/* 窗框：石拱 */
const frameMat = new THREE.MeshStandardMaterial({ color: 0xd9cdb2, roughness: 0.7 });
const winW = W.w, winH = W.h;
/* 两侧 */
box(0.16, winH + 0.5, 0.2, frameMat, -winW / 2 - 0.08, (winH + 0.5) / 2 + 0.1, 0, win);
box(0.16, winH + 0.5, 0.2, frameMat, winW / 2 + 0.08, (winH + 0.5) / 2 + 0.1, 0, win);
/* 窗台 */
box(winW + 0.6, 0.16, 0.42, trimMat, 0, 0.12, 0.08, win);
/* 拱形顶 */
const archOuter = new THREE.Mesh(new THREE.TorusGeometry(winW / 2 + 0.09, 0.085, 8, 26, Math.PI), frameMat);
archOuter.position.set(0, winH + 0.1, 0); win.add(archOuter);
const archMid = new THREE.Mesh(new THREE.TorusGeometry(winW / 2 - 0.02, 0.045, 8, 26, Math.PI), frameMat);
archMid.position.set(0, winH + 0.1, 0); win.add(archMid);
/* 窗棂 */
box(0.05, winH + 0.2, 0.05, frameMat, 0, (winH + 0.2) / 2 + 0.08, 0, win);
box(winW - 0.02, 0.05, 0.05, frameMat, 0, winH * 0.52, 0, win);
/* 玻璃 */
const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH + 0.15), new THREE.MeshPhysicalMaterial({ color: 0xbfd8ef, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.14, transmission: 0.5, thickness: 0.2 }));
glass.position.set(0, (winH + 0.15) / 2 + 0.1, -0.06); win.add(glass);
/* 窗帘 */
const curtainMat = new THREE.MeshStandardMaterial({ color: 0x8a3a3a, roughness: 0.88, side: THREE.DoubleSide });
G.curtains = [];
[-1, 1].forEach(s => {
  const cur = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.5, 10, 12), curtainMat);
  const pos = cur.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 12 + y * 1.4) * 0.055);
  }
  pos.needsUpdate = true; cur.geometry.computeVertexNormals();
  cur.position.set(s * (winW / 2 + 0.34), 1.86, 0.16);
  cur.castShadow = true;
  win.add(cur); G.curtains.push({ mesh: cur, base: cur.position.clone(), s });
});
/* 窗帘杆 */
const rod = cyl(0.035, 0.035, winW + 1.9, brassMat, 0, 3.66, 0.14, 16, win);
rod.rotation.z = Math.PI / 2;

/* 拱窗上的圣诞双铃 */
const bells = new THREE.Group();
bells.position.set(0, winH + 0.42, 0.18);
win.add(bells);
const bellMat = brassMat;
const ribbonMat = new THREE.MeshStandardMaterial({ color: PAL.wine, roughness: 0.62 });
const ribbon1 = box(0.5, 0.055, 0.02, ribbonMat, 0, 0.28, 0.02, bells);
G.bellNodes = [];
[-1, 1].forEach((s, i) => {
  const pivot = new THREE.Group();
  pivot.position.set(s * 0.2, 0.24, 0.03);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.13, 0.19, 16, 1, true), bellMat);
  bell.position.y = -0.2; pivot.add(bell);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8, 0, 6.3, 0, 1.6), bellMat);
  cap.position.y = -0.11; pivot.add(cap);
  const clap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), bellMat);
  clap.position.y = -0.30; pivot.add(clap);
  pivot.traverse(o => { o.castShadow = true; });
  pivot.userData = { fixed: true, side: s };
  bells.add(pivot); G.bellNodes.push(pivot);
});
G.bells = bells;
hoverables.push({ obj: bells, tip: '两只黄铜铃，轻轻一碰就一起响', egg: 'bell', focus: 'window' });

/* 窗外驯鹿雪橇 */
const sleigh = new THREE.Group();
const sleighMat = new THREE.MeshStandardMaterial({ color: 0x8c2f2c, roughness: 0.6 });
const deerMat = new THREE.MeshStandardMaterial({ color: 0x5a3c28, roughness: 0.9 });
box(0.42, 0.14, 0.18, sleighMat, 0, 0, 0, sleigh);
box(0.14, 0.2, 0.16, sleighMat, -0.16, 0.14, 0, sleigh);
for (let i = 0; i < 2; i++) {
  const d = new THREE.Group(); d.position.set(0.26 + i * 0.26, 0.02, 0);
  box(0.2, 0.1, 0.09, deerMat, 0, 0, 0, d);
  box(0.07, 0.1, 0.07, deerMat, 0.11, 0.06, 0, d);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 5), deerMat);
  ant.position.set(0.13, 0.14, 0.03); ant.rotation.z = 0.4; d.add(ant);
  for (let k = 0; k < 4; k++) box(0.022, 0.1, 0.022, deerMat, -0.06 + (k % 2) * 0.14, -0.09, (k < 2 ? 0.03 : -0.03), d);
  sleigh.add(d);
}
sleigh.scale.setScalar(1.15);
sleigh.visible = false;
sleigh.position.set(-2.4, 1.35, 0.004);
win.add(sleigh);
G.sleigh = sleigh;

/* 墙角：鼠洞 / 拐杖糖 */
const mouseHole = new THREE.Group();
mouseHole.position.set(-6.9, 0.06, 0.9);
mouseHole.rotation.y = Math.PI / 2;
scene.add(mouseHole);
{
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.15, 18, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x140d09 }));
  d.position.y = 0.12; mouseHole.add(d);
  const ar = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.18, 18, 1, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xbfae8e, roughness: 0.9 }));
  ar.position.y = 0.12; mouseHole.add(ar);
  const mouse = new THREE.Group();
  const mm = new THREE.MeshStandardMaterial({ color: 0x8d8378, roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mm); body.scale.set(1.4, 0.9, 1); mouse.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mm); head.position.set(0.06, 0.03, 0); mouse.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mm); ear.position.set(0.055, 0.062, s * 0.026); mouse.add(ear);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.1, 6), mm);
  tail.position.set(-0.09, 0.01, 0); tail.rotation.z = 1.1; mouse.add(tail);
  mouse.position.set(0.02, 0.06, 0);
  mouseHole.add(mouse);
  mouseHole.userData = { egg: 'cozy', mouse };
  G.mouseHole = mouseHole;
  hoverables.push({ obj: mouseHole, tip: '墙角的鼠洞，里面住着一只小老鼠', egg: 'cozy', focus: 'fire' });
}

const candy = new THREE.Group();
candy.position.set(2.62, 0, -4.2);
scene.add(candy);
{
  const caneMat = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.55 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb4342f, roughness: 0.55 });
  cyl(0.028, 0.028, 0.82, caneMat, 0, 0.41, 0, 12, candy);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 16, Math.PI * 1.15), caneMat);
  hook.position.set(0, 0.82, 0); hook.rotation.z = -0.2; candy.add(hook);
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.0285, 0.0055, 6, 12), redMat);
    r.rotation.x = Math.PI / 2; r.position.set(0, 0.1 + i * 0.16, 0); candy.add(r);
  }
  candy.rotation.z = -0.13;
  candy.userData = { egg: 'cozy' };
  hoverables.push({ obj: candy, tip: '拐杖糖，也可以轻点一下', egg: 'cozy', focus: 'fire' });
}

/* 柴堆 */
const woodpile = new THREE.Group();
woodpile.position.set(-1.55, 0, -4.95);
scene.add(woodpile);
{
  const lm = new THREE.MeshStandardMaterial({ color: 0x453022, roughness: 0.95 });
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 4 - r; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 9), lm);
      l.rotation.z = Math.PI / 2; l.rotation.y = (Math.random() - 0.5) * 0.2;
      l.position.set(i * 0.21 - (4 - r) * 0.1, 0.1 + r * 0.19, (Math.random() - 0.5) * 0.08);
      l.castShadow = true; woodpile.add(l);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 9), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }));
      face.position.copy(l.position); face.rotation.y = Math.PI / 2; face.translateZ(-0.31); woodpile.add(face);
    }
  }
  woodpile.userData = { egg: 'wood' };
  hoverables.push({ obj: woodpile, tip: '劈好的柴，摸着还是凉的', egg: 'wood', focus: 'fire' });
}
/* ---------------------------------------------------------------- 圣诞树 */
const tree = new THREE.Group();
tree.position.set(4.95, 0, -3.95);
scene.add(tree);
G.tree = tree;

const needleMat = new THREE.MeshStandardMaterial({ color: 0x27483a, roughness: 0.92 });
const needleDark = new THREE.MeshStandardMaterial({ color: 0x1d3a2e, roughness: 0.95 });
cyl(0.15, 0.2, 0.6, woodMat, 0, 0.3, 0, 10, tree);
const layers = [
  { y: 0.72, r: 1.34, h: 1.28 },
  { y: 1.28, r: 1.16, h: 1.18 },
  { y: 1.82, r: 0.98, h: 1.08 },
  { y: 2.32, r: 0.78, h: 0.98 },
  { y: 2.78, r: 0.58, h: 0.86 },
  { y: 3.18, r: 0.38, h: 0.7 },
];
layers.forEach((L, i) => {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(L.r, L.h, 22, 3), i % 2 ? needleDark : needleMat);
  cone.position.y = L.y + L.h / 2; cone.castShadow = true; cone.receiveShadow = true;
  tree.add(cone);
});
/* 树裙 */
const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.1, 26), new THREE.MeshStandardMaterial({ map: knitTex(0x8c2f2c), color: 0xffffff, roughness: 0.98 }));
skirt.position.y = 0.06; skirt.receiveShadow = true; tree.add(skirt);

/* 灯串：190 颗 */
const lampN = 190;
const lampPos = new Float32Array(lampN * 3);
const lampCol = new Float32Array(lampN * 3);
const lampBase = [];
for (let i = 0; i < lampN; i++) {
  const t = Math.pow(i / lampN, 0.82);
  const y = 0.5 + t * 3.3;
  const rMax = 1.32 * (1 - t * 0.86) + 0.06;
  const a = i * 2.399963 + Math.random() * 0.3;
  const rr = rMax * (0.86 + Math.random() * 0.18);
  const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
  lampPos[i * 3] = x; lampPos[i * 3 + 1] = y; lampPos[i * 3 + 2] = z;
  const pal = [[1, 0.92, 0.66], [1, 0.74, 0.36], [0.86, 0.95, 1], [1, 0.6, 0.5]];
  const c = pal[i % 4];
  lampCol[i * 3] = c[0]; lampCol[i * 3 + 1] = c[1]; lampCol[i * 3 + 2] = c[2];
  lampBase.push({ x, y, z, ph: Math.random() * 6.28 });
}
const lampGeo = new THREE.BufferGeometry();
lampGeo.setAttribute('position', new THREE.BufferAttribute(lampPos, 3));
lampGeo.setAttribute('color', new THREE.BufferAttribute(lampCol, 3));
const lampMat = new THREE.PointsMaterial({
  size: 0.115, map: dotTex(0.36), vertexColors: true, transparent: true,
  blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1, sizeAttenuation: true,
});
const lamps = new THREE.Points(lampGeo, lampMat);
tree.add(lamps); G.lamps = lamps; G.lampMat = lampMat;
G.lampBase = lampBase;

/* 挂饰 */
const ornColors = [0xb4342f, 0xc9a35e, 0xe8e2d2, 0x2f6b58, 0x8c3a5e];
G.ornaments = [];
for (let i = 0; i < 46; i++) {
  const t = Math.pow(Math.random(), 0.8);
  const y = 0.62 + t * 3.1;
  const rMax = 1.28 * (1 - t * 0.85) + 0.04;
  const a = Math.random() * Math.PI * 2;
  const s = 0.045 + Math.random() * 0.042;
  const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 10), new THREE.MeshStandardMaterial({
    color: ornColors[i % ornColors.length], roughness: 0.22, metalness: 0.72,
  }));
  m.position.set(Math.cos(a) * rMax, y, Math.sin(a) * rMax);
  m.castShadow = true;
  tree.add(m); G.ornaments.push(m);
}
/* 树顶星 */
const topStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1 }));
topStar.scale.setScalar(0.95);
topStar.position.set(0, 3.98, 0);
tree.add(topStar); G.topStar = topStar;
const starLight = new THREE.PointLight(0xffd79a, 1.9, 6.5, 2);
starLight.position.set(0, 3.95, 0); tree.add(starLight); G.starLight = starLight;
const treeFill = new THREE.PointLight(0xffc98a, 0.9, 7, 2);
treeFill.position.set(0, 2.1, 0.5); tree.add(treeFill); G.treeFill = treeFill;

/* 树下礼物 */
const giftWrap = [0xb4342f, 0x2f6b58, 0xc9a35e, 0x5a4b8a];
G.gifts = [];
[[-0.95, 0.22, 0.42, 0.52], [-0.35, 0.16, 0.72, 0.4], [0.55, 0.2, 0.6, 0.46], [0.15, 0.14, 0.5, 0.36]].forEach(([x, y, w, h], i) => {
  const g = new THREE.Group(); g.position.set(x, y, 0.62 + (i % 2) * 0.2);
  const b = box(w, h, w * 0.9, new THREE.MeshStandardMaterial({ color: giftWrap[i % 4], roughness: 0.62 }), 0, 0, 0, g);
  const r1 = box(w + 0.02, h * 0.12, w * 0.92, new THREE.MeshStandardMaterial({ color: PAL.gold, roughness: 0.4, metalness: 0.5 }), 0, 0, 0, g);
  const r2 = box(w * 0.12, h + 0.02, w * 0.92, new THREE.MeshStandardMaterial({ color: PAL.gold, roughness: 0.4, metalness: 0.5 }), 0, 0, 0, g);
  r1.castShadow = r2.castShadow = true;
  g.rotation.y = (Math.random() - 0.5) * 0.6;
  g.userData = { egg: 'gift', baseY: y };
  tree.add(g); G.gifts.push(g);
});
/* 专门那个「会冒出星光」的礼盒 */
const starGift = new THREE.Group();
starGift.position.set(-1.6, 0.02, -3.35);
scene.add(starGift);
{
  const bm = new THREE.MeshStandardMaterial({ color: 0x8c2f38, roughness: 0.6 });
  const body = box(0.46, 0.34, 0.4, bm, 0, 0.17, 0, starGift);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.34, -0.2); starGift.add(lidPivot);
  box(0.48, 0.06, 0.42, bm, 0, 0.03, 0.2, lidPivot);
  box(0.5, 0.07, 0.44, new THREE.MeshStandardMaterial({ color: PAL.gold, roughness: 0.35, metalness: 0.6 }), 0, 0.03, 0.2, lidPivot);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.9 }));
  glow.position.set(0, 0.3, 0); starGift.add(glow);
  const burst = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.06, map: dotTex(0.3), color: 0xffdc92, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  starGift.add(burst);
  starGift.userData = { egg: 'gift', lid: lidPivot, glow, burst };
  hoverables.push({ obj: starGift, tip: '打开礼盒，会有一簇金色小星星升起来', egg: 'gift', focus: 'gift' });
}

/* ---------------------------------------------------------------- 扶手椅 + 靠枕 */
const chair = new THREE.Group();
chair.position.set(-4.5, 0, 1.35);
chair.rotation.y = 0.86;
scene.add(chair);
{
  const fab = new THREE.MeshStandardMaterial({ color: 0x3f5b4e, roughness: 0.96 });
  const fabDark = new THREE.MeshStandardMaterial({ color: 0x33504a, roughness: 0.96 });
  box(1.32, 0.3, 1.24, fab, 0, 0.46, 0, chair);
  box(1.32, 0.86, 0.26, fabDark, 0, 1.02, -0.5, chair);
  for (const s of [-1, 1]) {
    box(0.2, 0.5, 1.2, fab, s * 0.66, 0.72, 0.02, chair);
    const armTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 1.1, 4, 8), fab);
    armTop.rotation.x = Math.PI / 2; armTop.position.set(s * 0.66, 0.98, 0.02); chair.add(armTop);
    for (const z of [-0.46, 0.46]) {
      box(0.12, 0.34, 0.12, woodMat, s * 0.6, 0.17, z, chair);
    }
  }
  box(1.1, 0.16, 1.0, fab, 0, 0.66, 0.06, chair);   // 坐垫
  chair.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.16), new THREE.MeshStandardMaterial({ map: knitTex(0xc9a35e), color: 0xffffff, roughness: 0.95 }));
pillow.position.set(0.1, 0.92, -0.34); pillow.rotation.z = 0.24; pillow.castShadow = true;
chair.add(pillow);
pillow.userData = { egg: 'pillow', base: pillow.position.clone(), baseRot: pillow.rotation.z };
hoverables.push({ obj: pillow, tip: '靠枕被压出一个坑，是谁刚坐过', egg: 'pillow', focus: 'sofa' });
/* 椅子旁的落地灯 */
const lampGrp = new THREE.Group();
lampGrp.position.set(-5.55, 0, 2.7);
scene.add(lampGrp);
{
  cyl(0.14, 0.2, 0.05, woodDarkMat, 0, 0.03, 0, 16, lampGrp);
  cyl(0.028, 0.028, 2.5, brassMat, 0, 1.28, 0, 10, lampGrp);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.52, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0dcb4, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffb35e, emissiveIntensity: 0.35 }));
  shade.position.y = 2.62; lampGrp.add(shade);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), new THREE.MeshStandardMaterial({ color: 0xffe6bd, emissive: 0xffbe72, emissiveIntensity: 0.6 }));
  cap.rotation.x = -Math.PI / 2; cap.position.y = 2.88; lampGrp.add(cap);
  const pl = new THREE.PointLight(0xffb877, 0.85, 6.5, 2); pl.position.set(0, 2.5, 0); lampGrp.add(pl);
}

/* ---------------------------------------------------------------- 茶几 + 桌面玩具 */
const table = new THREE.Group();
table.position.set(1.55, 0, 1.25);
scene.add(table);
G.table = table;
const tableTopY = 0.6;
{
  const tm = new THREE.MeshStandardMaterial({ color: 0x6b452f, roughness: 0.42, metalness: 0.05 });
  box(2.1, 0.09, 0.98, tm, 0, tableTopY, 0, table);
  box(2.0, 0.05, 0.88, tm, 0, tableTopY - 0.1, 0, table);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = cyl(0.05, 0.06, tableTopY - 0.12, woodDarkMat, sx * 0.9, (tableTopY - 0.12) / 2, sz * 0.38, 8, table);
  }
  table.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

/* 立体书 */
const book = new THREE.Group();
book.position.set(-0.62, tableTopY + 0.05, 0.02);
table.add(book);
{
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x7c2a2a, roughness: 0.55, metalness: 0.08 });
  const pageMat = new THREE.MeshStandardMaterial({ map: paperTex(), color: 0xffffff, roughness: 0.92 });
  box(0.5, 0.035, 0.36, coverMat, 0, 0, 0, book);
  box(0.46, 0.02, 0.32, pageMat, 0, 0.026, 0, book);
  const left = new THREE.Group(); left.position.set(-0.23, 0.03, 0); book.add(left);
  const lp = box(0.23, 0.012, 0.32, pageMat, 0.115, 0, 0, left);
  const right = new THREE.Group(); right.position.set(0.23, 0.03, 0); book.add(right);
  const rp = box(0.23, 0.012, 0.32, pageMat, -0.115, 0, 0, right);
  /* 纸页立起来的小镇 */
  const pop = new THREE.Group(); pop.position.set(0, 0.03, 0); book.add(pop);
  const popMat = new THREE.MeshStandardMaterial({ map: paperTex(), color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  const popMat2 = new THREE.MeshStandardMaterial({ color: 0x2f5245, roughness: 0.9, side: THREE.DoubleSide });
  const houses = [];
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Group();
    const w = 0.1 + Math.random() * 0.05;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, w, 0.01), popMat2); b.position.y = w / 2; h.add(b);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, w * 0.6, 4), popMat); roof.position.y = w * 1.22; roof.rotation.y = Math.PI / 4; h.add(roof);
    h.position.set(-0.16 + i * 0.11, 0, -0.1 + Math.random() * 0.2);
    h.rotation.y = (Math.random() - 0.5) * 0.5;
    pop.add(h); houses.push(h);
  }
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 6), popMat2);
    t.position.set(-0.2 + i * 0.09, 0.055, 0.1 + Math.random() * 0.06); pop.add(t);
  }
  pop.scale.set(1, 0.001, 1);
  book.userData = { egg: 'santabook', left, right, pop, open: 0 };
  hoverables.push({ obj: book, tip: '点开这本书，两页纸之间会立起一座小镇', egg: 'santabook', focus: 'book' });
}

/* 旋转木马八音盒 */
const carousel = new THREE.Group();
carousel.position.set(0.18, tableTopY + 0.045, -0.06);
table.add(carousel);
{
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x8c2f38, roughness: 0.42, metalness: 0.12 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: PAL.gold, roughness: 0.3, metalness: 0.85 });
  cyl(0.26, 0.29, 0.09, baseMat, 0, 0.045, 0, 20, carousel);
  cyl(0.265, 0.265, 0.02, goldTrim, 0, 0.1, 0, 20, carousel);
  cyl(0.03, 0.03, 0.56, goldTrim, 0, 0.36, 0, 10, carousel);
  const rotor = new THREE.Group(); rotor.position.y = 0.12; carousel.add(rotor);
  cyl(0.22, 0.22, 0.02, goldTrim, 0, 0.24, 0, 18, rotor);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 14), baseMat);
  top.position.y = 0.4; rotor.add(top);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const horse = new THREE.Group();
    const hm = new THREE.MeshStandardMaterial({ color: [0xf0e6cf, 0xc9a35e, 0xe8b4a8][i % 3], roughness: 0.4, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.07, 4, 8), hm); body.rotation.z = Math.PI / 2; horse.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), hm); head.position.set(0.055, 0.028, 0); horse.add(head);
    for (let k = 0; k < 4; k++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 5), hm);
      leg.position.set(-0.03 + (k % 2) * 0.06, -0.035, (k < 2 ? 0.018 : -0.018)); horse.add(leg);
    }
    horse.position.set(Math.cos(a) * 0.21, 0.06, Math.sin(a) * 0.21);
    horse.rotation.y = -a + Math.PI / 2;
    rotor.add(horse);
  }
  carousel.userData = { egg: 'carousel', rotor, spin: 0.4 };
  hoverables.push({ obj: carousel, tip: '桌上一座小小的旋转木马，会转，也会唱歌', egg: 'carousel', focus: 'carousel' });
}

/* 胡桃夹子 */
const nut = new THREE.Group();
nut.position.set(0.72, tableTopY + 0.05, 0.08);
table.add(nut);
{
  const red = new THREE.MeshStandardMaterial({ color: 0x9c2f34, roughness: 0.42, metalness: 0.14 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x243b5e, roughness: 0.5, metalness: 0.1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0d5b8, roughness: 0.7 });
  const gold = brassMat;
  for (const s of [-1, 1]) box(0.035, 0.19, 0.05, blue, s * 0.045, 0.095, 0, nut);
  box(0.15, 0.16, 0.1, red, 0, 0.27, 0, nut);
  for (let i = 0; i < 3; i++) cyl(0.012, 0.012, 0.012, gold, 0, 0.21 + i * 0.055, 0.055, 8, nut).rotation.x = Math.PI / 2;
  const head = sph(0.075, skin, 0, 0.42, 0, 16, nut);
  head.scale.set(1, 1.08, 1);
  const jaw = new THREE.Group(); jaw.position.set(0, 0.39, 0); nut.add(jaw);
  box(0.07, 0.03, 0.07, skin, 0, -0.03, 0.02, jaw);
  box(0.15, 0.07, 0.15, red, 0, 0.5, 0, nut);      // 高帽
  cyl(0.055, 0.055, 0.03, gold, 0, 0.545, 0, 12, nut);
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.075, 0.32, 0); nut.add(arm);
    box(0.03, 0.13, 0.04, red, 0, -0.055, 0, arm);
    arm.userData.side = s;
    nut.userData['arm' + (s > 0 ? 'R' : 'L')] = arm;
  }
  /* 权杖 */
  cyl(0.008, 0.008, 0.24, gold, 0.1, 0.2, 0.02, 6, nut);
  nut.userData = Object.assign(nut.userData, { egg: 'nutcracker', jaw, spin: 0 });
  hoverables.push({ obj: nut, tip: '皇家红衣胡桃夹子，会敬礼，也会咔嗒张嘴', egg: 'nutcracker', focus: 'nutcracker' });
}

/* 曲奇盘 + 牛奶 */
const cookieGrp = new THREE.Group();
cookieGrp.position.set(0.72, tableTopY + 0.02, 0.34);
table.add(cookieGrp);
G.cookies = [];
{
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.32, metalness: 0.1 });
  cyl(0.19, 0.16, 0.022, plateMat, 0, 0.011, 0, 22, cookieGrp);
  cyl(0.14, 0.14, 0.004, new THREE.MeshStandardMaterial({ color: 0xe6dbc6, roughness: 0.4 }), 0, 0.024, 0, 20, cookieGrp);
  const cookieMat = new THREE.MeshStandardMaterial({ color: 0xb07a42, roughness: 0.85 });
  const icingMat = new THREE.MeshStandardMaterial({ color: 0xf3e8d5, roughness: 0.7 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const ck = new THREE.Group();
    const c = cyl(0.042, 0.042, 0.016, cookieMat, 0, 0.008, 0, 12, ck);
    const ic = cyl(0.03, 0.03, 0.003, icingMat, 0, 0.018, 0, 10, ck);
    ck.position.set(Math.cos(a) * 0.075, 0.03, Math.sin(a) * 0.075);
    ck.rotation.y = Math.random();
    cookieGrp.add(ck); G.cookies.push(ck);
  }
  const glass = new THREE.Group(); glass.position.set(0.36, 0, 0.02); cookieGrp.add(glass);
  cyl(0.065, 0.055, 0.17, new THREE.MeshPhysicalMaterial({ color: 0xdfeaf5, roughness: 0.05, transparent: true, opacity: 0.42, transmission: 0.6, thickness: 0.2 }), 0, 0.085, 0, 16, glass);
  const milk = cyl(0.052, 0.045, 0.13, new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.35 }), 0, 0.075, 0, 16, glass);
  G.milk = milk;
  cookieGrp.userData = { egg: 'cookies' };
  hoverables.push({ obj: cookieGrp, tip: '留给圣诞老人的姜饼，偷吃一口还会再烤一盘', egg: 'cookies', focus: 'cookies' });
}

/* 爱心密码盒 */
const heartBox = new THREE.Group();
heartBox.position.set(-0.2, tableTopY + 0.045, 0.3);
table.add(heartBox);
{
  const bm = new THREE.MeshStandardMaterial({ color: 0x7a2c34, roughness: 0.34, metalness: 0.22 });
  const gold = new THREE.MeshStandardMaterial({ color: PAL.gold, roughness: 0.26, metalness: 0.9 });
  box(0.3, 0.14, 0.24, bm, 0, 0.07, 0, heartBox);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.14, -0.12); heartBox.add(lidPivot);
  box(0.31, 0.05, 0.25, bm, 0, 0.025, 0.12, lidPivot);
  box(0.32, 0.012, 0.26, gold, 0, 0.052, 0.12, lidPivot);
  /* 盒盖上的小爱心 */
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, 0.035);
  heartShape.bezierCurveTo(0.05, 0.1, 0.13, 0.04, 0, -0.04);
  heartShape.bezierCurveTo(-0.13, 0.04, -0.05, 0.1, 0, 0.035);
  const heartMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape, { depth: 0.012, bevelEnabled: false, curveSegments: 8 }), gold);
  heartMesh.position.set(0, 0.06, 0.06); heartMesh.rotation.x = -Math.PI / 2;
  lidPivot.add(heartMesh);
  /* 盒内：照片和信 */
  const inner = new THREE.Group(); inner.position.set(0, 0.1, 0); heartBox.add(inner);
  const photoM = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.13), new THREE.MeshStandardMaterial({ map: paperTex(), color: 0xffffff, roughness: 0.9 }));
  photoM.rotation.x = -Math.PI / 2; photoM.position.set(-0.06, 0.005, 0); inner.add(photoM);
  const letterM = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.1), new THREE.MeshStandardMaterial({ map: paperTex(), color: 0xffffff, roughness: 0.92 }));
  letterM.rotation.x = -Math.PI / 2; letterM.position.set(0.065, 0.005, 0); inner.add(letterM);
  heartBox.userData = { egg: 'heartbox', lid: lidPivot, photoM };
  hoverables.push({ obj: heartBox, tip: '爱心密码盒：给照片和信设置纪念日密码', egg: 'heartbox', focus: 'heartbox' });
}

/* ---------------------------------------------------------------- 毛绒三兄妹 */
const plush = new THREE.Group();
plush.position.set(-3.15, 0, -3.5);
scene.add(plush);
G.plush = {};
{
  function bubble(mat, r, x, y, z, parent, seg = 14) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), mat);
    m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  }
  const furBear = new THREE.MeshStandardMaterial({ color: 0x7a5238, roughness: 0.98 });
  const furLion = new THREE.MeshStandardMaterial({ color: 0xc99a5e, roughness: 0.96 });
  const furBun = new THREE.MeshStandardMaterial({ color: 0xefe7db, roughness: 0.98 });

  /* 熊 */
  const bear = new THREE.Group(); bear.position.set(0, 0, 0); plush.add(bear);
  const snout = new THREE.MeshStandardMaterial({ color: 0xe0c9a8, roughness: 1 });
  bubble(furBear, 0.3, 0, 0.42, 0, bear);
  bubble(furBear, 0.22, 0, 0.78, 0.02, bear);
  bubble(furBear, 0.08, 0.15, 0.94, 0.04, bear);
  bubble(furBear, 0.08, -0.15, 0.94, 0.04, bear);
  bubble(snout, 0.1, 0, 0.74, 0.19, bear);
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.28, 0.52, 0); bear.add(arm);
    bubble(furBear, 0.095, 0, -0.12, 0, arm);
    arm.userData.side = s; bear.userData['arm' + (s > 0 ? 'R' : 'L')] = arm;
    bubble(furBear, 0.11, s * 0.14, 0.1, 0, bear);
  }
  bear.rotation.y = 0.5;
  bear.userData = Object.assign(bear.userData, { egg: 'cozy', name: 'bear' });

  /* 狮子 */
  const lion = new THREE.Group(); lion.position.set(0.72, 0, 0.42); plush.add(lion);
  bubble(furLion, 0.26, 0, 0.4, 0, lion);
  bubble(furLion, 0.19, 0, 0.72, 0.02, lion);
  const mane = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 8, 18), new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 1 }));
  mane.position.set(0, 0.74, -0.02); lion.add(mane);
  bubble(furLion, 0.085, 0, 0.72, 0.17, lion);
  lion.rotation.y = -0.45;
  lion.userData = { egg: 'cozy', name: 'lion' };

  /* 抱胡萝卜的兔子 */
  const bun = new THREE.Group(); bun.position.set(1.36, 0, -0.1); plush.add(bun);
  bubble(furBun, 0.22, 0, 0.3, 0, bun);
  bubble(furBun, 0.16, 0, 0.57, 0.02, bun);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), furBun);
    ear.position.set(s * 0.07, 0.76, 0); ear.rotation.z = s * 0.14; bun.add(ear);
    const arm = new THREE.Group(); arm.position.set(s * 0.16, 0.36, 0); bun.add(arm);
    bubble(furBun, 0.07, 0, -0.08, 0, arm);
    arm.userData.side = s; bun.userData['arm' + (s > 0 ? 'R' : 'L')] = arm;
  }
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xd97a2e, roughness: 0.85 }));
  carrot.position.set(0, 0.36, 0.16); carrot.rotation.z = 0.5; bun.add(carrot);
  bun.rotation.y = -0.8;
  bun.userData = Object.assign(bun.userData, { egg: 'cozy', name: 'bunny' });

  G.plush = { bear, lion, bun };
  hoverables.push({ obj: bear, tip: '熊会张开手臂抱你一下', egg: 'cozy', focus: 'cozy' });
  hoverables.push({ obj: lion, tip: '狮子会摇鬃点头', egg: 'cozy', focus: 'cozy' });
  hoverables.push({ obj: bun, tip: '抱着胡萝卜的兔子会挥爪', egg: 'cozy', focus: 'cozy' });
}

/* ---------------------------------------------------------------- 虎斑猫 */
const cat = new THREE.Group();
cat.position.set(0.55, 0, 2.55);
cat.rotation.y = -0.5;
scene.add(cat);
{
  const fur = new THREE.MeshStandardMaterial({ color: 0x8f6a45, roughness: 0.98 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5b4128, roughness: 0.98 });
  const coat = new THREE.MeshStandardMaterial({ color: 0x9c2f34, roughness: 0.88 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.2, 6, 12), fur);
  body.rotation.z = Math.PI / 2; body.position.set(0, 0.16, 0); body.castShadow = true; cat.add(body);
  /* 条纹 */
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.014, 6, 12, Math.PI), dark);
    s.position.set(-0.1 + i * 0.075, 0.16, 0); s.rotation.y = Math.PI / 2; cat.add(s);
  }
  const head = new THREE.Group(); head.position.set(0.24, 0.23, 0); cat.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), fur); hm.castShadow = true; head.add(hm);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), fur);
    ear.position.set(-0.01, 0.1, s * 0.06); ear.rotation.x = s * 0.2; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), new THREE.MeshBasicMaterial({ color: 0x9be36a }));
    eye.position.set(0.09, 0.02, s * 0.046); head.add(eye);
  }
  /* 圣诞小外套 */
  const coatM = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.16, 12, 1, true), coat);
  coatM.rotation.z = Math.PI / 2; coatM.position.set(-0.06, 0.16, 0); cat.add(coatM);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 6, 14), new THREE.MeshStandardMaterial({ color: 0x2f6b58, roughness: 0.7 }));
  scarf.position.set(0.16, 0.18, 0); scarf.rotation.y = Math.PI / 2; cat.add(scarf);
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.24, 4, 8), fur);
  tail.position.set(-0.22, 0.2, 0.06); tail.rotation.z = 0.7; cat.add(tail);
  for (let k = 0; k < 4; k++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.13, 8), fur);
    leg.position.set((k < 2 ? 0.12 : -0.12), 0.065, (k % 2 ? 0.06 : -0.06)); cat.add(leg);
  }
  cat.userData = { egg: 'cat', head, headBase: head.position.clone(), tail };
  hoverables.push({ obj: cat, tip: '轻点小猫，它会抬起下巴让你摸摸', egg: 'cat', focus: 'cat' });
}

/* ---------------------------------------------------------------- 墙上相框（我们的独有功能） */
const frames = [];
const frameMatGold = new THREE.MeshStandardMaterial({ color: PAL.gold, roughness: 0.32, metalness: 0.72 });
const frameSlots = [
  { x: -3.55, y: 2.62, w: 0.92, h: 0.72, ry: 0 },
  { x: -4.85, y: 2.32, w: 0.72, h: 0.9, ry: 0 },
];
frameSlots.forEach((s, i) => {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, -5.42);
  scene.add(g);
  const outer = box(s.w + 0.12, s.h + 0.12, 0.06, frameMatGold, 0, 0, 0, g);
  const mat = box(s.w, s.h, 0.03, new THREE.MeshStandardMaterial({ color: 0xf3ead6, roughness: 0.85 }), 0, 0, 0.035, g);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 0.9, s.h * 0.86), new THREE.MeshStandardMaterial({ map: paperTex(), color: 0xffffff, roughness: 0.9 }));
  pic.position.set(0, 0, 0.056); g.add(pic);
  g.userData = { egg: 'photo', pic, idx: i };
  frames.push(g);
  hoverables.push({ obj: g, tip: '相框可以换成你自己的照片，点一下就行', egg: 'photo', focus: 'photo' });
});
G.frames = frames;

/* ---------------------------------------------------------------- 星星串（我们原有功能） */
const garlands = [];
{
  const bulbGeo = new THREE.BufferGeometry();
  const pts = [], cols = [];
  const segs = [
    { y: 4.95, z: -1.35, sag: 0.55 },
    { y: 4.85, z: 2.15, sag: 0.62 },
  ];
  segs.forEach(sg => {
    for (let i = 0; i < 60; i++) {
      const t = i / 59;
      const x = -6.2 + t * 12.4;
      const y = sg.y - Math.sin(t * Math.PI) * sg.sag;
      pts.push(x, y, sg.z);
      const c = i % 3 === 0 ? [1, 0.86, 0.6] : (i % 3 === 1 ? [1, 0.72, 0.4] : [0.95, 0.95, 1]);
      cols.push(c[0], c[1], c[2]);
    }
    /* 线 */
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 24 }, (_, i) => {
        const t = i / 23;
        return new THREE.Vector3(-6.2 + t * 12.4, sg.y - Math.sin(t * Math.PI) * sg.sag, sg.z);
      })
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.011, 5, false), new THREE.MeshStandardMaterial({ color: 0x2d3a33, roughness: 0.8 }));
    scene.add(tube); garlands.push(tube);
  });
  bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  bulbGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  G.garlandMat = new THREE.PointsMaterial({ size: 0.11, map: dotTex(0.34), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1 });
  const bulbs = new THREE.Points(bulbGeo, G.garlandMat);
  scene.add(bulbs);
  G.garlands = garlands;
  G.bulbs = bulbs;
}

/* ---------------------------------------------------------------- 灯光总成 */
scene.add(new THREE.AmbientLight(0xffeedd, 0.22));
const hemi = new THREE.HemisphereLight(0x9fc0ff, 0x2a1f18, 0.42);
scene.add(hemi);

const moon = new THREE.DirectionalLight(0xa9c8ff, 1.05);
moon.position.set(-9.5, 7.4, -4.2);
moon.target.position.set(0.5, 1.0, -0.5);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -10; moon.shadow.camera.right = 10;
moon.shadow.camera.top = 9; moon.shadow.camera.bottom = -2;
moon.shadow.camera.near = 0.5; moon.shadow.camera.far = 32;
moon.shadow.bias = -0.0012;
moon.shadow.normalBias = 0.03;
scene.add(moon); scene.add(moon.target);
G.moon = moon;

const winLight = new THREE.PointLight(0x7fd0ff, 1.15, 9, 2);
winLight.position.set(-6.0, 2.6, -1.35);
scene.add(winLight);
G.winLight = winLight;

const fillWarm = new THREE.PointLight(0xffb070, 0.7, 11, 2);
fillWarm.position.set(1.4, 3.2, 1.8);
scene.add(fillWarm);

/* ================= 恢复「原来那版」的房间布局 =================
   原版：壁炉居中、圣诞树在左、拱窗在右墙、柴堆在壁炉右边、相框在背墙右侧、
        茶几与地毯摆在前景。这里只把每个物件的横向位置、朝向镜像一次，
        材质、贴图、灯光强度、交互与彩蛋逻辑一律不动。 */
(function relayoutOldRoom() {
  const flip = (o, rot) => {
    o.position.x = -o.position.x;
    if (rot) { o.rotation.y = -o.rotation.y; o.rotation.z = -o.rotation.z; }
  };
  flip(tree, true);
  flip(win, true);
  flip(table, false);
  flip(rug, false);
  flip(chair, true);
  flip(lampGrp, true);
  flip(mouseHole, true);
  flip(woodpile, false);
  flip(plush, false);
  flip(starGift, false);
  flip(cat, true);
  candy.position.x = -candy.position.x;
  candy.rotation.z = -candy.rotation.z;
  frames.forEach(g => { g.position.x = -g.position.x; });
  winLight.position.x = 6.0;
  fillWarm.position.x = -1.4;
  moon.position.x = 9.5;
  moon.target.position.x = -0.5;
})();

/* 相机初始机位 */
camera.position.set(-0.85, 2.62, 8.6);
controls.update();
G.camera = camera;
/* ---------------------------------------------------------------- 声音（WebAudio 全程序化） */
const Snd = (() => {
  let ctx = null, fireGain = null, fireSrc = null, musicGain = null, musicTimer = null, musicOn = false;
  let fireWanted = false, lastCrackle = 0;
  function ac() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
      Snd.master = master;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function noiseBuf(sec = 2) {
    const c = ac(), b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
    return b;
  }
  function startFire() {
    const c = ac();
    if (fireSrc) { fireGain.gain.value = 0; }
    const src = c.createBufferSource(); src.buffer = noiseBuf(3); src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(Snd.master); src.start();
    fireSrc = src; fireGain = g; fireWanted = true;
  }
  function setFire(level) {
    if (!ctx) return;
    if (!fireSrc) startFire();
    fireGain.gain.value = 0.055 * level;
  }
  function stopFire() {
    if (!ctx || !fireGain) return;
    fireGain.gain.value = 0; fireWanted = false;
  }
  function crackle() {
    if (!ctx || !fireGain) return;
    const now = ctx.currentTime;
    if (now - lastCrackle < 0.6) return;
    lastCrackle = now;
    const c = ac(), src = c.createBufferSource(); src.buffer = noiseBuf(0.12);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 1600; bp.Q.value = 3;
    const g = c.createGain(); g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    src.connect(bp); bp.connect(g); g.connect(Snd.master); src.start(now); src.stop(now + 0.2);
  }
  function tone(freq, dur = 0.5, type = 'triangle', vol = 0.16, when = 0) {
    const c = ac(), t0 = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
    o.connect(g); g.connect(Snd.master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function bell(f = 1046.5) { tone(f, 1.1, 'triangle', 0.13); tone(f * 1.5, 0.9, 'sine', 0.07); }
  function pop() { tone(520, 0.16, 'square', 0.05); tone(880, 0.12, 'triangle', 0.04, 0.02); }
  function click() { tone(320, 0.09, 'square', 0.045); }
  function whoosh() {
    const c = ac(), src = c.createBufferSource(); src.buffer = noiseBuf(0.5);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(380, c.currentTime);
    bp.frequency.exponentialRampToValueAtTime(2400, c.currentTime + 0.42);
    const g = c.createGain(); g.gain.setValueAtTime(0.09, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0006, c.currentTime + 0.5);
    src.connect(bp); bp.connect(g); g.connect(Snd.master); src.start(); src.stop(c.currentTime + 0.55);
  }
  function squeak() { tone(1500, 0.1, 'sine', 0.06); tone(1900, 0.08, 'sine', 0.045, 0.08); }
  const MEL = [
    [659.25, 0.0], [783.99, 0.28], [880, 0.56], [987.77, 0.84], [1046.5, 1.12],
    [987.77, 1.44], [880, 1.72], [783.99, 2.0], [659.25, 2.28],
    [587.33, 2.56], [698.46, 2.84], [783.99, 3.12], [880, 3.4], [783.99, 3.72],
  ];
  function musicBox(on) {
    if (on === musicOn) return musicOn;
    musicOn = on;
    if (!on) { clearInterval(musicTimer); musicTimer = null; if (musicGain) musicGain.gain.value = 0; return false; }
    const c = ac();
    if (!musicGain) { musicGain = c.createGain(); musicGain.gain.value = 0.5; musicGain.connect(Snd.master); }
    let i = 0;
    const step = () => {
      const [f, t] = MEL[i % MEL.length];
      tone(f, 1.5, 'triangle', 0.055);
      tone(f * 2, 1.1, 'sine', 0.022);
      i++;
      musicTimer = setTimeout(step, (MEL[(i) % MEL.length][1] - t + 1) * 400 + 40);
    };
    step();
    return true;
  }
  return { ac, setFire, stopFire, crackle, bell, pop, click, whoosh, squeak, musicBox, get musicOn() { return musicOn; }, get fireOn() { return fireWanted; } };
})();

/* ---------------------------------------------------------------- 相机预设 */
const VIEWS = {
  home: { p: [0.85, 2.62, 8.6], t: [0, 1.62, -0.6] },
  fire: { p: [2.35, 1.72, -1.55], t: [0.7, 1.35, -4.9] },
  window: { p: [-4.2, 2.2, 1.1], t: [-6.7, 2.0, -1.35] },
  tree: { p: [3.35, 2.05, 0.75], t: [4.95, 2.05, -3.95] },
  table: { p: [1.55, 1.62, 3.25], t: [1.55, 0.74, 1.25] },
  carousel: { p: [1.72, 1.18, 2.42], t: [1.73, 0.76, 1.2] },
  book: { p: [0.95, 1.16, 2.35], t: [0.95, 0.7, 1.25] },
  nutcracker: { p: [2.3, 1.14, 2.35], t: [2.27, 0.86, 1.33] },
  heartbox: { p: [1.42, 1.02, 2.45], t: [1.35, 0.7, 1.5] },
  cookies: { p: [2.3, 1.02, 2.55], t: [2.27, 0.66, 1.6] },
  gift: { p: [-0.55, 1.2, 0.35], t: [-1.6, 0.4, -3.35] },
  cat: { p: [0.55, 1.3, 4.2], t: [0.55, 0.25, 2.55] },
  cozy: { p: [-2.35, 1.35, -1.15], t: [-3.15, 0.55, -3.5] },
  photo: { p: [-4.2, 2.5, -2.55], t: [-4.2, 2.5, -5.4] },
  sofa: { p: [-2.45, 1.85, 3.1], t: [-4.5, 0.9, 1.35] },
};
let flyT = null;
/* 机位表跟着镜像一次，保证每个彩蛋的特写都还对得上物件 */
for (const k in VIEWS) { VIEWS[k].p[0] = -VIEWS[k].p[0]; VIEWS[k].t[0] = -VIEWS[k].t[0]; }
function flyTo(name, dur = 1150) {
  const v = VIEWS[name] || VIEWS.home;
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...v.p), t1 = new THREE.Vector3(...v.t);
  const start = performance.now();
  controls.enabled = false;
  if (flyT) cancelAnimationFrame(flyT);
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  (function step() {
    const k = Math.min(1, (performance.now() - start) / dur), e = ease(k);
    camera.position.lerpVectors(p0, p1, e);
    controls.target.lerpVectors(t0, t1, e);
    camera.lookAt(controls.target);
    if (k < 1) flyT = requestAnimationFrame(step);
    else { controls.enabled = true; controls.update(); flyT = null; }
  })();
  setShelf(name);
  state.view = name;
}

/* 竖屏 / 方屏要把机位往后拉，不然窗和树会被切掉 */
function homeFrame() {
  const a = innerWidth / innerHeight;
  if (a < 0.95) return { fov: 70, p: [-1.2, 3.0, 14.8], t: [0.9, 1.82, -1.9] };
  if (a < 1.45) return { fov: 50, p: [-1.8, 2.8, 12.0], t: [1.0, 1.78, -2.0] };
  return { fov: 44, p: [-1.6, 2.7, 10.9], t: [1.15, 1.68, -1.8] };
}
function applyHomeFrame(fly) {
  const h = homeFrame();
  camera.fov = h.fov;
  camera.updateProjectionMatrix();
  VIEWS.home = { p: h.p, t: h.t };
  if (fly) { flyTo('home', 650); return; }
  camera.position.set(h.p[0], h.p[1], h.p[2]);
  controls.target.set(h.t[0], h.t[1], h.t[2]);
  controls.update();
}

/* ---------------------------------------------------------------- 状态 */
const state = {
  view: 'home', lit: true, lightMode: 0, fire: 0.68, aurora: true,
  clock: true, clean: false, snd: false, eggs: new Set(), seenKey: 'xc-cottage-eggs-v2',
};
try {
  const raw = localStorage.getItem(state.seenKey);
  if (raw) JSON.parse(raw).forEach(k => state.eggs.add(k));
} catch (e) {}
const anim = {
  t: 0, sockToss: 0, nutSpin: 0, carouselBoost: 1, bookPull: 0, bookOpen: 0, bookT: 0,
  pillowPop: 0, bearT: 0, lionT: 0, bunT: 0, catT: 0, globeShake: 0, auroraHue: 0.42,
  auroraBoost: 1, candlesOn: true, garlandOn: true, cookieEaten: 0, milkLevel: 1,
  starBurst: 0, sleighT: -1, giftOpen: 0, giftT: 0, heartOpen: 0, heartT: 0, mouseT: 0,
};

/* 补登记可点区域（树、树顶星、袜子、壁炉台、礼物、窗） */
G.tree.userData.egg = 'tree';
hoverables.push({ obj: G.tree, tip: '一百九十颗小灯，一颗一颗亮起来才好看', egg: 'tree', focus: 'tree' });
G.topStar.userData.egg = 'star';
hoverables.push({ obj: G.topStar, tip: '树顶那颗八芒星，点一下会落一场星尘雨', egg: 'star', focus: 'tree' });
G.socks.forEach(s => {
  s.userData.egg = 'stocking';
  hoverables.push({ obj: s, tip: '四只针织袜，只有一只装了东西', egg: 'stocking', focus: 'fire' });
});
mantel.userData.egg = 'fire';
hoverables.push({ obj: mantel, tip: '在壁炉上上下拖，能无极调火', egg: 'fire', focus: 'fire' });
G.gifts.forEach(g => {
  g.userData.egg = 'gift';
  hoverables.push({ obj: g, tip: '树下的礼物盒', egg: 'gift', focus: 'gift' });
});
G.windowGroup.userData.egg = 'window';
hoverables.push({ obj: G.windowGroup, tip: '点拱窗换一种夜色，驯鹿会拉着雪橇经过', egg: 'window', focus: 'window' });

/* ---------------------------------------------------------------- 鸡蛋（彩蛋）表 */
const EGG_LIST = [
  { id: 'tree', ic: '🎄', label: '一键点亮圣诞树', desc: '点圣诞树或底部按钮，星光流瀑点亮并可切换三种灯效' },
  { id: 'star', ic: '⭐', label: '树顶星魔法雨', desc: '点树顶那颗八芒星，满屋落下金色星尘' },
  { id: 'fire', ic: '🔥', label: '壁炉火焰无极调节', desc: '拖滑块，或直接在壁炉上上下拖动，火势与炉光一起变' },
  { id: 'gift', ic: '🎁', label: '礼盒里的星光', desc: '打开礼盒，一簇金色小星星会随着玩具升起' },
  { id: 'santabook', ic: '📖', label: '立体书里的小镇', desc: '点桌上的书，两页纸之间会立起一座小镇与松林' },
  { id: 'carousel', ic: '🎠', label: '木马八音盒', desc: '拉近看茶几，给发条木马上劲，它会转起来并奏乐' },
  { id: 'cookies', ic: '🍪', label: '曲奇与牛奶', desc: '偷吃一块姜饼，吃完还会再烤一盘' },
  { id: 'nutcracker', ic: '💂', label: '胡桃夹子士兵', desc: '点它，会举杖敬礼并咔嗒张嘴报时' },
  { id: 'cat', ic: '🐈', label: '穿外套的虎斑猫', desc: '轻点小猫，它会抬起下巴让你摸摸' },
  { id: 'stocking', ic: '🧦', label: '袜子里的彩带', desc: '点点壁炉上的四只针织袜，每只都会抖出彩带和小礼物' },
  { id: 'window', ic: '❄️', label: '林梢上的极光', desc: '开「窗外极光」看光带起舞；点拱窗换雪景，驯鹿会拉着雪橇经过' },
  { id: 'heartbox', ic: '💌', label: '爱心密码盒', desc: '给照片和信设纪念日密码，生成一张能寄出的明信片' },
  { id: 'bell', ic: '🔔', label: '拱窗双铃', desc: '酒红丝带系着一对黄铜铃，轻点一只，两只一起响' },
  { id: 'cozy', ic: '🧸', label: '炉边的毛绒伙伴', desc: '熊会抱你，狮子点头，兔子挥爪；鼠洞和拐杖糖也能点' },
  { id: 'photo', ic: '🖼', label: '换成你的照片', desc: '墙上的相框能放进本地照片，点一下继续换下一张' },
  { id: 'candle', ic: '🕯', label: '两根没灭过的蜡烛', desc: '吹灭再点亮，屋里只剩炉火那种红光' },
  { id: 'garland', ic: '✨', label: '天花板的星星串', desc: '两串小星星，白天是暗的，碰一下全亮' },
  { id: 'globe', ic: '🌐', label: '雪景球', desc: '晃一晃，玻璃球里的雪一直落不下来' },
  { id: 'pillow', ic: '🛋', label: '沙发靠枕', desc: '靠枕被压出一个坑，抛一下又落回原位' },
  { id: 'wood', ic: '🪵', label: '壁炉边的柴堆', desc: '添一根柴，火舌一下就窜高了' },
];
const EGG_BY_ID = {};
EGG_LIST.forEach(e => { EGG_BY_ID[e.id] = e; });
const EGG_TOTAL = EGG_LIST.length;

function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), ms);
}
function markEgg(id) {
  if (!EGG_BY_ID[id]) return;
  if (!state.eggs.has(id)) {
    state.eggs.add(id);
    try { localStorage.setItem(state.seenKey, JSON.stringify([...state.eggs])); } catch (e) {}
    renderEggs();
  }
}
function renderEggs() {
  const n = state.eggs.size;
  document.getElementById('eggCount').textContent = n;
  document.getElementById('eggTotal').textContent = EGG_TOTAL;
  const badge = document.getElementById('eggBadge');
  if (badge) badge.textContent = n + '/' + EGG_TOTAL;
  const list = document.getElementById('eggList');
  list.innerHTML = EGG_LIST.map(e => `<li data-egg="${e.id}" class="${state.eggs.has(e.id) ? 'found' : ''}"><span>${e.ic}</span><div><strong>${e.label}</strong><small>${e.desc}</small></div></li>`).join('');
  list.querySelectorAll('li[data-egg]').forEach(li => {
    li.addEventListener('click', () => {
      document.getElementById('eggDrawer').classList.add('hidden');
      runEgg(li.dataset.egg);
    });
  });
  if (n >= EGG_TOTAL) showFinale();
}
let finaleShown = false;
function showFinale() {
  if (finaleShown) return;
  finaleShown = true;
  document.getElementById('finale').hidden = false;
}

/* ---------------------------------------------------------------- 灯串换色 */
const LIGHT_MODES = [
  { name: '暖金星芒', pal: [[1, 0.92, 0.66], [1, 0.74, 0.36], [1, 0.86, 0.5], [1, 0.68, 0.4]] },
  { name: '冬日霜白', pal: [[0.9, 0.96, 1], [0.78, 0.9, 1], [1, 1, 1], [0.86, 0.94, 1]] },
  { name: '星河幻彩', pal: [[1, 0.55, 0.7], [0.7, 0.85, 1], [0.75, 1, 0.85], [1, 0.85, 0.55]] },
];
function applyLightMode() {
  const pal = LIGHT_MODES[state.lightMode].pal;
  const col = G.lamps.geometry.getAttribute('color');
  for (let i = 0; i < col.count; i++) {
    const c = pal[i % pal.length];
    col.setXYZ(i, c[0], c[1], c[2]);
  }
  col.needsUpdate = true;
  const mt = document.querySelector('#btnTreeMode .lb');
  if (mt) mt.textContent = LIGHT_MODES[state.lightMode].name;
}

/* ---------------------------------------------------------------- 交互动作 */
const ACT = {
  tree() {
    state.lit = !state.lit;
    G.lampMat.opacity = state.lit ? 1 : 0.06;
    G.garlandMat.opacity = state.lit ? 1 : 0.1;
    G.starLight.intensity = state.lit ? 1.9 : 0.18;
    G.treeFill.intensity = state.lit ? 0.9 : 0.1;
    G.topStar.material.opacity = state.lit ? 1 : 0.24;
    const tt = document.querySelector('#btnTree .lb');
    if (tt) tt.textContent = state.lit ? '星光璀璨' : '夜色静默';
    document.getElementById('btnTree').classList.toggle('active', state.lit);
    Snd.bell(state.lit ? 1046.5 : 523.25);
    return state.lit ? '灯全亮了，树顶那颗星也跟着亮了一下。' : '灯熄了，只剩壁炉的光照着树。';
  },
  star() {
    anim.starBurst = 1;
    Snd.bell(1318.5);
    return '树顶星抖了一下，星尘正往下落。';
  },
  fire() {
    state.fire = state.fire > 0.66 ? 0.32 : (state.fire > 0.4 ? 0.96 : 0.7);
    document.getElementById('flameSlider').value = Math.round(state.fire * 100);
    applyFire();
    Snd.crackle();
    return state.fire > 0.8 ? '添了两根柴，火一下旺起来。' : (state.fire > 0.5 ? '火苗稳稳地烧着。' : '火只剩一点红，屋里忽然安静了。');
  },
  gift() {
    anim.giftT = anim.giftT ? 0 : 1;
    Snd.pop();
    return anim.giftT ? '盖子掀开，一簇金色小星星升起来。' : '把礼盒合上了。';
  },
  santabook() {
    anim.bookT = anim.bookT ? 0 : 1;
    Snd.bell(783.99);
    return anim.bookT ? '书页翻开，纸里立起一座小镇。' : '把书合上了，纸页轻轻响了一声。';
  },
  carousel() {
    anim.carouselBoost = 2.6;
    Snd.musicBox(true);
    return '上紧发条，木马转起来，八音盒也跟着响了。';
  },
  cookies() {
    if (anim.cookieEaten >= G.cookies.length) {
      anim.cookieEaten = 0;
      G.cookies.forEach(c => { c.visible = true; c.scale.set(1, 1, 1); });
      anim.milkLevel = 1;
      Snd.pop();
      return '盘子重新摆满了姜饼，牛奶也倒回去了。';
    }
    const c = G.cookies[anim.cookieEaten++];
    c.visible = false;
    anim.milkLevel = Math.max(0.35, 1 - anim.cookieEaten * 0.14);
    Snd.pop();
    return `吃掉第 ${anim.cookieEaten} 块姜饼，牛奶少了 ${anim.cookieEaten * 14}%。`;
  },
  nutcracker() {
    anim.nutSpin = 1;
    Snd.click(); Snd.bell(392);
    return '胡桃夹子举杖敬礼，咔嗒一声张了张嘴。';
  },
  cat() {
    anim.catT = 1;
    Snd.bell(880);
    return '小猫抬起下巴，尾巴慢慢扫了一下。';
  },
  stocking() {
    anim.sockToss = 1;
    Snd.pop();
    return '四只袜子里滚出彩带、糖和小礼物。';
  },
  window() {
    anim.auroraHue = (anim.auroraHue + 0.17) % 1;
    anim.auroraBoost = 1.7;
    anim.sleighT = 0;
    Snd.whoosh();
    return '窗外换了种夜色，驯鹿拉着雪橇从林梢掠过。';
  },
  heartbox() {
    anim.heartT = anim.heartT ? 0 : 1;
    openHeartDlg();
    return '盒子开了——照片、留言和纪念日密码都在里面。';
  },
  bell() {
    G.bellNodes.forEach((b, i) => { b.userData.swing = 1; });
    Snd.bell(1046.5); Snd.bell(830.6);
    return '两只铃一低一高地应和，丝带也跟着晃。';
  },
  cozy() {
    anim.bearT = 1; anim.lionT = 1; anim.bunT = 1;
    Snd.bell(659.25);
    return '熊张开手臂，狮子摇鬃点头，兔子挥了挥爪。';
  },
  photo() {
    if (!PHOTO.list.length) { openPhotoPicker(); return '挑一张你电脑/手机里的照片，放进这间屋子。'; }
    const ok = PHOTO.next();
    return ok ? `换成第 ${PHOTO.idx + 1} 张（共 ${PHOTO.list.length} 张），再点一次继续换。` : '照片都换过一圈，回到原来那幅素纸了。';
  },
  candle() {
    anim.candlesOn = !anim.candlesOn;
    G.candles.forEach(c => {
      c.userData.flame.visible = anim.candlesOn;
      c.userData.light.intensity = anim.candlesOn ? 0.5 : 0;
    });
    Snd.whoosh();
    return anim.candlesOn ? '两根蜡烛又亮了，光落在壁炉台的木纹上。' : '蜡烛灭了，屋里只剩火光。';
  },
  garland() {
    anim.garlandOn = !anim.garlandOn;
    G.garlandMat.opacity = anim.garlandOn ? 1 : 0.12;
    G.garlands.forEach(g => { g.material.emissiveIntensity = 1; });
    Snd.bell(anim.garlandOn ? 1318.5 : 440);
    return anim.garlandOn ? '两串星星一起亮了，光落在屋里的浮尘上。' : '星星串暗下去，只剩月光那点冷白。';
  },
  globe() {
    anim.globeShake = 1;
    Snd.bell(1046.5);
    return '晃了晃雪景球，里面的雪一直没落下来。';
  },
  pillow() {
    anim.pillowPop = 1;
    Snd.whoosh();
    return '把靠枕抛了一下，它又稳稳落回原位。';
  },
  wood() {
    anim.woodAdd = 1;
    if (state.fire < 0.5) { state.fire = 0.9; document.getElementById('flameSlider').value = 90; applyFire(); }
    Snd.crackle();
    return '往炉子里添了一根柴，火舌一下就窜高了。';
  },
};

function runEgg(id, silent) {
  const fn = ACT[id];
  if (!fn) return;
  const msg = fn();
  if (msg && !silent) toast(msg);
  markEgg(id);
}

/* ---------------------------------------------------------------- 火焰 */
function applyFire() {
  const f = state.fire;
  G.flames.forEach(m => { m.userData.k = 0.45 + f * 1.25; });
  G.fireLight.intensity = 0.35 + f * 4.6;
  if (G.fireGlow) G.fireGlow.material.opacity = 0.18 + f * 0.58;
  G.embers.material.opacity = 0.25 + f * 0.75;
  G.logs.forEach((l, i) => {
    if (l.material === logGlow) l.material.emissiveIntensity = 0.15 + f * 0.95;
  });
  document.getElementById('flameVal').textContent = Math.round(f * 100) + '%';
  const range = document.getElementById('flameSlider');
  range.style.background = `linear-gradient(90deg,#3a1d13, #e86a1c ${f * 100}%, #ffd26a)`;
  for (const c of G.candles) c.userData.flame.material.opacity = 1;
  if (state.snd && Snd.fireOn) Snd.setFire(f);
}

/* ---------------------------------------------------------------- 相框（本地照片） */
const PHOTO = {
  list: [], idx: -1,
  next() {
    if (!this.list.length) return false;
    this.idx = (this.idx + 1) % (this.list.length + 1);
    if (this.idx === this.list.length) { this.apply(null); this.idx = -1; return false; }
    this.apply(this.list[this.idx]);
    return true;
  },
  apply(url) {
    G.frames.forEach((fr, i) => {
      const tex = url ? new THREE.TextureLoader().load(url) : paperTex();
      tex.colorSpace = THREE.SRGBColorSpace;
      fr.userData.pic.material.map = tex;
      fr.userData.pic.material.color.set(0xffffff);
      fr.userData.pic.material.needsUpdate = true;
    });
    if (url) {
      try {
        const box = document.getElementById('heartPhotoPreview');
        if (box) box.src = url;
      } catch (e) {}
    }
  },
};
function openPhotoPicker() {
  const inp = document.getElementById('photoFile');
  inp.value = '';
  inp.click();
}
document.getElementById('photoFile').addEventListener('change', e => {
  const files = [...(e.target.files || [])].slice(0, 6);
  if (!files.length) return;
  files.forEach(f => {
    const r = new FileReader();
    r.onload = () => {
      PHOTO.list.push(r.result);
      if (PHOTO.list.length === 1) { PHOTO.idx = 0; PHOTO.apply(PHOTO.list[0]); }
      markEgg('photo');
      toast(`相框里放进第 ${PHOTO.list.length} 张照片`);
    };
    r.readAsDataURL(f);
  });
});

/* ---------------------------------------------------------------- 爱心密码盒 */
let heartData = { text: '', pass: '' };
try {
  const raw = localStorage.getItem('xc-cottage-heart');
  if (raw) heartData = JSON.parse(raw);
} catch (e) {}
function openHeartDlg() {
  const dlg = document.getElementById('heartDlg');
  dlg.hidden = false;
  document.getElementById('heartText').value = heartData.text || '这间屋子替你留了一整晚的灯。';
  document.getElementById('heartPass').value = heartData.pass || '';
}

/* ---------------------------------------------------------------- 提示与拾取 */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tipEl = document.getElementById('hoverTip');
let hoverObj = null, hoverT = 0, downPos = null, downT = 0;

function pick(x, y, list) {
  ndc.x = (x / innerWidth) * 2 - 1;
  ndc.y = -(y / innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(list, true);
}
function findEgg(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.egg) return o.userData.egg;
    o = o.parent;
  }
  return null;
}
function findHover(obj) {
  let o = obj;
  while (o) {
    const h = hoverables.find(h => h.obj === o);
    if (h) return h;
    o = o.parent;
  }
  return null;
}
const canvasEl = renderer.domElement;

/* 茶几的隐形点选代理：小摆件太细，点桌面任意处就能进茶几特写 */
const tableProxy = new THREE.Mesh(
  new THREE.BoxGeometry(2.55, 0.95, 1.5),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
);
tableProxy.position.set(-1.55, 0.78, 1.25);
tableProxy.userData.egg = 'santabook';
scene.add(tableProxy);
hoverables.push({ obj: tableProxy, tip: '', egg: 'santabook', focus: 'table' });

/* 所有带 egg 标记的物件都纳入可点击范围（之前 pickables 一直是空数组，导致点场景没反应） */
if (!fireplace.userData.egg) fireplace.userData.egg = 'fire';
scene.traverse(o => {
  if (!o.isMesh) return;
  let p = o, has = false;
  while (p) { if (p.userData && p.userData.egg) { has = true; break; } p = p.parent; }
  if (has) pickables.push(o);
});
canvasEl.addEventListener('pointermove', ev => {
  const now = performance.now();
  if (now - hoverT < 70) return;
  hoverT = now;
  const hits = pick(ev.clientX, ev.clientY, hoverables.map(h => h.obj));
  const h = hits.length ? findHover(hits[0].object) : null;
  if (h !== hoverObj) {
    hoverObj = h;
    canvasEl.classList.toggle('pointer', !!h);
    canvasEl.classList.toggle('ns-resize', !h && false);
    tipEl.style.display = 'none';
  }
  if (h) {
    tipEl.textContent = h.tip || '';
    tipEl.style.display = h.tip ? 'block' : 'none';
    tipEl.style.left = ev.clientX + 'px';
    tipEl.style.top = ev.clientY + 'px';
  }
});
canvasEl.addEventListener('pointerleave', () => { tipEl.style.display = 'none'; hoverObj = null; });

/* 鼠标横向拖拽 = 转视角；在壁炉上上下拖 = 调火 */
canvasEl.addEventListener('pointerdown', ev => { downPos = { x: ev.clientX, y: ev.clientY }; downT = performance.now(); });
canvasEl.addEventListener('pointerup', ev => {
  if (!downPos) return;
  const dx = ev.clientX - downPos.x, dy = ev.clientY - downPos.y;
  const moved = Math.hypot(dx, dy);
  downPos = null;
  if (moved > 9) return;
  const hits = pick(ev.clientX, ev.clientY, pickables.concat(hoverables.map(h => h.obj)));
  if (!hits.length) return;
  let id = null, h = null;
  for (const hit of hits) {
    const e = findEgg(hit.object);
    if (e) { id = e; h = findHover(hit.object); break; }
  }
  if (!id) return;
  runEgg(id);
  if (h && h.focus) flyTo(h.focus);
});

/* 在壁炉上上下拖，无极调火 */
let fireDrag = null;
canvasEl.addEventListener('pointerdown', ev => {
  const hits = pick(ev.clientX, ev.clientY, [mantel]);
  const hits2 = pick(ev.clientX, ev.clientY, G.flames);
  if (hits.length || hits2.length) {
    fireDrag = { y: ev.clientY, v: state.fire };
    controls.enabled = false;
    canvasEl.classList.add('ns-resize');
  }
});
addEventListener('pointermove', ev => {
  if (!fireDrag) return;
  const d = (fireDrag.y - ev.clientY) / 220;
  state.fire = Math.min(1, Math.max(0, fireDrag.v + d));
  document.getElementById('flameSlider').value = Math.round(state.fire * 100);
  applyFire();
  markEgg('fire');
});
addEventListener('pointerup', () => {
  if (fireDrag) {
    fireDrag = null; controls.enabled = true;
    canvasEl.classList.remove('ns-resize');
    Snd.crackle();
  }
});

/* ---------------------------------------------------------------- 茶几特写架子 */
const TABLE_VIEWS = ['table', 'carousel', 'book', 'nutcracker', 'heartbox', 'cookies'];
function setShelf(view) {
  const shelf = document.getElementById('tableShelf');
  const isTable = TABLE_VIEWS.includes(view);
  shelf.hidden = !isTable;
  document.getElementById('exitTable').classList.toggle('hidden', !isTable);
  if (isTable) {
    [...shelf.querySelectorAll('button')].forEach(b => {
      b.setAttribute('aria-current', b.dataset.view === view ? 'true' : 'false');
    });
  }
}
document.querySelectorAll('#tableShelf button').forEach(b => {
  b.addEventListener('click', () => { flyTo(b.dataset.view); Snd.click(); });
});
document.getElementById('exitTable').addEventListener('click', () => { flyTo('home'); Snd.click(); });

/* ---------------------------------------------------------------- 顶部工具 */
document.querySelectorAll('#palette input').forEach(inp => {
  inp.addEventListener('change', () => {
    wallMode = inp.value;
    const t = wallTex(PAL.wall[wallMode]);
    G.walls.forEach(w => { w.material = wallMats[wallMode]; });
    Snd.click();
    toast('墙色换成「' + WALL_LABEL[wallMode] + '」');
  });
});
function tickClock() {
  const d = new Date();
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  document.getElementById('wpDate').textContent = `${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${days[d.getDay()]} · 平安夜`;
  document.getElementById('wpTime').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
tickClock(); setInterval(tickClock, 20000);

/* ---------------------------------------------------------------- 底部 dock */
const DOCK = [
  { id: 'btnTree', ic: '🎄', label: '星光璀璨', title: '一键点亮或熄灭圣诞树' },
  { id: 'btnTreeMode', ic: '✨', label: '暖金星芒', title: '切换圣诞树灯效' },
  { id: 'btnFlame', ic: '🔥', label: '', title: '无极调节壁炉火焰' },
  { id: 'btnStar', ic: '🌟', label: '星光魔法', title: '释放星光魔法雨' },
  { id: 'btnAurora', ic: '🌌', label: '窗外极光', title: '打开或收起窗外极光' },
  { id: 'btnSleigh', ic: '🦌', label: '圣诞雪橇', title: '召唤驯鹿雪橇飞过窗外' },
  { id: 'btnFireSnd', ic: '🔊', label: '炉火声', title: '开启壁炉劈啪声' },
  { id: 'btnMusic', ic: '🎵', label: '八音盒', title: '播放柔和圣诞八音盒' },
  { id: 'btnEggs', ic: '🎁', label: '彩蛋', title: '查看全部互动彩蛋' },
  { id: 'btnClock', ic: '🕒', label: '', title: '显示或隐藏桌面时钟' },
  { id: 'btnShot', ic: '📷', label: '', title: '保存当前画面为图片' },
  { id: 'btnClean', ic: '🖼️', label: '', title: '纯净壁纸模式（按 H 恢复）' },
  { id: 'btnPhoto', ic: '🖼', label: '换照片', title: '把本地照片放进相框' },
  { id: 'btnExit', ic: '↩', label: '回到圣诞树', title: '回到拾光圣诞树' },
];
const dockEl = document.getElementById('dock');
DOCK.forEach(d => {
  if (d.id === 'btnFlame') {
    const wrap = document.createElement('div');
    wrap.id = 'btnFlame'; wrap.className = 'dock-btn flame-control'; wrap.title = d.title;
    wrap.innerHTML = `<span class="btn-ico">🔥</span><input id="flameSlider" type="range" min="0" max="100" step="0.5" value="${Math.round(state.fire * 100)}" aria-label="壁炉火焰大小"><span id="flameVal" class="flame-val">${Math.round(state.fire * 100)}%</span>`;
    wrap.addEventListener('pointerdown', e => e.stopPropagation());
    dockEl.appendChild(wrap);
    return;
  }
  const b = document.createElement('button');
  b.id = d.id; b.type = 'button'; b.className = 'dock-btn'; b.title = d.title;
  if (d.id === 'btnTree') b.classList.add('primary', 'active');
  if (d.id === 'btnAurora') b.classList.add('active');
  if (d.id === 'btnClock') b.classList.add('active');
  b.innerHTML = `<span class="btn-ico">${d.ic}</span><span class="lb">${d.label}</span>`;
  dockEl.appendChild(b);
});
document.getElementById('btnEggs').innerHTML = `<span class="btn-ico">🎁</span><span id="eggBadge" class="badge">0/${EGG_TOTAL}</span>`;

const slider = document.getElementById('flameSlider');
slider.addEventListener('input', () => {
  state.fire = +slider.value / 100;
  applyFire(); markEgg('fire');
});
slider.addEventListener('pointerdown', e => e.stopPropagation());

document.getElementById('btnTree').addEventListener('click', () => runEgg('tree'));
document.getElementById('btnTreeMode').addEventListener('click', () => {
  state.lightMode = (state.lightMode + 1) % LIGHT_MODES.length;
  applyLightMode(); markEgg('tree'); Snd.click();
  toast('灯效换成「' + LIGHT_MODES[state.lightMode].name + '」');
});
document.getElementById('btnStar').addEventListener('click', () => runEgg('star'));
document.getElementById('btnAurora').addEventListener('click', e => {
  state.aurora = !state.aurora;
  G.auroraMat.uniforms.uOn.value = state.aurora ? 1 : 0;
  e.currentTarget.classList.toggle('active', state.aurora);
  markEgg('window'); Snd.click();
  toast(state.aurora ? '窗外极光又亮起来了。' : '极光收了，只剩雪和星。');
});
document.getElementById('btnSleigh').addEventListener('click', () => {
  anim.sleighT = 0; markEgg('window'); Snd.bell(880);
  toast('驯鹿拉着雪橇，正从窗外林梢掠过。');
});
document.getElementById('btnFireSnd').addEventListener('click', e => {
  Snd.ac();
  state.snd = !state.snd;
  if (state.snd) Snd.setFire(state.fire); else Snd.stopFire();
  e.currentTarget.classList.toggle('active', state.snd);
  toast(state.snd ? '炉火声开了，注意屋子有点吵。' : '炉火声关掉了。');
});
document.getElementById('btnMusic').addEventListener('click', e => {
  Snd.ac();
  const on = Snd.musicBox(!Snd.musicOn);
  e.currentTarget.classList.toggle('active', on);
  toast(on ? '八音盒响起来了。' : '八音盒停了。');
});
document.getElementById('btnEggs').addEventListener('click', () => {
  document.getElementById('eggDrawer').classList.toggle('hidden');
  Snd.click();
});
document.getElementById('btnClock').addEventListener('click', e => {
  state.clock = !state.clock;
  document.getElementById('wpClock').classList.toggle('hidden-clock', !state.clock);
  e.currentTarget.classList.toggle('active', state.clock);
});
document.getElementById('btnShot').addEventListener('click', () => {
  const a = document.createElement('a');
  renderer.render(scene, camera);
  a.href = renderer.domElement.toDataURL('image/png');
  a.download = '松影平安夜-' + Date.now() + '.png';
  a.click();
  toast('这张画面已经存成图片了。');
  Snd.click();
});
document.getElementById('btnClean').addEventListener('click', () => setClean(true));
document.getElementById('btnPhoto').addEventListener('click', openPhotoPicker);
document.getElementById('btnExit').addEventListener('click', () => {
  try { window.parent.postMessage({ type: 'cottage-close' }, '*'); } catch (e) {}
});

function setClean(on) {
  state.clean = on;
  document.body.classList.toggle('clean', on);
  document.getElementById('restoreUi').classList.toggle('hidden', !on);
  if (on) toast('纯净壁纸模式：按 H 或点右下角恢复', 3200);
}
document.getElementById('restoreUi').addEventListener('click', () => setClean(false));
document.getElementById('eggClose').addEventListener('click', () => document.getElementById('eggDrawer').classList.add('hidden'));
document.getElementById('finaleClose').addEventListener('click', () => { document.getElementById('finale').hidden = true; });
document.getElementById('heartCancel').addEventListener('click', () => { document.getElementById('heartDlg').hidden = true; });

/* 爱心盒：保存 + 生成明信片 */
document.getElementById('heartPhoto').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const img = document.getElementById('heartPhotoPreview');
    img.src = r.result; img.hidden = false;
    heartData.photo = r.result;
    PHOTO.list.push(r.result);
    if (PHOTO.list.length === 1) { PHOTO.idx = 0; PHOTO.apply(PHOTO.list[0]); }
    markEgg('photo');
  };
  r.readAsDataURL(f);
});
document.getElementById('heartMake').addEventListener('click', () => {
  heartData.text = document.getElementById('heartText').value.trim() || '圣诞快乐。';
  heartData.pass = document.getElementById('heartPass').value.trim();
  try { localStorage.setItem('xc-cottage-heart', JSON.stringify(heartData)); } catch (e) {}
  makeCard();
  Snd.bell(1046.5);
});
document.getElementById('heartMakeClose').addEventListener('click', () => { document.getElementById('heartDlg').hidden = true; });

function makeCard() {
  const W = 1000, H = 1400;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fbf0d8'); g.addColorStop(0.6, '#f2e1c0'); g.addColorStop(1, '#e6cfa8');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#b08a52'; x.lineWidth = 4; x.strokeRect(30, 30, W - 60, H - 60);
  x.strokeStyle = 'rgba(176,138,82,.4)'; x.lineWidth = 2; x.strokeRect(44, 44, W - 88, H - 88);
  x.fillStyle = '#6b2a30';
  x.font = '600 54px Georgia, "Songti SC", serif';
  x.textAlign = 'center';
  x.fillText('松影平安夜', W / 2, 130);
  x.font = '24px Georgia, "Songti SC", serif';
  x.fillStyle = '#8a6a44';
  x.fillText('A LITTLE CHRISTMAS COTTAGE', W / 2, 172);
  /* 照片 */
  const px = W / 2 - 260, py = 230, pw = 520, ph = 520;
  x.save();
  x.translate(px + pw / 2, py + ph / 2); x.rotate(-0.02);
  x.fillStyle = '#fffdf6'; x.shadowColor = 'rgba(60,40,20,.28)'; x.shadowBlur = 24; x.shadowOffsetY = 10;
  x.fillRect(-pw / 2, -ph / 2, pw, ph);
  x.shadowColor = 'transparent';
  if (heartData.photo) {
    const im = new Image();
    const done = () => {
      x.save(); x.beginPath(); x.rect(-pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 90); x.clip();
      x.drawImage(im, -pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 90);
      x.restore();
      drawRest();
    };
    im.onload = done;
    im.onerror = () => drawRest();
    im.src = heartData.photo;
    return;
  }
  x.fillStyle = '#e9dcc4'; x.fillRect(-pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 90);
  x.fillStyle = '#b8a382'; x.font = '26px Georgia, serif';
  x.fillText('放一张照片在这里', 0, -20);
  x.restore();
  drawRest();

  function drawRest() {
    x.restore();
    /* 留言 */
    x.fillStyle = '#432c22';
    x.font = '30px Georgia, "Songti SC", serif';
    x.textAlign = 'left';
    const words = (heartData.text || '').split('');
    let line = '', y = 830;
    for (const ch of words) {
      if (x.measureText(line + ch).width > 760) { x.fillText(line, 120, y); line = ch; y += 46; }
      else line += ch;
    }
    if (line) x.fillText(line, 120, y);
    /* 密码 */
    if (heartData.pass) {
      x.fillStyle = '#7a2c34'; x.font = '600 34px Georgia, serif'; x.textAlign = 'center';
      x.fillText('纪念日密码  ' + heartData.pass.split('').join(' '), W / 2, 1150);
      x.font = '20px Georgia, serif'; x.fillStyle = '#8a6a44';
      x.fillText('把这张图发给他，让他自己解开', W / 2, 1190);
    }
    /* 火漆印 */
    const cx = W / 2, cy = 1290;
    x.beginPath(); x.arc(cx, cy, 52, 0, 7);
    x.fillStyle = '#86323c'; x.fill();
    x.strokeStyle = '#c07a72'; x.lineWidth = 5; x.beginPath(); x.arc(cx, cy, 44, 0, 7); x.stroke();
    x.fillStyle = '#e8bda8'; x.font = '36px Georgia, serif'; x.textAlign = 'center'; x.fillText('❄', cx, cy + 13);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = '松影平安夜-信笺-' + Date.now() + '.png';
    a.click();
    toast('明信片做好了，就在你的「下载」里。');
  }
}

/* ---------------------------------------------------------------- 键盘 */
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    const dlg = document.getElementById('heartDlg');
    if (!dlg.hidden) { dlg.hidden = true; return; }
    if (state.clean) { setClean(false); return; }
    flyTo('home');
  }
  if (k === 'h') setClean(!state.clean);
  if (k === 'e') document.getElementById('eggDrawer').classList.toggle('hidden');
});

/* ---------------------------------------------------------------- 动画循环 */
const clock = new THREE.Clock();
const burstGeo = new THREE.BufferGeometry();
{
  const N = 260, pos = new Float32Array(N * 3), vel = [];
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 0.6;
    pos[i * 3 + 1] = Math.random() * 0.4;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    vel.push(new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.2 + Math.random() * 2.2, (Math.random() - 0.5) * 2.2));
  }
  burstGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  G.burstVel = vel;
}
const burst = new THREE.Points(burstGeo, new THREE.PointsMaterial({ size: 0.075, map: dotTex(0.3), color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
G.topStar.parent.add(burst);
burst.position.set(0, 3.98, 0);

/* 礼物盒星屑 */
const giftBurst = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.05, map: dotTex(0.3), color: 0xffd88a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
{
  const N = 120, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 0.2;
    pos[i * 3 + 1] = Math.random() * 0.1;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
  }
  giftBurst.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
starGift.add(giftBurst);

/* 袜子彩带粒子 */
const ribbon = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.05, map: dotTex(0.35), color: 0xff9f9f, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
{
  const N = 140, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = -1 + Math.random() * 2;
    pos[i * 3 + 1] = 2.5 + Math.random() * 0.3;
    pos[i * 3 + 2] = 0.6;
    const c = [[1, 0.4, 0.4], [1, 0.85, 0.5], [0.6, 1, 0.8]][i % 3];
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  ribbon.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ribbon.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ribbon.material.vertexColors = true;
}
fireplace.add(ribbon);

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  anim.t += dt;
  const T = anim.t;

  /* 火焰跳动 */
  G.flames.forEach((m, i) => {
    const u = m.userData, k = u.k ?? 1;
    const s = Math.sin(T * u.sp * 3.4 + u.ph) * 0.16 + Math.sin(T * u.sp * 7.1 + u.ph * 2) * 0.08;
    m.scale.set(u.s * 0.74 * (0.9 + s * 0.5) * (0.55 + k * 0.5), u.s * 1.55 * (0.82 + s) * (0.5 + k * 0.62), 1);
    m.position.x = u.base.x + Math.sin(T * 1.7 + u.ph) * 0.05;
    m.position.y = u.base.y + Math.sin(T * 2.3 + u.ph) * 0.04 + (k - 0.6) * 0.16;
    m.material.opacity = 0.35 + 0.6 * Math.min(1, k);
    m.lookAt(camera.position);
  });
  /* 火星 */
  {
    const p = G.embers.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * (0.25 + (i % 5) * 0.06);
      if (y > 2.3) { y = 0.3; p.setX(i, (Math.random() - 0.5) * 1.5); }
      p.setY(i, y);
    }
    p.needsUpdate = true;
  }
  /* 火光闪 */
  const fl = state.fire;
  const flick = 0.86 + Math.sin(T * 11.3) * 0.06 + Math.sin(T * 27.7) * 0.04 + Math.sin(T * 4.1) * 0.05;
  G.fireLight.intensity = (0.35 + fl * 4.6) * flick;
  /* 灯串呼吸 */
  G.lampMat.size = 0.108 + Math.sin(T * 2.1) * 0.012 * (state.lit ? 1 : 0);
  /* 树顶星自转 + 呼吸 */
  G.topStar.scale.setScalar(0.9 + Math.sin(T * 1.6) * 0.06);
  G.topStar.material.rotation = T * 0.18;
  G.starLight.intensity = (state.lit ? 1.7 : 0.2) + Math.sin(T * 3.1) * 0.22;
  /* 星星串闪烁 */
  if (anim.garlandOn) G.garlandMat.size = 0.1 + Math.sin(T * 2.7) * 0.014;

  /* 极光 */
  G.auroraMat.uniforms.uT.value = T;
  G.auroraMat.uniforms.uHue.value = anim.auroraHue;
  anim.auroraBoost = THREE.MathUtils.lerp(anim.auroraBoost, 1, dt * 1.5);
  G.auroraMat.uniforms.uBoost.value = anim.auroraBoost;
  G.winLight.intensity = state.aurora ? 1.05 + Math.sin(T * 0.7) * 0.14 : 0.42;

  /* 窗外落雪 */
  {
    const p = G.outSnow.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) - dt * (0.16 + (i % 7) * 0.03);
      let x = p.getX(i) + Math.sin(T * 0.6 + i) * dt * 0.1;
      if (y < -0.1) { y = 3.0; x = (Math.random() - 0.5) * 1.8; }
      if (x > 0.92) x -= 1.84; else if (x < -0.92) x += 1.84;
      p.setY(i, y); p.setX(i, x);
    }
    p.needsUpdate = true;
  }
  /* 驯鹿雪橇掠过 */
  if (anim.sleighT >= 0) {
    anim.sleighT += dt * 0.22;
    G.sleigh.visible = true;
    G.sleigh.position.x = -2.6 + anim.sleighT * 5.4;
    G.sleigh.position.y = 1.5 + Math.sin(anim.sleighT * 6) * 0.055;
    if (anim.sleighT > 1.05) { anim.sleighT = -1; G.sleigh.visible = false; }
  }
  /* 袜子抖 */
  if (anim.sockToss > 0) {
    anim.sockToss = Math.max(0, anim.sockToss - dt * 0.75);
    G.socks.forEach((s, i) => {
      const u = s.userData;
      const k = anim.sockToss;
      s.rotation.z = Math.sin(T * 22 + u.ph) * 0.22 * k;
      s.position.y = u.base.y - Math.abs(Math.sin(T * 22 + u.ph)) * 0.03 * k;
    });
    ribbon.material.opacity = anim.sockToss;
    const p = ribbon.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) - dt * (0.5 + (i % 6) * 0.12);
      if (y < 0.2) y = 2.55;
      p.setY(i, y);
    }
    p.needsUpdate = true;
  } else ribbon.material.opacity = 0;

  /* 胡桃夹子 */
  if (anim.nutSpin > 0) {
    anim.nutSpin = Math.max(0, anim.nutSpin - dt * 0.85);
    nut.rotation.y = Math.sin((1 - anim.nutSpin) * Math.PI * 2) * 1.9 * anim.nutSpin;
    nut.userData.armR.rotation.z = -1.4 * Math.sin((1 - anim.nutSpin) * Math.PI) * anim.nutSpin;
    nut.userData.jaw.rotation.x = -0.5 * Math.abs(Math.sin((1 - anim.nutSpin) * Math.PI * 5)) * anim.nutSpin;
  } else {
    nut.rotation.y = THREE.MathUtils.lerp(nut.rotation.y, 0, dt * 4);
    nut.userData.armR.rotation.z = THREE.MathUtils.lerp(nut.userData.armR.rotation.z, 0, dt * 5);
    nut.userData.jaw.rotation.x = THREE.MathUtils.lerp(nut.userData.jaw.rotation.x, 0, dt * 5);
  }
  /* 木马 */
  anim.carouselBoost = THREE.MathUtils.lerp(anim.carouselBoost, 1, dt * 0.7);
  carousel.userData.rotor.rotation.y += dt * 0.55 * anim.carouselBoost;
  carousel.userData.rotor.position.y = 0.12 + Math.sin(T * 3.2) * 0.008;
  /* 立体书 */
  anim.bookOpen = THREE.MathUtils.lerp(anim.bookOpen, anim.bookT, dt * 4);
  const bo = anim.bookOpen;
  book.userData.pop.scale.set(1, Math.max(0.001, bo), 1);
  book.userData.pop.rotation.x = (1 - bo) * -1.2;
  book.userData.left.rotation.z = bo * 0.06;
  book.userData.right.rotation.z = -bo * 0.06;
  /* 爱心盒 */
  anim.heartOpen = THREE.MathUtils.lerp(anim.heartOpen, anim.heartT, dt * 4);
  heartBox.userData.lid.rotation.x = -anim.heartOpen * 1.15;
  /* 礼盒 */
  anim.giftOpen = THREE.MathUtils.lerp(anim.giftOpen, anim.giftT, dt * 4);
  starGift.userData.lid.rotation.x = -anim.giftOpen * 1.05;
  giftBurst.material.opacity = anim.giftOpen * 0.9;
  if (anim.giftOpen > 0.05) {
    const p = giftBurst.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + dt * (0.28 + (i % 5) * 0.07);
      if (y > 1.1) y = 0.1;
      p.setY(i, y);
    }
    p.needsUpdate = true;
  }
  /* 靠枕 */
  if (anim.pillowPop > 0) {
    anim.pillowPop = Math.max(0, anim.pillowPop - dt * 0.9);
    const k = anim.pillowPop;
    pillow.position.y = pillow.userData.base.y + Math.sin((1 - k) * Math.PI) * 0.16 * k;
    pillow.rotation.z = pillow.userData.baseRot + Math.sin((1 - k) * Math.PI * 2) * 0.5 * k;
  }
  /* 毛绒 */
  anim.bearT = Math.max(0, anim.bearT - dt * 0.7);
  anim.lionT = Math.max(0, anim.lionT - dt * 0.7);
  anim.bunT = Math.max(0, anim.bunT - dt * 0.7);
  if (anim.bearT > 0) {
    const k = anim.bearT;
    G.plush.bear.userData.armL.rotation.z = 1.5 * k;
    G.plush.bear.userData.armR.rotation.z = -1.5 * k;
    G.plush.bear.position.y = Math.sin((1 - k) * 8) * 0.03 * k;
  } else {
    G.plush.bear.userData.armL.rotation.z = THREE.MathUtils.lerp(G.plush.bear.userData.armL.rotation.z, 0, dt * 5);
    G.plush.bear.userData.armR.rotation.z = THREE.MathUtils.lerp(G.plush.bear.userData.armR.rotation.z, 0, dt * 5);
    G.plush.bear.position.y = THREE.MathUtils.lerp(G.plush.bear.position.y, 0, dt * 5);
  }
  if (anim.lionT > 0) {
    G.plush.lion.rotation.x = Math.sin(anim.t * 9) * 0.14 * anim.lionT;
    G.plush.lion.rotation.y = -0.45 + Math.sin(anim.t * 6) * 0.12 * anim.lionT;
  } else { G.plush.lion.rotation.x = THREE.MathUtils.lerp(G.plush.lion.rotation.x, 0, dt * 5); }
  if (anim.bunT > 0) {
    G.plush.bun.userData.armR.rotation.z = -1.2 * anim.bunT;
    G.plush.bun.userData.armL.rotation.z = 1.2 * anim.bunT;
  } else {
    G.plush.bun.userData.armR.rotation.z = THREE.MathUtils.lerp(G.plush.bun.userData.armR.rotation.z, 0, dt * 5);
    G.plush.bun.userData.armL.rotation.z = THREE.MathUtils.lerp(G.plush.bun.userData.armL.rotation.z, 0, dt * 5);
  }
  /* 猫抬头 */
  if (anim.catT > 0) {
    anim.catT = Math.max(0, anim.catT - dt * 0.5);
    const k = anim.catT;
    cat.userData.head.position.y = cat.userData.headBase.y + Math.sin((1 - k) * Math.PI) * 0.06;
    cat.userData.head.rotation.x = -0.55 * Math.sin((1 - k) * Math.PI) * k;
    cat.userData.tail.rotation.z = 0.7 + Math.sin(anim.t * 3.4) * 0.22 * k;
  } else {
    cat.userData.head.rotation.x = THREE.MathUtils.lerp(cat.userData.head.rotation.x, 0, dt * 4);
    cat.userData.tail.rotation.z = 0.7 + Math.sin(anim.t * 2.2) * 0.06;
  }
  /* 雪景球 */
  if (anim.globeShake > 0) {
    anim.globeShake = Math.max(0, anim.globeShake - dt * 1.2);
    globe.rotation.z = Math.sin(anim.t * 26) * 0.14 * anim.globeShake;
    globe.rotation.x = Math.cos(anim.t * 21) * 0.1 * anim.globeShake;
  } else { globe.rotation.z = THREE.MathUtils.lerp(globe.rotation.z, 0, dt * 5); globe.rotation.x = THREE.MathUtils.lerp(globe.rotation.x, 0, dt * 5); }
  /* 铃 */
  G.bellNodes.forEach((b, i) => {
    if (b.userData.swing > 0) {
      b.userData.swing = Math.max(0, b.userData.swing - dt * 0.5);
      b.rotation.z = Math.sin(anim.t * 9 + i) * 0.42 * b.userData.swing;
    } else b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, 0, dt * 4);
  });
  /* 星星雨 */
  if (anim.starBurst > 0) {
    anim.starBurst = Math.max(0, anim.starBurst - dt * 0.42);
    burst.material.opacity = Math.min(1, anim.starBurst * 1.6);
    const p = burstGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = G.burstVel[i];
      p.setXYZ(i, p.getX(i) + v.x * dt * 0.5, p.getY(i) + v.y * dt * 0.32, p.getZ(i) + v.z * dt * 0.5);
      if (p.getY(i) > 4.6) {
        p.setXYZ(i, (Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);
      }
    }
    p.needsUpdate = true;
  } else burst.material.opacity = 0;

  /* 牛奶水位 */
  if (G.milk) {
    G.milk.scale.y = THREE.MathUtils.lerp(G.milk.scale.y, anim.milkLevel, dt * 3);
    G.milk.position.y = 0.075 * anim.milkLevel + 0.012;
  }
  /* 小老鼠探出头 */
  if (G.mouseHole) {
    const m = G.mouseHole.userData.mouse;
    m.position.x = 0.02 + Math.sin(T * 0.37) * 0.03;
    m.position.y = 0.06 + Math.max(0, Math.sin(T * 0.9)) * 0.01;
  }
  /* 窗帘轻晃 */
  G.curtains.forEach((c, i) => {
    c.mesh.rotation.z = Math.sin(T * 0.5 + i * 2) * 0.006;
  });

  /* 相机轻微呼吸（非拖拽时） */
  if (controls.enabled && state.view === 'home') {
    camera.position.y += Math.sin(T * 0.6) * 0.00012;
  }

  if (!flyT) controls.update();
  if (LITE) renderer.render(scene, camera); else composer.render();
}
animate();

/* ---------------------------------------------------------------- 尺寸 */
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
  if (state.view === 'home' && !flyT) applyHomeFrame(false);
});

/* ---------------------------------------------------------------- 启动 */
applyHomeFrame(false);
applyFire();
applyLightMode();
renderEggs();
document.getElementById('loading').classList.add('gone');
setTimeout(() => { const l = document.getElementById('loading'); if (l) l.remove(); }, 900);
window.__cottage = { scene, camera, controls, G, ACT, runEgg, flyTo, state, anim, PHOTO, Snd, applyFire };
