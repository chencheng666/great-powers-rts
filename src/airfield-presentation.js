import { BUILDINGS, UNITS } from './data.js';
import * as THREE from 'three';
import { craftedMaterial, mergeParts } from './model-craft.js';
import { runwayAircraft, AIRFIELD_LAYOUT, AIRFIELD_SLOTS, airfieldTaxiRoute, onAirfieldPavement } from './airfield-rules.js';
import { aircraftGroundFactor } from './model-scale.js';

const clamp = value => Math.max(0, Math.min(1, value));

export function fixedWingPresentation(type, future = false) {
  return runwayAircraft(type, future);
}

// 雪岭基地的平地标高为 8，渲染接地偏移为 1。临岸部分由铺装侧壁承托，飞机与标线共用同一标高。
const pavementGround = (map, height) => map?.snowToSea ? Math.max(9, height) : height;

export function airfieldSurfaceHeight(game, entity, groundHeight) {
  const pavement = game.ownedBuildings?.(entity.owner, 'airfield').find(b => {
    const scale = b.size / 7.2;
    return onAirfieldPavement((entity.x - b.x) / scale, (entity.y - b.y) / scale);
  });
  return pavement ? pavementGround(game.map, groundHeight) + pavement.size / 7.2 * AIRFIELD_LAYOUT.pavementTop : groundHeight;
}

export function aircraftGroundHeight(game, entity, entry, groundHeight) {
  const clearance = entry.model?.userData.groundClearance ?? entry.groundClearance;
  const offset = clearance === undefined ? 4 : Math.max(0, clearance) * entry.scale * aircraftGroundFactor(entity.type) + .2;
  return airfieldSurfaceHeight(game, entity, groundHeight) + offset;
}

export function glideProfile(distance, groundRadius) {
  const fraction = clamp((distance - groundRadius) / 260);
  // 最后约 78 世界单位逐渐拉平，接地时回到水平；仅改变表现姿态。
  const smooth = value => value * value * (3 - 2 * value);
  let pitch = 0;
  if (fraction > 0 && fraction < .3) {
    const flare = smooth(clamp(fraction / .1));
    const descent = smooth(clamp((fraction - .1) / .2));
    pitch = .06 * flare * (1 - descent) - .07 * descent;
  } else if (fraction >= .3) pitch = -.07 * (1 - smooth(clamp((fraction - .85) / .15)));
  return { fraction, pitch: pitch || 0 };
}

export function fixedWingHeight(game, entity, entry, groundHeight, cruiseHeight, deckHeight) {
  const cargo = entity.reinforcement?.cargo;
  if (cargo) {
    const base = aircraftGroundHeight(game, entity, entry, groundHeight);
    const fraction = cargo.stage === 'approach' ? 1 : clamp(cargo.fraction);
    const pitch = cargo.stage === 'climb' ? .07 : cargo.stage === 'glide' ? -.06 * Math.sin(Math.PI * fraction) : 0;
    return { height: base + (cruiseHeight - base) * fraction, pitch };
  }
  if (!(fixedWingPresentation(entity.type, game.map.future)||game.frontlineVersion===1&&UNITS[entity.type]?.tags.includes('jet')&&!UNITS[entity.type]?.tags.includes('logistics')) || entity.deckApproach || entity.embarkedIn) return null;
  const grounded = game.aircraftGrounded(entity);
  // 所有机型都须站在铺装表面上，不能仅为带起落架细节的机型抬高。
  const groundOffset = aircraftGroundHeight(game, entity, entry, groundHeight) - groundHeight;
  if (entity.deployment) {
    // 起飞队列已经接管离场，清掉停机标记，避免离开队列后再次从地面起飞。
    entry.wasGrounded = false; entry.takeoffOrigin = null;
    const travel = Math.hypot(entity.x - entity.deployment.fromX, entity.y - entity.deployment.fromY);
    const fraction = clamp((travel - 45) / 110);
    const start = deckHeight ?? (groundHeight + groundOffset);
    return { height: start + (cruiseHeight - start) * fraction, pitch: fraction > 0 && fraction < 1 ? .08 : 0 };
  }
  if (entry.wasGrounded && !grounded) entry.takeoffOrigin = { x: entity.x, y: entity.y };
  entry.wasGrounded = grounded;
  if (grounded) { entry.takeoffOrigin = null; return { height: groundHeight + groundOffset, pitch: 0 }; }
  if (entry.takeoffOrigin) {
    const travel = Math.hypot(entity.x - entry.takeoffOrigin.x, entity.y - entry.takeoffOrigin.y), fraction = clamp((travel - 22) / 180);
    if (fraction >= 1) entry.takeoffOrigin = null;
    return { height: groundHeight + groundOffset + (cruiseHeight - groundHeight - groundOffset) * fraction, pitch: fraction > 0 && fraction < 1 ? .08 : 0 };
  }
  if (entity.order?.type !== 'rearm' || entity.homeCarrierId) return null;
  const homes = game.ownedBuildings(entity.owner, 'airfield');
  const home = homes.find(b => b.id === (entity.airfieldOps?.homeId ?? entity.order.homeId)) || homes.sort((a, b) => Math.hypot(a.x - entity.x, a.y - entity.y) - Math.hypot(b.x - entity.x, b.y - entity.y))[0];
  if (!home) return null;
  const profile = glideProfile(Math.hypot(home.x - entity.x, home.y - entity.y), home.size * .55 + 24);
  return { height: groundHeight + groundOffset + (cruiseHeight - groundHeight - groundOffset) * profile.fraction, pitch: profile.pitch };
}

export function refineAirfieldRunway(model) {
  if (model.userData.runwayVersion) return model;
  const runway = new THREE.Group(); runway.name = '固定翼跑道';
  const pavement = craftedMaterial('跑道沥青', '#555e63', 'runway', .95, .02);
  const apron = craftedMaterial('机坪混凝土', '#949c99', 'concrete', .97, .01);
  const white = new THREE.MeshStandardMaterial({ name: '跑道标线', color: '#e2e7df', roughness: .85 });
  const yellow = new THREE.MeshStandardMaterial({ name: '滑行引导线', color: '#d8bb62', roughness: .85 });
  const light = new THREE.MeshStandardMaterial({ name: '跑道边灯', color: '#9cd8eb', emissive: '#9cd8eb', emissiveIntensity: .5 });
  const { runwayHalfLength, runwayHalfWidth, runwayZ, apronHalfWidth, apronEnd, cargoLaneX, cargoStopZ, pavementTop } = AIRFIELD_LAYOUT;
  const part = (material, size, position, angle = 0) => {
    const marking = material === white || material === yellow;
    const density = material === apron ? 1 : 2;
    const sx = Math.max(1, Math.ceil(size[0] * density)), sz = Math.max(1, Math.ceil(size[2] * density));
    // 标线只画朝上的一面，省下盒体侧壁与底面的开销，仍随地面分段贴合。
    const geometry = marking ? new THREE.PlaneGeometry(size[0], size[2], sx, sz).rotateX(-Math.PI / 2)
      : new THREE.BoxGeometry(...size, sx, 1, sz);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position); mesh.rotation.y = angle;
    if (material === apron) {
      // 同一块机坪不论切成几片，伸缩缝都在同一坐标系中对齐。
      const { uv, position: p } = geometry.attributes;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (position[0] + p.getX(i)) / 6, (position[2] + p.getZ(i)) / 6);
    }
    runway.add(mesh);
  };
  const stripe = (material, x, z, width, depth, angle = 0) =>
    part(material, [width, 0, depth], [x, pavementTop + (material === white ? .015 : .012), z], angle);
  const slab = (material, x, width, start, end) =>
    part(material, [width, .05, end - start], [x, pavementTop - .025, (start + end) / 2]);
  const near = runwayZ - runwayHalfWidth, far = runwayZ + runwayHalfWidth;
  // 一整条深灰沥青，机库地面和机坪仅与跑道共边。
  slab(pavement, 0, runwayHalfLength * 2, near, far);
  slab(apron, 0, apronHalfWidth * 2, far, apronEnd);
  slab(apron, 0, 9.4, -4.5, near);

  // 七段字形既用于六个机位，也用于两个方向的跑道编号。
  const strokes = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  const digit = (number, x, z, angle = 0, scale = 1) => {
    for (const key of strokes[number]) {
      const flat = 'adg'.includes(key);
      const dx = flat ? 0 : 'bc'.includes(key) ? .145 : -.145;
      const dz = flat ? key === 'g' ? 0 : key === 'a' ? -.26 : .26 : 'bf'.includes(key) ? -.13 : .13;
      const c = Math.cos(angle) * scale, sn = Math.sin(angle) * scale;
      stripe(white, x + dx*c + dz*sn, z - dx*sn + dz*c, (flat ? .24 : .06)*scale, (flat ? .06 : .21)*scale, angle);
    }
  };
  const lanes = new Map([[cargoLaneX, cargoStopZ], [-cargoLaneX, cargoStopZ]]);
  const home = { x: 0, y: 0, size: BUILDINGS.airfield.size, owner: 0 }, scale = home.size / 7.2;
  for (let slot = 0; slot < AIRFIELD_SLOTS; slot++) {
    const [turn, corner, stop] = airfieldTaxiRoute(home, slot);
    const x = stop.x / scale, z = stop.y / scale, lane = turn.x / scale;
    lanes.set(lane, corner.y / scale);
    if (lane !== x) stripe(yellow, (lane+x)/2, z, Math.abs(lane-x), .06);
    digit(slot + 1, x + .82, z - 1.75);
    const angle = stop.angle, c = Math.cos(angle), sn = Math.sin(angle);
    const mark = (lx, lz, w, d) => stripe(yellow, x+lx*c-lz*sn, z+lx*sn+lz*c, w, d, -angle);
    for (const side of [-1,1]) mark(-.265, side*.89, 2.01, .055);
    mark(.74, 0, .055, 1.78); mark(-.6, 0, 1.9, .055);
  }
  for (const [x, stop] of lanes) {
    stripe(yellow, x, (runwayZ + stop)/2, .063, stop - runwayZ);
    for (const dz of [.34,.47]) stripe(yellow, x, far+dz, .72, .045);
  }
  for (const side of [-1, 1]) {
    const x = side * cargoLaneX;
    slab(apron, side * 9.85, 5.3, far, 11.3);
    stripe(yellow, x, cargoStopZ, 3.9, .11);
    for (const offset of [-1.95, 1.95]) stripe(yellow, x+offset, cargoStopZ-1.1, .065, 2.2);
    for (const offset of [-.84,-.6,-.36,.36,.6,.84]) stripe(white, side*11.63, runwayZ+offset, 1.03, .14);
    const angle = side * Math.PI/2;
    digit(side < 0 ? 0 : 2, side*10.5, runwayZ+side*.27, angle, 1.3);
    digit(side < 0 ? 9 : 7, side*10.5, runwayZ-side*.27, angle, 1.3);
    for (const offset of [-.65,.65]) stripe(white, side*8.45, runwayZ+offset, 1.04, .19);
    stripe(white, 0, runwayZ + side*(runwayHalfWidth-.13), 24.4, .055);
    for (let x = -12; x <= 12; x += 1.6) part(light, [.07, .04, .07], [x, .07, runwayZ + side*1.15]);
  }
  for (let i = -7; i <= 7; i++) stripe(white, i*1.32, runwayZ, .72, .078);
  mergeParts(runway);
  for (const mesh of runway.children) mesh.castShadow = false;
  model.add(runway); model.userData.runwayVersion = 3; return model;
}

export function groundAirfieldPavement(model, home, elevation, track = () => {}, map) {
  const runway = model.getObjectByName('固定翼跑道');
  if (!runway || runway.userData.grounded) return 0;
  const scale = home.size / 7.2, base = elevation(home.x, home.y);
  let vertices = 0;
  runway.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone(), positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = home.x + positions.getX(i) * scale, z = home.y + positions.getZ(i) * scale;
      const y = positions.getY(i), ground = elevation(x, z);
      // 铺装底面仍沿原地形向下延伸，护岸不越出原有机坪。
      const surface = y < AIRFIELD_LAYOUT.pavementTop / 2 ? ground : pavementGround(map, ground);
      positions.setY(i, y + (surface - base) / scale);
    }
    positions.needsUpdate = true; geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    mesh.geometry = geometry; track(geometry); vertices += positions.count;
  });
  runway.userData.grounded = true; return vertices;
}

export function refineAircraftCanopy(model) {
  const windows = [];
  model.traverse(mesh => { if (mesh.isMesh && mesh.material.name === '玻璃') windows.push(mesh); });
  for (const mesh of windows) {
    mesh.material = new THREE.MeshPhysicalMaterial({ name: '航空座舱玻璃', color: '#bed9dc', roughness: .13, metalness: .08, transparent: true, opacity: .55, depthWrite: false, clearcoat: 1, clearcoatRoughness: .08 });
    mesh.castShadow = false;
  }
  if (!['fighter', 'strike'].includes(model.name) || !windows.length || model.userData.cockpitVersion) return model;
  const cockpit = new THREE.Group(); cockpit.name = '座舱内部';
  const dark = new THREE.MeshStandardMaterial({ name: '座舱仪表与座椅', color: '#192428', roughness: .8 });
  const helmet = new THREE.MeshStandardMaterial({ name: '飞行头盔', color: '#a5ada8', roughness: .65 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.18, .2, .2), dark); seat.position.set(1.05, .78, 0); cockpit.add(seat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.065, 12, 8), helmet); head.position.set(1.18, .88, 0); cockpit.add(head);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(.10, .10, .31), dark); panel.position.set(1.58, .78, 0); cockpit.add(panel);
  model.add(mergeParts(cockpit)); model.userData.cockpitVersion = 1; return model;
}
