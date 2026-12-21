import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPersonnel, createResourceModel } from '../src/personnel-models.js';
import { personnelLOD, syncPersonnelLOD } from '../src/personnel-lod.js';
import { animateStride, sampleFooting, updatePersonnelPosture } from '../src/unit-animation.js';
import { modelShotOrigin } from '../src/open-assets.js';
import { Game } from '../src/game.js';
import { Renderer } from '../src/render.js';
import { inCover } from '../src/tactical-rules.js';
import { groundContact, gradeResourceSites } from '../src/terrain-contact.js';
import { coverPlacements, sandbagGeometry, sandbagMaterial } from '../src/cover-scenery.js';
import { mapSceneryPoints, onMapRoad } from '../src/map-scenery.js';
import { drawPersonnelIcon, personnelIconWidth } from '../src/personnel-identity.js';
import { healthBarPresentation } from '../src/health-bar-presentation.js';
import { vehicleSuspension } from '../src/vehicle-suspension.js';

function soldier() {
  const model = createPersonnel('rifle');
  const entity = { kind:'unit', id:7, type:'rifle', x:0, y:0, hp:100, maxHp:100 };
  return {
    model, entity, upperBody:model.getObjectByName('upper_body'), weaponPose:model.getObjectByName('weapon_pose'),
    legs:['leg_left','leg_right'].map(x=>model.getObjectByName(x)), heading:0, scale:5.1, groundFactor:1.7
  };
}

const scene = { map: { cover:[{ x1:-1, y1:-1, x2:1, y2:1 }] }, time:10 };
function pose(entry, motion = { speed:0, phase:0, aimPitch:0 }, dt = .05) {
  updatePersonnelPosture(entry, motion, entry.entity, scene, dt, false);
  animateStride(entry, motion, entry.entity.id, scene.time);
  entry.model.updateMatrixWorld();
  return modelShotOrigin({}, entry);
}

test('步枪兵伏低、错步、举枪和停火区分明确，枪口跟随姿态，暂停不推进', () => {
  const entry = soldier(), u = entry.entity;
  const low = pose(entry), knee = entry.legs[0].getObjectByName('knee_left');
  const coveredBend = Math.abs(knee.rotation.z), coveredShoulder = entry.upperBody.position.y;
  u.x = 5;
  const ready = pose(entry);
  assert.ok(coveredShoulder < entry.upperBody.position.y - .26);
  assert.ok(coveredBend > Math.abs(knee.rotation.z) + .5);
  assert.ok(low.sourceHeight < ready.sourceHeight && low.muzzleDistance === 0);
  u.combatStance = 'guard';
  const guard = pose(entry);
  u.combatStance = 'ceasefire';
  const motion = { speed:0, phase:0, aimPitch:0 };
  const held = pose(entry, motion);
  assert.ok(guard.sourceHeight > ready.sourceHeight && ready.sourceHeight > held.sourceHeight + .1);
  assert.deepEqual(pose(entry, motion, 0), held);
  u.x = 0; u.combatStance = 'free';
  pose(entry, motion);
  assert.ok(motion.crouch > 0 && motion.crouch < .31);
  u.deliveryUntil = scene.time + 3;
  pose(entry);
  assert.equal(entry.lastCrouch, 0);
});

test('双脚在带横坡和纵坡的掩体上接地，站稳不重复采样，远景不做近景探测', () => {
  const entry = soldier(), unit = entry.entity;
  for (const slope of [-.21, 0, .14]) {
    let count = 0;
    const ground = (x,y) => { count++; return slope * x + .12 * y; };
    const point = new THREE.Vector3();
    sampleFooting(entry, ground, true);
    pose(entry);
    sampleFooting(entry, ground, true);
    assert.equal(count, 4);
    for (const side of ['left', 'right']) {
      let min = Infinity;
      entry.model.getObjectByName('ankle_' + side).traverse(mesh => {
        if (!mesh.isMesh) return;
        const attr = mesh.geometry.attributes.position;
        for (let i=0;i<attr.count;i++) {
          point.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
          min = Math.min(min,point.y-point.x*slope-point.z*.12);
        }
      });
      assert.ok(Math.abs(min) < 1e-5);
    }
    unit.x += .1;
    sampleFooting(entry,ground,false);
    assert.equal(entry.footing,null); assert.equal(count,4);
  }
});

test('同一组肩、胯、膝姿态在远近景切换时不跳变，步枪兵保持原批次以内', () => {
  const e = soldier(), far = e.personnelLOD = personnelLOD(e.model);
  function measure(root) {
    let triangles = 0, meshes = 0;
    root.traverse(m=>{if(m.isMesh){triangles+=m.geometry.index.count/3;meshes++;}});
    return { triangles, meshes };
  }
  const nearBudget = measure(e.model), farBudget = measure(far);
  assert.ok(nearBudget.triangles < 9068 && nearBudget.meshes <= 15);
  assert.ok(farBudget.triangles < 1100 && farBudget.meshes <= 6);
  e.lodJoints = ['upper_body','weapon_pose','leg_left','leg_right','knee_left','knee_right'].map(k=>[e.model.getObjectByName(k),far.getObjectByName(k)]);
  e.model.add(far);
  pose(e);
  syncPersonnelLOD(e,true);
  e.model.updateMatrixWorld();
  for (const [a,b] of e.lodJoints) assert.ok(a.matrixWorld.equals(b.matrixWorld));
});

test('掩体沙袋沿真实区域边缘布置，避开不可通行区域、道路和未来战区', () => {
  const g = sandbagGeometry();
  assert.ok(g.index.count / 3 < 1000);
  assert.equal(g.attributes.color.count,g.attributes.position.count);
  assert.ok(g.attributes.normal.array.every(Number.isFinite)); g.dispose();
  assert.deepEqual(coverPlacements({ map:{ future:true } }),[]);
  for (const mapId of ['snowtosea','valleyTraining','confluence']) {
    const game = new Game('china','russia',{}, {mapId});
    const terrain = (x,y) => Renderer.prototype.elevation.call({game},x,y);
    const points = coverPlacements(game,terrain,mapSceneryPoints(game,terrain));
    assert.ok(points.length > 0 && points.length <= game.map.cover.length * 8);
    for (const p of points) {
      assert.ok(inCover(game.map, { kind:'unit',type:'rifle',x:p.x,y:p.z }));
      assert.ok(!onMapRoad(game.map,p.x,p.z,15) && !game.isGroundBlocked(p.x,p.z,15));
      assert.ok(Math.abs(p.pitch) < .25);
    }
  }
});

test('单选或悬停才显示无文字职责图形，群选与普通视角不占标签空间', () => {
  const shapes = new Set();
  for (const type of ['rifle','engineer','scout','evacuee']) {
    const u = { type,kind:'unit',hp:100,maxHp:100 };
    for (const opts of [{},{selected:true,selectedCount:5},{selected:true,selectedCount:1},{hovered:true}]) {
      const { numeric } = healthBarPresentation(u,opts);
      assert.equal(personnelIconWidth(type,numeric,false),opts.hovered || opts.selectedCount === 1 ? 14 : 0);
    }
    const path = [];
    const ctx = { save(){},translate(){},restore(){},beginPath(){},stroke(){},
      arc(...args){path.push(args);},moveTo(...args){path.push(args);},lineTo(...args){path.push(args);} };
    drawPersonnelIcon(ctx,10,10,type);
    shapes.add(JSON.stringify(path));
  }
  assert.equal(shapes.size,4);
  assert.equal(personnelIconWidth('rifle',true,true),0);
  assert.equal(personnelIconWidth('tank',true,false),0);
});

test('车辆原地保留悬挂运动，四角地形在移位、转向时重新采样', () => {
  let samples=0;
  const entry = {}, opts = { x:0,z:0,heading:0,speed:0,dt:1/60,ground(x){ samples++;return x*.12; },centerHeight:0 };
  const initial = vehicleSuspension(entry,opts);
  let last;
  for (let i=0;i<120;i++) last=vehicleSuspension(entry,opts);
  assert.ok(last.pitch > initial.pitch); assert.equal(samples,4);
  opts.heading=.5;vehicleSuspension(entry,opts);assert.equal(samples,8);
  opts.x=4;vehicleSuspension(entry,opts);assert.equal(samples,12);
});

test('接地高度逐个三角面插值，桥面优先，最右下角仍有有效采样', () => {
  const sheet = new THREE.PlaneGeometry(40,20,2,1);
  sheet.rotateX(-Math.PI / 2).translate(20,0,10);
  const heights = [2,6,18,10,20,40];
  heights.forEach((h,i) => sheet.attributes.position.setY(i,h));
  assert.equal(groundContact(sheet,[],5,5),5);
  assert.equal(groundContact(sheet,[],15,15),14);
  assert.equal(groundContact(sheet,[],25,10),16);
  assert.equal(groundContact(sheet,[],40,20),40);
  const decks = [{ x1:10, x2:30, y1:5, y2:15, top:27.9 }];
  assert.equal(groundContact(sheet,decks,15,15),27.9);
  assert.equal(groundContact(sheet,decks,5,5),5);
  sheet.dispose();
});

test('灰谷物资托盘与能源仓的四角贴地，水线和远处山坡不变，单个资源点至多四批', () => {
  for (const step of [20,30]) {
    const g = new THREE.PlaneGeometry(600,600,600/step,600/step);
    g.rotateX(-Math.PI / 2).translate(300,0,300);
    const pos = g.attributes.position;
    for (let i=0;i<pos.count;i++) pos.setY(i,pos.getX(i) < 220 ? -15 : .35*pos.getZ(i));
    const site = { x:321, y:277 };
    const affected = gradeResourceSites(g,[site]);
    const h = groundContact(g,[],site.x,site.y);
    assert.ok(affected(site.x,site.y) && !affected(570,570));
    for (const dx of [-30,30]) for (const dz of [-25,25])
      assert.ok(Math.abs(groundContact(g,[],site.x+dx,site.y+dz) - h) < 1e-5);
    assert.equal(groundContact(g,[],570,570),199.5);
    assert.equal(groundContact(g,[],180,275),-15);
    g.dispose();
  }
  for (const type of ['cache','salvage','depot']) {
    const model = createResourceModel(type);
    assert.ok(model.children.length <= 4 && model.children.every(child => child.castShadow));
    assert.ok(model.children.reduce((n,m)=>n+m.geometry.index.count/3,0) < 900);
  }
});

test('布面沙袋的色彩与凹凸共用确定性小纹理，缩小时做多级过滤', () => {
  const a = sandbagMaterial(), b = sandbagMaterial();
  assert.equal(a.map,a.bumpMap);
  assert.equal(a.map.image.data.length,128*128*4);
  assert.ok(a.map.generateMipmaps && a.map.minFilter === THREE.LinearMipmapLinearFilter);
  assert.deepEqual(a.map.image.data,b.map.image.data);
  for (const m of [a,b]) { m.map.dispose();m.dispose(); }
});
