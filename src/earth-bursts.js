import * as THREE from 'three';

const fraction=x=>x-Math.floor(x);
const random=(seed,i)=>fraction(Math.sin(seed*.1753+i*17.162)*43758.5453);

// 以落点和颗粒编号为种子，联机补帧可直接按弹着后的时间还原抛物线。
export function clodAt(e,i,ground){
  const seed=e.x*3.75+e.y*7.13+i*41;
  const angle=i*2.39996+random(seed,1)*.66;
  const distance=e.size*(.7+random(seed,2)*1.85);
  const flight=.52+random(seed,3)*.67;
  const age=Math.max(0,e.age-.075*random(seed,4)),t=Math.min(1,age/flight);
  const dx=Math.cos(angle)*distance,dz=Math.sin(angle)*distance;
  const x=e.x+dx*(.13+.87*t),z=e.y+dz*(.13+.87*t);
  const start=ground(e.x,e.y)+6,end=ground(e.x+dx,e.y+dz);
  const height=start*(1-t)+end*t+89*flight*flight*t*(1-t);
  const size=(.38+random(seed,5)**3*1.45)*Math.min(1.45,e.size/23);
  const shrink=Math.max(0,1-Math.max(0,age-flight-.18)*5);
  return {x,z,y:Math.max(ground(x,z),height)+size*.4,angle,spin:age*(5+random(seed,6)*12),size:size*shrink};
}

export function syncEarthBursts(r){
  let mesh=r.earthClods,count=0;
  for(const e of r.game.effects){
    if(e.type!=='earthBurst'||!r.game.isVisibleFor(0,e.x,e.y))continue;
    if(!mesh){
      const geometry=r.track(new THREE.DodecahedronGeometry(1));
      const material=r.track(new THREE.MeshStandardMaterial({flatShading:true,roughness:1}));
      mesh=r.earthClods=r.track(new THREE.InstancedMesh(geometry,material,r.mobileBudget?160:480));
      const colors=[0x553826,0x9f7754,0x795133,0x3d2b21,0xa48663,0x69432c];
      for(let i=0;i<mesh.instanceMatrix.count;i++)mesh.setColorAt(i,new THREE.Color(colors[i%colors.length]));
      mesh.castShadow=true;mesh.frustumCulled=false;r.scene.add(mesh);
    }
    const part=new THREE.Object3D(),n=Math.round(e.size*(r.mobileBudget?1.35:2.65));
    for(let i=0;i<n&&count<mesh.instanceMatrix.count;i++){
      const c=clodAt(e,i,r.sampleGround);
      if(c.size<=0)continue;
      part.position.set(c.x,c.y,c.z);
      part.rotation.set(c.spin,c.angle,c.spin*.57);
      part.scale.set(c.size*1.28,c.size*.65,c.size);
      part.updateMatrix();mesh.setMatrixAt(count++,part.matrix);
    }
  }
  if(mesh){mesh.count=count;mesh.visible=count>0;if(count)mesh.instanceMatrix.needsUpdate=true;}
}
