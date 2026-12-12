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
export function fieldEye(x, y, height, azimuth, distance, elevationAt, slope = .57) {
  const dx = Math.sin(azimuth)*distance, dy = Math.cos(azimuth)*distance;
  let rise = distance*slope;
  for (let i=1; i<=8; i++) {
    const t = i/8;
    rise = Math.max(rise, (elevationAt(x+dx*t,y+dy*t)+4-height)/t);
  }
  return {x:x+dx, y:height+rise, z:y+dy};
}

// 沿最短方向缓动，越过 ±π 时保持同向转动。时间以模拟秒计，暂停时固定机位。
export function followHeading(current, heading, elapsed) {
  const desired = -Math.PI / 2 - heading + .36;
  const delta = Math.atan2(Math.sin(desired - current), Math.cos(desired - current));
  const dt = Math.max(0, Math.min(.1, elapsed));
  return current + Math.sign(delta) * Math.min(dt * 1.35, Math.abs(delta) * (1 - Math.exp(-dt * 3.6)));
}
