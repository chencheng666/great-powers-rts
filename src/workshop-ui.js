import {
  TOOLS, MODES, THEMES, SKIES, FUNDS, LIMITS, WAVES, TRIGGERS, ACTIONS, BLUEPRINTS,
  atCell, writable, point, blankWork, place, workCode, parseWork, workName
} from './workshop.js';
import { ruleText, missionGoal, missionBrief, missionProgress } from './custom-mission.js';
import { boardSVG, toolIcon } from './workshop-board.js';
import { canConnect, readDraft, writeDraft, readShelf, updateShelf, fetchWorks, submitWork } from './workshop-library.js';
import { copyBrief } from './share-battle.js';

const button=(key,label,main=false)=>`<button data-studio="${key}" class="${main?'ops-main':''}">${label}</button>`;
const select=(w,key,title,items)=>`<label>${title}<select data-field="${key}" aria-label="${title}">${items.map((s,i)=>`<option value="${i}" ${w[key]===i?'selected':''}>${s}</option>`).join('')}</select></label>`;
const inventory=shared=>{try{return readShelf(localStorage,shared);}catch{return [];}};
const symbols=['岩壁挡路并遮挡视野','掩体降低步兵所受伤害','陆上单位停留后获得资金','派工程师接管，提供电力与资金','点击空格移动争夺目标','点击空格移动第一口油井','点击空格移动第二口油井','点击地物将其移除'];
function missionFields(w){
  return `<div class="work-fields">
    ${select(w,'goal','胜利条件',MODES)}${select(w,'time','时限',LIMITS.map(n=>n+' 秒'))}
    ${select(w,'theme','地貌',THEMES)}${select(w,'weather','天气',SKIES)}
    ${select(w,'budget','双方资金',FUNDS)}${select(w,'pressure','对手兵力',WAVES)}
    ${select(w,'when','触发一次',TRIGGERS)}${w.when?select(w,'effect','事件效果',ACTIONS):''}
    </div><p class="work-summary">${missionGoal(w)}。${ruleText(w)}。</p>`;
}
export function missionHTML(g){
  const w=g.blueprint;
  return `<div class="ops-split"><div class="work-mini">${boardSVG(w)}</div><div><h3>${workName(w)}</h3>
    <strong class="nation-goal">${missionProgress(g)}</strong><p>${missionBrief(w)}</p>
    <p>${g.customMission.fired?'事件已触发。':''} 金旗是信标，水滴是油井。选工程师，右击目标或触屏点按即可接管。</p>
    <footer><button data-copy="${g.customMission.code}">复制作品码</button><button data-ops="close" class="ops-main">继续作战</button></footer></div></div>`;
}

export function workshopUI({open,view,message,close,start}) {
  let work=readDraft()||BLUEPRINTS[0],tool=0,cursor=130,history=[],redo=[],current='edit',busy=false;
  let repaint=()=>{};
  function step(next,record=true){
    const code=workCode(next);
    if(workCode(work)===code)return;
    if(record){history.push(work);if(history.length>50)history.shift();redo=[];}
    work=next;
    message.textContent=writeDraft(code)?'':'本机空间不足，请复制作品码保存';
    repaint();
  }
  function editor(){
    return `<div class="work-grid">
      <section class="work-left">
        <div class="work-top"><h3>${workName(work)}</h3><span>${work.cells.length} / 40</span></div>
        <div class="work-board" tabindex="0" role="group" aria-label="地图编辑区，方向键移动，空格放置，删除键擦除">${boardSVG(work,true)}</div>
        <div class="work-tools">${TOOLS.map((t,i)=>`<button data-tool="${i}" aria-pressed="${i===tool}">${toolIcon(i)}${t}</button>`).join('')}</div>
        <small class="work-hint">${symbols[tool]}。选择工具后点亮色格，右键擦除。</small>
      </section>
      <section class="work-right"><h3>任务与规则</h3>${missionFields(work)}
        <footer>${button('undo','撤销')}${button('redo','重做')}${button('blank','空白地图')}</footer>
        <footer>${button('save','存入本机')}${button('copy','复制作品码')}${button('play','试打任务',true)}</footer>
        ${canConnect()?`<footer class="work-publish">${button('confirm',inventory(true).includes(workCode(work))?'从社区撤回':'提交到社区')}</footer>`:'<small>离线模式可复制作品码，在官网导入后分享。</small>'}
        <div class="work-confirm" hidden></div>
      </section>
    </div>`;
  }
  function library(){
    return `<div class="work-import"><input aria-label="导入作品码" placeholder="粘贴 DG6-M1- 开头的作品码" maxlength="140">${button('import','导入编辑')}</div>
      <h3>起步模板</h3><div class="work-cards">${BLUEPRINTS.map(w=>card(workCode(w))).join('')}</div>
      <h3>本机作品</h3><div class="work-cards">${inventory(false).map(code=>card(code,'local')).join('')||'<p>在编辑器点「存入本机」，可保留 24 份不同的作品。</p>'}</div>`;
  }
  function card(code,type,id) {
    const w=parseWork(code);
    return `<section class="work-card">
      ${boardSVG(w)}<strong>${id?'#'+id+'　':''}${workName(w)}</strong>
      <small>${LIMITS[w.time]} 秒 · ${SKIES[w.weather]} · ${w.cells.length} 个地物</small>
      <footer><button data-remix="${code}">${type==='local'?'编辑':'改编'}</button><button data-trial="${code}">试打</button>
      ${type==='local'?`<button data-unsave="${code}">移除</button>`:type==='shared'?`<button data-copy="${code}">复制码</button>`:''}
      </footer>
    </section>`;
  }
  function community(){
    return `<div class="work-top"><h3>最近分享</h3>${button('community','刷新作品')}</div>
      <p>可先试打，再点「改编」另存自己的版本。只展示最近 60 份作品。</p>
      <div data-community class="work-cards"><p>正在连接作品库…</p></div>`;
  }
  function drawCursor(){
    const marker=view.querySelector('#work-cursor'),p=point(cursor);
    marker?.setAttribute('transform',`translate(${p.x} ${p.y})`);
    if(marker)marker.closest('.work-board').setAttribute('aria-description',`${cursor%20} 列 ${Math.floor(cursor/20)} 行，${TOOLS[atCell(work,cursor)]||'空格'}，当前工具 ${TOOLS[tool]}`);
  }
  function paint(id,k){
    try{cursor=id;step(place(work,id,k));drawCursor();}
    catch(error){message.textContent=error.message;}
  }
  function play(code){
    close();start({mapId:'valley',workCode:code});
  }
  function mount(){
    current='edit';
    const controller=new AbortController(),signal=controller.signal;
    let listRequest;
    const draw=()=>{
      const previous=view.querySelector(':focus');
      const field=previous?.dataset.field,wasBoard=previous?.classList.contains('work-board');
      view.innerHTML=`<div class="work-nav">${button('edit','地图与任务',current==='edit')}${button('library','模板与本机',current==='library')}${button('community','社区作品',current==='community')}<button data-ops="hub">战区行动 ↗</button></div>`+
        (current==='edit'?editor():current==='library'?library():community());
      if(current==='edit'){
        view.querySelector('[data-studio="undo"]').disabled=!history.length;
        view.querySelector('[data-studio="redo"]').disabled=!redo.length;
        drawCursor();
        if(wasBoard)view.querySelector('.work-board').focus({preventScroll:true});
        if(field)view.querySelector(`[data-field="${field}"]`)?.focus({preventScroll:true});
      }else if(current==='community'){
        const target=view.querySelector('[data-community]');
        if(!canConnect()){target.innerHTML='<p>离线时可用「模板与本机」导入战友发来的作品码，社区作品请前往官网查看。</p>';return;}
        listRequest?.abort();listRequest=new AbortController();
        const request=listRequest,timeout=setTimeout(()=>request.abort(),9500);
        fetchWorks(listRequest.signal).then(rows=>{
          target.innerHTML=rows.map(row=>card(row.code,'shared',row.id)).join('')||'<p>还没有公开作品。欢迎从地图与任务中提交第一份作品。</p>';
        }).catch(()=>{target.innerHTML='<p>暂时无法载入社区作品，可以继续编辑或导入作品码。</p>';}).finally(()=>clearTimeout(timeout));
      }
    };
    repaint=draw;
    draw();
    view.addEventListener('change',event=>{
      const k=event.target.dataset.field;
      if(!k)return;
      const next={...work,[k]:Number(event.target.value)};
      if(!next.when)next.effect=0;
      step(next);
    },{signal});
    view.addEventListener('keydown',e=>{
      if(!e.target.closest('.work-board'))return;
      const movement={ArrowRight:1,ArrowLeft:-1,ArrowUp:-20,ArrowDown:20}[e.key];
      if(movement){
        e.preventDefault();
        const next=cursor+movement;
        if(writable(next)){cursor=next;drawCursor();}
      }else if([' ','Enter','Backspace','Delete'].includes(e.key)){
        e.preventDefault();paint(cursor,[' ','Enter'].includes(e.key)?tool:7);
      }
    },{signal});
    view.addEventListener('contextmenu',e=>{
      const hit=e.target.closest('[data-slot]');
      if(hit){e.preventDefault();paint(+hit.dataset.slot,7);}
    },{signal});
    view.addEventListener('click',async e=>{
      const target=e.target.closest('[data-slot],button');
      if(!target||target.disabled)return;
      const d=target.dataset,k=d.studio;
      message.textContent='';
      if(d.slot)return paint(+d.slot,tool);
      if(d.tool){
        tool=+d.tool;
        for(const b of view.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(+b.dataset.tool===tool));
        view.querySelector('.work-hint').textContent=symbols[tool]+'。选择工具后点亮色格，右键擦除。';
        drawCursor();return;
      }
      try{
        if(['edit','library','community'].includes(k)){current=k;draw();view.closest('dialog').scrollTop=0;return;}
        if(k==='blank'){step(blankWork());return;}
        if(k==='undo'&&history.length){redo.push(work);step(history.pop(),false);return;}
        if(k==='redo'&&redo.length){history.push(work);step(redo.pop(),false);return;}
        if(d.remix||k==='import'){
          const w=parseWork(d.remix||view.querySelector('.work-import input').value.trim());
          current='edit';step(w);draw();view.closest('dialog').scrollTop=0;return;
        }
        if(k==='copy')return copyBrief(workCode(work),view,message);
        if(k==='play'||d.trial)return play(d.trial||workCode(work));
        if(k==='save'){
          updateShelf(localStorage,workCode(work));message.textContent='已保存，可从「模板与本机」打开';return;
        }
        if(d.unsave){
          if(target.textContent==='移除'){target.textContent='确认移除';return;}
          updateShelf(localStorage,d.unsave,false);draw();return;
        }
        if(k==='confirm'){
          const box=view.querySelector('.work-confirm');
          const remove=inventory(true).includes(workCode(work));
          box.hidden=false;
          box.innerHTML=`<p>${remove?'撤回后将从社区列表移除。已经复制的作品码仍能用于试打。':'社区中的所有玩家都能查看并改编这张地图。只提交地图参数和任务规则，使用此浏览器可撤回。'}</p>
          ${button(remove?'remove':'submit',remove?'确认撤回':'确认公开分享',true)} ${button('edit','取消')}`;
          box.scrollIntoView({block:'nearest'});return;
        }
        if((k==='remove'||k==='submit')&&!busy){
          busy=true;target.disabled=true;
          const code=workCode(work);
          try{
            const data=await submitWork(code,k==='remove');
            if(!signal.aborted){draw();message.textContent=data.removed?'已从社区撤回':'已提交社区作品 #'+data.id;}
          }finally{busy=false;target.disabled=false;}
        }
      }catch(error){if(!signal.aborted)message.textContent=error.name==='Error'?error.message:'本机存储不可用，请复制作品码保存';}
    },{signal});
    return ()=>{controller.abort();listRequest?.abort();repaint=()=>{};};
  }
  return {mount,remix(code){open('studio');step(parseWork(code));}};
}
