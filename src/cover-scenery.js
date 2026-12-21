import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { onMapRoad } from './map-scenery.js';

const span = 28;

// 四角各两段沙袋，保留中间的通行口。地形只读，避开悬崖、建筑、水面和道路。
export function coverPlacements(game, elevation, props = []) {
  const { map } = game, points = [];
  if (map.future || !map.cover?.length) return points;
  const occupied = [...game.buildings, ...game.beacons, ...game.oil, ...(game.resourceSites || [])];
  for (const { x1, x2, y1, y2 } of map.cover) {
    if (Math.min(x2 - x1, y2 - y1) < 92) continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cornerX = (sx > 0 ? x1 : x2) + sx * 6;
      const cornerZ = (sz > 0 ? y1 : y2) + sz * 6;
      for (const alongX of [true, false]) {
        const x = cornerX + (alongX ? sx * 14 : 0), z = cornerZ + (alongX ? 0 : sz * 17);
        if (onMapRoad(map, x, z, 15) || game.isGroundBlocked(x, z, 15)) continue;
        if (occupied.some(p => Math.hypot(p.x - x, p.y - z) < (p.size || 45) * .72 + 16)) continue;
        if (props.some(p => Math.hypot(p.x - x, p.z - z) < p.width * .58 + 16)) continue;
        const edge = span / 2, dx = alongX ? edge : 0, dz = alongX ? 0 : edge;
        const low = elevation(x - dx,z - dz), high = elevation(x + dx,z + dz), h = elevation(x,z);
        if (Math.min(low, high, h) < 0 || Math.abs(low - high) > 7 || Math.abs(h - (low + high) / 2) > .8) continue;
        points.push({
          name: 'sandbags', x, z, angle: alongX ? 0 : -Math.PI / 2, pitch: Math.atan2(high - low, span),
          scale: span, width: span, heightOffset: h - .72
        });
      }
    }
  }
  return points;
}

// 圆截面向两端压扁，错缝挤压成砂袋。整张图共用一次实例绘制。
export function sandbagGeometry() {
  const pieces = [];
  const colors = ['#615f4c', '#76725a', '#79785a', '#706e5c'].map(v => new THREE.Color(v));
  const taper = (x,k) => Math.sign(x) * Math.abs(x) ** k;
  for (let level = 0; level < 3; level++) {
    const count = 5 - level;
    for (let i = 0; i < count; i++) {
      const g = new THREE.SphereGeometry(1, 8, 6);
      const { position } = g.attributes;
      const tint = colors[(i * 3 + level) % colors.length], rgb = [];
      const seed = level * 4 + i * 7;
      for (let v = 0; v < position.count; v++) {
        const a = position.getY(v), b = position.getX(v), c = position.getZ(v);
        const fold = Math.cos(seed + 5 * a + 6 * c);
        const x = 3.14 * taper(a, .69);
        const y = -1.27 * taper(b,.72) * (1 - .21 * Math.abs(a)) + fold * .09 + a * a * .12;
        const z = (2.41 - level * .095) * taper(c,.49) * (1 - .12 * Math.abs(a)) + .13 * fold;
        position.setXYZ(v,x,y,z);
        const shade = (.91 + y * .17 + fold * .069) * (1 - .39 * Math.abs(a) ** 5);
        rgb.push(tint.r * shade, tint.g * shade, tint.b * shade);
      }
      g.computeVertexNormals();
      g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      g.rotateY(.13 * Math.cos(seed)).rotateZ(.074 * Math.sin(seed))
        .translate((i - (count - 1) * .5) * 5.42, .96 + level * 1.83, .22 * Math.sin(seed))
        .scale(1 / span, 1 / span, 1 / span);
      pieces.push(g);
    }
  }
  const geometry = mergeGeometries(pieces);
  for (const g of pieces) g.dispose();
  return geometry;
}

// 缝线沿布面两侧延伸，交织纤维和褶皱在缩小时通过 mipmap 自动淡出。
export function sandbagMaterial() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const corner = Math.min(y, size - y);
    const seam = Math.abs((x % 64) - 32 - Math.sin(y * .12) * .48);
    const crease = Math.cos(x * .59 + Math.sin(y * .17)) * Math.max(0, 1 - corner / 39);
    const grain = Math.sin(x * 78.71 + y * 36.91) * 43758.5453;
    const fiber = ((x + y * 3) % 4 < 2 ? 8 : -12) + 33 * (grain - Math.floor(grain));
    const shade = seam < 1.1 ? (y % 6 < 3 ? 240 : 108) : 191 + fiber + crease * 31;
    const i = 4 * (y * size + x);
    pixels[i] = pixels[i+1] = pixels[i+2] = shade;
    pixels[i+3] = 255;
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: '野战掩体织物', map, bumpMap:map, bumpScale:.18, roughness:.99, vertexColors:true
  });
}
