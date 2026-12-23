import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { OnlineGame } from '../src/online-game.js';
import { digPlan, startDig, inTrench, canEnter, validEarthworks } from '../src/trenches.js';
import { executeCommand } from '../server/commands.mjs';
import { battleView } from '../server/battle-view.mjs';

const line=[{x:600,y:570},{x:705,y:560},{x:730,y:630}];
const step=(g,n)=>{for(let i=0;i<n;i++)g.update(.05);};
function setup(options={}) {
  const g=new Game('china','asia',{},options);
  const team=g.activeUnits(0,'rifle');
  g.selected=team.map(u=>u.id);
  return {g,team};
}
function completed() {
  const {g,team}=setup();
  assert.ok(startDig(g,line));step(g,300);
  assert.equal(g.earthworks.length,14);
  return {g,team};
}

test('逐段施工、中止保留、接续开挖与工兵优先',()=>{
  const {g,team}=setup();
  const engineer=g.addUnit(0,'engineer',600,570);
  g.selected.push(engineer.id);
  assert.ok(startDig(g,line));
  assert.equal(engineer.order.type,'dig');
  assert.ok(team.every(u=>!u.order));
  step(g,24);
  const size=g.earthworks.length;
  assert.ok(size>0&&size<14);
  g.stopSelected();step(g,25);
  assert.equal(g.earthworks.length,size);
  const [,,x,y]=g.earthworks.at(-1);
  assert.ok(startDig(g,[{x:x+1,y:y-1},...line.slice(1)]));
  assert.deepEqual(engineer.order.points[0],{x,y});
  step(g,35);
  assert.ok(g.earthworks.length>size);
  const done=g.earthworks.length;
  engineer.hp=0;step(g,80);
  assert.equal(g.earthworks.length,done);
});

test('旧存档、施工中存档和沿壕移动中的存档都能恢复',()=>{
  const {g,team}=setup();
  const old=g.toSave();
  assert.equal(old.state.earthworks,undefined);
  assert.deepEqual(Game.fromSave(old).earthworks,[]);
  startDig(g,line);step(g,80);
  const save=g.toSave(),u=team[0];
  const h=Game.fromSave(save);
  assert.deepEqual(h.getEntity(u.id).order,u.order);
  h.paused=false;step(h,260);
  assert.equal(h.earthworks.length,14);
  h.selected=[u.id];h.command(600,570);step(h,10);
  const back=Game.fromSave(h.toSave());back.paused=false;step(back,100);
  assert.ok(inTrench(back,back.getEntity(u.id)));
  assert.ok(back.getEntity(u.id).x<603);
  save.state.units.find(v=>v.id===u.id).order.index=100;
  assert.throws(()=>Game.fromSave(save));
  const broken=h.toSave();
  broken.state.earthworks[0][2]=2300;
  assert.throws(()=>Game.fromSave(broken));
});

test('公路、建筑、盲区、过长路线与无效坐标无法开挖，车辆不能入壕',()=>{
  const {g}=setup();
  const y=g.world.height/2;
  for(const invalid of [null,[line[0]],[line[0],{x:NaN,y:2}],Array(25).fill(line[0]),
    [line[0],{x:1200,y:630}],[{x:560,y},{x:700,y}], [line[0],g.buildings[0]]])
    assert.ok(digPlan(g,invalid).error);
  assert.equal(validEarthworks([[1,1,2,2,0]],g.world,2),false);
  const tank=g.activeUnits(0,'tank')[0];
  assert.equal(canEnter(tank),false);g.selected=[tank.id];assert.equal(startDig(g,line),false);
  g.fog.explored.fill(false);assert.ok(digPlan(g,line).error);
});

test('三人入壕后沿折线行进，全程处于掩护内，离壕恢复普通移动',()=>{
  const {g,team}=completed();
  g.command(600,570);step(g,100);
  assert.ok(team.every(u=>inTrench(g,u)&&!u.order));
  g.command(730,630);
  assert.ok(team.every(u=>u.order.type==='trench'));
  for(let i=0;i<75;i++){g.update(.05);assert.ok(team.every(u=>inTrench(g,u)));}
  assert.ok(team.every(u=>!u.order&&u.x>705));
  assert.equal(new Set(team.map(u=>Math.round(u.x))).size,3);
  g.command(550,705);step(g,110);
  assert.ok(team.every(u=>!inTrench(g,u)));
});

test('壕内步兵边走边射，守位不追敌，停火后仍能沿壕走',()=>{
  const {g,team:[u]}=completed();
  g.selected=[u.id];
  const enemy=g.addUnit(1,'tank',675,477);
  enemy.stunUntil=100;
  g.updateFog();
  const open={...u,x:550,y:625};
  assert.ok(Math.abs(g.unitDamage(enemy,u)/g.unitDamage(enemy,open)-.55)<.001);
  const hp=enemy.hp,ammo=u.ammo;
  g.command(600,570);
  step(g,26);
  assert.equal(u.order.type,'trench');
  assert.ok(u.ammo<ammo&&inTrench(g,u)&&u.x<700);
  step(g,60);
  assert.ok(enemy.hp<hp&&inTrench(g,u));
  const pos=[u.x,u.y];
  enemy.x=814;enemy.y=565;step(g,30);
  assert.deepEqual([u.x,u.y],pos);
  enemy.x=675;enemy.y=477;g.setCombatStance('ceasefire');
  const left=u.ammo;g.command(730,630);step(g,80);
  assert.equal(left,u.ammo);assert.ok(u.x>727&&inTrench(g,u));
});

test('预设雪地壕沟可以进入，沿壕而行再走出掩体',()=>{
  const {g,team:[u]}=setup({mapId:'snowtosea'});
  g.fog.explored.fill(true);
  const l=g.fixedTrenches.find(l=>l.length>15);
  [u.x,u.y]=l[0];g.selected=[u.id];g.orderMode='trench';
  assert.ok(g.command(...l[12]));
  for(let i=0;i<80;i++){g.update(.05);assert.ok(inTrench(g,u));}
  assert.ok(Math.hypot(u.x-l[12][0],u.y-l[12][1])<3);
  g.command(u.x+90,u.y+90);
  assert.equal(u.order?.takeCover,undefined);
});

test('联机服务端验证归属和施工，重连恢复壕线，敌方侦察前不能借指令探路',()=>{
  const {g,team}=setup({multiplayer:true});
  const cmd={action:'dig',selected:[team[0].id],points:line};
  assert.equal(executeCommand(g,1,cmd),false);
  assert.equal(executeCommand(g,0,{...cmd,points:[line[0]]}),false);
  assert.ok(executeCommand(g,0,cmd));
  step(g,80);
  assert.deepEqual(battleView(g,1).earthworks,[]);
  assert.ok(battleView(g,0).earthworks.length>0);
  g.fogs[1].explored.fill(true);
  const move={action:'move',selected:[g.activeUnits(1,'rifle')[0].id],mode:'trench',...line[0]};
  assert.equal(executeCommand(g,1,move),false);
  step(g,240);
  const payload={seat:0,config:{mapId:'valley',battleId:g.battleId,battlefieldScale:1},view:battleView(g,0)};
  const client=new OnlineGame(payload,{}, {send:m=>executeCommand(g,0,m)});
  assert.equal(client.earthworks.length,14);
  client.selected=cmd.selected;client.orderMode='trench';
  assert.ok(client.command(600,570));assert.equal(team[0].order.type,'trench');
  g.fogs[1].visible.fill(true);
  const view=battleView(g,1);
  assert.equal(view.earthworks.length,14);
  assert.ok(view.earthworks.every(s=>s[4]===1));
  assert.equal(view.units.find(u=>u.id===team[0].id).order,null);
  g.fogs[1].visible.fill(false);
  assert.equal(battleView(g,1).earthworks.length,14);
});
