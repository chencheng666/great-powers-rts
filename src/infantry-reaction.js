import { UNITS } from './data.js';
import { weaponsHeld } from './combat-stance.js';
import { unlimitedAmmo } from './commander-sandbox.js';
import { canEnter, sheltered, observedSections, knownDamage } from './trenches.js';
import { midpoint, rubbleAt, segmentGap } from './trench-damage.js';
import { observedCraters } from './shell-craters.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const RADIUS=108;
const DIVE=.32;
const HOLD=2.8;
export const prone=(u,time)=>!!u.reaction?.low&&u.reaction.until>time;

// 连续命中只延长警戒，避免角色反复起卧而无法离开火力区。
export function suppress(g,u,warning=false){
  if(g.map.future||u.directUntil>g.time||!canEnter(u)||u.deliveryUntil>g.time||u.deployment)return;
  const until=g.time+(warning?.42:HOLD);
  if(!u.reaction||u.reaction.until<=g.time){
    u.reaction={low:true,until,drop:g.time+DIVE,next:g.time+DIVE};
    delete u.trenchAimAt;
  }else{
    u.reaction.until=Math.max(until,u.reaction.until);
    u.reaction.low=true;
  }
}

// 扫射只影响真实弹道附近的敌方步兵，近失弹也会触发，不额外结算伤害。
export function suppressLine(g,side,{x,y,toX,toY}){
  if(g.map.future)return;
  const line=[x,y,toX,toY];
  for(const u of g.units){
    if(!canEnter(u)||g.isAlly(u.owner,side)||segmentGap(u.x,u.y,line)>15||!g.hasLineOfFire({x,y,kind:'unit',type:'rifle'},u))continue;
    if(sheltered(g,u)){
      u.trenchDuckUntil=Math.max(u.trenchDuckUntil||0,g.time+.22);
      delete u.trenchAimAt;
    }else suppress(g,u);
  }
}

export function directControl(u,time){
  if(!u.reaction)return;
  delete u.reaction;
  u.directUntil=time+1.2;
}

function clearRoute(g,u,p){
  const n=Math.max(1,Math.ceil(distance(u,p)/6));
  for(let i=1;i<=n;i++){
    const q={x:u.x+(p.x-u.x)*i/n,y:u.y+(p.y-u.y)*i/n};
    if(!g.hasExploredFor(u.owner,q.x,q.y)||!g.canOccupyUnit(u,q))return false;
  }
  return true;
}

function coverPoints(g,u){
  const side=u.owner;
  const sections=observedSections(g,side),broken=knownDamage(g,side);
  const points=[];
  for(const group of [g.fixedSections,sections])for(const s of group){
    if(!broken.has(s))points.push({...midpoint(s),kind:'trench'});
  }
  for(const [x,y,r] of observedCraters(g,side)){
    points.push({x,y,kind:'crater'});
    if(r>=40)for(const sign of [-1,1])points.push({x:x+sign*19,y,kind:'crater'});
  }
  return points.filter(p=>distance(p,u)<=RADIUS&&!rubbleAt(g,p.x,p.y,p.kind==='crater'?9:7,broken)&&g.hasExploredFor(side,p.x,p.y));
}

// 只选择本阵营已知、直线能爬到的入口。为队友保留位置，避免多人挤向同一个小坑。
function findRefuge(g,u){
  const occupied=[];
  for(const v of g.units){
    if(v===u||v.owner!==u.owner||!canEnter(v))continue;
    occupied.push(v.reaction?.goal||(['crater','trench'].includes(v.order?.type)?v.order:v));
  }
  const candidates=coverPoints(g,u);
  candidates.sort((a,b)=>distance(a,u)-distance(b,u));
  return candidates.find(p=>!occupied.some(q=>distance(q,p)<18)&&clearRoute(g,u,p));
}

// 除了暂时接管移动与射击，不写入原本的行军、施工、占领或后续航点指令。
export function reactToFire(g,u,dt,aimStarted,prepareShot){
  const s=u.reaction;
  if(!s)return false;
  if(s.until<=g.time||!canEnter(u)||u.directUntil>g.time){
    delete u.reaction;return false;
  }
  if(g.time<u.stunUntil)return true;
  u.fireTimer-=dt*(u.jammedUntil>g.time?.4:1);
  if(g.time<s.drop)return true;
  const covered=sheltered(g,u)&&(!s.goal||distance(u,s.goal)<2);
  const autonomous=(g.multiplayer||u.owner!==0||g.smartCover!==false)&&!u.coverStopped&&
    !['guard','ceasefire'].includes(u.combatStance)&&!u.escort&&!u.jointMission;
  if(covered){
    if(s.low){s.until=g.time+1.1;s.low=false;}
    delete s.goal;
  }else{
    s.low=true;
    if(!autonomous)delete s.goal;
    if(autonomous&&g.time>=s.next){
      s.next=g.time+.35;
      if(s.goal&&!coverPoints(g,u).some(p=>p.kind===s.goal.kind&&distance(p,s.goal)<.1))delete s.goal;
      if(!s.goal){
        s.goal=findRefuge(g,u);
        if(s.goal)s.until=Math.max(s.until,g.time+distance(u,s.goal)/24+1.2);
      }
    }
    if(s.goal){
      const d=distance(u,s.goal),step=Math.min(1,dt*24/Math.max(d,.01));
      const q={x:u.x+(s.goal.x-u.x)*step,y:u.y+(s.goal.y-u.y)*step};
      if(d<.5||!g.canOccupyUnit(u,q)){delete s.goal;}
      else{
        u.angle=Math.atan2(q.y-u.y,q.x-u.x);u.turretAngle=u.angle;
        u.x=q.x;u.y=q.y;u.lastMovedAt=g.time;u.movePulse+=dt*3;
        u.path=[];u.pathTimer=0;delete u.navigationProgress;
        return true;
      }
    }
  }
  const d=UNITS[u.type];
  const target=u.type==='rifle'&&!weaponsHeld(u)&&u.ammo>0&&!(u.ewSuppressedUntil>g.time)&&g.closestEnemy(u,d.range,u.owner,true);
  if(target){
    u.turretAngle=Math.atan2(target.y-u.y,target.x-u.x);
    if(covered?u.fireTimer<=.15&&prepareShot(g,u,target,aimStarted):u.fireTimer<=0){
      g.fire(u,target,g.unitDamage(u,target),u.type);
      if(!unlimitedAmmo(g,u))u.ammo--;
      u.fireTimer=d.cooldown;
    }
  }else if(!covered&&['move','attackMove'].includes(u.order?.type)&&distance(u,u.order)>10){
    g.moveUnit(u,u.order,dt*24/d.speed,8);
  }
  return true;
}

export function validReaction(u,time,world){
  const s=u.reaction;
  if(u.directUntil!==undefined&&(!Number.isFinite(u.directUntil)||u.directUntil<0||u.directUntil>time+1.21))return false;
  if(s===undefined)return true;
  return ['rifle','engineer','scout'].includes(u.type)&&!!s&&typeof s.low==='boolean'&&
    [s.until,s.drop,s.next].every(t=>Number.isFinite(t)&&t>=0&&t<=time+6)&&
    (s.goal===undefined||!!s.goal&&['crater','trench'].includes(s.goal.kind)&&
    Number.isFinite(s.goal.x)&&Number.isFinite(s.goal.y)&&s.goal.x>=0&&s.goal.y>=0&&s.goal.x<=world.width&&s.goal.y<=world.height);
}
