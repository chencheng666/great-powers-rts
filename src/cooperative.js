// 两个连接共用一方视野与经济，保留各自的房间席位用于重连和协作标记。
export const COOP_PROTOCOL='joint-watch-v1';
export const COOP_STEPS=[
  {name:'接通航线',brief:'保护港口和指挥中心，接收第一批 900 资金。'},
  {name:'立足山海',brief:'派工程师接管任意一座信标，连续控制 20 秒。'},
  {name:'护送归航',brief:'再接收一艘货船，同时守住至少一座信标 45 秒。'}
];
export function initCooperation(g) {
  if(g.mapId!=='confluence'||!g.multiplayer||!g.isAI(1)||g.isAI(0))throw Error('协作战区配置不匹配');
  g.coop={chapter:0,hold:0,seaBase:0,received:0,sea:0,markers:[null,null],since:0};
  g.spawnUnit(0,'engineer',590,1925);
  g.spawnUnit(0,'aa',717,2080);
}
export function updateCooperation(g,dt) {
  const c=g.coop,r=g.logistics[0];
  c.received=r.delivered;c.sea=r.seaDelivered||0;
  if(!g.ownedBuildings(0,'hq').length||!g.ownedBuildings(0,'dock').length){g.endGame(1);return;}
  if(!g.ownedBuildings(1,'hq').length){g.endGame(0);return;}
  if(c.chapter>0)c.hold=g.beacons.some(s=>s.owner===0)?Math.min(45,c.hold+dt):0;
  if(c.chapter===0&&c.received>=900||c.chapter===1&&c.hold>=20){
    c.chapter++;c.hold=0;c.seaBase=c.sea;c.since=g.time;
  }else if(c.chapter===2&&c.hold>=45&&c.sea-c.seaBase>=900)g.endGame(0);
  for(const [i,m] of c.markers.entries())if(m&&g.time>=m.until)c.markers[i]=null;
}
export function coopMark(g,seat,id) {
  if(!g?.coop||!g.running||g.paused||![0,1].includes(seat)||!Number.isSafeInteger(id))return false;
  const u=g.getEntity(id);
  if(!u||u.owner!==0||u.embarkedIn||!(u.hp>0)||g.coop.markers[seat]?.until>g.time+9)return false;
  g.coop.markers[seat]={x:Math.round(u.x),y:Math.round(u.y),until:g.time+12};
  return true;
}
export function coopProgress(c) {
  return c.chapter===0?'到账 '+c.received+'/900':c.chapter===1?'驻守 '+Math.floor(c.hold)+'/20 秒':
    '驻守 '+Math.floor(c.hold)+'/45 秒 · 海运 '+(c.sea-c.seaBase)+'/900';
}
export function coopHTML(g) {
  const c=g.coop,other=c.markers[1-g.coopSeat],step=COOP_STEPS[c.chapter];
  return `<h3>双人战役 · 山海守望</h3>
  <p>你们共享资金、视野和指挥权。房主可以负责陆上推进，队友可以负责海上运输。操作同一单位时，以最后到达的有效命令为准。</p>
  <div class="ops-stats">${COOP_STEPS.map((s,i)=>`<span>${i+1}　${s.name}<small>${i<c.chapter?'已完成':i===c.chapter?'进行中':'等待中'}</small></span>`).join('')}</div>
  <h3 style="margin-top:20px">${step.name}</h3><p>${step.brief}　${coopProgress(c)}</p>
  <footer><button class="ops-main" data-ops="mark">标记选中单位的位置</button>
  <button data-ops="ally-mark" ${other?'':'disabled'}>查看队友标记</button>
  <button data-ops="coop-goal">定位本段目标</button></footer>
  <p>选择一支我方部队或建筑即可发送位置。标记保留 12 秒。全程保护指挥中心和港口，摧毁电脑的指挥中心也能获胜。合作局不计入对战胜负。</p>`;
}
