import * as THREE from 'three';
import { OCEAN_LEVEL, oceanWaveGLSL } from './ocean-motion.js';
import { ShipTrack, shipListener, WAKE_LIFE, WAKE_ROWS } from './ship-wake.js';

const SHIPS = 32, COLS = 9, BOW_ROWS = 25, SPRAY_COUNT = 384, SPRAY_SHIPS = 5;
const sea = `
uniform sampler2D oceanCoast;
uniform vec2 worldSize;
uniform float clock;
${oceanWaveGLSL}
vec3 surface(vec3 p){
  float distanceToCoast=(.5-texture2D(oceanCoast,p.xz/worldSize).r)*1024.;
  p.y += ${OCEAN_LEVEL} + oceanWave(p.xz,clock,max(0.,distanceToCoast)).x;
  return p;
}`;
const coverage = `
uniform sampler2D oceanCoast, visibilityMap;
uniform vec2 worldSize;
uniform vec3 geoSkyTint;
varying vec2 water;
float coverage(){
  vec2 uv=water/worldSize;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) discard;
  float shore=(.5-texture2D(oceanCoast,uv).r)*1024.;
  float veil=texture2D(visibilityMap,vec2(uv.x,1.-uv.y)).a;
  return smoothstep(.5,9.,shore)*(1.-smoothstep(.12,.49,veil));
}`;
const finish = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// 泡沫随世界坐标缓慢漂移，船从上面经过时只改变泡沫浓度，避免纹理跟着船壳滑动。
const foamVertex = sea + `
attribute vec4 profile;
varying vec4 shape;
varying vec2 water;
void main(){
  water=position.xz;
  shape=profile;
  gl_Position=projectionMatrix*viewMatrix*vec4(surface(position),1.);
}`;
const foamFragment = coverage + `
uniform sampler2D geoDetailMap;
uniform float clock;
varying vec4 shape;
void main(){
  vec2 drift=vec2(clock*.73,-clock*.44);
  vec4 a=texture2D(geoDetailMap,(water+drift)/109.);
  vec4 b=texture2D(geoDetailMap,(water-drift+(a.rg-.5)*4.)/39.);
  float churn=.46*a.b+.39*b.b+.15*a.a;
  float bits=smoothstep(.33,.67,churn);
  float across=shape.x+(a.a-.5)*.28+(b.b-.5)*.13;
  float edge=1.-smoothstep(.73,1.,abs(shape.x));
  float age=shape.y;
  float opacity,white;
  if(shape.w>.5){
    // 艏部浪脊在迎水一面陡峭，靠船一面拖出断续的细泡。
    float crest=1.-smoothstep(.015,.25,abs(across-.13));
    float fringe=1.-smoothstep(.02,.14,abs(across-.55));
    float sheet=(1.-smoothstep(.1,.8,abs(across+.15)))*bits;
    white=crest*(.52+.48*bits)+sheet*.72+fringe*bits*.65;
    opacity=.13+white*.89;
  }else{
    // 螺旋桨扰流由密到疏，外围两道浪线比中间的含气水带散得更慢。
    float lane=abs(across);
    float crest=1.-smoothstep(.012,.16,abs(lane-.64));
    float core=1.-smoothstep(.12,.63,lane);
    float bubbles=smoothstep(.29+.19*age,.63,churn);
    white=crest*(.29+.66*bits)+core*(1.-age)*bubbles*1.48;
    opacity=.12+.24*core+white*.74;
  }
  float alpha=coverage()*edge*shape.z*min(.98,opacity);
  vec3 color=mix(vec3(.15,.49,.54),vec3(1.42,1.62,1.58),clamp(white,0.,1.));
  gl_FragColor=vec4(color*geoSkyTint,alpha);
` + finish;

// 水珠在 GPU 上各自走完抛物线。低视角能看到飞溅，缩远时粒径随投影缩小。
const sprayVertex = sea + `
attribute vec4 launch;
attribute vec3 seed;
uniform float pixelHeight;
varying vec2 water;
varying float alpha;
void main(){
  float t=fract(clock*(1.34+seed.y*1.28)+seed.x);
  float power=launch.w;
  vec2 heading=launch.xy,normal=vec2(-heading.y,heading.x)*sign(launch.z);
  float size=abs(launch.z);
  float arc=4.*t*(1.-t);
  vec3 p=position;
  p.xz+=size*(normal*t*(.18+.42*seed.z)-heading*t*(.36+.74*seed.y));
  p.y+=arc*size*(.045+.29*seed.z*seed.z)*power;
  water=p.xz;
  vec4 clip=projectionMatrix*viewMatrix*vec4(surface(p),1.);
  gl_Position=clip;
  float diameter=size*mix(.102,.016,seed.z)*(.53+.7*seed.x);
  gl_PointSize=clamp(diameter*.5*pixelHeight*projectionMatrix[1][1]/max(.1,clip.w),1.,26.);
  alpha=power*arc*(.36+.62*seed.z);
}`;
const sprayFragment = coverage + `
varying float alpha;
void main(){
  float d=length(gl_PointCoord-.5);
  gl_FragColor=vec4(vec3(1.45,1.65,1.7)*geoSkyTint,coverage()*alpha*(1.-smoothstep(.04,.5,d)));
` + finish;

function batch(scene, uniforms, points) {
  const size = points ? SPRAY_COUNT * SPRAY_SHIPS : (2 * BOW_ROWS + WAKE_ROWS) * COLS * SHIPS;
  const geometry = new THREE.BufferGeometry();
  for (const [key, n] of [['position', 3], [points ? 'launch' : 'profile', 4]]) {
    geometry.setAttribute(key, new THREE.BufferAttribute(new Float32Array(size * n), n).setUsage(THREE.DynamicDrawUsage));
  }
  if (points) {
    const values = new Float32Array(size * 3);
    let seed = 713;
    for (let i = 0; i < values.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      values[i] = seed / 4294967296;
    }
    geometry.setAttribute('seed', new THREE.BufferAttribute(values, 3));
  } else {
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(size * 6), 1).setUsage(THREE.DynamicDrawUsage));
  }
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: points ? sprayVertex : foamVertex, fragmentShader: points ? sprayFragment : foamFragment,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
  });
  const mesh = points ? new THREE.Points(geometry, material) : new THREE.Mesh(geometry, material);
  mesh.name = points ? '飞溅水珠' : '船首浪脊与船尾泡沫';
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = points ? 4 : 3;
  scene.add(mesh);
  return mesh;
}

function upload(attribute, count) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

// 全部可见船共用一组浪面和一组水珠。顶点缓冲定长，优先保留跟拍船，离开视野不积攒历史。
export class WakeSurface {
  constructor(view) {
    this.uniforms = {
      ...view.ocean.material.userData.landscapeUniforms,
      worldSize: { value: new THREE.Vector2(view.world.width, view.world.height) },
      visibilityMap: { value: view.fogTexture }, clock: view.ocean.time, pixelHeight: { value: 1 }
    };
    this.path = Array.from({ length: WAKE_ROWS }, () => ({}));
    this.foam = batch(view.scene, this.uniforms, false);
    this.spray = batch(view.scene, this.uniforms, true);
  }

  update(view, ships) {
    const { game, field, camera, viewport } = view;
    this.vertices = this.indices = this.drops = 0;
    this.uniforms.pixelHeight.value = view.canvas.height;
    let sound = null, loudest = 0;
    for (const entry of ships) {
      const { entity, hull, track } = entry;
      if (track.count) this.stern(track, game);
      if (track.speed < .012) continue;
      this.bow(track, hull);
      const focus = field?.id === entity.id;
      if (!focus && !view.framedUnits.has(entity.id)) continue;
      const point = view.worldToScreen(entity.x, entity.y, 2);
      const distance = field ? view.fieldCamera.position.distanceTo(entry.model.position) : null;
      const state = shipListener(track, focus, point, viewport, camera.zoom, distance);
      const weight = focus ? 2 : state.gain * track.speed;
      if (weight > loudest) { sound = state; loudest = weight; }
      if (this.drops < SPRAY_COUNT * SPRAY_SHIPS && (focus || !view.mobileBudget && (field ? distance < 750 : camera.zoom > .82))) {
        this.splash(track, hull, focus && !view.mobileBudget ? SPRAY_COUNT : SPRAY_COUNT / 4);
      }
    }
    this.sound = sound;
    this.foam.visible = this.indices > 0;
    this.spray.visible = this.drops > 0;
    if (this.indices) {
      const g = this.foam.geometry;
      g.setDrawRange(0, this.indices);
      upload(g.attributes.position, this.vertices); upload(g.attributes.profile, this.vertices); upload(g.index, this.indices);
    }
    if (this.drops) {
      const g = this.spray.geometry;
      g.setDrawRange(0, this.drops);
      upload(g.attributes.position, this.drops); upload(g.attributes.launch, this.drops);
    }
  }

  // 每一行沿着航向的法线展开，局部抬高浪脊。
  row(x, y, cos, sin, radius, lift, age, power, bow, connect) {
    const { attributes, index } = this.foam.geometry;
    for (let j = 0; j < COLS; j++) {
      const offset = j * 2 / (COLS - 1) - 1;
      const height = .38 + lift * Math.max(0, 1 - Math.abs(bow ? offset : Math.abs(offset) - .65) * 2.6);
      const v = this.vertices++;
      attributes.position.setXYZ(v, x - sin * radius * offset, height, y + cos * radius * offset);
      attributes.profile.setXYZW(v, offset, age, power, bow);
      if (connect && j) {
        const a = v - COLS, i = this.indices, data = index.array;
        data[i] = a - 1; data[i + 1] = a; data[i + 2] = v;
        data[i + 3] = a - 1; data[i + 4] = v; data[i + 5] = v - 1;
        this.indices += 6;
      }
    }
  }

  bow(track, { bow, stern, beam }) {
    const { x, y, cos, sin, speed, spray } = track;
    const length = bow + stern;
    for (const side of [-1, 1]) {
      for (let i = 0; i < BOW_ROWS; i++) {
        const u = i / (BOW_ROWS - 1), back = length * u * (1 + .56 * speed);
        const along = bow - back;
        const spread = beam * .39 * (1 - Math.exp(-back * 9 / length)) + back * (.08 + .14 * speed);
        const width = beam * (.09 + .27 * Math.min(1, u * 5)) + back * .041;
        const power = speed * Math.min(1, u * 17) * (1 - u) ** 1.38;
        this.row(x + cos * along - side * sin * spread, y + sin * along + side * cos * spread,
          cos * side, sin * side, width, power * (.8 + spray * beam * .092), u, power, 1, i > 0);
      }
    }
  }

  stern(track, game) {
    // 船转向时船尾会横移，直接用船身朝向展开网格会把内弯折成尖角。
    // 对近邻采样加权，再沿曲线切线的法向展开；最新点仍然精确接在船尾。
    const first = game.time - track.lastSample > .15 ? 1 : 0;
    for (let i = first; i <= track.count; i++) {
      const row = this.path[i], center = track.at(i);
      let x = 0, y = 0, total = 0;
      const span = Math.min(6, i - first, track.count - i);
      for (let k = -span; k <= span; k++) {
        const point = track.at(i + k), weight = 1 + span - Math.abs(k);
        x += point.x * weight; y += point.y * weight; total += weight;
      }
      row.x = x / total; row.y = y / total;
      row.age = (game.time - center.time) / WAKE_LIFE;
    }
    let connect = false;
    for (let i = first; i <= track.count; i++) {
      const s = this.path[i], sample = track.at(i);
      if (!game.isVisibleFor(0, s.x, s.y)) { connect = false; continue; }
      const next = this.path[Math.max(first, i - 2)], prev = this.path[Math.min(track.count, i + 2)];
      const dx = next.x - prev.x, dy = next.y - prev.y;
      const length = Math.hypot(dx, dy);
      if (length < .001) continue;
      const age = s.age;
      const width = track.beam * .62 + age * (28 + track.beam * .46);
      const power = sample.power * (1 - age) ** 1.3 * Math.min(1, (track.count - i) * .65);
      this.row(s.x, s.y, dx / length, dy / length, width, power * 1.48, age, power, 0, connect);
      connect = true;
    }
  }

  splash(track, { beam, bow, stern }, count) {
    const { position, launch } = this.spray.geometry.attributes;
    const { cos, sin, x, y, spray } = track;
    const size = Math.min(47, beam);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? -1 : 1, front = i % 4 < 2;
      const f = (i * .61803399) % 1;
      const ahead = front ? bow - (.035 + f * .15) * (bow + stern) : -stern + 1 - f * 3;
      const across = side * beam * (front ? .1 + .36 * f : f * .36);
      const j = this.drops++;
      position.setXYZ(j, x + cos * ahead - sin * across, 1, y + sin * ahead + cos * across);
      launch.setXYZW(j, cos, sin, side * size * (front ? 1 : .61), spray);
    }
  }
}

export function queueShip(ships, entry, cruise, followed, time) {
  entry.track ??= new ShipTrack();
  entry.track.update(entry.entity, entry.heading, time, entry.hull, cruise);
  if (!entry.track.count && !entry.track.speed) return;
  if (followed) ships.unshift(entry);
  else ships.push(entry);
  if (ships.length > SHIPS) ships.pop();
}
