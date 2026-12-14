import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SurgeField, projectileDisplayScale } from '../src/surge-field.js';
import { Renderer } from '../src/render.js';
import { OnlineGame } from '../src/online-game.js';
import { BallisticTrails } from '../src/ballistic-trails.js';

test('弹体远景适度放大，随队镜头不放大，空中单位及水下模型沿用本身尺寸', () => {
  for (const zoom of [.45, 1, 2.4]) {
    const scale = projectileDisplayScale('ballistic',zoom,false);
    assert(scale > 3 && scale < 5);
    assert(scale > projectileDisplayScale('missile',zoom,false));
    assert.equal(projectileDisplayScale('ballistic',zoom,true),3.55);
    for (const k of ['wing','loitering','torpedo']) assert.equal(projectileDisplayScale(k,zoom,false),null);
  }
});

test('飞溅固定一个网格，密集事件保留爆炸，降档、迷雾、暂停与清理生效', () => {
  const scene = new THREE.Scene(), field = new SurgeField(scene);
  for (let i = 0; i < 200; i++) field.emit(i,5,12,76,2,i%2?'water':'burst');
  field.emit(0,0,20,23,2,'flash');
  assert.equal(scene.children.length,1);
  assert.equal(field.events.length,48);
  assert.equal(field.events[0].x,152);
  const all = field.update(2.21,()=>true,false);
  assert.equal(all,48*36);
  const attrs = field.mesh.geometry.attributes;
  const data = attrs.phase.array.slice();
  assert.equal(field.update(2.21,()=>true,false),all);
  assert.deepEqual(data,attrs.phase.array);
  assert.equal(field.update(2.21,()=>true,true),all/2);
  assert.equal(field.update(2.21,x=>x%2,false),all/2);
  for (const attr of Object.values(attrs)) assert(attr.array.every(Number.isFinite));
  assert.equal(field.update(2.21,()=>false,false),0);
  assert.equal(field.mesh.visible,false);
  field.update(4,()=>true,false);
  assert.equal(field.events.length,0);
  field.dispose(); assert.equal(scene.children.length,0);
});

test('桥下命中只在水面溅起浪花，普通溅水没有立方体碎片，共享精灵几何保留', () => {
  const scene = new THREE.Scene();
  const view = Object.assign(Object.create(Renderer.prototype), {
    scene, trails:[], game:{ time:5 }, surgeField:new SurgeField(scene), elevation:()=>85,
    effectSprite:()=>new THREE.Sprite(new THREE.SpriteMaterial()),
    combatFlash:(x,y,h)=>assert.equal(h,4)
  });
  const effect = {type:'explosion',targetType:'patrol',x:10,y:20,age:.18,duration:1};
  const group = new THREE.Group();
  view.createImpactEffect(effect,group);
  assert.equal(group.userData.impactHeight,4);
  assert.equal(group.userData.fragments,undefined);
  group.position.y=4;view.animateImpactEffect(effect,group);
  assert.equal(group.userData.wave.position.y+4,3.2);
  let disposed = 0;
  const onDispose = ()=>disposed++;
  const geometry = group.children[0].geometry;
  geometry.addEventListener('dispose',onDispose);
  const instances = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(),1);
  group.add(instances); instances.addEventListener('dispose',onDispose);
  view.releaseEffect(group);
  geometry.removeEventListener('dispose',onDispose);
  assert.equal(disposed,1);
  view.surgeField.dispose();
});

test('联机特效按帧推进，断流时限幅，暂停冻结，六方快照浮点误差不截断连续尾烟', () => {
  const game = Object.assign(Object.create(OnlineGame.prototype),{
    time:10,fxTime:10,units:[],effects:[{age:.01,duration:1}],attackAlerts:[]
  });
  game.update(.05); assert.equal(game.fxTime,10.05); assert.equal(game.time,10);
  game._serverPaused=true;game.update(.1);assert.equal(game.fxTime,10.05);
  assert(game.effects[0].age<.061);
  game._serverPaused=false;game.update(.5);assert.equal(game.fxTime,10.22);
  const trails = new BallisticTrails(new THREE.Scene());
  trails.sample(1,{x:0,y:20,z:10},5);
  trails.sample(1,{x:30,y:23,z:10},5.2);
  assert.equal(trails.segments.length,1);
  trails.dispose();
});
