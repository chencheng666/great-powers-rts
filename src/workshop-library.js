import { parseWork } from './workshop.js';

const shelfKey='gp-studio-shelf-v1',draftKey='gp-studio-draft-v1',ownerKey='gp-studio-owner-v1',publishedKey='gp-studio-published-v1';
export function canConnect(){
  return ['https:','http:'].includes(location.protocol)&&!['tauri.localhost'].includes(location.hostname);
}
const safe=code=>{try{parseWork(code);return true;}catch{return false;}};
export function readShelf(store,shared=false) {
  try{
    const list=JSON.parse(store.getItem(shared?publishedKey:shelfKey));
    return Array.isArray(list)?list.filter(safe).slice(0,shared?100:24):[];
  }catch{return [];}
}
export function updateShelf(store,code,add=true,shared=false) {
  parseWork(code);
  const list=readShelf(store,shared).filter(c=>c!==code);
  if(add){
    if(list.length>=(shared?100:24))throw Error('本机作品架已满，请先移除旧作或复制作品码');
    list.unshift(code);
  }
  store.setItem(shared?publishedKey:shelfKey,JSON.stringify(list));
}
export function readDraft(){
  try{return parseWork(localStorage.getItem(draftKey));}catch{return null;}
}
export function writeDraft(code){
  try{localStorage.setItem(draftKey,code);return true;}catch{return false;}
}
function owner(store){
  let key=store.getItem(ownerKey);
  if(!key||!/^[a-f0-9]{64}$/.test(key)){
    key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    store.setItem(ownerKey,key);
  }
  return key;
}
export async function fetchWorks(signal) {
  const response=await fetch('/api/workshop',{signal,cache:'no-store'});
  if(!response.ok)throw Error();
  const {items}=await response.json();
  if(!Array.isArray(items))throw Error();
  return items.slice(0,60).filter(v=>Number.isSafeInteger(v?.id)&&v.id>0&&safe(v.code));
}
export async function submitWork(code,remove){
  parseWork(code);
  const store=localStorage;
  if(!remove&&readShelf(store,true).length>=100)throw Error('请先撤回旧作，再提交新作品');
  const key=owner(store);
  let response,data;
  try{
    response=await fetch('/api/workshop',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,key,...(remove?{remove:true}:{})}),signal:AbortSignal.timeout(11000)});
    data=await response.json();
  }catch{throw Error('未收到社区回执，请先刷新作品列表核对');}
  if(!response.ok)throw Error(({409:'已有相同作品，可以复制作品码分享',403:'请在原浏览器中使用官网社区',429:'操作频繁，请稍后再试'})[response.status]||'社区暂时不可用，仍能在本机试打');
  if(remove?data?.removed!==true:!Number.isSafeInteger(data?.id))throw Error('未收到有效的作品回执');
  try{updateShelf(store,code,!remove,true);}
  catch{throw Error('社区操作已完成，但本机存储空间不足，未能记录变更');}
  return data;
}
