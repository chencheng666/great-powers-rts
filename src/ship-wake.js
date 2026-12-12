// 浪迹只存在于当前视野。按模拟时钟采样，不写入战局或参与同步。
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const WAKE_ROWS = 34;
export const WAKE_LIFE = 3.25;

// 直接用船模末端作为新一排泡沫的中心。几何会向船内延伸两格，封住水线缝隙。
export function shipWakePose(x, y, heading, stern, target = {}) {
  target.cos = Math.cos(heading);
  target.sin = Math.sin(heading);
  target.x = x - target.cos * stern;
  target.y = y - target.sin * stern;
  return target;
}

export class ShipTrack {
  constructor() {
    this.samples = Array.from({ length: WAKE_ROWS }, () => ({}));
    this.live = {};
    this.clear();
  }

  clear() {
    this.count = this.index = this.speed = this.spray = 0;
    this.x = this.y = undefined;
    this.time = this.lastSample = -Infinity;
  }

  at(i) {
    return i === 0 ? this.live : this.samples[(this.index - i + WAKE_ROWS) % WAKE_ROWS];
  }

  update(unit, heading, time, hull, cruise) {
    const dt = time - this.time;
    if (dt === 0) return;
    const dx = unit.x - this.x, dy = unit.y - this.y, distance = Math.hypot(dx, dy);
    // 读档、跳帧或重新出现时不用一条长白线把两个位置相连。
    if (dt < 0 || dt > .6 || distance > cruise * dt * 2.5 + 10) {
      this.clear();
    } else {
      const speed = clamp(distance / (dt * cruise));
      this.speed += (speed - this.speed) * (1 - Math.exp(-dt * (speed > this.speed ? 7 : 5)));
      if (this.speed < .012) this.speed = 0;
    }
    this.time = time;
    this.x = unit.x;
    this.y = unit.y;
    const { stern, beam } = hull;
    const tip = shipWakePose(unit.x, unit.y, heading, stern - 2, this.live);
    this.cos = tip.cos; this.sin = tip.sin;
    // 船头遇浪起伏，细碎浪花和水声共用同一包络。
    const beat = .78 + .15 * Math.sin(time * 4.7 + unit.id) + .07 * Math.sin(time * 9.1);
    this.spray = this.speed * beat;
    tip.time = time; tip.power = this.speed;
    // 原地对齐泊位时停发尾流，余浪保持原位。重新出发不跨过空档连接水带。
    if (distance > .01 && time - this.lastSample > .65) this.count = 0;
    if (distance > .01 && this.speed && time - this.lastSample >= .1 - 1e-6) {
      Object.assign(this.samples[this.index], tip);
      this.index = (this.index + 1) % WAKE_ROWS;
      this.count = Math.min(WAKE_ROWS - 1, this.count + 1);
      this.lastSample = time;
    }
    while (this.count && time - this.at(this.count).time >= WAKE_LIFE) this.count--;
    this.beam = beam;
  }
}

// 只从画框内选一个主声源。随船优先，指挥视角同时考虑镜头缩放、声像和距中心的距离。
export function shipListener(track, focus, point, viewport, zoom, fieldDistance) {
  const pan = clamp(point.x / viewport.width * 2 - 1, -1, 1);
  const radius = Math.hypot(pan, point.y / viewport.height * 2 - 1);
  const near = fieldDistance == null ? clamp(zoom * .56, .15, 1) : clamp(1 - fieldDistance / 1400);
  const gain = focus ? 1 : near * clamp(1 - radius * .72);
  return { speed: track.speed, spray: track.spray, beam: track.beam, focus, gain, pan };
}
