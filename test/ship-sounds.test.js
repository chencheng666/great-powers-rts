import test from 'node:test';
import assert from 'node:assert/strict';
import { hullWash, shipSoundMix, ShipSounds } from '../src/ship-sounds.js';
import { SoundEffects } from '../src/sound-effects.js';

const sailing = { speed: .88, beam: 46, gain: 1, focus: true, spray: .7, pan: .2 };

test('水线声双耳独立、种子可复现，波峰错落且循环接缝没有电平突跳', () => {
  const left = hullWash(0), right = hullWash(1);
  assert.deepEqual(left, hullWash(0));
  assert.notDeepEqual(left, right);
  for (const channel of [left, right]) {
    assert.ok(channel.every(n => Number.isFinite(n) && Math.abs(n) < 1));
    assert.ok(Math.abs(channel.at(-1) - channel[0]) < .1);
    const energy = [];
    for (let i = 0; i + 800 < channel.length; i += 800) {
      energy.push(channel.subarray(i, i + 800).reduce((sum, x) => sum + x * x, 0));
    }
    assert.ok(Math.max(...energy) > Math.min(...energy) * 2);
  }
});

test('随船、航速、船宽、浪花、距离和语音改变混音，隐藏与停船收声', () => {
  const mix = patch => shipSoundMix({ ...sailing, ...patch });
  const normal = mix({});
  for (const layer of ['drive', 'wash', 'spray']) {
    for (const patch of [{ focus: false }, { speed: .2 }, { gain: .4 }]) {
      assert.ok(normal[layer].level > mix(patch)[layer].level);
    }
    assert.ok(normal[layer].level > shipSoundMix(sailing, true)[layer].level);
  }
  assert.ok(normal.drive.rate > mix({ speed: .2 }).drive.rate);
  assert.ok(normal.drive.rate < mix({ beam: 12 }).drive.rate);
  assert.ok(normal.spray.level > mix({ spray: 0 }).spray.level);
  assert.ok(normal.spray.frequency > mix({ spray: .3 }).spray.frequency);
  assert.ok(normal.pan > 0 && mix({ pan: -1 }).pan < 0);
  assert.equal(shipSoundMix(null), null);
  for (const patch of [{ speed: 0 }, { speed: NaN }, { gain: 0 }]) assert.equal(mix(patch), null);
});

function audioContext() {
  const nodes = [], buffers = [];
  const param = () => ({ value: 0, setTargetAtTime(n) { this.value = n; } });
  function node() {
    const item = {
      gain: param(), playbackRate: param(), frequency: param(), Q: param(), pan: param(),
      connect() {}, disconnect() { this.disconnected = true; },
      start(_, offset) { this.offset = offset; }, stop(time) { this.ends = time; }
    };
    nodes.push(item);
    return item;
  }
  return {
    currentTime: 0, sampleRate: 44100, nodes, buffers,
    createGain: node, createBiquadFilter: node, createBufferSource: node, createStereoPanner: node,
    createBuffer(count, length) {
      const pcm = Array.from({ length: count }, () => new Float32Array(length));
      buffers.push(pcm);
      return { getChannelData: i => pcm[i] };
    }
  };
}

test('舰队共用三层声音，短暂停船复用声源，退场释放节点，重开复用缓存', () => {
  const ctx = audioContext(), fx = new SoundEffects(ctx, {});
  const sound = new ShipSounds(ctx, {}, () => fx.loopBuffer('ship'));
  sound.update(null);
  assert.equal(ctx.nodes.length, 0);
  sound.update(sailing);
  const [drive, wash, spray] = sound.layers, count = ctx.nodes.length;
  assert.equal(drive.source.buffer, fx.loopBuffer('ship'));
  assert.equal(wash.source.buffer, spray.source.buffer);
  assert.notEqual(wash.source.offset, spray.source.offset);
  assert.equal(ctx.buffers.length, 2);
  for (let i = 0; i < 600; i++) {
    ctx.currentTime += .05;
    sound.update(i % 20 ? sailing : null);
  }
  assert.equal(ctx.nodes.length, count);
  assert.equal(sound.layers.length, 3);
  sound.update(null);
  assert.ok(sound.layers.every(layer => !layer.gain.gain.value));
  ctx.currentTime += 1;
  sound.update(null);
  assert.equal(sound.layers.length, 0);
  const previous = [...ctx.nodes];
  sound.update(sailing);
  assert.equal(ctx.buffers.length, 2);
  previous.forEach(n => n.onended?.());
  assert.ok(previous.every(n => n.disconnected));
  assert.ok(!sound.pan.disconnected);
  sound.stop();
  sound.stop();
  ctx.nodes.slice(count).forEach(n => n.onended?.());
  assert.ok(ctx.nodes.every(n => n.disconnected));
});
