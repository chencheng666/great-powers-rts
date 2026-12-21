const overlaps = (x, y, width, height, b) => x < b.x + b.width + 3 && x + width + 3 > b.x && y < b.y + b.height + 3 && y + height + 3 > b.y;

// 同尺寸条共享位移顺序，不把单位、屏幕位置或对局对象带进缓存。
const offsets = new Map();
function healthOffsets(width, height) {
  const key = width + ':' + height;
  if (offsets.has(key)) return offsets.get(key);
  const candidates = [];
  for (let row = 0; row <= 8; row++) for (const col of [0, -1, 1]) {
    const dx = col * (width + 6), dy = -row * (height + 4);
    candidates.push({ dx, dy, cost: Math.abs(dx) + Math.abs(dy) * 1.1 });
    if (row && row <= 3) candidates.push({ dx, dy: -dy, cost: Math.abs(dx) + Math.abs(dy) * 1.4 });
  }
  candidates.sort((a, b) => a.cost - b.cost);
  if (offsets.size >= 64) offsets.delete(offsets.keys().next().value);
  offsets.set(key, candidates);
  return candidates;
}

export function layoutHealthBars(bars, viewport, obstacles = [], limit = Infinity) {
  const occupied = [...obstacles], result = [];
  for (const bar of [...bars].sort((a, b) => b.priority - a.priority || a.anchorY - b.anchorY || a.id - b.id)) {
    if (result.length >= limit) break;
    const { width, height, anchorX, anchorY, maxOffset } = bar;
    search: for (const { dx, dy, cost } of healthOffsets(width, height)) {
      const x = Math.round(anchorX - width / 2 + dx), y = Math.round(anchorY - height + dy);
      if (maxOffset !== undefined && Math.abs(x + width / 2 - anchorX) + Math.abs(y + height - anchorY) > maxOffset) continue;
      if (!(x >= 4 && y >= 4 && x + width <= viewport.width - 4 && y + height <= viewport.height - 4)) continue;
      for (const other of occupied) if (overlaps(x, y, width, height, other)) continue search;
      const rect = { ...bar, x, y, cost };
      occupied.push(rect); result.push(rect);
      break;
    }
  }
  return result;
}
