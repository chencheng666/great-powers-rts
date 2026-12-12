import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { validateSave, encodeStoredSave, parseSave } from '../src/savegame.js';
import { RELAY, relayScores, relayWindow, recordRelayDelivery, setRelayPriority, planRelayFreight } from '../src/tidal-relay.js';
import { solarPosition } from '../src/daylight.js';
import { followHeading } from '../src/field-camera.js';
import { hidePhotoMarkers, readPhoto, queuePhoto } from '../src/field-photo.js';
import { NavigationGrid } from '../src/navigation-grid.js';
import { UnitSpatialIndex } from '../src/unit-spacing.js';

const match = () => new Game('china','nato',{}, {tidalRelay:true});
test('接力仅进入雪岭单机，常规、战役与联网模式保持独立', () => {
  const g=match();
  assert.equal(g.mapId,'snowtosea');
  assert.equal(g.skirmishLayout,'teams');
  assert.deepEqual(g.enemySides(0),[2,3,5]);
  for (const options of [{mapId:'snowtosea',skirmishLayout:'teams'}, {mapId:'sixfront',multiplayer:true,tidalRelay:true}, {campaignId:'snowline',tidalRelay:true}]) {
    const other=new Game('china','nato',{},options);
    assert.equal(other.relay, undefined);
  }
});
test('卸货完成时按当前窗口得分，小包、空载和非经济增援不会多记', () => {
  const g=match();
  assert.equal(relayWindow(44.99).channel,'air');
  assert.equal(relayWindow(45).channel,'sea');
  assert.equal(recordRelayDelivery(g,1,false,720),6);
  assert.equal(recordRelayDelivery(g,2,true,900),6);
  assert.equal(recordRelayDelivery(g,2,false,180),1);
  assert.equal(recordRelayDelivery(g,0,true,0),0);
  g.time=45;
  assert.equal(recordRelayDelivery(g,4,true,900),8);
  assert.deepEqual(relayScores(g),[14,7]);
});
test('调度改变班次间隔和卸货进度，同时受暂停与冷却约束，电脑也遵循同一规则',()=>{
  const g=match();
  assert.equal(setRelayPriority(g,0,'air'),true);
  assert.equal(setRelayPriority(g,0,'sea'),false);
  const next=g.logistics[0].nextAir;g.update(.05);
  assert.ok(g.logistics[0].nextAir < next);
  const unit=g.launchFreight(1,false);
  planRelayFreight(g,1);assert.equal(g.relay.slots[1].priority,'air');
  assert.equal(setRelayPriority(g,1,'sea'),false);
  const f=unit.freight;
  g.flyFreightCircuit=()=>true;g.hasPower=()=>true;
  g.updateFreight(unit,.05); assert.ok(Math.abs(f.progress-.08)<1e-6);
  f.progress=5.99;g.updateFreight(unit,.05);g.updateFreight(unit,.05);
  assert.equal(f.phase,'outbound');assert.deepEqual(relayScores(g),[6,0]);
  g.time=26;g.paused=true;
  assert.equal(setRelayPriority(g,0,'sea'),false);
  g.paused=false;assert.equal(setRelayPriority(g,0,'sea'),true);
});
test('各队信标每十五秒结算一次，存档恢复保留已计分轮次和冷却时间',()=>{
  const g=match(); g.beacons[0].owner=0;g.beacons[1].owner=3;
  setRelayPriority(g,0,'air');
  g.time=15;g.checkVictory();g.checkVictory();
  assert.deepEqual(relayScores(g),[1,1]);
  const save=g.toSave();
  const restored=Game.fromSave(parseSave(encodeStoredSave(save)));
  restored.checkVictory();
  assert.deepEqual(restored.relay,g.relay);
  for (const change of [s=>s.state.relay.pulse++,s=>s.state.relay.slots.pop(),s=>s.state.relay.slots[0].air=999,s=>s.state.relay.slots[0].priority='bad',s=>s.config.skirmishLayout='ffa6']) {
    const bad=structuredClone(save);change(bad);assert.throws(()=>validateSave(bad));
  }
});
test('同时达标、时间到、淘汰分别结算，旧的控制分不能抢先结束接力赛',()=>{
  const g=match();g.players[0].controlScore=600;g.checkVictory();assert.equal(g.running,true);
  g.relay.slots[1].sea=RELAY.goal;g.relay.slots[5].air=RELAY.goal;
  g.checkVictory();assert.equal(g.winner,'draw');
  const late=match();late.time=RELAY.duration;late.relay.slots[4].air=4;late.checkVictory();assert.equal(late.winner,0);
  const lost=match();for(const p of lost.players)if(lost.isAlly(0,p.side))p.eliminated=true;
  lost.checkVictory();assert.equal(lost.winner,1);
});
test('太阳在读档后同相位，追随镜头跨角度边界不跳转，暂停不移动',()=>{
  assert.deepEqual(solarPosition(15),solarPosition(15));
  assert.notDeepEqual(solarPosition(0),solarPosition(120));
  assert.ok(Math.abs(solarPosition(480,true).x-solarPosition(0,true).x)<1e-6);
  const current=Math.PI-.01, desired=-Math.PI+.02;
  const next=followHeading(current,-Math.PI/2+.36-desired,.05);
  assert.ok(next>current && next-current<.03);
  assert.equal(followHeading(current,0,0),current);
});
test('留影只隐藏可见标志一次，像素读取失败也恢复选择圈',()=>{
  const ring={visible:true}, identity={visible:false}, mesh={visible:true};
  const view={entities:new Map([[0,{ring,identity}]]),identityBatches:{batches:new Map([[0,{mesh}]])},canvas:{toBlob(){throw new Error();}}};
  let result; assert.ok(queuePhoto(view,value=>{result=value;})); assert.equal(queuePhoto(view,()=>{}),false);
  const restore=hidePhotoMarkers(view);
  assert.equal(ring.visible,false);assert.equal(mesh.visible,false);
  readPhoto(view,restore);
  assert.equal(result,null);assert.ok(ring.visible&&mesh.visible);assert.equal(identity.visible,false);
});
test('建筑障碍重新定位后清理旧格，空间索引保持网格边缘和同层的遍历顺序',()=>{
  const grid=new NavigationGrid(10,10), b={x:5,y:5};
  grid.blockBuilding(b,10,8);assert.equal(grid.isWalkableAt(0,0),false);
  grid.restoreObstacles(); b.x=35;grid.blockBuilding(b,10,8);
  assert.equal(grid.isWalkableAt(0,0),true);assert.equal(grid.isWalkableAt(3,0),false);
  const u={type:'engineer',hp:12,x:224,y:225},a={...u,x:210},c={...u,y:200};
  const index=new UnitSpatialIndex([u,c,a,{...u,type:'containerShip'}]);
  assert.deepEqual(index.nearby(u),[a,c]);
});

test('接力复盘列出我方三席的贡献，不混入对手卸货分', async () => {
  const {relayReport} = await import('../src/relay-ui.js');
  const game = match();
  game.relay.slots[1].sea=6;
  game.relay.slots[4].air=4;
  game.relay.slots[3].air=8;
  const report=relayReport(game);
  assert.match(report,/10 ∶ 8/);
  assert.match(report,/友军 2 贡献 6 分/);
  assert.match(report,/友军 5 贡献 4 分/);
  assert.doesNotMatch(report,/友军 4/);
});
