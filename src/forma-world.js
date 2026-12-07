import * as THREE from 'three';
import meshes from './forma-world-meshes.json' with {type:'json'};

// 原型只读。每个调用者持有自己的几何体，可以安全地合批、变换和释放。
const templates = new Map();
export function formaGeometry(name) {
  if (!templates.has(name)) {
    const data = meshes[name];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));
    if (data.colors) geometry.setAttribute('color',new THREE.Uint8BufferAttribute(data.colors,3,true));
    geometry.setIndex(data.indices);
    // 固定投影轴，给沿用旧涂层材质的折面保留连续的平面 UV。
    const uv = [];
    for (let i=0;i<data.positions.length;i+=3) {
      const [x,y,z] = data.positions.slice(i,i+3);
      const [nx,ny,nz] = data.normals.slice(i,i+3).map(Math.abs);
      if (ny>=nx && ny>=nz) uv.push(.5+x,.5-z);
      else if (nx>=nz) uv.push(.5+z,.5+y);
      else uv.push(.5+x,.5+y);
    }
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.userData.forma = name;
    templates.set(name,geometry);
  }
  return templates.get(name).clone();
}

export function formaShell(size, radius) {
  const g = formaGeometry('equipment-shell'), p = g.attributes.position;
  const bevel = Math.min(radius,Math.min(...size)*.35);
  // 源网格宽一单位、倒角宽八分之一。只移动面心之间的距离，狭长构件也保留等宽倒角。
  for (let i=0;i<p.count;i++) for (let axis=0;axis<3;axis++) {
    const v=p.getComponent(i,axis);
    p.setComponent(i,axis,Math.sign(v)*(size[axis]*.5-(.5-Math.abs(v))*8*bevel));
  }
  return g;
}

const props = {
  warehouse: ['warehouse',1/104,0],
  cargo: ['cargo-container',.01,Math.PI/2],
  siteOffice: ['site-office',1/103,0],
  stationGate: ['station-gate',1/99,0]
};
export function formaScenery(name) {
  const spec=props[name];
  if (!spec) return null;
  const [part,scale,yaw]=spec;
  return formaGeometry(part).scale(scale,scale,scale).rotateY(yaw);
}
