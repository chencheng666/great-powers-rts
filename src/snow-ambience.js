import { localWeather } from './weather-front.js';
import { snowEnvironment } from './snow-to-sea.js';
import { islandDistance } from './island-map.js';

const clamp = value => Math.min(1, Math.max(0, value));

// 群岛、规则海峡和雪岭共用一个约定，岸内为正，水下为负。远海保留低沉的涌浪。
function coastDistance(map, x, y) {
  if (map.islands?.length) return islandDistance(map, x, y);
  if (!map.water) return Infinity;
  const { x1, y1, x2, y2 } = map.water;
  const dx = Math.max(x1 - x, x - x2), dy = Math.max(y1 - y, y - y2);
  return Math.max(dx, dy);
}

export function ambientScene(map, {x, y}, time, field = false) {
  const env = map.snowToSea ? snowEnvironment(map, x, y, time) : null;
  const front=env||localWeather(map,x,y,time);
  const distance = env?.distance ?? coastDistance(map, x, y);
  const edge = clamp(1 - Math.abs(distance) / 365);
  const beach = env?.surf ?? edge;
  const swell = .5 + .32 * Math.sin(time * .83 + x / 305) + .18 * Math.sin(time * 1.17 + y / 160);
  const gust = .5 + .31 * Math.sin(time * .38 + y / 400) + .19 * Math.sin(time * .67);
  const presence = field ? 1.28 : .88;
  const surf = (beach * (.68 + .54 * swell) + clamp(-distance / 320) * .32) * presence;
  const wind = presence * (.65 + gust * .46 + (env?.snow ?? 0) * .62 + Math.abs(front.wind)*.74);
  return {
    wind: { gain: .044 * wind, frequency: 280 + gust * 180 + (env?.forest ?? 0) * 310 },
    surf: { gain: .115 * surf, frequency: 450 + swell * 350 + beach * 660 },
    rain: { gain: (front.snowfall<=.12?front.rain:0) * .085 * presence, frequency: 1750 + gust * 650 }
  };
}

// 共用短立体声底噪。左右声道独立，滤波前以重叠段收尾，循环边界没有突然的电平跳变。
export function ambientNoise(channel, rate = 16000) {
  const length = Math.round(rate * 3.73), edge = Math.round(rate * .055);
  const raw = new Float32Array(length + edge);
  let seed = 161116 + channel * 37, low = 0;
  for (let i = 0; i < raw.length; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    const noise = (seed >>> 0) / 2147483648 - 1;
    low += (noise - low) * .16;
    raw[i] = low * .72 + noise * .17;
  }
  for (let i = 0; i < edge; i++) {
    const mix = i / edge;
    raw[i] = raw[length + i] * (1 - mix) + raw[i] * mix;
  }
  return raw.subarray(0, length);
}

export class SnowAmbience {
  constructor(context, output) {
    this.context = context;
    this.output = output;
    this.layers = [];
    this.nextUpdate = 0;
  }

  start(map) {
    const ctx = this.context;
    if (!this.noise) {
      const left = ambientNoise(0);
      this.noise = ctx.createBuffer(2, left.length, 16000);
      this.noise.getChannelData(0).set(left);
      this.noise.getChannelData(1).set(ambientNoise(1));
    }
    const names = ['wind'];
    if (map.water) names.push('surf');
    if (map.snowToSea||map.world||map.water) names.push('rain');
    for (const name of names) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = this.noise;
      source.loop = true;
      source.playbackRate.value = { wind: .72, surf: .93, rain: 1.12 }[name];
      filter.type = name === 'rain' ? 'highpass' : 'lowpass';
      filter.Q.value = .55;
      gain.gain.value = 0;
      source.connect(filter);
      filter.connect(gain);
      const pan=ctx.createStereoPanner?.();
      if(pan){gain.connect(pan);pan.connect(this.output);}else gain.connect(this.output);
      source.start(0, this.layers.length * .71);
      this.layers.push({ name, source, filter, gain, pan });
    }
  }

  update(game, listener, audible) {
    const map = game.map;
    if (this.map !== map) { this.stop(); this.map = map; }
    if (map.future || !audible) { this.silence(); return; }
    const now = this.context.currentTime;
    if (now < this.nextUpdate) return;
    if (!this.layers.length) this.start(map);
    this.nextUpdate = now + .2;
    const point = listener?.center ?? map.spawns?.[0] ?? { x: 0, y: 0 };
    const scene = ambientScene(map, point, game.time, !!listener?.field);
    // 左右各采样一次地表，听见近岸拍浪和雨带从镜头的一侧移向另一侧。
    const spread=listener?.field?75:240;
    const axes=listener?.viewCamera?.matrixWorld?.elements;
    const dx=(axes?.[0]??1)*spread,dy=(axes?.[2]??0)*spread;
    const left=ambientScene(map,{x:point.x-dx,y:point.y-dy},game.time,!!listener?.field);
    const right=ambientScene(map,{x:point.x+dx,y:point.y+dy},game.time,!!listener?.field);
    for (const { name, filter, gain, pan } of this.layers) {
      const balance=(right[name].gain-left[name].gain)/(.02+right[name].gain+left[name].gain);
      pan?.pan.setTargetAtTime(.68*balance,now,.28);
      filter.frequency.setTargetAtTime(scene[name].frequency, now, .48);
      gain.gain.setTargetAtTime(scene[name].gain, now, .38);
    }
  }

  silence() {
    if (!this.nextUpdate) return;
    this.nextUpdate = 0;
    for (const layer of this.layers) layer.gain.gain.setTargetAtTime(0, this.context.currentTime, .025);
  }

  stop() {
    for (const { source, filter, gain, pan } of this.layers) {
      source.stop();
      source.disconnect();
      filter.disconnect();
      gain.disconnect();pan?.disconnect();
    }
    this.layers.length = 0;
    this.map = null;
    this.nextUpdate = 0;
  }
}
