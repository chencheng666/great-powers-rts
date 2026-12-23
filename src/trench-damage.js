// 存档与快照只传段号。预设段从 -1 递减，新挖段按接收方已知的顺序编号。
export const midpoint=([x,y,u,v])=>({x:(x+u)/2,y:(y+v)/2});
export const sectionAt=(g,id)=>id<0?g.fixedSections[-id-1]:g.earthworks[id];
export function collapseIds(g,sections=g.earthworks,broken=g.collapsedTrenches){
  const ids=[];
  if(broken.size){
    g.fixedSections.forEach((s,i)=>{if(broken.has(s))ids.push(-1-i);});
    sections.forEach((s,i)=>{if(broken.has(s))ids.push(i);});
  }
  return ids;
}
export function restoreDamage(g,ids=[]){
  const damaged=new Set(ids.map(id=>sectionAt(g,id)));
  if(damaged.has(undefined)||damaged.size!==ids.length)throw new Error('战壕损坏记录与地图不匹配');
  g.collapsedTrenches=damaged;
}

export function segmentGap(x,y,[a,b,c,d]){
  const dx=c-a,dy=d-b;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(x-a-t*dx,y-b-t*dy);
}

export function rubbleAt(g,x,y,radius=6,broken=g.collapsedTrenches){
  if(!broken?.size)return null;
  let best=null;
  for(const s of broken){
    const d=segmentGap(x,y,s);
    if(d<=radius){best=s;radius=d;}
  }
  return best;
}

// 只有真实落地的炮弹能破坏工事。按落点到线段的最短距离判定，不随镜头或粒子数量变化。
export function collapseTrenches(g,x,y,radius){
  if(!g.collapsedTrenches||!(radius>0))return 0;
  const damaged=new Set(g.collapsedTrenches);
  let hit=false,own=false;
  for(const group of [g.fixedSections,g.earthworks])for(const s of group){
    if(Math.abs(s[0]-x)>radius+24||Math.abs(s[1]-y)>radius+24||segmentGap(x,y,s)>radius)continue;
    hit=true;
    if(!damaged.has(s)&&s[4]===0)own=true;
    damaged.add(s);
  }
  if(!hit)return 0;
  for(const u of g.units){
    const o=u.order;
    if(o?.type==='repairTrench'&&Math.hypot(o.x-x,o.y-y)<=radius+10)o.progress=0;
  }
  const added=damaged.size-g.collapsedTrenches.size;
  if(!added)return 0;
  g.collapsedTrenches=damaged;
  // 正在行进的步兵不能依靠旧路线穿越刚发生的塌方。
  for(const u of g.units){
    const o=u.order;
    if(o?.type!=='trench')continue;
    if(rubbleAt(g,u.x,u.y)||o.route.some(p=>rubbleAt(g,p.x,p.y,1))){
      u.order=null;u.path=[];u.pathTimer=0;
    }
  }
  if(own && !g.multiplayer && !(g.trenchAlertUntil>g.time)){
    g.trenchAlertUntil=g.time+3;
    g.events.notice?.('战壕坍塌，选突击兵或工程师点「修壕」清理塌方');
  }
  return added;
}

export function adjoining(a,b){
  const [x,y,u,v]=a,[i,j,k,l]=b;
  return Math.min(Math.hypot(x-i,y-j),Math.hypot(u-i,v-j),Math.hypot(x-k,y-l),Math.hypot(u-k,v-l))<2;
}
