import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ambientNoise, ambientScene, SnowAmbience } from '../src/snow-ambience.js';
import { AdaptiveBattleMusic, battleMusicIntensity } from '../src/adaptive-music.js';
import { MovementSounds } from '../src/battle-sound.js';
import { synthesizeMovement } from '../src/sound-effects.js';
import { newRelay, RELAY } from '../src/tidal-relay.js';
import { snowToSeaMap } from '../src/snow-to-sea.js';

test('探索和交战配器按同一乐谱长度编码，发布资源与解码验收清单一致', () => {
  const read = file => readFileSync(new URL('../assets/audio/mountain-sea-' + file, import.meta.url));
  const info = JSON.parse(read('manifest.json'));
  assert.deepEqual(info.tracks.map(t => t.mode), ['calm', 'battle']);
  assert.equal(info.bpm, 116);
  assert.equal(info.bars % 8, 0);
  const frames = Math.round(44100 * info.bars * 4 * 60 / info.bpm);
  assert.equal(info.tracks[0].decodedFrames, info.tracks[1].decodedFrames);
  for (const track of info.tracks) {
    assert.ok(Math.abs(track.decodedFrames - frames) < 1024);
    assert.ok(track.peak < .98 && track.rms > .06);
    const bytes = read(track.mode + '.m4a');
    assert.equal(bytes.length, track.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), track.sha256);
  }
});

test('潮汐接力倒计时或公开比分接近目标时音乐渐强，暂停不再增加强度', () => {
  const game = { running: true, time: 0, units: [], relay: newRelay(), isAlly: (_, side) => side < 3 };
  assert.equal(battleMusicIntensity(game), 0);
  game.time = RELAY.duration - 25;
  const intensity = battleMusicIntensity(game);
  assert.ok(intensity > 0 && intensity < 1);
  game.relay.slots[4].sea = RELAY.goal - 3;
  assert.ok(battleMusicIntensity(game) > intensity);
  game.paused = true;
  assert.equal(battleMusicIntensity(game), 0);
});

test('海岸、远海和内陆有独立的风浪层次；随队镜头和天气同步改变听感', () => {
  const map = { water: { x1: 600, y1: 0, x2: 1800, y2: 1500 } };
  const coast = { x: 600, y: 730 };
  const surf = ambientScene(map, coast, 13).surf.gain;
  assert.ok(ambientScene(map, coast, 13, true).surf.gain > surf);
  assert.ok(surf > ambientScene(map, { x: 1200, y: 730 }, 13).surf.gain);
  assert.equal(ambientScene(map, { x: 0, y: 730 }, 13).surf.gain, 0);
  assert.equal(ambientScene({}, coast, 0).surf.gain, 0);
  const snow = snowToSeaMap();
  assert.equal(ambientScene(snow, { x: 780, y: 380 }, 0).rain.gain, 0);
  assert.ok(ambientScene(snow, { x: 2050, y: 3150 }, 0).rain.gain > 0);
  assert.notEqual(ambientScene(map, coast, 13).surf.frequency, ambientScene(map, coast, 17).surf.frequency);
});

function audioContext() {
  const param = () => ({ value: 0, writes: 0, setTargetAtTime(v) { this.value = v; this.writes++; } });
  const node = () => ({
    gain: param(), playbackRate: param(), frequency: param(), Q: param(),
    connect() {}, disconnect() { this.disconnected = true; },
    start(time, offset) { this.offset = offset; }, stop() { this.stopped = true; }
  });
  return {
    currentTime: 0, buffers: 0, createGain: node, createBufferSource: node, createBiquadFilter: node,
    createMediaElementSource: node, createBuffer(channels, length, rate) {
      this.buffers++;
      const pcm = Array.from({length: channels}, () => new Float32Array(length));
      return { duration: length / rate, getChannelData: channel => pcm[channel] };
    }
  };
}

test('环境声共用一个立体声缓存，镜头采样限频，后台静音和退场清理全部节点', () => {
  const ctx = audioContext(), ambient = new SnowAmbience(ctx, {});
  const game = { map: snowToSeaMap(), time: 7 };
  ambient.update(game, null, true);
  const layers = [...ambient.layers];
  assert.equal(layers.length, 3);
  assert.equal(ctx.buffers, 1);
  for (let i = 0; i < 50; i++) ambient.update(game, null, true);
  assert.equal(layers[0].gain.gain.writes, 1);
  ambient.update(game, null, false);
  ambient.update(game, null, false);
  assert.ok(layers.every(l => l.gain.gain.value === 0 && l.gain.gain.writes === 2));
  ambient.update(game, null, true);
  assert.ok(layers[0].gain.gain.value > 0);
  game.map = { future: true };
  ambient.update(game, null, true);
  assert.equal(ambient.layers.length, 0);
  assert.ok(layers.every(l => l.source.stopped && l.source.disconnected && l.gain.disconnected && l.filter.disconnected));
  game.map = {};
  ambient.update(game, null, true);
  assert.equal(ambient.layers.length, 1);
  assert.equal(ctx.buffers, 1);
  ambient.stop();
});

test('音乐缓冲漂移后按较响轨的相位校正节奏，不重复分配鼓组缓存', async () => {
  const ctx = audioContext();
  const music = new AdaptiveBattleMusic(ctx, {}, ['calm', 'battle'], () => ({
    currentTime: 0, play() {}, pause() {}, load() {}, removeAttribute() {}
  }));
  await music.play();
  music.update(1);
  const first = music.rhythm.source;
  assert.equal(ctx.buffers, 1);
  ctx.currentTime = 3;
  const [calm, battle] = music.layers;
  calm.audio.currentTime = 3;
  battle.audio.currentTime = 2;
  music.update(.9);
  assert.equal(calm.audio.currentTime, 2);
  assert.ok(first.disconnected && first.stopped);
  assert.equal(music.rhythm.source.offset, 2);
  assert.equal(ctx.buffers, 1);
  music.stop();
  music.disconnect();
  assert.equal(music.rhythm, null);
});

test('双耳噪声独立、步声有限并跟随当前可见队伍的移动速度变化', () => {
  assert.deepEqual(ambientNoise(0), ambientNoise(0));
  assert.notDeepEqual(ambientNoise(0), ambientNoise(1));
  const steps = synthesizeMovement('footsteps', 24000);
  assert.ok(steps.some(n => Math.abs(n) > .05));
  assert.ok(steps.every(n => Number.isFinite(n) && Math.abs(n) < 1));
  const movement = new MovementSounds();
  const unit = { id: 1, type: 'rifle', x: 301, y: 320, owner: 0, hp: 1 };
  const game = { map: {}, units: [unit], canSeeEntity: () => true };
  movement.sample(game, null, .1);
  unit.x += 2;
  const slow = movement.sample(game, null, .1)[0];
  unit.x += 8;
  const fast = movement.sample(game, null, .1)[0];
  assert.ok(fast.rate > slow.rate && slow.rate > .6 && fast.rate < 1.4);
});

test('音轨延迟到达且混音已切换时，只追齐新轨，断流期间保留正常配器', async () => {
  const ctx = audioContext();
  let release;
  const deferred = new Promise(done => { release = done; });
  const music = new AdaptiveBattleMusic(ctx, {}, ['calm', 'battle'], url => ({
    currentTime: 0, readyState: 4, play: () => url === 'battle' ? deferred : Promise.resolve(),
    pause() {}, load() {}, removeAttribute() {}
  }));
  await music.play();
  ctx.currentTime = 8;
  const [calm, battle] = music.layers;
  calm.audio.currentTime = 8;
  music.update(1);
  release();
  await deferred;
  assert.equal(calm.audio.currentTime, 8);
  assert.equal(battle.audio.currentTime, 8);
  battle.audio.readyState = 2;
  music.update(1);
  assert.equal(calm.gain.gain.value, 1);
  assert.equal(battle.gain.gain.value, 0);
  music.stop();
  music.disconnect();
});
