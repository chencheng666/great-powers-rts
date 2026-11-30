import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createModernAircraft } from '../src/aircraft-models.js';
import { createAmphibiousModel } from '../src/amphibious-model.js';
import { createFuelSupportModel } from '../src/fuel-support-models.js';
import { refineNavalHull } from '../src/naval-presentation.js';
import { syncOpenAssetLOD } from '../src/open-assets.js';

function triangles(root) {
  let total = 0;
  root.traverseVisible(mesh => {
    if (mesh.isMesh) total += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  });
  return total;
}

test('两栖舰闭合跳板和近远两档舾装共享船体，通行标线在甲板宽度以内', () => {
  const model = createAmphibiousModel(), entry = { model }, ramp = model.getObjectByName('landing_ramp');
  const marks = model.children.find(mesh => mesh.material?.name === '两栖甲板标线');
  const markBounds = new THREE.Box3().setFromObject(marks);
  assert.ok(markBounds.min.z >= -3.9 && markBounds.max.z <= 3.9);
  assert.ok(markBounds.max.x - markBounds.min.x > 20);
  assert.ok(new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).z <= 8.05);
  assert.equal(ramp.rotation.z, -Math.PI / 2);
  const near = triangles(model);
  syncOpenAssetLOD(entry, 'far');
  assert.ok(triangles(model) < near * .6);
  assert.equal(ramp.visible, true);
  syncOpenAssetLOD(entry, 'near');
  assert.equal(triangles(model), near);
});

test('五类通用舰壳和薄甲板保持双批次，合计不超过一千个三角面', () => {
  for (const type of ['patrol', 'frigate', 'destroyer', 'destroyer_china', 'containerShip']) {
    const hull = refineNavalHull(new THREE.Group(), type).getObjectByName('连续曲面舰体');
    assert.equal(hull.children.length, 2);
    assert.ok(triangles(hull) <= 1000);
    assert.equal(hull.children[1].material.map.userData.surfaceKind, 'deck');
  }
});

test('运输机与加油机近看可见风扇，拉远仍保留进气口和原机翼跨度', () => {
  for (const model of [createModernAircraft('airlift'), createModernAircraft('freightPlane'), createFuelSupportModel('tanker')]) {
    const entry = {model}, engine = model.getObjectByName('运输机近景风扇');
    const near = triangles(model);
    assert.equal(triangles(engine), 32);
    assert.ok(near <= (model.name === 'tanker' ? 2330 : 1390));
    syncOpenAssetLOD(entry, 'far');
    assert.equal(engine.visible, false);
    assert.equal(near - triangles(model), 32);
    assert.ok(model.children.some(mesh => mesh.material?.name === '喷口金属' && mesh.visible));
    assert.ok(Math.abs(new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).z - 15.4) < .001);
  }
});

test('加油机标线顶点贴合真实翼面，两舷挂架从翼底连续连接到吊舱', () => {
  const model = createFuelSupportModel('tanker');
  const shell = model.children.find(mesh => mesh.material?.name === '航空涂层');
  const mark = model.children.find(mesh => mesh.material?.name === '动力补给识别');
  const pod = model.children.find(mesh => mesh.material?.name === '保障舰体');
  model.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), position = new THREE.Vector3(), below = new THREE.Vector3(0,-1,0);
  let wingVertices = 0;
  for (let i = 0; i < mark.geometry.attributes.position.count; i++) {
    position.fromBufferAttribute(mark.geometry.attributes.position,i);
    if (position.y < 1.9) continue;
    ray.set(position,below);
    const hit = ray.intersectObject(shell,false)[0];
    assert.ok(hit && hit.distance > 0 && hit.distance < .01);
    wingVertices++;
  }
  assert.ok(wingVertices >= 8);
  for (const side of [-1,1]) {
    for (const y of [1.17,1.21,1.3,1.5,1.7,1.93,1.95]) {
      ray.set(new THREE.Vector3(-1.32,y,side*7.14),new THREE.Vector3(0,0,-side));
      assert.ok(ray.intersectObject(pod,false)[0]?.distance < .5, `吊舱挂架 y=${y}`);
    }
    ray.set(new THREE.Vector3(-1.32,2.1,side*6.65),below);
    assert.ok(ray.intersectObject(shell,false)[0]?.distance < .1);
  }
});

test('运输机驾驶窗随曲面贴合，两端封盖能阻挡沿轴线射入的视线', () => {
  const model = createModernAircraft('airlift');
  const shell = model.children.find(mesh => mesh.material?.name === '航空涂层');
  const glass = model.children.find(mesh => mesh.material?.name === '座舱玻璃');
  const position = new THREE.Vector3(), inward = new THREE.Vector3(), ray = new THREE.Raycaster();
  model.updateMatrixWorld(true);
  for (let i = 0; i < glass.geometry.attributes.position.count; i++) {
    position.fromBufferAttribute(glass.geometry.attributes.position,i);
    inward.fromBufferAttribute(glass.geometry.attributes.normal,i).negate();
    ray.set(position,inward);
    const gap = ray.intersectObject(shell,false)[0]?.distance;
    assert.ok(gap > 0 && gap < .015,`驾驶窗顶点 ${i}，离开机身 ${gap}`);
  }
  for (const [start,dir,end] of [[9,-1,6.6],[-10,1,-7]]) {
    ray.set(new THREE.Vector3(start,1.17,.012),new THREE.Vector3(dir,0,0));
    assert.ok(Math.abs(ray.intersectObject(shell,false)[0]?.point.x - end) < .01);
  }
});

test('两栖舰近景筒状救生筏不引入面积为零的极点三角形', () => {
  const detail = createAmphibiousModel().getObjectByName('两栖舰近景舾装');
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const mesh of detail.children) {
    const {index,attributes:{position}} = mesh.geometry;
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(position,index.getX(i));
      b.fromBufferAttribute(position,index.getX(i + 1)).sub(a);
      c.fromBufferAttribute(position,index.getX(i + 2)).sub(a);
      assert.ok(b.cross(c).lengthSq() > 1e-16);
    }
  }
});
