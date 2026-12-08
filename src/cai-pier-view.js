import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import fingerMesh from './cai-pier-mesh.json' with { type: 'json' };
import quayMesh from './cai-quay-mesh.json' with { type: 'json' };
import { CAI_QUAY_DEPTH, CAI_ACCESS_ACROSS } from './cai-harbor-layout.js';
import { caiBerthLayout, harborPoint, caiBerthStates } from './cai-berths.js';

function repeatedPart(data, material, count, track) {
  const geometry = track(new THREE.BufferGeometry());
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
  geometry.setAttribute('color', new THREE.Uint8BufferAttribute(data.colors, 3, true));
  geometry.setIndex(data.indices);
  const part = track(new THREE.InstancedMesh(geometry, material, count));
  part.receiveShadow = true;
  return part;
}

const signColors = {空闲:'#214652', 进港:'#794713', 靠泊:'#15513f'};
function paintSign(ctx, slot, status) {
  const x = 128 * slot;
  ctx.fillStyle = signColors[status];
  ctx.fillRect(x,0,128,64);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff8d9';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText(String(slot+1).padStart(2,'0'),x+5,33);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(status,x+70,34);
}

export function createCaiPiers(home, harbor, track) {
  const root = new THREE.Group();
  root.name = '潮汐海峡编号突堤';
  root.position.set(home.x, 10.2, home.y);
  root.rotation.y = -harbor.angle;
  const slots = caiBerthLayout(harbor);
  const material = track(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86}));
  const fingers = repeatedPart(fingerMesh, material, slots.length, track);
  const quay = repeatedPart(quayMesh, material, slots.length, track);
  const canvas = document.createElement('canvas');
  canvas.width = 128 * slots.length; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const atlas = track(new THREE.CanvasTexture(canvas));
  atlas.colorSpace = THREE.SRGBColorSpace;
  const plates = [];
  for (const {slot,pierAcross} of slots) {
    fingers.setMatrixAt(slot,new THREE.Matrix4().makeTranslation(210,6,pierAcross));
    // 相邻突堤共用岸台段的端面，中部货运通道较宽，不额外增加一个空泊位。
    const low = slot ? (slots[slot-1].pierAcross+pierAcross)/2 : pierAcross-20;
    const high = slot+1 < slots.length ? (slots[slot+1].pierAcross+pierAcross)/2 : pierAcross+20;
    const segment = new THREE.Matrix4().makeScale(1,1,(high-low)/175);
    quay.setMatrixAt(slot,segment.setPosition(CAI_QUAY_DEPTH,3,(high+low)/2));
    const plate = new THREE.PlaneGeometry(63,28);
    const uv = plate.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i,(slot+.012+uv.getX(i)*.976)/slots.length);
    plate.rotateX(-Math.PI/2).rotateY(harbor.angle).translate(280,11,pierAcross);
    plates.push(plate);
    paintSign(ctx,slot,'空闲');
  }
  const labels = new THREE.Mesh(track(mergeGeometries(plates)),track(new THREE.MeshBasicMaterial({map:atlas})));
  plates.forEach(p=>p.dispose());
  // 车道与岸台在同一横断面相接；坡面从陆地标高 8 缓升至岸台顶面 17.7。
  const ramp = new THREE.BufferGeometry();
  const start = -55, end = CAI_QUAY_DEPTH-31, halfWidth = 18;
  ramp.setAttribute('position',new THREE.Float32BufferAttribute([
    start,-2.05,CAI_ACCESS_ACROSS-halfWidth,start,-2.05,CAI_ACCESS_ACROSS+halfWidth,
    end,7.56,CAI_ACCESS_ACROSS-halfWidth,end,7.56,CAI_ACCESS_ACROSS+halfWidth
  ],3));
  ramp.setIndex([0,1,2,2,1,3]);ramp.computeVertexNormals();
  root.add(new THREE.Mesh(track(ramp),track(new THREE.MeshStandardMaterial({color:'#676b68',roughness:.9}))));
  root.add(quay, fingers, labels);
  const positions = slots.map(b=>harborPoint(home,harbor.angle,245,b.across));
  let previous = slots.map(()=>'空闲'), nextCheck = 0;
  root.userData.updateBerths = (game, now) => {
    if(now < nextCheck) return;
    nextCheck = now + 250;
    const states = caiBerthStates(game, home, positions);
    states.forEach((status,slot)=>{
      if(status === previous[slot]) return;
      paintSign(ctx,slot,status);
      atlas.needsUpdate = true;
    });
    previous = states;
  };
  return root;
}
