import { craterAt, observedCraters } from './shell-craters.js';
import { adjoining, midpoint, restoreDamage, rubbleAt } from './trench-damage.js';
import { onPavement, pavedRoutes, trenchLines } from './trench-layout.js';
import { islandIndex } from './island-map.js';

export const DIG_LIMIT = 480;
export const MAX_SECTIONS = 160;
export const canEnter = u => u?.kind==='unit' && ['rifle','engineer','scout'].includes(u.type) &&
  u.hp>0 && !u.embarkedIn && !u.reinforcement;
export const canDig = u => canEnter(u) && u.type!=='scout';
export const digSpeed = u => u.type==='engineer' ? 32 : 20;
const gap = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const point = (x,y) => ({x,y});
const validPoint = (p,w) => p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
  p.x>=0 && p.y>=0 && p.x<=w.width && p.y<=w.height;
const fields = new WeakMap();

export function initTrenches(g, sections=[], damage=[]) {
  g.earthworks=sections;
  const roads=pavedRoutes(g);
  // 原有阵地随地图固定，不随新建筑、已采空的资源和侦察进度漂移。
  const layout={map:g.map,world:g.world,buildings:[],ore:[],oil:g.map.oil,beacons:g.map.beacons,
    resourceSites:g.map.resources,isGroundBlocked:(...args)=>g.isGroundBlocked(...args)};
  g.fixedTrenches=trenchLines(layout,roads);
  g.fixedSections=g.fixedTrenches.flatMap(line=>line.slice(1).map((p,i)=>[...line[i],...p]));
  restoreDamage(g,damage);
  fields.set(g,{roads,count:-1,views:new Map()});
}

// 只把竣工的短段加入网络。坐标索引用于命中检测，交叉壕和后续延长段共享通路。
// 服务端按阵营记录已经侦察过的壕段。下令时也使用相同视图，防止通过路线探出迷雾中的施工。
export function observedSections(g,side) {
  const f=fields.get(g);
  if(!f||!g.multiplayer||g.online)return g.earthworks||[];
  if(!f.views.has(side))f.views.set(side,{sections:[],seen:new Set(),count:-1});
  const view=f.views.get(side);
  for(const [i,s] of g.earthworks.entries()) {
    if(view.seen.has(i))continue;
    if(s[4]===side||g.isVisibleFor(side,s[0],s[1])&&g.isVisibleFor(side,s[2],s[3])) {
      view.seen.add(i);view.sections.push(s);
    }
  }
  // 视野外的预设战壕和敌方战壕维持上一次观察到的状态。
  const previous=view.damage||new Set();
  let next=previous;
  const refresh=s=>{
    if(s[4]!==side && !(g.isVisibleFor(side,s[0],s[1])&&g.isVisibleFor(side,s[2],s[3])))return;
    if(previous.has(s)===g.collapsedTrenches.has(s))return;
    if(next===previous)next=new Set(previous);
    if(previous.has(s))next.delete(s);else next.add(s);
  };
  for(const s of previous)if(!g.collapsedTrenches.has(s))refresh(s);
  for(const s of g.collapsedTrenches)if(!previous.has(s))refresh(s);
  view.damage=next;
  return view.sections;
}

export function knownDamage(g,side) {
  return fields.get(g)?.views.get(side)?.damage||g.collapsedTrenches;
}

function network(g,side) {
  const field=fields.get(g);
  if(!field)return null;
  const f=side===undefined?field:field.views.get(side)||field;
  const sections=f.sections||g.earthworks;
  const broken=knownDamage(g,side);
  if(f.count===sections.length && f.source===sections && f.lastDamage===broken)return f;
  f.lastDamage=broken;
  f.count=sections.length; f.source=sections;
  const nodes=f.nodes=new Map(), cells=f.cells=new Map();
  function node(x,y) {
    const id=x+','+y;
    if(nodes.has(id))return nodes.get(id);
    const p={x,y,links:new Set()};
    nodes.set(id,p);
    const cx=Math.floor(x/32), cy=Math.floor(y/32);
    for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++) {
      for(const q of cells.get(i+j*65536)||[]) if(gap(p,q)<=11 && !rubbleAt(g,(p.x+q.x)/2,(p.y+q.y)/2,2,broken)) {
        p.links.add(q);q.links.add(p);
      }
    }
    const cell=cx+cy*65536;
    if(!cells.has(cell))cells.set(cell,[]);
    cells.get(cell).push(p);
    return p;
  }
  function link(a,b){a.links.add(b);b.links.add(a);}
  for(const group of [g.fixedSections,sections])for(const s of group){
    if(!broken.has(s))link(node(s[0],s[1]),node(s[2],s[3]));
  }
  return f;
}

function nearest(g,p,radius,side) {
  const f=network(g,side);
  if(!f?.nodes.size)return null;
  let best=null, d=radius;
  const cx=Math.floor(p.x/32),cy=Math.floor(p.y/32);
  for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++) {
    for(const v of f.cells.get(x+y*65536)||[]) {
      const s=gap(p,v);
      if(s<=d && (side===undefined || g.hasExploredFor(side,v.x,v.y))) {d=s;best=v;}
    }
  }
  return best;
}

export function inTrench(g,u) {
  if(!canEnter(u)||u.deliveryUntil>g.time||rubbleAt(g,u.x,u.y,4))return false;
  const n=nearest(g,u,15);
  if(!n)return false;
  for(const b of n.links) {
    const dx=b.x-n.x,dy=b.y-n.y;
    const t=Math.max(0,Math.min(1,((u.x-n.x)*dx+(u.y-n.y)*dy)/(dx*dx+dy*dy||1)));
    if((u.x-n.x-dx*t)**2+(u.y-n.y-dy*t)**2<=9**2)return true;
  }
  return false;
}

export function trenchOverlaps(g,x,y,radius) {
  if(rubbleAt(g,x,y,radius+14))return true;
  for(const p of network(g)?.nodes.values()||[]) if((p.x-x)**2+(p.y-y)**2<(radius+14)**2)return true;
  return false;
}

function obstacle(g,p,side,construction=false) {
  const {x,y}=p, {world,map}=g;
  if(x<18||y<18||x>world.width-18||y>world.height-18)return '请在地图边界内侧挖掘';
  if(!g.hasExploredFor(side,x,y))return '先侦察这段地面';
  if(g.isGroundBlocked(x,y,14)||map.noBuild?.some(r=>x>r.x1-13&&x<r.x2+13&&y>r.y1-13&&y<r.y2+13)||
     map.water&&!map.islands&&x>map.water.x1-14&&x<map.water.x2+14)return '避开水面、桥梁、岩壁和禁建区';
  if(onPavement(fields.get(g).roads,x,y,13))return '请给公路留出通道';
  if(g.buildings.some(b=>b.hp>0 && gap(b,p)<b.size*.57+18 && (construction||b.owner===side||g.canSeeEntity(side,b))))return '请绕开建筑';
  for(const group of [g.oil,g.beacons,g.ore,g.resourceSites])if(group.some(s=>gap(s,p)<38))return '请绕开资源与信标';
  return '';
}

// 预览、单机和服务器共享判断。重新采样后每一段有独立的施工时间，中断只保留已完成部分。
export function digPlan(g, vertices, side=0) {
  if(g.map.future || !Array.isArray(vertices) || vertices.length<2 || vertices.length>24 ||
    !vertices.every(p=>validPoint(p,g.world)))return {error:'请在陆地标出起点和终点，最多 24 个折点'};
  observedSections(g,side);
  const points=[];
  let length=0;
  for(const v of vertices){
    const snap=nearest(g,v,14,side);
    const b=snap?point(snap.x,snap.y):point(Math.round(v.x),Math.round(v.y));
    if(!points.length){points.push(b);continue;}
    const a=points.at(-1),d=gap(a,b);
    if(d<8)return {error:'相邻落点太近，请拉长壕线'};
    length+=d;
    if(length>DIG_LIMIT)return {error:'一段最多 480 米，可在完工后接着挖'};
    const n=Math.ceil(d/14);
    for(let i=1;i<=n;i++){
      const p=i===n?b:point(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n);
      const prev=points.at(-1);
      for(const sample of [prev,point((prev.x+p.x)/2,(prev.y+p.y)/2),p]){
        if(rubbleAt(g,sample.x,sample.y,6,knownDamage(g,side)))return {error:'此处已塌方，请用「修壕」清理'};
        const error=obstacle(g,sample,side);
        if(error)return {error};
      }
      if(nearest(g,prev,3,side)&&nearest(g,p,3,side))return {error:'这里已有战壕，请从壕边向外延伸'};
      points.push(p);
    }
  }
  if(length<24)return {error:'壕线至少 24 米'};
  if(g.earthworks.filter(s=>s[4]===side).length+points.length-1>MAX_SECTIONS)return {error:'超过本方战壕段数上限'};
  return {points,length};
}

function resetOrder(g,u,order) {
  if(u.reaction){delete u.reaction;u.directUntil=g.time+1.2;}
  g.overrideEscort(u);
  delete u.escort;delete u.jointMission;delete u.coverStopped;
  u.order=order;u.path=[];u.pathTimer=0;u.pathGoal='';u.orderQueue=[];u.resumeOrder=null;
  delete u.navigationProgress;delete u.navigationStalled;delete u.navigationAttempts;
}

function reachable(g,u,p) {
  const m=g.map;
  if(m.islands) {
    const region=q=>{const i=islandIndex(m,q);return m.snowToSea&&i===1?0:i;};
    return region(u)===region(p);
  }
  return !m.water||m.bridges.length>0||(u.x<m.water.x1)===(p.x<m.water.x1);
}

export function startDig(g,vertices,side=0) {
  if(!g.running||g.paused||g.isControlLocked(side))return false;
  const units=g.selected.map(id=>g.getEntity(id)).filter(u=>canDig(u)&&u.owner===side);
  if(!units.length)return false;
  const plan=digPlan(g,vertices,side);
  if(plan.error)return false;
  const a=plan.points[0];
  const builder=units.filter(u=>reachable(g,u,a)).sort((u,v)=>digSpeed(v)-digSpeed(u)||gap(u,a)-gap(v,a))[0];
  if(!builder)return false;
  resetOrder(g,builder,{type:'dig',...a,points:plan.points,index:0,progress:0});
  if(side===0)g.commandIssued=true;
  return true;
}

export function updateDig(g,u,dt) {
  const o=u.order,a=o.points[o.index],b=o.points[o.index+1];
  if(gap(u,a)>6) {
    if(u.navigationAttempts>=3 && u.navigationStalled) {
      u.order=null;if(!u.owner)g.events.notice?.('施工位置受阻，已保留挖好的壕段');
    } else g.moveUnit(u,a,dt,2);
    return;
  }
  u.angle=Math.atan2(b.y-a.y,b.x-a.x);
  o.progress+=dt*digSpeed(u);
  if(o.progress<gap(a,b))return;
  if(obstacle(g,a,u.owner,true)||obstacle(g,b,u.owner,true)||obstacle(g,point((a.x+b.x)/2,(a.y+b.y)/2),u.owner,true)||
    g.earthworks.filter(s=>s[4]===u.owner).length>=MAX_SECTIONS){
    u.order=null;if(!u.owner)g.events.notice?.('前方无法继续挖掘，已保留完成的壕段');
    return;
  }
  if(!g.earthworks.some(([x,y,z,w])=>x===a.x&&y===a.y&&z===b.x&&w===b.y||x===b.x&&y===b.y&&z===a.x&&w===a.y))
    g.earthworks.push([a.x,a.y,b.x,b.y,u.owner]);
  o.index++;o.progress=0;o.x=b.x;o.y=b.y;
  if(o.index===o.points.length-1) {
    u.order={type:'trench',...b,route:[b]};
    if(!u.owner)g.events.notice?.('战壕完工 · 选步兵点壕线入壕，点壕外离开');
  }
}

function flood(goal,known) {
  const route=new Map([[goal,null]]),queue=[goal];
  for(const v of queue)for(const next of v.links)if(!route.has(next)&&known(next)){
    route.set(next,v);queue.push(next);
  }
  return {route,queue};
}

// 在壕中沿连通折线前进。散兵先用原有寻路靠近入口，小队依次分配不同射击位。
export function enterTrench(g,units,p,side=0) {
  observedSections(g,side);
  if(rubbleAt(g,p.x,p.y,5,knownDamage(g,side)))return false;
  const target=nearest(g,p,19,side);
  if(!target)return false;
  const eligible=units.filter(u=>canEnter(u)&&u.owner===side&&reachable(g,u,target));
  if(!eligible.length)return false;
  const known=n=>g.hasExploredFor(side,n.x,n.y);
  const {queue,route:connected}=flood(target,known);
  const occupied=g.units.filter(u=>!eligible.includes(u)&&u.owner===side&&inTrench(g,u));
  const slots=[];
  for(const n of queue) {
    if(rubbleAt(g,n.x,n.y,4,knownDamage(g,side))||slots.some(q=>gap(q,n)<22)||occupied.some(u=>gap(u,n)<20))continue;
    slots.push(n);
    if(slots.length===eligible.length)break;
  }
  if(!slots.length)return false;
  eligible.sort((a,b)=>gap(a,target)-gap(b,target));
  let assigned=0;
  for(const [i,goal] of slots.entries()){
    const u=eligible[i],{route}=flood(goal,known);
    let start=goal;
    // 壕外直接前往自己的入口，避免全队挤在同一端把守军推离壕沟。
    if(inTrench(g,u)){
      start=nearest(g,u,16,side);
      if(!connected.has(start))continue;
    }
    assigned++;
    const path=[];
    for(let n=start;n;n=route.get(n))path.push(point(n.x,n.y));
    resetOrder(g,u,{type:'trench',x:goal.x,y:goal.y,route:path});
  }
  if(!side&&eligible.length>assigned)g.events.notice?.('战壕不连通或位置不足，请先修壕或移到壕外');
  if(!assigned&&g.orderMode==='trench')return false;
  return true;
}

export function followTrench(g,u,dt) {
  const o=u.order;
  while(o.route.length&&gap(u,o.route[0])<2.5)o.route.shift();
  if(!o.route.length || u.navigationAttempts>=3 && u.navigationStalled){
    u.order=null;u.path=[];return;
  }
  g.moveUnit(u,o.route[0],dt,1);
}

// 壕内短步不再由地面寻路拉成直线，仍逐步检查建筑、岩壁和单位间距。
export function stepAlongTrench(g,u,goal,dt,speed) {
  const d=gap(u,goal);
  if(d>23||!['trench','dig','repairTrench','crater'].includes(u.order?.type)||!canEnter(u))return false;
  const t=Math.min(1,speed*dt/Math.max(.001,d));
  const q=point(u.x+(goal.x-u.x)*t,u.y+(goal.y-u.y)*t);
  if(!g.canOccupyUnit(u,q))return false;
  u.angle=Math.atan2(goal.y-u.y,goal.x-u.x);u.x=q.x;u.y=q.y;
  u.lastMovedAt=g.time;u.movePulse+=dt*7;u.path=[];
  return true;
}

export function validEarthworks(list,world,count) {
  return Array.isArray(list)&&list.length<=MAX_SECTIONS*count&&list.every(s=>{
    if(!Array.isArray(s)||s.length!==5||!Number.isInteger(s[4])||s[4]<0||s[4]>=count)return false;
    const a=point(s[0],s[1]),b=point(s[2],s[3]);
    return validPoint(a,world)&&validPoint(b,world)&&gap(a,b)>=6&&gap(a,b)<=14.001;
  })&&Array.from({length:count},(_,i)=>list.filter(s=>s[4]===i).length).every(n=>n<=MAX_SECTIONS);
}

export function validTrenchOrder(o,u,w) {
  if(!o || !['dig','trench','repairTrench','crater'].includes(o.type))return true;
  if(o.type==='repairTrench')return canDig(u)&&validPoint(o,w)&&Array.isArray(o.points)&&
    o.points.length>0&&o.points.length<=64&&o.points.every(p=>validPoint(p,w))&&
    Number.isInteger(o.index)&&o.index>=0&&o.index<o.points.length&&
    gap(o,o.points[o.index])<.01&&Number.isFinite(o.progress)&&o.progress>=0&&o.progress<1;
  if(!validPoint(o,w)||!canEnter(u))return false;
  if(o.type==='crater')return o.takeCover===true;
  if(o.type==='trench')return Array.isArray(o.route)&&o.route.length>0&&o.route.length<=2048&&
    o.route.every((v,i)=>validPoint(v,w)&&(!i||gap(v,o.route[i-1])<=22));
  return canDig(u)&&Array.isArray(o.points)&&o.points.length>=2&&o.points.length<=80&&
    Number.isInteger(o.index)&&o.index>=0&&o.index<o.points.length-1&&Number.isFinite(o.progress)&&o.progress>=0&&o.progress<=14.001&&
    o.points.every((p,i)=>validPoint(p,w)&&(!i||gap(p,o.points[i-1])>=6&&gap(p,o.points[i-1])<=14.001));
}

// 从选中的断口向相邻受损段逐个清理。任务只携带已知的施工点，完成时重新核验地形。
export function startRepair(g,p,side=0){
  if(!g.running||g.paused||g.isControlLocked(side)||!validPoint(p,g.world))return false;
  observedSections(g,side);
  const visible=new Set([...knownDamage(g,side)].filter(s=>{
    const q=midpoint(s);
    return g.hasExploredFor(side,q.x,q.y);
  }));
  const first=rubbleAt(g,p.x,p.y,18,visible);
  if(!first)return false;
  const a=midpoint(first);
  const worker=g.selected.map(id=>g.getEntity(id)).filter(u=>canDig(u)&&u.owner===side&&reachable(g,u,a))
    .sort((u,v)=>digSpeed(v)-digSpeed(u)||gap(u,a)-gap(v,a))[0];
  if(!worker)return false;
  const group=[first];
  visible.delete(first);
  for(const s of group)for(const next of visible)if(group.length<64&&adjoining(s,next)){
    group.push(next);visible.delete(next);
  }
  resetOrder(g,worker,{type:'repairTrench',...a,points:group.map(midpoint),index:0,progress:0});
  if(!side)g.commandIssued=true;
  return true;
}

export function updateRepair(g,u,dt){
  const o=u.order;
  if(gap(u,o)>14){
    if(u.navigationAttempts>=3&&u.navigationStalled){
      u.order=null;
      if(!u.owner)g.events.notice?.('无法抵达断口，已保留完成的修复');
    }else g.moveUnit(u,o,dt,7);
    return;
  }
  const section=[...g.collapsedTrenches].find(s=>gap(midpoint(s),o)<.01);
  if(section){
    u.angle=Math.atan2(o.y-u.y,o.x-u.x);
    o.progress+=dt*digSpeed(u)/32;
    if(o.progress<1)return;
    g.collapsedTrenches=new Set(g.collapsedTrenches);
    g.collapsedTrenches.delete(section);
  }
  o.progress=0;o.index++;
  if(o.index<o.points.length){Object.assign(o,o.points[o.index]);return;}
  u.order={type:'trench',x:o.x,y:o.y,route:[point(o.x,o.y)]};
  if(!u.owner)g.events.notice?.('战壕修复完成，已恢复掩护和通行');
}

// 只有内坡以下能掩护步兵。壕壁和坍塌的断口按战壕规则处理。
export function inCrater(g,u){
  return !!g.shellCraters?.length&&canEnter(u)&&!(u.deliveryUntil>g.time)&&
    !!craterAt(g.shellCraters,u.x,u.y)&&!rubbleAt(g,u.x,u.y,9)&&!inTrench(g,u);
}
export const sheltered=(g,u)=>inTrench(g,u)||inCrater(g,u);

export function enterCrater(g,units,p,side){
  if(!g.shellCraters?.length)return false;
  observedSections(g,side);
  const pit=craterAt(observedCraters(g,side),p.x,p.y,true);
  if(!pit)return false;
  const [x,y,r]=pit;
  if(!g.hasExploredFor(side,x,y)||rubbleAt(g,x,y,9,knownDamage(g,side)))return false;
  const candidates=units.filter(u=>canEnter(u)&&u.owner===side&&reachable(g,u,{x,y}))
    .sort((a,b)=>gap(a,{x,y})-gap(b,{x,y}));
  if(!candidates.length)return false;
  const taken=g.units.filter(u=>u.owner===side&&canEnter(u)&&!candidates.includes(u))
    .map(u=>u.order?.type==='crater'?u.order:u);
  const count=Math.min(candidates.length,r>=40?4:r>=30?3:r>=25?2:1);
  const slots=[];
  if(count>1)for(let i=0;i<count;i++){
    const angle=2*Math.PI*i/count;
    slots.push({x:x+Math.cos(angle)*r*.39,y:y+Math.sin(angle)*r*.39});
  }
  slots.push({x,y});
  let assigned=0;
  for(const slot of slots){
    const u=candidates[assigned];
    if(!u||assigned>=count)break;
    if(taken.some(v=>gap(v,slot)<18)||!g.canOccupyUnit(u,slot))continue;
    resetOrder(g,u,{type:'crater',...slot,takeCover:true});
    taken.push(slot);assigned++;
  }
  if(!side&&assigned<candidates.length)g.events.notice?.('弹坑空间有限，未分到坑位的步兵保留原指令');
  return assigned>0;
}

export function approachCrater(g,u,dt){
  if(gap(u,u.order)<1.8||u.navigationAttempts>=3&&u.navigationStalled){
    u.order=null;u.path=[];return;
  }
  g.moveUnit(u,u.order,dt,1);
}
