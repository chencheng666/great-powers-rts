import { sheltered } from './trenches.js';
import { TacticalPlan, FORMATIONS, troops, canPlan, firstVoyagePoint } from './tactical-plan.js';
import { inCover } from './tactical-rules.js';
import { UNITS } from './data.js';

const $ = id => document.getElementById(id);
const touch = () => matchMedia('(pointer: coarse)').matches;
const note = (id,text) => { if ($(id).textContent!==text) $(id).textContent=text; };
const voyageKey = 'gp-first-voyage-v3';

export function frontlineUI(state,{toast,refresh,clear,stage}) {
  let plan=null, opening=null, preview=null, previewAt=0, seen=false;
  const planning = () => !!plan && plan.game===state.game;
  const closeTray = () => {
    $('formation-panel').hidden=true;
    $('formation-btn').setAttribute('aria-expanded','false');
  };
  function closeOpening(reason) {
    if (opening && reason) {
      seen=true;
      try { localStorage.setItem(voyageKey,reason); } catch { /* 当前会话仍可关闭。 */ }
      if (reason==='skip') stage('voyageSkip');
    }
    opening=null;
    $('snow-opening').hidden=true;
  }
  function reset() {
    plan=null; preview=null; previewAt=0;
    closeTray(); closeOpening();
    $('tactical-panel').hidden=true;
    $('battlefield').classList.remove('planning');
    $('tactical-btn').setAttribute('aria-pressed','false');
  }
  function start(game, fresh) {
    reset();
    const single=!game.online && !game.multiplayer;
    $('tactical-btn').hidden=!single;
    $('formation-btn').hidden=!single;
    if (!fresh || !single || !game.map.snowToSea || game.nation || game.convoy?.run || game.relay || game.campaign || game.challenge || game.sandbox) return;
    try { seen ||= !!localStorage.getItem(voyageKey); } catch { /* 无痕窗口仅记录本次。 */ }
    const ship=game.activeUnits(0,'patrol')[0];
    if (seen || !ship) return;
    opening={game,ship,point:firstVoyagePoint(game,ship),delivered:game.logistics[0].delivered};
    $('snow-opening').hidden=false;
    $('snow-opening-focus').hidden=false;
    $('snow-opening-sail').hidden=!opening.point;
    note('snow-opening-close','跳过');
    note('snow-opening-tip','护送物资进港。先让巡逻艇驶入河谷。');
    stage('voyageShown');
  }
  $('snow-opening-close').onclick=()=>closeOpening(opening?.moved?'done':'skip');
  function focusShip() {
    if (!opening || opening.doneAt || planning() || opening.game.paused || opening.ship.hp<=0) return false;
    const {ship,game}=opening;
    game.orderMode=null;game.placingBuilding=false;game.pendingAbility=false;game.pendingNuclear=false;game.pendingCruise=null;clear();
    game.selectEntity(ship);
    state.renderer.centerOn(ship.x,ship.y);
    opening.focused=true;
    stage('voyageFocus');
    note('snow-opening-tip',touch()?'轻点附近水面，也可以点「启航」。':'右键点击附近水面，也可以点「启航」。');
    return true;
  }
  $('snow-opening-focus').onclick=focusShip;
  $('snow-opening-sail').onclick=()=>{
    if (!focusShip()) return;
    const {ship,game}=opening;
    const point=firstVoyagePoint(game,ship);
    if (!point) { note('snow-opening-tip','近岸航道拥挤，选一片空旷水面或稍后重试。'); return; }
    game.orderMode=null; game.placingBuilding=false; game.pendingAbility=false;
    issue(point);
    clear();
  };
  function track(ordered = null) {
    if (!opening || opening.moved || opening.origin) return;
    const {ship,game}=opening;
    if ((ordered ? ordered.has(ship.id) : game.selected.includes(ship.id)) && ['move','attackMove','patrol'].includes(ship.order?.type)) {
      opening.origin={x:ship.x,y:ship.y,time:game.time};
      opening.focused=false;
      stage('voyageOrder');
      note('snow-opening-tip','已下令，等待巡逻艇驶离。');
    }
  }
  function progress() {
    if (!opening) return;
    const {game,ship,origin}=opening;
    if (game!==state.game || !game.running || game.time>90) {closeOpening(); return;}
    if (ship.hp<=0 && !opening.doneAt) {
      $('snow-opening-sail').hidden=true;$('snow-opening-focus').hidden=true;
      note('snow-opening-tip','巡逻艇已损失。点「基地」返回，选中港口后可申请新的巡逻艇。');
      opening.doneAt=game.time+6;
    }
    if (opening.doneAt) {if (game.time>=opening.doneAt) closeOpening(ship.hp>0?'done':null);return;}
    if (!origin) return;
    if (!opening.moved && Math.hypot(ship.x-origin.x,ship.y-origin.y)>=30) {
      opening.moved=true;
      $('snow-opening-focus').hidden=true;
      stage('voyageMoved');
      $('snow-opening-sail').hidden=true;
      note('snow-opening-close','收起');
      note('snow-opening-tip','巡逻艇已出发。守住港口和机场，运输船或飞机卸货后资金自动到账。');
    } else if (!opening.moved && game.time-origin.time>5) {
      opening.origin=null; opening.point=firstVoyagePoint(game,ship);
      $('snow-opening-sail').hidden=!opening.point;
      note('snow-opening-tip','巡逻艇还没驶离，请换片水面或重新启航。');
    }
    const received=game.logistics[0].delivered-opening.delivered;
    if (opening.moved && received>0 && !opening.doneAt) {
      note('snow-opening-tip','首航完成 · 已卸货 +'+received+' 资金。接下来可派工程师占领油井。');
      note('snow-opening-close','完成');
      stage('voyageDone');
      opening.doneAt=game.time+6;
    }
  }
  function displayPlan() {
    note('plan-forecast',touch() && !plan.steps.length ? '先选部队，点「移动」或「攻击」，再点地图标出路线。可以切换部队继续规划。' : plan.forecast);
    const list=$('plan-steps');
    list.replaceChildren();
    plan.steps.forEach((step,index)=>{
      const row=document.createElement('li');
      const label=document.createElement('button');
      label.textContent=(index+1)+'   '+(step.attack?'攻击移动':'移动')+'  ·  '+step.ids.length+' 单位'+'  ·  '+FORMATIONS[step.formation];
      label.title='查看航点';
      label.onclick=()=>state.renderer.centerOn(step.x,step.y);
      row.append(label);
      for (const [symbol,delta,verb] of [['↑',-1,'上移'],['↓',1,'下移'],['×',0,'删除']]) {
        const btn=document.createElement('button');
        btn.textContent=symbol;btn.setAttribute('aria-label',verb+'第'+(index+1)+'个航点');
        btn.disabled=!!delta && !plan.steps[index+delta];
        btn.onclick=()=>{
          const error=plan.edit(index,delta);
          if(error) toast(error,true); else displayPlan();
        };
        row.append(btn);
      }
      list.append(row);
    });
    list.scrollTop=list.scrollHeight;
    note('plan-go',plan.steps.length?'执行 '+plan.steps.length+' 条':'继续');
  }
  function toggle(execute=true) {
    const g=state.game;
    if (!g || g.online || g.multiplayer || !g.running || !$('modal').classList.contains('hidden')) return;
    if (planning()) {
      if (execute) {
        const error=plan.execute();
        if (error) {toast(error,true);return;}
        if (plan.steps.length) {
          const ids=plan.routes;
          track(ids);
          stage('planIssued');
        }
      }
      plan=null; g.paused=false;
    } else {
      if (g.paused || !canPlan(g)) {toast('当前无法规划，请先解除暂停或等待指挥链路恢复');return;}
      if (state.renderer.field) state.renderer.endField();
      g.paused=true; plan=new TacticalPlan(g);
      displayPlan(); stage('planOpened');
    }
    $('battlefield').classList.toggle('planning',!!plan);
    $('tactical-panel').hidden=!plan;
    $('tactical-btn').setAttribute('aria-pressed',String(!!plan));
    g.placingBuilding=false;g.pendingAbility=false;g.pendingNuclear=false;g.pendingCruise=null;g.orderMode=null;
    state.drag=null;state.renderer.dragBox=null;state.keys.clear();
    closeTray();clear();refresh();
  }
  $('tactical-btn').onclick=()=>toggle();
  $('plan-go').onclick=()=>toggle();
  $('plan-cancel').onclick=()=>toggle(false);
  $('formation-btn').onclick=()=>{
    if (!$('formation-panel').hidden) {closeTray();return;}
    $('formation-panel').hidden=false;
    $('formation-btn').setAttribute('aria-expanded','true');
    sync();
  };
  $('formation-close').onclick=closeTray;
  $('escort-btn').onclick=()=>{
    const g=state.game;
    if (!g || g.paused || g.online || g.isControlLocked(0))return;
    if (!troops(g).length) {toast('请先选择执行护卫的部队');return;}
    g.orderMode='escort';g.placingBuilding=false;g.pendingAbility=false;g.pendingNuclear=false;g.pendingCruise=null;
    clear();closeTray();
    toast('点击同层己方领队，护卫会跟随它。手动移动或停止可解除。');
  };
  for (const b of document.querySelectorAll('[data-formation]')) b.onclick=()=>{
    state.game.formationMode=b.dataset.formation;
    previewAt=0;sync();
  };
  $('smart-cover').onchange=e=>{state.game.smartCover=e.target.checked;previewAt=0;sync();};
  // 规划中只让选队、规划、镜头操作通过。生产和不可撤销的即时指令留到恢复后。
  document.addEventListener('click',e=>{
    if (!planning() || !$('modal').classList.contains('hidden')) return;
    const b=e.target.closest('button,select,input,a');
    if (!b || b.closest('#tactical-panel,#formation-panel,#tactical-btn,#formation-btn,#move-btn,#attack-btn,#all-btn,#same-type-btn,#cancel-order-btn,#toolbar-toggle,#home-btn,#pan-map-btn,#zoom-in-btn,#zoom-out-btn,#battle-view-btn,#fullscreen-btn,#sidebar-btn,#mobile-more-btn')) return;
    e.stopImmediatePropagation();e.preventDefault();
    if (b.id==='pause-btn') toggle(); else toast('请先执行或取消战术规划');
  },true);
  function sync() {
    const g=state.game;
    progress();
    if (!g || g.online || $('formation-panel').hidden) return;
    $('smart-cover').checked=g.smartCover!==false;
    $('escort-btn').hidden=planning();
    for (const b of document.querySelectorAll('[data-formation]')) b.setAttribute('aria-pressed',String(b.dataset.formation===(g.formationMode||'square')));
    const units=troops(g),foot=units.filter(u=>UNITS[u.type].tags.includes('infantry')),escorts=units.filter(u=>u.escort);
    note('formation-status',(units.length?'已选 '+units.length+' 个单位':'请先选择部队')+(foot.length?' · 掩体内 '+foot.filter(u=>inCover(g.map,u)||sheltered(g,u)).length+'/'+foot.length:'')+(escorts.length?' · 护卫中 '+escorts.length:''));
  }
  function issue(point,append=false) {
    const g=state.game,attack=g.orderMode==='attackMove';
    closeTray();
    if (planning()) {
      const message=plan.add(point.x,point.y,attack);
      if (message) toast(message,true); else displayPlan();
      g.orderMode=null;
    } else {
      g.command(point.x,point.y,attack,0,append);
      track();
    }
  }
  function draw(now) {
    const g=state.game,r=state.renderer;
    if (!g || g.online || r.field || !r.overlay || !g.running) return;
    const aim=['move','attackMove'].includes(g.orderMode) && r.pointer && g.selected.length;
    const point=opening?.focused && !opening.moved && !plan && !opening.origin && opening.point;
    if (!aim) preview=null;
    if (!aim && !point && !plan?.steps.length) return;
    const ctx=r.overlay;
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px sans-serif';
    if (plan?.steps.length) drawPlan(r,ctx,plan);
    if (point) {
      const p=r.worldToScreen(point.x,point.y);
      marker(ctx,p,'航',16,'#97ffe7');
    }
    if (aim) {
      if (!preview || now>=previewAt) {
        const planned=plan?.steps.length ? troops(g).map(u=>{
          const end=plan.routes.get(u.id)?.orders.at(-1);
          return end ? {...u,x:end.x,y:end.y} : u;
        }) : null;
        preview=g.previewFormation(r.pointer.x,r.pointer.y,planned);
        previewAt=now+90;
      }
      for (const slot of preview.slots) {
        const p=r.worldToScreen(slot.x,slot.y);
        marker(ctx,p,slot.blocked?'×':'',slot.blocked?8:5,slot.blocked?'#ffa684':slot.covered?'#81ffbd':'#ceedff');
      }
      if (preview.slots.length) {
        const p=r.worldToScreen(r.pointer.x,r.pointer.y);
        const label=preview.blocked?'落点受阻 '+preview.blocked:preview.infantry?'预计进入掩体 '+preview.covered+'/'+preview.infantry:preview.adjusted?'已按地形调整落点':'';
        if(label){ctx.fillStyle='#0b1a20de';ctx.fillRect(p.x-68,p.y-42,136,23);ctx.fillStyle='#edfffa';ctx.fillText(label,p.x,p.y-30);}
      }
    }
    ctx.restore();
  }
  return {start,reset,toggle,planning,issue,draw,sync,closeTray};
}
function marker(ctx,p,text,size,color) {
  ctx.fillStyle='#10222cd9';ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(p.x,p.y,size,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=color;ctx.fillText(text,p.x,p.y);
}
function drawPlan(r,ctx,plan) {
  const ends=new Map();
  plan.steps.forEach((step,i)=>{
    const p=r.worldToScreen(step.x,step.y),color=step.attack?'#ffbd85':'#83efe3';
    const u=plan.routes.get(step.ids[0]).unit;
    const a=ends.get(u.id)||r.worldToScreen(u.x,u.y);
    ctx.setLineDash([5,5]);ctx.strokeStyle=color;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);
    marker(ctx,p,i+1,12,color);
    for (const id of step.ids) ends.set(id,p);
  });
}
