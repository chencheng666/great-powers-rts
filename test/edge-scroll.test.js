import test from 'node:test';
import assert from 'node:assert/strict';
import { EdgeScroll, advanceMapPan } from '../src/map-gestures.js';

const mouse = { pointerType: 'mouse', buttons: 0 };
const right = { x: 998, y: 300 };
const center = { x: 500, y: 300 };
const viewport = { width: 1000, height: 600 };

function setup(point = right) {
  const state = {
    edgeScroll: new EdgeScroll(), keys: new Set(), touchPoints: new Map(), game: {running: true},
    renderer: {
      viewport, steps: [], x: 0, y: 0,
      pan(dx,dy) { this.x += dx; this.y += dy; this.steps.push({dx,dy}); },
      pickEntity() { this.picks = (this.picks || 0) + 1; return {id:9}; },
      screenToWorld(x,y) { return {x: x + this.x, y: y + this.y}; }
    }
  };
  state.edgeScroll.move(mouse,point);
  return state;
}

function run(rate, point, seconds = 1) {
  const state = setup(point);
  for (let i = 0; i < rate * seconds; i++) advanceMapPan(state, 1 / rate);
  return state;
}

test('静置在边缘持续滚屏，10 到 144 帧加速和位移一致，长帧有限幅', () => {
  const reference = run(60).renderer;
  for (const hz of [10, 15, 20, 30, 60, 90, 120, 144]) {
    const {renderer} = run(hz);
    assert.ok(Math.abs(renderer.x - reference.x) < 1e-6);
    assert.ok(renderer.steps[0].dx < renderer.steps.at(-1).dx);
    assert.ok(Math.abs(renderer.steps.at(-1).dx * hz - 450) < .01);
    assert.equal(renderer.y, 0);
  }
  const stalled = run(60);
  advanceMapPan(stalled, 5);
  assert.ok(stalled.renderer.steps.at(-1).dx <= 45);
});

test('靠近边框逐渐加速，斜向与横向等速，上下左右对称，回到内部平滑停下', () => {
  const full = run(60).renderer.x;
  const speeds = [32, 28, 22, 16, 10, 3].map(d => Math.abs(run(60, {x:d,y:300}).renderer.x));
  assert.equal(speeds[0], 0);
  for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] > speeds[i-1]);
  assert.equal(speeds.at(-1),full);
  assert.equal(run(60,{x:500,y:0}).renderer.y,-full);
  assert.equal(run(60,{x:500,y:599}).renderer.y,full);
  const diagonal = run(60,{x:0,y:0}).renderer;
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.y)-full) < 1e-6);
  const state = run(60);
  state.edgeScroll.move(mouse,center);
  for (let i = 0; i < 60; i++) advanceMapPan(state,1/60);
  assert.ok(state.renderer.x > full && state.renderer.x < full + 11);
  assert.equal(state.edgeScroll.point,null);
  assert.equal(state.edgeScroll.vx,0);
  assert.equal(state.renderer.hoveredId,9);
  assert.equal(state.renderer.picks,1);
});

test('出界、失焦、菜单、暂停、双指、框选、拖图和随队镜头均立刻停止，无惯性回放', () => {
  for (const block of [
    s => {s.edgeScroll.move(mouse,{x:-2,y:10});},
    s => {s.edgeScroll.move(mouse,{x:10,y:600});},
    s => {s.edgeScroll.reset();},
    s => {s.modalMode='操作说明';},
    s => {s.game.paused=true;},
    s => {s.game.running=false;},
    s => {s.drag={};},
    s => {s.panning={};},
    s => {s.touchPoints.set(1, right);},
    s => {s.renderer.field={};},
    s => {s.edgeScroll.move({...mouse,buttons:1},right);},
    s => {s.edgeScroll.move({pointerType:'touch'},right);},
    s => {s.edgeScroll.move({pointerType:'pen'},right);},
    s => {s.blocked=true;}
  ]) {
    const state = run(60);
    block(state);
    advanceMapPan(state, 1/60, state.blocked);
    assert.equal(state.renderer.steps.length, 60);
    assert.equal(state.edgeScroll.point, null);
    const restored = setup();
    restored.edgeScroll = state.edgeScroll;
    advanceMapPan(restored,1/60);
    assert.equal(restored.renderer.steps.length, 0);
  }
});

test('键盘接管时只平移一次，鼠标边缘滚屏期间部署预览跟随鼠标位置', () => {
  const state = setup();
  state.game.placingBuilding = true;
  advanceMapPan(state,1/60);
  assert.equal(state.renderer.pointer.x, right.x + state.renderer.x);
  state.keys.add('arrowleft'); state.keys.add('arrowdown');
  advanceMapPan(state,1/60);
  assert.equal(state.renderer.steps.length, 2);
  const {dx,dy} = state.renderer.steps[1];
  assert.ok(dx < 0 && dy > 0 && Math.abs(Math.hypot(dx,dy) - 320/60) < 1e-6);
  assert.equal(state.edgeScroll.point,null);
  advanceMapPan(state,1/60,true);
  assert.equal(state.renderer.steps.length,2);
  assert.equal(state.keys.size,0);
});
