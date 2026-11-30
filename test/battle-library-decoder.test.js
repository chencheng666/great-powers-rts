import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { MeshoptDecoder as wasmDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { getBattleLibraryDecoder } from '../src/battle-library-decoder.js';
import { MeshoptDecoder as jsDecoder } from '../src/vendor/meshopt-decoder-reference.js';

const project = new URL('../', import.meta.url);
const asset = 'assets/models/battle-library-compact.glb';

test('可用时保留 WASM 快路径；回退解码与真实战场库的 WASM 输出逐字节一致', async () => {
  assert.equal(await getBattleLibraryDecoder(), wasmDecoder);
  const glb = await readFile(new URL(asset, project));
  const jsonLength = glb.readUInt32LE(12), binOffset = 28 + jsonLength;
  const { bufferViews } = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength));
  let decoded = 0;
  for (const item of bufferViews) {
    const ext = item.extensions?.EXT_meshopt_compression;
    if (!ext) continue;
    const offset = binOffset + (ext.byteOffset ?? 0);
    const args = [ext.count, ext.byteStride, glb.subarray(offset, offset + ext.byteLength), ext.mode, ext.filter];
    const expected = await wasmDecoder.decodeGltfBufferAsync(...args);
    const actual = await jsDecoder.decodeGltfBufferAsync(...args);
    assert.equal(Buffer.compare(actual, expected), 0, '压缩视图 ' + decoded + ' 的解码结果不一致');
    decoded++;
  }
  assert.ok(decoded > 0, '必须实际验证压缩视图');
});

const fallbackFixture = `
  import assert from 'node:assert/strict';
  import { readFile } from 'node:fs/promises';
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
  import { BATTLE_MODEL_NAMES } from './src/battle-model-manifest.js';
  let blockedCalls = 0;
  if (process.argv[1] === 'absent') globalThis.WebAssembly = undefined;
  if (typeof WebAssembly === 'object') {
    WebAssembly.instantiate = async () => {
      blockedCalls++;
      throw new WebAssembly.CompileError('WebAssembly compilation blocked by Content Security Policy');
    };
  }
  const { getBattleLibraryDecoder } = await import('./src/battle-library-decoder.js');
  const { MeshoptDecoder: jsDecoder } = await import('./src/vendor/meshopt-decoder-reference.js');
  const decoder = await getBattleLibraryDecoder();
  assert.equal(decoder, jsDecoder);
  assert.equal(await getBattleLibraryDecoder(), jsDecoder);
  assert.equal(blockedCalls, typeof WebAssembly === 'object' ? 1 : 0);
  const glb = await readFile('${asset}');
  const input = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
  const gltf = await new GLTFLoader().setMeshoptDecoder(decoder).parseAsync(input, '');
  for (const name of BATTLE_MODEL_NAMES) assert.ok(gltf.scene.getObjectByName(name), '模型 ' + name + ' 不存在');
  let meshes = 0;
  gltf.scene.traverse(node => {
    if (!node.isMesh) return;
    assert.ok(node.geometry.attributes.position.count > 0);
    meshes++;
  });
  assert.ok(meshes > 0);
`;

for (const [scenario, mode] of [['被 CSP 拒绝', 'blocked'], ['不可用', 'absent']]) {
  test('WebAssembly ' + scenario + '时，Three.js 可用回退载入完整战场模型库', () => {
    const result = spawnSync(process.execPath, [
      '--unhandled-rejections=strict', '--input-type=module', '--eval', fallbackFixture, mode
    ], { cwd: project, encoding: 'utf8', timeout: 15_000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  });
}

test('公开许可副本匹配根许可，且保留 0 A.D. 和解码器的完整授权', async () => {
  const read = path => readFile(new URL(path, project), 'utf8');
  const canonical = await read('THIRD-PARTY-ASSETS.txt');
  assert.equal(await read('public/assets/licenses/third-party-assets.txt'), canonical);
  assert.match(canonical, /Wildfire Games/);
  assert.ok(canonical.includes(await read('src/vendor/MESHOPTIMIZER-LICENSE.txt')));
});
