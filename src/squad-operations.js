import { sheltered } from './trenches.js';
import { UNITS } from './data.js';
import { combatStance } from './combat-stance.js';
import { islandIndex } from './island-map.js';
import { snowBridge } from './snow-to-sea.js';
import { inCover } from './tactical-rules.js';
import { formationOffsets, unitLayer, unitRadius } from './unit-spacing.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const available = (u, side) => u?.kind === 'unit' && u.owner === side && u.hp > 0 && !u.embarkedIn && !u.reinforcement && u.type !== 'evacuee';
const ground = u => unitLayer(u) === 'ground';
const infantry = u => UNITS[u.type].tags.includes('infantry');
const inside = (r, p, margin = 0) => p.x >= r.x1 + margin && p.x <= r.x2 - margin && p.y >= r.y1 + margin && p.y <= r.y2 - margin;
const clip = (r, p, margin) => ({ x: clamp(p.x, r.x1 + margin, r.x2 - margin), y: clamp(p.y, r.y1 + margin, r.y2 - margin) });

// 只判断已知的陆地连通性。雪岭桥面属于两岸同一陆网，港岛仍须运输。
function landNetwork(map, point) {
  if (map.snowToSea && snowBridge(map, point.x, point.y)) return 0;
  const index = islandIndex(map, point);
  return map.snowToSea && index === 1 ? 0 : index;
}

function disconnected(game, unit, point) {
  if (!ground(unit)) return false;
  const map = game.map;
  if (map.islands) return landNetwork(map, unit) !== landNetwork(map, point);
  if (map.water && !map.bridges?.length) return (unit.x < map.water.x1) !== (point.x < map.water.x1);
  return false;
}

// 保持间距，给现有移动系统的十单位停车误差留出余量。
const COVER_MARGIN = 20;
const nearbyCover = (game, u, p, limit) => game.map.cover?.find(zone => {
  const q = clip(zone, p, COVER_MARGIN);
  return gap(p, q) <= limit && game.hasExploredFor(u.owner, q.x, q.y);
});

function knownBuildings(game, owner) {
  return game.buildings.filter(b => b.hp > 0 && (b.owner === owner || game.canSeeEntity(owner, b)));
}

function coverSlot(game, u, p, zone, buildings, occupied, limit) {
  const center = clip(zone, p, COVER_MARGIN);
  for (const [dx, dy] of [[0,0], [0,42], [0,-42], [42,0], [-42,0], [42,42], [42,-42], [-42,42], [-42,-42], [0,84], [0,-84], [84,0], [-84,0]]) {
    const q = { x: center.x + dx, y: center.y + dy };
    if (!inside(zone, q, COVER_MARGIN) || gap(q, p) > limit || !game.hasExploredFor(u.owner, q.x, q.y)) continue;
    if (occupied.some(other => other.id !== u.id && gap(q, other) < other.radius + 30)) continue;
    if (game.canOccupyUnit(u, q, buildings) && !disconnected(game, u, q)) return q;
  }
}

// 预览和实际命令共用一次排位算法。未探索区域只能看到正常行军落点，不透露掩体、敌军或建筑。
export function moveSlots(game, units, x, y, patrol = false, mode = game.formationMode, smartCover = game.smartCover) {
  const offsets = formationOffsets(units, { x, y }, game.multiplayer ? 'square' : mode);
  const slots = new Map();
  let terrain;
  for (const u of units) {
    const offset = offsets.get(u.id);
    const rawX = x + offset.x, rawY = y + offset.y;
    if (!terrain && game.map.islands && units.length > 1 && ground(u)) {
      const { width, height, cell } = game.world;
      terrain = new Uint8Array(width / cell * (height / cell) * 2);
    }
    const point = game.resolveMoveGoal(u, clamp(rawX, 20, game.world.width - 20), clamp(rawY, 20, game.world.height - 20), terrain);
    slots.set(u.id, { ...point, id: u.id, radius: unitRadius(u), adjusted: rawX !== point.x || rawY !== point.y });
  }
  if (patrol || smartCover === false || game.multiplayer || !game.map.cover?.length) return slots;
  const troops = units.filter(u=>infantry(u)&&!sheltered(game,u));
  if (!troops.length) return slots;
  if (!game.hasExploredFor(troops[0].owner, x, y)) {
    // 盲区内先按原路线行军，仅在抵近、探明后才准许突击兵修正最后一段。
    for (const u of troops) if (u.type === 'rifle') slots.get(u.id).onSight = true;
    return slots;
  }
  const zone = nearbyCover(game, troops[0], { x, y }, 60);
  if (!zone) return slots;
  const buildings = knownBuildings(game, troops[0].owner);
  const occupied = units.filter(ground).map(u => slots.get(u.id));
  for (const other of game.units) {
    if (other.hp <= 0 || other.embarkedIn || slots.has(other.id) || !ground(other) || !inside(zone, other, -64)) continue;
    if (other.owner === troops[0].owner || game.canSeeEntity(troops[0].owner, other)) occupied.push({ x: other.x, y: other.y, radius: unitRadius(other) });
  }
  // 先尝试全队平移，避免边缘多名步兵被夹到同一点；混合装甲及狭小区域再逐人选位。
  const points = troops.map(u => slots.get(u.id));
  const shift = (key, lo, hi) => {
    const values = points.map(p => p[key]);
    const min = lo + COVER_MARGIN - Math.min(...values), max = hi - COVER_MARGIN - Math.max(...values);
    return min <= max ? clamp(0, min, max) : 0;
  };
  const dx = shift('x', zone.x1, zone.x2), dy = shift('y', zone.y1, zone.y2);
  if (units.length === troops.length && !points.some(p => p.adjusted) && Math.hypot(dx, dy) <= 100) {
    const moved = points.map(p => ({ x: p.x + dx, y: p.y + dy }));
    if (moved.every((q, i) => inside(zone, q, COVER_MARGIN) && game.hasExploredFor(troops[i].owner, q.x, q.y)
      && game.canOccupyUnit(troops[i], q, buildings) && !disconnected(game, troops[i], q)
      && !occupied.some(v => !slots.has(v.id) && gap(v, q) < v.radius + 30))) {
      points.forEach((slot, i) => Object.assign(slot, moved[i], { takeCover: true }));
      return slots;
    }
  }
  for (const u of troops) {
    const p = slots.get(u.id), q = coverSlot(game, u, p, zone, buildings, occupied, 92);
    if (q) Object.assign(p, q, { takeCover: true });
  }
  return slots;
}

export function slotGoal(slot) {
  return { x: slot.x, y: slot.y, ...(slot.takeCover ? { takeCover: true } : {}), ...(slot.onSight ? { onSight: true } : {}) };
}

// 交火时只允许待命突击兵短距离进掩体。优先执行明确的移动、攻击、驻防、护卫和后续航点。
export function seekCover(game, u, destination = null) {
  if (destination) {
    if (gap(u, destination) > 110 || !game.hasExploredFor(u.owner, destination.x, destination.y)) return;
    delete destination.onSight;
  }
  if ((!destination && (u.nextCoverAt || 0) > game.time) || u.orderQueue?.length || u.jointMission || u.escort || u.coverStopped || combatStance(u) !== 'free') return;
  u.nextCoverAt = game.time + 1.25 + (u.id % 5) * .08;
  const zone = nearbyCover(game, u, destination || u, destination ? 60 : 84);
  if (!zone) return;
  const occupied = [];
  for (const other of game.combatIndex?.query(u, 180) || game.units) {
    if (other.kind !== 'unit' || other === u || !ground(other) || other.hp <= 0 || other.embarkedIn || !game.canSeeEntity(u.owner, other)) continue;
    const p = other.owner === u.owner && other.order?.takeCover ? other.order : other;
    occupied.push({ x: p.x, y: p.y, radius: unitRadius(other) });
  }
  const point = coverSlot(game, u, destination || u, zone, knownBuildings(game, u.owner), occupied, 84);
  if (!point || !game.hasLineOfFire(u, point)) return;
  u.order = { ...(destination || { type: 'move' }), ...point, takeCover: true };
  u.path = []; u.pathTimer = 0;
}

export function stopEscortMove(u) {
  if (u.order?.following) { u.order = null; u.path = []; u.pathTimer = 0; }
  if (u.resumeOrder?.following) u.resumeOrder = null;
}

function followGoal(game, u, leader, index) {
  const land = ground(u), step = land ? 88 : 218;
  const rear = unitRadius(leader) + unitRadius(u) + 30 + Math.floor(index / 4) * step;
  const side = (index % 2 ? -1 : 1) * (index % 4 < 2 ? .5 : 1.5) * step;
  const cos = Math.cos(leader.angle), sin = Math.sin(leader.angle);
  const buildings = land ? knownBuildings(game, u.owner) : [];
  // 近岸、桥头和道路拐弯优先收窄横向间距，避免投影到另一块岛或建筑中。
  for (const spread of [1, .5, 0]) {
    const p = { x: leader.x - cos * rear - sin * side * spread, y: leader.y - sin * rear + cos * side * spread };
    if (game.canOccupyUnit(u, p, buildings) && !disconnected(game, u, p)) return p;
  }
  return { x: leader.x, y: leader.y };
}

export function updateEscort(game, u) {
  const task = u.escort;
  if (task.nextAt > game.time) return;
  task.nextAt = game.time + (ground(u) ? .4 : .8) + (u.id % 5) * .025;
  const leader = game.getEntity(task.leaderId);
  if (!available(leader, u.owner) || unitLayer(leader) !== unitLayer(u) || disconnected(game, u, leader)) {
    stopEscortMove(u); delete u.escort; return;
  }
  if (u.fuelReturn || u.fuelServiceId || ['rearm','restock'].includes(u.order?.type)) return;
  // 舰艇整备后会先收到港口发出的短距腾位指令，随后再回到护卫点。
  if (u.orderQueue?.length || u.jointMission || (u.order && u.order.type !== 'move')) { delete u.escort; return; }
  const point = followGoal(game, u, leader, task.slot);
  // 规划的是护卫点而非领队中心。迟滞区内原地开火，避免摇摆和每帧重新寻路。
  const tolerance = ground(u) ? 26 : 58;
  if (gap(u, point) <= tolerance || gap(leader, point) < 1 && gap(leader, u) < unitRadius(u) + unitRadius(leader) + tolerance) {
    stopEscortMove(u); return;
  }
  if (u.order?.following && gap(u.order, point) < tolerance) return;
  u.order = { type: 'move', ...point, formation: true, following: true };
}

export const squadOperations = {
  previewFormation(x, y, plannedUnits = null, formationMode = this.formationMode, smartCover = this.smartCover) {
    const result = { slots: [], infantry: 0, covered: 0, adjusted: 0, blocked: 0 };
    if (this.multiplayer || this.online || !Number.isFinite(x) || !Number.isFinite(y)) return result;
    const source = Array.isArray(plannedUnits) ? plannedUnits : [...new Set(this.selected)].map(id => this.getEntity(id));
    const units = source.filter(u => available(u, 0) && !UNITS[u.type].tags.includes('logistics'));
    const slots = moveSlots(this, units, x, y, this.orderMode === 'patrol', formationMode, smartCover);
    const buildings = knownBuildings(this, 0);
    for (const u of units) {
      const { x, y, adjusted, takeCover = false, onSight = false } = slots.get(u.id);
      const p = { x, y }, foot = infantry(u);
      const blocked = disconnected(this, u, p) || !this.canOccupyUnit(u, p, buildings);
      const covered = !blocked && foot && this.hasExploredFor(0, x, y) && inCover(this.map, { kind:'unit', type:u.type, x, y });
      result.slots.push({ id:u.id, x, y, infantry:foot, covered, adjusted, blocked, takeCover, onSight });
      result.infantry += Number(foot); result.covered += Number(covered);
      result.adjusted += Number(adjusted); result.blocked += Number(blocked);
    }
    return result;
  },

  escortAt(x, y, side = 0) {
    const candidates = this.activeUnits(side).filter(u => !u.reinforcement && gap(u, { x, y }) <= Math.max(32, unitRadius(u)));
    candidates.sort((a, b) => gap(a, { x, y }) - gap(b, { x, y }));
    return this.commandEscort(candidates[0]?.id, side);
  },

  commandEscort(leaderId, side = 0) {
    this.orderMode = null;
    if (!this.running || this.online || this.multiplayer || side !== 0 || this.isControlLocked(side)) return false;
    const leader = this.getEntity(leaderId);
    const followers = [...new Set(this.selected)].map(id => this.getEntity(id)).filter(u =>
      available(leader, side) && available(u, side) && u !== leader && !leader.escort &&
      UNITS[u.type].damage > 0 && !UNITS[u.type].tags.includes('air') && unitLayer(u) === unitLayer(leader) && !disconnected(this, u, leader));
    if (!followers.length) {
      this.events.notice?.('选择同一陆地或水域的己方领队，护卫须为同层作战单位。');
      return false;
    }
    const used = new Set(this.units.filter(u => u.escort?.leaderId === leaderId && !followers.includes(u)).map(u => u.escort.slot));
    let slot = 0;
    for (const u of followers) {
      while (used.has(slot)) slot++;
      this.overrideEscort?.(u);
      delete u.jointMission; delete u.coverStopped;
      u.escort = { leaderId, slot: slot++, nextAt: 0 };
      u.orderQueue = []; u.resumeOrder = null;
      if (!u.fuelReturn && !u.fuelServiceId && u.order?.type !== 'rearm') u.order = null;
      u.path = []; u.pathTimer = 0; u.targetId = null; u.deployProgress = 0;
      delete u.navigationProgress; delete u.navigationStalled; delete u.navigationAttempts;
      updateEscort(this, u);
    }
    this.commandIssued = true;
    this.events.notice?.(`${followers.length} 个单位正在护卫${UNITS[leader.type].name}，整补后自动归队`);
    this.events.voice?.('moveOrder');
    return true;
  }
};
