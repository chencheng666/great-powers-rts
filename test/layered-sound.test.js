import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundEffects, soundProfile, synthesizeSound } from '../src/sound-effects.js';

function energy(pcm, start, end) {
  let low = 0, bass = 0, high = 0, total = 0;
  const from = Math.max(1, Math.floor(pcm.length * start)), to = Math.floor(pcm.length * end);
  for (let i = from; i < to; i++) {
    // 32 kHz 下以约 180 Hz 作单极低通，再以相邻采样差比较高频纹理。
    low += (pcm[i] - low) * .035;
    bass += low * low;
    high += (pcm[i] - pcm[i - 1]) ** 2;
    total += pcm[i] ** 2;
  }
  const rms = sum => Math.sqrt(sum / (to - from));
  return { bass: rms(bass), high: rms(high), total: rms(total) };
}

test('分层短声保留既有时长，波形可复现，端点静音且峰值有余量', () => {
  for (const style of ['tank', 'turret', 'elite', 'frigate', 'missile', 'rocket', 'ballistic', 'nuclearLaunch',
    'explosiveImpact', 'largeImpact', 'sabotageBlast', 'nuclearImpact', 'vehicleDestroyed', 'buildingDestroyed',
    'aircraftDestroyed', 'waterImpact', 'shipDestroyed']) {
    const pcm = synthesizeSound(style, 32000);
    assert.deepEqual(pcm, synthesizeSound(style, 32000));
    assert.equal(pcm.length, Math.ceil(soundProfile(style).duration * 32000));
    assert.equal(pcm[0], 0); assert.equal(pcm.at(-1), 0);
    assert(pcm.every(v => Number.isFinite(v) && Math.abs(v) < .52), style);
    const attack = energy(pcm, 0, .1), tail = energy(pcm, .6, .82);
    assert(attack.bass > .015 && tail.total > .002 && tail.total < attack.total * .5, style);
  }
});

test('陆地重击首段有低频，发射气流在中段持续，海面碎水声延后回落', () => {
  const dry = synthesizeSound('largeImpact', 32000);
  const water = synthesizeSound('waterImpact', 32000);
  const launch = synthesizeSound('ballistic', 32000);
  assert(energy(dry, 0, .1).bass > .08);
  const middle = pcm => energy(pcm, .34, .56);
  assert(middle(dry).bass > middle(dry).high);
  assert(middle(launch).high > middle(launch).bass);
  assert(middle(water).high > middle(dry).high * 2);
  assert(energy(water, .6, .82).high > energy(dry, .6, .82).high * 2);
});

test('高采样率设备复用单声道缓存，别名不复制，其他音色保留原采样率', () => {
  const ctx = {
    sampleRate: 96000,
    createBuffer(channels, length, sampleRate) {
      const pcm = new Float32Array(length);
      return { channels, sampleRate, getChannelData: () => pcm };
    },
  };
  const fx = new SoundEffects(ctx, {});
  const missile = fx.buffer('missile');
  assert.equal(fx.buffer('fighter'), missile);
  assert.equal(fx.buffer('navalStrike'), missile);
  assert.equal(missile.channels, 1);
  assert.equal(missile.sampleRate, 32000);
  assert.deepEqual(missile.getChannelData(0), synthesizeSound('missile', 32000));
  assert.equal(fx.buffer('lightImpact').sampleRate, 96000);
  assert.equal(fx.buffer('repair'), null);
  assert.equal(fx.buffers.size, 2);
});
