import { UNITS } from './data.js';

// 正方向指向外海，横向沿岸展开；中间留出独立货运通道。
export function caiBerthLayout(harbor) {
  const count = harbor.berthCount;
  return Array.from({length: count}, (_, slot) => {
    const row = slot - (count - 1) / 2;
    const across = row * 175 + Math.sign(row || 1) * 75;
    return {slot, across, pierAcross: across + 65};
  });
}

export function harborPoint(home, angle, depth, across) {
  return {x: home.x + Math.cos(angle)*depth - Math.sin(angle)*across,
    y: home.y + Math.sin(angle)*depth + Math.cos(angle)*across};
}

export function caiServiceBerth(game, unit, home, harbor, peers, radius) {
  const berths = caiBerthLayout(harbor);
  const claimed = new Set();
  const queue = [];
  for (const ship of peers) {
    const slot = ship.order.berthSlot;
    if (Number.isInteger(slot) && berths[slot] && !claimed.has(slot)) claimed.add(slot);
    else queue.push(ship);
  }
  // 船取消整备后仍可能停在原处，船体离开再把该位置派给下一艘。
  if (queue.length) {
    for (const ship of game.activeUnits(home.owner)) {
      if (peers.includes(ship) || !UNITS[ship.type].tags.includes('ship')) continue;
      const occupied = berths.find(b => {
        const p = harborPoint(home,harbor.angle,245,b.across);
        return Math.hypot(ship.x-p.x,ship.y-p.y) <= 34;
      });
      if (occupied) claimed.add(occupied.slot);
    }
  }
  const free = berths.filter(b => !claimed.has(b.slot));
  for (const [index, ship] of queue.entries()) {
    if (free[index]) ship.order.berthSlot = free[index].slot;
    else delete ship.order.berthSlot;
  }
  const berth = berths[unit.order?.berthSlot];
  const waiting = !berth;
  const point = berth ? harborPoint(home, harbor.angle, 245, berth.across)
    : harborPoint(home, harbor.angle, 415, (Math.max(0, queue.indexOf(unit) - free.length) + 1) * -175);
  return {...game.navalGoal(point.x, point.y, radius + 10), waiting, angle: harbor.angle, slot: berth?.slot};
}

// 进港预约只对己方可见；靠泊状态取自玩家实际看见的船位。
export function caiBerthStates(game, home, positions) {
  const states = positions.map(() => '空闲');
  for (const ship of game.activeUnits(home.owner)) {
    if (ship.owner !== 0 && !game.canSeeEntity(0, ship)) continue;
    const slot = ship.order?.homeId === home.id && ship.order.type === 'rearm' ? ship.order.berthSlot : undefined;
    if (home.owner === 0 && Number.isInteger(slot) && states[slot] === '空闲') states[slot] = '进港';
    if (ship.embarkedIn || !UNITS[ship.type]?.tags.includes('ship')) continue;
    const occupied = positions.findIndex(p => Math.hypot(ship.x-p.x, ship.y-p.y) <= 34);
    if (occupied !== -1) states[occupied] = '靠泊';
  }
  return states;
}

// 先沿本船一侧退出堤头，再在开阔水域对正泊位，最后一段沿突堤驶入。
export function caiApproachPoint(unit, berth, home) {
  if (unit.order.alignedBerth === berth.slot) return null;
  const cos = Math.cos(berth.angle), sin = Math.sin(berth.angle);
  const across = -(unit.x-berth.x)*sin + (unit.y-berth.y)*cos;
  const depth = (unit.x-home.x)*cos + (unit.y-home.y)*sin;
  if (Math.abs(across) <= 25 && depth >= 170) {
    unit.order.alignedBerth = berth.slot;
    return null;
  }
  const outer = 440;
  if (depth < outer-35 && Math.abs(across) > 25) {
    return {x:unit.x+(outer-depth)*cos, y:unit.y+(outer-depth)*sin};
  }
  return {x:berth.x+(outer-245)*cos, y:berth.y+(outer-245)*sin};
}
