import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { navalPath } from '../src/island-navigation.js';
import { CombatSpatialIndex } from '../src/simulation-index.js';
import { unitLayer, unitRadius } from '../src/unit-spacing.js';

function emptyField() {
  const game = new Game('china', 'nato', {}, { mapId: 'sixfront' });
  game.units = [];
  game.buildings = [];
  game.fogs[0].visible.fill(false);
  const tank = game.addUnit(0, 'tank', 802, 810);
  return { game, tank };
}

test('同格和正交相邻路线省去 A*，仍逐次检查可见的驻军和建筑', () => {
  const { game, tank } = emptyField();
  const goal = { x: 859, y: 835 }, direct = [{ x: 860, y: 820 }];
  assert.deepEqual(game.findPath(tank, { x: 839, y: 838 }, 8), []);
  assert.equal(game.groundNavigation, undefined);
  const blocker = game.addUnit(1, 'tank', 860, 820);
  assert.deepEqual(game.findPath(tank, goal, 8, [blocker]), direct);
  game.fogs[0].visible.fill(true);
  assert.deepEqual(game.findPath(tank, goal, 8), []);
  blocker.x = 1250;
  const building = game.addBuilding(0, 'hq', 900, 820);
  assert.deepEqual(game.findPath(tank, goal, 8), []);
  building.hp = 0;
  assert.deepEqual(game.findPath(tank, goal, 8), direct);
  assert.equal(game.groundNavigation.get('40:14').searchVersion, 0);
});

test('正交跨格不穿障碍，斜跨格仍检查转角，临时障碍不会影响下一次近移', () => {
  const { game, tank } = emptyField();
  game.map = { ...game.map, barriers: [{ x1: 843, y1: 802, x2: 881, y2: 842 }] };
  assert.deepEqual(game.findPath(tank, { x: 860, y: 820 }, 8), []);
  const building = game.addBuilding(0, 'hq', 825, 900);
  game.findPath(tank, { x: 1160, y: 1080 }, 8);
  building.hp = 0;
  assert.deepEqual(game.findPath(tank, { x: 820, y: 860 }, 8), [{ x: 820, y: 860 }]);
  assert.deepEqual(game.findPath(tank, { x: 860, y: 860 }, 8), [{ x: 820, y: 860 }, { x: 860, y: 860 }]);
});

test('编队近距离集结会使用半格，不误判为抵达同格', () => {
  const { game, tank } = emptyField();
  game.addUnit(0, 'tank', 1250, 820);
  tank.order = { type: 'move', x: 838, y: 825, formation: true };
  assert.deepEqual(game.findPath(tank, tank.order, 8), [{ x: 830, y: 830 }]);
});

test('剔除己方单位后仍保留跨格目标的原始顺序、中立目标和默认查询', () => {
  const units = [1, 0, 4, null, 2].map((owner, i) => ({ owner, hp: 80, x: i % 2 ? 20 : 520, y: 100 }));
  const index = new CombatSpatialIndex(units);
  assert.deepEqual(index.query(units[0], 650, 0), [units[0], ...units.slice(2)]);
  assert.deepEqual(index.query(units[0], 650), units);
});

test('同机型基础半径共享，停机与运输机不同阶段按单机动态计算', () => {
  const plane = { type: 'airlift' };
  assert.equal(unitLayer(plane), 'jet');
  assert.equal(unitRadius(plane), 80);
  assert.equal(unitRadius({ ...plane, airfieldOps: { phase: 'taxiIn' } }), 80 * .32);
  plane.reinforcement = { cargo: { stage: 'unload' } };
  assert.equal(unitRadius(plane), 80 * .55);
  plane.reinforcement.cargo.stage = 'climb';
  assert.equal(unitRadius(plane), 80);
});

test('海军网格按船体复用，前一艘船看到的障碍和失败的航行请求不会残留', () => {
  const unit = { type: 'patrol', owner: 0, x: 60, y: 220, hp: 100 };
  const other = { ...unit, owner: 1, x: 260 };
  const target = { x: 540, y: 220 };
  const game = {
    world: { width: 600, height: 400, cell: 40 },
    units: [unit, other],
    canSeeEntity: () => false,
    isNavalBlocked: (x, y, r) => x <= r || y <= r || x + r > 600 || y + r > 400
  };
  assert.deepEqual(navalPath(game, unit, target), [target]);
  const water = game.islandNavGrids.get(unitRadius(unit));
  game.canSeeEntity = () => true;
  assert.ok(navalPath(game, unit, target).length > 1);
  assert.deepEqual(navalPath(game, unit, {x: 598, y: 220}), []);
  game.canSeeEntity = () => false;
  assert.deepEqual(navalPath(game, unit, target), [target]);
  assert.equal(game.islandNavGrids.get(unitRadius(unit)), water);
  assert.equal(water.searchVersion, 3);
});

test('长局中载有坦克的运输机失去最后一座机场并撤出后仍可存读档，撤离不计战损', () => {
  const game = new Game('china', 'nato', {}, { mapId: 'snowtosea' });
  const home = game.ownedBuildings(0, 'airfield')[0];
  const airlift = game.addUnit(0, 'airlift', home.x, home.y);
  const tank = game.ownedUnits(0, 'tank')[0];
  game.assignReinforcementHome(airlift, home);
  airlift.passengers.push(tank.id);
  tank.embarkedIn = airlift.id;
  game.damage(home, home.maxHp * 4, 1);
  game.update(.05);
  assert.equal(airlift.reinforcement.phase, 'withdraw');
  assert.equal(tank.embarkedIn, airlift.id);
  const resumed = Game.fromSave(game.toSave());
  resumed.paused = false;
  resumed.time += 6;
  Object.assign(resumed.getEntity(airlift.id), resumed.freightEntry(0, false));
  resumed.update(.05);
  assert.equal(resumed.getEntity(airlift.id), undefined);
  assert.equal(resumed.getEntity(tank.id), undefined);
  assert.equal(resumed.battleStats.sides[0].losses, 0);
  assert.equal(Game.fromSave(resumed.toSave()).units.length, resumed.units.length);
});
