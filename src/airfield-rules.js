import { UNITS } from './data.js';

export const AIRFIELD_LAYOUT = Object.freeze({ runwayHalfLength: 12.6, runwayZ: 2.1, runwayHalfWidth: 1.2, apronHalfWidth: 7.2, apronEnd: 13.6, cargoLaneX: 9.8, cargoStopZ: 8.7, pavementTop: .06 });
export function onAirfieldPavement(x, z) {
  return Math.abs(x) <= AIRFIELD_LAYOUT.runwayHalfLength && Math.abs(z - AIRFIELD_LAYOUT.runwayZ) <= AIRFIELD_LAYOUT.runwayHalfWidth
    || Math.abs(x) <= AIRFIELD_LAYOUT.apronHalfWidth && z >= 3.25 && z <= AIRFIELD_LAYOUT.apronEnd
    || Math.abs(x) >= 7.1 && Math.abs(x) <= 12.5 && z >= 2.1 && z <= 11.3
    || Math.abs(x) <= 4.7 && z >= -4.5 && z <= 1.1;
}

export function runwayAircraft(type, future = false) {
  const tags = UNITS[type]?.tags || [];
  return !future && tags.includes('jet') && !tags.includes('logistics') && type !== 'airlift';
}

export function airfieldApron(home) {
  return { x: home.x, y: home.y + home.size / 7.2 * AIRFIELD_LAYOUT.runwayZ };
}

export function airfieldDeparture(home, type) {
  const side = home.owner ? -1 : 1, scale = home.size / 7.2;
  return { x: home.x - side * scale * 5.2, y: airfieldApron(home).y, side,
    angle: side > 0 ? 0 : Math.PI, forwardX: side, forwardY: 0, distance: scale * 11 };
}

export const AIRFIELD_SLOTS = 6;
export function airfieldRunwayAvailable(game, unit, home) {
  const peers = game.units.filter(other => other.hp > 0 && !other.embarkedIn && other.owner === unit.owner);
  if (peers.some(other => other !== unit && (other.deployment?.buildingId === home.id ||
    other.reinforcement?.cargo?.airfieldId === home.id && other.reinforcement.cargo.stage !== 'approach'))) return false;
  // 已进入跑道的飞机先完成滑行；尚未进场时，出场优先，再按机号排队。
  const operations = peers.filter(other => other.airfieldOps?.homeId === home.id && other.airfieldOps.phase !== 'parked');
  const priority = other => {
    if(game.commandVersion!==1)return ['taxiIn','taxiOut'].includes(other.airfieldOps.phase)?0:1;
    const phase=other.airfieldOps.phase,parking=airfieldParking(home,other.airfieldOps.slot);
    if(phase==='taxiIn'||phase==='taxiOut'&&Math.hypot(other.x-parking.x,other.y-parking.y)>35)return 0;
    if(phase==='approach'&&other.fuel<40&&Math.hypot(other.x-home.x,other.y-home.y)<700)return 1;
    return phase==='taxiOut'?2:3;
  };
  operations.sort((a, b) => priority(a) - priority(b) || a.id - b.id);
  return !operations.length || operations[0] === unit;
}

export function airfieldHoldingPoint(game, unit, home) {
  const angle = game.time * .28 + unit.id * 2.4;
  return { x: Math.max(60, Math.min(game.world.width - 60, home.x - 320 + Math.cos(angle) * 150)),
    y: Math.max(60, Math.min(game.world.height - 60, home.y - 300 + Math.sin(angle) * 150)) };
}
export function airfieldParking(home, slot) {
  const apron = airfieldApron(home), row = Math.floor(slot / 3), column = slot % 3;
  return { x: apron.x + (column - 1) * 100, y: apron.y + 88 + row * 95,
    angle: home.owner ? -Math.PI * 3 / 4 : Math.PI / 4 };
}
// 地面引导线和实际滑行共用折点，后排从前排机位之间通过。
export function airfieldTaxiRoute(home, slot) {
  const apron = airfieldApron(home), parking = airfieldParking(home, slot);
  const laneX = slot >= 3 ? parking.x + (slot % 3 === 2 ? -50 : 50) : parking.x;
  return [{ x: laneX, y: apron.y }, { x: laneX, y: parking.y }, parking];
}

export function taxiAirfield(game, unit, home, dt, outbound) {
  const ops = unit.airfieldOps, route = airfieldTaxiRoute(home, ops.slot);
  if (outbound) route.reverse(), route.shift();
  if (ops.taxiOutbound !== outbound) { ops.taxiStep = 0; ops.taxiOutbound = outbound; }
  const target = route[ops.taxiStep ?? 0];
  if (!target) return true;
  const dx = target.x - unit.x, dy = target.y - unit.y, distance = Math.hypot(dx, dy);
  if (distance > .01) {
    const ratio = Math.min(1, 55 * dt / distance);
    unit.angle = Math.atan2(dy, dx);
    unit.x += ratio * dx; unit.y += ratio * dy; unit.lastMovedAt = game.time;
    if (ratio < 1) return false;
  }
  ops.taxiStep = (ops.taxiStep ?? 0) + 1;
  return ops.taxiStep >= route.length;
}

export function allocateAirfieldSlot(game, unit, home) {
  const used = new Set(game.units.filter(other => other !== unit && other.hp > 0 && other.airfieldOps?.homeId === home.id).map(other => other.airfieldOps.slot));
  for (let slot = 0; slot < AIRFIELD_SLOTS; slot++) {
    const p = airfieldParking(home, slot);
    if (!used.has(slot) && p.x >= 50 && p.y >= 50 && p.x <= game.world.width - 50 && p.y <= game.world.height - 50) return slot;
  }
  return null;
}
