// 每次规划只还原实际改过的障碍格。搜索节点第一次进入本轮 A* 时再清理上轮标记。
import PF from 'pathfinding';

export class NavigationGrid extends PF.Grid {
  constructor(cols, rows) {
    super(cols, rows);
    this.obstacles = [];
    this.searchVersion = 0;
    this.footprints = new WeakMap();
  }

  restoreObstacles() {
    for (const node of this.obstacles) {
      node.walkable = node.previousWalkable;
      node.previousWalkable = undefined;
    }
    this.obstacles.length = 0;
  }

  setTemporary(x, y, walkable) {
    const node = this.nodes[y][x];
    if (node.walkable === walkable) return;
    if (node.previousWalkable === undefined) {
      node.previousWalkable = node.walkable;
      this.obstacles.push(node);
    }
    node.walkable = walkable;
  }

  // 格子与地形半径按网格隔离。只缓存几何覆盖范围，是否可见及是否存活由每次寻路重新判定。
  blockBuilding(building, cell, radius) {
    let entry = this.footprints.get(building);
    const { x, y } = building;
    if (!entry || entry.x !== x || entry.y !== y || entry.radius !== radius || entry.cell !== cell) {
      const cells = [];
      const lastX = Math.min(this.width - 1, Math.floor((x + radius) / cell));
      const lastY = Math.min(this.height - 1, Math.floor((y + radius) / cell));
      for (let cy = Math.max(0, Math.floor((y - radius) / cell)); cy <= lastY; cy++) {
        for (let cx = Math.max(0, Math.floor((x - radius) / cell)); cx <= lastX; cx++) {
          if (Math.hypot((cx + .5) * cell - x, (cy + .5) * cell - y) < radius) cells.push(cx, cy);
        }
      }
      entry = { x, y, cell, radius, cells };
      this.footprints.set(building, entry);
    }
    const cells = entry.cells;
    for (let i = 0; i < cells.length; i += 2) this.setTemporary(cells[i], cells[i + 1], false);
  }

  prepareNode(node) {
    if (node.searchVersion !== this.searchVersion) {
      node.searchVersion = this.searchVersion;
      node.opened = node.closed = false;
      node.h = 0;
      node.parent = null;
    }
    return node;
  }

  getNodeAt(x, y) {
    return this.prepareNode(this.nodes[y][x]);
  }

  getNeighbors(node, movement) {
    const neighbors = super.getNeighbors(node, movement);
    for (const neighbor of neighbors) this.prepareNode(neighbor);
    return neighbors;
  }

  search(finder, sx, sy, ex, ey) {
    this.searchVersion++;
    return finder.findPath(sx, sy, ex, ey, this);
  }
}
