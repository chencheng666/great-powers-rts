import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { battleReportHTML, battleSuggestions, recordBattleEvent, reportEventLabel } from '../src/battle-report.js';

test('接力读档后复盘的交付、战损和完整数据按局内席位区分两名友军', () => {
  const game = new Game('china', 'nato', {}, { tidalRelay: true });
  for (const owner of [1, 2, 4]) {
    recordBattleEvent(game, {kind:'delivered', type:'freightPlane', owner, value:720});
  }
  const unit = game.ownedUnits(4, 'tank')[0];
  game.damage(unit, unit.hp, 2);
  const restored = Game.fromSave(game.toSave());
  const html = battleReportHTML(restored);
  assert.match(html, /友军 2 物资交付/);
  assert.match(html, /友军 5 物资交付/);
  assert.match(html, /敌方 3 物资交付/);
  assert.match(html, /友军 5 [^<]+损失/);
  const labels = '<th>我方</th><th>友军 2</th><th>对手 3</th><th>对手 4</th><th>友军 5</th><th>对手 6</th>';
  assert.equal(html.split(labels).length - 1, 2);
});

test('六域组队按地图归属区分友军，普通对战及旧事件保留原文', () => {
  const six = new Game('china', 'nato', {}, { mapId:'sixfront', skirmishLayout:'teams' });
  const event = {kind:'captured', owner:5, type:'beacon'};
  assert.match(reportEventLabel(event,six), /友军 6/);
  assert.match(reportEventLabel({...event, owner:4},six), /敌方 5/);
  assert.equal(reportEventLabel(event), '敌方 5占领雷达信标');
  assert.equal(reportEventLabel({...event, owner:1}), '敌方占领雷达信标');
  assert.match(battleReportHTML(new Game('china','nato')), /<th>我方<\/th><th>对手<\/th>/);
});

test('运输损失复盘只建议当前模式能用的调度操作', () => {
  const report = {sides:[{intercepted:900,delivered:720}]};
  const tip = game => battleSuggestions(game, report)[0].detail;
  assert.match(tip({relay:{}}), /优先线路/);
  assert.doesNotMatch(tip({relay:{}}), /换航道|暂缓派船/);
  assert.doesNotMatch(tip({}), /换航道|暂缓派船/);
  assert.match(tip({challenge:{id:'lifeline'},winner:0}), /换航道/);
});
