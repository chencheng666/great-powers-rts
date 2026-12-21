import { UNITS } from './data.js';

// 同型号单位共用的活动层和基础碰撞半径只算一次，停机与滑行时的缩放仍逐架计算。
const footprints = Object.create(null);
for (const [type, { tags }] of Object.entries(UNITS)) {
  const layer = tags.includes('jet') ? 'jet' : tags.includes('rotorcraft') ? 'rotorcraft' : tags.includes('drone') ? 'drone' : tags.includes('submerged') ? 'submerged' : tags.includes('ship') ? 'naval' : 'ground';
  let radius = type === 'harvester' ? 29 : 30;
  if (tags.includes('infantry')) radius = 9;
  else if (tags.includes('rotorcraft')) radius = 48;
  else if (tags.includes('jet')) radius = { airlift: 80, tanker: 80, bomber: 76, freightPlane: 68 }[type] || 40;
  else if (tags.includes('drone')) radius = 20;
  else if (tags.includes('ship')) radius = { carrier: 92, amphibious: 82, supplyShip: 76, destroyer: 65, submarine: 46, frigate: 48, patrol: 36, landing: 74, containerShip: 88 }[type] || 48;
  footprints[type] = { layer, radius };
}

export function unitLayer(unit) {
  return footprints[unit.type].layer;
}

export function unitRadius(unit) {
  const { layer, radius } = footprints[unit.type];
  if (layer !== 'jet') return radius;
  if (unit.reinforcement?.cargo && !['approach','glide','climb'].includes(unit.reinforcement.cargo.stage)) return radius * .55;
  return ['approach', 'taxiIn', 'parked', 'taxiOut'].includes(unit.airfieldOps?.phase) ? radius * .32 : radius;
}

export class UnitSpatialIndex {
  constructor(units) {
    this.layers = new Map();
    for (const unit of units) {
      if (unit.hp <= 0 || unit.embarkedIn) continue;
      const layer = unitLayer(unit);
      let cells = this.layers.get(layer);
      if (!cells) this.layers.set(layer, cells = new Map());
      // 地图宽度远小于 65536 个格子，保留边界外一格的负坐标。
      const key = Math.floor(unit.x / 224) + Math.floor(unit.y / 224) * 65536;
      const bucket = cells.get(key);
      if (bucket) bucket.push(unit);
      else cells.set(key, [unit]);
    }
  }

  nearby(unit) {
    const cells = this.layers.get(unitLayer(unit));
    if (!cells) return [];
    const result = [], key = Math.floor(unit.x / 224) + Math.floor(unit.y / 224) * 65536;
    // 遍历顺序会影响密集队伍的避让，保持先列后行。
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const bucket = cells.get(key + dx + dy * 65536);
      if (bucket) for (const other of bucket) if (other !== unit && other.hp > 0) result.push(other);
    }
    return result;
  }
}

export const FORMATIONS = ['square', 'line', 'column'];

export function formationOffsets(units, target, mode = 'square') {
  const result = new Map(), layers = new Map();
  for (const unit of units) {
    const layer = unitLayer(unit);
    if (!layers.has(layer)) layers.set(layer, []);
    layers.get(layer).push(unit);
  }
  for (const group of layers.values()) {
    const center = group.reduce((value, unit) => ({ x: value.x + unit.x / group.length, y: value.y + unit.y / group.length }), { x: 0, y: 0 });
    const angle = Math.atan2(target.y - center.y, target.x - center.x), forward = { x: Math.cos(angle), y: Math.sin(angle) }, right = { x: -forward.y, y: forward.x };
    // 两侧都可能提前八至十单位停下，编队间距需覆盖到达误差及碰撞余量。
    const spacing = Math.max(...group.map(unitRadius)) * 2 + 24;
    // 队形沿行军方向转动。超长队自动折行，避免队尾留在上一个路口。
    const span = Math.max(3, Math.floor(850 / spacing));
    const columns = mode === 'line' ? Math.min(span, group.length) : mode === 'column' ? Math.ceil(group.length / span) : Math.ceil(Math.sqrt(group.length));
    const rows = Math.ceil(group.length / columns);
    const slots = [];
    for (let row = 0; row < rows; row++) {
      const count = Math.min(columns, group.length - row * columns);
      for (let col = 0; col < count; col++) {
        const across = (col - (count - 1) / 2) * spacing, depth = (row - (rows - 1) / 2) * spacing;
        slots.push({ x: across * right.x + depth * forward.x, y: across * right.y + depth * forward.y });
      }
    }
    // 部分行也以整支编队的重心为准，避免少量部队偏离点击位置。
    const mean = slots.reduce((value, slot) => ({ x: value.x + slot.x / slots.length, y: value.y + slot.y / slots.length }), { x: 0, y: 0 });
    const remaining = [...group].sort((a, b) => a.id - b.id);
    for (const slot of slots) {
      const offset = { x: slot.x - mean.x, y: slot.y - mean.y };
      // 只需本槽最近的单位；初始编号顺序保证等距时结果一致。
      let nearest = 0, score = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const u = remaining[i], d = (u.x - target.x - offset.x) ** 2 + (u.y - target.y - offset.y) ** 2;
        if (d < score) { nearest = i; score = d; }
      }
      result.set(remaining.splice(nearest, 1)[0].id, offset);
    }
  }
  return result;
}

export function separateUnits(units, dt, canMove, time = 0, canOverlap = () => false) {
  const live = units.filter(unit => unit.hp > 0 && !unit.embarkedIn).sort((a, b) => a.id - b.id);
  const shift = (unit, dx, dy) => {
    const point = { x: unit.x + dx, y: unit.y + dy };
    if (!canMove(unit, point)) return false;
    unit.x = point.x; unit.y = point.y;
    return true;
  };
  // 每轮重新索引，用小幅约束修正消除拥挤，不把单位瞬移到另一侧。
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    const index = new UnitSpatialIndex(live);
    for (const a of live) for (const b of index.nearby(a)) {
      if (a.id >= b.id) continue;
      let dx = b.x - a.x, dy = b.y - a.y;
      const minimum = unitRadius(a) + unitRadius(b) + 2;
      if (Math.abs(dx) >= minimum || Math.abs(dy) >= minimum) continue;
      let distance = Math.hypot(dx, dy);
      if (distance >= minimum - .01 || canOverlap(a,b) || canOverlap(b,a)) continue;
      if (distance < .001) { const angle = ((a.id * 13 + b.id * 7) % 32) * Math.PI / 16; dx = Math.cos(angle); dy = Math.sin(angle); distance = 1; }
      const push = Math.min((minimum - distance) / 2, dt * 60 / 3), nx = dx / distance, ny = dy / distance;
      const onAirportRoute = unit => unit.reinforcement?.cargo &&
        unit.reinforcement.cargo.stage !== 'approach' || ['taxiIn','taxiOut','parked'].includes(unit.airfieldOps?.phase);
      const aMobile = !(a.stunUntil > time) && !onAirportRoute(a), bMobile = !(b.stunUntil > time) && !onAirportRoute(b);
      const movedA = aMobile && shift(a, -nx * push, -ny * push);
      const movedB = bMobile && shift(b, nx * push, ny * push);
      if (movedA || movedB) moved = true;
      if (!movedA && movedB) shift(b, nx * push, ny * push);
      if (!movedB && movedA) shift(a, -nx * push, -ny * push);
    }
    if (!moved) break;
  }
}
