import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { OnlineGame } from '../src/online-game.js';
import { MAX_CRATERS, shellImpact } from '../src/shell-craters.js';
import { inCrater, inTrench, startRepair } from '../src/trenches.js';
import { peeking, underFire } from '../src/trench-combat.js';
import { TrenchSurface } from '../src/trench-surface.js';
import { clodAt } from '../src/earth-bursts.js';
import { executeCommand } from '../server/commands.mjs';
import { battleView } from '../server/battle-view.mjs';

const advance=(g,n)=>{for(let i=0;i<n;i++)g.update(.05);};
function setup(options={}){
  const g=new Game('china','asia',{},options);
  const u=g.activeUnits(0,'rifle')[0];
  g.selected=[u.id];
  return {g,u};
}
const p={x:703,y:570};
test('火箭落地才炸坑，同坑齐射不无限累积，步枪、拦截和水面无坑',()=>{
  const {g,u}=setup();
  const gun=g.addUnit(1,'rocket',1015,570);gun.stunUntil=300;
  const target={...u,...p};
  g.fire(gun,target,19,'rifle');
  g.launchProjectile(gun,target,30,'rocket');
  g.projectiles.at(-1).hp=0;advance(g,28);
  assert.equal(g.shellCraters.length,0);
  g.fire(gun,target,85,'rocket');advance(g,8);
  assert.equal(g.shellCraters.length,0);
  advance(g,24);
  assert.deepEqual(g.shellCraters,[[703,570,25]]);
  assert.equal(g.effects.filter(e=>e.type==='earthBurst').length,4);
  shellImpact(g,703,570,38,1);
  assert.deepEqual(g.shellCraters,[[703,570,48]]);
  const {g:sea}=setup({mapId:'ocean'});
  shellImpact(sea,(sea.map.water.x1+sea.map.water.x2)/2,600,26,0);
  assert.equal(sea.shellCraters.length,0);
  const b=g.buildings[0];
  shellImpact(g,b.x,b.y,20,1);assert.equal(g.shellCraters.length,1);
});

test('步兵进坑读档、低姿还击、避炮及脱离，车辆和坑缘不享受掩护',()=>{
  const {g,u}=setup();
  const h0=Game.fromSave(g.toSave());assert.deepEqual(h0.shellCraters,[]);
  shellImpact(g,703,570,15,1);
  g.command(710,574);advance(g,6);
  assert.equal(u.order.type,'crater');
  const saved=g.toSave(),h=Game.fromSave(saved),soldier=h.getEntity(u.id);
  assert.deepEqual(h.shellCraters,g.shellCraters);
  h.paused=false;advance(h,80);
  assert.ok(inCrater(h,soldier));assert.equal(soldier.order,null);
  assert.ok(!inCrater(h,{...soldier,x:724}));
  assert.ok(!inCrater(h,{...soldier,type:'tank'}));
  const foe=h.addUnit(1,'rifle',869,570);foe.stunUntil=100;h.updateFog();
  const open=h.unitDamage(foe,{...soldier,x:735});
  assert.ok(Math.abs(h.unitDamage(foe,soldier)/open-.68)<.0001);
  advance(h,10);assert.ok(inCrater(h,soldier));assert.equal(foe.hp,foe.maxHp);
  foe.x=852;advance(h,6);assert.ok(peeking(soldier,h.time));assert.ok(foe.hp<foe.maxHp);
  const first=soldier.lastFireAt;
  h.fire(foe,{...soldier,x:735},18,'tank');advance(h,8);
  assert.ok(underFire(soldier,h.time));assert.ok(!peeking(soldier,h.time));
  assert.equal(soldier.lastFireAt,first);advance(h,30);
  assert.ok(soldier.lastFireAt>first&&inCrater(h,soldier));
  h.selected=[u.id];h.command(620,612);advance(h,60);assert.ok(!inCrater(h,soldier));
  saved.state.shellCraters=[[0,0,999]];assert.throws(()=>Game.fromSave(saved));
});

test('弹坑不能替代被炸断的战壕，修复后恢复壕内掩护',()=>{
  const {g,u}=setup();
  g.earthworks=[[696,570,710,570,0]];
  Object.assign(u,p);
  assert.ok(inTrench(g,u));
  shellImpact(g,703,570,15,1);
  assert.ok(!inCrater(g,u)&&!inTrench(g,u));
  g.orderMode='crater';assert.equal(g.command(703,570),false);
  assert.ok(startRepair(g,p));advance(g,50);
  assert.ok(inTrench(g,u)&&!inCrater(g,u));
});

test('联机视野内同步坑位、校验归属，重连和相同数量的地形变化可重建',()=>{
  const {g,u}=setup({multiplayer:true});
  const cmd={action:'move',mode:'crater',...p,selected:[u.id]};
  const packet=()=>({seat:0,config:{mapId:g.mapId,battlefieldScale:1,battleId:g.battleId},view:battleView(g,0)});
  shellImpact(g,p.x,p.y,15,1);
  assert.deepEqual(battleView(g,1).shellCraters,[]);
  assert.equal(executeCommand(g,1,cmd),false);
  const client=new OnlineGame(packet(),{},{});
  assert.deepEqual(client.shellCraters,g.shellCraters);
  assert.ok(executeCommand(g,0,cmd));advance(g,60);
  assert.ok(inCrater(g,u));
  g.fogs[1].visible.fill(true);assert.equal(battleView(g,1).shellCraters.length,1);
  g.fogs[1].visible.fill(false);shellImpact(g,703,570,24,0);
  assert.deepEqual(battleView(g,1).shellCraters,[[703,570,25]]);
  client.apply(packet());assert.deepEqual(client.shellCraters,[[703,570,34]]);
});

test('局部三角形与射线和脚底一致，重叠坑不累加深度，回收后原地形无洞',()=>{
  const geo=new THREE.PlaneGeometry(300,180,15,9).rotateX(-Math.PI/2).translate(150,0,90);
  const initial=geo.index.array.slice();
  const terrainMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial());
  const scene=new THREE.Scene();scene.add(terrainMesh);
  const g={earthworks:[],fixedSections:[],collapsedTrenches:new Set(),shellCraters:[[110,88,25]]};
  const t=new TrenchSurface({terrainMesh,scene,game:g});
  const y=(x,z)=>{
    const hits=new THREE.Raycaster(new THREE.Vector3(x,40,z),new THREE.Vector3(0,-1,0)).intersectObjects(scene.children);
    const ground=t.heightAt(x,z)??0;
    assert.ok(hits.length&&hits.every(h=>Math.abs(h.point.y-ground)<1e-4));return ground;
  };
  t.sync();assert.equal(t.sync(),false);
  assert.ok(y(110.25,88.1)<-6);assert.ok(y(129.75,88.1)>1);
  g.shellCraters=[...g.shellCraters,[127,88,25]];t.sync();
  assert.ok(y(127.1,88.1)<-6&&y(117.75,88.1)>-7);
  g.shellCraters=[];t.sync();assert.equal(y(110.25,88.1),0);
  assert.equal(t.tiles.size,0);assert.deepEqual(geo.index.array,initial);
});

test('飞土向四周抛射后落地，长局控制地形规模',()=>{
  const e={x:703,y:570,size:25,age:.36};
  const at=i=>clodAt(e,i,()=>0);
  const points=Array.from({length:40},(_,i)=>at(i));
  assert.equal(new Set(points.map(c=>[c.x>703,c.z>570].join())).size,4);
  assert.ok(points.every(c=>c.y>3&&c.size>0));
  e.age=1.65;assert.equal(at(2).size,0);
  const {g,u}=setup();
  shellImpact(g,703,570,15,1);Object.assign(u,p);
  for(let y=280;y<960;y+=40)for(let x=300;x<1200;x+=40)shellImpact(g,x,y,12,1);
  assert.equal(g.shellCraters.length,MAX_CRATERS);assert.ok(inCrater(g,u));
});
