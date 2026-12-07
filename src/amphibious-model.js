import * as THREE from 'three';
import { navalHullShell } from './naval-presentation.js';
import { roundedPart, craftedMaterial, mergeParts } from './model-craft.js';

// 舰艏沿 +X。标线、舰岛和救生筏按同一甲板宽度布置，舷外仅保留实际伸出的构件。
export function createAmphibiousModel() {
  const root = new THREE.Group();
  root.name = 'amphibious';
  root.userData.amphibious = true;
  root.userData.openAsset = 'procedural-amphibious';
  const hull = craftedMaterial('两栖舰船壳', '#819497', 'marineHull', .64, .35);
  const deck = craftedMaterial('两栖飞行甲板', '#45565a', 'deck', .85, .15);
  const steel = craftedMaterial('两栖舰上层结构', '#93a4a7', 'coating', .7, .3);
  const dark = craftedMaterial('两栖舰窗带', '#20383e', 'rubber', .8, .05);
  const paint = new THREE.MeshStandardMaterial({ name: '两栖甲板标线', color: '#ded9b8', roughness: .85 });
  const detail = new THREE.Group();
  detail.name = '两栖舰近景舾装';
  detail.userData.openAssetLOD = 'near';
  root.add(detail);

  function box(material, w, h, d, x, y, z, parent = root) {
    const mesh = new THREE.Mesh(Math.min(w,h,d)>.22 ? roundedPart([w,h,d],.07) : new THREE.BoxGeometry(w,h,d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
  }

  root.add(new THREE.Mesh(navalHullShell(-14, 15, 8, -1, 2.8), hull));
  const halfBeam = 3.9;
  const deckContour = [
    [-14, -3.24], [-12.9, -halfBeam], [8.3, -halfBeam], [12.2, -3.4], [14.7, -2.2],
    [14.7, 2.2], [12.2, 3.4], [8.3, halfBeam], [-12.9, halfBeam], [-14, 3.24]
  ];
  const shape = new THREE.Shape(deckContour.map(([x, z]) => new THREE.Vector2(x, -z)));
  const surface = new THREE.ExtrudeGeometry(shape, { depth: .325, bevelEnabled: false });
  surface.rotateX(-Math.PI / 2);
  surface.translate(0, 2.8, 0);
  root.add(new THREE.Mesh(surface, deck));
  for (const x of [-8, 0, 8]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.48, 1.57, 24), paint);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 3.14, -.8);
    root.add(ring);
    for (const offset of [-.4, .4]) box(paint, .12, .015, 1.4, x + offset, 3.14, -.8);
    box(paint, .8, .015, .12, x, 3.14, -.8);
  }
  box(paint, 21.8, .015, .095, -1.8, 3.14, -halfBeam + .4);
  for (const x of [-8, 0, 8]) {
    for (let i = -2; i <= 2; i++) box(paint, .34, .015, .08, x + i * .52, 3.14, 1.2, detail);
  }

  box(steel, 8.6, 1.95, 1.95, -1, 4.1, 2.52);
  box(steel, 4.2, 1.72, 1.8, -2.9, 5.91, 2.52);
  box(dark, 4.3, .45, 1.94, -2.9, 6.23, 2.52);
  box(steel, 4.55, .16, 2.05, -2.9, 6.74, 2.52);
  box(steel, .19, 2.75, .19, -2.5, 8.17, 2.52);
  box(steel, 1.72, .22, .42, -2.5, 9.45, 2.52);
  for (const x of [-4.8, -3.55, -2.3, -1.05]) box(steel, .09, .47, 2, x, 6.23, 2.52, detail);
  for (const side of [-1, 1]) {
    // 救生筏集中装于甲板边缘，细支架只在近看或选中时绘制。
    const edge = side * (halfBeam - .42);
    for (const x of [-9.8, -8.6, 4.1, 5.3]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.65,8,1,true),steel);
      drum.position.set(x,3.49,edge);
      drum.rotation.z = Math.PI / 2;
      detail.add(drum);
      // 两个半球在极点仅生成三角扇，筒口衔接处不叠加端盖。
      for (const end of [-1,1]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(.2,8,2,0,Math.PI*2,0,Math.PI/2),steel);
        cap.rotation.z = -end * Math.PI / 2;
        cap.position.set(x + end * .325,3.49,edge);
        detail.add(cap);
      }
      box(dark, .19, .17, .44, x, 3.2, edge, detail);
    }
  }
  box(dark, .16, 1.82, 5.3, -14, 1.55, 0);
  const ramp = new THREE.Group();
  ramp.name = 'landing_ramp';
  ramp.position.set(-14.1, .65, 0);
  ramp.rotation.z = -Math.PI / 2;
  root.add(ramp);
  box(deck, 3, .16, 4.2, -1.5, 0, 0, ramp);
  for (const z of [-1.94, 1.94]) box(paint, 2.82, .025, .1, -1.5, .1, z, ramp);
  return mergeParts(root);
}
