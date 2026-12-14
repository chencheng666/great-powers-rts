import * as THREE from 'three';
import { surfaceMaps } from './model-craft.js';

function paint(data, width, height) {
  const map = new THREE.DataTexture(data,width,height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// 风挡沿放样截面的弧长铺开，每侧三窗，边缘绘制密封条和灰白窗框。
let glazing;
export function transportGlass() {
  if (glazing) return glazing;
  const data = new Uint8Array(256 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) {
    const i = (y*256+x)*4;
    const altitude = (x%86)/86;
    const edge = Math.min(x%86,85-x%86,y,63-y);
    const reflection = 38 * altitude + Math.max(0,1-Math.abs(y-.28*x-8)/8) * 28;
    const c = edge < 2 ? 162 : edge < 6 ? 23 : 21 + reflection;
    data[i] = c; data[i+1] = c + (edge < 6 ? 8 : 35);
    data[i+2] = c + (edge < 6 ? 10 : 54); data[i+3] = 255;
  }
  return glazing = paint(data,256,64);
}

// 机身左、右两侧各一份正向编号，不依赖系统字体。
const serial = [
  [14,17,16,23,17,17,14], [30,17,17,30,16,16,16], [0,0,0,14,0,0,0],
  [14,17,19,21,25,17,14], [31,16,16,30,1,17,14],
];
function stencil(x, y) {
  if (x < 0 || x >= 120 || y < 0 || y >= 21) return false;
  return serial[Math.floor(x/24)][6-Math.floor(y/3)] & (16 >> Math.floor((x%24)/4));
}

let cargo;
export function cargoPaint() {
  if (cargo) return cargo;
  const skin = surfaceMaps('aircraft').map.image.data;
  const data = new Uint8Array(1024*256*4);
  // 机背、机腹、翼尖与尾徽使用同一套冷灰色阶，保留可辨认的浅色舷号。
  const graphite = [101,111,118], lower = [78,87,94], trim = [116,126,131];
  const dark = [40,50,57], gray = [69,78,84], ink = [191,198,197];
  for (let y=0;y<256;y++) for(let x=0;x<1024;x++) {
    const i = (y * 1024 + x) * 4;
    const grain = skin[(y*256 + x%256)*4] / 239;
    let tint = graphite;
    if (x < 768) {
      const h = Math.min(y,255-y), sweep = h - Math.max(0,305-x)*.124;
      if (sweep < 60) tint = lower;
      if (sweep >= 51 && sweep < 56) tint = trim;
      if (x > 732) tint = dark;
      if (x > 328 && x < 485 && h >= 72 && h < 80 && x%31 < 16) tint = dark;
      if (x > 617 && x < 651 && h > 53 && h < 89) {
        const edge = Math.min(x-617,651-x,h-53,89-h);
        tint = edge <= 2 ? gray : h > 75 && h < 83 && x > 625 && x < 643 ? dark : graphite;
      }
      if (stencil(y > 127 ? 607-x : x-489,h-65)) tint = ink;
      if (x > 210 && x < 292 && h >= 61 && h <= 84) {
        const d = x + Math.abs(h-72)*1.65;
        if ((d>244 && d<254) || (d>262 && d<272)) tint=trim;
      }
    } else if (y >= 128) {
      const stripe = y + (x-768)*.16;
      tint = stripe < 164 ? graphite : stripe < 172 || stripe > 245 ? trim : lower;
      const d = x + Math.abs(y-204)*1.2;
      if ((d>904 && d<923) || (d>938 && d<957)) tint = ink;
    } else if (y < 11 || y > 116) tint = y < 7 || y > 120 ? lower : trim;
    for(let c=0;c<3;c++)data[i+c] = Math.min(255,grain*tint[c]);
    data[i+3]=255;
  }
  cargo = paint(data,1024,256);
  cargo.userData.surfaceKind = 'cargo';
  cargo.channel = 1;
  return cargo;
}

// 第一套 UV 留给通用蒙皮，第二套用于货运涂装，合批前先按部件分区。
export function layoutCargo(root, body, tail, shell) {
  for (const part of root.children) {
    if (part.material !== shell) continue;
    const {uv,position:p} = part.geometry.attributes;
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      if (part.geometry === body) uv.setXY(i, (3 + 761*(x+7)/13.6)/1024, uv.getX(i));
      else if (part.position.x > 6.5) uv.setXY(i, (748+x*40)/1024,(128+y*55)/256);
      else if (part.geometry === tail) uv.setXY(i, (774+240*(x+6.7)/2.1)/1024,(132+120*(y-1.3)/2.65)/256);
      else uv.setXY(i, (780 + 230 * THREE.MathUtils.clamp((x+7.5)/15,0,1))/1024,
        (64+7.8*THREE.MathUtils.clamp(z,-7.7,7.7))/256);
    }
  }
  root.userData.cargoLivery = 'GP-05';
}
