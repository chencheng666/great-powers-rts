import { localWeather } from './weather-front.js';
import { landscapeDetail } from './terrain-materials.js';
import * as THREE from 'three';
import { snowEnvironment } from './snow-to-sea.js';

const morning = new THREE.Color('#ffe0bd'), noon = new THREE.Color('#fffaef'), grey = new THREE.Color('#d7e3f0');
const warmSky = new THREE.Color('#ffe5cf'), white = new THREE.Color(0xffffff), coolSky = new THREE.Color('#d0e4f2');
const dawn = new THREE.Color('#e0c5a9'), blue = new THREE.Color('#98bed4'), mist = new THREE.Color('#b3c3c7');

// 以战局时间为准，读档、暂停和镜头切换不会重置太阳。月表保留真空光照。
export function solarPosition(time, relay = false) {
  const angle = time * Math.PI * 2 / (relay ? 480 : 1440) - 1.08;
  const light = .5 + .5 * Math.cos(angle);
  return { x: 1740 * Math.sin(angle), y: 1280 + 1230 * light, z: -1350 + 260 * light, light };
}

export function updateDaylight(view) {
  const {game, sun, center, skyLight} = view;
  if (game.map.future) return;
  if (view.skyTime === undefined || game.time - view.skyTime >= .2 || game.time < view.skyTime ||
      Math.abs(center.x - view.skyX) + Math.abs(center.y - view.skyY) > 160) {
    const position = solarPosition(game.time+(game.map.workTheme===2?670:0), !!game.relay);
    const air = game.map.snowToSea ? snowEnvironment(game.map, center.x, center.y, game.time) : localWeather(game.map,center.x,center.y,game.time);
    view.weather=air;
    const cloud = air ? Math.min(.76, air.rain + air.snowfall) : .09;
    view.cloudAmount = cloud;
    view.skyTime = game.time;
    view.skyX = center.x; view.skyY = center.y;
    view.sunOffset = position;
    sun.color.copy(morning).lerp(noon, position.light).lerp(grey, cloud);
    sun.intensity = (2.95 + .3 * position.light) * (1 - cloud * .5);
    skyLight.color.copy(blue).lerp(grey, .6 + cloud * .4);
    skyLight.intensity = .92 + cloud * .63;
    const tint = view.terrainMesh?.material.userData.landscapeUniforms?.geoSkyTint;
    tint?.value.copy(warmSky).lerp(white, position.light).lerp(coolSky, cloud);
    view.haze ??= new THREE.Fog('#aec4c9', 530, 3700);
    view.haze.color.copy(dawn).lerp(blue, position.light).lerp(mist, cloud);
    view.haze.far = 3900 - 1800 * cloud;
  }
  const { x, y, z } = view.sunOffset;
  sun.position.set(sun.target.position.x + x, y, sun.target.position.z + z);
  // 指挥图与透视镜头共用场景，对正交相机加雾会压低整张地图的对比度。
  view.scene.fog = view.field ? view.haze : null;
  if (view.field) {
    view.scene.background.copy(view.haze.color);
    const edge = view.fieldBackdrop?.material.uniforms;
    if (edge) {
      edge.haze.value.copy(view.haze.color);
      edge.hazeFar.value = view.haze.far;
    }
    if (!view.skyDome) {
      view.skyDome = createSkyDome(view, landscapeDetail());
      view.scene.add(view.skyDome);
    }
    const sky = view.skyDome.material.uniforms;
    sky.sun.value.set(x, y, z).normalize();
    sky.daylight.value = view.sunOffset.light;
    sky.opacity.value = view.cloudAmount;
    sky.time.value = game.time;
    view.skyDome.position.copy(view.fieldCamera.position);
  }
  if (view.skyDome) view.skyDome.visible = !!view.field;
}

// 跟拍时才创建天空穹顶。层云沿两个风向平移，地平线和远山共享雾色。
export function createSkyDome(view, texture) {
  const geometry = view.track(new THREE.SphereGeometry(6600, 32, 16));
  const material = view.track(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      mist: { value: view.haze.color }, cloud: { value: texture }, time: { value: 0 },
      sun: { value: new THREE.Vector3() }, daylight: { value: 1 }, opacity: { value: .25 }
    },
    vertexShader: `varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec3 ray;
      uniform vec3 mist, sun;
      uniform float time, daylight, opacity;
      uniform sampler2D cloud;
      void main() {
        vec3 d = normalize(ray);
        float up = max(d.y, 0.);
        vec2 p = d.xz / (.16 + up);
        vec2 adv = time * vec2(.0021, .0009);
        float layers = texture2D(cloud, p * .33 + adv).a * .67
                     + texture2D(cloud, p * .72 + adv * 1.7).b * .33;
        float cloudMask = smoothstep(.48 - .16 * opacity, .67, layers);
        float glow = pow(max(dot(d,sun),0.), 10.);
        vec3 sky = mix(vec3(.10,.23,.41),vec3(.065,.25,.5),daylight);
        vec3 white = mix(vec3(1.,.74,.54),vec3(.91,.94,.97),daylight);
        vec3 color = mix(sky, white * (.63 + .54 * layers), cloudMask) + glow * white * .58;
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // 与 Three 的地形雾一样在输出色域混合，雾色不再经过电影色调映射。
        gl_FragColor.rgb = mix(linearToOutputTexel(vec4(mist,1.)).rgb, gl_FragColor.rgb, smoothstep(0.,.35,up));
      }`
  }));
  const dome = new THREE.Mesh(geometry, material);
  dome.name = '随队天穹';
  dome.frustumCulled = false;
  dome.renderOrder = 3;
  return dome;
}
