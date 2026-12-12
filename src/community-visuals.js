import { formaShell } from './forma-world.js';
import { conformSnowMark } from './snow-ground-field.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lunarReliefGLSL } from './lunar-terrain.js';
import { surfaceMaps } from './model-craft.js';
import { islandHeightGLSL } from './island-map.js';
import { ridgeGLSL, geologicalNoiseGLSL } from './theater-scenery.js';
import { battlefieldReliefGLSL } from './battlefield-relief.js';

export const COMMUNITY_3D_BUILDINGS = ['dock', 'radar', 'airfield', 'lab', 'super'];

export function conformGroundMark(material, game) {
  if(game.map.snowToSea)return conformSnowMark(material,game);
  const water = game.map.water, barriers = game.map.future || game.map.industrial ? [] : game.map.barriers;
  const checks = [
    ...game.map.bridges.map(b => `if (p.x >= ${Number(water?.x1 ?? 1010).toFixed(1)} && p.x <= ${Number(water?.x2 ?? 1230).toFixed(1)} && p.y >= ${b.y1.toFixed(1)} && p.y <= ${b.y2.toFixed(1)}) return 28.2;`),
    ...(water ? [`if (p.x > ${water.x1.toFixed(1)} && p.x < ${water.x2.toFixed(1)}) return -13.8;`] : []),
    ...barriers.map(b => `if (p.x > ${b.x1.toFixed(1)} && p.x < ${b.x2.toFixed(1)} && p.y > ${b.y1.toFixed(1)} && p.y < ${b.y2.toFixed(1)}) return -26.8;`)
  ].join('\n');
  material.onBeforeCompile = shader => {
    shader.vertexShader = `${geologicalNoiseGLSL}
    ${lunarReliefGLSL(game)}
    ${islandHeightGLSL(game.map)}
    ${battlefieldReliefGLSL(game)}
    float craterElevation(vec2 p) {
      ${ridgeGLSL(game.map)}
      ${game.map.industrial?'return 1.2;':''}
      ${game.map.islands?'float land = islandHeight(p); return land + battlefieldRelief(p) * clamp(land / 12.0, 0.0, 1.0) + 1.2;':''}
      ${checks}
      float edge = min(p.x, ${game.world.width.toFixed(1)} - p.x);
      float road = clamp((abs(p.y - ${game.homeY.toFixed(1)}) - 70.0) / 150.0, 0.0, 1.0);
      float base = clamp((edge - 650.0) / 240.0, 0.0, 1.0);
      float rolling = sin(edge * .009) * cos(p.y * .008) * 2.4 + sin(p.y * .017 + edge * .006) * 1.1;
      float plateau = ${game.map.future ? '0.0' : '(1.0 + sin(edge * .004)) * (1.0 + cos(p.y * .006)) * 6.0'};
      return (rolling * ${game.map.future ? '1.4' : '1.0'} + plateau + ${game.map.future ? 'moonRelief(p)' : '0.0'}) * road * base + battlefieldRelief(p) + 1.2;
    }\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 craterWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        craterWorld = instanceMatrix * craterWorld;
      #endif
      craterWorld = modelMatrix * craterWorld;
      craterWorld.y = craterElevation(craterWorld.xz);
      gl_Position = projectionMatrix * viewMatrix * craterWorld;`);
  };
  material.customProgramCacheKey = () => `贴地焦痕:${game.mapId}:${game.world.width}:${game.homeY}`;
  return material;
}

export function refineFacility(model, type, weather = material => material) {
  const batches = new Map(), materials = {
    steel: new THREE.MeshStandardMaterial({ name: '浅色金属', color: '#84908a', roughness: .65, metalness: .55 }),
    dark: new THREE.MeshStandardMaterial({ name: '设备深灰', color: '#303b3b', roughness: .85 }),
    mark: new THREE.MeshStandardMaterial({ name: '安全标线', color: '#cab66b', roughness: .8 })
  };
  const part = (size, position, kind = 'steel', rotation = 0) => {
    const geometry = new THREE.BoxGeometry(...size); geometry.rotateZ(rotation); geometry.translate(...position);
    if (!batches.has(kind)) batches.set(kind, []); batches.get(kind).push(geometry);
  };
  if (type === 'airfield') {
    for (let x = -3.5; x <= 1.5; x += .5) part([.035, .06, 3.4], [x, 2.53, -1.3]);
    for (const x of [-2.8, -.6, 1.5]) {
      part([.75, .15, .55], [x, 2.65, -1.3], 'dark');
      for (let z = -1.5; z < -1.1; z += .1) part([.72, .035, .025], [x, 2.74, z]);
    }
  } else if (type === 'radar') {
    for (const direction of [-1, 1]) for (let y = 1.8; y < 3.5; y += .55) part([.04, .95, .04], [direction * .3, y, -.5], 'steel', direction * .7);
    for (const x of [-1.6, 1.6]) {
      part([.8, .16, 1], [x, 1.56, -.4], 'dark');
      for (let z = -.8; z < .1; z += .15) part([.75, .03, .035], [x, 1.65, z]);
    }
  } else if (type === 'lab') {
    for (const z of [-1.4, 1.7]) for (const x of [-2, -.9, .2]) {
      part([.7, .12, .4], [x, 3.08, z], 'dark');
      part([.65, .035, .025], [x, 3.17, z], 'steel');
    }
    for (let x = -2.8; x < 2; x += .6) part([.06, .025, .2], [x, .4, 2.6], 'mark');
  } else if (type === 'super') {
    for (const x of [-2.7, 2.7]) for (let z = -2.8; z < 2; z += .6) part([.15, .025, .15], [x, .38, z], 'mark');
    for (const x of [-2.7, 2.7]) {
      part([.85, .12, .8], [x, 1.85, -2.4], 'dark');
      for (let z = -2.7; z < -2.1; z += .13) part([.8, .04, .03], [x, 1.94, z]);
    }
  }
  for (const [kind, geometries] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries, false), weather(materials[kind]));
    mesh.castShadow = mesh.receiveShadow = true; model.add(mesh);
    geometries.forEach(geometry => geometry.dispose());
  }
  return model;
}

export function createHarbor(weather = material => material, assets = {}) {
  const group = new THREE.Group(); group.name = 'dock';
  const materials = {
    concrete: new THREE.MeshStandardMaterial({ name: '混凝土', color: '#626960', roughness: .92 }),
    roof: new THREE.MeshStandardMaterial({ name: '港口金属屋面', color: '#425e68', roughness: .7, metalness: .3 }),
    panel: new THREE.MeshStandardMaterial({ name: '港口外墙', color: '#ffffff', vertexColors: true, roughness: .78, metalness: .2 }),
    steel: new THREE.MeshStandardMaterial({ name: '港机钢', color: '#869499', roughness: .55, metalness: .65 }),
    dark: new THREE.MeshStandardMaterial({ name: '港口橡胶', color: '#202930', roughness: .9 }),
    amber: new THREE.MeshStandardMaterial({ name: '安全黄', color: '#c5aa57', roughness: .65 }),
    team: new THREE.MeshStandardMaterial({ name: '阵营标识', color: '#59d7ec', emissive: '#59d7ec', emissiveIntensity: .25 }),
    glass: new THREE.MeshStandardMaterial({ name: '港口玻璃', color: '#213e4a', roughness: .3, metalness: .55 })
  };
  const batches = new Map();
  const add = (geometry, position, kind, rotation = 0) => {
    geometry.rotateY(rotation); geometry.translate(...position);
    if (['panel', 'cargoBlue', 'cargoRed', 'cargoSand', 'cargoGreen'].includes(kind)) {
      const tint = new THREE.Color(({ cargoBlue:'#456b7c', cargoRed:'#985346', cargoSand:'#b2a17e', cargoGreen:'#567b70' })[kind] ?? '#81908d');
      const { position: p, normal: n, uv } = geometry.attributes;
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < p.count; i++) {
        // 箱体两侧按纵向压筋，顶部稍褪色，箱底保留堆叠阴影。
        uv.setXY(i, (Math.abs(n.getZ(i)) > .7 ? p.getX(i) : p.getZ(i)) * .62, (Math.abs(n.getY(i)) > .7 ? p.getX(i) : p.getY(i)) * .5);
        const sun = .89 + .15 * n.getY(i) + .12 * (p.getY(i) - position[1]);
        colors[3*i] = tint.r * sun; colors[3*i+1] = tint.g * sun; colors[3*i+2] = tint.b * sun;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); kind = 'panel';
    }
    if (kind === 'concrete') {
      const positions = geometry.attributes.position, normals = geometry.attributes.normal, uv = geometry.attributes.uv;
      for (let i = 0; i < positions.count; i++) uv.setXY(i, (Math.abs(normals.getX(i)) > .5 ? positions.getZ(i) : positions.getX(i)) / 4, (Math.abs(normals.getY(i)) > .5 ? positions.getZ(i) : positions.getY(i)) / 4);
    }
    if (!batches.has(kind)) batches.set(kind, []);
    batches.get(kind).push(geometry);
  };
  Object.assign(materials.concrete,surfaceMaps('concrete'));
  if (assets.concrete) {
    Object.assign(materials.concrete, assets.concrete);
    materials.concrete.color.set('#c6c8bf');
    materials.concrete.normalScale.setScalar(.45);
  }
  Object.assign(materials.roof,surfaceMaps('cladding'));
  Object.assign(materials.steel,surfaceMaps('armor'));
  Object.assign(materials.dark,surfaceMaps('rubber'));
  Object.assign(materials.panel, surfaceMaps('cladding'));
  const box = (size, position, kind) => {
    const beveled = kind==='panel' && Math.min(...size)>1;
    add(beveled ? formaShell(size,.075) : new THREE.BoxGeometry(...size), position, kind);
  };
  const girder = (from,to,width=.1,kind='steel') => {
    const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),center=a.clone().add(b).multiplyScalar(.5);
    const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
    const g=new THREE.BoxGeometry(width,a.distanceTo(b),width);g.applyMatrix4(new THREE.Matrix4().compose(center,rotation,new THREE.Vector3(1,1,1)));add(g,[0,0,0],kind);
  };
  box([7.2, .35, 8], [0, .2, 0], 'concrete');
  box([2.6, 1.7, 4], [-1.65, 1.2, 0], 'panel');
  for(const side of [-1,1])add(new THREE.BoxGeometry(1.55,.12,4.3).rotateZ(-side*.22),[-1.65+side*.72,2.35,0],'roof');
  for (let x = -2.9; x < -.3; x += .3) box([.035, .045, 4.1], [x, 2.58-Math.abs(x+1.65)*.22, 0], 'steel');
  for (const z of [-1.6, 1.6]) {
    box([.7, .2, .65], [-1.6, 2.34, z], 'steel');
    for (let x = -1.85; x < -1.3; x += .09) box([.035, .035, .55], [x, 2.46, z], 'dark');
  }
  for (let z = -1.5; z <= 1.5; z += 1) {
    box([.08, 1.65, .09], [-.3, 1.2, z], 'steel');
    box([.1, .48, .62], [-.3, 1.65, z], 'glass');
  }
  box([.12, 1.35, 1.6], [-.25, 1.05, 0], 'dark');
  box([.12, .12, 2.1], [-.23, 1.85, 0], 'team');
  // 长沿岸码头匹配货船长度；设施的战斗碰撞、建造占地和维修范围保持原规则。
  box([7.7, .35, 20], [4.8, .55, 0], 'concrete');
  box([3.1, .35, 24], [10.2, .55, 0], 'concrete');
  // 吊车沿同一组轨道移动，装卸车道贯通箱场。避免三组重叠轨道产生闪烁。
  for(const side of [-1,1]) {
    box([.085,.033,22],[10+side*1.1,.739,0],'steel');
    box([.052,.018,19.7],[7.68+side*.85,.739,0],'amber');
  }
  for(let i=-6;i<=6;i++)box([.055,.018,.76],[7.68,.739,i*1.52],'amber');
  for (const z of [-10, -6, -2, 2, 6, 10]) {
    box([.45, 2, .45], [10.2, -.6, z], 'concrete');
    box([.22, .45, 1.1], [11.9, .55, z], 'dark');
    add(new THREE.CylinderGeometry(.08, .1, .35, 10), [11.45, .94, z + .75], 'steel');
    box([.12, .02, 2], [11.55, .745, z], 'amber');
    box([.25,.08,.7],[11.4,1,z+.75],'steel');
    for(const dy of [-.1,.1])box([.3,.05,.8],[12.05,.52+dy,z],'dark');
  }
  for (const z of [-7, 0, 7]) {
    if (assets.crane) {
      const crane = assets.crane.clone(); crane.name = '开放资产装卸吊机';
      crane.position.set(10.8, 5.1, z); crane.rotation.y = Math.PI / 2;
      crane.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true; }); group.add(crane);
      for (const x of [10, 11.5]) {
        for (const offset of [-2.45, 2.45]) {
          box([.2, 4.0, .2], [x, 2.8, z + offset], 'amber');
          box([.36, .25, .46], [x, .85, z + offset], 'dark');
        }
        box([.2, .24, 5.4], [x, 4.8, z], 'steel');
        add(new THREE.BoxGeometry(.1, 5.9, .1).rotateX(.94), [x, 2.8, z], 'steel');
      }
      continue;
    }
    for (const x of [8.9, 11.1]) box([.2, 4.7, .2], [x, 3.1, z], 'steel');
    // 四腿门架、双轨悬臂、斜撑与双吊索组成完整港机，所有静态结构按材质合批。
    for(const x of [8.9,11.1])for(const side of [-1,1]){
      box([.18,4.5,.18],[x,3.0,z+side*1.1],'amber');
      box([.48,.24,.72],[x,.88,z+side*1.1],'dark');
      girder([x,1.1,z+side*1.1],[x,5.18,z-side*1.1],.095);
    }
    for(const side of [-1,1]){
      box([7.4,.18,.14],[10.5,5.6,z+side*.35],'amber');
      box([7.4,.12,.12],[10.5,6.12,z+side*.35],'steel');
      for(let x=7;x<14;x+=.8)girder([x,5.7,z+side*.35],[x+.8,6.1,z+side*.35],.065);
      girder([8.9,5.6,z+side*.35],[9.6,7.1,z],.08);
      girder([9.6,7.1,z],[14.1,6.1,z+side*.35],.055);
      box([.028,2.25,.028],[13,4.4,z+side*.32],'dark');
    }
    box([1.8,.14,1.1],[13,3.23,z],'amber');
    box([.65,.7,.85],[10.9,5.12,z],'glass');
  }
  let containers = 0;
  for (const z of [-8.7, -5.3, -1.9, 1.9, 5.3, 8.7]) for (const x of [2.4, 4.1, 5.8]) for (let layer = 0; layer < (x === 4.1 ? 2 : 1); layer++) {
    containers++;
    const color = containers % 5 === 2 ? 'cargoSand' : containers % 7 === 1 ? 'cargoGreen' :
      (x < 3) === (z < 0) ? 'cargoBlue' : 'cargoRed';
    const y = 1.25 + layer * 1.04;
    box([1.45, 1, 2.3], [x, y, z], color);
    for (const side of [-1, 1]) {
      for(const end of [-1,1])box([.048, 1.02, .052], [x + side * .714, y, z + 1.136 * end], color);
      box([1.4, .035, .035], [x, y + .515, z + 1.12 * side], 'steel');
      box([.032,.91,.026],[x+side*.31,y,z+1.158],'steel');
    }
    box([.34,.21,.02],[x+.49,y+.26,z+1.155],'amber');
  }
  for (const [kind, geometries] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries, false), kind === 'concrete' && assets.concrete ? materials[kind] : weather(materials[kind]));
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    geometries.forEach(geometry => geometry.dispose());
  }
  group.userData.harborLayout = { cranes: 3, containers, procedural: !assets.crane, trussGantry: true };
  return group;
}

export function createCraterDebris() {
  const pieces = [], random = i => { const n = Math.sin(i * 127.13) * 43758.5; return n - Math.floor(n); };
  for (let i = 0; i < 32; i++) {
    if (i % 7 === 0) continue;
    const angle = i * Math.PI * 2 / 32 + random(i + 40) * .07;
    const radius = .32 + random(i + 90) * .13, width = .012 + random(i + 60) * .018;
    const rock = new THREE.ConeGeometry(width, .012 + random(i + 80) * .035, 5);
    rock.rotateY(angle); rock.scale(1.8, 1, .75);
    rock.translate(Math.cos(angle) * radius, .015, Math.sin(angle) * radius);
    pieces.push(rock.toNonIndexed()); rock.dispose();
  }
  const geometry = mergeGeometries(pieces, false); pieces.forEach(piece => piece.dispose());
  return geometry;
}
