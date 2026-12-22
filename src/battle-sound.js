import { UNITS } from './data.js';

// 声音事件单独保留到下一次网络快照；不依赖仅持续一帧的炮口画面。
export function emitBattleSound(game, style, point, phase = 'launch', extra = {}) {
  const event = { type: 'sound', style, phase, owner: point.owner ?? 0, x: point.x, y: point.y, age: 0, duration: .65, ...extra };
  game.effects.push(event);
  if (event.global || game.isVisibleFor(0, event.x, event.y) && (!event.sourceId || game.canSeeEntity(0, point))) game.events.shot?.(style, event.owner, event);
  return event;
}

export function weaponSound(style, target) {
  if (['patrol', 'frigate'].includes(style) && UNITS[target?.type]?.tags.includes('submerged')) return 'antiSub';
  return style;
}

export function impactSound(target, kind) {
  const tags = UNITS[target?.type]?.tags || [];
  if (kind === 'torpedo' || tags.includes('ship')) return 'waterImpact';
  if (kind === 'ballistic' || kind === 'bomb') return 'largeImpact';
  if (['missile', 'rocket', 'loitering', 'wing'].includes(kind)) return 'explosiveImpact';
  return tags.includes('infantry') ? 'lightImpact' : 'metalImpact';
}

export function destructionSound(target) {
  const tags = UNITS[target.type]?.tags || [];
  return target.kind === 'building' ? 'buildingDestroyed' : tags.includes('ship') ? 'shipDestroyed' : tags.includes('air') ? 'aircraftDestroyed' : tags.includes('infantry') ? 'lightImpact' : 'vehicleDestroyed';
}

export function soundPosition(point, listener) {
  if (point?.global || !listener || !Number.isFinite(point?.x)) return { level: 1, pan: 0 };
  const source = listener.entities?.get(point.id ?? point.sourceId)?.entity;
  const screen = source && listener.entityAnchor ? listener.entityAnchor(source) : listener.worldToScreen(point.x, point.y), { width, height } = listener.viewport;
  if (!width || !height) return { level: 0, pan: 0 };
  const dx = (screen.x - width / 2) / (width / 2), dy = (screen.y - height / 2) / (height / 2);
  const distance = Math.hypot(dx, dy);
  return { level: Math.max(0, 1 - distance / 1.65), pan: Math.max(-.85, Math.min(.85, dx * .7)) };
}

// 只处理已经通过视野检查的事件。远处先削弱高频，再附加很短的传播延迟。
export function acousticPosition(point,listener){
  const mix=soundPosition(point,listener);
  if(!listener?.center||!point||point.global||!Number.isFinite(point.x)||!Number.isFinite(point.y))return mix;
  const dist=Math.hypot(listener.center.x-point.x,listener.center.y-point.y);
  const depth=Math.min(1,dist/(listener.field?830:1750));
  const wet=listener.weather?.rain||0;
  return {...mix,cutoff:Math.max(1700,17500/(1+3.9*depth+wet*1.2)),delay:depth*.118};
}

export function movementKind(unit, game) {
  const tags = UNITS[unit.type]?.tags || [];
  if (tags.includes('infantry')) return game.map.future ? 'robot' : 'footsteps';
  if (unit.type === 'submarine') return game.submarineSurfaced(unit) ? 'ship' : 'submerged';
  if (tags.includes('ship')) return 'ship';
  if (unit.type === 'helicopter' || !game.map.future && game.players?.[unit.owner]?.faction === 'nato' && ['airlift','freightPlane'].includes(unit.type)) return 'rotor';
  if (tags.includes('drone')) return 'drone';
  if (tags.includes('jet')) return 'jet';
  return tags.includes('armor') || unit.type === 'elite' ? 'tracks' : 'wheels';
}

export class MovementSounds {
  constructor() { this.positions = new Map(); this.elapsed = 0; this.transitions = []; }
  reset() { this.positions.clear(); this.elapsed = 0; this.transitions = []; }
  drainTransitions() { return this.transitions.splice(0); }
  sample(game, listener, dt) {
    this.elapsed += Math.max(0, dt);
    const seen = new Set(), groups = new Map();
    for (const unit of game.units) {
      if (unit.hp <= 0 || unit.embarkedIn || !game.canSeeEntity(0, unit)) continue;
      const kind = movementKind(unit, game);
      if (!kind) continue;
      seen.add(unit.id);
      const old = this.positions.get(unit.id);
      const distance = old ? Math.hypot(unit.x - old.x, unit.y - old.y) : 0, moved = distance > .15;
      const lastMove = moved ? this.elapsed : old?.lastMove ?? -Infinity;
      const airborne = ['jet', 'rotor', 'drone'].includes(kind) && !game.aircraftGrounded(unit);
      if (old && ['jet', 'rotor', 'drone'].includes(kind) && old.airborne !== airborne) {
        const style = kind === 'jet' ? airborne ? 'airTakeoff' : 'airLanding' : airborne ? 'rotorStart' : 'rotorStop';
        this.transitions.push({ style, point: { x: unit.x, y: unit.y, owner: unit.owner }, owner: unit.owner });
      }
      this.positions.set(unit.id, { x: unit.x, y: unit.y, lastMove, airborne });
      if (!airborne && this.elapsed - lastMove > .22) continue;
      const spatial = soundPosition(unit, listener);
      if (spatial.level < .04) continue;
      const level = spatial.level * (airborne ? 1 : kind === 'footsteps' ? (listener?.field ? .91 : .52) : .85);
      const group = groups.get(kind) || { kind, level: 0, pan: spatial.pan, weight: 0 };
      // 同类单位的步频或引擎转速按当前响度加权，不为每个单位单开音源。
      const speed = distance / Math.max(1, dt * (UNITS[unit.type]?.speed || 80));
      const range = kind === 'footsteps' ? .32 : airborne ? .06 : .14;
      const rate = 1 + range * Math.max(-1, Math.min(1, speed - 1));
      group.rate = ((group.rate ?? 1) * group.weight + rate * level) / (group.weight + level);
      group.pan = (group.pan * group.weight + spatial.pan * level) / (group.weight + level);
      group.weight += level; group.level = Math.min(1, Math.hypot(group.level, level)); groups.set(kind, group);
    }
    this.transitions = this.transitions.slice(-16);
    for (const id of this.positions.keys()) if (!seen.has(id)) this.positions.delete(id);
    return movementMix([...groups.values()]);
  }
}

export function movementMix(groups) {
  const sorted = [...groups].sort((a, b) => b.level - a.level), selected = [];
  // 混合部队保留一条可听见的空军和海军声部，避免被先出现的地面类别永久挤掉。
  for (const kinds of [['jet', 'rotor', 'drone'], ['ship', 'submerged']]) {
    const group = sorted.find(g => kinds.includes(g.kind) && g.level >= .12);
    if (group) selected.push(group);
  }
  for (const group of sorted) if (!selected.includes(group) && selected.length < 4) selected.push(group);
  return selected;
}
