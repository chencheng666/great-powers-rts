import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { OnlineGame } from '../src/online-game.js';
import { battleView } from '../server/battle-view.mjs';
import { prone } from '../src/infantry-reaction.js';
import { takeShelter } from '../src/trench-combat.js';
import { inCrater, inTrench } from '../src/trenches.js';
import { collapseTrenches } from '../src/trench-damage.js';
import { createPersonnel } from '../src/personnel-models.js';
import { updatePersonnelPosture, animateStride } from '../src/unit-animation.js';
import { modelShotOrigin } from '../src/open-assets.js';

const step=(g,n)=>{for(let i=0;i<n;i++)g.update(.05);};
function setup(multiplayer=false){
  const g=new Game('china','asia',{}, {multiplayer});
  const u=g.activeUnits(0,'rifle')[0];
  for(const v of g.units)if(v!==u)v.stunUntil=100;
  Object.assign(u,{x:635,y:570,fireTimer:0,angle:0,turretAngle:0});
  const enemy=g.addUnit(1,'rifle',783,570);enemy.stunUntil=200;
  g.selected=[u.id];g.updateFog();
  return {g,u,enemy};
}
test('火箭弹落地前卧倒，沿低姿路线进入新炸出的弹坑，再探身还击',()=>{
  const {g,u,enemy}=setup();
  const gun=g.addUnit(1,'rocket',990,570);gun.stunUntil=200;
  u.fireTimer=1.3;
  g.launchProjectile(gun,{...u,x:693,y:570},18,'rocket');
  step(g,16);assert.ok(prone(u,g.time));assert.equal(g.shellCraters.length,0);
  step(g,10);assert.equal(u.reaction.goal.kind,'crater');
  const start=u.x;step(g,10);
  assert.ok(u.x-start>10&&u.x-start<13);assert.equal(enemy.hp,enemy.maxHp);
  step(g,50);assert.ok(inCrater(g,u)&&!prone(u,g.time));assert.ok(enemy.hp<enemy.maxHp);
});

test('沿弹道的敌方步兵受到机枪压制，友军、远处单位和车辆不受影响',()=>{
  const {g,u,enemy}=setup();
  const ally=g.addUnit(1,'rifle',720,570),worker=g.addUnit(0,'engineer',700,579);
  const spy=g.addUnit(0,'scout',736,568),away=g.addUnit(0,'rifle',707,609);
  const vehicle=g.addUnit(0,'tank',713,579);
  const gun=g.addUnit(1,'drone',780,570);
  g.fire(gun,u,10,'drone');
  for(const v of [u,worker,spy])assert.ok(prone(v,g.time));
  for(const v of [enemy,ally,away,vehicle])assert.ok(!prone(v,g.time));
  assert.equal(worker.hp,worker.maxHp);assert.equal(u.hp,u.maxHp-10);
  assert.ok(g.effects.some(e=>e.sweep&&e.type==='shot'));
});

test('单发不压制，持续短点射触发卧倒，连击不重复打断爬行，选近壕并避开断口',()=>{
  const {g,u,enemy}=setup();
  g.earthworks=[[677,570,691,570,0],[651,570,664,570,0]];
  g.shellCraters=[[723,570,25]];
  collapseTrenches(g,657,570,3);
  g.fire(enemy,u,3,'rifle');assert.ok(!u.reaction);
  g.time+=.75;g.fire(enemy,u,3,'rifle');step(g,9);
  assert.deepEqual(u.reaction.goal,{x:684,y:570,kind:'trench'});
  const x=u.x,drop=u.reaction.drop;
  g.fire(enemy,u,3,'rifle');step(g,4);assert.ok(u.x>x&&drop===u.reaction.drop);
  step(g,42);assert.ok(inTrench(g,u));assert.ok(enemy.hp<enemy.maxHp);
});

test('掩体失效后另找位置，关闭掩体辅助时在原地卧射，手动移动与停火优先',()=>{
  const {g,u,enemy}=setup();
  g.earthworks=[[672,570,685,570,0]];g.shellCraters=[[713,570,25]];
  takeShelter(g,1,u.x,u.y,38);step(g,10);
  assert.equal(u.reaction.goal.kind,'trench');
  collapseTrenches(g,679,570,3);step(g,7);
  assert.equal(u.reaction.goal.kind,'crater');
  g.command(570,530);assert.ok(!u.reaction);step(g,10);assert.ok(u.x<641);
  g.stopSelected();g.smartCover=false;step(g,25);
  Object.assign(u,{x:635,y:570,fireTimer:0});u.coverStopped=false;
  const hp=enemy.hp;
  takeShelter(g,1,u.x,u.y,38);step(g,20);
  assert.ok(prone(u,g.time)&&!u.reaction.goal&&enemy.hp<hp);
  const ammo=u.ammo;g.setCombatStance('ceasefire');step(g,30);assert.equal(u.ammo,ammo);
});

test('压制与保留的命令可读档，重连不向敌人暴露避险路线',()=>{
  for(const online of [false,true]){
    const {g,u}=setup(online);
    g.shellCraters=[[705,570,25]];g.command(563,504);
    takeShelter(g,1,u.x,u.y,50);step(g,9);
    assert.ok(u.reaction.goal);
    if(online){
      const config={mapId:g.mapId,battleId:g.battleId,battlefieldScale:1};
      const c=new OnlineGame({config,seat:0,view:battleView(g,0)},{},{});
      assert.deepEqual(c.getEntity(u.id).reaction,u.reaction);
      const seen=battleView(g,1).units.find(v=>v.id===u.id);
      assert.ok(seen.reaction.low);assert.equal(seen.reaction.goal,undefined);
      assert.equal(seen.motionGoal,undefined);
      const observer=battleView(g,0,new Map(),{spectator:true}).units.find(v=>v.id===u.id);
      assert.equal(observer.motionGoal,undefined);assert.equal(observer.reaction.goal,undefined);
    }else{
      const save=g.toSave(),h=Game.fromSave(save),v=h.getEntity(u.id);
      assert.deepEqual(v.order,u.order);assert.deepEqual(v.reaction,u.reaction);
      const x=v.x;step(h,20);assert.equal(v.x,x);
      h.paused=false;step(h,20);assert.ok(v.x>x);
      save.state.units.find(v=>v.id===u.id).reaction.goal.x=-20;
      assert.throws(()=>Game.fromSave(save));
    }
  }
});

test('卧姿压低轮廓，髋膝交替收伸，枪口抬离地面，解除后恢复站姿',()=>{
  const {g,u}=setup();
  const model=createPersonnel('rifle'),body=model.getObjectByName('upper_body');
  const entry={model,upperBody:body,weaponPose:model.getObjectByName('weapon_pose'),
    legs:['left','right'].map(s=>model.getObjectByName('leg_'+s)),scale:5.1,groundFactor:1.7};
  const pose=(phase)=>{
    const motion={speed:.36,phase,aimPitch:0};
    updatePersonnelPosture(entry,motion,u,g,.05,false);
    animateStride(entry,motion,u.id,g.time);
    model.updateMatrixWorld(true);
    return {top:new THREE.Box3().setFromObject(model,true).max.y,muzzle:modelShotOrigin({},entry).sourceHeight,
      knees:entry.strideJoints.map(j=>j.knee.rotation.y)};
  };
  const standing=pose(0);
  takeShelter(g,1,u.x,u.y,38);
  const a=pose(.5),b=pose(.5+Math.PI);
  assert.ok(a.top<standing.top*.5&&a.muzzle>.12&&a.muzzle<.65);
  assert.ok((a.knees[0]-b.knees[0])*(a.knees[1]-b.knees[1])>0);
  g.time+=4;
  assert.ok(Math.abs(pose(0).top-standing.top)<.01);
});

test('脚下壕段被炸塌，暂避后匍匐转移到附近完好战壕',()=>{
  const {g,u}=setup();
  g.earthworks=[[629,570,641,570,0],[682,570,696,570,0]];
  assert.ok(inTrench(g,u));
  g.applyHit({target:u,amount:12,side:1,shell:{x:635,y:570,radius:38}});
  assert.equal(g.collapsedTrenches.size,1);
  step(g,12);assert.equal(u.x,635);
  step(g,15);assert.equal(u.reaction.goal.x,689);
  step(g,48);assert.ok(inTrench(g,u)&&!prone(u,g.time));
});

test('附近没有掩体和射击目标，沿原指令匍匐，威胁解除后恢复行军',()=>{
  const {g,u,enemy}=setup();
  enemy.x=1100;
  g.command(725,570);
  const order=u.order;
  takeShelter(g,1,u.x,u.y,38);step(g,20);
  assert.ok(prone(u,g.time)&&!u.reaction.goal);
  assert.ok(u.x>638&&u.x<660);assert.equal(u.order,order);
  step(g,38);assert.ok(!u.reaction);
  step(g,12);assert.ok(u.x>=710);
});
