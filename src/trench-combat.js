import { suppress } from './infantry-reaction.js';
import { sheltered } from './trenches.js';

// 按对局时钟驱动。读档、暂停和联机重连后不重新计时。
export const RAISE_TIME = .15;
export const SHOT_HOLD = .26;
export const SHELTER_TIME = .85;
export const underFire = (u,time) => u.trenchDuckUntil > time;
export const peeking = (u,time) => u.type==='rifle' && !underFire(u,time) &&
  u.combatStance!=='ceasefire' && (u.reaction||!['repairTrench','dig'].includes(u.order?.type)) &&
  (time-u.trenchAimAt<=RAISE_TIME+.001 || time-u.lastFireAt<SHOT_HOLD);

// 预警只保留短暂低姿。被拦截的弹药不会再触发落地后的压制。
export function takeShelter(g,side,x,y,radius,duration=SHELTER_TIME) {
  for(const u of g.units) {
    if((u.x-x)**2+(u.y-y)**2>radius*radius || g.isAlly(side,u.owner))continue;
    if(!sheltered(g,u)){suppress(g,u,duration<SHELTER_TIME);continue;}
    u.trenchDuckUntil=Math.max(u.trenchDuckUntil||0,g.time+duration);
    delete u.trenchAimAt;
  }
}

// 只在实际具备射击条件时探身。后续抬枪利用武器冷却的末段，不延长射击间隔。
export function prepareTrenchShot(g,u,target,started) {
  u.turretAngle=Math.atan2(target.y-u.y,target.x-u.x);
  const start=started??g.time;
  if(g.time-start+1e-6>=RAISE_TIME && u.fireTimer<=0)return true;
  u.trenchAimAt=start;
  return false;
}
