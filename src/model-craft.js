import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const surfaces = new Map();
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

export function surfaceMaps(kind = 'coating') {
  if (surfaces.has(kind)) return surfaces.get(kind);
  const aircraft = kind === 'aircraft', armor = kind === 'armor' || kind === 'armorCamo', size = aircraft || armor ? 256 : 128, color = new Uint8Array(size * size * 4), normal = new Uint8Array(color.length), rough = new Uint8Array(color.length);
  const hull = kind === 'marineHull';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, grain = noise(x, y), fabric = ['fabric','uniform'].includes(kind), rubber = kind === 'rubber';
    const weave = fabric ? ((x % 4 < 2) === (y % 4 < 2) ? 1 : -1) : 0;
    const scratch = !fabric && !rubber && x % 47 === 0 && y % 19 < 11;
    const panelX = x % 64, panelY = y % 64;
    const seam = aircraft && (panelX < 2 || panelY < 2);
    const rivet = aircraft && ((panelX === 6 || panelX === 57) && panelY % 16 < 2 || (panelY === 6 || panelY === 57) && panelX % 16 < 2);
    const panelTone = aircraft ? noise(Math.floor(x / 64), Math.floor(y / 64)) * 20 - 12 : 0;
    const value = (aircraft ? 226 : 244) + grain * 8 + weave * 2 + panelTone - (scratch ? 22 : 0) - (seam ? 55 : rivet ? 35 : 0);
    color[i] = color[i + 1] = color[i + 2] = value; color[i + 3] = 255;
    if (kind === 'uniform') {
      const field=Math.sin(x*.13+Math.sin(y*.12)*2)+Math.cos(y*.16+Math.cos(x*.08)*2)+noise(Math.floor(x/7),Math.floor(y/7))*.65;
      const tone=field>.8?[.91,.94,.82]:field<-.65?[.46,.53,.44]:[.69,.76,.61];
      color[i]=value*tone[0];color[i+1]=value*tone[1];color[i+2]=value*tone[2];
    }
    normal[i] = 128 + (aircraft && panelX < 3 ? panelX < 1 ? -26 : 26 : fabric ? weave * 13 : (grain - .5) * 13);
    normal[i + 1] = 128 + (aircraft && panelY < 3 ? panelY < 1 ? -26 : 26 : fabric ? (y % 4 < 2 ? 1 : -1) * 13 : (noise(x + 1, y) - .5) * 13);
    normal[i + 2] = normal[i + 3] = 255;
    rough[i] = rough[i + 1] = rough[i + 2] = (fabric || rubber ? 235 : aircraft ? 170 + panelTone : 185) + grain * 18 + (seam ? 35 : 0); rough[i + 3] = 255;
    if (armor) {
      const patch = noise(Math.floor(x / 17), Math.floor(y / 23));
      const streak = Math.pow(Math.max(0, Math.sin(x * .21 + noise(Math.floor(y / 35), 7) * 3)), 12);
      const chip = noise(x, y + 91) > .96 && patch > .65;
      const tone = 234 + grain * 14 - streak * 13 - patch * 7 + (chip ? 12 : 0);
      color[i] = color[i + 1] = color[i + 2] = Math.min(255, tone);
      normal[i] = 128 + (grain - .5) * 20 + (chip ? 22 : 0);
      normal[i + 1] = 128 + (noise(x + 1, y) - .5) * 20 - streak * 8;
      rough[i] = rough[i + 1] = rough[i + 2] = chip ? 95 : 205 + grain * 29 - streak * 36;
      if(kind==='armorCamo'){
        const field=Math.sin(x*.045+Math.sin(y*.039)*1.9)+Math.cos(y*.051+x*.021)+noise(Math.floor(x/26),Math.floor(y/22))*.5;
        const palette=field>.72?[.83,.87,.67]:field<-.55?[.39,.46,.35]:[.62,.7,.48];
        color[i]*=palette[0];color[i+1]*=palette[1];color[i+2]*=palette[2];
      }
    }
    if (hull) {
      // 纵向是船长，竖向是从龙骨到舷缘的高度。板缝交错，水痕沿舷侧向下变淡。
      const height = y / (size - 1);
      const band = THREE.MathUtils.smoothstep(height, .29, .34);
      const plating = Math.floor(y / 32);
      const panel = (x + (plating % 2) * 9) % 32;
      const joint = panel === 0 || y % 32 === 0;
      const drip = Math.max(0, 1 - Math.abs(panel - 2) / 3) * ((y % 32) / 32);
      const light = 156 + 81 * band + grain * 8 - (joint ? 14 : 0) - drip * 24;
      color[i] = light;
      color[i + 1] = light + (1 - band) * 4 - drip * 4;
      color[i + 2] = light + (1 - band) * 8 - drip * 9;
      normal[i] = 128 + (panel === 0 ? -12 : panel === 1 ? 12 : 0);
      normal[i + 1] = 128 + (y % 32 === 0 ? -10 : y % 32 === 1 ? 10 : 0);
      rough[i] = rough[i + 1] = rough[i + 2] = 153 + band * 58 + grain * 12 - drip * 22;
    }
    if(kind==='deck'){
      const rib=((x+y)%16<2||(x-y+size)%16<2),seam=x%64<1||y%64<1;
      color[i]=color[i+1]=color[i+2]=231+grain*12-(rib?18:0)-(seam?30:0);
      normal[i]=128+(rib?22:-3);normal[i+1]=128+(rib?-18:3);
      rough[i]=rough[i+1]=rough[i+2]=rib?185:235+grain*15;
    }
  }
  const texture = (data, srgb = false) => {
    const t = new THREE.DataTexture(data, size, size); t.wrapS = THREE.RepeatWrapping; t.wrapT = hull ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const maps = { map: texture(color, true), normalMap: texture(normal), roughnessMap: texture(rough) };
  maps.map.userData.surfaceKind=kind;
  surfaces.set(kind, maps); return maps;
}

export function craftedMaterial(name, color, kind = 'coating', roughness = .75, metalness = .15) {
  const fabric=['fabric','uniform'].includes(kind);
  return new THREE.MeshStandardMaterial({ name, color, ...surfaceMaps(kind), normalScale: new THREE.Vector2(fabric ? .35 : .22, fabric ? .35 : .22), roughness, metalness });
}

export function roundedPart(size, radius = .035) {
  return new RoundedBoxGeometry(...size, 1, Math.min(radius, Math.min(...size) * .35));
}

export function bodyLoft(sections, segments = 20) {
  const positions = [], uv = [], indices = [];
  const bottom = sections[0][0], span = sections.at(-1)[0] - bottom;
  for (let row = 0; row < sections.length; row++) {
    const [y, rx, rz, cx = 0] = sections[row];
    for (let i = 0; i <= segments; i++) {
      const angle = (i % segments) * Math.PI * 2 / segments;
      positions.push(cx + Math.cos(angle) * rx, y, Math.sin(angle) * rz); uv.push(i / segments, span ? (y - bottom) / span : 0);
      if (row && i) { const a = row * (segments + 1) + i, b = a - segments - 1; indices.push(a - 1, a, b - 1, b - 1, a, b); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(indices); g.computeVertexNormals();
  // 展开贴图要保留首尾两列 UV；同一条接缝两侧仍应使用一致的曲面法线。
  const normal = g.attributes.normal, first = new THREE.Vector3(), last = new THREE.Vector3();
  for (let row = 0; row < sections.length; row++) {
    const left = row * (segments + 1), right = left + segments;
    first.fromBufferAttribute(normal, left).add(last.fromBufferAttribute(normal, right)).normalize();
    normal.setXYZ(left, first.x, first.y, first.z);
    normal.setXYZ(right, first.x, first.y, first.z);
  }
  return g;
}

export function mergeParts(group) {
  const batches = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh) { mergeParts(mesh); continue; }
    mesh.updateMatrix(); const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(); geometry.applyMatrix4(mesh.matrix);
    for (const key of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv'].includes(key)) geometry.deleteAttribute(key);
    if (!batches.has(mesh.material)) batches.set(mesh.material, []); batches.get(mesh.material).push(geometry);
    group.remove(mesh); mesh.geometry.dispose();
  }
  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries, false);
    // 只有位置、法线和 UV 同时一致才共用顶点，保留硬边、贴图接缝与关节分组。
    const indexed = mergeVertices(merged, 1e-5); merged.dispose();
    const mesh = new THREE.Mesh(indexed, material); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    geometries.forEach(g => g.dispose());
  }
  return group;
}
