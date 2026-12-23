import { canDig, canEnter, digPlan, digSpeed, inTrench, startDig, startRepair } from './trenches.js';

const el=id=>document.getElementById(id);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const setText=(node,text)=>{ if(node.textContent!==text)node.textContent=text; };

export function trenchUI(state,{toast,refresh,clear,frontline}) {
  const dig=el('dig-btn'),enter=el('trench-btn'),repair=el('repair-trench-btn'),panel=el('dig-panel');
  let draft=[],stroke=null,owner=null,chosen='',plan=null;
  const troops=g=>g.selected.map(id=>g.getEntity(id)).filter(u=>canEnter(u)&&u.owner===0);
  function sync() {
    const g=state.game;
    const units=g.running&&!g.map.future&&!g.spectator&&!frontline.planning()?troops(g):[];
    const workers=units.filter(canDig),busy=workers.find(u=>u.order?.type==='dig');
    const count=units.filter(u=>inTrench(g,u)).length;
    enter.hidden=!units.length;
    dig.hidden=!workers.length;
    const job=workers.find(u=>u.order?.type==='repairTrench')?.order;
    repair.hidden=!workers.length||![...g.collapsedTrenches].some(([x,y,a,b])=>
      g.hasExploredFor(0,x,y)&&g.hasExploredFor(0,a,b));
    setText(repair.querySelector('span'),job?'修 '+Math.floor(100*(job.index+job.progress)/job.points.length)+'%':'修壕');
    setText(enter.querySelector('span'),count?'壕内'+count:'入壕');
    enter.classList.toggle('occupied',!!count);
    setText(dig.querySelector('span'),busy?Math.floor(100*busy.order.index/(busy.order.points.length-1))+'%':'挖壕');
    if(['dig','trench','repairTrench'].includes(g.orderMode)&&(owner!==g||chosen!==g.selected.join()||
      (g.orderMode==='dig'?dig:g.orderMode==='trench'?enter:repair).hidden||g.placingBuilding||g.pendingAbility||g.isControlLocked(0)))g.orderMode=null;
    repair.classList.toggle('active',g.orderMode==='repairTrench');
    dig.classList.toggle('active',g.orderMode==='dig');
    enter.classList.toggle('active',g.orderMode==='trench');
    panel.hidden=g.orderMode!=='dig';
    if(panel.hidden){draft=[];stroke=null;plan=null;return;}
    plan=draft.length>=2?digPlan(g,draft):null;
    const tip=el('dig-tip');
    tip.classList.toggle('invalid',!!plan?.error);
    const speed=Math.max(...workers.map(digSpeed));
    setText(tip,plan?.error || (plan?Math.round(plan.length)+' 米 · 净挖掘约 '+Math.ceil(plan.length/speed)+' 秒 · 可继续加点':
      draft.length?'继续点地面转弯，右键撤点':'拖画或依次点地面，靠近已有战壕可接续'));
    el('dig-back').disabled=!draft.length;
    el('dig-start').disabled=!plan?.points||g.paused;
  }
  function close() {
    state.game.orderMode=null;
    clear();sync();refresh();
  }
  function begin(mode) {
    const g=state.game;
    if(!g||g.paused||!g.running||g.isControlLocked(0)||frontline.planning())return;
    if(g.orderMode===mode)return close();
    if(g.spectator||g.map.future||!troops(g).some(mode==='trench'?canEnter:canDig))return;
    owner=g;chosen=g.selected.join();draft=[];stroke=null;
    frontline.closeTray();clear();
    g.placingBuilding=g.pendingAbility=g.pendingNuclear=false;g.pendingCruise=null;g.orderMode=mode;
    if(mode==='repairTrench')toast('点橙色断口，步兵会依次修好相邻壕段');
    if(mode==='trench')toast('点亮起的战壕进入或沿壕移动，向壕外下移动令即可离开');
    sync();refresh();
  }
  function confirm() {
    const g=state.game;
    sync();
    if(g.orderMode!=='dig'||el('dig-start').disabled)return;
    const ok=g.online?g.issue('dig',{points:draft,selected:[...g.selected]}):startDig(g,draft);
    if(!ok)return toast('无法开工，请检查起点是否可达',true);
    close();
  }
  function undo(){draft.pop();sync();}
  repair.onclick=()=>begin('repairTrench');
  dig.onclick=()=>begin('dig');
  enter.onclick=()=>begin('trench');
  el('dig-start').onclick=confirm;
  el('dig-cancel').onclick=close;
  el('dig-back').onclick=undo;
  function add(p,min) {
    if(draft.length>=24||draft.length&&dist(draft.at(-1),p)<min)return;
    draft.push({x:p.x,y:p.y});sync();
  }
  function cancelStroke() {
    if(stroke){draft.length=stroke.before;stroke=null;sync();}
  }
  function down(p) {
    if(state.game.orderMode!=='dig')return false;
    stroke={before:draft.length};
    add(p,10);
    return true;
  }
  function move(p) {
    if(!stroke||state.game.orderMode!=='dig')return;
    add(p,36);
  }
  function up(p,button) {
    const g=state.game;
    if(button!==0&&button!==2)return false;
    if(g.orderMode==='dig'){
      if(button===2)undo();
      else if(stroke)add(p,10);
      stroke=null;
      return true;
    }
    if(g.orderMode==='repairTrench'){
      const ok=g.online?g.issue('repair-trench',{x:p.x,y:p.y,selected:[...g.selected]}):startRepair(g,p);
      if(ok)close();
      else toast('请点选步兵能抵达的橙色断口',true);
      return true;
    }
    if(g.orderMode!=='trench')return false;
    g.command(p.x,p.y);close();
    return true;
  }
  function key(k) {
    if(k==='d'){begin('dig');return true;}
    if(state.game.orderMode!=='dig')return false;
    if(k==='enter')confirm();
    else if(k==='backspace')undo();
    else return false;
    return true;
  }
  function draw() {
    const g=state.game,r=state.renderer;
    if(!g?.running||r.field||!r.overlay||g.map.future)return;
    const ctx=r.overlay,screen=p=>r.worldToScreen(p.x,p.y);
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    function line(points,color,dash=false,width=3){
      if(points.length<2)return;
      ctx.beginPath();
      for(const [i,v] of points.entries()){
        const p=screen(v);
        if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
      }
      ctx.setLineDash(dash?[7,5]:[]);
      ctx.strokeStyle='#061716aa';ctx.lineWidth=width+2;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([]);
    }
    if(['trench','dig'].includes(g.orderMode)){
      const highlight=(x,y,u,v)=>{
        if(g.hasExploredFor(0,x,y)&&g.hasExploredFor(0,u,v))line([{x,y},{x:u,y:v}],'#7ef0ceaf',false,4);
      };
      for(const group of [g.fixedSections,g.earthworks])for(const s of group)if(!g.collapsedTrenches.has(s))highlight(...s);
    }
    const selected=troops(g);
    if(g.orderMode==='trench'||selected.some(canDig)){
      const marks=[];
      for(const [x,y,a,b] of g.collapsedTrenches){
        if(!g.hasExploredFor(0,x,y)||!g.hasExploredFor(0,a,b))continue;
        line([{x,y},{x:a,y:b}],'#ff993e',false,5);
        const m=screen({x:(x+a)/2,y:(y+b)/2});
        if(!marks.some(q=>dist(q,m)<32))marks.push(m);
      }
      for(const {x,y} of marks){
        ctx.beginPath();ctx.moveTo(x-5,y-5);ctx.lineTo(x+5,y+5);
        ctx.moveTo(x-5,y+5);ctx.lineTo(x+5,y-5);
        ctx.strokeStyle='#532608';ctx.lineWidth=5;ctx.stroke();
        ctx.strokeStyle='#ffe1a7';ctx.lineWidth=2;ctx.stroke();
      }
    }
    for(const u of selected){
      const o=u.order;
      if(o?.type==='repairTrench')line([u,...o.points.slice(o.index)],'#ffbf72',true,2);
      if(o?.type==='dig')line(o.points.slice(o.index),'#ffce79',true);
      if(o?.type==='trench')line([u,...o.route],'#93ffda',true,2);
    }
    if(g.orderMode==='dig'&&draft.length){
      const color=plan?.error?'#ff866b':'#7dffdb';
      const points=plan?.points||draft;
      line(points,color,false,4);
      if(r.pointer&&dist(draft.at(-1),r.pointer)>10&&draft.length<24&&!state.touchPoints.size)
        line([points.at(-1),r.pointer],digPlan(g,[...draft,r.pointer]).error?'#ff866b':color,true,2);
      for(const v of draft){
        const p=screen(v);
        ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);
        ctx.fillStyle='#102723';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
      }
    }
    ctx.restore();
  }
  return {sync,down,move,up,draw,key,cancelStroke};
}
