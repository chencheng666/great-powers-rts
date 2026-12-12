import * as THREE from 'three';
import { landscapeDetail } from './terrain-materials.js';

// 只烘焙散射天光与地面反弹光，太阳高光由场景中的动态方向光产生。
export function outdoorPanorama({ future = false, cold = false } = {}) {
  const width = 256, height = 128, data = new Uint16Array(width * height * 4);
  const horizon = new THREE.Color(future ? '#080c18' : cold ? '#bed0db' : '#c2cbd0');
  const zenith = new THREE.Color(future ? '#010207' : cold ? '#507da3' : '#427da9');
  const ground = new THREE.Color(future ? '#373e49' : cold ? '#626d72' : '#454d3e');
  const sky = new THREE.Color('#f2f5f4'), color = new THREE.Color();
  const sun = new THREE.Vector3(-1750, 1850, -1050).normalize();
  const clouds = !future && landscapeDetail().image;
  const half = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < height; y++) {
    // DataTexture 不翻转 Y。对应 Three.js equirectUv，底行为地面，顶行为天顶。
    const latitude = ((y + .5) / height - .5) * Math.PI;
    const up = Math.sin(latitude), reach = Math.cos(latitude);
    for (let x = 0; x < width; x++) {
      const phi = ((x + .5) / width - .5) * Math.PI * 2;
      const dx = Math.cos(phi) * reach, dz = Math.sin(phi) * reach;
      color.copy(horizon);
      if (up >= 0) color.lerp(zenith, Math.sqrt(up));
      else color.lerp(ground, Math.min(1, -up * 7));
      if (clouds && up > 0) {
        // 用方向在云层投影，经度首尾与天顶均连续，倒影中没有分界竖线。
        const scale = clouds.width * .44 / (.35 + up);
        const cx = Math.floor(dx * scale + 2 * clouds.width) % clouds.width;
        const cz = Math.floor(dz * scale + 2 * clouds.height) % clouds.height;
        const cover = clouds.data[(cz * clouds.width + cx) * 4 + 3] / 255;
        color.lerp(sky, THREE.MathUtils.smoothstep(cover, .43, .78) * Math.min(.56, up * 2));
      }
      // 月面没有云层，保留单一远日光源的反射。
      const alignment = dx * sun.x + up * sun.y + dz * sun.z - 1;
      const disc = future ? Math.exp(alignment * 1500) : 0;
      const halo = future ? Math.exp(alignment * 22) * .18 : 0;
      const i = (y * width + x) * 4;
      data[i] = half(color.r * .7 + disc * 9 + halo);
      data[i + 1] = half(color.g * .7 + disc * 7.6 + halo * .8);
      data[i + 2] = half(color.b * .7 + disc * 5.8 + halo * .5);
      data[i + 3] = half(1);
    }
  }
  const panorama = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  panorama.mapping = THREE.EquirectangularReflectionMapping;
  panorama.needsUpdate = true;
  return panorama;
}

export function outdoorEnvironment(renderer, options) {
  const panorama = outdoorPanorama(options);
  const generator = new THREE.PMREMGenerator(renderer);
  try { return generator.fromEquirectangular(panorama); }
  finally { generator.dispose(); panorama.dispose(); }
}
