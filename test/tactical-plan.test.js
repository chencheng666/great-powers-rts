import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { MAPS } from '../src/data.js';
import { TacticalPlan, canPlan, firstVoyagePoint } from '../src/tactical-plan.js';
import { MAIN_MAPS, discoverMaps, deploymentMap, onlineMap } from '../src/map-discovery.js';
import { QUICK_PRESETS } from '../src/quick-entry.js';
import { snowBridge } from '../src/snow-to-sea.js';

function create(mapId='valleyTraining') {
  return new Game('china','nato',{}, {mapId, victoryMode:'control', difficulty:'standard'});
}
test('常规选图、成长、推荐和联机目标一致，历史存档只迁移下一局选项',()=>{
  assert.deepEqual(discoverMaps(Object.keys(MAPS)), MAIN_MAPS);
  assert.equal(new Set(MAIN_MAPS).size,6);
  for(const {mapId} of Object.values(QUICK_PRESETS))assert.ok(MAIN_MAPS.includes(mapId));
  for(const id of Object.keys(MAPS)) {
    assert.ok(MAIN_MAPS.includes(deploymentMap(id)));
    assert.ok(!MAPS[onlineMap(id)].singleplayerOnly);
    if(MAPS[id].missionOnly || MAPS[id].progression)continue;
    const g=create(id);g.update(.05);
    assert.equal(Game.fromSave(g.toSave()).mapId,id);
  }
  assert.equal(deploymentMap('ocean'),'confluence');
  assert.equal(deploymentMap('snowtosea',true),'sixfront');
  assert.equal(onlineMap('snowtosea'),'confluence');
  assert.equal(onlineMap('sixfront'),'sixfront');
});
test('战术暂停可编辑多队计划，不改变时间和旧命令，执行后航点随存档恢复',()=>{
  const g=create(), [a,b]=g.activeUnits(0,'rifle');
  g.selected=[a.id];g.command(750,700);
  const before=structuredClone(a.order);
  g.paused=true;
  const t=new TacticalPlan(g);
  assert.equal(t.add(940,590),'');
  assert.equal(t.add(1000,635,true),'');
  assert.equal(t.edit(1,-1),'');
  assert.equal(t.add(980,610),'');
  assert.equal(t.edit(2,0),'');
  g.selected=[b.id];assert.equal(t.add(850,640),'');
  g.update(.05);
  assert.deepEqual(a.order,before);assert.equal(g.time,0);
  assert.equal(t.routes.size,2);assert.ok(t.eta>0);
  assert.equal(t.execute(),'');
  assert.equal(a.order.type,'attackMove');assert.equal(a.orderQueue[0].x,940);
  assert.equal(b.order.x,850);assert.deepEqual(g.selected,[b.id]);
  const restored=Game.fromSave(g.toSave());
  assert.deepEqual(restored.getEntity(a.id).orderQueue,a.orderQueue);
  g.paused=false;
  for(let i=0;i<300;i++)g.update(.05);
  assert.ok(Math.hypot(a.x-940,a.y-590)<25);
});
test('规划拒绝越界、瘫痪、超长队列和联机调用，失败不会提交一半',()=>{
  const g=create(),u=g.activeUnits(0,'tank')[0];
  g.selected=[u.id];g.paused=true;const t=new TacticalPlan(g);
  assert.ok(t.add(-10,10));assert.ok(t.add(NaN,10));assert.equal(t.steps.length,0);
  for(let i=0;i<9;i++)assert.equal(t.add(950+i*15,725),'');
  assert.ok(t.add(950,725));assert.equal(t.steps.length,9);
  assert.equal(t.fuel,null);assert.doesNotMatch(t.forecast,/余油/);
  u.stunUntil=5;assert.ok(t.execute());assert.ok(!u.order);u.stunUntil=0;
  g.online=true;assert.equal(canPlan(g),false);assert.ok(t.execute());g.online=false;
  assert.equal(t.execute(),'');assert.equal(u.orderQueue.length,8);assert.doesNotThrow(()=>Game.fromSave(g.toSave()));
});
test('战术暂停各段独立保留队形，预览和执行坐标一致',()=>{
  const g=create();g.paused=true;
  g.selected=g.activeUnits(0,'rifle').map(u=>u.id);
  const t=new TacticalPlan(g);
  g.formationMode='line';assert.equal(t.add(960,715),'');
  const first=[...t.routes.values()].map(p=>p.orders[0]);
  g.formationMode='column';assert.equal(t.add(1150,715),'');
  assert.equal(t.execute(),'');
  assert.deepEqual(g.selected.map(id=>g.getEntity(id).order),first);
});
test('雪岭首航避开桥面和开场交火，等三十秒再下令仍能驶离并收到补给',()=>{
  const g=create('snowtosea'),ship=g.activeUnits(0,'patrol')[0];
  const start={x:ship.x,y:ship.y};
  assert.ok(!snowBridge(g.map,ship.x,ship.y));
  for(let i=0;i<600;i++)g.update(.05);
  assert.ok(ship.hp>0);
  const point=firstVoyagePoint(g,ship);
  assert.ok(point && !g.isNavalBlocked(point.x,point.y,40) && !snowBridge(g.map,point.x,point.y));
  g.selectEntity(ship);g.paused=true;
  const plan=new TacticalPlan(g);assert.equal(plan.add(point.x,point.y),'');
  assert.ok(plan.fuel>0 && plan.fuel<100);assert.match(plan.forecast,/余油/);
  g.paused=false;g.command(point.x,point.y);
  for(let i=0;i<40;i++)g.update(.05);
  assert.ok(Math.hypot(ship.x-start.x,ship.y-start.y)>30);
  assert.ok(g.logistics[0].delivered>=720);
});
