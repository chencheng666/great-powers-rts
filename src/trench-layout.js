// 模拟、渲染和联机都读取相同的道路与预设壕线，不引入图形依赖。
export function baseRoads(game) {
    const cy = game.world.height / 2, routes = [];
    const road = (points,width) => routes.push({points,width});
    if (!game.map.future && !game.map.islands && !game.map.roads) road([[-20, cy], [520, cy], [game.world.width - 520, cy], [game.world.width + 20, cy]], 54);
    if (game.mapId === 'ocean') for (const bridge of game.map.bridges) {
      const y = (bridge.y1 + bridge.y2) / 2;
      road([[410, cy], [850, y], [game.world.width - 850, y], [game.world.width - 410, cy]], 36);
    } else if (game.map.strategic) {
      for(const y of [1280,2880])road([[410,cy],[1700,y],[game.world.width-1700,y],[game.world.width-410,cy]],36);
      road([[2440,480],[2440,3680]],28);road([[3960,480],[3960,3680]],28);
    } else if (game.mapId === 'frontier') {
      for (const offset of [-1, 1]) road([[410, cy], [880, cy + offset * 380], [2240, cy + offset * 620], [3600, cy + offset * 380], [4070, cy]], 32);
      road([[2240, 100], [2240, game.world.height - 100]], 24);
    }
    return routes;
}

export function pavedRoutes(game) {
  return [...baseRoads(game), ...(game.map.roads || []).map(points=>({points,width:game.map.climate==='cold'?42:38}))];
}

export function onPavement(routes,x,z,radius) {
  for(const {points:road, width} of routes) for(let i=1;i<road.length;i++){
    const [ax,az]=road[i-1], [bx,bz]=road[i], dx=bx-ax, dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
    if((x-ax-t*dx)**2+(z-az-t*dz)**2<(width/2+radius)**2) return true;
  }
  return false;
}

// 只在规则已有的掩体内挖折线壕。按短段裁开道路、桥面和设施的缺口，保留步兵出入口。
export function trenchLines(game, routes) {
  const { map } = game;
  if (map.future || !map.cover?.length) return [];
  const sites = [...game.buildings, ...game.oil, ...game.beacons, ...game.ore, ...(game.resourceSites || [])];
  const lines = [];
  for (const { x1, x2, y1, y2 } of map.cover) {
    const w = x2-x1, h = y2-y1;
    if (Math.min(w,h) < 92) continue;
    const sign = (x1+x2) < game.world.width ? 1 : -1;
    const xy = (u,v) => [(x1+x2)/2 + sign * (u-.5) * (w-34), y1+17+v*(h-34)];
    const flip = Math.sin(x1*11 + y1*5) > 0;
    const bends = w < 160
      ? (flip ? [[.53,0],[.53,.4],[.24,.62],[.34,1]] : [[.35,0],[.69,.23],[.64,.69],[.45,1]])
      : [[.48,0],[.48,.19],[.69,.29],[.69,.52],[.38,.65],[.38,.86],[.59,1]];
    const paths = [bends];
    if (w >= 160) paths.push([[.69,.52],[.46,.47],[.29,.56],[.04,.56]]);
    if (w >= 300) paths.push([[.48,.19],[.28,.23],[.18,.12],[0,.12]],[[.38,.86],[.61,.82],[.78,.9],[1,.9]]);
    for (const path of paths) {
      let line = [];
      const flush = () => {
        if (line.length > 1) lines.push(line);
        line = [];
      };
      for (let i=1; i<path.length; i++) {
        const [x,z] = xy(...path[i-1]), [ex,ez] = xy(...path[i]);
        const n = Math.max(1,Math.round(Math.hypot(ex-x,ez-z)/14));
        for (let k=0; k<n; k++) {
          const at = t => [x+(ex-x)*t/n, z+(ez-z)*t/n];
          const [cx,cz] = at(k+.5);
          const radius = 15 + Math.hypot(ex-x,ez-z)/(2*n);
          if (onPavement(routes,cx,cz,radius) || game.isGroundBlocked(cx,cz,radius) ||
            sites.some(p=>Math.hypot(p.x-cx,p.y-cz)<(p.size || 44)*.63+radius)) {
            flush();
            continue;
          }
          if (!line.length) line.push(at(k));
          line.push(at(k+1));
        }
      }
      flush();
    }
  }
  return lines;
}
