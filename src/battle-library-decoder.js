import { MeshoptDecoder as wasmDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// 立即接管初始化失败，避免严格 CSP 下产生未处理的 Promise 拒绝。
// 仅在无法使用 WASM 时，给自带战场模型启用上游 JavaScript 参考解码器。
const wasmReady = wasmDecoder.supported
  ? wasmDecoder.ready.then(() => wasmDecoder, () => null)
  : Promise.resolve(null);

export async function getBattleLibraryDecoder() {
  return await wasmReady || (await import('./vendor/meshopt-decoder-reference.js')).MeshoptDecoder;
}
