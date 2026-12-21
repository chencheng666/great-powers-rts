import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { UNITS } from '../src/data.js';
import { inCover } from '../src/tactical-rules.js';
import { FORMATIONS, formationOffsets, unitRadius } from '../src/unit-spacing.js';
import { validateSave } from '../src/savegame.js';

const gap = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
const advance = (g, seconds) => { for (let i = 0; i < seconds * 20; i++) g.update(.05); };
function quiet(mapId = 'valleyTraining', multiplayer = false) {
  const g = new Game('china', 'nato', {}, { mapId, multiplayer });
  g.units = [];
  g.updateLogistics = g.updateAI = g.launchAIWave = g.checkVictory = () => {};
  return g;
}
function squad(g) {
  const units = Array.from({ length:5 }, (_, i) => g.addUnit(0, 'rifle', 950, 635 + i * 50));
  g.selected = units.map(u => u.id);
  return units;
}

test('已探索灰谷边缘，同一点方阵、横队和纵队的预览与实走一致', () => {
  for (const mode of FORMATIONS) {
    const g = quiet(), units = squad(g);
    g.fog.explored.fill(true);
    g.formationMode = mode;
    const plan = g.previewFormation(1328, 735);
    assert.equal(plan.covered, 5);
    assert.equal(plan.blocked, 0);
    assert.ok(units.every(u => !u.order));
    g.command(1328, 735);
    for (const slot of plan.slots) {
      const u = g.getEntity(slot.id);
      assert.equal(gap(slot, u.order), 0);
      assert.ok(slot.takeCover && u.order.takeCover);
    }
    advance(g, 14);
    assert.ok(units.every(u => inCover(g.map,u) && !u.order));
    for (const a of units) for (const b of units) if (a.id < b.id) assert.ok(gap(a,b) > unitRadius(a) + unitRadius(b));
  }
});

test('盲区不显示掩体或透露敌方建筑，突击兵抵近探明后再按地形修正', () => {
  const g = quiet(), units = squad(g);
  const plan = g.previewFormation(1328,735);
  assert.equal(plan.covered, 0);
  const hidden = g.addBuilding(1,'barracks',1312,735);
  assert.deepEqual(g.previewFormation(1328,735), plan);
  g.buildings = g.buildings.filter(b => b !== hidden);
  g.command(1328,735);
  assert.ok(units.every(u => !u.order.takeCover && u.order.onSight));
  advance(g, 14);
  assert.ok(units.every(u => inCover(g.map,u)));
});

test('关闭辅助保留精确编队，战术预览按传入航点排位且不改当前选择', () => {
  const g = quiet(), units = squad(g);
  g.fog.explored.fill(true); g.smartCover = false;
  assert.equal(g.previewFormation(1328,735).covered, 2);
  const before = structuredClone(units);
  const plan = g.previewFormation(1250,735, units.map(u => ({ ...u,x:1250,y:400 })), 'line', false);
  assert.equal(new Set(plan.slots.map(p => Math.round(p.y))).size, 1);
  assert.equal(new Set(plan.slots.map(p => Math.round(p.x))).size, 5);
  assert.equal(g.previewFormation(1328,735,units,'square',true).covered,5);
  assert.deepEqual(units, before);
  assert.equal(g.formationMode, 'square');
  assert.equal(g.smartCover, false);
  g.command(1328,735);
  advance(g,14);
  assert.equal(units.filter(u => inCover(g.map,u)).length,2);
});

test('横队垂直行军、纵队沿行军方向，追加航点按上一段的终点转向', () => {
  const g = quiet(), units = squad(g);
  const line = formationOffsets(units,{ x:1180,y:735 },'line');
  assert.ok([...line.values()].every(v => Math.abs(v.x) < 1e-8));
  g.formationMode = 'column';
  g.command(1180,735);
  assert.ok(units.every(u => Math.abs(u.order.y-735) < 1e-8));
  assert.ok(g.appendWaypoint(1180,1200));
  assert.ok(units.every(u => Math.abs(u.orderQueue[0].x-1180) < 1e-8));
});

test('主动寻找掩体、留在射界内还击，停止、警戒、停火、明确目标均优先', () => {
  const g = quiet(), u = g.addUnit(0,'rifle',1280,735), target = g.addUnit(1,'tank',1430,735);
  target.stunUntil = 200;
  g.selected = [u.id];
  g.fog.explored.fill(true); g.fog.visible.fill(true); g.fogTimer = 1e5;
  g.stopSelected(); advance(g,.75);
  assert.equal(u.x,1280);
  g.setCombatStance('guard'); advance(g,.75);
  assert.equal(u.x,1280);
  g.setCombatStance('ceasefire'); const ammo = u.ammo; advance(g,1);
  assert.equal(u.ammo,ammo);
  g.setCombatStance('free'); advance(g,.05);
  assert.ok(u.order.takeCover);
  advance(g,3);
  assert.ok(inCover(g.map,u) && u.ammo < ammo);
  const p = { x:u.x,y:u.y };
  target.x = 1550; advance(g,1);
  assert.equal(gap(u,p),0);
  g.command(target.x,target.y);
  assert.equal(u.order.type,'attack');
  advance(g,.5);
  assert.ok(gap(u,p) > 10);
});

test('混编不把坦克吸进掩体，工程师能按顺序移动、攻击移动、占领', () => {
  const g = quiet(), engineer = g.addUnit(0,'engineer',1120,735), tank = g.addUnit(0,'tank',1000,735);
  g.selected = [engineer.id,tank.id]; g.fog.explored.fill(true);
  g.command(1330,735);
  assert.ok(!tank.order.takeCover);
  g.selected = [engineer.id];
  g.command(1200,650); g.appendWaypoint(1370,570,true);
  advance(g,9);
  assert.equal(engineer.order,null);
  assert.ok(gap(engineer,{ x:1370,y:570 }) <= 11);
  g.command(g.oil[0].x,g.oil[0].y);
  assert.equal(engineer.order.type,'capture');
  advance(g,4);
  assert.equal(g.oil[0].owner,0);
});

test('雪岭、灰谷和远洋护卫耗尽弹药后真实整补，回到领队新位置并停稳', () => {
  for (const map of ['valleyTraining','ocean','snowtosea']) {
    const g = quiet(map), sea = map === 'ocean';
    const leader = g.addUnit(0,sea ? 'frigate' : 'tank',1500,1100);
    const u = g.addUnit(0,sea ? 'patrol' : 'rifle',sea ? 1250 : 950,950);
    g.players[0].credits = 6000;
    g.selected = [u.id]; g.orderMode = 'escort';
    assert.ok(g.command(leader.x,leader.y));
    u.ammo = 0;
    g.selected = [leader.id]; g.command(2100,1100);
    advance(g,.05);
    assert.equal(u.order.type,'rearm');
    advance(g,60);
    assert.equal(u.ammo,UNITS[u.type].ammo);
    assert.equal(u.escort.leaderId,leader.id);
    assert.ok(leader.x > 2050 && gap(u,leader) < (sea ? 220 : 145),map);
    const p = {x:u.x,y:u.y}; advance(g,2);
    assert.equal(gap(p,u),0);
  }
});

test('多名护卫分配不同位置，队长损失与改派都能解除护卫，禁止循环跟随', () => {
  const g = quiet(), units = squad(g), leader = g.addUnit(0,'tank',1200,970);
  const enemy = g.addUnit(1,'tank',2700,1900);
  assert.equal(g.commandEscort(enemy.id),false);
  assert.ok(g.commandEscort(leader.id));
  assert.equal(new Set(units.map(u => u.escort.slot)).size,5);
  g.selected = [leader.id]; assert.equal(g.commandEscort(units[0].id),false);
  const [a,b,c,d,e] = units;
  g.selected = [a.id]; g.stopSelected();
  g.selected = [b.id]; g.command(880,420);
  g.selected = [c.id]; g.setCombatStance('guard');
  g.selected = [d.id]; g.appendWaypoint(920,970);
  assert.ok([a,b,c,d].every(u => !u.escort));
  assert.ok(e.escort);
  leader.hp = 0;
  advance(g,1);
  assert.ok(!e.escort && !e.order?.following);
});

test('跨岛预警无需寻路，不允许隔海跟随，编队与单兵的地形修正一致', () => {
  const g = quiet('snowtosea'), u = g.addUnit(0,'rifle',1200,1200), island = g.addUnit(0,'tank',4020,5030);
  g.selected = [u.id];
  g.findPath = () => assert.fail('鼠标预览不应触发寻路');
  assert.equal(g.previewFormation(island.x,island.y).blocked,1);
  assert.equal(g.commandEscort(island.id),false);
  assert.equal(g.previewFormation(4910,2330).blocked,0);
  const b = g.addUnit(0,'tank',1160,1200);
  g.selected = [u.id,b.id];
  const point = {x:4608,y:5184}, offsets = formationOffsets([u,b],point);
  const preview = g.previewFormation(point.x,point.y);
  assert.equal(preview.adjusted,2);
  for (const p of preview.slots) {
    const offset = offsets.get(p.id);
    assert.equal(gap(p,g.resolveMoveGoal(g.getEntity(p.id),point.x+offset.x,point.y+offset.y)),0);
  }
});

test('联机不启用本地排位和自主掩体，护卫不绕过指令锁定', () => {
  const g = quiet('valleyTraining',true), units = squad(g), leader = g.addUnit(0,'tank',1170,920);
  g.formationMode = 'line'; g.fog.explored.fill(true);
  assert.equal(g.commandEscort(leader.id),false);
  assert.equal(g.previewFormation(1328,735).slots.length,0);
  g.command(1328,735);
  assert.ok(units.every(u => !u.order.takeCover));
  assert.equal(new Set(units.map(u => u.order.x)).size,2);
  g.multiplayer = false; g.isControlLocked = () => true;
  assert.equal(g.commandEscort(leader.id),false);
});

test('护卫和队形持久化，旧档按方阵恢复，拒绝损坏的护卫和队形字段', () => {
  const g = quiet(), unit = g.addUnit(0,'rifle',1040,650), leader = g.addUnit(0,'tank',1180,840);
  g.selected = [unit.id]; g.formationMode = 'column'; g.smartCover = false;
  assert.ok(g.commandEscort(leader.id));
  const save = g.toSave(), loaded = Game.fromSave(save);
  assert.deepEqual(loaded.getEntity(unit.id).escort,unit.escort);
  assert.equal(loaded.formationMode,'column');
  assert.equal(loaded.smartCover,false);
  const old = structuredClone(save); delete old.state.formationMode; delete old.state.smartCover;
  const restored = Game.fromSave(old);
  assert.equal(restored.formationMode,'square'); assert.equal(restored.smartCover,true);
  for (const breakSave of [
    s => s.formationMode = '无效', s => s.smartCover = 1, s => s.units[0].escort.leaderId = unit.id,
    s => s.units[0].escort.nextAt = 1e9, s => s.units[0].escort.slot = -1, s => s.units[1].owner = 1
  ]) {
    const bad = structuredClone(save);
    breakSave(bad.state); assert.throws(() => validateSave(bad));
  }
});
