import { missionHTML, workshopUI } from './workshop-ui.js';
import { missionProgress } from './custom-mission.js';
import { nationUI } from './nation-ui.js';
import { coopHTML, COOP_STEPS } from './cooperative.js';
import { missionCode, parseMissionCode, reportLines, copyBrief, downloadReport } from './share-battle.js';
import { regimentHTML, assignRegiment, grade } from './regiment.js';
import { weekNumber, weeklyRule, weekStatus, bestWeek } from './weekly.js';
import { UNITS } from './data.js';
import { ActionReplay, mountReplay, clockText } from './action-replay.js';
import { canEscort, orderEscort, cancelEscort, convoyForecast, escortPlan, ESCORT_NAMES, ESCORT_LIMIT } from './convoy-command.js';

const ships = g=>g.activeUnits(0).filter(u=>UNITS[u.type].tags.includes('ship')&&!u.freight&&!u.reinforcement);
const percentage=n=>Math.max(0,Math.min(100,Math.round(n)));
const strength=u=>percentage(100*u.hp/u.maxHp);
const service=u=>u.fuelReturn||u.fuelServiceId||u.order?.type==='rearm';
const ready=u=>!service(u)&&strength(u)>=65&&(u.fuel??100)>=35&&u.ammo!==0;
const btn=(action,label,active=false)=>`<button type="button" data-ops="${action}" class="${active?'ops-main':''}">${label}</button>`;
const point=(id,label)=>`<button data-focus-id="${id}">${label} ↗</button>`;

function routeLine(g,sea) {
  const route=convoyForecast(g,sea);
  const label=sea?'海运':'空运';
  if(!route)return `<div class="ops-route"><strong>${label}</strong><span>${sea&&g.convoy?.run?.launched>=3?'本轮已发完':'无可用站点'}</span></div>`;
  const {cargo,status,value,home,eta,wait}=route;
  return `<div class="ops-route"><strong>${label}<small>＋${value}</small></strong><span>${status}${wait?' · '+wait+' 秒':''}
    <small>${eta===null?'恢复后重新估算':'预计 '+eta+' 秒后到账'}</small></span>${point(cargo?.id||home.id,cargo?'跟进':'定位')}</div>`;
}

function weekCard() {
  const n=weekNumber(),rule=weeklyRule(n);
  if(!rule)return '';
  let best=null;
  try{best=bestWeek(n,localStorage);}catch{}
  return `<button data-ops="week" class="ops-card is-week"><small>每周挑战　／　${rule.from} 起</small>
    <b>${rule.name}</b><span>${rule.brief} ${best?'本机最佳 '+clockText(best):'限时 3 分钟'}</span></button>`;
}

function convoyHTML(g) {
  const c=g.convoy, r=c?.run, task=c?.task;
  const order = task ? task.members.map(m=>({...m,unit:g.getEntity(m.id)})) : escortPlan(g);
  const options=order.map(({role,unit:u,seconds,fuel})=>u?`<label class="ops-team">
    ${task?'':`<input type="checkbox" name="post" value="${role}" checked>`}
    <span>${ESCORT_NAMES[role]}<small>${UNITS[u.type].name}${u.owner?' · 友方 '+(u.owner+1):''}</small></span>
    <span>${task?'耐久 '+strength(u)+'%':seconds+' 秒到位'}<small>${u.fuel==null?'步行':Math.floor(u.fuel)+'% 油'+(fuel?' / 需 '+fuel+'%':'')}</small></span></label>`:
    `<div class="ops-team unavailable">${ESCORT_NAMES[role]}<small>${role==='ally'?'队友忙于防守或距离较远':'暂无空闲单位'}</small></div>`).join('');
  return `<div class="ops-split"><div><h3>${g.weekly?weekStatus(g).rule.name:r?'雪松桥护航':'运输预测'}</h3>
    ${g.weekly?`<p>守住港口和指挥中心。${weekStatus(g).rule.brief}</p><div class="ops-stats">${weekStatus(g).text}　${clockText(180-g.time)}</div>
    <footer>${weekStatus(g).rule.hold?btn('pass','定位山口'):weekStatus(g).rule.oil?btn('oil','下一座油井'):''}${btn('engineer','选中工程师')}</footer>`:r?`<p>在三分钟内保住港口和指挥中心，让三艘货船中至少两艘卸货。每班都要重新安排护航。</p>
    <div class="ops-stats"><b>${r.delivered} / 2 已到</b><span>${r.lost} 损失</span><span>剩 ${clockText(Math.max(0,ESCORT_LIMIT-g.time))}</span></div>`:''}
    ${routeLine(g,true)}${routeLine(g,false)}
    <p>按直线航程和卸货进度估算。绕行、排队、遇袭都会延迟到账。</p>
    <div class="ops-log">${(c?.history||[]).slice(-3).reverse().map(e=>`<div>${clockText(e.time)}　${e.value?'货船抵港　＋'+e.value:'货船损失'}　${e.escorted.length} 支护航</div>`).join('')}</div></div>
    <div><h3>${task?'正在护航':'本班护航'}</h3><p>${task?'补给和手动指令优先，受损单位由同类空闲部队接替。':'勾选要派出的部队。保留已有命令和返航所需的动力。'}</p>
    ${options||'<p>等待可用航线。</p>'}
    <footer>${task?btn('release','解除护航'):order.some(m=>m.unit)?btn('send','派出护航编队',true):''}
    ${convoyForecast(g)?.cargo?btn('chase','随船查看'):btn('port','前往港口')}</footer></div></div>`;
}

function fleetHTML(g) {
  const all=ships(g);
  return `<h3>水面与水下舰队</h3><p>可战 ${all.filter(ready).length} 艘，共 ${all.length} 艘。点击舰名定位，单独派回整备会解除该舰的护航任务。</p>
    <footer>${all.length?btn('navy','选中可战舰艇',true)+btn('service','整备低油或空弹舰艇'):'在港口申请舰艇增援。'}</footer>
    ${all.map(u=>`<div class="ops-route">${point(u.id,UNITS[u.type].name)}<span>船体 ${strength(u)}%　${u.fuel==null?'':'油 '+Math.floor(u.fuel)+'%'}　弹 ${u.ammo??'—'}
      <small>${service(u)?'正在整备':g.convoy?.task?.members.some(m=>m.id===u.id)?'护航中':u.order?'执行指令':'待命'}</small></span>
      <button data-service="${u.id}" ${service(u)?'disabled':''}>整备</button></div>`).join('')}`;
}

export function operationsUI(state,{start,restore,online,toast,refresh,planning,candidateMode}) {
  const root=document.getElementById('operations');
  const entry=document.getElementById('ops-entry'), hud=document.getElementById('ops-hud');
  const view=root.querySelector('.ops-view'),title=root.querySelector('h2'),nav=root.querySelector('nav');
  const message=root.querySelector('output');
  let session=null, tab='', releaseView, replay=new ActionReplay();
  const workshop=workshopUI({open,view,message,close,start});
  const nation=nationUI({state,open,close,action,focus,start,restore,toast,message});
  entry.hidden=candidateMode;
  function close() {
    releaseView?.();releaseView=null;
    if(root.open)root.close();
    if(session&&session.game===state.game&&session.game.running&&!session.game.online)session.game.paused=session.paused;
    session=null;tab='';
    state.keys.clear();state.edgeScroll.reset();
  }
  root.addEventListener('cancel',e=>{e.preventDefault();close();});
  root.addEventListener('keydown',e=>e.stopPropagation());
  function open(which) {
    const g=state.game;
    if(!root.open){
      if(which!=='hub'&&g){
        if(planning()){toast('请先结束战术暂停');return;}
        session={game:g,paused:g.paused};
        if(g.running&&!g.online)g.paused=true;
        state.keys.clear();state.edgeScroll.reset();state.drag=null;
      }
      root.showModal();
    }
    releaseView?.();releaseView=null;
    tab=which;
    root.classList.toggle('is-studio',which==='studio');
    message.textContent='';
    title.textContent=which==='studio'?'玩家共创':session?(g.running?'联合指挥':'作战复盘'):'战区行动';
    const tabs=session?[...(g.customMission&&g.running?[['mission','共创任务']]:[]),...(g.nation&&g.running?[['nation','区域经营']]:[]),...(g.coop&&g.running?[['coop','协同目标']]:[]),...(canEscort(g)&&g.running?[['convoy','运输与护航']]:[]),...(g.running&&!g.online&&g.map.water?[['fleet','舰队']]:[]),...(g.running&&!g.online&&!g.map.future?[['regiment','荣誉军团']]:[]),['replay','最近 30 秒']]:[];
    nav.innerHTML=tabs.map(([key,text])=>btn(key,text,which===key)).join('');
    root.querySelector('.ops-mark').textContent=session?g.online?'联机进行中 · 不暂停':g.running?'指挥时间已暂停'+(state.renderer.weather?'　／　'+state.renderer.weather.label:''):'任务记录':'大国崛起　／　特别行动';
    if(which==='hub'){
      view.innerHTML=`<div class="ops-tiles"><button data-ops="empire" class="ops-card is-empire">
      <small>国家发展　／　三章战役</small><b>大国时代</b><span>从一口油井起步，建设五个区域，争取三种胜利。</span></button>
      <button data-ops="studio" class="ops-card is-editor"><small>玩家共创　／　编辑器</small><b>地图与任务</b><span>布置岩壁和掩体，设计任务，试打社区作品。</span></button>
      <button data-ops="start-convoy" class="ops-card is-sea">
      <small>联合指挥　／　3 分钟</small><b>雪松桥护航</b><span>派出护卫舰和战机，护送三艘货船进港。</span></button>${weekCard()}
      <button data-ops="online" class="ops-card is-coop" ${location.protocol==='file:'?'disabled':''}><small>战友集结　／　在线双人</small><b>山海守望</b><span>${location.protocol==='file:'?'离线版可用挑战码比拼。双人合作请从官网进入。':'打开大厅，选择双人战役，发送六位房间码。'}</span></button>
      <button data-ops="code" class="ops-card is-code"><small>战友集结　／　单机</small><b>挑战码</b><span>复制本周题目，或接受战友的挑战。</span></button></div>`;
    }else if(which==='studio')releaseView=workshop.mount();
    else if(which==='mission')view.innerHTML=missionHTML(g);
    else if(which==='empire')view.innerHTML=nation.intro();
    else if(which==='nation')view.innerHTML=nation.html(g);
    else if(which==='code'){
      const n=weekNumber();
      view.innerHTML=`<h3>和战友玩同一道题</h3><p>挑战码会带入相同目标和规则。在线合作请在大厅使用六位房间码。</p>
      <div class="ops-route"><strong>雪松桥护航</strong><span>DG6-SEA</span><button data-copy="DG6-SEA">复制</button></div>
      ${weeklyRule(n)?`<div class="ops-route"><strong>${weeklyRule(n).name}</strong><span>${missionCode(n)}</span><button data-copy="${missionCode(n)}">复制</button></div>`:''}
      <footer><input id="ops-code" aria-label="挑战码" placeholder="挑战码或作品码" maxlength="140"><button data-ops="accept" class="ops-main">开始挑战</button>${btn('hub','返回')}</footer>`;
    }else if(which==='coop')view.innerHTML=coopHTML(g);
    else if(which==='convoy')view.innerHTML=convoyHTML(g);
    else if(which==='fleet')view.innerHTML=fleetHTML(g);
    else if(which==='regiment')view.innerHTML=regimentHTML(g);
    else if(which==='replay')releaseView=mountReplay(view,replay,state.renderer,g);
    view.scrollTop=0;
    root.scrollTop=0;
  }
  function focus(u,select=false){
    if(!u){message.textContent='目标当前不可用';return;}
    close();
    state.renderer.centerOn(u.x,u.y);
    if(select&&u.owner===0){state.game.selectEntity(u);refresh();}
  }
  function action(fn) {
    const g=state.game;
    if(!session||session.game!==g||!g.running||g.online||session.paused||g.isControlLocked(0)){
      message.textContent='战局暂停或指令受限，暂时无法调度';return;
    }
    g.paused=false;
    try{fn();}finally{if(session)g.paused=true;}
    refresh();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b||b.disabled)return;
    const g=state.game,key=b.dataset.ops;
    if(key==='close')return close();
    if(b.matches('[data-national],[data-industry],[data-oil],[data-province]'))return nation.click(b);
    if(['hub','studio','mission','empire','nation','code','coop','convoy','fleet','regiment','replay'].includes(key))return open(key);
    if(b.dataset.copy)return copyBrief(b.dataset.copy,view,message);
    if(key==='accept'){
      try{const opts=parseMissionCode(view.querySelector('#ops-code').value);close();start(opts);}
      catch(e){message.textContent=e.message;}
      return;
    }
    if(key==='online'){close();return online();}
    if(key==='week'){close();return start({convoyRun:true,week:weekNumber()});}
    if(key==='start-convoy'){close();return start({convoyRun:true});}
    if(!session||!g)return;
    if(g.coop){
      if(key==='mark'){
        const id=g.selected.find(id=>g.getEntity(id)?.owner===0);
        if(!id||!g.issue('coop-mark',{id})){message.textContent='先在地图上选择我方单位';return;}
        close();return;
      }
      if(key==='ally-mark')return focus(g.coop.markers[1-g.coopSeat]);
      if(key==='coop-goal')return focus(g.coop.chapter===1?g.beacons.find(s=>s.id==='combined-valley'):g.activeUnits(0,'containerShip')[0]||g.ownedBuildings(0,'dock')[0]);
    }
    if(b.dataset.focusId)return focus(g.getEntity(+b.dataset.focusId),tab==='fleet'||tab==='regiment');
    if(key==='pass')return focus(g.beacons.find(s=>s.id==='snow-pass'));
    if(key==='oil')return focus(g.oil.find(s=>s.owner!==0));
    if(key==='engineer')return focus(g.activeUnits(0,'engineer')[0],true);
    if(key==='port')return focus(g.ownedBuildings(0,'dock')[0]);
    if(key==='chase'){
      const cargo=convoyForecast(g)?.cargo;
      if(cargo){focus(cargo);state.renderer.startField(false,cargo);}
      return;
    }
    action(()=>{
      if(key==='assign'||key==='unassign'){
        const number=Number(view.querySelector('#reg-number').value);
        if(key==='assign'&&(!Number.isInteger(number)||number<1||number>99)){message.textContent='请输入 1 至 99 的整数';return;}
        const n=assignRegiment(g,key==='assign'?number:0);open('regiment');
        message.textContent=n?'已更新 '+n+' 个单位的番号':'请先在地图上选择部队';
      }
      if(b.dataset.group){
        const units=g.activeUnits(0).filter(u=>u.regiment===Number(b.dataset.group));
        if(units.length){g.selected=units.map(u=>u.id);focus(units[0]);}
      }
      if(key==='send'){
        const roles=Array.from(view.querySelectorAll('input:checked'),box=>box.value);
        if(!orderEscort(g,roles)){message.textContent='请至少勾选一支可用部队';return;}
        const route=convoyForecast(g);focus(route.cargo||route.target);toast('已派出本班护航编队，手动指挥优先');
      }
      if(key==='release'){cancelEscort(g);open('convoy');}
      if(key==='navy'){
        const units=ships(g).filter(ready);
        if(!units.length){message.textContent='当前没有可战舰艇';return;}
        g.selected=units.map(u=>u.id);focus(units[0]);
      }
      if(key==='service'||b.dataset.service){
        let n=0;
        for(const u of ships(g)){
          if(service(u)||(key==='service'?(u.fuel??100)>35&&u.ammo!==0:u.id!==+b.dataset.service))continue;
          if(g.requestResupply(u)||service(u)){g.overrideEscort(u);n++;}
        }
        open('fleet');message.textContent=n?'已安排 '+n+' 艘舰艇整备':'没有需要整备的舰艇，或缺少可用港口';
      }
    });
  });
  function board() {
    const g=state.game;
    if(!g||!g.running||planning()||!document.getElementById('modal').classList.contains('hidden'))return;
    open(g.customMission?'mission':g.nation?'nation':g.coop?'coop':canEscort(g)?'convoy':g.map.water&&!g.online?'fleet':!g.online&&!g.map.future?'regiment':'replay');
  }
  entry.onclick=()=>open('hub');
  hud.onclick=board;
  document.getElementById('modal-content').addEventListener('click',e=>{
    if(e.target.closest('[data-work-copy]')&&state.game?.customMission){
      const box=root.ownerDocument.querySelector('#modal-content .ops-report');
      copyBrief(state.game.customMission.code,box,box.querySelector('output'));
    }
    if(e.target.closest('[data-brief]')&&state.game){
      const root=e.target.closest('.ops-report');
      if(e.target.closest('[data-brief]').dataset.brief==='file')downloadReport(state.game,state.renderer);
      else copyBrief(reportLines(state.game).join('\n'),root,root.querySelector('output'));
    }
    if(e.target.closest('[data-ops-replay]')&&state.game)open('replay');
  });
  function sync(g) {
    hud.hidden=!g.running||!!state.renderer?.field||planning();
    if(hud.hidden)return;
    if(g.customMission){
      hud.textContent=missionProgress(g);
      hud.classList.remove('needs-escort');
      return;
    }
    if(g.nation)return nation.sync(g,hud);
    const r=g.convoy?.run;
    if(g.coop){
      hud.textContent=g.coop.markers[1-g.coopSeat]?'队友标记 ↗':'战役 '+(g.coop.chapter+1)+'/3 · '+COOP_STEPS[g.coop.chapter].name;
      hud.classList.remove('needs-escort');
      if(tab==='coop'&&view.dataset.state!==JSON.stringify([g.coop.chapter,Math.floor(g.coop.hold),g.coop.received,g.coop.markers])){
        view.dataset.state=JSON.stringify([g.coop.chapter,Math.floor(g.coop.hold),g.coop.received,g.coop.markers]);
        open('coop');
      }
      return;
    }
    const short=g.weekly?weekStatus(g).rule.name+' · '+clockText(180-g.time):r?`护航 ${r.delivered}/2 · ${clockText(Math.max(0,ESCORT_LIMIT-g.time))}`:canEscort(g)?'联合指挥':'战区';
    const f=r&&convoyForecast(g);
    const detail=f?(f.cargo&&!g.convoy.task?'待护航':f.reason||f.status):'';
    const text=short+(detail?'　'+detail:'');
    if(hud.textContent!==text)hud.textContent=text;
    hud.classList.toggle('needs-escort',!!f&&!g.convoy.task&&f.wait<=12);
  }
  return {open,board,close,sync,remix:workshop.remix,
    record:g=>replay.record(g),
    begin(g,fresh){nation.begin(g,fresh);replay=new ActionReplay();replay.record(g);sync(g);
      if(fresh&&g.customMission)open('mission');
      if(fresh&&g.convoy?.run){const p=g.ownedBuildings(0,'dock')[0];state.renderer.centerOn(p.x,p.y);open('convoy');}
    },
    review(g){close();replay.record(g,true);hud.hidden=true;},
    result(g){
      const r=g.convoy?.run;
      let extra=g.customMission?`<p>${g.map.name} · 用时 ${clockText(g.time)}　<button class="secondary-btn" data-work-copy>复制作品码</button></p>`:'';
      if(g.weekly){
        const {rule,text}=weekStatus(g);
        let best;
        try{best=bestWeek(rule.n,localStorage,g.winner===0?g.time:0);}catch{}
        extra=`<p>${text}　用时 ${clockText(g.time)}${best?'　本机最佳 '+clockText(best):''}</p>`;
      }
      const vets=g.activeUnits(0).filter(u=>grade(u)>=2).length;
      if(vets)extra+=`<p>${vets} 名老兵和精锐存活至战斗结束。</p>`;
      return extra+(r&&!g.weekly?`<p>雪松桥护航 · 已抵港 ${r.delivered} 艘，损失 ${r.lost} 艘。海运到账 ${g.logistics[0].seaDelivered||0} 资金。</p>`:'')+
        '<div class="ops-report"><button class="secondary-btn" data-ops-replay>复盘最近 30 秒</button><button class="secondary-btn" data-brief="copy">复制战报</button><button class="secondary-btn" data-brief="file">保存战报图</button><output role="status"></output></div>';
    }
  };
}
