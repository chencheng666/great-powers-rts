import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../src/game.js';
import { startDig, inTrench } from '../src/trenches.js';
import { peeking, underFire, SHELTER_TIME } from '../src/trench-combat.js';
import { createPersonnel } from '../src/personnel-models.js';
import { excavation } from '../src/trench-surface.js';
import { animateStride, updatePersonnelPosture } from '../src/unit-animation.js';
import { modelShotOrigin } from '../src/open-assets.js';
import { battleView } from '../server/battle-view.mjs';
import { OnlineGame } from '../src/online-game.js';

const tick=(g,n=1)=>{for(let i=0;i<n;i++)g.update(.05);};
function setup(multiplayer=false){
  const g=new Game('china','asia',{}, {multiplayer});
  const u=g.activeUnits(0,'rifle')[0];
  g.selected=[u.id];
  assert.ok(startDig(g,[{x:600,y:570},{x:705,y:560},{x:730,y:630}]));
  tick(g,300);
  assert.ok(inTrench(g,u));
  return {g,u};
}

test('壕内沿线行进、探身、射击和避炮由髋膝、躯干和枪托联动，脚底基准固定',()=>{
  const {g,u}=setup();
  const model=createPersonnel('rifle'),upperBody=model.getObjectByName('upper_body');
  const entry={model,upperBody,scale:5.1,groundFactor:1.7,weaponPose:model.getObjectByName('weapon_pose'),
    legs:['left','right'].map(s=>model.getObjectByName('leg_'+s))};
  function pose(speed){
    const a=entry.animation={speed,phase:1,aimPitch:0};
    updatePersonnelPosture(entry,a,u,g,.05,false);
    animateStride(entry,a,u.id,g.time);
    model.scale.setScalar(entry.scale*entry.groundFactor);
    model.position.y=excavation(0,0,[[-7,0,7,0]],new Set(),entry.groundFactor===1?.57:1)[0];
    model.updateMatrixWorld();
    return {bend:upperBody.rotation.z,knee:model.getObjectByName('knee_left').rotation.z,
      waist:upperBody.position.y,floor:model.position.y,top:new THREE.Box3().setFromObject(model,true).max.y,
      muzzle:modelShotOrigin({},entry).sourceHeight};
  }
  for(const factor of [1,1.7,2]){
    entry.groundFactor=factor;
    delete u.lastFireAt;delete u.trenchDuckUntil;
    const walk=pose(1);
    u.lastFireAt=g.time;
    const fire=pose(1);
    u.trenchDuckUntil=g.time+.85;
    const duck=pose(0);
    assert.equal(walk.floor,fire.floor);assert.equal(walk.floor,duck.floor);
    assert.ok(duck.bend<walk.bend && walk.bend<-.4 && fire.bend>-.12);
    assert.ok(fire.waist>walk.waist && walk.waist>duck.waist);
    assert.ok(fire.top>walk.top && walk.top>duck.top);
    const rim=3.95*(factor===1?.57:1);
    assert.ok(fire.muzzle>rim && duck.muzzle<rim && duck.top<rim);
    assert.ok(duck.knee<fire.knee);
  }
});

test('探身先于实弹，停火能打断瞄准，保持射击时冷却内完成下一次抬枪',()=>{
  const {g,u}=setup(),enemy=g.addUnit(1,'tank',790,530);
  enemy.stunUntil=100;g.updateFog();u.fireTimer=0;
  const ammo=u.ammo;
  tick(g);
  assert.ok(peeking(u,g.time));assert.equal(u.ammo,ammo);
  g.setCombatStance('ceasefire');tick(g,6);
  assert.equal(u.ammo,ammo);assert.equal(peeking(u,g.time),false);
  g.setCombatStance('free');tick(g,4);
  assert.equal(u.ammo,ammo-1);assert.ok(peeking(u,g.time));
  tick(g,8);assert.equal(peeking(u,g.time),false);
  tick(g,8);assert.equal(u.ammo,ammo-2);
});

test('临近的火箭弹触发低姿，暂停移动和射击，落地后自动恢复原路线',()=>{
  const {g,u}=setup(),source=g.addUnit(1,'rocket',1010,630);
  source.stunUntil=100;
  g.launchProjectile(source,u,10,'rocket');
  tick(g,10);assert.equal(underFire(u,g.time),false);
  tick(g,4);assert.ok(underFire(u,g.time));
  const enemy=g.addUnit(1,'rifle',780,500);enemy.stunUntil=100;g.updateFog();
  g.command(600,570);
  const route=structuredClone(u.order),ammo=u.ammo,health=u.hp;
  tick(g,10);
  assert.ok(u.hp<health);assert.equal(u.ammo,ammo);assert.deepEqual(u.order,route);
  assert.ok(underFire(u,g.time)&&!peeking(u,g.time));
  tick(g,18);
  assert.ok(!underFire(u,g.time)&&inTrench(g,u)&&u.ammo<ammo&&u.y<625);
});

test('仅影响落点附近的敌方壕内步兵，连击续时，轻武器和被拦截的炮弹不会触发',()=>{
  const {g,u}=setup(),tank=g.addUnit(1,'tank',920,630);
  const worker=g.addUnit(0,'engineer',719,599),scout=g.addUnit(0,'scout',600,570);
  const open=g.addUnit(0,'rifle',748,635);
  assert.ok(inTrench(g,worker)&&inTrench(g,scout)&&!inTrench(g,open));
  g.fire(tank,u,1,'rifle');
  assert.ok(!underFire(u,g.time));
  g.launchProjectile(tank,u,1,'rocket');g.projectiles.at(-1).hp=0;g.updateProjectiles(.05);
  assert.ok(!underFire(u,g.time));
  g.fire(tank,u,1,'tank');
  assert.ok(underFire(u,g.time)&&underFire(worker,g.time));
  assert.ok(!underFire(scout,g.time)&&!underFire(open,g.time));
  const first=u.trenchDuckUntil;
  g.time+=.3;g.fire(tank,u,1,'tank');
  assert.ok(u.trenchDuckUntil>first);
  assert.equal(u.trenchDuckUntil,g.time+SHELTER_TIME);
});

test('存档暂停、读档及联机重连沿用同一避炮截止时间，不暴露敌方路线',()=>{
  for(const online of [false,true]){
    const {g,u}=setup(online);
    g.command(600,570);
    const tank=g.addUnit(1,'tank',840,630);tank.stunUntil=100;g.updateFog();
    g.fire(tank,u,4,'tank');
    if(online){
      const payload={seat:0,config:{mapId:'valley',battleId:g.battleId,battlefieldScale:1},view:battleView(g,0)};
      const client=new OnlineGame(payload,{}, {send:()=>true});
      assert.equal(client.getEntity(u.id).trenchDuckUntil,u.trenchDuckUntil);
      assert.equal(battleView(g,1).units.find(v=>v.id===u.id).order,null);
    }else{
      const save=g.toSave(),h=Game.fromSave(save),v=h.getEntity(u.id);
      const time=h.time;
      tick(h,40);assert.equal(h.time,time);assert.ok(underFire(v,h.time));
      h.paused=false;tick(h,22);assert.ok(!underFire(v,h.time)&&v.y<u.y);
      save.state.units.find(q=>q.id===u.id).trenchDuckUntil=g.time+100;
      assert.throws(()=>Game.fromSave(save));
    }
  }
});
