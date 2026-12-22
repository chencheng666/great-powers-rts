import { UNITS } from './data.js';

// 采样只在渲染端进行，保留采样时可见的单位。不会进入存档、网络包或运营统计。
export class ActionReplay {
  constructor() { this.frames=[]; }
  record(g,force=false) {
    const prev=this.frames.at(-1);
    if(!g||prev&&prev.time<=g.time&&g.time-prev.time<(force ? .001 : .5)-1e-7)return;
    if(prev&&g.time<prev.time)this.frames=[];
    const points=[];
    for(const items of [g.buildings,g.units])for(const u of items){
      if(u.hp<=0||u.embarkedIn||u.owner!==0&&!g.canSeeEntity(0,u))continue;
      const ally=u.owner===0||g.isAlly(0,u.owner);
      const tags=UNITS[u.type]?.tags;
      const icon=!tags?1:tags.includes('logistics')?2:tags.includes('air')?3:tags.includes('ship')?4:0;
      points.push(u.id,Math.round(u.x),Math.round(u.y),icon,ally?u.owner===0?0:1:2,
        Math.round(100*u.hp/u.maxHp),g.time-(u.lastDamageAt??-3)<.6?1:0);
      if(points.length>=7*1024)break;
    }
    this.frames.push({time:g.time,points:Int32Array.from(points),income:g.logistics?.[0]?.delivered||0});
    while(this.frames.length>62||this.frames[0].time<g.time-30.001)this.frames.shift();
  }
}

export const clockText=s=>String(Math.floor(s/60)).padStart(2,'0')+'∶'+String(Math.floor(s%60)).padStart(2,'0');

export function mountReplay(root,replay,renderer,game) {
  const frames=replay.frames.slice(),last=frames.length-1;
  if(last<0){root.textContent='正在记录战场。';return ()=>{};}
  root.innerHTML=`<div class="ops-play"><canvas width="932" height="476" aria-label="近三十秒战术轨迹"></canvas>
    <div><button class="ops-main" data-play>播放</button><input type="range" min="0" max="${last}" value="0" aria-label="复盘进度"><output></output></div>
    <p>青色为我方，绿色为队友，橙色为可见敌军。金色方框是运输单位，闪圈表示受到攻击。</p></div>`;
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const play=root.querySelector('[data-play]'),slider=root.querySelector('input'),out=root.querySelector('output');
  const {width:w,height:h}=canvas,ratio=Math.min(w/game.world.width,h/game.world.height);
  const dx=(w-game.world.width*ratio)/2,dy=(h-game.world.height*ratio)/2;
  function paint(){
    const i=Number(slider.value),f=frames[i];
    ctx.fillStyle='#071620';ctx.fillRect(0,0,w,h);
    if(renderer.minimapTerrain){
      ctx.globalAlpha=.55;ctx.drawImage(renderer.minimapTerrain,dx,dy,w-2*dx,h-2*dy);ctx.globalAlpha=1;
    }
    ctx.strokeStyle='#8fc4d22c';ctx.lineWidth=1;ctx.beginPath();
    for(let j=0;j<=10;j++){ctx.moveTo(j*w/10,0);ctx.lineTo(j*w/10,h); ctx.moveTo(0,j*h/10);ctx.lineTo(w,j*h/10);}
    ctx.stroke();
    const past=new Map();
    for(let j=Math.max(0,i-6);j<=i;j++){
      const p=frames[j].points;
      for(let k=0;k<p.length;k+=7){
        const x=p[k+1]*ratio+dx,y=p[k+2]*ratio+dy,icon=p[k+3],c=['#69fff1','#a6e66f','#ff986a'][p[k+4]];
        const q=past.get(p[k]);
        if(q&&q.j===j-1){ctx.strokeStyle=c+'9d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(x,y);ctx.stroke();}
        past.set(p[k],{x,y,j});
        if(j!==i)continue;
        ctx.fillStyle=c;ctx.strokeStyle='#04181d';ctx.lineWidth=1.3;ctx.beginPath();
        if(icon===1)ctx.rect(x-5,y-5,10,10);
        else if(icon===3){ctx.moveTo(x,y-6);ctx.lineTo(x-5,y+4);ctx.lineTo(x+5,y+4);ctx.closePath();}
        else if(icon===4)ctx.ellipse(x,y,3,6,.3,0,Math.PI*2);
        else ctx.arc(x,y,3.7,0,Math.PI*2);
        ctx.fill();ctx.stroke();
        if(icon===2){ctx.strokeStyle='#ffda7b';ctx.lineWidth=2.4;ctx.strokeRect(x-7,y-7,14,14);}
        if(p[k+6]){ctx.strokeStyle='#ff694d';ctx.beginPath();ctx.arc(x,y,12,0,2*Math.PI);ctx.stroke();}
      }
    }
    out.textContent=clockText(f.time)+'　运输 +'+(f.income-frames[0].income);
  }
  let timer;
  const stop=()=>{clearTimeout(timer);timer=null;play.textContent='播放';};
  const advance=()=>{
    const i=Number(slider.value);
    if(i>=last)return stop();
    timer=setTimeout(()=>{slider.value=String(i+1);paint();advance();},Math.min(800,1000*(frames[i+1].time-frames[i].time)));
  };
  play.disabled=last<1;
  play.onclick=()=>{if(timer)return stop();if(+slider.value===last)slider.value='0';play.textContent='暂停';paint();advance();};
  slider.oninput=()=>{stop();paint();};
  paint();
  return stop;
}
