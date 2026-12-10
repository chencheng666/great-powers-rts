import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPersonnel} from '../src/personnel-models.js';
import {personnelLOD} from '../src/personnel-lod.js';
const triangles=root=>{let total=0;root.traverse(m=>{if(m.isMesh)total+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3});return total;};
for(const type of ['rifle','engineer','scout'])test(`${type}：远景减面超过 80%，保留关节、队色和主体轮廓`,()=>{
 const source=createPersonnel(type),nearTriangles=triangles(source),nearGeometry=[];let expectedTeam=false;
 source.traverse(m=>{if(m.isMesh){nearGeometry.push([m,m.geometry,m.geometry.attributes.position.array.slice()]);if(m.material.name==='阵营标识'){expectedTeam=true;m.material.color.set('#ff3311')}}});
 const lod=personnelLOD(source),a=new THREE.Box3().setFromObject(source),b=new THREE.Box3().setFromObject(lod);
 // 远景移除枪口小件和鞋底凸纹，包围盒变化不得超过人物高度的 3%。
 assert.ok(triangles(lod)<nearTriangles*.2);assert.ok(a.min.distanceTo(b.min)<.05&&a.max.distanceTo(b.max)<.05);
 for(const joint of ['upper_body','weapon_pose','leg_left','leg_right','knee_left','knee_right']){const x=source.getObjectByName(joint),y=lod.getObjectByName(joint);assert.ok(y);assert.deepEqual(y.position.toArray(),x.position.toArray());}
 const color=new THREE.Color('#ff3311');let teamFound=false;
 lod.traverse(m=>{if(m.isMesh){const colors=m.geometry.attributes.color;assert.equal(colors.count,m.geometry.attributes.position.count);for(let i=0;i<colors.count;i++)if(Math.abs(colors.getX(i)-color.r)<1e-5&&Math.abs(colors.getY(i)-color.g)<1e-5&&Math.abs(colors.getZ(i)-color.b)<1e-5)teamFound=true;for(const name of ['position','normal','uv','color'])for(const v of m.geometry.attributes[name].array)assert.ok(Number.isFinite(v));}});
 assert.equal(teamFound,expectedTeam);for(const [mesh,geometry,positions]of nearGeometry){assert.equal(mesh.geometry,geometry);assert.deepEqual(mesh.geometry.attributes.position.array,positions);}
});

test('步枪兵在两档细节下都遮住面部，工程师和侦察兵沿用原造型', () => {
  for (const distant of [false, true]) {
    for (const type of ['rifle', 'engineer', 'scout']) {
      const names = new Set();
      createPersonnel(type, { distant }).traverse(part => {
        if (part.isMesh) names.add(part.material.name);
      });
      assert.equal(names.has('深灰布面罩'), type === 'rifle');
      assert.equal(names.has('烟黑护目镜'), type === 'rifle');
      assert.equal(names.has('皮肤'), type !== 'rifle');
    }
  }
});
