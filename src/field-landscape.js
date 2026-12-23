// 用地图坐标生成田块，避免读档、切换画质或变焦时改变田界和林带。
const random = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

export function farmland({ map, world }) {
  if (map.future || map.industrial || (map.islands && !map.snowToSea && map.climate !== 'cold')) return [];
  const plots = [];
  for (let row = 0, top = -82; top < world.height; row++) {
    const height = 225 + random(row, 8) * 190;
    for (let col = 0, left = -160 * random(row, 12); left < world.width; col++) {
      const seed = row * 137 + col;
      const width = 275 + random(seed, 24) * 290;
      const edge = (x, y) => [x + 84 * Math.sin(y / 495) + 31 * Math.cos(x / 357), y + 80 * Math.sin(x / 524)];
      const corners = [edge(left, top), edge(left + width, top), edge(left + width, top + height), edge(left, top + height)];
      if (random(seed, 13) > .23) {
        plots.push({ corners, seed, across: random(seed, 33) > .47, tint: .38 + .62 * random(seed, 5) });
      }
      left += width;
    }
    top += height;
  }
  return plots;
}

// 复用道路贴图。灰色仍代表铺装，绿、蓝两个通道分别控制两种垄向。
export function paintFields(mask, plots) {
  mask.save();
  mask.lineJoin = 'round';
  for (const { corners, across, tint } of plots) {
    const v = Math.round(255 * tint);
    mask.fillStyle = across ? `rgb(0,${v},0)` : `rgb(0,0,${v})`;
    mask.beginPath();
    corners.forEach(([x,y], i) => i ? mask.lineTo(x,y) : mask.moveTo(x,y));
    mask.closePath();
    mask.fill();
    mask.strokeStyle = '#000';
    mask.lineWidth = 24;
    mask.stroke();
  }
  mask.restore();
}

// 田埂上的防风林留出断口，树的位置还要通过道路、资源、地形和间距检查。
export function shelterbelt(plots) {
  const points = [];
  for (const { corners, seed } of plots) {
    const side = seed % 2;
    const [x, z] = corners[side], [u, v] = corners[side + 1];
    const length = Math.hypot(u - x, v - z);
    for (let i = 0; i < length / 18; i++) {
      const t = i * 18 / length;
      if (Math.abs(t - random(seed, 53)) > .33) continue;
      points.push({ x:x + (u - x) * t + random(seed, i + 61) * 48 - 24,
        z:z + (v - z) * t + random(seed, i + 93) * 48 - 24 });
    }
  }
  return points;
}

export function paintRoad(ctx, points, width, climate) {
  const snow = climate === 'cold', dry = climate === 'dry';
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  const stroke = (size, color) => { ctx.lineWidth = size; ctx.strokeStyle = color; ctx.stroke(); };
  stroke(width + 17, snow ? '#aeb6b7' : dry ? '#9d815e' : '#786e55');
  stroke(width + 10, snow ? '#d7dad8' : '#988668');
  stroke(width + 3, snow ? '#858887' : '#454744');
  stroke(width, snow ? '#b0b3b2' : dry ? '#817363' : '#656562');
  stroke(width - 5, snow ? '#999b9b' : dry ? '#756a5e' : '#585b59');
  ctx.setLineDash([15, 23]);
  stroke(1.3, snow ? '#fffbe459' : '#eee2ba88');
  ctx.setLineDash([]);
  // 车轮沿各段道路的法向偏移，在斜坡路和纵向路上保持等宽双辙。
  for (let i = 1; i < points.length; i++) {
    const [x,y] = points[i-1], dx = points[i][0]-x, dy = points[i][1]-y;
    const length = Math.hypot(dx,dy);
    ctx.save();
    ctx.translate(x,y); ctx.rotate(Math.atan2(dy,dx));
    for (const side of [-1,1]) {
      for (const lane of [.13,.32]) {
        ctx.beginPath();
        for (let d = 0; d < length + 20; d += 20) {
          const offset = side * width * lane + 1.1 * Math.sin(d / 77 + side);
          ctx.lineTo(Math.min(length,d),offset);
        }
        stroke(width * .125, snow ? '#504f4845' : '#22222027');
        stroke(width * .067, snow ? '#413b353d' : '#28261f23');
      }
      for (let j = 0; j < length / 2; j++) {
        const d = random(j,i) * length;
        const edge = side * (width * .5 + random(j,6) * 10 - 3 + 3 * Math.sin(d / 18));
        ctx.fillStyle = (j % 3) ? (snow ? '#f6f8fb6b' : '#3f392c4f') : '#58453770';
        ctx.fillRect(d,edge,2 + random(j,9) * 7,1 + random(j,7) * 3);
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

// 在壕沟和岩脚周围铺散土，保留中心的地表纹理。战斗中的弹坑和履带仍由动态特效绘制。
export function paintExcavation(ctx, mask, lines, rocks) {
  ctx.save(); mask.save();
  function patch(x, y, radius, strength) {
    const halo = mask.createRadialGradient(x,y,0,x,y,radius);
    halo.addColorStop(0,`rgba(255,255,255,${strength})`);
    halo.addColorStop(.46,`rgba(255,255,255,${strength*.65})`);
    halo.addColorStop(1,'rgba(255,255,255,0)');
    mask.fillStyle=halo;
    mask.fillRect(x-radius,y-radius,2*radius,2*radius);
    const soil=ctx.createRadialGradient(x,y,0,x,y,radius);
    soil.addColorStop(0,'#42382de8');
    soil.addColorStop(.53,'#6f5a44b0');
    soil.addColorStop(1,'#78624200');
    ctx.fillStyle=soil;
    ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    for (let i=0;i<radius*2;i++) {
      const a=random(i,x)*6.283, r=radius*(.24+random(i,y)*.72);
      ctx.fillStyle=i%3===0?'#bcaa8c91':'#251f18ab';
      ctx.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r,1.4+random(i,11)*2,2);
    }
  }
  for (const path of lines) for (let i=0;i<path.length;i+=2) {
    const [x,y]=path[i];
    patch(x+random(x,25)*16-8,y+random(y,23)*14-7,30+random(x,y)*27,.66);
  }
  for (const {x1,x2,y1,y2} of rocks) {
    for (const x of [x1+17,x2-17]) for (const y of [y1+17,y2-17]) patch(x,y,52,.81);
  }
  mask.restore(); ctx.restore();
}
