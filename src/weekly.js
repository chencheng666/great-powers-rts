// 北京时间周一零点轮换。用整数周标识任务，跨年、离线和导入旧挑战时取同一组规则。
const DAY=86400000, BASE=Date.UTC(2026,0,5)-8*3600000;
const WEEK_KEY='gp-operations-weeks-v1';
const rotation=[
  {name:'风雪空桥',brief:'完成 3 班空运和 1 班海运。',air:3,sea:1},
  {name:'守望山口',brief:'用工程师接管雪岭山口，连续驻守 25 秒并完成 1 班海运。',hold:25,sea:1},
  {name:'燃料接力',brief:'同时控制两座油井，让 2 艘货船卸货。',oil:2,sea:2},
  {name:'双港交班',brief:'守住港口，完成 2 班海运和 4 班空运。',air:4,sea:2}
];
export const weekNumber=(now=Date.now())=>Math.floor((now-BASE)/(DAY*7));
export const legalWeek=n=>Number.isInteger(n)&&n>=0&&n<5200;
export function weeklyRule(n) {
  if(!legalWeek(n))return null;
  const from=new Date(BASE+8*3600000+n*DAY*7).toISOString().slice(0,10);
  return {...rotation[n%rotation.length],from,n};
}
export function beginWeek(g,week) {
  if(!legalWeek(week))return;
  g.weekly={week,hold:0,air:0};
  g.spawnUnit(0,'engineer',1080,1270);
}
export function weekStatus(g){
  const w=g.weekly,rule=weeklyRule(w.week);
  const oil=g.oil.filter(o=>o.owner===0).length;
  const delivered=g.convoy.run.delivered;
  const parts=['海运 '+delivered+'/'+rule.sea];
  if(rule.air)parts.push('空运 '+w.air+'/'+rule.air);
  if(rule.hold)parts.push('山口 '+Math.floor(w.hold)+'/'+rule.hold+' 秒');
  if(rule.oil)parts.push('油井 '+oil+'/'+rule.oil);
  return {rule,text:parts.join(' · '),done:delivered>=rule.sea&&oil>=(rule.oil||0)&&w.hold>=(rule.hold||0)&&w.air>=(rule.air||0)};
}
export function checkWeek(g,dt) {
  const w=g.weekly;
  w.hold=g.beacons.find(s=>s.id==='snow-pass')?.owner===0?Math.min(25,w.hold+dt):0;
  const {rule,done}=weekStatus(g);
  if(!g.ownedBuildings(0,'dock').length||!g.ownedBuildings(0,'hq').length||3-g.convoy.run.lost<rule.sea)g.endGame(3);
  else if(done||g.time>=180)g.endGame(done?0:3);
}
export function validWeek(w,s) {
  return w===undefined||!!w&&!!s.convoy?.run&&legalWeek(w.week)&&Number.isFinite(w.hold)&&w.hold>=0&&w.hold<=Math.min(s.time,25)&&
    Number.isInteger(w.air)&&w.air>=0&&w.air<=6&&w.air*720<=(s.logistics?.[0]?.delivered||0);
}
export function bestWeek(week,storage,win=0){
  if(!legalWeek(week))return null;
  try{
    const data=JSON.parse(storage.getItem(WEEK_KEY)||'{}');
    const old=Number.isFinite(data[week])&&data[week]>0&&data[week]<=180.1?data[week]:null;
    if(!win||!Number.isFinite(win)||win<0||win>180.1||old&&win>=old)return old;
    data[week]=win;
    const recent=Object.entries(data).filter(([key])=>legalWeek(+key)).slice(-52);
    storage.setItem(WEEK_KEY,JSON.stringify(Object.fromEntries(recent)));
    return win;
  }catch{return null;}
}
