import * as THREE from 'three';
import { mergeParts, craftedMaterial } from './model-craft.js';
import { formaGeometry } from './forma-world.js';
import { refineAirfieldRunway } from './airfield-presentation.js';

export function createProceduralAirfield() {
  const root=new THREE.Group();root.name='airfield';
  const body=new THREE.Group();body.name='机场地面保障设施';root.add(body);
  const concrete=craftedMaterial('机场混凝土','#94988e','concrete',.94,.05);
  const roof=craftedMaterial('机库防护屋面','#687770','cladding',.83,.22);
  const steel=craftedMaterial('机场检修金属','#88969a','coating',.5,.55);
  const dark=new THREE.MeshStandardMaterial({name:'机库内部',color:'#1d2a2c',roughness:.92});
  const glass=new THREE.MeshStandardMaterial({name:'塔台玻璃',color:'#304d58',roughness:.24,metalness:.35});
  const team=new THREE.MeshStandardMaterial({name:'阵营标识',color:'#64d8e4',roughness:.7});
  const add=(g,m,pos,rotation)=>{const mesh=new THREE.Mesh(g,m);mesh.position.set(...pos);if(rotation)mesh.rotation.set(...rotation);body.add(mesh);return mesh;};
  const box=(m,pos,size)=>add(new THREE.BoxGeometry(...size),m,pos);
  const bulkhead = new THREE.Shape();
  bulkhead.moveTo(-1.32,0);bulkhead.lineTo(1.32,0);
  bulkhead.absarc(0,.3,1.32,0,Math.PI);bulkhead.closePath();
  for(const x of [-2.55,1.1]){
    const radius=1.48;
    const arch=formaGeometry('hangar-arch').rotateX(Math.PI/2);
    add(arch,roof,[x,.08,-4.1]);
    add(new THREE.ShapeGeometry(bulkhead,8),dark,[x,.08,-4.05]);
    box(concrete,[x,.08,-2.32],[3.15,.12,3.76]);
    // 门楣在拱壳内侧，两套卷帘保持不同开度；检修过道与机库门均朝向跑道。
    for(const side of [-1,1]){
      box(steel,[x+side*1.02,.675,-1.3],[.075,1.11,.08]);
      for(const y of [.32,.53]) box(team,[x+side*1.02,y,-1.255],[.076,.07,.018]);
      box(steel,[x+side*.76,.154,-.9],[.036,.026,.68]);
      box(dark,[x+side*1.25,.38,-1.308],[.31,.53,.04]);
    }
    box(steel,[x,1.23,-1.3],[2.1,.075,.09]);
    const start = x < 0 ? 1.02 : .38;
    box(roof,[x,(1.22+start)/2,-1.37],[1.98,1.22-start,.06]);
    for(let y=start;y<1.22;y+=.105)box(steel,[x,y,-1.334],[1.98,.025,.02]);
    box(dark,[x,1.37,-1.4],[1.46,.22,.04]);
    for(let i=-2;i<=2;i++)box(glass,[x+i*.27,1.36,-1.37],[.23,.14,.025]);
    // 拱壳截面和门框成形，机库内部留空，避免用实心方块表示机库。
    for(const z of [-3.8,-2.7,-1.6]){
      const rib=new THREE.TorusGeometry(radius+.014,.025,3,20,Math.PI);add(rib,concrete,[x,.38,z]);
    }
    for (const z of [-3.27,-2.17]) {
      box(dark,[x,1.885,z],[.46,.12,.47]);
      box(steel,[x,1.958,z],[.52,.045,.56]);
      for(let i=-1;i<=1;i++)box(dark,[x+i*.11,1.986,z],[.045,.016,.42]);
    }
  }
  box(concrete,[4.03,1.25,-2.65],[.86,2.4,.92]);
  box(steel,[4.03,2.51,-2.65],[2.1,.14,1.96]);
  box(glass,[4.03,2.93,-2.65],[1.52,.72,1.43]);
  box(roof,[4.03,3.34,-2.65],[1.72,.13,1.63]);
  for(const dx of [-.72,0,.72])for(const dz of [-.68,.68])box(steel,[4.03+dx,2.94,-2.65+dz],[.055,.76,.055]);
  for (const side of [-1,1]) {
    // 塔台环廊、栏杆和窗框共享现有金属材质。
    for(const y of [2.68,2.82]){
      box(steel,[4.03,y,-2.65+.94*side],[2.04,.028,.028]);
      box(steel,[4.03+1.01*side,y,-2.65],[.028,.028,1.88]);
    }
    for (const dx of [-1,0,1])box(steel,[4.03+dx,2.7,-2.65+.94*side],[.028,.26,.028]);
    box(steel,[4.03+.76*side,2.94,-2.65],[.052,.71,.05]);
    for(const y of [.95,1.55])box(glass,[4.03+.43*side,y,-2.65],[.023,.17,.41]);
  }
  box(dark,[4.03,.45,-2.188],[.42,.78,.028]);
  box(steel,[4.03,.89,-2.05],[.62,.053,.34]);
  add(new THREE.CylinderGeometry(.026,.037,.64,8),steel,[4.5,3.72,-3.1]);
  add(new THREE.CylinderGeometry(.067,.067,.097,8),team,[4.5,4.05,-3.1]);
  box(team,[4.03,1.89,-2.16],[.66,.13,.018]);
  for(let y=.3;y<2.4;y+=.2)box(steel,[4.5,y,-2.65],[.08,.03,.45]);
  for(const x of [-4.08,-3.4]){
    add(new THREE.CylinderGeometry(.22,.22,.58,12),steel,[x,.42,.05]);
    box(dark,[x,.74,.05],[.4,.04,.38]);
  }
  const radar=new THREE.Group();radar.name='facility_radar';radar.position.set(-4.4,1.9,-4.1);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,2.1,8),steel);mast.position.set(-4.4,1.1,-4.1);body.add(mast);
  const antenna=new THREE.Mesh(new THREE.BoxGeometry(1.15,.38,.09),steel);radar.add(antenna);
  const back=new THREE.Mesh(new THREE.BoxGeometry(.85,.07,.24),steel);back.position.z=.1;radar.add(back);
  root.add(mergeParts(radar));mergeParts(body);refineAirfieldRunway(root);
  root.userData.proceduralFacility=true;root.userData.airfieldLayout={hangars:2,towers:1,parking:6};
  return root;
}
