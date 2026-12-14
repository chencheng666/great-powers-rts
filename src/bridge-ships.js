import { hullOutline } from './naval-presentation.js';
import { teamVisual } from './team-visuals.js';
import { layoutHealthBars } from './health-layout.js';

// 复用舰体建模的曲线，按实机模型包围盒缩放。投影平面与舰船选择圈同高。
const outline = hullOutline(0, 1, 1).getPoints(4).slice(0, -1);
const waterline = 3;
const cross = (a, b, p) => (b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x);

// 沿镜头视线将桥板上下沿投到水面。斜视高桥时，被遮住的船可能已驶出地图上的桥区。
function deckShadow(deck, camera) {
  const { x1, x2, y1, y2, bottom, top } = deck;
  const { position, isPerspectiveCamera } = camera;
  const axis = camera.matrixWorld.elements;
  if (isPerspectiveCamera ? position.y <= bottom : axis[9] <= 0) return null;
  const points = [];
  for (const h of [bottom, top]) {
    const height = isPerspectiveCamera ? Math.min(h, position.y - .01) : h;
    const scale = (height - waterline) / (isPerspectiveCamera ? position.y - height : axis[9]);
    for (const x of [x1, x2]) for (const y of [y1, y2]) points.push({
      x: x + scale * (isPerspectiveCamera ? x - position.x : -axis[8]),
      y: y + scale * (isPerspectiveCamera ? y - position.z : -axis[10])
    });
  }
  // 两个矩形的凸包包含了桥板侧面，转动镜头时不必逐船对桥梁几何做射线检测。
  function half(vertices) {
    const result = [];
    for (const p of vertices) {
      while (result.length > 1 && cross(result.at(-2), result.at(-1), p) <= 0) result.pop();
      result.push(p);
    }
    result.pop();
    return result;
  }
  points.sort((a,b) => a.x - b.x || a.y - b.y);
  const polygon = [...half(points), ...half([...points].reverse())];
  return { polygon, left: points[0].x, right: points.at(-1).x,
    top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) };
}

// 逐边裁剪，露出桥面的部分继续显示原模型，也不会扩大点选范围。
function clippedHull({entity, heading, hull}, shadow) {
  const { stern, bow, beam } = hull, cos = Math.cos(heading), sin = Math.sin(heading);
  let points = outline.map(p => {
    const along = p.x * (stern + bow) - stern, side = p.y * beam;
    return { x: entity.x + along*cos - side*sin, y: entity.y + along*sin + side*cos };
  });
  let a = shadow.at(-1);
  for (const b of shadow) {
    const result = [];
    let previous = points.at(-1), d0 = cross(a, b, previous);
    for (const p of points) {
      const d1 = cross(a, b, p);
      if ((d1 >= 0) !== (d0 >= 0)) {
        const t = d0 / (d0 - d1);
        result.push({ x: previous.x + t*(p.x-previous.x), y: previous.y + t*(p.y-previous.y) });
      }
      if (d1 >= 0) result.push(p);
      previous = p; d0 = d1;
    }
    if (result.length < 3) return [];
    points = result; a = b;
  }
  return points;
}

function visibleShip(view, entry) {
  const { entity, model, submergedMaterials } = entry;
  const surface = submergedMaterials?.[0];
  return model.visible && entity.hp > 0 && !entity.embarkedIn && !entity.stowed &&
    (!surface || surface.mesh.material !== surface.hidden) && view.game.canSeeEntity(0, entity);
}

function contains(polygon, point) {
  return polygon.every((p,i) => cross(polygon.at(i-1), p, point) >= -1e-5);
}

export function bridgeShipMarkers(view) {
  if (!view.bridgeDecks.length || view.field?.chase) return [];
  const shadows = view.bridgeDecks.filter(deck => deck.mesh.visible).map(deck => deckShadow(deck, view.viewCamera)).filter(Boolean);
  if (!shadows.length) return [];
  const markers = [];
  for (const entry of view.entities.values()) {
    const { entity, hull, model } = entry;
    if (!hull || !model.visible) continue;
    const radius = Math.max(hull.bow, hull.stern) + hull.beam / 2;
    for (const shadow of shadows) {
      if (entity.x < shadow.left-radius || entity.x > shadow.right+radius ||
          entity.y < shadow.top-radius || entity.y > shadow.bottom+radius || !visibleShip(view, entry)) continue;
      const polygon = clippedHull(entry, shadow.polygon).map(p => view.worldToScreen(p.x, p.y, waterline));
      const { width, height } = view.viewport;
      if (!polygon.length || polygon.some(p => p.x === -1e6) || polygon.every(p => p.x < 0) ||
          polygon.every(p => p.x > width) || polygon.every(p => p.y < 0) || polygon.every(p => p.y > height)) continue;
      // 船尖刚碰到边界时多边形可能退化为一个点，不能把整屏都当成命中区域。
      const area = polygon.reduce((sum, p, i) => sum + cross(polygon[0], polygon.at(i-1), p), 0);
      if (!(area > 2)) continue;
      const center = contains(shadow.polygon, entity) ? view.worldToScreen(entity.x, entity.y, waterline) : null;
      markers.push({ entry, polygon, center, color: teamVisual(entity.owner, 0, view.game).color,
        highlighted: view.game.selected.includes(entity.id) || view.hoveredId === entity.id });
    }
  }
  return markers;
}

export function drawBridgeShips(view, obstacles) {
  const ctx = view.overlay, badges = [];
  for (const marker of view.bridgeShips) {
    const { entry, polygon, color, highlighted, center } = marker;
    ctx.save();
    ctx.beginPath();
    for (const [i,p] of polygon.entries()) i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = color + (highlighted ? '70' : '42'); ctx.fill();
    ctx.strokeStyle = '#081b28ce'; ctx.lineWidth = highlighted ? 4 : 3; ctx.stroke();
    ctx.strokeStyle = highlighted ? '#eafaff' : color; ctx.lineWidth = highlighted ? 2 : 1.5;
    if (!highlighted) ctx.setLineDash([5, 2]);
    ctx.stroke(); ctx.restore();
    if (center) badges.push({ marker, id: entry.entity.id, priority: highlighted ? 2 : 1,
      anchorX: center.x, anchorY: center.y + 30, width: 38, height: 18, maxOffset: 48 });
  }
  // 与血条和操作栏错位，桥面上有其他单位时可点标签单独选船。
  for (const { marker, x, y, width, height } of layoutHealthBars(badges, view.viewport, obstacles)) {
    const { center, color, highlighted } = marker;
    marker.badge = { x, y, width, height };
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(center.x, center.y); ctx.lineTo(x+width/2,y+height/2); ctx.stroke();
    ctx.fillStyle = highlighted ? color : '#09202af5';
    ctx.beginPath(); ctx.roundRect(x,y,width,height,5); ctx.fill(); ctx.stroke();
    ctx.font = '600 11px "Noto Sans SC",sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = highlighted ? '#07161f' : color; ctx.fillText('桥下',x+width/2,y+13);
    ctx.restore();
  }
}

export function pickBridgeShip(view, x, y, direct) {
  if (!view.bridgeShips?.length || view.field?.chase) return direct;
  if (direct && view.entities.get(direct.id)?.hull && !view.game.canSeeEntity(0, direct)) direct = null;
  let result = direct;
  for (const { entry, polygon, badge } of view.bridgeShips) {
    if (badge && x >= badge.x && x <= badge.x + badge.width && y >= badge.y && y <= badge.y + badge.height &&
        visibleShip(view, entry)) return entry.entity;
    if (!result && contains(polygon, {x,y}) && visibleShip(view, entry)) result = entry.entity;
  }
  return result;
}
