import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { createSave, validateSave } from '../src/savegame.js';
import { grade, earnMerit, assignRegiment, veteranFactor } from '../src/regiment.js';
import { weekNumber, bestWeek, weekStatus, weeklyRule } from '../src/weekly.js';

test('普通作战以有效命中累积战功，传统加成、火力上限、番号、存读档与多人隔离',()=>{
  const g=new Game('china','asia',{}, {mapId:'snowtosea',skirmishLayout:'duel'});
  const u=g.activeUnits(0,'rifle')[0],target=g.activeUnits(3,'rifle')[0];
  const damage=g.unitDamage(u,target);
  g.applyHit({target,side:0,sourceId:u.id,amount:32});
  assert.equal(u.merit,5);assert.equal(grade(u),0);
  earnMerit(g,u,1500);assert.equal(grade(u),3);assert.equal(u.merit,300);
  assert.equal(g.unitDamage(u,target),damage*1.12);
  g.selected=[u.id,target.id,u.id];
  assert.equal(assignRegiment(g,100),0);
  assert.equal(assignRegiment(g,9),1);assert.equal(target.regiment,undefined);
  g.selected=[u.id];const save=createSave(g),v=Game.fromSave(save).getEntity(u.id);
  assert.equal(v.regiment,9);assert.equal(v.merit,300);
  assert.equal(veteranFactor({multiplayer:true},v),1);
  save.state.units.find(x=>x.id===u.id).merit=301;assert.throws(()=>validateSave(save));
});
test('北京时间周一换题，断网保留单周最佳用时',()=>{
  const n=weekNumber(Date.parse('2026-12-20T16:00:00Z'));
  assert.equal(weekNumber(Date.parse('2026-12-20T15:59:59Z')),n-1);
  assert.equal(weeklyRule(n).from,'2026-12-21');assert.notEqual(weeklyRule(n).name,weeklyRule(n+1).name);
  const storage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v};
  assert.equal(bestWeek(n,storage,128),128);assert.equal(bestWeek(n,storage,140),128);
  assert.equal(bestWeek(n,storage,120),120);assert.equal(bestWeek(n,storage),120);
  assert.equal(bestWeek(n+1,storage),null);
});
test('每周四套任务都读取实际占领与运输回执，山口失守重计时',()=>{
  for(let week=0;week<4;week++){
    const g=new Game('china','asia',{}, {convoyRun:true,week});
    const s=createSave(g),h=Game.fromSave(s);assert.equal(h.weekly.week,week);
    assert.equal(weekStatus(g).done,false);
    g.convoy.run.delivered=2;g.weekly.air=4;
    g.oil[0].owner=g.oil[1].owner=0;
    if(week===1){
      g.beacons[0].owner=0;g.checkVictory(23);g.beacons[0].owner=null;g.checkVictory(2);
      assert.equal(g.weekly.hold,0);g.beacons[0].owner=0;
    }
    g.checkVictory(25);assert.equal(g.winner,0);
  }
});
