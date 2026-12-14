import * as THREE from 'three';

// 游戏镜头的显示比例。远景适当补偿屏幕像素，随队近景保留各自的比例。
const displayScale = { ballistic: 3.55, nuclear: 4.15, missile: 1.65, rocket: 1.48, bomb: 1.25 };
export function projectileDisplayScale(kind, zoom, field) {
  const base = displayScale[kind];
  return base ? base * (field ? 1 : THREE.MathUtils.clamp(1 / Math.sqrt(zoom), .96, 1.32)) : null;
}

// 一张循环噪声小图给所有火团和浪花共用，运行时只改变采样坐标。
function turbulence() {
  const data = new Uint8Array(128 * 128);
  let seed = 87223;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const map = new THREE.DataTexture(data, 128, 128, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const vertexShader = `
attribute vec4 originSize;
attribute vec4 motion;
attribute vec4 phase;
varying vec2 coord;
varying vec4 state;
void main() {
  float t=phase.x, kind=phase.y, seed=phase.z, wet=phase.w;
  coord=uv*2.-1.;
  state=phase;
  float r=originSize.w;
  vec3 p=originSize.xyz;
  vec3 delta=motion.xyz;
  vec4 center;
  if (kind<.5) {
    // 细长亮点始终沿屏幕上投影出的运动方向排列。
    p+=r*(delta*t*(1.65-.65*t)-vec3(0.,motion.w*t*t,0.));
    center=viewMatrix*vec4(p,1.);
    vec3 v=delta*(1.65-1.3*t)-vec3(0.,2.*motion.w*t,0.);
    vec2 projected=(viewMatrix*vec4(v,0.)).xy;
    float len=length(projected);
    vec2 axis=len>.0001?projected/len:vec2(0.,1.);
    float width=max(.68,r*(wet>.5?.026:.017))*(1.-t*.6);
    center.xy+=axis*coord.y*(width+r*min(.23,len*.06)*(1.-t))+
               vec2(axis.y,-axis.x)*coord.x*width;
  } else {
    float size=motion.w*(.26+sqrt(t)*.9);
    p+=delta*r*vec3(sqrt(t),t,sqrt(t));
    if(wet>.5) p.y+=r*delta.y*t*(2.3-3.1*t);
    center=viewMatrix*vec4(p,1.);
    center.xy+=coord*size*r*vec2(1.,wet>.5?1.75:1.1);
  }
  gl_Position=projectionMatrix*center;
}`;

const fragmentShader = `
uniform sampler2D turbulenceMap;
varying vec2 coord;
varying vec4 state;
void main(){
  float t=state.x, kind=state.y, seed=state.z, wet=state.w;
  float d=length(coord);
  if(d>1.)discard;
  vec3 color;
  float alpha;
  if(kind<.5){
    color=wet>.5?vec3(.79,.96,1.):mix(vec3(3.5,2.6,.88),vec3(1.,.10,.012),min(1.,t*1.35));
    alpha=(1.-smoothstep(.15,1.,d))*(1.-t*t);
  }else{
    vec2 uv=coord*.032+vec2(seed,seed*.31-t*.058);
    float n=texture2D(turbulenceMap,uv).r*.55+texture2D(turbulenceMap,uv*2.8).r*.30+
            texture2D(turbulenceMap,uv*6.1+t*.025).r*.15;
    float mass=1.-d+(n-.53)*.84;
    float heat=clamp(.36+mass*.62+n*.46-t*1.28,0.,1.);
    if(wet>.5){
      color=mix(vec3(.13,.34,.45),vec3(.97,1.1,1.2),clamp(n+.26+coord.y*.36,0.,1.));
    }else{
      color=mix(vec3(.098,.066,.052),vec3(1.55,.16,.012),smoothstep(.03,.47,heat));
      color=mix(color,vec3(3.6,2.1,.75),smoothstep(.45,1.,heat));
    }
    alpha=smoothstep(.01,.52,mass)*(1.-smoothstep(.67,1.,d))*(1.-smoothstep(.38,1.,t));
  }
  if(alpha<.008)discard;
  gl_FragColor=vec4(color,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// 合批提交短促的亮线、翻滚的火团和溅起的水雾。与模拟时钟同步，不写入对局或存档。
export class SurgeField {
  constructor(scene, capacity = 48) {
    this.events = [];
    this.capacity = capacity;
    const geometry = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.attributes.position);
    geometry.setAttribute('uv', plane.attributes.uv);
    for (const name of ['originSize', 'motion', 'phase']) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 36 * 4), 4);
      geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
    }
    geometry.instanceCount = 0;
    this.noise = turbulence();
    const material = new THREE.ShaderMaterial({
      uniforms: { turbulenceMap: { value: this.noise } },
      vertexShader, fragmentShader, transparent: true, depthWrite: false
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = '飞溅、火团与余烬';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.scene = scene;
    scene.add(this.mesh);
  }

  emit(x, y, height, radius, start, kind, angle = 0) {
    const water = kind === 'water', launch = kind === 'launch', small = kind === 'flash';
    const life = small ? .26 : launch ? .65 : water ? 1.45 : 1.15;
    if (this.events.length === this.capacity) {
      const replace = this.events.findIndex(e => e.small);
      if (replace === -1 && small) return;
      this.events.splice(Math.max(0, replace), 1);
    }
    // 每个事件只保存一组参数，同一点的多次爆炸不重复使用同一个朝向。
    const turn = (x * .167 + y * .21 + start * 2.353) % (2 * Math.PI);
    this.events.push({ x, y, height, radius, start, life, water, launch, small, turn, angle });
  }

  update(time, visible, reduced) {
    const g = this.mesh.geometry;
    const { originSize, motion, phase } = g.attributes;
    let n = 0, keep = 0;
    for (const e of this.events) {
      const age = time - e.start;
      if (age < 0 || age >= e.life) continue;
      this.events[keep++] = e;
      if (!visible(e.x, e.y)) continue;
      const count = e.small ? 6 : e.launch ? 15 : 36;
      const puffs = e.small ? 1 : e.launch ? 3 : 7;
      for (let i = 0; i < count; i += reduced ? 2 : 1) {
        const puff = i < puffs;
        const seed = (i * .618034 + Math.abs(e.turn)) % 1;
        const delay = i === 0 ? 0 : (puff ? .12 : .035) * seed;
        const t = (age / e.life - delay) / ((puff && !e.water ? .41 : .85) * (.66 + .34 * seed));
        if (t < 0 || t >= 1) continue;
        const a = e.small ? e.angle + (seed - .5) * 1.8 : e.turn + i * 2.4;
        const spread = puff ? .12 + seed * .53 : .56 + seed * 1.25;
        const lift = puff ? (e.water ? 2.1 : .68) * (.44 + seed * .56) : .65 + (i * .37 % 1) * 1.35;
        originSize.setXYZW(n, e.x, e.height, e.y, e.radius);
        motion.setXYZW(n, Math.cos(a) * spread, lift, Math.sin(a) * spread, puff ? .29 + seed * .29 : lift + .3);
        phase.setXYZW(n++, t, +puff, seed, +e.water);
      }
    }
    this.events.length = keep;
    this.mesh.visible = n > 0;
    g.instanceCount = n;
    if (n) for (const attribute of [originSize, motion, phase]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, n * 4);
      attribute.needsUpdate = true;
    }
    return n;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.noise.dispose();
    this.events.length = 0;
  }
}
