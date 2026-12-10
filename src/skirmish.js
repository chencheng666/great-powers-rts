// 保留出生点编号，空席不会生成基地。港口、空运路线与存档沿用同一编号。
export const SKIRMISH_LAYOUTS = {
  duel: '1 个电脑', four: '3 个电脑混战', ffa6: '5 个电脑混战', teams: '3 对 3 · 两个电脑队友'
};
export function skirmishSeats(mapId, layout) {
  if (layout === 'duel') return [0, 3];
  if (layout === 'four') return mapId === 'snowtosea' ? [0, 2, 4, 5] : [0, 2, 3, 5];
  return [0, 1, 2, 3, 4, 5];
}
export function alliedSeats(mapId, layout, a, b) {
  if (a == null || b == null) return false;
  if (a === b) return true;
  if (layout !== 'teams') return false;
  const onHomeTeam = side => side === 0 || side === 1 || side === (mapId === 'snowtosea' ? 4 : 5);
  return onHomeTeam(a) === onHomeTeam(b);
}

// 单位底盘继续驱动寻路与补给，装备编号在排队、运输、卸货和读档之间传递。
export function queueEquipment(game, building, type, origin) {
  if (game.sharedArsenal) {
    building.equipmentQueue ??= building.queue.map(() => null);
    building.equipmentQueue.push(type + '/' + origin);
  }
  building.queue.push(type);
}
export function startProduction(building) {
  const type = building.queue.shift(), equipmentId = building.equipmentQueue?.shift();
  return { type, progress: 0, paid: 0, ...(equipmentId ? { equipmentId } : {}) };
}
