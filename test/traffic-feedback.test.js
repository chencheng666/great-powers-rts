import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { unitRadius } from '../src/unit-spacing.js';
import { battleView } from '../server/battle-view.mjs';

test('十六、二十五、三十六辆车多种时序完成集结，无法进入内圈时在可达外围停稳', () => {
  const original = Math.random;
  try {
    for (const seed of [1, 2, 3]) {
      let value = seed;
      Math.random = () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (const count of [16, 25, 36]) {
        const g = new Game('china', 'nato', {}, { multiplayer: true });
        g.units = []; g.buildings = []; g.map.barriers = [];
        g.checkVictory = () => {}; g.updateLogistics = () => {};
        const units = Array.from({ length: count }, (_, i) => g.addUnit(0, 'tank', 400 + i % 6 * 70, 400 + Math.floor(i / 6) * 70));
        g.selected = units.map(u => u.id); g.command(1350, 650);
        for (let i = 0; i < 1600; i++) g.update(.05);
        const label = `种子${seed}，${count}辆`;
        assert(units.every(u => u.order === null), label + ' 不应无限争抢内部编队位');
        assert(units.every(u => Math.hypot(u.x - 1350, u.y - 650) < 500), label + ' 应在目标附近集结');
        for (const a of units) for (const b of units) if (a.id < b.id) assert(Math.hypot(a.x - b.x, a.y - b.y) >= unitRadius(a) + unitRadius(b), label + ' 不应穿模');
        const positions = units.map(u => ({ x: u.x, y: u.y }));
        for (let i = 0; i < 200; i++) g.update(.05);
        assert(units.every((u, i) => Math.hypot(u.x - positions[i].x, u.y - positions[i].y) < 1), label + ' 集结后应稳定');
      }
    }
  } finally { Math.random = original; }
});

test('寻路进度缓存不进入任何席位的快照，新命令清除旧的拥堵计数', () => {
  const g = new Game('china', 'nato', {}, { multiplayer: true });
  const u = g.ownedUnits(0, 'tank')[0];
  u.navigationProgress = { x: 900, y: 900, distance: 99, until: 20 };
  u.navigationStalled = true; u.navigationAttempts = 5;
  const view = battleView(g, 0).units.find(v => v.id === u.id);
  for (const key of ['navigationProgress', 'navigationStalled', 'navigationAttempts']) assert.equal(view[key], undefined);
  g.selected = [u.id]; g.command(u.x + 200, u.y);
  assert.equal(u.navigationAttempts, undefined);
  assert.equal(u.order.formation, undefined, '单车精确移动不应自动改派为编队停车');
});

test('雪岭丁字路口两辆车连续改令，前排单位反复寻路时后车也能及时起步', () => {
  const g = new Game('china', 'russia', {}, { mapId: 'snowtosea', victoryMode: 'control' });
  const first = g.addUnit(0, 'tank', 2100, 1250);
  const busy = [1200, 1500, 1800].map(x => g.addUnit(0, 'tank', x, 1780));
  const last = g.addUnit(0, 'tank', 2200, 1250);
  // 大陆车辆无法直接到达河口港岛。三条无解路线恰好可用完一帧的寻路预算。
  const sendToIsland = () => {
    for (const u of busy) { g.selected = [u.id]; g.command(4080, 5120); }
  };
  for (const [x, y] of [[2500, 1100], [2400, 1450]]) {
    sendToIsland();
    g.selected = [first.id, last.id]; g.command(x, y);
    const starts = [first, last].map(u => ({ x: u.x, y: u.y }));
    for (let tick = 0; tick < 10; tick++) {
      // 模拟前面的单位继续改令，排队的后车必须仍有机会拿到路径。
      if (tick === 1) sendToIsland();
      g.update(.05);
      assert(g.pathRequests <= 3);
      for (const u of [first, last, ...busy]) assert(g.canOccupyUnit(u, u));
      assert(Math.hypot(first.x - last.x, first.y - last.y) >= unitRadius(first) + unitRadius(last));
    }
    [first, last].forEach((u, i) => assert(Math.hypot(u.x - starts[i].x, u.y - starts[i].y) > 12, '两辆车都应及时响应'));
  }
});

test('雪岭寻路排队只存在于当前模拟，存档恢复后按当前命令重新申请', () => {
  const g = new Game('china', 'russia', {}, { mapId: 'snowtosea', victoryMode: 'control' });
  const group = g.ownedUnits(0).filter(u => ['rifle', 'tank'].includes(u.type));
  g.selected = group.map(u => u.id); g.command(2050, 1270);
  g.update(.05);
  assert.equal(g.pathRequests, 3);
  const rear = group.at(-1);
  assert(g.pathWaitlist.has(rear.id));
  const save = g.toSave();
  assert(!('pathWaitlist' in save.state) && !('reservedPaths' in save.state));
  const restored = Game.fromSave(save);
  restored.paused = false;
  for (let i = 0; i < 8; i++) restored.update(.05);
  const moved = restored.getEntity(rear.id);
  assert(Math.hypot(moved.x - rear.x, moved.y - rear.y) > 8);
});
