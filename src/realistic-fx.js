import * as THREE from 'three';
import { SurgeField } from './surge-field.js';
import { UNITS } from './data.js';
import { modelShotOrigin } from './open-assets.js';
import { impactProfile, tracerEndpoints } from './visual-detail.js';
import { createCraterDebris, conformGroundMark } from './community-visuals.js';

const noise = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
const point = (x, y, h) => new THREE.Vector3(x, h, y);

export const realisticEffects = {
  createCombatAtmosphere() {
    // 固定数量的灯光避免每次交火都改变着色器配置；地面痕迹使用有上限的实例池。
    this.surgeField = this.track(new SurgeField(this.scene, this.mobileBudget ? 24 : 48));
    this.flashLights = Array.from({ length: 4 }, () => {
      const light = new THREE.PointLight('#ffb66b', 0, 260, 2); this.scene.add(light);
      return { light, until: 0, start: 0, power: 0 };
    });
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4, angle = Math.atan2(y - 64, x - 64);
      const edge = .85 + Math.sin(angle * 7) * .07 + Math.cos(angle * 11) * .06;
      const r = Math.hypot(x - 64, y - 64) / (64 * edge);
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
      pixels.data[i + 3] = Math.max(0, 1 - r) ** .75 * (noise(Math.floor(x / 4), Math.floor(y / 4)) * .35 + .65) * 245;
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = this.track(new THREE.CanvasTexture(canvas));
    // 共用带有碎边的双道波纹图，海面不再显示硬边圆片。
    const spray = new Uint8Array(192 * 192 * 4);
    for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
      const i = (y * 192 + x) * 4, a = Math.atan2(y - 96, x - 96);
      const r = Math.hypot(x - 96, y - 96) / 96 + Math.sin(a * 11) * .012 + Math.cos(a * 23) * .008;
      const grain = noise(x,y), ridge = Math.exp(-(((r - .88) / .038) ** 2));
      const wake = Math.exp(-(((r - .71) / .095) ** 2));
      spray[i] = spray[i+1] = spray[i+2] = 255;
      spray[i+3] = Math.min(255, (ridge + .56 * wake) * (66 + 195 * grain));
    }
    this.waveTexture = this.track(new THREE.DataTexture(spray,192,192));
    this.waveTexture.magFilter = this.waveTexture.minFilter = THREE.LinearFilter;
    this.waveTexture.needsUpdate = true;
    const geometry = this.track(new THREE.PlaneGeometry(1, 1, 8, 8)); geometry.rotateX(-Math.PI / 2);
    // 网格焦痕沿真实地形高度投影，起伏地面也不会将平面贴花吞入地下。
    const material = this.track(conformGroundMark(new THREE.MeshBasicMaterial({ map: texture, color: '#171a17', opacity: .85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), this.game));
    this.scorchMesh = new THREE.InstancedMesh(geometry, material, 80); this.scorchMesh.count = 0; this.scorchMesh.frustumCulled = false;
    this.scorchMarks = []; this.scorchCursor = 0; this.scorchDummy = new THREE.Object3D(); this.scene.add(this.scorchMesh);
    const rim = this.track(createCraterDebris());
    const earth = this.track(new THREE.MeshStandardMaterial({ color: '#69685e', roughness: 1 }));
    this.craterMesh = new THREE.InstancedMesh(rim, earth, 80); this.craterMesh.count = 0; this.craterMesh.frustumCulled = false; this.craterMesh.receiveShadow = true; this.scene.add(this.craterMesh);
  },

  combatFlash(x, y, height, color, power, seconds) {
    const slot = this.flashLights.find(s => s.until <= this.game.time) || this.flashLights.reduce((a, b) => a.until < b.until ? a : b);
    slot.light.position.set(x, height, y); slot.light.color.set(color); slot.start = this.game.time; slot.until = this.game.time + seconds; slot.power = power;
  },

  updateCombatAtmosphere() {
    for (const slot of this.flashLights) {
      const life = Math.max(0, (slot.until - this.game.time) / Math.max(.001, slot.until - slot.start));
      slot.light.intensity = this.game.isVisibleFor(0, slot.light.position.x, slot.light.position.z) ? slot.power * life ** 2 : 0;
    }
    let count = 0;
    for (const mark of this.scorchMarks) {
      const age = this.game.time - mark.start;
      if (age >= 180 || !this.game.isVisibleFor(0, mark.x, mark.y)) continue;
      const d = this.scorchDummy; d.position.set(mark.x, this.elevation(mark.x, mark.y) + .2, mark.y);
      d.rotation.y = mark.angle; d.scale.set(mark.size * Math.min(1, (180 - age) / 15), 1, mark.size * .75); d.updateMatrix();
      this.scorchMesh.setMatrixAt(count++, d.matrix);
      d.position.y += .15; d.scale.y = mark.size * .65; d.updateMatrix(); this.craterMesh.setMatrixAt(count - 1, d.matrix);
    }
    this.scorchMesh.count = count; this.scorchMesh.instanceMatrix.needsUpdate = true;
    this.craterMesh.count = count; this.craterMesh.instanceMatrix.needsUpdate = true;
  },

  createWeaponEffect(effect, group) {
    const origin = modelShotOrigin(effect, this.entities.get(effect.sourceId));
    if (origin) effect = { ...effect, ...origin };
    const from = effect.sourceHeight ?? this.effectHeight(effect.sourceType, effect.x, effect.y), to = this.effectHeight(effect.targetType, effect.toX, effect.toY);
    const color = ['laser', 'robotPulse'].includes(effect.style) ? '#85eaff' : effect.style === 'repair' ? '#77dcb7' : effect.style === 'railgun' ? '#b9e9f5' : '#ffcf91';
    const beam = tracerEndpoints(effect).beam;
    const line = beam ? new THREE.Line(new THREE.BufferGeometry().setFromPoints([point(effect.x, effect.y, from), point(effect.toX, effect.toY, to)]), new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
      : new THREE.Mesh(new THREE.CylinderGeometry(.9, .65, 1, 5), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const flash = this.effectSprite('#fff0c5'), flare = this.effectSprite(color);
    group.add(line, flash, flare); group.userData.weapon = { from, to, color, origin };
    const { muzzle } = tracerEndpoints(effect), x = effect.x + (effect.toX - effect.x) * muzzle, y = effect.y + (effect.toY - effect.y) * muzzle;
    if (effect.style !== 'repair') this.combatFlash(x, y, from, color, beam ? 1600 : effect.sourceType === 'tank' ? 6500 : 1200, .09);
    const heavy = ['tank', 'elite', 'rocket', 'destroyer', 'frigate', 'turret'].includes(effect.sourceType);
    if (!beam && heavy) this.surgeField?.emit(x, y, from, 22, (this.game.fxTime ?? this.game.time) - effect.age, 'flash', Math.atan2(effect.toY-y, effect.toX-x));
    if (!beam && this.trails.length < 120) {
      this.smokeField.emit({x,y:from,z:y,size:heavy?9:2.5,life:heavy?1.5:.65,density:heavy?.65:.3,rise:3,spread:5,color:[.43,.38,.29],start:this.game.time});
      if(heavy&&!UNITS[effect.sourceType]?.tags.includes('air'))this.smokeField.emit({x,y:this.elevation(x,y)+2,z:y,size:16,life:1.8,density:.38,rise:2,color:[.43,.35,.24],start:this.game.time});
    }
  },

  animateWeaponEffect(effect, group) {
    // 同一轮扫射共用弹道和伤害预算，曳光分三次掠过目标。
    if(effect.sweep){
      const cycle=effect.age/effect.duration*3,index=Math.min(2,Math.floor(cycle));
      const angle=Math.atan2(effect.toY-effect.y,effect.toX-effect.x),spread=(index-1)*5;
      effect={...effect,age:(cycle-index)*effect.duration,toX:effect.toX-Math.sin(angle)*spread,toY:effect.toY+Math.cos(angle)*spread};
    }
    if (group.userData.weapon.origin) effect = { ...effect, ...group.userData.weapon.origin };
    const { from, to, color } = group.userData.weapon, { muzzle, beam, head, tail, flash } = tracerEndpoints(effect), t = effect.age / effect.duration;
    group.position.set(0, 0, 0);
    const [line, core, flare] = group.children;
    if (beam) {
      const positions = line.geometry.attributes.position;
      for (const [i, progress] of [[0, tail], [1, head]]) positions.setXYZ(i, effect.x + (effect.toX - effect.x) * progress, from + (to - from) * progress, effect.y + (effect.toY - effect.y) * progress);
      positions.needsUpdate = true;
    } else {
      const a = point(effect.x + (effect.toX - effect.x) * tail, effect.y + (effect.toY - effect.y) * tail, from + (to - from) * tail);
      const b = point(effect.x + (effect.toX - effect.x) * head, effect.y + (effect.toY - effect.y) * head, from + (to - from) * head);
      const length = a.distanceTo(b), width = Math.max(.85, Math.min(1.6, 1 / this.camera.zoom));
      line.position.copy(a).add(b).multiplyScalar(.5); line.scale.set(width, Math.max(.01, length), width);
      if (length > .001) line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    }
    line.material.opacity = beam ? (1 - t) * .75 : Math.sin(Math.min(1, t * 2) * Math.PI / 2);
    const x = effect.x + (effect.toX - effect.x) * muzzle, y = effect.y + (effect.toY - effect.y) * muzzle;
    const size = ['tank', 'elite', 'rocket'].includes(effect.sourceType) ? 26 : beam ? 9 : 8;
    core.position.set(x, from, y); core.scale.set(size * flash, size * .65 * flash, 1); core.material.opacity = flash;
    flare.material.color.set(color); flare.position.copy(core.position); flare.scale.set(size * flash * 1.8, size * flash * .55, 1); flare.material.opacity = flash * .55;
  },

  createImpactEffect(effect, group) {
    const profile = impactProfile(effect); group.userData.impact = profile;
    // 桥下命中船只可能只有目标类型，此处不能使用桥面标高。
    const height = effect.height ?? (profile.water ? 4 : effect.surface === 'ground' ?
      this.elevation(effect.x, effect.y) + 8 : this.effectHeight(effect.targetType, effect.x, effect.y));
    group.userData.impactHeight = height;
    if (!profile.energy && (profile.explosion || profile.water)) {
      this.surgeField.emit(effect.x, effect.y, profile.water ? 4 : height, profile.radius, (this.game.fxTime ?? this.game.time) - effect.age, profile.water ? 'water' : 'burst');
    }
    group.add(this.effectSprite(profile.fire), this.effectSprite(profile.energy ? '#d7faff' : '#fff3c8'));
    // 使用体积烟时跳过不可见的旧贴片，降低连续爆炸时的材质分配量。
    if (!profile.water && !profile.energy && this.smokeField) {
      this.smokeField.burst(effect.x, effect.y, height, profile.radius, this.game.time, profile.explosion ? 7 : 2);
      profile.smoke = 0;
    }
    for (let i = 0; i < profile.smoke; i++) {
      const puff = this.effectSprite(profile.water ? '#d9e9e8' : i % 2 ? '#847d70' : '#3a3f3f', true);
      puff.material.rotation = noise(i, effect.x) * Math.PI * 2; group.add(puff);
    }
    const positions = new Float32Array(profile.particles * 3);
    const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)), new THREE.PointsMaterial({ map:this.sparkTexture || null, alphaTest:.02, color: profile.water ? '#e1eeeb' : profile.energy ? '#a5eeff' : '#f0c792', size: profile.explosion ? 2 : 1.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false; group.add(sparks);
    const geometry = new THREE.PlaneGeometry(2, 2); geometry.rotateX(-Math.PI / 2);
    const wave = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: this.waveTexture, color: profile.water ? '#e4fbff' : '#d9bf97', opacity: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    group.add(wave); group.userData.wave = wave;
    if (profile.fragments && (!profile.water || effect.destroyed)) {
      const fragments = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: profile.structure ? '#77766d' : '#414b4b', roughness: .9, transparent: true, opacity: 1 }), profile.fragments);
      fragments.frustumCulled = false; group.add(fragments); group.userData.fragments = fragments;
      group.userData.fragmentDummy = new THREE.Object3D();
    }
    this.combatFlash(effect.x, effect.y, height, profile.fire, profile.explosion ? 16000 : 1400, profile.explosion ? .22 : .08);
    if (profile.explosion && !profile.water && !profile.air) {
      this.scorchMarks[this.scorchCursor] = { x: effect.x, y: effect.y, size: Math.min(190, profile.radius * 1.65), angle: noise(effect.x, effect.y) * Math.PI * 2, start: this.game.time };
      this.scorchCursor = (this.scorchCursor + 1) % 80;
    }
    if (profile.explosion && !this.smokeField && this.trails.length < 100) for (let i = 0; i < 4; i++) {
      const smoke = this.effectSprite(profile.water ? '#bbd3d4' : '#51534f', true), a = i * 2.399;
      smoke.position.set(effect.x + Math.cos(a) * profile.radius * .25, this.elevation(effect.x, effect.y) + profile.radius * .25, effect.y + Math.sin(a) * profile.radius * .25);
      smoke.scale.setScalar(profile.radius * .6); this.scene.add(smoke);
      this.trails.push({ sprite: smoke, baseY: smoke.position.y, start: this.game.time, damage: true, explosionSize: profile.radius });
    }
  },

  animateImpactEffect(effect, group) {
    const p = group.userData.impact, t = Math.min(1, effect.age / effect.duration), r = p.radius;
    const hot = Math.max(0, 1 - t * (p.explosion ? 3.4 : 4.6));
    group.children[0].scale.setScalar(r * (.5 + t)); group.children[0].material.opacity = hot * .9;
    group.children[1].scale.setScalar(r * .5 * hot); group.children[1].material.opacity = hot ** 2;
    for (let i = 0; i < p.smoke; i++) {
      const puff = group.children[i + 2], a = i * 2.399, spread = r * t * .6;
      puff.position.set(Math.cos(a) * spread, r * t * (p.water ? 1.1 + noise(i, effect.x) : .55 + noise(i, effect.x) * 1.1), Math.sin(a) * spread);
      puff.scale.set(r * (.35 + t * (p.water ? .6 : 1.15)), r * (.35 + t * (p.water ? 1.1 : 1.5)), 1); puff.material.opacity = Math.sin(t * Math.PI) * (p.explosion ? .68 : .36);
    }
    const sparks = group.children[2 + p.smoke], positions = sparks.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const a = i * 2.399, velocity = r * (1 + noise(i, effect.x) * .9);
      positions.setXYZ(i, Math.cos(a) * velocity * t, velocity * t * (p.water ? 1.6 : .5 + noise(i, effect.y)) - r * t * t * 2.1, Math.sin(a) * velocity * t);
    }
    positions.needsUpdate = true; sparks.material.opacity = (1 - t) ** 2;
    const wave = group.userData.wave; wave.position.y = -group.position.y + (p.water ? 3.2 : this.elevation(effect.x, effect.y) + 1.2);
    wave.scale.setScalar(r * (.35 + t * 2.4)); wave.material.opacity = (1 - t) ** (p.water ? 1.6 : 3) * (p.explosion ? (p.water ? .88 : .44) : p.kind === 'infantry' ? .12 : .28);
    if (p.air) wave.visible = false;
    if (group.userData.fragments) {
      const fragments = group.userData.fragments, dummy = group.userData.fragmentDummy;
      const ground = -group.position.y + (p.water ? 2 : this.elevation(effect.x, effect.y) + 1);
      for (let i = 0; i < p.fragments; i++) {
        const angle = i * 2.399, speed = r * (.65 + noise(i, effect.y));
        dummy.position.set(Math.cos(angle) * speed * t, Math.max(ground, speed * t * (1.1 + noise(i, effect.x)) - r * 2.1 * t * t), Math.sin(angle) * speed * t);
        dummy.rotation.set(t * (i + 2), angle + t * 4, t * (i % 3 + 1));
        const size = Math.min(8, r * (p.structure ? .095 : .055)) * (.7 + noise(i, effect.x));
        dummy.scale.set(size * 1.5, size, size * .65); dummy.updateMatrix(); fragments.setMatrixAt(i, dummy.matrix);
      }
      fragments.instanceMatrix.needsUpdate = true; fragments.material.opacity = Math.min(1, (1 - t) * 3);
    }
  }
};
