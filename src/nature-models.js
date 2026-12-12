import * as THREE from 'three';
import { NATURE_MESH_DATA } from './nature-kit-mesh-data.js';

export const NATURE_LOGS=Object.freeze(['log_pineA','log_pineB']);
export const NATURE_ROCKS=Object.freeze(['rock_largeB','rock_largeD']);

export function natureGeometry(name) {
  const data=NATURE_MESH_DATA[name];
  if(!data)throw new Error(`缺少自然场景模型：${name}`);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
  // 用面朝向区分倒木端面、树皮和贴地阴影，整批仍共用一个顶点色材质。
  const wood = name.startsWith('log_');
  const color = new THREE.Color(wood ? '#805e43' : name==='rock_largeB' ? '#77796d' : '#696d65');
  const cut = new THREE.Color('#c89f6e');
  geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const colors=[], { position,normal }=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const tint = wood && Math.abs(normal.getX(i))>.88 ? cut : color;
    const light = .65+.45*position.getY(i)/geometry.boundingBox.max.y+.08*normal.getY(i);
    colors.push(tint.r*light,tint.g*light,tint.b*light);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.userData={source:'Kenney Nature Kit 2.1',model:data.sourceModel,license:'CC0-1.0'};return geometry;
}
