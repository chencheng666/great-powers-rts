const RATE = 16000;
const unit = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;

// 每侧独立合成水团撞击、回落和短促的气泡共鸣。重叠区取自同一条连续波形，循环接缝处不会突然换相。
export function hullWash(channel) {
  const length = Math.round(RATE * 4.67), edge = Math.round(RATE * .09);
  const samples = new Float32Array(length + edge);
  let seed = 46189 + channel * 131;
  let next = 0, burst = 0, envelope = 0, low = 0, body = 0;
  let bubble = 0, bubbleStep = 0, phase = 0;
  for (let i = 0; i < samples.length; i++) {
    // 每个采样只推进一次种子，分别从高低位取得时长和强度。
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    const noise = (seed >>> 0) / 2147483648 - 1;
    if (i >= next) {
      burst = .32 + (seed & 65535) * (.68 / 65535);
      next = i + Math.round(RATE * (.13 + (seed >>> 16) * (.47 / 65535)));
    }
    burst *= .9994;
    envelope += (burst - envelope) * .004;
    low += (noise - low) * .075;
    body += (noise - body) * .48;
    // 气泡破裂后频率略上扬，下一颗出现的时刻和音高由固定种子决定。
    if (bubble < .008 && noise > .986) {
      bubble = .09 + (seed & 255) * (.19 / 255);
      bubbleStep = (720 + ((seed >>> 8) & 255) * (1650 / 255)) * 2 * Math.PI / RATE;
      phase = 0;
    }
    phase += bubbleStep;
    bubbleStep *= 1.00035;
    bubble *= .978;
    samples[i] = (low * 1.16 + body * .44 + noise * .11 + bubble * Math.sin(phase)) * (.35 + .65 * envelope);
  }
  for (let i = 0; i < edge; i++) {
    const blend = i / edge;
    samples[i] = samples[length + i] * (1 - blend) + samples[i] * blend;
  }
  return samples.subarray(0, length);
}

export function shipSoundMix(state, speaking = false) {
  const speed = unit(state?.speed), gain = unit(state?.gain);
  if (speed < .025 || gain < .01) return null;
  const size = unit(((state.beam ?? 32) - 12) / 55), spray = unit(state.spray ?? speed);
  const presence = gain * (state.focus ? 1 : .56) * (speaking ? .48 : 1);
  const power = presence * Math.sqrt(speed);
  return {
    pan: .88 * (unit((state.pan ?? 0) * .5 + .5) * 2 - 1),
    drive: { level: power * (.94 + size * .4), rate: .82 + speed * .38 - size * .2 },
    wash: { level: power * (.16 + size * .06 + spray * .08), rate: .66 + speed * .34 - size * .13, frequency: 360 + speed * 550 + spray * 230 },
    spray: { level: presence * speed * (.055 + spray * .21), rate: .85 + speed * .27, frequency: 1200 + spray * 1700 + speed * 1250 }
  };
}

// 整队共用一组持续声源，复用移动声的推进器缓存。两路水声错时、异速读同一块立体声数据。
export class ShipSounds {
  constructor(context, bus, driveBuffer) {
    this.context = context;
    this.bus = bus;
    this.driveBuffer = driveBuffer;
    this.layers = [];
  }

  start() {
    const ctx = this.context;
    if (!this.water) {
      const left = hullWash(0);
      this.water = ctx.createBuffer(2, left.length, RATE);
      this.water.getChannelData(0).set(left);
      this.water.getChannelData(1).set(hullWash(1));
    }
    const pan = this.pan = ctx.createStereoPanner();
    pan.connect(this.bus);
    for (const name of ['drive', 'wash', 'spray']) {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = name === 'drive' ? this.driveBuffer() : this.water;
      source.loop = true;
      gain.gain.value = 0;
      let filter = null;
      if (name !== 'drive') {
        filter = ctx.createBiquadFilter();
        filter.type = name === 'wash' ? 'lowpass' : 'bandpass';
        filter.Q.value = name === 'wash' ? .65 : .85;
        source.connect(filter);
      }
      (filter || source).connect(gain);
      gain.connect(pan);
      source.start(0, name === 'spray' ? 1.73 : 0);
      this.layers.push({ name, source, gain, filter });
    }
  }

  update(state, speaking) {
    const now = this.context.currentTime;
    const mix = shipSoundMix(state, speaking);
    if (!mix) {
      if (!this.layers.length) return;
      // 靠岸和切换镜头时先收掉水声，允许网络快照间的短暂停顿复用同一组音源。
      if (this.idleUntil == null) {
        this.idleUntil = now + .7;
        for (const layer of this.layers) layer.gain.gain.setTargetAtTime(0, now, .09);
      } else if (now >= this.idleUntil) this.stop();
      return;
    }
    this.idleUntil = null;
    if (!this.layers.length) this.start();
    this.pan.pan.setTargetAtTime(mix.pan, now, .075);
    for (const { name, source, gain, filter } of this.layers) {
      const target = mix[name];
      source.playbackRate.setTargetAtTime(target.rate, now, .13);
      gain.gain.setTargetAtTime(target.level, now, name === 'spray' ? .036 : .08);
      filter?.frequency.setTargetAtTime(target.frequency, now, .065);
    }
  }

  stop() {
    if (!this.layers.length) return;
    const now = this.context.currentTime, pan = this.pan;
    let remaining = this.layers.length;
    for (const { source, filter, gain } of this.layers) {
      gain.gain.setTargetAtTime(0, now, .016);
      source.onended = () => {
        source.disconnect(); filter?.disconnect(); gain.disconnect();
        if (--remaining === 0) pan.disconnect();
      };
      source.stop(now + .09);
    }
    this.layers = [];
    this.pan = null;
    this.idleUntil = null;
  }
}
