import { MAPS } from './data.js';
import { MAP_CATEGORIES, discoverMaps, mapBrief, mapSketch } from './map-discovery.js';
const summaries={
  snowtosea:'调度空海补给，和五个电脑阵营争夺河谷。',
  valleyTraining:'从一辆坦克开始，跟着六步提示学会指挥。',
  caiStrait:'渡海接管三座信标，连续守住 30 秒。',
  strategic:'反侦察车掩护推进，蜂群母机争夺制空权。',
  confluence:'山口牵制，舰队掩护登陆舰抢占港岛。',
  meridian:'月面风暴中守住电源，轮换机甲返场充电。'
};
export function setupMapDiscovery() {
  const select=document.querySelector('#map-select'),dialog=document.querySelector('#map-browser'),list=document.querySelector('#map-browser-list'),search=document.querySelector('#map-browser-search'),summary=document.querySelector('#selected-map-summary');
  let category='all';
  const sync=()=>{const brief=mapBrief(select.value);summary.textContent=brief?`${brief.category} · ${brief.special}。${brief.tip}`:'';};
  const render=()=>{
    const ids=discoverMaps([...select.options].filter(o=>!o.disabled).map(o=>o.value),category,search.value);list.replaceChildren();
    document.querySelector('#map-browser-count').textContent=`找到 ${ids.length} 个战场`;
    for(const id of ids){const m=MAPS[id],b=mapBrief(id),card=document.createElement('button');card.type='button';card.className='map-browser-card';card.dataset.mapChoice=id;card.setAttribute('aria-pressed',String(id===select.value));card.innerHTML=mapSketch(id);
      for(const [tag,text] of [['strong',m.name],['small',`${b.category} · ${b.size}`],['span',summaries[id]||b.tip]]){const node=document.createElement(tag);node.textContent=text;card.append(node);}
      card.addEventListener('click',()=>{select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));dialog.close();select.focus();});list.append(card);
    }
    if (search.value && ids.length===1 && !MAPS[ids[0]].name.includes(search.value) && !MAPS[ids[0]].sector.includes(search.value)) {
      document.querySelector('#map-browser-count').textContent='原战场已退出常规选图，推荐下方相近玩法。旧战局可从存档继续。';
    }
    if(!ids.length){const p=document.createElement('p');p.textContent='没有匹配的战场，试试其他分类或关键词。';list.append(p);}
  };
  const filters=document.querySelector('#map-browser-filters');
  for(const [id,label] of Object.entries(MAP_CATEGORIES)){if(!discoverMaps([...select.options].map(o=>o.value),id).length)continue;const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.mapFilter=id;b.setAttribute('aria-pressed',String(id===category));b.addEventListener('click',()=>{category=id;for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn===b));render();});filters.append(b);}
  for(const button of document.querySelectorAll('[data-map-browser]'))button.addEventListener('click',()=>{category='all';search.value='';for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn.dataset.mapFilter===category));render();dialog.showModal();dialog.scrollTop=0;document.querySelector('#map-browser-close').focus({preventScroll:true});});
  document.querySelector('#map-browser-close').addEventListener('click',()=>dialog.close());search.addEventListener('input',render);select.addEventListener('change',sync);sync();
}
