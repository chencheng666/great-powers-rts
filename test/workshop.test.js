import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { MAPS } from '../src/data.js';
import { createSave,validateSave,parseSave,encodeStoredSave } from '../src/savegame.js';
import { BLUEPRINTS, blankWork, workCode, parseWork, point, place, atCell, cell, writable, validateWork } from '../src/workshop.js';
import { parseMissionCode } from '../src/share-battle.js';
import { readShelf, updateShelf } from '../src/workshop-library.js';
import { paintTheaterGround } from '../src/theater-scenery.js';
import { inCover } from '../src/tactical-rules.js';

const start=w=>new Game('china','asia',{},parseMissionCode(workCode(w)));
const restore=g=>Game.fromSave(parseSave(encodeStoredSave(createSave(g))));
test('共创作品可跨端导入，不能夹带任意文本、额外字段或非法地形',()=>{
  for(const w of BLUEPRINTS)assert.deepEqual(parseWork(workCode(w)),w);
  for(const code of ['DG6-M1-','aaa','DG6-M1-'+'A'.repeat(300),'DG6-M1-<img src=x>',workCode(BLUEPRINTS[0])+'!'])assert.throws(()=>parseWork(code));
  for(const o of [{name:'a'},{when:0},{effect:8},{goal:'0'},{beacon:1},{v:2},{budget:99},{cells:[[111,9]]},{cells:[[111,1],[111,3]]},{cells:[[60,2]]},{cells:[[131,0,0]]}])
    assert.throws(()=>validateWork({...blankWork(),...o}));
  assert.throws(()=>place(blankWork(),130,1));
  assert.throws(()=>place(blankWork(),cell(6,7),3));
  assert.equal(writable(cell(6,8)),false);
  assert.equal(writable(cell(12,5)),true);
  let w=blankWork();
  for(const [x,y]of [[9,6],[10,5],[10,7]])w=place(w,cell(x,y),0);
  assert.throws(()=>place(w,cell(11,6),0),/通道/);
});
test('地形、油井、掩体和物资在碰撞、交战和存档里使用相同坐标，常规地图保持不变',()=>{
  const before=JSON.stringify(MAPS.valley);
  let w=place(blankWork(),cell(11,6),4);
  w=place(w,cell(8,3),5);
  for(const [x,k] of [[7,0],[8,1],[9,2],[12,3]])w=place(w,cell(x,6),k);
  assert.equal(atCell(place(w,cell(7,6),7),cell(7,6)),undefined);
  const g=start(w);
  for(const session of [g,restore(g)]){
    assert.equal(session.mapId,'valley');
    assert.equal(session.beacons[0].x,11*112);
    assert.equal(session.oil[0].y,3*120);
    assert.ok(session.isGroundBlocked(784,720));
    assert.ok(inCover(session.map,{type:'rifle',kind:'unit',x:896,y:720}));
    assert.deepEqual(session.resourceSites.map(s=>s.type),['cache','depot']);
    assert.deepEqual(session.blueprint,w);
  }
  const save=createSave(g);
  save.state.beacons[0].x+=80;
  assert.throws(()=>validateSave(save));
  assert.equal(JSON.stringify(MAPS.valley),before);
  const online=new Game('china','asia',{}, {mapId:'valley',multiplayer:true,workCode:workCode(w)});
  assert.equal(online.customMission,undefined);
});
test('任务触发器只执行一次，过关、超时和驻守中断分别结算',()=>{
  const g=start({...blankWork(),effect:0}),p=g.players[0],cash=p.credits;
  g.oil[0].owner=0;g.checkVictory(.05);g.checkVictory(.05);
  assert.equal(p.credits,cash+1200);
  const copied=restore(g);copied.checkVictory(.1);
  assert.equal(copied.players[0].credits,p.credits);
  g.beacons[0].owner=0;g.checkVictory(27);
  g.beacons[0].owner=1;g.checkVictory(.1);
  assert.equal(g.customMission.hold,0);
  g.beacons[0].owner=0;g.checkVictory(30);assert.equal(g.winner,0);
  for(const [goal,expected] of [[0,1],[1,0],[2,1]]){
    const h=start({...blankWork(),goal});
    h.time=180;h.checkVictory(.05);
    assert.equal(h.winner,expected);
  }
});
test('三套模板真实推进并保留增援波次、地貌与一次性事件',()=>{
  for(const w of BLUEPRINTS){
    let g=start(w);
    assert.doesNotThrow(()=>paintTheaterGround({},g.map,()=>{},{}));
    for(let i=0;i<1350;i++)g.update(.05);
    const restored=restore(g);
    assert.deepEqual(restored.customMission,g.customMission);
    assert.equal(restored.map.workTheme,w.theme);
    if(w.theme===1){
      assert.equal(restored.customMission.waves,1);
      assert.ok(restored.customMission.fired);
    }
  }
});
test('本机作品架会去重并隔离已发布的作品，异常数据不能进入列表',()=>{
  const cache=new Map(),storage={setItem:(k,v)=>cache.set(k,v),getItem:k=>cache.get(k)};
  const a=workCode(BLUEPRINTS[0]),b=workCode(BLUEPRINTS[1]);
  updateShelf(storage,a);updateShelf(storage,b);updateShelf(storage,b);
  updateShelf(storage,a,true,true);
  assert.deepEqual(readShelf(storage),[b,a]);
  updateShelf(storage,a,false);assert.deepEqual(readShelf(storage,true),[a]);
  assert.deepEqual(readShelf(storage),[b]);
  assert.deepEqual(readShelf({getItem:()=>JSON.stringify([null,'bad',b])}),[b]);
});
