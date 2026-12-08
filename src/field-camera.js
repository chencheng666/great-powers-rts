// 现场镜头只跟随本方已上场的单位。运输中的乘员由载具模型统一表现。
export function canFollow(unit) {
  return unit?.kind === 'unit' && unit.owner === 0 && unit.hp > 0 && !unit.embarkedIn &&
    !unit.stowed && Number.isFinite(unit.x) && Number.isFinite(unit.y);
}

export function fieldSubject(game, center, current) {
  const units = game.units.filter(canFollow);
  if (!units.length) return null;
  if (current !== undefined) {
    const index = units.findIndex(unit => unit.id === current);
    return units[(index + 1) % units.length];
  }
  const selected = game.selected.map(id => game.getEntity(id)).find(canFollow);
  return selected || units.reduce((nearest, unit) =>
    Math.hypot(unit.x-center.x, unit.y-center.y) < Math.hypot(nearest.x-center.x, nearest.y-center.y) ? unit : nearest);
}

export function fieldDistance(tags) {
  if (tags.includes('ship')) return 355;
  if (tags.includes('air')) return 245;
  return tags.includes('infantry') ? 100 : 175;
}

// 逐段检查地形遮挡，越过山脊时抬高机位，地面上的单位仍位于画面中央。
export function fieldEye(x, y, height, azimuth, distance, elevationAt) {
  const dx = Math.sin(azimuth)*distance, dy = Math.cos(azimuth)*distance;
  let rise = distance*.57;
  for (let i=1; i<=8; i++) {
    const t = i/8;
    rise = Math.max(rise, (elevationAt(x+dx*t,y+dy*t)+4-height)/t);
  }
  return {x:x+dx, y:height+rise, z:y+dy};
}
