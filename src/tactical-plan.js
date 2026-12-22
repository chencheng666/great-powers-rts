import { UNITS } from './data.js';
import { FUEL, fuelProfile } from './fuel-rules.js';
import { doctrineFactor } from './command-doctrines.js';
import { protectedPassenger } from './theater-operations.js';
import { ORDER_QUEUE_LIMIT } from './command-queue.js';
import { slotGoal } from './squad-operations.js';

export const FORMATIONS = { square:'方阵', line:'横队', column:'纵队' };
export const canPlan = g => !!g?.running && !g.online && !g.multiplayer && !g.spectator && !g.isControlLocked(0);
const eligible = u => u?.kind==='unit' && u.owner===0 && u.hp>0 && !u.embarkedIn && !u.reinforcement &&
  !protectedPassenger(u) && !UNITS[u.type].tags.includes('logistics');
export const troops = g => [...new Set(g.selected)].map(id=>g.getEntity(id)).filter(eligible);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

// 规划草稿只属于当前界面。每次编辑都从冻结的真实位置推算，执行前不会改变任何单位的既有命令。
export class TacticalPlan {
  constructor(game) {
    this.game = game;
    this.steps = [];
    this.routes = new Map();
    this.eta = 0;
    this.fuel = null;
  }
  add(x,y,attack=false) {
    const g = this.game, ids = troops(g).map(u=>u.id);
    if (!ids.length) return '请先选中己方部队';
    if (!Number.isFinite(x) || !Number.isFinite(y) || x<0 || y<0 || x>g.world.width || y>g.world.height) return '请选择战场内的落点';
    if (this.steps.length >= 24) return '本次最多规划 24 条指令';
    const step = {ids, x, y, attack, formation:g.formationMode || 'square', cover:g.smartCover !== false};
    return this.rebuild([...this.steps,step]);
  }
  edit(index, delta) {
    const next = this.steps.slice();
    if (!next[index]) return '找不到该航点';
    if (delta === 0) next.splice(index,1);
    else if (next[index+delta]) [next[index],next[index+delta]] = [next[index+delta],next[index]];
    return this.rebuild(next);
  }
  rebuild(steps) {
    const g = this.game;
    if (!canPlan(g) || !g.paused) return '当前战局无法规划';
    const routes = new Map();
    let eta = 0, fuel = null;
    for (const step of steps) {
      const group = [];
      for (const id of step.ids) {
        const u = g.getEntity(id);
        if (u?.stunUntil>g.time) return '所选单位处于瘫痪状态，暂时无法出发';
        if (!eligible(u)) return '有单位已无法接收指令';
        if (!routes.has(id)) routes.set(id, {unit:u, orders:[], seconds:0, fuel:u.fuel});
        const path = routes.get(id);
        if (path.orders.length >= ORDER_QUEUE_LIMIT + 1) return '每支部队最多一个起始点和八个后续航点';
        const last = path.orders.at(-1);
        group.push(last ? {...u, x:last.x, y:last.y} : u);
      }
      const preview = g.previewFormation(step.x,step.y,group,step.formation,step.cover);
      if (!preview.slots.length || preview.blocked === group.length) return '落点受阻或隔海，请换位置或安排运输';
      const positioned = new Map(preview.slots.map(p=>[p.id,p]));
      for (const u of group) {
        const slot = positioned.get(u.id), path = routes.get(u.id);
        if (!slot || slot.blocked) return '部分单位无法到达，请分队或换一个落点';
        const length = distance(u,slot), seconds = length / Math.max(1,UNITS[u.type].speed * doctrineFactor(g,u,'speed'));
        path.seconds += seconds;
        eta = Math.max(eta,path.seconds);
        const profile = fuelProfile(g,u);
        if (profile) {
          path.fuel = Math.max(0,path.fuel - length*profile.distance*doctrineFactor(g,u,'fuelUse') - seconds*profile.idle);
          fuel = Math.min(fuel ?? 100,path.fuel);
        }
        path.orders.push({type:step.attack?'attackMove':'move', ...slotGoal(slot), ...(group.length>1?{formation:true}:{})});
      }
    }
    Object.assign(this,{steps,routes,eta,fuel});
    return '';
  }
  get forecast() {
    if (!this.steps.length) return '选部队，右键标点或点「移动」选位置。可切换部队继续规划。';
    const time = Math.ceil(this.eta), power = this.fuel===null ? '' : ' · 最低余油 '+Math.floor(this.fuel)+'%';
    return this.routes.size+' 个单位 · 直线约 '+time+' 秒'+power+(this.fuel!==null && this.fuel<=FUEL.warning ? ' · 需补给' : '');
  }
  execute() {
    const error = this.rebuild(this.steps);
    if (error) return error;
    const g = this.game;
    for (const {unit:u, orders} of this.routes.values()) {
      g.overrideEscort?.(u);
      delete u.escort; delete u.jointMission; delete u.coverStopped;
      if (g.commandVersion===1 && u.fuel>0) {
        u.fuelOverrideUntil=g.time+12; delete u.fuelReturn; delete u.fuelServiceId;
      }
      u.resumeOrder=null; u.deployProgress=0; u.order=null; u.orderQueue=orders.slice();
      g.advanceQueuedOrder(u);
    }
    if (this.steps.length) {
      g.commandIssued=true;
      g.events.voice?.(this.steps.some(s=>s.attack)?'attackOrder':'moveOrder');
    }
    return '';
  }
}

// 从近海一小段连续、已探索的水路选一个目标，避开返港交互范围和其它船的船体。
export function firstVoyagePoint(game, ship) {
  const docks = game.ownedBuildings(0,'dock');
  for (const length of [225,165,108]) for (let i=0;i<16;i++) {
    const angle = (i+3)*Math.PI/8;
    const at = t => ({x:ship.x+Math.cos(angle)*length*t, y:ship.y+Math.sin(angle)*length*t});
    const point=at(1);
    if (docks.some(b=>distance(b,point)<b.size*.7) || !game.hasExploredFor(0,point.x,point.y)) continue;
    if (game.activeUnits(0).some(u=>u!==ship && UNITS[u.type].tags.includes('ship') && distance(u,point)<130)) continue;
    if ([.15,.3,.45,.6,.75,.9,1].every(t=>{const p=at(t);return !game.isNavalBlocked(p.x,p.y,40);})) return point;
  }
  return null;
}
