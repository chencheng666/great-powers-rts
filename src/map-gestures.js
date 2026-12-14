// 左键默认框选，中键、右键和显式拖图模式平移镜头。
export function shouldPanMap({button,alt=false,shift=false,panMode=false,targeting=false}) {
  return button===1||button===2||button===0&&!targeting&&(alt||panMode&&!shift);
}
// 拖图模式中的左键轻点仍可选人；只有真正拖动、中键和 Alt 手势消耗点击。
export function panConsumesClick(pan) {
  return pan.moved || pan.button === 1 || pan.alt === true;
}
export function touchTransform(previous,center,previousDistance,distance) {
  return {dx:previous?previous.x-center.x:0,dy:previous?previous.y-center.y:0,scale:previousDistance>4?Math.max(.5,Math.min(2,distance/previousDistance)):1};
}
// 定位建筑或指令时，手指拖动用于预览落点，不能同时把镜头拖走。
export function touchDragMode({ targeting = false, panning = false, distance = 0 } = {}) {
  return targeting ? 'target' : panning || distance > 8 ? 'pan' : 'tap';
}

// 边缘按画布 CSS 像素计算，贴边留 3 像素全速区，避免鼠标微小抖动改变速度。
function edgePressure(value, size) {
  const edge = Math.min(32, size / 4);
  const distance = Math.min(value, size - value);
  if (distance >= edge) return 0;
  const t = Math.min(1, (edge - distance) / Math.max(1, edge - 3));
  return (value < size / 2 ? -1 : 1) * t * t * (3 - 2 * t);
}

export class EdgeScroll {
  constructor() { this.reset(); }

  reset() {
    this.point = null;
    this.vx = this.vy = 0;
  }

  get moving() { return this.vx !== 0 || this.vy !== 0; }

  move(event, point) {
    if (event.pointerType !== 'mouse' || event.buttons) this.reset();
    else this.point = point;
  }

  step({width, height}, dt) {
    if (!this.point || dt <= 0) return null;
    const {x, y} = this.point;
    if (x < 0 || x >= width || y < 0 || y >= height) {
      this.reset();
      return null;
    }
    const px = edgePressure(x, width), py = edgePressure(y, height);
    const speed = 450 / Math.max(1, Math.hypot(px, py));
    const tx = px * speed, ty = py * speed;
    const braking = !tx && !ty;
    if (braking && Math.hypot(this.vx, this.vy) < .5) {
      const settled = this.moving ? this.point : null;
      this.reset();
      return settled && {settled};
    }
    // 指数趋近的解析积分让相同悬停时长对应相同位移，回到画布内部时更快刹停。
    const tau = braking ? .023 : .068;
    const weight = -Math.expm1(-dt / tau);
    const dvx = (tx - this.vx) * weight, dvy = (ty - this.vy) * weight;
    this.vx += dvx;
    this.vy += dvy;
    return {dx: tx * dt - tau * dvx, dy: ty * dt - tau * dvy};
  }
}

export function advanceMapPan(state, elapsed, blocked) {
  const { game, renderer, keys, edgeScroll } = state;
  if (blocked || !game.running || game.paused || state.modalMode || state.drag || state.panning || state.touchPoints.size) {
    edgeScroll.reset();
    keys.clear();
    return;
  }
  // 镜头使用真实帧间隔，模拟仍按原步长推进。长时间挂起后的第一帧不追赶整段位移。
  const dt = Math.max(0, Math.min(.1, elapsed));
  if (keys.size) {
    edgeScroll.reset();
    const x = Number(keys.has('arrowright') || keys.has('d-pan')) - Number(keys.has('arrowleft') || keys.has('a-pan'));
    const y = Number(keys.has('arrowdown') || keys.has('s-pan')) - Number(keys.has('arrowup') || keys.has('w-pan'));
    const scale = 320 * dt / Math.max(1, Math.hypot(x, y));
    if (dt && (x || y)) renderer.pan(x * scale, y * scale);
    return;
  }
  if (renderer.field) {
    edgeScroll.reset();
    return;
  }
  const delta = edgeScroll.step(renderer.viewport, dt);
  if (!delta) return;
  // 滚屏时省去高频鼠标事件触发的整场景拾取，刹停后按最终位置恢复悬停。
  if (delta.settled) {
    const {x, y} = delta.settled;
    renderer.pointer = renderer.screenToWorld(x, y);
    renderer.hoveredId = renderer.pickEntity(x, y)?.id ?? null;
    renderer.hoverChangedAt = performance.now();
    return;
  }
  renderer.pan(delta.dx, delta.dy);
  renderer.hoveredId = null;
  if (game.placingBuilding || game.pendingAbility || game.orderMode) {
    const { x, y } = edgeScroll.point;
    renderer.pointer = renderer.screenToWorld(x, y);
  }
}
