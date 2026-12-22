import { BattleReverb } from './battle-reverb.js';

// 原创程序合成，不使用第三方录音。短声按武器分类缓存，移动声按类别合并。
const profile = (duration, low, high, tone, end, level, pulse = 0) => ({ duration, low, high, tone, end, level, pulse });
export const SOUND_PROFILES = {
  airTakeoff: profile(2.2, .7, .8, 75, 160, .23),
  airLanding: profile(1.7, .65, .65, 150, 65, .18),
  rotorStart: profile(1.4, .4, .15, 45, 210, .1, 18),
  rotorStop: profile(1.6, .3, .12, 200, 30, .1, 15),
  sonarPing: profile(.85, .01, .015, 1100, 600, .13),
  rifle: profile(.22, .03, .75, 170, 80, .14, 3),
  aa: profile(.3, .12, .65, 240, 85, .17, 4),
  tank: profile(.65, .75, .18, 118, 36, .34),
  turret: profile(.5, .6, .22, 145, 42, .27),
  elite: profile(.5, .5, .28, 160, 42, .25),
  patrol: profile(.4, .45, .35, 180, 48, .23),
  frigate: profile(.5, .6, .2, 140, 40, .27),
  missile: profile(.6, .18, .7, 180, 520, .18),
  rocket: profile(.85, .4, .6, 100, 220, .24, 2),
  ballistic: profile(1.3, .7, .5, 65, 150, .26),
  loiterer: profile(.45, .08, .4, 500, 220, .15),
  antiSub: profile(.4, .65, .12, 160, 58, .17, 2),
  submarine: profile(.65, .8, .03, 105, 48, .2, 3),
  bomber: profile(.38, .12, .1, 440, 120, .12, 2),
  carrier: profile(.8, .3, .35, 110, 450, .16),
  drone: profile(.2, .06, .45, 880, 260, .12, 2),
  laser: profile(.3, .01, .03, 2200, 650, .13),
  railgun: profile(.75, .5, .45, 2600, 70, .3),
  robotPulse: profile(.26, .06, .08, 1100, 180, .16, 2),
  lightImpact: profile(.13, .1, .35, 130, 60, .065),
  metalImpact: profile(.28, .3, .55, 920, 240, .11),
  explosiveImpact: profile(.7, .8, .35, 100, 30, .28),
  largeImpact: profile(1.15, .9, .3, 75, 24, .36),
  waterImpact: profile(.85, .8, .09, 90, 32, .22),
  intercept: profile(.4, .2, .6, 350, 80, .17),
  vehicleDestroyed: profile(1, .9, .4, 95, 26, .32, 2),
  aircraftDestroyed: profile(.85, .55, .6, 700, 45, .27),
  shipDestroyed: profile(1.4, .9, .15, 110, 28, .29, 3),
  buildingDestroyed: profile(1.6, .9, .3, 70, 23, .35, 3),
  sabotageBlast: profile(1.1, .85, .45, 85, 26, .3),
  nuclearLaunch: profile(1.8, .8, .5, 55, 180, .3),
  nuclearImpact: profile(3.4, 1, .3, 65, 22, .4, 2),
};
const ALIASES = { amphibious:'patrol', cruise: 'missile', fighter: 'missile', strike: 'missile', navalFighter: 'missile', navalStrike: 'missile', aegis: 'missile', abm: 'missile', destroyer: 'missile', helicopter: 'missile' };
export function soundProfile(style) { return SOUND_PROFILES[ALIASES[style] || style] || null; }

const LAYERS = {
  tank: 'report', turret: 'report', elite: 'report', frigate: 'report',
  missile: 'rush', rocket: 'rush', ballistic: 'rush', nuclearLaunch: 'rush',
  explosiveImpact: 'blast', largeImpact: 'blast', sabotageBlast: 'blast', nuclearImpact: 'blast',
  vehicleDestroyed: 'blast', buildingDestroyed: 'blast', aircraftDestroyed: 'blast',
  waterImpact: 'water', shipDestroyed: 'water',
};

// 瞬态、低频、气流和散落声合成到同一声道。沿用现有空间定位与地形混响，不额外占用声部。
function renderLayers(p, family, samples, rate) {
  const water = family === 'water', rush = family === 'rush', short = family === 'report';
  const filter = hz => 1 - Math.exp(-2 * Math.PI * hz / rate);
  const bassRate = filter(155), midRate = filter(water ? 1850 : 1080), dcRate = filter(24);
  const noiseGain = Math.sqrt(rate / 32000);
  const drop = Math.exp(-(short ? 31 : 19) / rate);
  const snapDecay = Math.exp(-(water ? 42 : 62) / rate);
  const bodyDecay = Math.exp(-4.7 / (rate * p.duration)), tailDecay = Math.exp(-2.8 / (rate * p.duration));
  const pitch = Math.min(164, p.tone), floor = Math.max(38, Math.min(68, p.end));
  const reflection = Math.round(rate * (short ? .067 : .105));
  let seed = 731 + Math.round(p.duration * 1000) + p.tone, phase = 0, bass = 0, mid = 0, dc = 0;
  let bend = 1, snap = 1, body = 1, tail = 1, spray = 0, nextSpray = Math.floor(rate * .09);
  const sprayDecay = Math.exp(-68 / rate);
  for (let i = 1; i < samples.length - 1; i++) {
    const t = i / rate, age = t / p.duration;
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const noise = (seed >>> 0) / 2147483648 - 1;
    bass += (noise - bass) * bassRate;
    mid += (noise - mid) * midRate;
    dc += (bass - dc) * dcRate;
    const low = (bass - dc) * noiseGain, grit = (mid - bass) * noiseGain, hiss = noise - mid;
    // 首击快速下弯，保留一层泛音，让小扬声器也能听到重量。
    phase += 2 * Math.PI * (floor + (pitch - floor) * bend) / rate;
    const thump = (Math.sin(phase) * .52 + Math.sin(phase * 2) * .14) * body;
    let value = (hiss * (water ? .24 : .54) + grit * 1.05) * snap;
    if (rush) {
      // 先短促点火再推起气流，起伏跟随噪声，密集发射时不叠加重复脉冲。
      const swell = Math.min(1, t * 16) * (1 - age) * (1 - age);
      value += thump * .56 + ((low * 2.3 + grit * 1.25) + hiss * p.high * .36) * swell;
    } else {
      value += thump + (low * (2.4 + p.low) + grit * (.36 + p.high)) * tail;
      if (water) {
        // 水柱回落稍晚于撞击；独立的疏密变化让碎水声与干地余响可分辨。
        if (i >= nextSpray) {
          spray = .55 + noise * .45;
          nextSpray = i + Math.round(rate * (.024 + .014 * noise));
        }
        const fall = Math.max(0, Math.min(1, (t - .065) * 7)) * (1 - age);
        value += (grit * .8 + hiss * .3) * (.48 + spray) * fall;
        spray *= sprayDecay;
      } else if (i >= reflection) {
        // 低电平迟到声随尾部一同衰减，避免把一次事件听成多次。
        value += samples[i - reflection] / p.level * .18 * (1 - age);
      }
    }
    const fade = Math.min(1, t * 550, (samples.length - 1 - i) / (rate * .055));
    // 原来以多个短脉冲组成的声音改成连贯尾声后，收窄其持续响度，给同期语音留出余量。
    const level = p.pulse ? p.level * (.56 + .35 * body) : p.level;
    samples[i] = fade * level * 1.3 * Math.tanh(value / 1.3);
    bend *= drop; snap *= snapDecay; body *= bodyDecay; tail *= tailDecay;
  }
  return samples;
}

export function synthesizeSound(style, sampleRate = 44100) {
  const key = ALIASES[style] || style, p = soundProfile(key);
  if (!p) return null;
  return renderSound(key, p, sampleRate, new Float32Array(Math.ceil(sampleRate * p.duration)));
}

function renderSound(style, p, sampleRate, samples) {
  if (LAYERS[style]) return renderLayers(p, LAYERS[style], samples, sampleRate);
  let seed = 731, low = 0, phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate, progress = t / p.duration;
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const noise = (seed >>> 0) / 2147483648 - 1;
    low += (noise - low) * .045;
    phase += 2 * Math.PI * (p.tone * (p.end / p.tone) ** progress) / sampleRate;
    const pulseTime = p.pulse ? (t * p.pulse / (p.duration * .65)) % 1 : 0;
    const pulse = p.pulse && progress < .65 ? Math.exp(-pulseTime * 8) : Math.exp(-progress * 5);
    const engine = ['airTakeoff', 'airLanding'].includes(style);
    const envelope = engine ? Math.min(1, t / .25) * Math.min(1, (p.duration - t) / .35) * (.65 + .35 * Math.sin(progress * Math.PI)) : Math.min(1, t / .004) * Math.min(1, (p.duration - t) / .04) * Math.exp(-progress * 2.5);
    samples[i] = (low * p.low * 3 + (noise - low) * p.high * .5 + Math.sin(phase) * .38) * envelope * (p.pulse ? .25 + pulse * .75 : 1) * p.level;
  }
  return samples;
}

const LOOP_PROFILES = {
  footsteps: [58, .18, .45, 3],
  tracks: [48, .55, .12, 13], wheels: [76, .35, .08, 5], jet: [120, .4, .65, 2],
  rotor: [64, .4, .25, 18], drone: [260, .13, .15, 36], ship: [40, .5, .18, 3], submerged: [32, .55, .015, 2], robot: [180, .18, .15, 8],
};

export function synthesizeMovement(kind, sampleRate = 44100) {
  if (!LOOP_PROFILES[kind]) return null;
  const [frequency, bass, hiss, pulse] = LOOP_PROFILES[kind];
  const length = Math.round(sampleRate * 2), data = new Float32Array(length);
  let seed = 721, low = 0, body = 0;
  const lowRate = 1 - Math.exp(-2 * Math.PI * 220 / sampleRate);
  const bodyRate = 1 - Math.exp(-2 * Math.PI * 1600 / sampleRate);
  const stride = [.03, .36, .708, 1.035, 1.378, 1.694];
  let step = 0;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const noise = (seed >>> 0) / 2147483648 - 1, t = i / sampleRate;
    low += (noise - low) * lowRate;
    body += (noise - body) * bodyRate;
    const sin = hz => Math.sin(2 * Math.PI * hz * t);
    let value;
    if (kind === 'footsteps') {
      // 落跟的低频冲击、前掌压地和松散地面的摩擦依次发生，左右脚力度略有不同。
      if (step + 1 < stride.length && t >= stride[step + 1]) step++;
      const age = Math.max(0, t - stride[step]);
      const heel = Math.min(1, age * 210) * Math.exp(-age * 33);
      const toe = Math.max(0, age - .068);
      const grit = Math.min(1, toe * 95) * Math.exp(-toe * 25);
      value = ((low * 2.4 + .44 * Math.sin(age * (step % 2 ? 610 : 565))) * heel +
        ((body - low) * 1.26 + noise * .24) * (heel * .49 + grit)) * (step % 2 ? .83 : 1);
    } else if (kind === 'jet') {
      // 宽带气流为主，弱化固定音调与规律抖动。
      value = (body * .65 + (noise - low) * .11 + low * .75 + sin(95) * .035 + sin(190) * .015) * (.9 + .1 * sin(.5));
    } else if (kind === 'submerged') {
      // 增添手机扬声器可重放的机械谐波，不用高频声呐代替航行声。
      value = sin(72) * .15 + sin(144) * .075 + sin(216) * .025 + low * .28;
      value *= .88 + .12 * sin(3);
    } else if (kind === 'ship') {
      value = (sin(48) * .13 + sin(96) * .065 + low * .8 + body * .13) * (.9 + .1 * sin(4));
    } else {
      const modulation = .65 + .35 * sin(pulse);
      value = (sin(frequency) * bass + low * 3 * hiss + noise * hiss * .2) * modulation;
    }
    const level = kind === 'footsteps' ? .16 : kind === 'jet' ? .14 : ['ship', 'submerged'].includes(kind) ? .13 : ['tracks', 'wheels', 'rotor'].includes(kind) ? .09 : .065;
    data[i] = Math.tanh(value * level);
  }
  // 两秒缓存首尾平滑，长时间循环不在边界产生点击。
  const edge = Math.floor(sampleRate * .015), tail = data[length - 1];
  for (let i = 0; i < edge; i++) { const mix = i / edge; data[i] = tail * (1 - mix) + data[i] * mix; }
  return data;
}

export class SoundEffects {
  constructor(context, bus, maxVoices = 16) {
    this.context = context; this.bus = bus; this.maxVoices = maxVoices;
    this.buffers = new Map(); this.voices = new Set(); this.loops = new Map(); this.cooldowns = new Map(); this.shotSequence = 0;
    this.reverb=context.createConvolver?new BattleReverb(context,bus):null;
  }
  buffer(style) {
    const key = ALIASES[style] || style;
    if (!this.buffers.has(key)) {
      const p = soundProfile(key);
      if (!p) return null;
      // 直接写入缓存。分层短声限制在 32 kHz，避免高采样率设备在第一次触发时分配双份波形。
      const rate = LAYERS[key] ? Math.min(32000, this.context.sampleRate) : this.context.sampleRate;
      const buffer = this.context.createBuffer(1, Math.ceil(rate * p.duration), rate);
      renderSound(key, p, rate, buffer.getChannelData(0));
      this.buffers.set(key, buffer);
    }
    return this.buffers.get(key);
  }
  play(style, { level = 1, pan = 0, cutoff=20000, delay=0, owner = 0, phase = 'launch', preview = false } = {}) {
    if (!soundProfile(style) || level <= 0) return false;
    const now = this.context.currentTime, key = `${ALIASES[style] || style}:${phase}`;
    // 同类密集齐射合并，不再用一个全局时间戳吞掉其他武器或命中声。
    if (!preview && now - (this.cooldowns.get(key) ?? -Infinity) < .045) return false;
    const priority = style === 'nuclearImpact' ? 4 : phase === 'destroy' ? 3 : phase === 'impact' ? 2 : 1;
    if (this.voices.size >= this.maxVoices) {
      const victim = [...this.voices].sort((a, b) => a.priority - b.priority || a.at - b.at)[0];
      if (victim.priority > priority) return false;
      victim.stop();
    }
    const buffer = this.buffer(style);
    if (!buffer) return false;
    this.cooldowns.set(key, now);
    const source = this.context.createBufferSource(), gain = this.context.createGain(), panner = this.context.createStereoPanner();
    // 小范围变化减轻连续齐射的机械重复感，不额外生成音频缓存或声部。
    const variation = ((Math.imul(++this.shotSequence, 16807) >>> 0) % 101) / 100;
    source.buffer = buffer; source.playbackRate.value = .975 + variation * .05;
    gain.gain.value = Math.min(1, level) * (owner ? .65 : 1) * (.95 + variation * .05); panner.pan.value = pan;
    const filter=cutoff<15000&&this.context.createBiquadFilter?.();
    if(filter){filter.type='lowpass';filter.Q.value=.52;filter.frequency.value=cutoff;source.connect(filter);filter.connect(gain);}
    else source.connect(gain);
    gain.connect(panner);panner.connect(this.reverb?.output||this.bus);
    const voice = { priority, at: now, stop: () => { source.onended = null; source.stop(); cleanup(); } };
    const cleanup = () => { source.disconnect(); if(filter)filter.disconnect(); gain.disconnect(); panner.disconnect(); this.voices.delete(voice); };
    source.onended = cleanup; this.voices.add(voice); source.start(now+delay); return true;
  }
  loopBuffer(kind) {
    const key = `loop:${kind}`;
    if (this.buffers.has(key)) return this.buffers.get(key);
    const rate = Math.min(this.context.sampleRate, 24000), data = synthesizeMovement(kind, rate);
    const buffer = this.context.createBuffer(1, data.length, rate); buffer.getChannelData(0).set(data);
    this.buffers.set(key, buffer); return buffer;
  }
  syncMovement(groups) {
    const now = this.context.currentTime, wanted = new Set(groups.map(g => g.kind));
    for (const [kind, loop] of this.loops) if (!wanted.has(kind)) { loop.stop(); this.loops.delete(kind); }
    for (const group of groups.slice(0, 4)) {
      if (!LOOP_PROFILES[group.kind]) continue;
      let loop = this.loops.get(group.kind);
      if (!loop) {
        const source = this.context.createBufferSource(), gain = this.context.createGain(), pan = this.context.createStereoPanner();
        source.buffer = this.loopBuffer(group.kind); source.loop = true; gain.gain.value = 0;
        source.connect(gain); gain.connect(pan); pan.connect(this.bus);
        source.onended = () => { source.disconnect(); gain.disconnect(); pan.disconnect(); };
        source.start();
        loop = { source, gain, pan, stop: () => { gain.gain.cancelScheduledValues(this.context.currentTime); gain.gain.setTargetAtTime(0, this.context.currentTime, .025); source.stop(this.context.currentTime + .12); } };
        this.loops.set(group.kind, loop);
      }
      loop.gain.gain.setTargetAtTime(group.level, now, .08);
      loop.pan.pan.setTargetAtTime(group.pan, now, .08);
      loop.source.playbackRate.setTargetAtTime(group.rate ?? 1, now, .14);
    }
  }
  stop() {
    for (const voice of [...this.voices]) voice.stop();
    this.syncMovement([]); this.cooldowns.clear();
  }
}
