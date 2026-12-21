const CELL = 96;
const key = (x, y) => `${x}:${y}`;

export class TreeContactGrid {
  constructor(points) {
    this.cells = new Map();
    for (const point of points) {
      const cell = key(Math.floor(point.x / CELL), Math.floor(point.z / CELL));
      if (!this.cells.has(cell)) this.cells.set(cell, []);
      this.cells.get(cell).push(point);
    }
  }

  cross(from, to, radius, time, visible) {
    const dx = to.x - from.x, dy = to.y - from.y, length2 = dx * dx + dy * dy;
    if (length2 < 1 || length2 > 96 ** 2) return [];
    const hit = [];
    for (let y = Math.floor((Math.min(from.y, to.y) - radius - 7) / CELL); y <= Math.floor((Math.max(from.y, to.y) + radius + 7) / CELL); y++) {
      for (let x = Math.floor((Math.min(from.x, to.x) - radius - 7) / CELL); x <= Math.floor((Math.max(from.x, to.x) + radius + 7) / CELL); x++) {
        for (const tree of this.cells.get(key(x, y)) || []) {
          if (tree.cleared || tree.fallenAt !== undefined) continue;
          const t = Math.max(0, Math.min(1, ((tree.x - from.x) * dx + (tree.z - from.y) * dy) / length2));
          if (Math.hypot(tree.x - from.x - t * dx, tree.z - from.y - t * dy) > radius + 7 || !visible(tree.x, tree.z)) continue;
          tree.fallenAt = time;
          tree.fallHeading = Math.atan2(dy, dx);
          hit.push(tree);
        }
      }
    }
    return hit;
  }
}

export function trailSamples(entry, end, spacing) {
  const start = entry.terrainPosition;
  entry.terrainPosition = end;
  if (!start) return [];
  const dx = end.x - start.x, dy = end.y - start.y, length = Math.hypot(dx, dy);
  if (length > 96 || end.time - start.time > .6) { entry.stepRemainder = 0; return []; }
  if (length < .01) return [];
  const heading = Math.atan2(dy, dx), result = [];
  const carry = entry.stepRemainder || 0;
  for (let d = spacing - carry; d <= length; d += spacing) {
    entry.stepSide = -(entry.stepSide || 1);
    result.push({ x: start.x + dx * d / length - Math.sin(heading) * entry.stepSide * 2.2,
      y: start.y + dy * d / length + Math.cos(heading) * entry.stepSide * 2.2, heading, start: end.time });
  }
  entry.stepRemainder = (carry + length) % spacing;
  return result;
}

// 与渲染平面的三角剖分一致。缓坡上直接插值脚下三角面，桥面单独取实际铺装高度。
export function groundContact(geometry, decks, x, z) {
  for (const deck of decks) {
    if (x >= deck.x1 && x <= deck.x2 && z >= deck.y1 && z <= deck.y2) return deck.top;
  }
  const { width, height, widthSegments: cols, heightSegments: rows } = geometry.parameters;
  const gx = Math.max(0, Math.min(cols, x * cols / width)), gz = Math.max(0, Math.min(rows, z * rows / height));
  const col = Math.min(cols - 1, Math.floor(gx)), row = Math.min(rows - 1, Math.floor(gz));
  const dx = gx - col, dz = gz - row;
  const i = row * (cols + 1) + col, positions = geometry.attributes.position;
  const b = positions.getY(i + cols + 1), d = positions.getY(i + 1);
  if (dx + dz <= 1) return (1 - dx - dz) * positions.getY(i) + dx * d + dz * b;
  return (dx + dz - 1) * positions.getY(i + cols + 2) + (1 - dz) * d + (1 - dx) * b;
}

// 建图时只整平物资底座下的格点，用缓坡接回山体。沿海、断崖和水下网格保持原样。
// 返回受影响的三角网格查询，选点、视野和人物共用同一片地表。
export function gradeResourceSites(geometry, sites) {
  if (!sites?.length) return null;
  const { width, height, widthSegments: cols, heightSegments: rows } = geometry.parameters;
  const dx = width / cols, dz = height / rows;
  const mask = new Uint8Array(cols * rows);
  const positions = geometry.attributes.position;
  let changed = false;
  for (const site of sites) {
    const x0 = Math.max(0, Math.floor((site.x - 30) / dx)), x1 = Math.min(cols, Math.ceil((site.x + 30) / dx));
    const z0 = Math.max(0, Math.floor((site.y - 25) / dz)), z1 = Math.min(rows, Math.ceil((site.y + 25) / dz));
    let low = Infinity, high = -Infinity;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const h = positions.getY(z * (cols + 1) + x);
      low = Math.min(low, h); high = Math.max(high, h);
    }
    if (low < 0 || high - low < .4 || high - low > 95) continue;
    const level = groundContact(geometry, [], site.x, site.y);
    const blend = Math.max(65, high - low);
    const padX = Math.ceil(blend / dx), padZ = Math.ceil(blend / dz);
    for (let z = Math.max(0,z0-padZ); z <= Math.min(rows,z1+padZ); z++) {
      for (let x = Math.max(0,x0-padX); x <= Math.min(cols,x1+padX); x++) {
        const i = z * (cols + 1) + x, h = positions.getY(i);
        const t = Math.hypot(dx * Math.max(0,x0-x,x-x1), dz * Math.max(0,z0-z,z-z1)) / blend;
        if (t >= 1 || h < 0) continue;
        positions.setY(i, level + (h - level) * t * t * (3 - 2 * t));
        for (let j = Math.max(0,z-1); j <= Math.min(rows-1,z); j++)
          for (let k = Math.max(0,x-1); k <= Math.min(cols-1,x); k++) mask[j*cols+k] = 1;
        changed = true;
      }
    }
  }
  return changed ? (x,z) => mask[Math.floor(z/dz) * cols + Math.floor(x/dx)] === 1 : null;
}
