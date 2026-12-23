import * as THREE from 'three';
import { trenchGeometry } from './cover-scenery.js';
import { MAX_SECTIONS } from './trenches.js';

// 动态壕沟随地表倾角铺设，壕壁、木桩和脚板共用一次实例绘制。
export function syncEarthworks(r) {
  const g=r.game, sections=g.earthworks;
  if(!sections?.length && !r.dugMesh)return;
  if(!r.dugMesh) {
    const geo=r.track(trenchGeometry(g.map.climate==='cold',true));
    const mat=r.track(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98}));
    const mesh=r.dugMesh=new THREE.InstancedMesh(geo,mat,MAX_SECTIONS*g.players.length);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    r.track(mesh);
    r.scene.add(mesh);
  }
  const mesh=r.dugMesh;
  if(r.dugSource===sections && mesh.count===sections.length)return;
  r.dugSource=sections;
  const part=new THREE.Object3D();
  mesh.count=0;
  for(const [x,y,u,v] of sections) {
    const a=r.sampleGround(x,y), b=r.sampleGround(u,v);
    const length=Math.hypot(u-x,v-y);
    part.position.set((x+u)/2,(a+b)/2,(y+v)/2);
    part.rotation.set(0,Math.atan2(y-v,u-x),Math.atan2(b-a,length));
    part.scale.set(Math.hypot(length,b-a)+.5,14,14);
    part.updateMatrix();
    mesh.setMatrixAt(mesh.count++,part.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
}
