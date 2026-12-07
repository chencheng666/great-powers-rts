// 用 Forma 0.4.6 的 eval --scene --strict --out finger.glb 编译 cai-finger.forma，再将 GLB 烘为游戏共用的顶点色网格。
import { readFile, writeFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Vector3 } from 'three';
const output = {finger:'cai-pier-mesh',quay:'cai-quay-mesh'}[process.argv[3] ?? 'finger'];
if (!output) throw new Error('请选择 finger 或 quay 构件');
const bytes = await readFile(process.argv[2]);
const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
const data = { positions: [], normals: [], colors: [], indices: [] };
scene.updateMatrixWorld(true);
scene.traverse(part => {
  if (!part.isMesh) return;
  const mesh = part.geometry.clone().applyMatrix4(part.matrixWorld);
  const base = data.positions.length / 3;
  for (let i = 0; i < mesh.attributes.position.count; i++) {
    for (const [key, attribute] of [['positions', 'position'], ['normals', 'normal']]) {
      const vector = new Vector3().fromBufferAttribute(mesh.attributes[attribute], i);
      data[key].push(...vector.toArray().map(value => Number(value.toFixed(4))));
    }
    data.colors.push(...part.material.color.toArray().map(value => Math.round(value * 255)));
  }
  data.indices.push(...Array.from(mesh.index.array, index => index + base));
});
await writeFile(new URL(`../src/${output}.json`, import.meta.url), JSON.stringify(data)+'\n');
