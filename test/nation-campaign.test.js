import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {createSave, encodeStoredSave, parseSave, validateSave} from '../src/savegame.js';
import {invest, dispatchEngineer, nationProgress, NATION_GOALS} from '../src/nation-campaign.js';

const start=()=>new Game('china','asia',{}, {nation:true});
const restored=g=>Game.fromSave(parseSave(encodeStoredSave(createSave(g))));

test('首府和外区的融资受暂停、资金、所有权和设施等级约束',()=>{
  const g=start(),n=g.nation,p=g.players[0],credits=p.credits;
  g.paused=true;assert.equal(invest(g,0,0),false);g.paused=false;
  assert.equal(invest(g,1,0),false);
  assert.equal(invest(g,0,3),false);
  assert.ok(invest(g,0,0));assert.ok(!invest(g,0,2));
  assert.ok(invest(g,0,0));assert.ok(!invest(g,0,0));
  assert.equal(p.credits,credits-1600);
  g.logistics[0].delivered+=900;
  g.checkVictory();g.checkVictory();
  assert.equal(n.trade,180);
  const copy=restored(g);
  copy.checkVictory();
  assert.equal(copy.nation.trade,180);
  assert.equal(copy.players[0].credits,credits-1600+180);
  p.credits=599;g.beacons[0].owner=0;
  assert.equal(invest(g,1,1),false);
});

test('修造所只维修驻区内的己方单位，被夺取时停产，收复后恢复',()=>{
  const g=start(),site=g.beacons[1];
  site.owner=0;
  assert.ok(invest(g,2,1));
  const units=[g.spawnUnit(0,'tank',site.x,site.y),g.spawnUnit(3,'tank',site.x,site.y),g.ownedUnits(0,'tank')[0]];
  units.forEach(u=>u.hp=80);
  g.checkVictory(1);
  assert.deepEqual(units.map(u=>u.hp),[84,80,80]);
  site.owner=3;g.checkVictory(1);
  assert.equal(g.nation.growth,1);
  assert.equal(units[0].hp,84);
  site.owner=0;g.checkVictory(1);
  assert.equal(units[0].hp,88);
});

test('三章实战连续结算，工程师不抢单，跨章存读保留产业，守住三处区域达成联盟',()=>{
  let g=start();
  assert.ok(invest(g,0,0));
  assert.equal(dispatchEngineer(g,g.beacons[4]),null);
  for(const b of [g.oil[0],g.beacons[0],g.beacons[1],g.beacons[3]]){
    assert.ok(dispatchEngineer(g,b));assert.equal(dispatchEngineer(g,b),null);
  }
  g.ownedUnits(0,'tank')[0].order={type:'attackMove',x:2900,y:1030};
  g.ownedUnits(0,'rifle').forEach((u,i)=>u.order={type:'attackMove',x:2880+40*i,y:2680});
  let stage=0;
  for(let i=0;i<5200&&g.running;i++){
    g.update(.05);
    for(const b of [1,2,4])if(!g.nation.districts[b].level&&g.beacons[b-1].owner===0)assert.ok(invest(g,b,2));
    if(g.nation.chapter!==stage){
      assert.equal(g.nation.chapter,++stage);
      const before=g.nation;
      g=restored(g);g.paused=false;
      assert.deepEqual(g.nation,before);
      assert.equal(nationProgress(g).supply,0);
    }
  }
  assert.equal(stage,2);
  assert.equal(g.nation.outcome,'union');assert.equal(g.winner,0);
});

test('商贸胜利只认当章新增运输与实际控制的外区，控制不足会重置争夺时间',()=>{
  const g=start(),n=g.nation;
  n.chapter=2;n.growth=1200;n.base=900;g.logistics[0].delivered=NATION_GOALS.trade;
  for(let i=0;i<3;i++){g.beacons[i].owner=0;assert.ok(invest(g,i+1,2));}
  g.checkVictory(10);assert.equal(n.hold,10);assert.ok(g.running);
  g.beacons[0].owner=3;g.beacons[1].owner=3;g.checkVictory(.1);assert.equal(n.hold,0);
  g.logistics[0].delivered+=900;g.checkVictory(.1);assert.ok(g.running);
  g.beacons[1].owner=0;g.checkVictory(.1);assert.equal(n.outcome,'trade');
});

test('封锁、首府失守和直取指挥中心单独结算，拒绝混入异常存档',()=>{
  const g=start(),s=createSave(g);
  for(const bad of [{hold:-1},{chapter:3},{outcome:'trade'},{districts:[]},{growth:Infinity},{base:800}])
    assert.throws(()=>validateSave({...s,state:{...s.state,nation:{...s.state.nation,...bad}}}));
  g.nation.chapter=2;
  g.beacons.slice(0,3).forEach(b=>b.owner=3);
  for(let i=0;i<NATION_GOALS.blockade;i++)g.checkVictory(1);
  assert.equal(g.nation.outcome,'blockade');assert.equal(g.winner,3);
  for(const side of [0,3]){
    const h=start();h.ownedBuildings(side,'hq')[0].hp=0;h.checkVictory(.05);
    assert.equal(h.nation.outcome,side===0?'lost':'command');
  }
});
