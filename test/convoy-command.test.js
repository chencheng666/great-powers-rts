import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { createSave, validateSave } from '../src/savegame.js';
import { escortPlan, orderEscort, convoyForecast, cancelEscort } from '../src/convoy-command.js';
import { ActionReplay } from '../src/action-replay.js';
import { reportLines } from '../src/share-battle.js';

const start=(options={convoyRun:true})=>new Game('china','asia',{},options);
function advance(g,seconds){for(let i=0;i<seconds*20&&g.running;i++)g.update(.05);}

test('护航使用真实货船与出勤单位，暂停、空弹、手动接管、队友防守均优先',()=>{
  const g=start({mapId:'snowtosea',skirmishLayout:'teams'});
  assert.equal(escortPlan(g).find(m=>m.role==='ally').side,1);
  g.players[1].jointTask={phase:'defend'};
  assert.equal(escortPlan(g).find(m=>m.role==='ally').id,undefined);
  delete g.players[1].jointTask;
  g.paused=true;assert.equal(orderEscort(g),false);g.paused=false;
  const boat=g.activeUnits(0,'patrol')[0];boat.ammo=0;
  assert.equal(orderEscort(g,['sea']),false);
  boat.ammo=24;
  assert.equal(orderEscort(g,['sea','ally']),true);
  assert.deepEqual(g.convoy.task.members.map(m=>m.role),['sea','ally']);
  g.selected=[boat.id];g.stopSelected();advance(g,1);
  assert.equal(boat.order,null);assert.equal(g.convoy.task.members.length,1);
  cancelEscort(g);assert.equal(g.convoy.task,null);
  assert.equal(convoyForecast(start({mapId:'valley'})),null);
});

test('货运预测在卸货交火时暂停估算，读档不重复记账，篡改回执会被拒绝',()=>{
  let g=start();const initial=convoyForecast(g);
  assert.equal(initial.value,900);assert.equal(initial.wait,12);
  orderEscort(g);advance(g,13);
  assert.equal(g.convoy.run.launched,1);
  const ship=convoyForecast(g).cargo;
  ship.freight.blockedReason='combat';assert.equal(convoyForecast(g).eta,null);
  ship.freight.blockedReason='inbound';
  const save=createSave(g);
  g=Game.fromSave(save);g.paused=false;advance(g,38);
  assert.equal(g.logistics[0].seaDelivered,900);assert.equal(g.convoy.history.length,1);
  const bad=createSave(g);bad.state.convoy.run.delivered=2;assert.throws(()=>validateSave(bad));
  save.state.convoy.task.members[0].id=ship.id;assert.throws(()=>validateSave(save));
});

test('雪松桥三班封顶，失去港口或损失两班提前失败',()=>{
  const g=start();
  g.ownedBuildings(0,'dock')[0].hp=0;advance(g,.1);assert.equal(g.winner,3);
  const h=start();for(let i=0;i<2;i++){
    const u=h.launchFreight(0,true);h.damage(u,9999,3);advance(h,.1);
  }
  assert.equal(h.convoy.run.lost,2);assert.equal(h.winner,3);
  const lines=reportLines(h);
  assert.match(lines[2],/货船到港 0 艘　损失 2 艘　海运到账 0/);
  assert.match(lines[3],/物资合计/);
  assert.equal(lines.at(-1),'挑战码 DG6-SEA');
  const v=start();v.convoy.run.launched=3;assert.equal(v.launchFreight(0,true),null);
});

test('复盘不泄露迷雾单位，不重复录制暂停帧，超过三十秒滚动淘汰',()=>{
  const replay=new ActionReplay(),g=start();
  const hidden=g.activeUnits(3)[0];assert.ok(hidden);
  for(let i=0;i<=200;i++){g.time=i*.5;replay.record(g);replay.record(g);}
  assert.equal(replay.frames.length,61);assert.equal(replay.frames[0].time,70);
  assert.equal(replay.frames.at(-1).points.filter((_,i)=>i%7===0).includes(hidden.id),false);
  assert.equal(JSON.stringify(createSave(g)).includes('frames'),false);
});
