import * as THREE from 'three';
import { bakeFinish } from './procedural-finishes.js';
import { formaShell } from './forma-world.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const surfaces = new Map();

export function surfaceMaps(kind = 'coating') {
  if (surfaces.has(kind)) return surfaces.get(kind);
  const { width, height, color, normal, rough } = bakeFinish(kind);
  const texture = (data, srgb = false) => {
    const t = new THREE.DataTexture(data, width, height); t.wrapS = THREE.RepeatWrapping; t.wrapT = kind === 'marineHull' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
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
  return formaShell(size,radius);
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
