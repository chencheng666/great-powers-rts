import * as THREE from 'three';
import { trenchGeometry } from './cover-scenery.js';
import { MAX_SECTIONS } from './trenches.js';
import { TrenchSurface } from './trench-surface.js';
import { groundContact } from './terrain-contact.js';

function createPieces(r,broken,side=0){
  const geo=r.track(trenchGeometry(r.game.map.climate==='cold',broken,side));
  const mat=r.track(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97}));
  const mesh=r.track(new THREE.InstancedMesh(geo,mat,r.game.fixedSections.length+MAX_SECTIONS*r.game.players.length));
  mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
  mesh.count=0;r.scene.add(mesh);
  return mesh;
}

export function syncEarthworks(r) {
  const g=r.game;
  if(!r.trenchSurface&&!g.fixedSections?.length&&!g.earthworks?.length&&!g.shellCraters?.length)return;
  const surface=r.trenchSurface??=r.track(new TrenchSurface(r));
  if(!surface.sync())return;
  // 站在原地的步兵也要随塌方及清障后变化的地面重新落脚。
  for(const e of r.entities.values()){e.groundX=undefined;e.footing=null;}
  if(!surface.applied.size)return;
  const walls=r.dugMesh??=createPieces(r,false,1);
  const opposite=r.otherWall??=createPieces(r,false,-1);
  const rubble=r.rubbleMesh??=createPieces(r,true);
  const part=new THREE.Object3D();
  walls.count=opposite.count=rubble.count=0;
  for(const s of surface.applied.keys()){
    const [x,y,u,v]=s,damaged=g.collapsedTrenches.has(s);

    const a=groundContact(surface.geo,[],x,y),b=groundContact(surface.geo,[],u,v);
    const length=Math.hypot(u-x,v-y);
    part.position.set((x+u)/2,(a+b)/2,(y+v)/2);
    part.rotation.set(0,Math.atan2(y-v,u-x),Math.atan2(b-a,length));
    part.scale.set(Math.hypot(length,b-a),14*surface.scale,14);
    part.updateMatrix();
    if(damaged){rubble.setMatrixAt(rubble.count++,part.matrix);continue;}
    // 支壕交汇处不横放木板堵住通路。
    for(const side of [-1,1]){
      const px=part.position.x-side*(v-y)*7.8/length,pz=part.position.z+side*(u-x)*7.8/length;
      if(surface.heightAt(px,pz)<groundContact(surface.geo,[],px,pz)-2*surface.scale)continue;
      const mesh=side===1?walls:opposite;
      mesh.setMatrixAt(mesh.count++,part.matrix);
    }
  }
  for(const mesh of [walls,opposite,rubble])mesh.instanceMatrix.needsUpdate=true;
}
