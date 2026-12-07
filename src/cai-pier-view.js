import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import mesh from './cai-pier-mesh.json' with { type: 'json' };
import { caiBerthLayout } from './cai-berths.js';

export function createCaiPiers(home, harbor, track) {
  const root = new THREE.Group();
  root.name = '潮汐海峡编号突堤';
  root.position.set(home.x, 0, home.y);
  root.rotation.y = -harbor.angle;
  const slots = caiBerthLayout(harbor);
  const shape = track(new THREE.BufferGeometry());
  shape.setAttribute('position',new THREE.Float32BufferAttribute(mesh.positions,3));
  shape.setAttribute('normal',new THREE.Float32BufferAttribute(mesh.normals,3));
  shape.setAttribute('color',new THREE.Uint8BufferAttribute(mesh.colors,3,true));
  shape.setIndex(mesh.indices);
  const fingers = track(new THREE.InstancedMesh(shape,track(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86})),slots.length));
  const apron = new THREE.Mesh(track(new THREE.BoxGeometry(68,8,slots.at(-1).pierAcross-slots[0].pierAcross+40)),
    track(new THREE.MeshStandardMaterial({color:0x878e87,roughness:.93})));
  apron.position.set(72,3,(slots.at(-1).pierAcross+slots[0].pierAcross)/2);
  const pavement = document.createElement('canvas');
  pavement.width=96; pavement.height=128;
  const road=pavement.getContext('2d');
  road.fillStyle='#adb1a9';road.fillRect(0,0,96,128);
  road.fillStyle='#797f7b';road.fillRect(0,0,96,2);
  road.fillStyle='#d8c17b';road.fillRect(5,0,2,128);road.fillRect(89,0,2,128);
  road.fillStyle='#e2dfca';road.fillRect(47,24,2,49);
  const surface=track(new THREE.CanvasTexture(pavement));
  surface.colorSpace=THREE.SRGBColorSpace;surface.wrapT=THREE.RepeatWrapping;
  surface.repeat.y=slots.length * 2;apron.material.map=surface;
  root.add(apron,fingers);
  fingers.receiveShadow = apron.receiveShadow = true;

  // 一张编号图集和一个网格画完所有号码，远景不会按泊位增加绘制次数。
  const canvas = document.createElement('canvas');
  canvas.width = 96 * slots.length; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle='#203f49';ctx.fillRect(0,0,canvas.width,64);
  ctx.fillStyle='#fff5c8';ctx.font='bold 52px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const plates = [];
  for (const {slot,pierAcross} of slots) {
    fingers.setMatrixAt(slot,new THREE.Matrix4().makeTranslation(210,6,pierAcross));
    ctx.fillText(String(slot+1).padStart(2,'0'),96*slot+48,34);
    const plate = new THREE.PlaneGeometry(47,26);
    const uv=plate.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,(slot+.015+uv.getX(i)*.97)/slots.length);
    plate.rotateX(-Math.PI/2);
    plate.rotateY(harbor.angle);
    plates.push(plate.translate(287,10.4,pierAcross));
  }
  const atlas=track(new THREE.CanvasTexture(canvas));atlas.colorSpace=THREE.SRGBColorSpace;
  root.add(new THREE.Mesh(track(mergeGeometries(plates)),track(new THREE.MeshBasicMaterial({map:atlas}))));
  plates.forEach(p=>p.dispose());
  return root;
}
