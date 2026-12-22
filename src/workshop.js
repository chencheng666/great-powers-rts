// 作品只描述棋盘和条件。浏览器、离线版与服务端按同一组枚举解码，不接受用户脚本或链接。
export const TOOLS=['岩壁','掩体','物资箱','能源仓','信标','北油井','南油井','擦除'];
export const MODES=['争夺信标','守卫基地','突袭总部'];
export const THEMES=['雨谷','雪原','暮色丘陵'];
export const SKIES=['动态天气','晴朗','降水'];
export const FUNDS=[1500,3000,6000];
export const LIMITS=[120,180,300,480];
export const WAVES=['常规电脑','每 60 秒增援','每 35 秒增援'];
export const TRIGGERS=['不触发','我方首次接管信标','我方首次接管油井','时间过半'];
export const ACTIONS=['追加 1200 资金','坦克增援','一名工程师和两名步兵','对手发起反击'];
const fields=['theme','goal','time','weather','budget','pressure','when','effect','beacon'];
const choices=[THEMES,MODES,LIMITS,SKIES,FUNDS,WAVES,TRIGGERS,ACTIONS];
export const cell=(x,y)=>y*20+x;
export const point=id=>({x:id%20*112,y:Math.floor(id/20)*120});
export function writable(id) {
  if(!Number.isInteger(id))return false;
  const x=id%20,y=Math.floor(id/20);
  return x>=5&&x<=15&&y>=1&&y<=11&&(y<4||y>8||x>=7&&x<=13);
}
export function blankWork(){
  return {v:1,theme:0,goal:0,time:1,weather:0,budget:1,pressure:1,when:2,effect:1,beacon:130,oil:[50,210],cells:[]};
}
export const BLUEPRINTS=[
  {...blankWork(),cells:[[67,0],[68,0],[72,2],[88,3],[89,1],[92,0],[109,1],[131,1],[132,1],[147,0],[152,1],[168,0],[173,2],[191,3],[192,0],[193,0]]},
  {...blankWork(),theme:1,weather:2,goal:1,time:0,pressure:2,when:3,effect:2,beacon:110,cells:[[48,0],[68,0],[87,2],[89,0],[108,1],[127,1],[128,1],[132,3],[148,0],[149,0],[150,0],[172,0],[189,1],[194,2],[208,3]]},
  {...blankWork(),theme:2,goal:2,time:2,budget:2,pressure:0,weather:1,when:1,effect:0,beacon:170,cells:[[49,2],[70,0],[71,1],[90,0],[91,0],[107,3],[111,0],[129,0],[130,0],[148,1],[149,2],[152,1],[167,0],[172,0],[188,0],[192,3]]}
];
const codes=Array.from({length:11},(_,i)=>Array.from({length:19},(_,j)=>cell(j+1,i+1))).flat();
const invalid=reason=>{throw Error(reason||'作品码无效，请检查格式和版本');};
export function validateWork(work){
  if(!work||work.v!==1||Object.keys(work).some(k=>!fields.includes(k)&&!['oil','cells','v'].includes(k))||
    !choices.every((list,i)=>Number.isInteger(work[fields[i]])&&!!list[work[fields[i]]])||
    work.when===0&&work.effect!==0||!Array.isArray(work.oil)||work.oil.length!==2||!Array.isArray(work.cells)||work.cells.length>40)invalid();
  const taken=new Set([work.beacon,...work.oil]),rocks=new Set();
  if(taken.size!==3||![...taken].every(writable))invalid('信标和两座油井要分开放在作战区内');
  let supplies=0;
  for(const entry of work.cells){
    if(!Array.isArray(entry)||entry.length!==2||!writable(entry[0])||![0,1,2,3].includes(entry[1])||taken.has(entry[0]))invalid();
    const [id,kind]=entry;
    taken.add(id);
    if(kind===0)rocks.add(id);
    if(kind>=2&&++supplies>10)invalid('最多布置 10 个物资箱和能源仓');
  }
  // 检查坦克能够沿完整空格连通两座基地和所有据点，避免只能穿过岩缝的死局。
  const reach=new Set([122]),todo=[122];
  for(const id of todo)for(const step of [-1,1,-20,20]){
    const next=id+step;
    if(next<21||next>239||next%20===0||reach.has(next)||rocks.has(next))continue;
    reach.add(next);todo.push(next);
  }
  if(codes.some(id=>!rocks.has(id)&&!reach.has(id)))invalid('岩壁封住了通道，请为两侧保留通路');
  return work;
}
export const atCell=(w,id)=>w.beacon===id?4:w.oil.includes(id)?5+w.oil.indexOf(id):w.cells.find(c=>c[0]===id)?.[1];
export function place(w,id,tool) {
  if(!writable(id))invalid('基地和出兵通道受保护，请选择中间亮色格');
  if(!Number.isInteger(tool)||!TOOLS[tool])invalid();
  const old=atCell(w,id);
  if(tool===old||tool===7&&old===undefined)return w;
  if(old>=4)invalid('信标和油井必须保留，选对应工具后点空格即可移动');
  const next={...w,cells:w.cells.filter(v=>v[0]!==id),oil:w.oil.slice()};
  if(tool<=3){
    if(next.cells.length>=40)invalid('最多放 40 个地物，请先擦除一格');
    next.cells.push([id,tool]);next.cells.sort((a,b)=>a[0]-b[0]);
  }else if(tool!==7){
    if(old!==undefined)invalid('请把信标和油井移到空格');
    if(tool===4)next.beacon=id;
    else next.oil[tool-5]=id;
  }
  return validateWork(next);
}
export function workCode(w){
  validateWork(w);
  const data=[...fields.map(k=>w[k]),...w.oil,...w.cells.slice().sort((a,b)=>a[0]-b[0]).flat()];
  return 'DG6-M1-'+btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function parseWork(text){
  if(typeof text!=='string'||text.length>140||!/^DG6-M1-[A-Za-z0-9_-]{15,122}$/.test(text))invalid();
  let raw;
  try{raw=atob(text.slice(7).replaceAll('-','+').replaceAll('_','/'));}catch{invalid();}
  const bytes=Array.from(raw,c=>c.charCodeAt(0));
  if(bytes.length<11||(bytes.length-11)%2)invalid();
  const w={v:1,...Object.fromEntries(fields.map((k,i)=>[k,bytes[i]])),oil:bytes.slice(9,11),cells:[]};
  for(let i=11;i<bytes.length;i+=2)w.cells.push(bytes.slice(i,i+2));
  if(workCode(w)!==text)invalid();
  return w;
}
export const workName=w=>THEMES[w.theme]+' · '+MODES[w.goal];
export function workshopMap(base,w) {
  validateWork(w);
  const barriers=[],cover=[],resources=[];
  for(const [id,kind] of w.cells){
    const {x,y}=point(id);
    if(kind>=2)resources.push({id:'resource-work-'+id,x,y,type:kind===2?'cache':'depot'});
    else (kind===0?barriers:cover).push({x1:x-50,y1:y-54,x2:x+50,y2:y+54});
  }
  return {...base,workshop:true,name:workName(w),sector:'玩家共创',weatherMode:[undefined,'clear','rain'][w.weather],
    climate:['temperate','cold','dry'][w.theme],workTheme:w.theme,
    oil:w.oil.map((id,i)=>({...base.oil[i],...point(id)})),beacons:[{...base.beacons[0],...point(w.beacon)}],
    resources,barriers,cover,noBuild:[...barriers,...cover]};
}
