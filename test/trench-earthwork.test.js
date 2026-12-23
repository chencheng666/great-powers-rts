import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { OnlineGame } from '../src/online-game.js';
import { TrenchSurface } from '../src/trench-surface.js';
import { collapseIds, collapseTrenches, midpoint, restoreDamage } from '../src/trench-damage.js';
import { inTrench, startDig, startRepair, enterTrench } from '../src/trenches.js';
import { battleView } from '../server/battle-view.mjs';
import { executeCommand } from '../server/commands.mjs';

const step=(g,n)=>{for(let i=0;i<n;i++)g.update(.05);};
const line=[{x:600,y:570},{x:705,y:560},{x:730,y:630}];
function setup(multiplayer=false){
  const g=new Game('china','asia',{}, {multiplayer});
  const u=g.activeUnits(0,'rifle')[0];
  g.selected=[u.id];
  assert.ok(startDig(g,line));step(g,300);
  return {g,u,p:midpoint(g.earthworks[4])};
}

test('射线穿过原地表，命中下挖的壕底和两侧堆土，交汇处无土墙，修复后高程一致',()=>{
  const scene=new THREE.Scene();
  const geo=new THREE.PlaneGeometry(200,160,10,8).rotateX(-Math.PI/2).translate(100,0,80);
  const terrainMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial());
  scene.add(terrainMesh);
  const g={earthworks:[[20,80,180,80,0]],fixedSections:[[60,30,60,130]],collapsedTrenches:new Set()};
  const r={terrainMesh,game:g,scene,presentation:'readable'};
  const t=new TrenchSurface(r);
  function sample(x,z){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,30,z),new THREE.Vector3(0,-1,0));
    const hits=ray.intersectObjects(scene.children);
    const level=t.heightAt(x,z);
    assert.ok(hits.length&&hits.every(h=>Math.abs(h.point.y-level)<1e-5));
    return level;
  }
  assert.ok(t.sync());assert.equal(t.sync(),false);
  const section=()=>[68.1,80.1,92.1].map(z=>sample(127.35,z));
  const original=section();
  assert.ok(original[0]>2.7&&original[2]>2.7&&original[1]<-6);
  assert.ok(sample(60.3,68.1)<-6);
  restoreDamage(g,[0]);t.sync();
  assert.ok(section()[1]>-.5);
  restoreDamage(g);t.sync();
  assert.deepEqual(section(),original);
  r.presentation='reference';t.sync();
  assert.ok(Math.abs(section()[1]/original[1]-.57)<.001);
  t.dispose();assert.equal(scene.children.length,1);
});

test('普通射击与被拦截的火箭不破坏壕沟，炮弹落地切断原路线，修通后重新入壕通行',()=>{
  const {g,u,p}=setup();
  const gun=g.addUnit(1,'rocket',990,550);gun.stunUntil=g.time+100;
  g.fire(gun,u,13,'rifle');
  g.launchProjectile(gun,{...u,...p},35,'rocket');
  g.finishProjectile(g.projectiles.at(-1),true);step(g,30);
  assert.equal(g.collapsedTrenches.size,0);
  g.command(600,570);
  assert.equal(u.order.type,'trench');
  g.launchProjectile(gun,{...u,...p},35,'rocket');
  assert.equal(g.collapsedTrenches.size,0);step(g,28);
  assert.ok(g.collapsedTrenches.size>=2);assert.notEqual(u.order?.type,'trench');
  assert.ok(!inTrench(g,{...u,...p}));
  Object.assign(u,line[2]);g.orderMode='trench';
  assert.ok(!enterTrench(g,[u],line[0]));
  assert.ok(startRepair(g,p));step(g,220);
  assert.equal(g.collapsedTrenches.size,0);
  assert.ok(inTrench(g,{...u,...p}));
  assert.ok(enterTrench(g,[u],line[0]));step(g,150);
  assert.ok(u.x<605&&inTrench(g,u));
});

test('抢修可存档续修，再次炮击会打断当段进度，完成的段落可独立保留',()=>{
  const {g,u,p}=setup();
  collapseTrenches(g,p.x,p.y,15);
  const size=g.collapsedTrenches.size;
  Object.assign(u,p);
  assert.ok(startRepair(g,p));step(g,10);
  assert.ok(u.order.progress>0);
  collapseTrenches(g,p.x,p.y,10);
  assert.equal(u.order.progress,0);step(g,12);
  const save=g.toSave(),h=Game.fromSave(save);
  assert.deepEqual(collapseIds(h),collapseIds(g));
  assert.deepEqual(h.getEntity(u.id).order,u.order);
  h.paused=false;step(h,22);
  assert.equal(h.collapsedTrenches.size,size-1);
  h.selected=[u.id];h.stopSelected();step(h,50);
  assert.equal(h.collapsedTrenches.size,size-1);
  const worker=h.addUnit(0,'engineer',620,590);h.selected.push(worker.id);
  assert.ok(startRepair(h,midpoint([...h.collapsedTrenches][0])));
  assert.equal(worker.order.type,'repairTrench');
  step(h,170);assert.equal(h.collapsedTrenches.size,1);
  // 中间已通，两侧现在是独立的断口。
  assert.ok(startRepair(h,midpoint([...h.collapsedTrenches][0])));
  step(h,170);assert.equal(h.collapsedTrenches.size,0);
  save.state.collapsedTrenches=[0,0];assert.throws(()=>Game.fromSave(save));
  save.state.collapsedTrenches=[-7999];assert.throws(()=>Game.fromSave(save));
});

test('预设壕段可坍塌、保存并由步兵修复',()=>{
  const g=new Game('china','asia',{}, {mapId:'snowtosea'});
  const p=midpoint(g.fixedSections[0]);
  collapseTrenches(g,p.x,p.y,5);
  assert.ok(collapseIds(g).includes(-1));
  const h=Game.fromSave(g.toSave());h.paused=false;
  const u=h.activeUnits(0,'rifle')[0];Object.assign(u,p);
  h.fog.explored.fill(true);h.selected=[u.id];
  assert.ok(startRepair(h,p));step(h,60);
  assert.ok(!h.collapsedTrenches.has(h.fixedSections[0]));
});

test('联机按已发现的段号同步断口，同数量异位置也能刷新，不能越权指挥或透视抢修',()=>{
  const {g,u,p}=setup(true);
  const packet=()=>({seat:0,config:{mapId:'valley',battleId:g.battleId,battlefieldScale:1},view:battleView(g,0)});
  restoreDamage(g,[4]);
  const client=new OnlineGame(packet(),{},{});
  assert.deepEqual(collapseIds(client),[4]);
  assert.deepEqual(battleView(g,1).collapsedTrenches,[]);
  g.fogs[1].visible.fill(true);
  assert.deepEqual(battleView(g,1).collapsedTrenches,[4]);
  g.fogs[1].visible.fill(false);
  restoreDamage(g,[5]);client.apply(packet());
  assert.deepEqual(collapseIds(client),[5]);
  assert.deepEqual(battleView(g,1).collapsedTrenches,[4]);
  const cmd={action:'repair-trench',selected:[u.id],...p};
  assert.equal(executeCommand(g,1,cmd),false);
  assert.equal(executeCommand(g,0,{...cmd,x:NaN}),false);
  assert.ok(executeCommand(g,0,cmd));step(g,160);client.apply(packet());
  assert.deepEqual(collapseIds(client),[]);
});
