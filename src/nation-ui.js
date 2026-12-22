import { NATION_STAGES, NATION_GOALS as G, DISTRICTS, INDUSTRIES, districtSite, levelPrice, nationProgress, invest, dispatchEngineer } from './nation-campaign.js';
import { encodeStoredSave, parseSave } from './savegame.js';

const slot='great-powers-nation-chapter-1';
const stageName=i=>['一','二','三'][i]+'　'+NATION_STAGES[i];
function nationMap(g,active){
  const {map,world}=g;
  // 使用战局自身的岸线、桥梁和信标位置，不显示迷雾中的敌方单位。
  return `<div class="nation-map" aria-label="雪岭入海区域图">
    <svg viewBox="0 0 7680 5760" aria-hidden="true">
      <defs>
        <linearGradient id="n-land" x2=".28" y2="1">
          <stop stop-color="#688992"/><stop offset=".31" stop-color="#375657"/><stop offset=".8" stop-color="#23453f"/><stop offset="1" stop-color="#4d5e4f"/>
        </linearGradient>
        <pattern id="n-grid" width="640" height="640" patternUnits="userSpaceOnUse"><path d="M640 0H0V640" fill="none" stroke="#afdedc" stroke-width="12" opacity=".24"/></pattern>
      </defs>
      ${map.islands.map(i=>`<polygon points="${i.points.join(' ')}" stroke="#639597" stroke-width="28" fill="url(#n-land)"/>`).join('')}
      ${map.bridges.map(b=>`<path d="M${b.x1} ${b.y1+90}H${b.x2}" stroke="#afc5b0" stroke-width="70"/>`).join('')}
      <rect width="7680" height="5760" fill="url(#n-grid)"/>
      <path d="M800 1320L2920 1020L2890 2730L3100 4150L4020 5030M2890 2730L4910 2330" stroke="#bfe7d0" stroke-width="22" stroke-dasharray="100 70" opacity=".7" fill="none"/>
      ${g.oil.map(s=>`<circle cx="${s.x}" cy="${s.y}" r="84" fill="${s.owner===0?'#87fdec':'#ebc580'}"/>`).join('')}
    </svg>
    ${DISTRICTS.map((name,i)=>{
      const s=districtSite(g,i),held=s?.owner===0;
      if(!s)return '';
      return `<button data-province="${i}" aria-pressed="${i===active}" class="${held?'is-held':''}" style="left:${Math.max(14,s.x/world.width*100)}%;top:${s.y/world.height*100}%">${name}${held&&g.nation.districts[i].level?' · '+g.nation.districts[i].level:''}</button>`;
    }).join('')}
    <small>● 油井　／　青色为己方</small>
  </div>`;
}
function brief(g) {
  const {chapter,enemyHold}=g.nation,{brief,built,supply}=nationProgress(g);
  const text=[
    '在首府选择一项产业。派工程师接管一口油井，同时保护机场与港口，等待补给到账。',
    '在首府以外接管并开发至少一座信标，维持开发区和运输。敌人正向雪岭山口推进，记得派兵驻防。',
    `守住首府，留意河谷的反击。三条路线任选其一。敌方连续占领三处信标 ${G.blockade} 秒将形成封锁。`
  ][chapter];
  return `<h3>第${stageName(chapter).replace('　','章　')}</h3><p>${text}</p>
    <div class="nation-goal">${brief}</div>
    ${chapter===2?`<p>商贸兴国　外区开发 ${built}/2 · 新到账 ${supply}/${G.trade} · 发展度达到 ${G.growth}<br>区域联盟　控制三座信标 ${G.union} 秒<br>全线突破　摧毁对方指挥中心</p>`:''}
    ${enemyHold?`<strong>区域封锁警报　${Math.floor(enemyHold)}/${G.blockade} 秒</strong>`:''}`;
}
function areaPanel(g,i){
  const d=g.nation.districts[i],site=districtSite(g,i);
  const owner=site?.owner===0,busy=site&&g.activeUnits(0,'engineer').some(e=>e.order?.targetId===site.id);
  const price=levelPrice(d.level),industry=INDUSTRIES[d.type];
  const details=owner?
    (d.level?`<p>${industry.name} · ${d.level} 级　${industry.effect}。${d.level===2?'已达最高等级。':''}</p>`:'<p>每级每秒获得 1 点发展度。选定产业后可以升到 2 级，失去控制时停产，收复后恢复。</p>')+
    (price?INDUSTRIES.map((item,index)=>industry&&d.type!==index?'':`<button class="nation-invest" data-industry="${index}" ${g.players[0].credits<price?'disabled':''}><span>${industry?'升级':''}${item.name}<small>${item.effect}</small></span><b>${price}</b></button>`).join(''):''):
    `<p>${i===5?'港岛隔海，需要先用登陆舰或运输机将工程师运到岛上。':'工程师抵达后会驻守于此，接管信标。派一队士兵跟上，守住这片区域。'}</p>
    <button data-national="send" class="ops-main" ${busy?'disabled':''}>${busy?'接管途中':'派工程师接管'}</button>`;
  return `<div class="nation-head"><h3>${DISTRICTS[i]}</h3><button data-national="focus">前往现场 ↗</button></div>${details}`;
}
export function nationUI({state,open,close,action,focus,start,restore,toast,message}) {
  let active=0,stage=-1,current=null;
  function save(g) {
    try{
      localStorage.setItem(slot,encodeStoredSave(g.toSave({...state.renderer.commandView(),groups:state.groups})));
      return true;
    }catch{toast('章节进度未能写入本机，可用存档菜单导出文件',true);return false;}
  }
  function intro() {
    let checkpoint;
    try{const text=localStorage.getItem(slot);if(text)checkpoint=parseSave(text)?.state.nation;}catch{}
    return `<div class="ops-split"><div><div class="nation-cover"></div><h3>大国时代　／　连续战役</h3><p>在雪岭入海与一名电脑对手争夺五个区域。部队、损伤、补给与产业跨章保留。摧毁敌方指挥中心可提前获胜，己方首府失守则战役结束。</p></div>
    <div>${['发展首府，接管油井，接通运输。','开发外区，迎击对手的反攻。','发展贸易、联合区域，或直取指挥中心。'].map((s,i)=>`<div class="ops-route"><strong>${stageName(i)}</strong><small>${s}</small></div>`).join('')}
    <p>第二、三章开始时自动保存到专属进度。也可以在区域面板手动存进度，下次写入会替换这个位置。</p>
    <footer>${checkpoint?`<button data-national="resume" class="ops-main">继续 · ${NATION_STAGES[checkpoint.chapter]}</button>`:''}<button data-national="new" class="${checkpoint?'':'ops-main'}">开始新战役</button><button data-ops="hub">返回</button></footer></div></div>`;
  }
  function html(g) {
    const n=g.nation;
    return `<div class="ops-split"><div>${brief(g)}${nationMap(g,active)}
      <small>选择区域查看产业或派人接管。按 J 随时回来。</small></div><div>
      <div class="ops-stats"><span>${Math.floor(g.players[0].credits)}<small>可用资金</small></span><span>${Math.floor(n.growth)}<small>发展度</small></span><span>+${Math.floor(n.trade)}<small>商港累计</small></span></div>
      ${areaPanel(g,active)}
      ${!g.oil.some(o=>o.owner===0)?`<footer>${g.oil.slice(0,2).map((o,i)=>`<button data-oil="${i}" ${g.activeUnits(0,'engineer').some(e=>e.order?.targetId===o.id)?'disabled':''}>接管${i?'河谷':'雪岭'}油井</button>`).join('')}</footer>`:''}
      <footer><button data-national="save">存入专属进度</button><button data-ops="close" class="ops-main">返回战场</button></footer>
    </div></div>`;
  }
  function click(b){
    const g=state.game,k=b.dataset.national;
    if(k==='resume'){
      try {
        const save=parseSave(localStorage.getItem(slot));
        if(!save.state.nation)throw Error();
        close();restore(save);
      }catch{message.textContent='无法读取大国时代进度，可从存档菜单导入备份';}
      return;
    }
    if(k==='new'){close();start({nation:true});return;}
    if(!g?.nation)return;
    if(b.hasAttribute('data-province')){active=+b.dataset.province;return open('nation');}
    if(k==='save'){if(save(g))message.textContent='已保存至本机 · '+NATION_STAGES[g.nation.chapter];return;}
    if(k==='focus')return focus(districtSite(g,active));
    if(b.hasAttribute('data-industry'))return action(()=>{
      if(invest(g,active,+b.dataset.industry)){
        open('nation');
        message.textContent=DISTRICTS[active]+' · '+INDUSTRIES[+b.dataset.industry].name+'已投产';
      }else message.textContent='资金或区域控制条件不满足';
    });
    if(k==='send'||b.hasAttribute('data-oil'))return action(()=>{
      const site=k==='send'?districtSite(g,active):g.oil[+b.dataset.oil];
      const unit=dispatchEngineer(g,site);
      if(!unit){message.textContent='附近没有可抵达的待命工程师，请调回或增援工程师';return;}
      open('nation');
      message.textContent='工程师已接令，返回战场后出发';
    });
  }
  function sync(g,hud){
    if(g!==current)return;
    const n=g.nation;
    hud.classList.toggle('needs-escort',n.enemyHold>0);
    hud.textContent=n.enemyHold?'封锁警报 · '+Math.ceil(G.blockade-n.enemyHold)+' 秒':NATION_STAGES[n.chapter]+' · 区域经营';
    if(stage===n.chapter||!g.running||g.paused)return;
    stage=n.chapter;
    active=stage===0?0:stage===1?1:2;
    if(stage>0)save(g);
    open('nation');
  }
  return {intro,html,click,sync,begin(g,fresh){current=g;stage=g.nation&&!fresh?g.nation.chapter:-1;active=0;}};
}
