import * as THREE from 'three';

function matrixChanged(array, offset, matrix) {
  // GPU 使用单精度；直接与 JS 双精度比较会让静止模型每帧都被误判为移动。
  const values = matrix.elements;
  for (let i = 0; i < 16; i++) if (array[offset + i] !== Math.fround(values[i])) return true;
  return false;
}

function markChangedRange(attribute, start, end) {
  // 两次模拟更新之间可能尚未绘制，前一次待上传的范围也必须保留。
  const pending = attribute.updateRanges[0];
  if (pending) {
    end = Math.max(end, pending.start + pending.count);
    start = Math.min(start, pending.start);
    pending.start = start;
    pending.count = end - start;
  } else {
    attribute.addUpdateRange(start, end - start);
  }
  attribute.needsUpdate = true;
}

// 原模型保留关节与选取；不适用实例绘制的部件继续由原模型渲染。
export class ArmyBatches {
  constructor(scene) {
    this.scene = scene;
    this.batches = new Map();
    this.sourceBatches = new WeakMap();
    this.masked = [];
    this.originalMasks = [];
    this.frame = 0;
    this.stats = { sources: 0, batches: 0 };
  }

  restore() {
    for (let i = 0; i < this.masked.length; i++) this.masked[i].layers.mask = this.originalMasks[i];
    this.masked.length = this.originalMasks.length = 0;
  }

  batchFor(mesh) {
    let batch = this.sourceBatches.get(mesh);
    if (batch && !batch.retired && batch.geometry === mesh.geometry && batch.material === mesh.material &&
        batch.castShadow === mesh.castShadow && batch.receiveShadow === mesh.receiveShadow) return batch;
    const key = `${mesh.geometry.uuid}:${mesh.material.uuid}:${Number(mesh.castShadow)}:${Number(mesh.receiveShadow)}`;
    batch = this.batches.get(key);
    if (!batch) {
      batch = { geometry: mesh.geometry, material: mesh.material, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow,
        sources: [], mesh: null, capacity: 0, usedAt: this.frame };
      this.batches.set(key, batch);
    }
    this.sourceBatches.set(mesh, batch);
    return batch;
  }

  update(entries, visibleIds) {
    this.restore();
    this.frame++;
    let sources = 0, batchCount = 0;
    for (const entry of entries) {
      if (entry.entity.kind !== 'unit' || !entry.model.visible) continue;
      const inFrame = visibleIds.has(entry.entity.id);
      entry.model.traverseVisible(mesh => {
        // 一次遍历同时更新在镜头内的父子变换。隐藏 LOD 和镜头外的缓冲区不计算矩阵。
        if (inFrame) mesh.updateWorldMatrix(false, false, true);
        if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material) ||
            mesh.material.transparent || mesh.material.opacity < 1 || mesh.morphTargetInfluences?.length ||
            mesh.customDepthMaterial || mesh.customDistanceMaterial || mesh.renderOrder !== 0 || mesh.layers.mask !== 1) return;
        // 镜像部件须保留原始绘制才能翻转正反面，合并进正向实例会错误剔除舰岛等外壳。
        if (inFrame && mesh.matrixWorld.determinant() < 0) return;
        this.masked.push(mesh);
        this.originalMasks.push(mesh.layers.mask);
        mesh.layers.set(1);
        if (!inFrame) return;
        const batch = this.batchFor(mesh);
        batch.sources.push(mesh);
        sources++;
      });
    }
    for (const [key, batch] of this.batches) {
      const meshes = batch.sources;
      if (!meshes.length) {
        batch.mesh.visible = false;
        batch.mesh.count = 0;
        if (this.frame - batch.usedAt > 120) {
          this.scene.remove(batch.mesh);
          batch.mesh.dispose();
          batch.retired = true;
          batch.mesh = batch.geometry = batch.material = null;
          this.batches.delete(key);
        }
        continue;
      }
      if (batch.capacity < meshes.length) {
        if (batch.mesh) { this.scene.remove(batch.mesh); batch.mesh.dispose(); }
        batch.capacity = Math.max(8, 2 ** Math.ceil(Math.log2(meshes.length)));
        const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, batch.capacity);
        mesh.name = '军团共享绘制';
        mesh.castShadow = batch.castShadow;
        mesh.receiveShadow = batch.receiveShadow;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        batch.mesh = mesh;
      }
      const instances = batch.mesh, attribute = instances.instanceMatrix;
      let first = meshes.length, last = -1;
      for (let i = 0; i < meshes.length; i++) {
        const matrix = meshes[i].matrixWorld;
        if (!matrixChanged(attribute.array, i * 16, matrix)) continue;
        instances.setMatrixAt(i, matrix);
        first = Math.min(first, i);
        last = i;
      }
      if (last >= first) markChangedRange(attribute, first * 16, (last + 1) * 16);
      instances.visible = true;
      instances.count = meshes.length;
      meshes.length = 0;
      batch.usedAt = this.frame;
      batchCount++;
    }
    this.stats = { sources, batches: batchCount };
  }

  dispose() {
    this.restore();
    for (const batch of this.batches.values()) { this.scene.remove(batch.mesh); batch.mesh.dispose(); }
    this.batches.clear();
    this.sourceBatches = new WeakMap();
  }
}

export function armyRenderBudget(quality, count, pixelRatio = 1, viewport = {}, mobile = false) {
  const dense = count > 144;
  // 高分屏的小规模战斗补足细节；团战和大视口仍受像素总量约束。
  const limit = mobile ? 1.5 : quality === 'standard' ? (dense ? 1 : 1.5) : (dense ? 1.25 : 2);
  const pixels = Math.max(1, (viewport.width || 1) * (viewport.height || 1));
  const pixelBudget = quality === 'standard' ? 3_000_000 : 5_000_000;
  return {
    pixelRatio: Math.min(pixelRatio, limit, Math.max(1, Math.sqrt(pixelBudget / pixels))),
    shadowSize: quality === 'standard' || dense || mobile ? 2048 : 4096,
    shadowInterval: dense ? 50 : 0,
  };
}
