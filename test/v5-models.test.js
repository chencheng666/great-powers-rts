import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPersonnel } from '../src/personnel-models.js';
import { animateStride } from '../src/unit-animation.js';
import { personnelLOD } from '../src/personnel-lod.js';
import { bakeFinish } from '../src/procedural-finishes.js';
import { surfaceMaps } from '../src/model-craft.js';
import { createModernAircraft } from '../src/aircraft-models.js';
import { finishAirframe } from '../src/airframe-finish.js';
import { createProceduralAirfield } from '../src/procedural-facilities.js';
import { onAirfieldPavement } from '../src/airfield-rules.js';

test('近景人物双脚交替接地，正常显示比例下支撑脚不滑动，暂停后姿态相同', () => {
  const model = createPersonnel('rifle');
  const entry = {
    legs: ['leg_left','leg_right'].map(key => model.getObjectByName(key)),
    upperBody: model.getObjectByName('upper_body'), scale: 5.1, groundFactor: 1.7,
  };
  const feet = ['ankle_left','ankle_right'].map(key=>model.getObjectByName(key));
  const point = new THREE.Vector3(), bounds = new THREE.Box3();
  const limit = 1e-5, first = [], contacts = [0,0], high = [0,0];
  for (let frame=0;frame<96;frame++) {
    const motion = { speed: 1, phase: frame / 96 * Math.PI * 2, aimPitch: 0 };
    animateStride(entry,motion,0,1);
    model.updateMatrixWorld(true);
    feet.forEach((foot,i) => {
      const y = bounds.setFromObject(foot,true).min.y;
      assert(y > -limit);
      high[i] = Math.max(high[i],y);
      if (Math.abs(y) < limit) {
        const x = foot.getWorldPosition(point).x * entry.scale * entry.groundFactor + motion.phase * 4.8;
        first[i] ??= x;
        assert(Math.abs(x-first[i]) < limit);
        contacts[i]++;
      }
    });
    const initial = entry.upperBody.matrix.clone();
    animateStride(entry,motion,0,1);
    model.updateMatrixWorld(true);
    assert(entry.upperBody.matrix.equals(initial));
  }
  assert(contacts.every(n=>n>=14) && high.every(y=>y>.15));
});

test('四种人员远景复用索引，近景保留踝关节，远景不再独立绘制鞋底', () => {
  for (const type of ['rifle','engineer','scout','evacuee']) {
    const near = createPersonnel(type), far = personnelLOD(near);
    assert(near.getObjectByName('ankle_right'));
    assert(!far.getObjectByName('ankle_right'));
    let vertices=0, batches=0;
    far.traverse(p=>{
      if (!p.isMesh) return;
      assert(p.geometry.index);
      vertices+=p.geometry.attributes.position.count;
      batches++;
    });
    assert(vertices<1400 && batches<=6);
  }
});

test('货运机彩绘有独立 UV，窗框贴图可复用，通用机体与货运机各自保持六次绘制以内', () => {
  const plain=finishAirframe(createModernAircraft('airlift'));
  const cargo=finishAirframe(createModernAircraft('freightPlane'));
  const byName = (m,name)=>m.children.find(part=>part.material?.name===name);
  const shell=byName(cargo,'航空涂层');
  assert.equal(cargo.userData.cargoLivery,'GP-05');
  assert.equal(shell.material.map.userData.surfaceKind,'cargo');
  assert.equal(shell.material.map.channel,1);
  const pixels = shell.material.map.image.data;
  let graphite = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
    if (r >= 55 && b < 139 && b-r < 26 && r <= g && g <= b) graphite++;
  }
  assert.ok(graphite > pixels.length / 4 * .9, '货运机应以冷调深灰蒙皮为主');
  const {uv,uv1}=shell.geometry.attributes;
  assert.equal(uv1.count,uv.count);
  assert.notEqual(uv,uv1);
  assert(uv1.array.every(value=>value>=0 && value<=1));
  assert.equal(byName(plain,'航空涂层').material.map,surfaceMaps('aircraft').map);
  const glass=byName(cargo,'座舱玻璃').material;
  assert(glass.map);
  assert.equal(glass.map,byName(plain,'座舱玻璃').material.map);
  for (const model of [plain,cargo]) {
    let calls=0;
    model.traverse(p=>{if(p.isMesh)calls++;});
    assert(calls<=6);
  }
});

test('机坪编号与引导线都落在铺装内，混凝土和轮胎着陆痕迹按材质缓存', () => {
  const runway=createProceduralAirfield().getObjectByName('固定翼跑道');
  const surface=name=>runway.children.find(m=>m.material.name===name);
  assert.equal(surface('机坪混凝土').material.map,surfaceMaps('concrete').map);
  assert.equal(surface('跑道沥青').material.map,surfaceMaps('runway').map);
  for (const name of ['滑行引导线','跑道标线']) {
    const p=surface(name).geometry.attributes.position;
    for(let i=0;i<p.count;i++) assert(onAirfieldPavement(p.getX(i),p.getZ(i)));
  }
});

test('同一材质重复生成的表面和法线一致，跑道车辙和船壳水线具有独立的粗糙度变化', () => {
  for (const kind of ['runway','marineHull','uniform','cladding']) {
    const maps=surfaceMaps(kind), pixels=bakeFinish(kind);
    assert.deepEqual(pixels.color,maps.map.image.data);
    assert.deepEqual(pixels.normal,maps.normalMap.image.data);
    assert.deepEqual(pixels.rough,maps.roughnessMap.image.data);
    if (kind==='runway'||kind==='marineHull') {
      let min=255,max=0;
      for (let i=1;i<pixels.rough.length;i+=4) {
        min=Math.min(min,pixels.rough[i]);
        max=Math.max(max,pixels.rough[i]);
      }
      assert(max-min>55);
    }
  }
});
