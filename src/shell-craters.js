import { collapseTrenches } from './trench-damage.js';

// 每项只保存坑心和外半径。坑壁、焦土和飞土轨迹由落点推导，不传顶点和粒子。
export const MAX_CRATERS=128;
const views=new WeakMap();
export function validCraters(list,world){
  return Array.isArray(list)&&list.length<=MAX_CRATERS&&list.every(c=>Array.isArray(c)&&c.length===3&&
    c.every(Number.isInteger)&&c[0]>=0&&c[0]<=world.width&&c[1]>=0&&c[1]<=world.height&&c[2]>=20&&c[2]<=48);
}

// 已经侦察过的坑保留最后一次观察结果。敌人在视野外造成的变化不会通过指令或快照泄露。
export function observedCraters(g,side){
  const all=g.shellCraters||[];
  if(!g.multiplayer||g.online)return all;
  if(!views.has(g))views.set(g,new Map());
  const memory=views.get(g);
  const known=memory.get(side)||[];
  const current=new Set(all),next=new Set(known);
  for(const c of known)if(!current.has(c)&&g.isVisibleFor(side,c[0],c[1]))next.delete(c);
  for(const c of all)if(!next.has(c)&&g.isVisibleFor(side,c[0],c[1]))next.add(c);
  const result=[...next].slice(-MAX_CRATERS);
  memory.set(side,result);
  return result;
}

export function craterAt(list,x,y,select=false){
  let best=null,score=Infinity;
  for(const c of list||[]){
    const dx=c[0]-x,dy=c[1]-y,limit=select?c[2]+3:c[2]*.49;
    const d=dx*dx+dy*dy;
    if(d<=limit*limit&&d<score){best=c;score=d;}
  }
  return best;
}

export function shellImpact(g,px,py,damageRadius,side){
  if(g.map.future)return;
  collapseTrenches(g,px,py,damageRadius);
  const x=Math.round(px),y=Math.round(py),{map,world}=g;
  // 海面、桥梁和仍有建筑地基的落点不能生成可驻守的坑位。
  if(x<10||y<10||x>world.width-10||y>world.height-10||g.isGroundBlocked(x,y,9)||
    map.water&&!map.islands&&x>=map.water.x1&&x<=map.water.x2||
    map.bridges?.some(b=>x>=b.x1&&x<=b.x2&&y>=b.y1&&y<=b.y2)||
    g.buildings.some(b=>b.hp>0&&(b.x-x)**2+(b.y-y)**2<(b.size*.5+6)**2))return;
  const radius=Math.max(20,Math.min(48,Math.round(10+damageRadius)));
  g.effects.push({type:'earthBurst',x,y,size:radius,owner:side,age:0,duration:1.65});
  // 落在同一个坑底的连续齐射只扩大一次坑口，避免无限叠深。
  const old=craterAt(g.shellCraters,x,y);
  if(old&&old[2]>=radius)return;
  const terrain=g.shellCraters.filter(c=>c!==old);
  if(terrain.length>=MAX_CRATERS){
    // 长局优先回收最早的空坑，避免在远处开炮时抹掉步兵脚下的掩体。
    const protectedPits=new Set();
    for(const u of g.units){
      if(u.hp<=0||u.embarkedIn||!['rifle','engineer','scout'].includes(u.type))continue;
      protectedPits.add(craterAt(terrain,u.x,u.y));
      if(u.order?.type==='crater')protectedPits.add(craterAt(terrain,u.order.x,u.order.y));
    }
    const unused=terrain.findIndex(c=>!protectedPits.has(c));
    if(unused<0)return;
    terrain.splice(unused,1);
  }
  g.shellCraters=[...terrain,[x,y,radius]];
  if(!g.multiplayer&&!g.shownCraterHint&&g.isVisibleFor(0,x,y)){
    g.shownCraterHint=true;
    g.events.notice?.('选步兵右键点弹坑，或点「入坑」后选择坑底隐蔽');
  }
}
