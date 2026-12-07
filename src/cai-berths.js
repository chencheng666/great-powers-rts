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
