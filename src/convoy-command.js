import { earnMerit } from './regiment.js';
import { UNITS } from './data.js';
import { commandEnabled } from './command-doctrines.js';
import { missionFuelNeed, unitMissionReady } from './joint-operations.js';
import { riverBanks } from './snow-to-sea.js';
import { airfieldParking } from './airfield-rules.js';
import { SUPPLY_ROUTES } from './logistics-economy.js';

const gap = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const roles = {
  sea: ['frigate','destroyer','patrol'],
  air: ['fighter','navalFighter'],
  shore: ['aa','tank','rifle'],
  ally: ['fighter','navalFighter','frigate','destroyer','patrol']
};
export const ESCORT_NAMES = { sea:'水面伴航', air:'空中掩护', shore:'守卫码头', ally:'请求友军' };
export const ESCORT_LIMIT = 180;
const running = g => g.running && !g.paused && !g.isControlLocked(0);
export const canEscort = g => commandEnabled(g) && g.economyMode==='convoy' && !g.challenge && !g.relay;
const dock = g => g.ownedBuildings(0,'dock')[0];
const inbound = g => g.activeUnits(0,'containerShip').find(u=>u.freight?.value>0);
const state = g => g.convoy ??= {history:[],task:null};

export function initConvoyRun(g) {
  state(g).run = {launched:0,delivered:0,lost:0,raided:0};
  const port = dock(g);
  g.spawnUnit(0,'frigate',riverBanks(1060).west+145,1060);
  g.spawnUnit(0,'aa',port.x-154,port.y-167);
  const home = g.ownedBuildings(0,'airfield')[0];
  const park = airfieldParking(home,0);
  g.spawnUnit(0,'fighter',park.x,park.y);
  g.initFrontlineAssignments();
  g.logistics[0].nextSea = 12;
}

export function convoyForecast(g,sea=true) {
  if (!canEscort(g)) return null;
  const rule = sea ? SUPPLY_ROUTES.sea : SUPPLY_ROUTES.air;
  const type = sea ? 'containerShip' : 'freightPlane';
  const cargo=g.activeUnits(0,type).find(u=>u.freight?.value>0);
  const f=cargo?.freight, home=g.getEntity(f?.homeId)||g.freightDestination(0,sea);
  if (!home || sea && !cargo && g.convoy?.run?.launched>=3) return null;
  const target = sea ? g.map.harbors.find(h=>gap(h,home)<80)?.approach||home : home;
  const entry = f?.entry||g.freightEntry(0,sea);
  const wait = cargo ? 0 : Math.max(0,g.logistics[0][sea?'nextSea':'nextAir']-g.time);
  const atGate = f?.phase==='unloading';
  const reason = {power:'供电中断',network:'运输线中断',combat:'交火中断卸货',queue:'泊位排队'}[f?.blockedReason] ||
    (!cargo && !wait && g.economicFreight(0,type).length ? '等待上一班离开' : '');
  const eta = wait+(atGate?0:Math.max(0,gap(cargo||entry,target)-(sea?95:0))/UNITS[type].speed)+Math.max(0,rule.unload-(f?.progress||0));
  return {cargo,home,target,entry,wait:Math.ceil(wait),eta:reason?null:Math.ceil(eta),reason,
    value:f?.value??(home.type==='hq'?180:rule.value),status:reason||(atGate?'正在卸货':cargo?'运输途中':'等待出发')};
}

function station(g,unit,role,route) {
  const from=route.cargo||route.entry, {home,target}=route;
  const air=UNITS[unit.type].tags.includes('air');
  if(role==='shore')return g.resolveMoveGoal(unit,home.x-85,home.y-155);
  const progress=route.cargo?.freight.phase==='unloading'?1:Math.min(1,(air?105:215)/Math.max(1,gap(from,target)));
  const y = from.y+(target.y-from.y)*progress;
  const x = from.x+(target.x-from.x)*progress;
  const offset = role==='ally' ? 150 : -152;
  if (air) return {x:x+offset*.55,y:Math.max(82,y-52)};
  return g.resolveMoveGoal(unit,x+offset,y-86);
}

function pickEscort(g,route,role,exclude=[]) {
  const sides = role==='ally' ? g.players.filter(p=>g.isAI(p.side)&&g.isAlly(0,p.side)&&!p.eliminated&&
    p.jointTask?.phase!=='defend'&&!g.ownedBuildings(p.side).some(b=>b.lastDamageAt>g.time-12)).map(p=>p.side) : [0];
  const choices=[];
  for(const side of sides)for(const u of g.activeUnits(side)){
    if(!roles[role].includes(u.type)||exclude.includes(u.id)||u.temporaryUntil||u.escort||u.jointMission||
      u.orderQueue?.length||u.order||u.deployment||u.deckApproach||u.targetId||['guard','ceasefire'].includes(u.combatStance)||
      u.reinforcement||u.fuelReturn||u.fuelServiceId||u.deliveryUntil>g.time||u.hp<u.maxHp*.65)continue;
    const goal=station(g,u,role,route);
    if(!goal||!unitMissionReady(g,u,goal))continue;
    const seconds=gap(u,goal)/UNITS[u.type].speed;
    if(role==='ally'&&seconds>(route.eta??32))continue;
    choices.push({id:u.id,side,unit:u,role,seconds:Math.ceil(seconds),fuel:Math.ceil(missionFuelNeed(g,u,goal)),
      score:seconds+roles[role].indexOf(u.type)*5});
  }
  return choices.sort((a,b)=>a.score-b.score||a.id-b.id)[0];
}
export function escortPlan(g) {
  const route=convoyForecast(g);
  return route ? Object.keys(roles).filter(role=>role!=='ally'||g.skirmishLayout==='teams')
    .map(role=>pickEscort(g,route,role)||{role}) : [];
}

export function orderEscort(g,requested=Object.keys(roles)) {
  if(!canEscort(g)||!running(g)||g.convoy?.task||!Array.isArray(requested))return false;
  const plan=escortPlan(g).filter(p=>p.unit&&requested.includes(p.role));
  if(!plan.length)return false;
  state(g).task={members:plan.map(({id,role})=>({id,role})),since:g.time};
  steer(g);
  return true;
}

function release(g,m,recall) {
  const u=g.getEntity(m.id);
  if(!u)return;
  if(u.order?.convoy){u.order=null;u.path=[];u.pathTimer=0;}
  if(u.resumeOrder?.convoy)u.resumeOrder=null;
  if(recall&&u.hp>0&&!u.fuelReturn&&!u.order&&!u.embarkedIn&&UNITS[u.type].tags.includes('air'))g.requestResupply(u);
}
export function cancelEscort(g) {
  if(!g.convoy?.task)return false;
  for(const m of g.convoy.task.members)release(g,m,true);
  g.convoy.task=null;
  return true;
}
export function overrideEscort(g,u) {
  const task=g.convoy?.task;
  if(!task)return;
  task.members=task.members.filter(m=>m.id!==u.id);
  if(!task.members.length)g.convoy.task=null;
  if(u.resumeOrder?.convoy)u.resumeOrder=null;
  if(u.order?.convoy)u.order=null;
}

function steer(g) {
  const task=g.convoy.task,route=convoyForecast(g);
  if(g.isControlLocked(0))return;
  if(!route||g.time-task.since>100)return cancelEscort(g);
  task.members=task.members.filter(m=>{
    let u=g.getEntity(m.id);
    if(u?.order&&!u.order.convoy&&!['rearm','restock'].includes(u.order.type))return false;
    if(!u||u.hp<=0||u.fuelReturn||u.fuelServiceId||u.embarkedIn||u.hp<u.maxHp*.32||u.ammo===0||
      u.order?.type==='rearm'||u.order?.type==='restock'||m.role==='ally'&&g.players[u.owner].jointTask?.phase==='defend'){
      release(g,m,true);
      const next=pickEscort(g,route,m.role,task.members.map(v=>v.id));
      if(!next)return false;
      m.id=next.id; u=next.unit;
      g.events.notice?.(UNITS[u.type].name+' 接替'+ESCORT_NAMES[m.role]);
    }
    const pos=station(g,u,m.role,route);
    if(!pos)return true;
    if((!u.order||gap(u.order,pos)>66)&&gap(pos,u)>28){
      u.order={type:UNITS[u.type].tags.includes('air')?'attackMove':'move',x:pos.x,y:pos.y,convoy:true};
      u.path=[];u.pathTimer=0;
    }
    return true;
  });
  if(!task.members.length)g.convoy.task=null;
}

// 只使用真实运输单位的卸货回执。调度、预估、援军本身均不发放资金。
export function noteConvoyLaunch(g,ship) {
  if(!canEscort(g)||ship.owner!==0||ship.type!=='containerShip')return;
  const c=state(g);
  c.shipId=ship.id;
  if(c.run){c.run.launched++;g.logistics[0].nextSea=g.time+55;}
}
export function noteConvoyDelivery(g,ship) {
  if(g.convoy?.shipId!==ship.id)return;
  finishShipment(g,ship.freight.value);
}
function finishShipment(g,value) {
  const c=g.convoy;
  const escorted=c.task?.members.filter(m=>g.getEntity(m.id)?.hp>0).map(m=>m.id)||[];
  if(value&&g.time-c.task?.since>=6)for(const id of escorted)earnMerit(g,g.getEntity(id),40);
  c.history.push({id:c.shipId,time:g.time,value,escorted});
  if(c.history.length>8)c.history.shift();
  if(c.run)c.run[value?'delivered':'lost']++;
  delete c.shipId;
  cancelEscort(g);
  if(!value)g.events.notice?.('货船损失，本班未到账');
}

function intercept(g,ship) {
  const run=g.convoy.run;
  if(run.raided>=run.launched||ship.y<340)return;
  run.raided=run.launched;
  const count=run.launched+1;
  for(let i=0;i<count;i++){
    const u=g.spawnUnit(3,'helicopter',ship.x+430+i*68,ship.y+270+i*51,true);
    u.angle=Math.PI;
    u.order={type:'attackMove',x:ship.x,y:ship.y+590};
  }
  g.events.notice?.('雪松桥东侧出现袭扰机群');
}

export function tickEscort(g) {
  const c=g.convoy;
  if(!c)return;
  const ship=c.shipId&&g.getEntity(c.shipId);
  if(c.shipId&&(!ship||ship.hp<=0))finishShipment(g,0);
  if(c.run&&ship?.hp>0)intercept(g,ship);
  if(c.task&&g.isControlLocked(0))c.task.members=c.task.members.filter(m=>g.getEntity(m.id)?.hp>0);
  if(c.task&&!c.task.members.length)c.task=null;
  if(c.task&&(g.time>=(g.nextEscortAt??0)||c.task.members.some(m=>!(g.getEntity(m.id)?.hp>0)))){g.nextEscortAt=g.time+.7;steer(g);}
}
export function checkConvoyRun(g) {
  const r=g.convoy.run;
  if(!dock(g)||!g.ownedBuildings(0,'hq').length||r.lost>=2)g.endGame(3);
  else if(r.delivered+r.lost===3||g.time>=ESCORT_LIMIT)g.endGame(r.delivered>=2?0:3);
}
export function validConvoy(c,config,s) {
  if(c===undefined)return !s.units.some(u=>u.order?.convoy||u.resumeOrder?.convoy);
  const integer=n=>Number.isSafeInteger(n)&&n>=0, id=n=>integer(n)&&n>0;
  const time=n=>Number.isFinite(n)&&n>=0&&n<=s.time;
  if(!c||config.mapId!=='snowtosea'||config.commandVersion!==1||config.economyMode!=='convoy'||s.relay||s.challenge||
    !Array.isArray(c.history)||c.history.length>8||!c.history.every(e=>e&&id(e.id)&&time(e.time)&&[0,900].includes(e.value)&&
      Array.isArray(e.escorted)&&e.escorted.length<=4&&e.escorted.every(id)))return false;
  if(c.shipId!==undefined&&!s.units.some(u=>u.id===c.shipId&&u.owner===0&&u.type==='containerShip'&&u.freight?.value>0))return false;
  if(c.task!==null){
    const a=c.task?.members;
    if(!time(c.task?.since)||!Array.isArray(a)||!a.length||a.length>4||!a.every(m=>m&&id(m.id)&&Object.hasOwn(roles,m.role)&&
      s.units.some(u=>u.id===m.id&&roles[m.role].includes(u.type)&&(m.role==='ally'?config.skirmishLayout==='teams'&&[1,4].includes(u.owner):u.owner===0)))||
      new Set(a.map(m=>m.role)).size!==a.length||new Set(a.map(m=>m.id)).size!==a.length)return false;
  }
  const r=c.run;
  return r===undefined||!!r&&config.skirmishLayout==='duel'&&!s.campaign&&['launched','delivered','lost','raided'].every(k=>integer(r[k])&&r[k]<=3)&&
    r.launched===c.history.length+Number(!!c.shipId)&&r.raided<=r.launched&&r.delivered===c.history.filter(e=>e.value>0).length&&r.lost===c.history.length-r.delivered;
}
