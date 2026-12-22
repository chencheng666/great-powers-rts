import { UNITS } from './data.js';

// 每个兵种至多晋升三级，同时保留原有的指挥方向和装备差异。
export const RANKS = [
  {name:'新兵',threshold:0},{name:'熟练',threshold:60},{name:'老兵',threshold:150},{name:'精锐',threshold:300}
];
export const TRADITIONS = {
  china:{name:'坚守',label:'步兵和防空车',tags:['infantry'],types:['aa']},
  russia:{name:'钢铁',label:'装甲和火箭炮',tags:['armor'],types:['rocket']},
  nato:{name:'长空',label:'固定翼战机',tags:['jet'],types:[]},
  asia:{name:'乘潮',label:'水面舰艇和潜艇',tags:['ship'],types:[]},
  middleeast:{name:'游骑',label:'无人机和侦察车',tags:['drone'],types:['scout','elite']}
};

export const isRegular = (g,u)=>!!u&&u.kind==='unit'&&!g.multiplayer&&!u.temporaryUntil&&!u.swarmParentId&&
  !g.map.future&&!UNITS[u.type].tags.includes('logistics')&&u.type!=='harvester';
export const grade = u=>u?.merit>=300?3:u?.merit>=150?2:u?.merit>=60?1:0;
export const veteranFactor = (g,u)=>g.multiplayer||!u.merit?1:1+grade(u)*.04;
export const corpsLabel = u=>u.regiment?'第 '+String(u.regiment).padStart(2,'0')+' 团':'未编入';
export function unitTitle(g,u){
  return u.owner===0&&isRegular(g,u)?(u.regiment?corpsLabel(u)+' · ':'')+RANKS[grade(u)].name:'';
}
export function assignRegiment(g,number) {
  if(!g.running||g.paused||g.isControlLocked(0)||!Number.isInteger(number)||number<0||number>99)return 0;
  let count=0;
  for(const id of new Set(g.selected)){
    const u=g.getEntity(id);
    if(!isRegular(g,u)||u.owner!==0||u.hp<=0||u.embarkedIn)continue;
    if(number)u.regiment=number;else delete u.regiment;
    count++;
  }
  return count;
}
export function earnMerit(g,u,points) {
  if(!points||!isRegular(g,u)||u.hp<=0||g.sandbox||u.merit>=300)return;
  const rule=TRADITIONS[g.players[u.owner].faction];
  const bonus=rule&&(rule.types.includes(u.type)||rule.tags.some(t=>UNITS[u.type].tags.includes(t)));
  const old=grade(u);
  u.merit=Math.min(300,(u.merit||0)+Math.round(points*(bonus?1.25:1)));
  if(u.owner===0&&grade(u)>old&&grade(u)>=2&&g.time>=(g.nextPromotionNotice??0)){
    g.events.notice?.((u.regiment?corpsLabel(u)+' ':'')+UNITS[u.type].name+' 晋升'+RANKS[grade(u)].name);
    g.nextPromotionNotice=g.time+6;
  }
}

export function validRegiment(u,map) {
  if(u.merit===undefined&&u.regiment===undefined)return true;
  return isRegular({map},u)&&(u.merit===undefined||Number.isInteger(u.merit)&&u.merit>=0&&u.merit<=300)&&
    (u.regiment===undefined||u.owner===0&&Number.isInteger(u.regiment)&&u.regiment>0&&u.regiment<=99);
}

export function regimentHTML(g) {
  const units=g.activeUnits(0).filter(u=>isRegular(g,u));
  const selected=units.filter(u=>g.selected.includes(u.id));
  const tradition=TRADITIONS[g.players[0].faction];
  const groups=[...new Set(units.map(u=>u.regiment).filter(Boolean))].sort((a,b)=>a-b);
  const roster=units.filter(u=>u.merit||selected.includes(u)).sort((a,b)=>(b.merit||0)-(a.merit||0)||a.id-b.id);
  return `<div class="ops-split"><div><h3>部队番号</h3><p>在战场框选部队，再指定 01 到 99 的番号。相同番号的部队可以一键集结，原快捷编队保留。</p>
    <div class="ops-reg"><input id="reg-number" type="number" inputmode="numeric" min="1" max="99" step="1" aria-label="番号" value="${selected[0]?.regiment||1}">
    <button data-ops="assign" class="ops-main" ${selected.length?'':'disabled'}>编入 ${selected.length} 个单位</button><button data-ops="unassign" ${selected.length?'':'disabled'}>移出</button></div>
    ${groups.map(n=>{
      const members=units.filter(u=>u.regiment===n);
      return `<div class="ops-route"><strong>${corpsLabel(members[0])}</strong><span>${members.length} 在场，共 ${members.filter(u=>grade(u)>=2).length} 名老兵及精锐</span><button data-group="${n}">选中 ↗</button></div>`;
    }).join('')}
    <h3 style="margin-top:22px">${tradition?.name||'作战'}传统</h3><p>${tradition?tradition.label+'获得额外 25% 战功。':''}命中与击毁敌军、完成护航可以积累战功。每升一级火力提升 4%，上限 12%。存档保留，阵亡后失去。</p>
    </div><div><h3>军团名册</h3>
    <div class="ops-stats">${RANKS.map((r,i)=>`<span>${r.name} ${units.filter(u=>grade(u)===i).length}<small>${r.threshold} 战功</small></span>`).join('')}</div>
    ${roster.length?roster.map(u=>`<div class="ops-route"><span>${UNITS[u.type].name}<small>${corpsLabel(u)} · ${RANKS[grade(u)].name}</small></span>
    <b>${u.merit||0}</b><button data-focus-id="${u.id}">定位 ↗</button></div>`).join(''):'<p>选择部队或取得战功后，名单会出现在这里。</p>'}</div></div>`;
}
