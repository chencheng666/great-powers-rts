import { LIMITS, MODES, TRIGGERS, ACTIONS, FUNDS, WAVES, parseWork, workCode } from './workshop.js';

export const HOLD_SECONDS=30;
const intervals=[0,60,35];
export const missionGoal=w=>[
  '派工程师接管信标并连续守住 '+HOLD_SECONDS+' 秒',
  '保护己方指挥中心，直到倒计时结束',
  '在规定时间内摧毁对方指挥中心'
][w.goal];
export const ruleText=w=>w.when?TRIGGERS[w.when]+'时，'+ACTIONS[w.effect]:'无额外事件';
export function initCustomMission(g,w){
  g.customMission={code:workCode(w),hold:0,waves:0,fired:false};
  g.blueprint=w;
  for(const side of [0,1]){
    g.players[side].credits=FUNDS[w.budget];
    for(let i=0;i<2;i++)g.spawnUnit(side,'engineer',side?1640:600,side?885+i*40:555-i*40);
  }
}
export function missionProgress(g){
  const w=g.blueprint,m=g.customMission;
  return MODES[w.goal]+' · 剩余 '+Math.max(0,Math.ceil(LIMITS[w.time]-g.time))+' 秒'+(w.goal===0?' · 已守 '+Math.floor(m.hold)+'/'+HOLD_SECONDS+' 秒':'');
}
function reinforce(g,attack,types){
  const side=attack?1:0;
  const target=g.blueprint.goal===0?g.beacons[0]:g.ownedBuildings(0,'hq')[0];
  for(const [i,type] of types.entries()){
    const u=g.spawnUnit(side,type,side?1730:510,side?920+i*48:520-i*48);
    if(attack)u.order={type:type==='engineer'?'capture':'attackMove',x:target.x,y:target.y,...(type==='engineer'?{targetId:target.id}:{})};
  }
}
export function updateCustomMission(g,dt) {
  const w=g.blueprint,m=g.customMission,duration=LIMITS[w.time],controlled=g.beacons[0].owner===0;
  if(!g.ownedBuildings(0,'hq').length)return g.endGame(1);
  if(!g.ownedBuildings(1,'hq').length)return g.endGame(0);
  if(w.goal===0){
    m.hold=controlled?Math.min(HOLD_SECONDS,m.hold+dt):0;
    if(m.hold>=HOLD_SECONDS-1e-6)return g.endGame(0);
  }
  if(g.time+1e-6>=duration)return g.endGame(w.goal===1?0:1);
  if(!m.fired&&w.when&&[false,controlled,g.oil.some(o=>o.owner===0),g.time>=duration/2][w.when]){
    m.fired=true;
    if(w.effect===0)g.players[0].credits+=1200;
    else if(w.effect===1)reinforce(g,false,['tank']);
    else if(w.effect===2)reinforce(g,false,['engineer','rifle','rifle']);
    else reinforce(g,true,['tank','rifle']);
    g.events.notice?.('任务事件 · '+ACTIONS[w.effect]);
  }
  const every=intervals[w.pressure];
  if(every&&g.time>=every*(m.waves+1)){
    m.waves++;
    reinforce(g,true,[m.waves%2?'rifle':'tank','rifle',...(w.goal===0?['engineer']:[])]);
    g.events.notice?.('第 '+m.waves+' 批敌军已从对方基地出发');
  }
}
export function validCustomMission(m,config,s,map){
  if(m===undefined)return true;
  const w=parseWork(m.code);
  if(!m||config.mapId!=='valley'||config.battlefieldScale!==1||config.nuclearEnabled||config.victoryMode!=='control'||
    config.difficulty!=='standard'||config.sandbox||config.economyMode!=='convoy'||s.challenge||s.campaign||s.weekly||s.coop||s.nation||s.relay||s.convoy||
    s.time>=LIMITS[w.time]||!Number.isFinite(m.hold)||m.hold<0||m.hold>=HOLD_SECONDS||m.hold>s.time+.001||w.goal!==0&&m.hold!==0||
    !Number.isInteger(m.waves)||m.waves!==(w.pressure?Math.floor(s.time/intervals[w.pressure]):0)||
    typeof m.fired!=='boolean'||!w.when&&m.fired||s.resourceSites?.length!==map.resources.length)return false;
  return ['oil','beacons'].every(k=>s[k].every((entity,i)=>entity.id===map[k][i].id&&entity.x===map[k][i].x&&entity.y===map[k][i].y));
}
export const missionBrief=w=>`${missionGoal(w)}。指挥中心失守即失败，摧毁敌方指挥中心可提前获胜。双边初始资金 ${FUNDS[w.budget]}，${WAVES[w.pressure]}。${ruleText(w)}。`;
