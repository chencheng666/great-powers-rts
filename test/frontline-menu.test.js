import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { entryPreset, QUICK_PRESETS } from '../src/quick-entry.js';

const menu = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .split('id="start-screen"')[1].split('id="save-file"')[0];

test('官网三类推荐入口仅接受公开玩法，忽略旧预设、冲突参数与原型属性', () => {
  const expected = { snow:'snowtosea', land:'valleyTraining', cai:'caiStrait' };
  assert.deepEqual([...menu.matchAll(/data-quick-preset="([^"]+)"/g)].map(match=>match[1]), Object.keys(expected));
  for (const [id, map] of Object.entries(expected)) {
    const query = '?from=site&preset=' + id;
    assert.equal(QUICK_PRESETS[entryPreset(query)].mapId, map);
    assert.equal(entryPreset(query, true), null);
  }
  for (const value of ['', '?preset=', '?preset=sea', '?preset=combined', '?preset=control',
    '?preset=CAI', '?preset=__proto__', '?preset=constructor', '?preset=land&preset=cai']) {
    assert.equal(entryPreset(value), 'snow');
  }
});

test('开局主菜单和各分区保持唯一目标，档案、任务与自定义规则未丢失入口', () => {
  const ids = [...menu.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['quick-start-btn','quick-continue-btn','quick-online-btn','quick-campaign-btn',
    'growth-open','continue-btn','import-btn','menu-catalog-btn','feedback-open','desktop-download-link',
    'challenge-btn','sandbox-btn','quick-voyage-btn','relay-entry','online-btn','start-btn','map-select',
    'enemy-select','difficulty-select','skirmish-layout','menu-music-toggle','menu-video-toggle']) {
    assert.ok(ids.includes(id), id);
  }
  const panels = [...menu.matchAll(/data-open-menu="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(panels.sort(), ['commander-hub','custom-deployment','more-modes']);
  for (const panel of panels) assert.ok(menu.includes('<details id="' + panel + '"'));
});
