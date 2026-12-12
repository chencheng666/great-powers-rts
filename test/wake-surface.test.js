import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ShipTrack, WAKE_ROWS, WAKE_LIFE, shipListener } from '../src/ship-wake.js';
import { WakeSurface, queueShip } from '../src/wake-surface.js';

const hull = Object.freeze({ stern: 80, bow: 83, beam: 37 });
const entry = id => ({ entity: { id, x: 1000, y: 1000 }, heading: 0, hull });
function scene() {
  return {
    game: { isVisibleFor: () => true, time: 0 },
    scene: new THREE.Scene(), world: { width: 4000, height: 4000 },
    ocean: { time: { value: 0 }, material: { userData: { landscapeUniforms: {} } } },
    camera: { zoom: 1 }, canvas: { height: 720 }, viewport: { width: 1000, height: 500 },
    worldToScreen: () => ({ x: 500, y: 250 }), framedUnits: new Set([1])
  };
}

test('船只按实际位移破浪，模拟暂停不刷新，减速靠岸后余浪自然消散', () => {
  for (const hz of [20, 60, 120]) {
    const track = new ShipTrack();
    for (let i = 0; i <= hz * 10; i++) {
      const t = i / hz;
      track.update({ id: 9, x: t * 46, y: 0 }, 0, t, hull, 92);
    }
    assert.ok(Math.abs(track.speed - .5) < .001);
    assert.ok(track.count >= 30 && track.count < WAKE_ROWS);
    const history = structuredClone(track);
    track.update({ id: 9, x: 460, y: 0 }, Math.PI, 10, hull, 92);
    assert.deepEqual(structuredClone(track), history);
    for (let i = 1; i <= 4 * hz; i++) {
      track.update({ id: 9, x: 460, y: 0 }, 0, 10 + i / hz, hull, 92);
      if (i === hz) { assert.equal(track.speed, 0); assert.ok(track.count > 0); }
    }
    assert.equal(track.count, 0);
    assert.equal(track.spray, 0);
  }
});

test('位置跳变、时钟回退、隐藏后重入不会跨越地图连线，转向不会搬动已留下的采样', () => {
  const t = new ShipTrack();
  const move = (x, y, heading, now) => t.update({ x, y, id: 2 }, heading, now, hull, 90);
  move(100, 100, 0, 0); move(109, 100, 0, .1);
  const first = { ...t.at(1) };
  move(109, 109, Math.PI / 2, .2);
  assert.deepEqual(t.at(2), first);
  assert.equal(t.at(1).y, 109 - hull.stern + 2);
  move(2000, 2000, 0, .3); assert.equal(t.count, 0);
  move(2009, 2000, 0, .4); assert.equal(t.count, 1);
  move(2018, 2000, 0, .1); assert.equal(t.count, 0);
  t.clear(); move(2200, 100, 0, .2);
  assert.equal(t.speed, 0);
  assert.equal(t.count, 0);
});

test('长局共用两批几何，静止船不占名额，密集船队优先随船，屏外和潜航清空后无残留', () => {
  const view = scene(), fx = new WakeSurface(view);
  const ships = Array.from({ length: 64 }, (_, i) => entry(i));
  const arrays = [fx.foam.geometry.attributes.position.array, fx.spray.geometry.attributes.position.array];
  for (let i = 0; i <= 90; i++) {
    const queue = [];
    view.game.time = i / 10;
    for (const ship of ships) {
      if (ship.entity.id) ship.entity.x += 9;
      queueShip(queue, ship, 90, ship.entity.id === 63, view.game.time);
    }
    fx.update(view, queue);
    if (!i) { assert.equal(queue.length, 0); continue; }
    assert.equal(queue.length, 32);
    assert.equal(queue[0].entity.id, 63);
    assert.ok(!queue.includes(ships[0]));
    assert.ok(fx.vertices <= fx.foam.geometry.attributes.position.count);
    assert.ok(fx.indices <= fx.foam.geometry.index.count);
    assert.ok(fx.drops <= fx.spray.geometry.attributes.position.count);
  }
  assert.equal(view.scene.children.length, 2);
  assert.equal(fx.foam.geometry.attributes.position.array, arrays[0]);
  assert.equal(fx.spray.geometry.attributes.position.array, arrays[1]);
  assert.ok(arrays.every(a => a.every(Number.isFinite)));
  assert.ok(fx.foam.geometry.index.array.subarray(0, fx.indices).every(i => i < fx.vertices));
  assert.ok(fx.sound.gain > 0);
  fx.update(view, []);
  assert.equal(fx.foam.visible, false);
  assert.equal(fx.spray.visible, false);
  assert.equal(fx.sound, null);
});

test('被战争迷雾截断的尾流不跨段，低配远景减少飞溅，船声随镜头远近和左右位置变化', () => {
  const view = scene(), fx = new WakeSurface(view), ship = entry(1);
  const rows = [];
  for (let i = 0; i < 30; i++) {
    ship.entity.x += 9;
    view.game.time = i / 10;
    queueShip([], ship, 90, false, view.game.time);
  }
  fx.update(view, [ship]);
  const whole = fx.indices;
  assert.ok(fx.drops > 0);
  view.mobileBudget = true;
  view.game.isVisibleFor = (_, x) => { rows.push(x); return x < 1000 || x > 1100; };
  fx.update(view, [ship]);
  assert.ok(rows.length > 10 && fx.indices > 0 && fx.indices < whole);
  assert.equal(fx.drops, 0);
  assert.ok(rows.every((x,i)=>!i || rows[i-1] >= x));
  assert.ok(view.game.time - ship.track.at(ship.track.count).time <= WAKE_LIFE);
  const listener = (x, distance, focus = false) => shipListener(ship.track, focus, { x, y: 250 }, view.viewport, 1, distance);
  assert.ok(listener(500, 100, true).gain > listener(500, 100).gain);
  assert.ok(listener(500, 100).gain > listener(500, 600).gain);
  assert.ok(listener(50, 200).pan < 0 && listener(950, 200).pan > 0);
});
