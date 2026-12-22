import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { createBattleServer } from '../server/index.mjs';
import { COOP_PROTOCOL as COMBINED_MAP_CAPABILITY, updateCooperation } from '../src/cooperative.js';
import { missionCode,parseMissionCode,reportLines } from '../src/share-battle.js';
import { OnlineGame } from '../src/online-game.js';

test('双人战役两条连接共享视野、指挥与三段任务，不泄露电脑方且不记对手战绩', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'gp-coop-'));
  const app = createBattleServer({ directory });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  const clients = [];
  t.after(async () => {
    clients.forEach(client => client.ws.terminate());
    await new Promise(resolve => app.server.close(resolve));
    await rm(directory, { recursive:true, force:true });
  });
  async function wait(client, predicate) {
    const until = Date.now() + 5000;
    while (Date.now() < until) {
      const index = client.messages.findIndex(predicate);
      if (index >= 0) return client.messages.splice(index, 1)[0];
      await new Promise(resolve => setTimeout(resolve, 15));
    }
    throw Error('等待对战消息超时');
  }
  async function guest(name, capable = true) {
    const response = await fetch(origin + '/api/session', {
      method:'POST', headers:{ Origin:origin, 'Content-Type':'application/json' }, body:JSON.stringify({ name })
    });
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const options = { headers:{ Origin:origin, Cookie:cookie } };
    const ws = capable ? new WebSocket(origin.replace('http:', 'ws:') + '/battle-socket', COMBINED_MAP_CAPABILITY, options) :
      new WebSocket(origin.replace('http:', 'ws:') + '/battle-socket', options);
    const client = { ws, messages:[] };
    clients.push(client);
    ws.on('message', bytes => client.messages.push(JSON.parse(bytes)));
    await wait(client, message => message.type === 'hello');
    return client;
  }
  const send = (client, message) => client.ws.send(JSON.stringify(message));

  const host=await guest('合作测试甲'),peer=await guest('合作测试乙'),old=await guest('旧版',false);
  send(host,{type:'create',coop:true,mapId:'valley',victoryMode:'quick',faction:'china'});
  await wait(host,m=>m.type==='error');
  send(host,{type:'create',coop:true,mapId:'confluence',victoryMode:'control',faction:'china'});
  const code=(await wait(host,m=>m.type==='room')).room.code;
  send(old,{type:'join',code,faction:'china'});
  await wait(old,m=>m.type==='error');
  send(peer,{type:'join',code,faction:'nato'});
  const joined=await wait(peer,m=>m.type==='room');
  assert.deepEqual(joined.room.members.map(m=>m.faction),['china','china']);
  send(peer,{type:'faction',faction:'nato'});
  assert.match(JSON.stringify(await wait(peer,m=>m.type==='error')),/房主/);
  send(peer,{type:'ready',ready:true});
  await wait(host,m=>m.type==='room'&&m.room.members[1]?.ready);
  send(host,{type:'faction',faction:'asia'});
  const revised=await wait(peer,m=>m.type==='room'&&m.room.members[0].faction==='asia');
  assert.ok(revised.room.members.every(m=>!m.ready&&m.faction==='asia'));
  send(host,{type:'faction',faction:'china'});
  await wait(host,m=>m.type==='room'&&m.room.members.every(m=>m?.faction==='china'));
  for(const client of [host,peer])send(client,{type:'ready',ready:true});
  await wait(host,m=>m.type==='room'&&m.room.members.every(m=>m?.ready));
  send(host,{type:'start'});
  const a=await wait(host,m=>m.type==='battle'),b=await wait(peer,m=>m.type==='battle');
  const sim=app.rooms.get(code).game;
  assert.equal(sim.isAI(1),true);assert.equal(sim.isAI(0),false);
  assert.equal(b.coopSeat,1);assert.deepEqual(a.view.fog,b.view.fog);
  assert.deepEqual(a.view.units,b.view.units);
  const view=new OnlineGame(b,{}, {send:()=>true});
  assert.equal(view.seat,0);assert.equal(view.coopSeat,1);
  assert.equal(view.players[0].faction,'china');
  assert.ok(view.homeX<view.world.width/2);
  const unit=view.activeUnits(0,'tank')[0],enemy=sim.ownedUnits(1,'tank')[0];
  assert.equal(view.getEntity(enemy.id),undefined);
  send(peer,{type:'command',action:'move',seq:1,selected:[unit.id],x:900,y:2100});
  assert.equal((await wait(peer,m=>m.type==='ack'&&m.seq===1)).ok,true);
  send(host,{type:'command',action:'move',seq:1,selected:[enemy.id],x:900,y:2100});
  assert.equal((await wait(host,m=>m.type==='ack'&&m.seq===1)).ok,false);
  send(host,{type:'command',action:'coop-mark',seq:2,id:unit.id});
  assert.ok((await wait(peer,m=>m.type==='snapshot'&&m.view.coop.markers[0])).view.coop.markers[0].x);
  send(host,{type:'command',action:'coop-mark',seq:3,id:unit.id});
  assert.equal((await wait(host,m=>m.type==='ack'&&m.seq===3)).ok,false);
  sim.logistics[0].delivered=900;updateCooperation(sim,.05);
  assert.equal(sim.coop.chapter,1);
  sim.beacons[1].owner=0;updateCooperation(sim,20.1);
  assert.equal(sim.coop.chapter,2);
  updateCooperation(sim,45.1);assert.ok(sim.running);
  sim.logistics[0].seaDelivered=900;
  const [end1,end2]=await Promise.all([host,peer].map(c=>wait(c,m=>m.type==='snapshot'&&!m.view.running)));
  assert.equal(end1.view.winner,0);assert.equal(end2.view.winner,0);
  assert.equal(app.accounts.db.prepare('select count(*) as n from matches').get().n,0);
  view.apply(end2);const brief=reportLines(view).join(' ');
  assert.match(brief,/双人合作胜利/);assert.doesNotMatch(brief,/合作测试|房间码/);
});
test('挑战码只重建约定任务，不携带玩家资料、战绩或脚本',()=>{
  assert.deepEqual(parseMissionCode(missionCode()),{convoyRun:true});
  assert.deepEqual(parseMissionCode(' ｄｇ６－ｗ００５０ '),{convoyRun:true,week:50});
  for(const bad of ['DG6-W9999','DG6-W0011?x','DG6-__proto__','123456',null,'x'.repeat(10000)])
    assert.throws(()=>parseMissionCode(bad));
});
