// 每次规划只还原实际改过的障碍格。搜索节点第一次进入本轮 A* 时再清理上轮标记。
import PF from 'pathfinding';

export class NavigationGrid extends PF.Grid {
  constructor(cols, rows) {
    super(cols, rows);
    this.obstacles = [];
    this.searchVersion = 0;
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
