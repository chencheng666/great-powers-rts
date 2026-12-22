import { battleReport } from './battle-report.js';
import { clockText } from './action-replay.js';
import { weeklyRule, legalWeek } from './weekly.js';
import { parseWork } from './workshop.js';
import { NATION_OUTCOMES } from './nation-campaign.js';
import { COOP_STEPS } from './cooperative.js';

export function missionCode(week) {
  if(week===undefined)return 'DG6-SEA';
  if(!legalWeek(week))throw Error('无效的挑战周');
  return 'DG6-W'+String(week).padStart(4,'0');
}
export function parseMissionCode(input) {
  if(typeof input==='string'&&input.length<=144&&input.trim().startsWith('DG6-M1-')){parseWork(input.trim());return {workCode:input.trim(),mapId:'valley'};}
  if(typeof input!=='string'||input.length>50)throw Error('挑战码格式有误');
  const code=input.normalize('NFKC').trim().toUpperCase();
  if(code==='DG6-SEA')return {convoyRun:true};
  const match=/^DG6-W([0-9]{4})$/.exec(code);
  if(!match||!legalWeek(+match[1]))throw Error('请输入 DG6 开头的有效挑战码');
  return {convoyRun:true,week:+match[1]};
}
export function reportLines(g) {
  const own=battleReport(g)?.sides[0];
  const win=g.winner===0?'胜利':g.winner==='draw'?(g.coop?'中止':'平局'):'失利';
  const title=g.nation?'大国时代 · '+(NATION_OUTCOMES[g.nation.outcome]||'战役'):g.coop?'山海守望 · '+COOP_STEPS[g.coop.chapter].name:g.weekly?weeklyRule(g.weekly.week).name:
    g.convoy?.run?'雪松桥护航':g.map.name;
  // 护航按完成卸货的船计分，空运和其他收入不计入海运任务。
  const route=g.convoy?.run;
  const goal=route?['货船到港 '+route.delivered+' 艘　损失 '+route.lost+' 艘　海运到账 '+Math.round(g.logistics[0].seaDelivered||0)]:
    g.nation?['发展度 '+Math.floor(g.nation.growth)+'　商港额外收入 '+Math.floor(g.nation.trade)]:[];
  const stats=own?['击毁 '+Math.round(own.kills)+'　总战损 '+Math.round(own.losses)+'　物资合计 '+Math.round(own.delivered||0)]:[];
  const code=g.convoy?.run?['挑战码 '+missionCode(g.weekly?.week)]:[];
  return ['大国崛起 · '+title,(g.coop?'双人合作':'')+win+'　'+clockText(g.time),...goal,...stats,...code];
}

export async function copyBrief(text,root,message) {
  try{await navigator.clipboard.writeText(text);message.textContent='已复制，可发给战友';}
  catch{
    const area=document.createElement('textarea');
    area.value=text;area.readOnly=true;area.style.width='100%';
    root.querySelector('[data-copy-fallback]')?.remove();area.dataset.copyFallback='';
    root.append(area);area.select();message.textContent='浏览器未允许自动复制，请手动复制选中的内容';
  }
}

export function downloadReport(g,renderer) {
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=648;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#0c2530';ctx.fillRect(0,0,1080,648);
  const terrain=renderer?.minimapTerrain;
  if(terrain){
    ctx.drawImage(terrain,168,0,912,648);
    const shade=ctx.createLinearGradient(180,0,1040,0);
    shade.addColorStop(0,'#0a1c28');shade.addColorStop(.5,'#0c2232eb');shade.addColorStop(1,'#0c22326b');
    ctx.fillStyle=shade;ctx.fillRect(0,0,1080,648);
  }
  ctx.fillStyle='#eecb81';ctx.fillRect(60,68,62,6);
  ctx.font='bold 25px sans-serif';ctx.fillText('联合指挥　/　战区记录',62,123);
  const lines=reportLines(g);
  const step=lines.length>4?66:86;
  lines.forEach((line,i)=>{
    const code=line.startsWith('挑战码 ');
    ctx.fillStyle=i===0?'#fff':i===1?'#a4efe0':code?'#f0cd8e':'#d6e4e4';
    ctx.font=i===0?'bold 54px sans-serif':i===1?'bold 43px sans-serif':code?'bold 26px monospace':'32px sans-serif';
    ctx.fillText(line,58,i===0?225:310+(i-1)*step,955);
  });
  ctx.fillStyle='#b9d4d8';ctx.font='24px sans-serif';ctx.fillText('www.daguojueqi.site',62,586);
  const link=document.createElement('a');
  link.href=canvas.toDataURL('image/png');link.download='大国崛起-战报.png';link.click();
}
