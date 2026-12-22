import { snowLandConnected } from './snow-to-sea.js';

// 连续战役只结转经营状态。领地、运输和部队始终取自正在运行的战局。
export const NATION_STAGES=['立足雪岭','连通河谷','大国时代'];
export const NATION_GOALS={second:1800,trade:3600,growth:1000,defend:35,union:90,blockade:120};
const G=NATION_GOALS;
export const DISTRICTS=['雪岭首府','雪岭山口','河谷枢纽','草原驿站','芦洲河口','港岛航标'];
export const INDUSTRIES=[
  {name:'商港',effect:'每级额外返还运输收入的 10%'},
  {name:'修造所',effect:'每级为周围 500 范围的己方单位每秒修复 4 点生命'},
  {name:'学府',effect:'每级每秒额外积累 2 点发展度'}
];
export const NATION_OUTCOMES={trade:'商贸兴国',union:'区域联盟',command:'全线突破',lost:'首府失守',blockade:'区域封锁'};
export function initNation(g) {
  g.nation={chapter:0,since:0,base:0,received:0,trade:0,growth:0,hold:0,enemyHold:0,pulse:0,
    districts:DISTRICTS.map(()=>({type:-1,level:0}))};
  for(let i=0;i<3;i++)g.spawnUnit(0,'engineer',1230+i*48,1010);
}
export function districtSite(g,index){
  return index===0?g.ownedBuildings(0,'hq')[0]:g.beacons[index-1];
}
export const levelPrice=level=>[600,1000][level];
export function invest(g,index,type) {
  if(!g.nation||!g.running||g.paused||g.isControlLocked(0)||!Number.isInteger(index)||!Number.isInteger(type)||!INDUSTRIES[type])return false;
  const d=g.nation.districts[index],p=g.players[0];
  if(!d||districtSite(g,index)?.owner!==0||d.level>=2||d.level&&d.type!==type||p.credits<levelPrice(d.level))return false;
  p.credits-=levelPrice(d.level);
  d.type=type;d.level++;
  return true;
}
export function dispatchEngineer(g,site) {
  if(!g.nation||!g.running||g.paused||g.isControlLocked(0)||!site||site.owner===0||(!g.beacons.includes(site)&&!g.oil.slice(0,2).includes(site)))return null;
  const idle=g.activeUnits(0,'engineer').filter(u=>!u.order&&!u.embarkedIn&&!u.landTransportId&&!u.reinforcement&&u.stunUntil<=g.time&&snowLandConnected(g.map,site,u));
  const dist=u=>Math.hypot(u.x-site.x,u.y-site.y);
  const chosen=idle.sort((a,b)=>dist(a)-dist(b))[0];
  if(!chosen||g.activeUnits(0,'engineer').some(u=>u.order?.type==='capture'&&u.order.targetId===site.id))return null;
  chosen.path=[];chosen.pathTimer=0;chosen.targetId=null;
  chosen.order={type:'capture',targetId:site.id,x:site.x,y:site.y};
  return chosen;
}
export function nationProgress(g){
  const n=g.nation;
  const owned=g.beacons.filter(b=>b.owner===0).length, oil=g.oil.some(s=>s.owner===0);
  const built=n.districts.slice(1).filter((d,i)=>d.level&&g.beacons[i].owner===0).length;
  const supply=g.logistics[0].delivered-n.base;
  const brief=n.chapter===0?`首府 ${n.districts[0].level?'已建':'待建'} · 油井 ${oil?'已接管':'待接管'} · 到账 ${supply}/900`:
    n.chapter===1?`外区开发 ${built} 处 · 维持 ${Math.floor(n.hold)}/${G.defend} 秒 · 新到账 ${supply}/${G.second}`:
    `发展度 ${Math.floor(n.growth)} · 控区 ${owned}/5 · 联盟 ${Math.floor(n.hold)}/${G.union} 秒`;
  return {owned,oil,built,supply,brief};
}
function end(g,outcome) {
  g.nation.outcome=outcome;
  g.endGame(['lost','blockade'].includes(outcome)?g.players.find(p=>p.side!==0&&!p.eliminated).side:0);
}
export function updateNation(g,dt) {
  const n=g.nation;
  if(!districtSite(g,0))return end(g,'lost');
  if(!g.buildings.some(b=>b.owner!==0&&b.type==='hq'&&b.hp>0))return end(g,'command');
  const incoming=g.logistics[0].delivered-n.received;
  n.received+=incoming;
  n.pulse+=dt;
  const pulse=n.pulse>=1;
  if(pulse)n.pulse-=1;
  for(let i=0;i<n.districts.length;i++) {
    const {level,type}=n.districts[i];
    if(!level)continue;
    const site=districtSite(g,i);
    if(site?.owner!==0)continue;
    n.growth+=level*dt*(type===2?3:1);
    if(type===0&&incoming>0) {
      const bonus=incoming*level/10;
      n.trade+=bonus;
      g.players[0].credits+=bonus;
    }
    if(type===1&&pulse)for(const u of g.units){
      if(u.owner===0&&u.hp>0&&!u.embarkedIn&&u.hp<u.maxHp&&(u.x-site.x)**2+(u.y-site.y)**2<=250000)u.hp=Math.min(u.maxHp,u.hp+4*level);
    }
  }
  const {oil,owned,built,supply}=nationProgress(g);
  if(n.chapter===1)n.hold=built?Math.min(G.defend,n.hold+dt):0;
  if(n.chapter===2){
    n.hold=owned>=3?Math.min(G.union,n.hold+dt):0;
    n.enemyHold=g.beacons.filter(b=>b.owner!=null&&b.owner!==0).length>=3?Math.min(G.blockade,n.enemyHold+dt):0;
    if(n.hold>=G.union)return end(g,'union');
    if(n.enemyHold>=G.blockade)return end(g,'blockade');
    if(built>=2&&supply>=G.trade&&n.growth>=G.growth)return end(g,'trade');
    return;
  }
  if(n.chapter===0?(!oil||!n.districts[0].level||supply<900):n.hold<G.defend||supply<G.second)return;
  n.chapter++;n.since=g.time;n.base=n.received;n.hold=0;
  g.players[0].credits+=750;
  const home=districtSite(g,0);
  g.spawnUnit(0,'engineer',home.x+150,home.y-110);
  // 对手从自己的基地出发争夺桥头，不凭空出现在玩家背后。
  const enemy=g.players.find(p=>p.side!==0&&!p.eliminated),base=g.ownedBuildings(enemy.side,'hq')[0];
  const target=g.beacons[n.chapter===1?0:1];
  for(const [i,type] of (n.chapter===1?['rifle','engineer']:['tank','rifle','engineer']).entries()){
    const u=g.spawnUnit(enemy.side,type,base.x-260-i*54,base.y+80);
    u.order=type==='engineer'?{type:'capture',targetId:target.id,x:target.x,y:target.y}:{type:'attackMove',x:target.x,y:target.y};
  }
  g.events.notice?.(NATION_STAGES[n.chapter]+' · 获得 750 资金和一名工程师');
}

export function validNation(n,config,s) {
  if(n===undefined)return true;
  const finite=v=>Number.isFinite(v)&&v>=0;
  if(!n||config.mapId!=='snowtosea'||config.skirmishLayout!=='duel'||config.victoryMode!=='control'||config.commandVersion!==1||
    config.sharedArsenal||config.strategicEnabled!==false||config.nuclearEnabled||config.difficulty!=='standard'||s.campaign||s.convoy?.run||s.weekly||s.relay||s.challenge||s.customMission||s.coop)return false;
  return [0,1,2].includes(n.chapter)&&n.outcome===undefined&&[n.base,n.received,n.since,n.hold,n.enemyHold,n.trade,n.growth,n.pulse].every(finite)&&
    n.pulse<1.01&&n.base<=n.received&&n.received===s.logistics[0].delivered&&n.since<=s.time&&n.hold<=(n.chapter===2?G.union:G.defend)&&n.enemyHold<=G.blockade&&n.trade<=n.received*1.2+.01&&
    n.growth<=s.time*36+.01&&Array.isArray(n.districts)&&n.districts.length===DISTRICTS.length&&n.districts.every(d=>d&&
      (d.level===0?d.type===-1:[1,2].includes(d.level)&&[0,1,2].includes(d.type)));
}
