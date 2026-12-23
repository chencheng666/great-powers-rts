import * as THREE from 'three';
import { groundContact } from './terrain-contact.js';
import { segmentGap } from './trench-damage.js';

const fade=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const noise=(x,z)=>Math.sin(x*1.31+z*2.17)*Math.cos(z*.47-x*.71);
const extent=20;

// 按最近壕线取横断面，不把多条线的高度相加。交叉点保持同样的壕底深度。
// 断口将两侧土堤向壕心回填，短边也会收坡，留下不规则的松土。
export function excavation(x,z,sections,broken,scale=1){
  let cut=Infinity,fall=Infinity;
  for(const s of sections){
    const d=segmentGap(x,z,s);
    if(broken.has(s))fall=Math.min(fall,d);
    else cut=Math.min(cut,d);
  }
  const d=Math.min(cut,fall);
  if(d>=extent)return [0,0,0];
  const grain=noise(x,z),rough=noise(x*.31,z*.31);
  const loose=.6*grain+.4*rough;
  const wall=fade((d-4.9)/3.4);
  const edge=fade((19.4+.5*rough-d)/6.4);
  const bank=fade((d-7.3)/3.1)*edge;
  const depth=-6.25*(1-wall);
  const berm=bank*(3.95+loose*1.05);
  const debris=fade((cut-fall+4)/8);
  const fill=(1.3+1.3*loose+.42*rough)*edge;
  const displacement=((depth+berm)*(1-debris)+fill*debris)*scale;
  const earth=fade((19.5-d+.45*loose)/3.7);
  const light=.43+.35*wall+.22*bank+loose*.22+debris*.24;
  return [displacement,earth,light];
}

// 按半径形成缓坡坑底、陡峭内壁和不规则翻边。相邻坑取较深的剖面，避免坑缘封住另一处坑底。
export function craterProfile(x,z,pits,scale=1){
  let floor=0,rim=0,soil=0,shade=0;
  for(const [cx,cz,r] of pits){
    const dx=x-cx,dz=z-cz;
    if(dx*dx+dz*dz>r*r*1.45)continue;
    const a=Math.atan2(dz,dx),seed=cx*.53+cz*.71;
    const lobes=.046*Math.sin(5*a+seed)+.04*Math.sin(8*a-seed)+.026*Math.cos(15*a+seed);
    const grain=noise(x,z),clod=noise(x*.29,z*.29);
    const d=Math.hypot(dx,dz)/(r*(1+lobes+.026*clod));
    if(d>=1.08)continue;
    const wall=fade((d-.34)/.39);
    const bowl=(6.1+.021*r-.83*d-.17*grain)*(1-wall);
    const lip=fade((d-.59)/.16)*fade((1.04-d)/.28);
    const bank=lip*(2.85+1.0*grain+.87*clod+lobes*7);
    const level=bank-bowl;
    const mask=fade((1.08-d)/.23);
    if(level<floor || (!floor&&(level>rim||mask>soil))){
      shade=.33+.36*wall+.43*lip+.18*clod+.13*grain;
    }
    floor=Math.min(floor,level);
    rim=Math.max(rim,level);
    soil=Math.max(soil,mask);
  }
  return [(floor||rim)*scale,soil,Math.max(.15,shade)];
}

// 断木和土方仍由战壕系统控制。清通壕段时重建护壁，坑口在壕外继续保留。
function profile(x,z,cell,broken,scale){
  if(!cell.pits.size)return excavation(x,z,cell.sections,broken,scale);
  const pit=craterProfile(x,z,cell.pits,scale);
  if(!cell.sections.size)return pit;
  const cut=excavation(x,z,cell.sections,broken,scale);
  if(!pit[1])return cut;
  let d=Infinity;
  for(const s of cell.sections)d=Math.min(d,segmentGap(x,z,s));
  const w=fade((d-9)/10);
  return [cut[0]*(1-w)+pit[0]*w,Math.max(cut[1],pit[1]),cut[2]*(1-w)+pit[2]*w];
}

// 原地形保留作未开挖高程基准。只替换与施工相交的粗网格三角形，
// 网格边界复用原高程，同一份细分顶点用于绘制、脚底接触和鼠标拾取。
export class TrenchSurface {
  constructor(renderer){
    this.r=renderer;
    const geo=renderer.terrainMesh.geometry;
    this.geo=geo;
    const {width,height,widthSegments:cols,heightSegments:rows}=geo.parameters;
    this.cols=cols;this.rows=rows;this.w=width/cols;this.h=height/rows;
    this.n=Math.max(6,Math.ceil(Math.max(this.w,this.h)/(renderer.mobileBudget?2.1:1.55)));
    this.tiles=new Map();this.cells=new Map();
    this.dirty=new Set();this.applied=new Map();
    this.scale=renderer.presentation==='reference'?.57:1;
  }
  mark(s,pit=false,remove=false){
    const [x,y]=s,u=pit?x:s[2],v=pit?y:s[3],reach=pit?s[2]*1.25:extent;
    const left=Math.max(0,Math.floor((Math.min(x,u)-reach)/this.w));
    const right=Math.min(this.cols-1,Math.floor((Math.max(x,u)+reach)/this.w));
    const top=Math.max(0,Math.floor((Math.min(y,v)-reach)/this.h));
    const bottom=Math.min(this.rows-1,Math.floor((Math.max(y,v)+reach)/this.h));
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const key=j*this.cols+i, block=(j>>2)*65536+(i>>2);
      let tile=this.tiles.get(block);
      if(!tile){tile={block,cells:[],mesh:null};this.tiles.set(block,tile);}
      let cell=this.cells.get(key);
      if(!cell){
        cell={i,j,sections:new Set(),pits:new Set()};this.cells.set(key,cell);tile.cells.push(cell);
        // 原来的两个三角形退化为零面积，壕口下方不残留封口平面。
        const offset=key*6;
        cell.original=this.geo.index.array.slice(offset,offset+6);
        this.geo.index.array.fill(0,offset,offset+6);
        this.geo.index.addUpdateRange(offset,6);
      }
      if(remove){
        cell.pits.delete(s);
        if(!cell.sections.size&&!cell.pits.size){
          this.geo.index.array.set(cell.original,key*6);
          this.geo.index.addUpdateRange(key*6,6);
          this.cells.delete(key);tile.cells.splice(tile.cells.indexOf(cell),1);
        }
      }else (pit?cell.pits:cell.sections).add(s);
      this.dirty.add(tile);
    }
  }
  sync(){
    const g=this.r.game, broken=g.collapsedTrenches;
    const scale=this.r.presentation==='reference'?.57:1;
    const resized=scale!==this.scale;
    if(!resized&&this.pits===g.shellCraters&&this.broken===broken&&this.source===g.earthworks&&this.count===g.earthworks.length)return false;
    const current=new Set(g.shellCraters);
    for(const c of this.pits||[])if(!current.has(c))this.mark(c,true,true);
    for(const c of current)if(resized||!this.pits?.includes(c))this.mark(c,true);
    this.pits=g.shellCraters;
    this.scale=scale;this.broken=broken;this.source=g.earthworks;this.count=g.earthworks.length;
    for(const group of [g.fixedSections,g.earthworks])for(const s of group){
      const damaged=broken.has(s);
      if(!resized&&this.applied.get(s)===damaged)continue;
      this.mark(s);this.applied.set(s,damaged);
    }
    if(this.geo.index.updateRanges.length)this.geo.index.needsUpdate=true;
    for(const tile of this.dirty)this.rebuild(tile);
    this.dirty.clear();
    return true;
  }
  rebuild(tile){
    if(!tile.cells.length){
      this.r.scene.remove(tile.mesh);tile.mesh.geometry.dispose();this.tiles.delete(tile.block);
      return;
    }
    const n=this.n,pitch=n+1,count=tile.cells.length*pitch*pitch;
    const pos=new Float32Array(count*3),uv=new Float32Array(count*2),soil=new Float32Array(count*2);
    const colors=new Float32Array(count*3),tint=this.geo.attributes.color?.array;
    const indices=new Uint32Array(tile.cells.length*n*n*6);
    const {width,height}=this.geo.parameters;
    let k=0,t=0;
    for(const cell of tile.cells){
      cell.start=k;cell.positions=pos;
      const corner=cell.j*(this.cols+1)+cell.i,below=corner+this.cols+1;
      for(let j=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
        const x=(cell.i+i/n)*this.w,z=(cell.j+j/n)*this.h;
        const base=groundContact(this.geo,[],x,z);
        const [offset,earth,shade]=profile(x,z,cell,this.broken,this.scale);
        pos[k*3]=x;pos[k*3+1]=base+offset;pos[k*3+2]=z;
        uv[k*2]=x/width;uv[k*2+1]=1-z/height;
        soil[k*2]=earth;soil[k*2+1]=shade;
        // 按原三角形插值地表颜色，避免施工区域外缘出现方形色块。
        for(let c=0;c<3;c++){
          if(!tint){colors[3*k+c]=1;continue;}
          const left=tint[3*below+c],right=tint[3*(corner+1)+c];
          colors[3*k+c]=i+j<=n
            ? ((n-i-j)*tint[3*corner+c]+j*left+i*right)/n
            : ((i+j-n)*tint[3*(below+1)+c]+(n-i)*left+(n-j)*right)/n;
        }
        if(i===n||j===n)continue;
        indices[t++]=k;indices[t++]=k+pitch;indices[t++]=k+1;
        indices[t++]=k+pitch;indices[t++]=k+pitch+1;indices[t++]=k+1;
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    geo.setAttribute('soilCut',new THREE.BufferAttribute(soil,2));
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geo.setIndex(new THREE.BufferAttribute(indices,1));geo.computeVertexNormals();
    if(tile.mesh){tile.mesh.geometry.dispose();tile.mesh.geometry=geo;}
    else{
      tile.mesh=new THREE.Mesh(geo,this.r.terrainMesh.material);
      tile.mesh.castShadow=tile.mesh.receiveShadow=true;
      this.r.scene.add(tile.mesh);
    }
  }
  heightAt(x,z){
    const i=Math.floor(x/this.w),j=Math.floor(z/this.h);
    const cell=this.cells.get(j*this.cols+i);
    if(!cell||cell.i!==i||cell.j!==j)return undefined;
    // 被细分的网格可能延伸到桥下，桥面接触仍交由原地形逻辑。
    for(const deck of this.r.bridgeDecks||[])if(x>=deck.x1&&x<=deck.x2&&z>=deck.y1&&z<=deck.y2)return undefined;
    const n=this.n,px=(x/this.w-i)*n,pz=(z/this.h-j)*n;
    const col=Math.min(n-1,Math.floor(px)),row=Math.min(n-1,Math.floor(pz));
    const dx=px-col,dz=pz-row,k=cell.start+row*(n+1)+col,a=cell.positions;
    const b=a[3*(k+n+1)+1],d=a[3*(k+1)+1];
    return dx+dz<=1 ? a[3*k+1]*(1-dx-dz)+d*dx+b*dz :
      a[3*(k+n+2)+1]*(dx+dz-1)+d*(1-dz)+b*(1-dx);
  }
  dispose(){
    for(const tile of this.tiles.values()){this.r.scene.remove(tile.mesh);tile.mesh.geometry.dispose();}
    this.tiles.clear();this.cells.clear();this.applied.clear();
  }
}
