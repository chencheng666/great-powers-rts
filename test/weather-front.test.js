import assert from 'node:assert/strict';
import test from 'node:test';
import { weatherFront, localWeather, wetGroundMotion, vesselMotion } from '../src/weather-front.js';
import { acousticPosition } from '../src/battle-sound.js';
import { snowToSeaMap, snowEnvironment } from '../src/snow-to-sea.js';

test('锋面随战局时间和位置移动，雪、雨、沙地、月表和自定义天气规则独立',()=>{
  const map=snowToSeaMap(),samples=Array.from({length:121},(_,i)=>weatherFront(1200,800,i*2));
  assert.ok(Math.max(...samples)>.8&&Math.min(...samples)<.1);
  const s=snowEnvironment(map,700,350,45);
  assert.deepEqual(s,snowEnvironment(map,700,350,45));
  assert.equal(localWeather({weatherMode:'clear'},1,2,3).rain,0);
  assert.ok(localWeather({weatherMode:'rain'},1,2,3).rain>.5);
  assert.equal(localWeather({future:true},3,4,70).rain,0);
  assert.equal(localWeather({},3,4,70,{desert:1}).rain,0);
  assert.equal(localWeather({climate:'cold'},3,4,70).rain,0);
});
test('雨中抬脚、逆风前倾和船体局部摇摆保持有界，暂停时姿态固定',()=>{
  const a={},front={rain:.8,wind:-.6,strength:.85};
  wetGroundMotion(a,front,0,.3);assert.ok(a.lean>.03&&a.stepLift>.01);
  const prev={...a};wetGroundMotion(a,null,0,0);assert.deepEqual(a,prev);
  const wave={roll:.08,pitch:0},across=vesselMotion(wave,Math.PI/2,0,0,front);
  assert.ok(across.pitch>.05&&Math.abs(across.roll)<.001);
  assert.ok(vesselMotion(wave,0,0,0,front,true).roll<vesselMotion(wave,0,0,0,front).roll);
});
test('远声相对近声有更短的高频带宽和更长的延时，全局提示不加延时',()=>{
  const listener={worldToScreen:(x,y)=>({x,y}),viewport:{width:1200,height:700},center:{x:600,y:350}};
  const near=acousticPosition(listener.center,listener),far=acousticPosition({x:100,y:100},listener);
  assert.ok(far.delay>near.delay&&far.cutoff<near.cutoff&&far.pan<0);
  assert.deepEqual(acousticPosition({global:true},listener),{level:1,pan:0});
});
