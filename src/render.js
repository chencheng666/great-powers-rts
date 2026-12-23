import { hidePhotoMarkers, readPhoto } from './field-photo.js';
import { updateDaylight } from './daylight.js';
import { fieldHorizon } from './field-horizon.js';
import { followHeading, canFollow, fieldDistance, fieldEye, fieldSubject } from './field-camera.js';
import { CAI_QUAY_DEPTH, caiQuayEnds } from './cai-harbor-layout.js';
import { createCaiPiers } from './cai-pier-view.js';
import { createGameRenderer } from './webgl-device.js';
import { fuelProfile, fuelStatus, FUEL } from './fuel-rules.js';
import { frontlineEnabled } from './frontline-rules.js';
import { TreeContactGrid, trailSamples, groundContact, gradeResourceSites } from './terrain-contact.js';
import { createFrontlinePiers, createDeliveryCanopy } from './frontline-presentation.js';
import { drawFront, vesselMotion, wetGroundMotion, localWeather } from './weather-front.js';
import { cargoOverRidge, snowSurface, snowElevation, snowBridge, riverBanks } from './snow-to-sea.js';
import { carrierDeckPose } from './carrier-deck.js';
import { carrierSlots } from './carrier-operations.js';
import { createCarrierParkedAircraft } from './carrier-deck-aircraft.js';
import { ensureBattleCanvas } from './battle-canvas.js';
import { healthBarPresentation, healthBarBudget } from './health-bar-presentation.js';
import { readPresentation, groundPresentationFactor, selectionTolerance, nearestScreenSelection } from './unit-presentation.js';
import { drawPersonnelIcon, personnelIconWidth } from './personnel-identity.js';
import { weaponMountYaw } from './radar-models.js';
import { WakeSurface, queueShip } from './wake-surface.js';
import { AIRCRAFT_LENGTHS, airframeScale, flightScaleFactor, unitModelScale, presentationRadius, aircraftCruiseHeight, aircraftGroundFactor, CARRIER_DECK_HEIGHT, CARRIER_MODEL_LENGTH } from './model-scale.js';
import { carrierAirGroupLabel } from './carrier-airgroup.js';
import { growthAppearance } from './growth-rewards.js';
import { natureGeometry, NATURE_LOGS, NATURE_ROCKS } from './nature-models.js';
import { confirmedAircraftLoss, aircraftCrashPose, aircraftShadowOpacity } from './destruction-presentation.js';
import { rotorMotion, airCombatPose } from './aircraft-flight.js';
import { aircraftExhaustLayout, aircraftExhaustState, aircraftBankTarget } from './aircraft-appearance.js';
import * as THREE from 'three';
import { releaseBattleResources } from './battle-resource-release.js';
import { outdoorEnvironment } from './battle-lighting.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDINGS, FACTIONS, UNITS } from './data.js';
import { createModel, prepareVisualAssets, spriteTexture, visualLibrary, weatherMaterial } from './visual-assets.js';
import { architectureLayout, CAMERA_ELEVATION } from './architecture.js';
import { productionExit } from './battlefield-details.js';
import { healthVisual, showHealthBar, teamVisual } from './team-visuals.js';
import { layoutHealthBars } from './health-layout.js';
import { bridgeShipMarkers, drawBridgeShips, pickBridgeShip } from './bridge-ships.js';
import { unitRadius } from './unit-spacing.js';
import { equipmentModel } from './equipment.js';
import { isLunarRobot } from './lunar-robots.js';
import { projectileDisplayScale } from './surge-field.js';
import { projectileFlightPose } from './projectile-flight.js';
import { weatherState } from './tactical-rules.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { terrainHeight, REALISM_BUILDINGS } from './visual-detail.js';
import { intersectBattlefieldSurface } from './battlefield-relief.js';
import { farmland, paintExcavation, paintFields, paintRoad, shelterbelt } from './field-landscape.js';
import { trenchLines, paintTrenches, trenchPlacements, trenchGeometry, coverPlacements, sandbagGeometry, sandbagMaterial } from './cover-scenery.js';
import { formaScenery } from './forma-world.js';
import { onPavement, mapSceneryPoints, SCENERY_MESHES } from './map-scenery.js';
import { attachCamouflageCanopy } from './feedback-models.js';
import { realisticEffects } from './realistic-fx.js';
import { orderRoutes } from './order-routes.js';
import { destinationArrow } from './order-marker.js';
import { RESOURCE_TYPES } from './battlefield-expansion.js';
import { COMMUNITY_3D_BUILDINGS } from './community-visuals.js';
import { BATTLE_READABILITY, readableMaterial, identityRadius, identityVisible } from './battle-readability.js';
import { fixedWingHeight, aircraftGroundHeight, airfieldSurfaceHeight, groundAirfieldPavement } from './airfield-presentation.js';
import { animateIdleGun } from './idle-gun.js';
import { lunarCraters } from './lunar-terrain.js';
import { battleElevation, battleAzimuth, groundPan, groundExtents } from './battle-camera.js';
import { damagePresentation, damagedMaterial, structuralDamage, confirmedShipLoss, sinkingPose } from './damage-presentation.js';
import { submarinePose, animateLandingCraft, landingCargoLayout, landingDetailPlan } from './naval-presentation.js';
import { animateFacility, drawRepairBadge } from './facility-motion.js';
import { animateStride, sampleFooting, updatePersonnelPosture, unitAnimation, weaponElevation } from './unit-animation.js';
import { animateStrategicEquipment } from './deterrence-models.js';
import { isLifeline, FREIGHT_LANES, freightLanePoints } from './maritime-logistics.js';
import { FREIGHT_TYPES } from './logistics-economy.js';
import { createDeterrenceBlast,animateDeterrenceBlast } from './deterrence-fx.js';
import { DETERRENCE } from './deterrence-rules.js';
import { animateTracks } from './track-motion.js';
import { personnelLOD, syncPersonnelLOD } from './personnel-lod.js';
import { armyDetailPlan, inDetailViewport } from './army-detail.js';
import { openAssetDetail, syncOpenAssetLOD } from './open-assets.js';
import { ArmyBatches, armyRenderBudget } from './army-batches.js';
import { CHALLENGES } from './challenges.js';
import { COMBAT_STANCES, combatStance, supportsCombatStance } from './combat-stance.js';
import { animatePriorityAircraft } from './priority-model-detail.js';
import { facilityRotation, sceneryClearance, sceneryFootprint, shorelineWidth } from './site-presentation.js';
import { islandHarbor, islandDistance } from './island-map.js';
import { paintIslandTerrain, paintCaiAprons, createIslandInfrastructure } from './island-scenery.js';
import { paintTheaterGround, createTheaterScenery } from './theater-scenery.js';
import { theaterFacilities } from './theater-operations.js';
import { proceduralTreeGeometry, foliageMaterial } from './battle-surfaces.js';
import { createBattleFogGeometry } from './battle-fog.js';
import { OCEAN_LEVEL } from './ocean-motion.js';
import { createOceanSurface, updateOceanReflection } from './ocean-surface.js';
import { IdentityBatches } from './identity-batches.js';
import { vehicleSuspension } from './vehicle-suspension.js';
import { createRockLandform, createRockMaterial } from './rock-landforms.js';
import { BallisticTrails } from './ballistic-trails.js';
import { VolumetricSmoke } from './volumetric-smoke.js';
import { finishLunarSurface } from './lunar-surface.js';
import { oceanWavePose } from './ocean-motion.js';
import { finishLandscape, coastDistance, coastalField, shadeMinimapTerrain } from './terrain-materials.js';
import { AdaptiveRender } from './adaptive-render.js';

// 实体与部署预览共用同一名单，避免三维建筑读取不存在的旧贴图。
const MODEL_ONLY_BUILDINGS = new Set(['nuclearSilo','turret','refinery',...COMMUNITY_3D_BUILDINGS,...REALISM_BUILDINGS]);

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const hash = (x, y, seed = 0) => { const value = Math.sin(x * 127.1 + y * 311.7 + seed * 47.7) * 43758.5453; return value - Math.floor(value); };
const UNIT_SCALE = { evacuee: 12, rifle: 12, engineer: 12, scout: 12, tank: 10, harvester: 9.5, aa: 10, elite: 10, fighter: 11, strike: 11, drone: 10, ghost: 10, patrol: 10, frigate: 10 };
Object.assign(UNIT_SCALE,{helicopter:10,ballistic:10,abm:10,counterIntel:10,swarmCarrier:11,swarmScout:9,swarmDecoy:9});
Object.assign(UNIT_SCALE, { loiterer: 10, jammer: 10, laser: 10, rocket: 10, apc: 10, supply: 10, destroyer: 9, carrier: 8, submarine: 8 });
UNIT_SCALE.ewPlane = 8;
Object.assign(UNIT_SCALE, { landing: 9, bomber: 11, airlift: 11 });
Object.assign(UNIT_SCALE, { freightPlane: 9, containerShip: 8 });
Object.assign(UNIT_SCALE, { navalFighter: 11, navalStrike: 11 });
Object.assign(UNIT_SCALE, { railgun: 10, relay: 10, aegis: 11 });
const vector = (x, z, y = 0) => new THREE.Vector3(x, y, z);
const makeCanvas = (width, height) => { const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; return canvas; };

function particleTexture(smoke = false) {
  const size = 256, canvas = makeCanvas(size, size), ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size);
  const smoothNoise = (x, y, scale) => {
    const gx = x / scale, gy = y / scale, ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx;
    const b = hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx;
    return a * (1 - sy) + b * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const noise = smoothNoise(x, y, 42) * .6 + smoothNoise(x, y, 17) * .3 + smoothNoise(x, y, 7) * .1;
    const r = Math.hypot(x - size / 2, y - size / 2) / (size / 2), i = (y * size + x) * 4;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
    image.data[i + 3] = Math.max(0, 1 - r) ** (smoke ? 1.15 : 2.4) * (smoke ? .15 + noise * .85 : .7 + noise * .3) * 255;
  }
  ctx.putImageData(image, 0, 0); return new THREE.CanvasTexture(canvas);
}

export class Renderer {
  static prepare = prepareVisualAssets;

  constructor(canvas, minimap, game, options = {}) {
    this.canvas = canvas; this.minimap = minimap; this.mctx = minimap.getContext('2d'); this.game = game;
    this.mobileBudget = matchMedia('(pointer: coarse)').matches || innerWidth <= 700;
    this.adaptiveRender = new AdaptiveRender();
    this.quality = 'standard';
    this.qualityKey = game.map.maxPlayers === 6 ? 'great-powers-quality-six' : 'great-powers-quality';
    try { const saved=localStorage.getItem(this.qualityKey);if(['standard','high'].includes(saved))this.quality=saved; } catch { /* 无存储时按模式选默认画质。 */ }
    if (['standard', 'high'].includes(options.quality)) this.quality = options.quality;
    this.world = game.world;
    this.presentation = 'readable';
    try { this.presentation = readPresentation(localStorage); } catch { /* 禁用存储时使用易读比例。 */ }
    this.growthAppearance=null; try { if(!game.online&&!game.multiplayer&&!game.challenge&&!game.mission)this.growthAppearance=growthAppearance(localStorage); } catch { /* 存储不可用时使用原外观。 */ }
    this.projectileModels = new Map();
    this.deckTemplates = new Map();
    this.munitionTemplates = new Map();
    this.camera = { x: 0, y: 0, zoom: innerWidth < 700 ? .7 : 1 }; this.center = { x: 450, y: 720 }; this.viewport = { width: 1, height: 1 };
    this.viewMode = 'immersive';
    try { if (localStorage.getItem('great-powers-battle-view') === 'tactical') this.viewMode = 'tactical'; } catch { /* 不支持存储时仍可切换视角。 */ }
    this.cameraElevation = battleElevation(this.viewMode); this.cameraAzimuth = battleAzimuth(this.viewMode); this.wrecks = []; this.cosmeticEffects = []; this.damageMaterials = new Map(); this.damageTemplates = new Map();
    this.pointer = null; this.dragBox = null; this.lastMinimap = 0; this.lastFog = -1000;
    this.entities = new Map(); this.effects = new Map(); this.environment = []; this.bridges = []; this.bridgeDecks = []; this.bridgeShips = []; this.trails = []; this.ownedResources = [];
    // 上下文的抗锯齿属性创建后不能切换，流畅与精细均保留轮廓抗锯齿。
    this.webgl = createGameRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    // 返回菜单或读档时复用同一画布，先清理上一渲染器遗留的 WebGL 绑定。
    this.webgl.resetState();
    this.webgl.setPixelRatio(armyRenderBudget(this.quality,0,devicePixelRatio,{},this.mobileBudget).pixelRatio);
    this.webgl.shadowMap.enabled = true; this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.webgl.outputColorSpace = THREE.SRGBColorSpace; this.webgl.toneMapping = THREE.ACESFilmicToneMapping; this.webgl.toneMappingExposure = 1.02;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#10181d');
    this.armyBatches = new ArmyBatches(this.scene);this.identityBatches=new IdentityBatches(this.scene);
    this.viewCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 8000);
    this.commandCamera = this.viewCamera;
    this.fieldCamera = new THREE.PerspectiveCamera(40, 1, 1, 8000);
    this.raycaster = new THREE.Raycaster(); this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const environment=this.track(outdoorEnvironment(this.webgl,{future:game.map.future,cold:game.map.climate==='cold'}));this.scene.environment=environment.texture;this.scene.environmentIntensity=.58;
    this.skyLight = new THREE.HemisphereLight('#c4d9ee', game.map.future ? '#282d37' : '#495442', .64);
    this.scene.add(this.skyLight);
    const sun = new THREE.DirectionalLight(game.map.future ? '#e8f2ff' : '#fff0d7', 2.8); sun.position.set(this.world.width / 2 - 1750, 1850, this.world.height / 2 - 1050); sun.target.position.set(this.world.width / 2, 0, this.world.height / 2); sun.castShadow = true; this.sun = sun;
    const shadowSize=this.quality==='standard'||this.mobileBudget?2048:4096; sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, { left: -this.world.width * .7, right: this.world.width * .7, top: this.world.height * .85, bottom: -this.world.height * .85, near: 10, far: 6000 });
    sun.shadow.bias = -.0001; sun.shadow.normalBias = .16; sun.shadow.radius = 1.5; this.scene.add(sun, sun.target);
    this.fireTexture = particleTexture(); this.smokeTexture = particleTexture(true);
    this.fallbackParticleTextures = [this.fireTexture, this.smokeTexture]; this.trailPool = []; this.openVfxReady = {};
    const loader = new THREE.TextureLoader();
    for (const [kind, url] of Object.entries({
      fire: new URL('../assets/third-party/kenney-vfx/fire_01.png', import.meta.url).href,
      smoke: new URL('../assets/third-party/kenney-vfx/smoke_04.png', import.meta.url).href,
      spark: new URL('../assets/third-party/kenney-vfx/spark_05.png', import.meta.url).href,
    })) loader.load(url, texture => {
      if (this.disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace; this.track(texture);
      this[kind + 'Texture'] = texture; this.openVfxReady[kind] = true;
    }, undefined, () => { /* 社区贴图载入失败时继续使用程序粒子。 */ });
    this.sampleGround = (x, z) => groundContact(this.terrainMesh.geometry, this.bridgeDecks, x, z);
    this.createTerrain(); this.createFoundationDecals(); this.createBridges(); this.createEnvironment(); this.createFutureStructures(); this.createSites(); this.createFog(); this.createOverlays();
    this.createTracks(); this.createCombatAtmosphere();
    this.smokeField=new VolumetricSmoke(this.scene,{capacity:this.mobileBudget?140:320});
    this.track(this.smokeField.material.uniforms.smokeVolume.value);
    this.ballisticTrails=new BallisticTrails(this.scene,{capacity:this.mobileBudget?280:720});
    if (this.quality === 'high'&&!this.mobileBudget) this.preparePostprocessing();
    this.resize();
    const spawn = game.map.spawns?.[0];
    const focusX = spawn ? spawn.x + (game.map.maxPlayers === 6 ? 0 : 240 * Math.cos(spawn.angle)) : innerWidth < 700 ? 400 : 470;
    this.centerOn(game.online ? game.homeX ?? focusX : focusX, game.online ? game.homeY : spawn?.y ?? game.homeY);
  }

  track(resource) { this.ownedResources.push(resource); return resource; }

  preparePostprocessing() {
    try { this.createPostprocessing(); }
    catch(error) {
      this.postprocessingFailed=true;
      this.composer?.passes.forEach(pass=>pass.dispose());this.composer?.dispose();this.composer=null;this.ambientPass=null;
      this.scene.overrideMaterial=null;this.webgl.autoClear=true;this.webgl.setRenderTarget(null);
      console.warn('高级画面初始化异常，本局继续使用基础渲染。',error);
    }
  }

  createPostprocessing() {
    const supportsFloat = this.webgl.extensions.has('EXT_color_buffer_float');
    const target = new THREE.WebGLRenderTarget(1, 1, { type: supportsFloat ? THREE.HalfFloatType : THREE.UnsignedByteType });
    target.samples = Math.min(4, this.webgl.capabilities.maxSamples);
    this.composer = new EffectComposer(this.webgl, target);
    this.composer.addPass(new RenderPass(this.scene, this.viewCamera));
    this.ambientPass = new SSAOPass(this.scene, this.viewCamera, 1, 1, 16);
    this.ambientPass.kernelRadius = 12; this.ambientPass.minDistance = .00025; this.ambientPass.maxDistance = .006;
    const render = this.ambientPass.render.bind(this.ambientPass);
    // 透明贴片和战争迷雾不参加法线预处理，避免矩形阴影与迷雾泄露。
    this.ambientPass.render = (...args) => {
      const hidden = [];
      this.scene.traverse(object => {
        if (object.visible && (object.isSprite || object.material?.transparent || object.material?.colorWrite === false)) { hidden.push(object); object.visible = false; }
      });
      try { render(...args); } finally { hidden.forEach(object => { object.visible = true; }); }
    };
    this.composer.addPass(this.ambientPass); this.composer.addPass(new OutputPass());
    this.ambientPass.enabled = this.quality === 'high';
  }

  setQuality(value) {
    this.quality = value === 'standard' ? 'standard' : 'high';
    this.adaptiveRender = new AdaptiveRender();this.postprocessingFailed=false;
    if (this.quality === 'high' && !this.composer&&!this.mobileBudget) this.preparePostprocessing();
    if (this.ambientPass) this.ambientPass.enabled = this.quality === 'high';
    const budget = armyRenderBudget(this.quality, this.framedUnits?.size || 0, devicePixelRatio, this.viewport,this.mobileBudget);
    this.webgl.setPixelRatio(budget.pixelRatio);
    const shadowSize = budget.shadowSize;
    if(this.sun.shadow.mapSize.x!==shadowSize){this.sun.shadow.mapSize.set(shadowSize,shadowSize);this.sun.shadow.map?.dispose();this.sun.shadow.map=null;}
    try { localStorage.setItem(this.qualityKey, this.quality); } catch { /* 当前战局仍可切换画质。 */ }
    this.updateFoliageLayers();
    this.resize();
  }

  box(x, y, z, width, height, depth, material) {
    const mesh = new THREE.Mesh(this.track(new THREE.BoxGeometry(width, height, depth)), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; this.scene.add(mesh); this.bridges.push(mesh); return mesh;
  }

  createTerrain() {
    const islands = this.game.map.islands;
    const maxTexture=this.game.map.future?(this.mobileBudget?2048:4096):(this.mobileBudget?1600:this.quality==='high'?2560:2048);
    const factor = Math.min(1, maxTexture / this.world.width);
    const canvas = makeCanvas(Math.round(this.world.width * factor), Math.round(this.world.height * factor)), ctx = canvas.getContext('2d'), image = (this.game.map.future ? visualLibrary().meridian : visualLibrary().ground).image;
    ctx.scale(factor, factor);
    if (this.game.map.snowToSea) {
      const { baseColors, texture } = coastalField(this.game);
      const { width, height } = texture.image, field = makeCanvas(width, height);
      field.getContext('2d').putImageData(new ImageData(baseColors, width, height), 0, 0);
      ctx.drawImage(field, 0, 0, this.world.width, this.world.height);
    } else if (islands) paintIslandTerrain(ctx, this.game.map, image);
    else {
      ctx.filter = this.game.map.future ? BATTLE_READABILITY.lunarFilter : BATTLE_READABILITY.groundFilter;
      const tile = this.game.map.future ? 560 : 420;
      for (let y = 0; y < this.world.height; y += tile) for (let x = 0; x < this.world.width; x += tile) ctx.drawImage(image, x, y, tile, tile);
      ctx.filter = 'none';
      ctx.fillStyle = this.game.map.future ? 'rgba(55,67,88,.08)' : 'rgba(32,46,28,.10)'; ctx.fillRect(0, 0, this.world.width, this.world.height);
      // 大尺度土壤与植被斑块打破平铺重复，细颗粒仍由原图和凹凸纹理提供。
      if (!this.game.map.future) for (let i = 0; i < 480; i++) {
        const x = hash(i, 61) * this.world.width, y = hash(i, 67) * this.world.height, radius = 30 + hash(i, 73) * 130;
        const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
        patch.addColorStop(0, i % 3 ? 'rgba(30,60,21,.17)' : 'rgba(102,70,38,.18)'); patch.addColorStop(1, 'rgba(30,40,20,0)');
        ctx.fillStyle = patch; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    }
    if(this.game.map.workshop){
      const palette=['rgba(35,91,62,.14)','rgba(220,233,237,.77)','rgba(181,112,44,.32)'];
      ctx.fillStyle=palette[this.game.map.workTheme];
      ctx.fillRect(0,0,this.world.width,this.world.height);
    }
    const maskSize=1024,maskFactor=maskSize/this.world.width,roadCanvas=makeCanvas(maskSize,Math.ceil(this.world.height*maskFactor)),roadContext=roadCanvas.getContext('2d');
    roadContext.fillStyle='#000';roadContext.fillRect(0,0,roadCanvas.width,roadCanvas.height);roadContext.scale(maskFactor,maskFactor);
    if(this.game.map.industrial){roadContext.fillStyle='#fff';roadContext.fillRect(850,300,3200,2300);}
    paintCaiAprons(roadContext,this.game.map,true);
    this.plots = farmland(this.game);
    paintFields(roadContext, this.plots);
    this.pavedRoutes = [];
    const road = (points, width) => {
      roadContext.beginPath();roadContext.moveTo(...points[0]);points.slice(1).forEach(p=>roadContext.lineTo(...p));roadContext.lineCap=roadContext.lineJoin='round';roadContext.strokeStyle='#fff';roadContext.lineWidth=width+13;roadContext.stroke();
      this.pavedRoutes.push({points, width});
      paintRoad(ctx, points, width, this.game.map.climate);
    };
    const cy = this.game.homeY;
    if (!this.game.map.future && !this.game.map.islands && !this.game.map.roads) road([[-20, cy], [520, cy], [this.world.width - 520, cy], [this.world.width + 20, cy]], 54);
    if (this.game.mapId === 'ocean') for (const bridge of this.game.map.bridges) {
      const y = (bridge.y1 + bridge.y2) / 2;
      road([[410, cy], [850, y], [this.world.width - 850, y], [this.world.width - 410, cy]], 36);
    } else if (this.game.map.strategic) {
      for(const y of [1280,2880])road([[410,cy],[1700,y],[this.world.width-1700,y],[this.world.width-410,cy]],36);
      road([[2440,480],[2440,3680]],28);road([[3960,480],[3960,3680]],28);
      for(const rect of this.game.map.barriers){ctx.fillStyle='#63695d';ctx.fillRect(rect.x1,rect.y1,rect.x2-rect.x1,rect.y2-rect.y1);}
    } else if (this.game.mapId === 'frontier') {
      for (const offset of [-1, 1]) road([[410, cy], [880, cy + offset * 380], [2240, cy + offset * 620], [3600, cy + offset * 380], [4070, cy]], 32);
      road([[2240, 100], [2240, this.world.height - 100]], 24);
    }
    for (const crater of lunarCraters(this.game)) {
      const gradient = ctx.createRadialGradient(crater.x, crater.y, 0, crater.x, crater.y, crater.radius * 1.3);
      gradient.addColorStop(0, 'rgba(26,30,34,.24)'); gradient.addColorStop(.55, 'rgba(37,42,46,.16)');
      gradient.addColorStop(.74, 'rgba(171,179,182,.10)'); gradient.addColorStop(1, 'rgba(171,179,182,0)');
      ctx.fillStyle = gradient; ctx.fillRect(crater.x - crater.radius * 1.3, crater.y - crater.radius * 1.3, crater.radius * 2.6, crater.radius * 2.6);
    }
    for (const building of this.game.buildings) {
      const radius = building.size * 1.05, fade = ctx.createRadialGradient(building.x, building.y + 14, radius * .32, building.x, building.y + 14, radius);
      fade.addColorStop(0, '#7a827380'); fade.addColorStop(.7, '#64705d35'); fade.addColorStop(1, '#64705d00');
      ctx.fillStyle = fade; ctx.fillRect(building.x - radius, building.y + 14 - radius, radius * 2, radius * 2);
    }
    for (let i = 0; i < 1600; i++) {
      const x = hash(i, 11) * this.world.width, y = hash(i, 17) * this.world.height;
      if (this.game.map.future || Math.abs(y - cy) > 38) continue;
      ctx.strokeStyle = 'rgba(23,29,29,.23)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7, y + 3); ctx.lineTo(x + 14, y - 2); ctx.stroke();
    }
    if (!islands && this.game.map.water) {
      const water = this.game.map.water;
      for (const [edge, side] of [[water.x1, -1], [water.x2, 1]]) {
        const shore = ctx.createLinearGradient(edge - 54, 0, edge + 54, 0);
        shore.addColorStop(side < 0 ? 0 : 1, '#64716400'); shore.addColorStop(.5, '#929d89b0'); shore.addColorStop(side < 0 ? 1 : 0, '#3e646b');
        ctx.fillStyle = shore; ctx.fillRect(edge - 54, 0, 108, this.world.height);
      }
      ctx.fillStyle = '#334044'; ctx.fillRect(water.x1, 0, water.x2 - water.x1, this.world.height);
    } else if (!islands && !this.game.map.future && !this.game.map.ridges && !this.game.map.industrial && !this.game.map.workshop) for (const rect of this.game.map.barriers) {
      ctx.fillStyle = '#242e2c'; ctx.fillRect(rect.x1, rect.y1, rect.x2 - rect.x1, rect.y2 - rect.y1);
      ctx.fillStyle = 'rgba(98,99,84,.55)'; ctx.fillRect(rect.x1 - 12, rect.y1, 22, rect.y2 - rect.y1); ctx.fillRect(rect.x2 - 10, rect.y1, 22, rect.y2 - rect.y1);
    }
    paintTheaterGround(ctx,this.game.map,road,image);
    this.trenches = trenchLines(this.game, this.pavedRoutes);
    paintExcavation(ctx,roadContext,this.trenches,this.game.map.workshop ? this.game.map.barriers : []);
    if (this.trenches.length) paintTrenches(ctx,roadContext,this.trenches,this.game.map.climate==='cold');
    const texture = this.track(new THREE.CanvasTexture(canvas)); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = Math.min(8, this.webgl.capabilities.getMaxAnisotropy());
    const geometry = this.track(new THREE.PlaneGeometry(this.world.width, this.world.height, Math.min(this.mobileBudget?224:384,Math.ceil(this.world.width/(this.mobileBudget?30:20))), Math.min(this.mobileBudget?160:256,Math.ceil(this.world.height/(this.mobileBudget?30:20))))); geometry.rotateX(-Math.PI / 2); geometry.translate(this.world.width / 2, 0, this.world.height / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, terrainHeight(this.game, positions.getX(i), positions.getZ(i)));
    }
    this.gradedSite = gradeResourceSites(geometry, this.game.resourceSites);
    geometry.computeVertexNormals();
    const groundColors = [];
    const normals = geometry.attributes.normal;
    const soil = new THREE.Color('#ffffff');
    const rock = new THREE.Color(this.game.map.climate === 'cold' ? '#e5eaef' : '#c7bdab');
    const tint = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const height = positions.getY(i);
      const exposure = clamp((height - 38) / 105 + (1 - normals.getY(i)) * .8, 0, 1);
      const light = 1 + exposure * (.35 + normals.getZ(i) * .37);
      tint.copy(soil).lerp(rock, exposure).multiplyScalar(light);
      groundColors.push(tint.r, tint.g, tint.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(groundColors, 3));
    const radarWidth = 384, radarHeight = Math.max(1, Math.round(radarWidth * this.world.height / this.world.width));
    this.minimapTerrain = makeCanvas(radarWidth, radarHeight);
    const radarPaint = this.minimapTerrain.getContext('2d');
    radarPaint.drawImage(canvas, 0, 0, radarWidth, radarHeight);
    const radarImage = radarPaint.getImageData(0, 0, radarWidth, radarHeight);
    shadeMinimapTerrain(radarImage, geometry, this.game.map.water ? coastalField(this.game).texture.image : null);
    radarPaint.putImageData(radarImage, 0, 0);
    const detailCanvas = makeCanvas(256, 256), detailContext = detailCanvas.getContext('2d'), detail = detailContext.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4, value = 105 + hash(x, y, 37) * 35 + hash(Math.floor(x / 4), Math.floor(y / 4), 18) * 22;
      detail.data[i] = detail.data[i + 1] = detail.data[i + 2] = value; detail.data[i + 3] = 255;
    }
    detailContext.putImageData(detail, 0, 0);
    const bump = this.track(new THREE.CanvasTexture(detailCanvas)); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(this.world.width / 100, this.world.height / 100);
    bump.anisotropy = Math.min(8, this.webgl.capabilities.getMaxAnisotropy());
    const surface = !this.game.map.future && visualLibrary().groundSurface;
    const maps = {};
    if (surface) for (const key of ['normalMap', 'roughnessMap']) {
      const detailMap = this.track(surface[key].clone()); detailMap.repeat.set(this.world.width / 420, this.world.height / 420);
      detailMap.offset.y = 1 - this.world.height / 420; maps[key] = detailMap;
    }
    const roadMask=this.track(new THREE.CanvasTexture(roadCanvas));roadMask.minFilter=THREE.LinearMipmapLinearFilter;roadMask.needsUpdate=true;
    const material=new THREE.MeshStandardMaterial({map:texture,vertexColors:true,...maps,normalScale:new THREE.Vector2(.11,.11),bumpMap:surface?null:bump,bumpScale:.11,roughness:.96,metalness:0,envMapIntensity:.3});
    if(this.game.map.future)finishLunarSurface(material);else finishLandscape(material,{game:this.game,roadMask});
    const terrain = new THREE.Mesh(geometry, this.track(material)); terrain.receiveShadow = true;this.terrainMesh=terrain;this.scene.add(terrain);
    if (this.game.map.water) { this.createWater(); this.createShoreline(); }
  }

  createFoundationDecals() {
    const canvas = makeCanvas(256, 256), ctx = canvas.getContext('2d'), pixels = ctx.createImageData(256, 256);
    const base = this.game.map.future ? [118, 129, 137] : [143, 138, 119];
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4, grain = hash(x, y, 63) * 18 - 9;
      for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] = base[channel] + grain;
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const circle = (radius, color, width) => { ctx.beginPath(); ctx.arc(128, 128, radius, 0, TAU); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
    if (this.game.map.future) circle(124, '#414b4b', 5);
    for (let i = 0; i < (this.game.map.future ? 12 : 0); i++) {
      const angle = i / 12 * TAU;
      ctx.beginPath(); ctx.arc(128, 128, 121, angle + .07, angle + .30); ctx.strokeStyle = '#d5b15b'; ctx.lineWidth = 5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(128 + Math.cos(angle) * 83, 128 + Math.sin(angle) * 83); ctx.lineTo(128 + Math.cos(angle) * 113, 128 + Math.sin(angle) * 113);
      ctx.strokeStyle = '#666b60'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#414b4b'; ctx.beginPath(); ctx.arc(128 + Math.cos(angle) * 108, 128 + Math.sin(angle) * 108, 1.5, 0, TAU); ctx.fill();
    }
    const texture = this.track(new THREE.CanvasTexture(canvas)); texture.colorSpace = THREE.SRGBColorSpace;
    if (!this.game.map.future) {
      ctx.strokeStyle = '#777b73'; ctx.lineWidth = 2;
      for (const n of [64, 128, 192]) { ctx.beginPath(); ctx.moveTo(n, 0); ctx.lineTo(n, 256); ctx.moveTo(0, n); ctx.lineTo(256, n); ctx.stroke(); }
    }
    const geometry = this.track(this.game.map.future ? new THREE.CylinderGeometry(.5, .5, 1, 64) : new THREE.BoxGeometry(1, 1, .88));
    const top = this.track(new THREE.MeshStandardMaterial({ map: texture, roughness: .91, metalness: .04, polygonOffset: true, polygonOffsetFactor: -2 }));
    const edge = this.track(new THREE.MeshStandardMaterial({ color: '#49504d', roughness: .86, metalness: .16 }));
    const materials = this.game.map.future ? [edge, top, edge] : [edge, edge, top, edge, edge, edge];
    this.foundationMesh = new THREE.InstancedMesh(geometry, materials, 1024); this.foundationMesh.receiveShadow = true;
    this.foundationMesh.count = 0; this.foundationMesh.frustumCulled = false; this.scene.add(this.foundationMesh);
    this.foundationSlots = new Map(); this.foundationVisible = new Map(); this.foundationFree = []; this.foundationNext = 0; this.foundationDummy = new THREE.Object3D();
  }

  updateFoundation(entity, visible) {
    // 港口和现代机场有独立铺装，通用地基会截断跑道和滑行线。
    if (entity.type === 'dock' || (entity.type === 'airfield' && !this.game.map.future)) return;
    let slot = this.foundationSlots.get(entity.id);
    if (slot === undefined) {
      slot = this.foundationFree.pop() ?? this.foundationNext++;
      if (slot >= this.foundationMesh.instanceMatrix.count) return;
      this.foundationSlots.set(entity.id, slot); this.foundationMesh.count = Math.max(this.foundationMesh.count, slot + 1);
    }
    if (this.foundationVisible.get(entity.id) === visible) return;
    const dummy = this.foundationDummy, size = visible ? entity.size * 1.43 : 0;
    dummy.position.set(entity.x, this.elevation(entity.x, entity.y) - .9, entity.y);
    dummy.scale.set(size, 2.2, size); dummy.updateMatrix(); this.foundationMesh.setMatrixAt(slot, dummy.matrix);
    this.foundationMesh.instanceMatrix.needsUpdate = true; this.foundationVisible.set(entity.id, visible);
  }

  removeFoundation(id) {
    const slot = this.foundationSlots.get(id);
    if (slot === undefined) return;
    this.foundationDummy.scale.set(0, 0, 0); this.foundationDummy.updateMatrix(); this.foundationMesh.setMatrixAt(slot, this.foundationDummy.matrix);
    this.foundationMesh.instanceMatrix.needsUpdate = true; this.foundationSlots.delete(id); this.foundationVisible.delete(id); this.foundationFree.push(slot);
  }

  createShoreline() {
    if(this.game.map.islands){
      // 岛屿的湿沙、潮痕和浪沫均从海陆共用的距离场绘制。
      if (this.game.mapId === 'islandwatch') {
        const group = createIslandInfrastructure(this.game.map);
        group.traverse(part=>{if(part.geometry)this.track(part.geometry);if(part.material)this.track(part.material);});
        this.scene.add(group);
      }
      return;
    }
    const water = this.game.map.water, canvas = makeCanvas(64, 256), ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(64, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4, crest = 27 + Math.sin(y * TAU / 256 * 3) * 4;
      pixels.data[i] = 214; pixels.data[i + 1] = 230; pixels.data[i + 2] = 220;
      pixels.data[i + 3] = Math.exp(-(((x - crest) / 11) ** 2)) * (130 + Math.sin(y * TAU / 256 * 5) * 45);
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = this.track(new THREE.CanvasTexture(canvas)); texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.y = this.world.height / 380;
    this.shoreMaterial = this.track(new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide }));
    for (const [edge, side] of [[water.x1, 1], [water.x2, -1]]) {
      const steps = Math.ceil(this.world.height / 16), positions = [], uv = [], indices = [];
      for (let n = 0; n <= steps; n++) {
        const z = n / steps * this.world.height, width = shorelineWidth(z);
        positions.push(edge - side * 9, 1.16, z, edge + side * width, 1.16, z);
        uv.push(0, n / steps, 1, n / steps);
        if (n < steps) { const a = n * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices);
      this.scene.add(new THREE.Mesh(this.track(geometry), this.shoreMaterial));
      const bank = [], bankIndices = [];
      for (let n = 0; n <= steps; n++) {
        const z = n / steps * this.world.height, width = shorelineWidth(z);
        bank.push(edge - side * (width + 12), this.elevation(edge - side * (width + 12), z) + .12, z, edge + side * width * .38, .65, z);
        if (n < steps) { const a = n * 2; bankIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const bankGeometry = this.track(new THREE.BufferGeometry()); bankGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bank, 3)); bankGeometry.setIndex(bankIndices); bankGeometry.computeVertexNormals();
      const bankMaterial = this.track(new THREE.MeshStandardMaterial({ color: '#9e9a73', roughness: .98, side: THREE.DoubleSide }));
      const bankMesh = new THREE.Mesh(bankGeometry, bankMaterial); bankMesh.receiveShadow = true; bankMesh.castShadow = true; this.scene.add(bankMesh);
    }
  }

  createWater() {
    const water = this.game.map.water;
    const geometry = this.track(new THREE.PlaneGeometry(water.x2 - water.x1, this.world.height, Math.min(224,Math.ceil((water.x2-water.x1)/32)),Math.min(160,Math.ceil(this.world.height/32))));
    this.ocean=createOceanSurface(this.game);this.track(this.ocean.fallback);const material=this.track(this.ocean.material);this.waterMaterial=material;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 1;this.waterMesh=mesh;
    mesh.rotation.x = -Math.PI / 2; mesh.position.set((water.x1 + water.x2) / 2, OCEAN_LEVEL, this.world.height / 2); mesh.receiveShadow = true; this.scene.add(mesh);
  }

  createBridges() {
    if (!this.game.map.bridges.length) return;
    const water = this.game.map.water;
    const concrete = this.track(new THREE.MeshStandardMaterial({ color: '#888b85', roughness: .86 }));
    const asphalt = this.track(new THREE.MeshStandardMaterial({ color: '#3b4144', roughness: .89 }));
    const steel = this.track(new THREE.MeshStandardMaterial({ color: '#475256', roughness: .55, metalness: .67 }));
    const white = this.track(new THREE.MeshStandardMaterial({ color: '#d3cbb3', roughness: .8 }));
    for (const bridge of this.game.map.bridges) {
      const west=bridge.x1??(water?water.x1-38:1010),east=bridge.x2??(water?water.x2+38:1230),lift=(bridge.height??27)-27+(this.game.map.snowToSea?1:0);
      const z = (bridge.y1 + bridge.y2) / 2, length = bridge.y2 - bridge.y1;
      const batchStart = this.bridges.length;
      this.box((west + east) / 2, 20, z, east - west, 11, length, concrete); this.box((west + east) / 2, 26, z, east - west - 8, 1.8, length - 15, asphalt);
      for (const side of [bridge.y1 + 3, bridge.y2 - 3]) {
        this.box((west + east) / 2, 37, side, east - west, 2.2, 2.2, steel); this.box((west + east) / 2, 30, side, east - west, 1.5, 1.6, steel);
        for (let x = west + 5; x < east; x += 22) this.box(x, 32, side, 1.8, 13, 1.8, steel);
        for (let x = west + 10; x < east; x += 48) this.box(x, 37, side, 3, 2.5, 3, white);
      }
      for (let x = west + 15; x < east - 15; x += 42) this.box(x, 27.2, z, 20, .3, 1.2, white);
      if (this.game.map.snowToSea) {
        // 桥两端的路肩沿车道收窄，路面略高于坡面，避免雪层和柏油交替穿出。
        for (const sign of [-1, 1]) {
          this.box((west+east)/2, 27.1, z+sign*(length/2-15), east-west-10, .26, 1.45, white);
          for (const end of [west+17, east-17]) {
            this.box(end, 27.25, z+sign*(length/2-28), 3, .3, 27, steel);
            this.box(end, 30, z+sign*(length/2-9), 30, 6, 4, concrete);
          }
          for (let x=west+80; x<east-45; x+=132) {
            this.box(x, 27.1, z+sign*33, 26, .2, 1.5, white);
          }
        }
      }
      const banks = this.game.map.snowToSea ? riverBanks(z) : null;
      const supports = banks ? [banks.west - 52, banks.east + 52] : [west + 30, east - 30];
      if (!banks && east - west > 600) for (let x = west + 210; x < east - 160; x += 230) supports.push(x);
      for (const x of supports) this.box(x, -3-lift/2, z, 14, 45+lift, length - 20, concrete);
      const pieces = this.bridges.splice(batchStart), batches = new Map();
      for (const piece of pieces) {
        piece.position.y+=lift;piece.updateMatrix();
        const geometry = piece.geometry.clone().applyMatrix4(piece.matrix); geometry.translate(-(west + east) / 2, 0, -z);
        if (!batches.has(piece.material)) batches.set(piece.material, []);
        batches.get(piece.material).push(geometry); this.scene.remove(piece);
      }
      for (const [material, geometries] of batches) {
        const mesh = new THREE.Mesh(this.track(mergeGeometries(geometries)), material); mesh.position.set((west + east) / 2, 0, z); mesh.castShadow = true; mesh.receiveShadow = true;
        this.scene.add(mesh); this.bridges.push(mesh); geometries.forEach(geometry => geometry.dispose());
      }
      this.bridgeDecks.push({ mesh: this.bridges[batchStart], x1: west, x2: east, y1: bridge.y1, y2: bridge.y2,
        bottom: 14.5 + lift, top: 26.9 + lift });
    }
  }

  elevation(x, z) {
    if (this.terrainMesh && this.gradedSite?.(x, z)) return this.sampleGround(x, z) + 1;
    if(this.game.map.snowToSea)return snowElevation(this.game.map,x,z);
    if (!this.game.map.bridges.length) return terrainHeight(this.game, x, z) + 1;
    const west = this.game.map.water ? this.game.map.water.x1 - 38 : 1010, east = this.game.map.water ? this.game.map.water.x2 + 38 : 1230;
    return x >= west && x <= east && this.game.map.bridges.some(bridge => z >= bridge.y1 && z <= bridge.y2) ? 27 : this.game.map.water && x > west && x < east ? 1 : terrainHeight(this.game, x, z) + 1;
  }

  createEnvironment() {
    this.theaterScenery=createTheaterScenery(this.game,r=>this.track(r),(x,y)=>this.elevation(x,y));
    for(const entry of this.theaterScenery)this.scene.add(entry.group);
    const props = this.createMapProps();
    const points = { tree: [], rock: [] }, forbidden = [...props.filter(p=>p.name!=='trench').map(p => ({ x: p.x, y: p.z, size: p.width })), ...this.game.buildings, ...this.game.ore, ...this.game.oil, ...this.game.beacons,...(this.game.resourceSites||[])];
    const density = this.game.map.snowToSea?(this.mobileBudget?2100:6200):Math.min(850,Math.round(this.world.width*this.world.height/(2240*1440)*230));
    const yards=(this.game.map.harbors||[]).filter(h=>h.berthCount).map(h=>({
      harbor:h,ends:caiQuayEnds(h),cos:Math.cos(h.angle),sin:Math.sin(h.angle)
    }));
    const belt = shelterbelt(this.plots);
    const limit = Math.min(belt.length, this.mobileBudget ? 140 : 420);
    for (let i = 0; i < density + limit; i++) {
      const sapling = i < density ? null : belt[Math.floor((i - density) * belt.length / limit)];
      const x = sapling?.x ?? 45 + hash(i, 91) * (this.world.width - 90);
      const z = sapling?.z ?? 40 + hash(i, 193) * (this.world.height - 80);
      if (x < 36 || z < 36 || x > this.world.width-36 || z > this.world.height-36 ||
        this.game.map.cover?.some(r => x > r.x1-28 && x < r.x2+28 && z > r.y1-28 && z < r.y2+28)) continue;
      if(yards.some(({harbor,ends,cos,sin})=>{
        const dx=x-harbor.x, dz=z-harbor.y, depth=dx*cos+dz*sin, along=dz*cos-dx*sin;
        return depth>=-70 && depth<=CAI_QUAY_DEPTH+15 && along>=ends[0]-12 && along<=ends[1]+12;
      }) || onPavement(this.pavedRoutes,x,z,18))continue;
      if(this.game.map.islands && islandDistance(this.game.map,x,z)<55)continue;
      if ((!this.game.map.snowToSea && Math.abs(z - this.game.homeY) < (sapling ? 70 : 145)) || forbidden.some(item => Math.hypot(item.x - x, item.y - z) < Math.max(sapling ? 61 : 100, (item.size || 0) * 1.2))) continue;
      if (this.game.map.noBuild.some(rect => x > rect.x1 - 25 && x < rect.x2 + 25 && z > rect.y1 - 25 && z < rect.y2 + 25)) continue;
      const surface=this.game.map.snowToSea?snowSurface(this.game.map,x,z):null;
      if(surface&&hash(i,88)>Math.max(.12,surface.forest*.94+surface.snow*.42+surface.wetland*.35))continue;
      const height = this.elevation(x, z);
      const crest = height > 80;
      if (sapling && (crest || surface?.desert > .5 || surface?.wetland > .35)) continue;
      const rocky = this.game.map.future || crest || surface?.desert>.5 || surface?.wetland>.45;
      const kind = !rocky && (sapling || hash(i, 71) > .24) ? 'tree' : 'rock';
      const rockScale = crest ? 20 + hash(i, 45) * 21 : 12 + hash(i, 45) * 11;
      const point = { x, z, snow:this.game.map.climate==='cold'||surface?.snow>.52, scale: kind === 'tree' ? (sapling ? 4 : 8) + hash(i, 25) * 7 : rockScale, angle: hash(i, 33) * TAU };
      if (['tree', 'rock'].some(otherKind => points[otherKind].some(other => Math.hypot(other.x - x, other.z - z) < sceneryFootprint(point, kind === 'tree') + sceneryFootprint(other, otherKind === 'tree') + 8))) continue;
      points[kind].push(point);
    }
    if(this.game.map.workshop)for(const rect of this.game.map.barriers){
      // 岩体和碰撞来自同一格，种子取自坐标，切回编辑器再开局时形状不变。
      for(let i=0;i<9;i++){
        const x=rect.x1+18+32*(i%3)+10*(hash(rect.x1,i)-.5);
        const z=rect.y1+20+34*Math.floor(i/3)+10*(hash(rect.y1,i)-.5),n=hash(x,z,i+8);
        points.rock.push({x,z,snow:this.game.map.climate==='cold',scale:30+n*9,verticalScale:26+n*31,heightOffset:this.sampleGround(x,z)-6,angle:n*TAU});
      }
    }
    if (this.game.mapId === 'canyon') for (const rect of this.game.map.barriers) {
      for (let z = rect.y1 + 12; z < rect.y2 - 8; z += 32) for (const [side, x] of [[0, rect.x1 + 10], [1, rect.x2 - 10]]) {
        const n = hash(z, side, 39);
        points.rock.push({ x: x + (n - .5) * 13, z, scale: 23 + n * 14, verticalScale: 47 + n * 20, heightOffset: -22, angle: n * TAU });
      }
    }
    if(this.game.map.strategic)for(const rect of this.game.map.barriers) {
      for(let z=rect.y1+20;z<rect.y2;z+=60)for(const x of [rect.x1+14,rect.x2-14])points.rock.push({x,z,scale:50,verticalScale:95,heightOffset:-10,angle:hash(x,z,17)*TAU});
      for(let x=rect.x1+40;x<rect.x2;x+=60)for(const z of [rect.y1+14,rect.y2-14])points.rock.push({x,z,scale:50,verticalScale:95,heightOffset:-10,angle:hash(x,z,19)*TAU});
    }
    for(const [index,rect]of (this.game.map.ridges||[]).entries())for(let i=0;i<14;i++){
      const x=rect.x1+(rect.x2-rect.x1)*(.18+hash(i,index,31)*.64),z=rect.y1+(rect.y2-rect.y1)*(.09+hash(i,index,37)*.82),n=hash(i,index,41);
      points.rock.push({x,z,scale:28+n*24,verticalScale:36+n*38,heightOffset:this.elevation(x,z)-12,angle:n*TAU});
    }
    if (this.game.map.water && !this.game.map.islands) for (let z = 30; z < this.world.height; z += 64) for (const x of [this.game.map.water.x1 - 12, this.game.map.water.x2 + 12]) {
      if (this.game.map.bridges.some(bridge => z > bridge.y1 - 30 && z < bridge.y2 + 30)) continue;
      const n = hash(x, z, 45); points.rock.push({ x: x + (n - .5) * 22, z: z + (hash(z, x, 23) - .5) * 30, scale: 8 + n * 13, heightOffset: -5, angle: n * TAU });
    }
    const dummy = new THREE.Object3D();
    this.treeContacts = new TreeContactGrid(points.tree);
    this.fallingTrees = new Set();
    this.createFoliage(points.tree);
    if(this.game.map.snowToSea)this.createWetlandReeds(forbidden);
    this.createNatureProps(points.tree);
    const snowMap=!!this.game.map.snowToSea;
    const variants=this.game.map.future?[null]:snowMap?[...NATURE_ROCKS,'snow']:NATURE_ROCKS;
    for(const [variant,name]of variants.entries()){
      const transforms=points.rock.filter((p,i)=>(snowMap && p.snow ? 2 : i%(this.game.map.future?1:NATURE_ROCKS.length))===variant);if(!transforms.length)continue;
      const geometry=this.track(createRockLandform(variant===2?0:variant,this.game.map.future?'lunar':variant===2?'cold':this.game.map.climate));
      const material=this.track(this.game.map.future?new THREE.MeshStandardMaterial({color:'#555b63',roughness:.96}):createRockMaterial(variant===2 || this.game.map.climate==='cold'));
      const mesh=new THREE.InstancedMesh(geometry,material,transforms.length);mesh.castShadow=true;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      transforms.forEach((point,index)=>{dummy.position.set(point.x,point.heightOffset??this.elevation(point.x,point.z),point.z);dummy.rotation.set(0,point.angle,0);dummy.scale.set(point.scale,point.verticalScale||point.scale,point.scale);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);});
      this.scene.add(mesh);this.environment.push({mesh,transforms});
    }
  }

  createWetlandReeds(forbidden) {
    const transforms=[];
    for(let i=0;i<3600;i++){
      const x=150+(i*231.71)%7300,z=3330+(i*171.91)%1460,s=snowSurface(this.game.map,x,z);
      if(s.wetland<.28||s.distance<35||s.distance>410||forbidden.some(p=>Math.hypot(p.x-x,p.y-z)<100)||this.game.map.bridges.some(b=>x>b.x1-100&&x<b.x2+100&&z>b.y1-70&&z<b.y2+70))continue;
      transforms.push({x,z,scale:10+hash(i,31)*13,angle:hash(i,37)*TAU});
    }
    const parts=[];
    for(let i=0;i<7;i++){const a=i*2.39996,r=2+(i%3)*1.7,g=new THREE.ConeGeometry(.45,13+i%4,3);g.translate(Math.cos(a)*r,6.5,Math.sin(a)*r);parts.push(g);}
    const geometry=this.track(mergeGeometries(parts));parts.forEach(p=>p.dispose());
    const material=this.track(new THREE.MeshStandardMaterial({color:'#9a9c58',roughness:.96,side:THREE.DoubleSide}));
    const mesh=new THREE.InstancedMesh(geometry,material,transforms.length),dummy=new THREE.Object3D();mesh.name='河口芦苇';mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    transforms.forEach((p,i)=>{p.scale/=12;this.placeFoliage(dummy,p,'grounded',0,true);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});this.scene.add(mesh);this.environment.push({mesh,transforms,foliage:'grounded',angle:0});
  }

  createMapProps() {
    const ground = this.sampleGround;
    const points = mapSceneryPoints(this.game, ground, this.pavedRoutes);
    points.push(...coverPlacements(this.game, ground, points, this.pavedRoutes));
    points.push(...trenchPlacements(this.trenches, ground));
    const dummy = new THREE.Object3D();
    const groups = new Map();
    for (const point of points) {
      if (!groups.has(point.name)) groups.set(point.name, []);
      groups.get(point.name).push(point);
    }
    for (const [name, transforms] of groups) {
      const data = SCENERY_MESHES[name];
      const authored = name === 'trench' ? trenchGeometry(this.game.map.climate==='cold') : name === 'sandbags' ? sandbagGeometry() : formaScenery(name);
      const geometry = this.track(authored || new THREE.BufferGeometry());
      if (!authored) {
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.vertices,3));
        geometry.setIndex(data.indices);
        geometry.computeVertexNormals();
      }
      const material = this.track(name === 'sandbags' ? sandbagMaterial() : new THREE.MeshStandardMaterial({
        color: authored ? 0xffffff : data.color, vertexColors: !!authored,
        roughness: .9, flatShading: true, side: THREE.DoubleSide
      }));
      const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
      mesh.name = `战区道具：${name}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      transforms.forEach((point, i) => {
        dummy.position.set(point.x, point.heightOffset ?? this.sampleGround(point.x, point.z), point.z);
        dummy.rotation.set(0, point.angle, point.pitch || 0);
        dummy.scale.set(point.scale, point.verticalScale ?? point.scale, point.depthScale ?? point.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      this.scene.add(mesh);
      this.environment.push({ mesh, transforms });
    }
    return points;
  }

  createNatureProps(trees) {
    const dummy=new THREE.Object3D(),material=this.track(new THREE.MeshStandardMaterial({name:'林地倒木',vertexColors:true,roughness:1}));
    for(const [variant,name]of NATURE_LOGS.entries()){
      const transforms=trees.filter((p,i)=>i%9===0&&Math.floor(i/9)%NATURE_LOGS.length===variant).map(p=>({...p,x:p.x+8,z:p.z+8,scale:p.scale*.8,width:p.scale*1.5}));if(!transforms.length)continue;
      const geometry=this.track(natureGeometry(name)),mesh=new THREE.InstancedMesh(geometry,material,transforms.length);mesh.name='林地倒木';mesh.castShadow=true;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      transforms.forEach((p,i)=>{this.placeFoliage(dummy,p,'grounded',0,true);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});this.scene.add(mesh);this.environment.push({mesh,transforms,foliage:'grounded',angle:0});
    }
  }

  createFoliage(points) {
    const geometry = this.track(new THREE.PlaneGeometry(1, 1)), dummy = new THREE.Object3D();
    for (let variant = 0; variant < (this.game.map.snowToSea||this.game.map.climate==='cold'?8:4); variant++) {
      const snowy=variant>=4;
      const texture = spriteTexture(`tree_${variant%4}`), transforms = points.filter((point, i) => i % 4 + (point.snow?4:0) === variant);
      if(!transforms.length)continue;
      const face = this.track(foliageMaterial(texture, { snowy }));
      const sides = this.track(foliageMaterial(texture, { color: '#c6d0b5', snowy }));
      transforms.forEach(point => { point.height = point.scale * 6.5; point.width = point.height * texture.image.width / texture.image.height; });
      if(!this.game.map.future){
        const tree=proceduralTreeGeometry(variant%4, snowy, this.terrainMesh?.material.userData.landscapeUniforms?.geoTime);
        for(const part of tree.children){
          const mesh=new THREE.InstancedMesh(this.track(part.geometry),this.track(part.material),transforms.length);mesh.name='程序化立体树木';mesh.castShadow=mesh.receiveShadow=true;
          transforms.forEach((point,index)=>{this.placeFoliage(dummy,point,'mesh_tree',0,true);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);});
          this.scene.add(mesh);this.environment.push({mesh,transforms,foliage:'mesh_tree',angle:0});
        }
      }
      for (const [foliage, angle] of [['billboard', 0], ['volume', -.58], ['volume', .58]]) {
        const mesh = new THREE.InstancedMesh(geometry, foliage === 'billboard' ? face : sides, transforms.length); mesh.castShadow = false; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        transforms.forEach((point, index) => { this.placeFoliage(dummy, point, foliage, angle, true); dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix); });
        this.scene.add(mesh); this.environment.push({ mesh, transforms, foliage, angle });
      }
      // 镜头朝向的贴片只负责树冠画面，投影使用独立直立面，避免转动镜头后树影方向漂移。
      const shadowMaterial = this.track(new THREE.MeshBasicMaterial({ map: texture, alphaTest: .18, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }));
      const shadow = new THREE.InstancedMesh(geometry, shadowMaterial, transforms.length);
      shadow.customDepthMaterial = this.track(new THREE.MeshDepthMaterial({ map: texture, alphaTest: .18, side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking }));
      shadow.name = '树木太阳投影'; shadow.castShadow = true; shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      transforms.forEach((point, index) => { this.placeFoliage(dummy, point, 'shadow', 0, true); dummy.updateMatrix(); shadow.setMatrixAt(index, dummy.matrix); });
      this.scene.add(shadow); this.environment.push({ mesh: shadow, transforms, foliage: 'shadow', angle: 0 });
    }
    this.updateFoliageLayers();
    for (const layer of this.environment) {
      if (!['mesh_tree','shadow','billboard','volume'].includes(layer.foliage)) continue;
      layer.transforms.forEach((point, index) => (point.instances ??= []).push({ layer, index }));
    }
  }

  placeFoliage(dummy, point, foliage, angle, known) {
    const ground = point.terrainY ??= this.elevation(point.x, point.z);
    const fall = point.fallenAt === undefined ? 0 : clamp((this.game.time - point.fallenAt) / .55, 0, 1);
    if (point.fallenAt !== undefined && (fall >= 1 || ['shadow','volume'].includes(foliage))) known = false;
    if (fall > 0 && known && foliage === 'billboard') {
      const yaw = this.cameraAzimuth || 0, direction = Math.cos(point.fallHeading - yaw) >= 0 ? 1 : -1;
      dummy.position.set(point.x + Math.cos(point.fallHeading) * point.height * fall * .42, ground + point.height * (1 - fall) * .47, point.z + Math.sin(point.fallHeading) * point.height * fall * .42);
      dummy.rotation.set(-this.cameraElevation, yaw, direction * fall * Math.PI / 2, 'YXZ');
      dummy.scale.set(point.width, point.height, 1); return;
    }
    if(foliage==='mesh_tree'){dummy.position.set(point.x,ground,point.z);dummy.rotation.set(0, fall > 0 ? -point.fallHeading : point.angle, -fall * Math.PI / 2, 'YXZ');dummy.scale.setScalar(known?point.height/1.38:0);}
    else if(foliage==='grounded'){dummy.position.set(point.x,ground,point.z);dummy.rotation.set(0,point.angle,0);dummy.scale.setScalar(known?point.scale:0);}
    else if (foliage === 'shadow') {
      const yaw = Math.atan2(this.sun.position.x - this.sun.target.position.x, this.sun.position.z - this.sun.target.position.z);
      dummy.position.set(point.x, ground + point.height / 2, point.z);
      dummy.rotation.set(0, yaw, 0); dummy.scale.set(known ? point.width : 0, known ? point.height : 0, 1);
    } else if (foliage === 'billboard') {
      const yaw = this.cameraAzimuth || 0, offset = point.height * Math.sin(this.cameraElevation) / 2;
      dummy.position.set(point.x - Math.sin(yaw) * offset, ground + point.height * Math.cos(this.cameraElevation) / 2, point.z - Math.cos(yaw) * offset);
      dummy.rotation.set(-this.cameraElevation, yaw, 0, 'YXZ');
      dummy.scale.set(known ? point.width : 0, known ? point.height : 0, 1);
    } else {
      dummy.position.set(point.x, ground + point.height * .55, point.z);
      dummy.rotation.set(0, angle + point.angle * .12, 0);
      dummy.scale.set(known ? point.width * .68 : 0, known ? point.height * .9 : 0, 1);
    }
  }

  updateFoliageLayers() {
    const dense=(this.framedUnits?.size||0)>96,slow=(this.adaptiveRender?.scale??1)<=.8;
    const spatial=!this.game.map.future&&!this.mobileBudget&&this.viewMode==='immersive'&&this.camera.zoom>=.85&&(this.quality==='high'||!dense&&!slow);
    for(const entry of this.environment){
      if(entry.foliage==='mesh_tree')entry.mesh.visible=spatial;
      if(['billboard','shadow'].includes(entry.foliage))entry.mesh.visible=!spatial;
      if(entry.foliage==='volume')entry.mesh.visible=false;
      // 低画质的树冠面片随镜头转动，转角很小时沿用已有的实例矩阵。
      if (spatial || entry.foliage !== 'billboard' || !entry.visibility) continue;
      if (Math.abs(this.cameraAzimuth - entry.yaw) < .08 && Math.abs(this.cameraElevation - entry.tilt) < .06) continue;
      entry.yaw = this.cameraAzimuth; entry.tilt = this.cameraElevation;
      const dummy = this.billboardDummy ??= new THREE.Object3D();
      entry.transforms.forEach((point,i) => {
        if (!entry.visibility[i]) return;
        this.placeFoliage(dummy,point,'billboard',entry.angle,true);
        dummy.updateMatrix(); entry.mesh.setMatrixAt(i,dummy.matrix);
      });
      entry.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  attachArchitecture(model, name, color, width = 11.6) {
    const texture = spriteTexture(name, color);
    model.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.material = this.track(mesh.material.clone()); mesh.material.colorWrite = false; mesh.material.depthWrite = false; mesh.castShadow = false;
    });
    const sprite = new THREE.Sprite(this.track(new THREE.SpriteMaterial({ map: texture, transparent: true, toneMapped: false, depthWrite: false })));
    const layout = architectureLayout(width, texture.image.width, texture.image.height);
    sprite.center.set(.5, 0); sprite.scale.set(layout.width, layout.height, 1); sprite.position.set(0, layout.groundClearance, layout.frontDepth);
    const caster = new THREE.Mesh(this.track(new THREE.PlaneGeometry(layout.width, layout.height)), this.track(new THREE.MeshBasicMaterial({ map: texture, alphaTest: .18, side: THREE.DoubleSide, colorWrite: false, depthWrite: false })));
    caster.rotation.x = -CAMERA_ELEVATION;
    caster.position.set(0, layout.groundClearance + layout.height * Math.cos(CAMERA_ELEVATION) / 2, layout.frontDepth - layout.height * Math.sin(CAMERA_ELEVATION) / 2);
    caster.castShadow = true;
    model.add(sprite, caster); return sprite;
  }

  createFutureStructures() {
    if (!this.game.map.future) return;
    const steel = this.track(new THREE.MeshStandardMaterial({ color: '#9ba6ac', metalness: .65, roughness: .52 }));
    const cells = this.track(new THREE.MeshStandardMaterial({ color: '#293d46', metalness: .4, roughness: .37 }));
    const stripe = this.track(new THREE.MeshStandardMaterial({ color: '#dfbb66', roughness: .7 }));
    for (const rect of this.game.map.craters?[]:this.game.map.barriers) {
      const x = (rect.x1 + rect.x2) / 2, y = (rect.y1 + rect.y2) / 2;
      const core = createModel('future_power', '#d6b363'); core.scale.setScalar(30); core.position.set(x, 1, y); this.scene.add(core); this.bridges.push(core);
      this.box(x, 1, y, rect.x2 - rect.x1, 2, rect.y2 - rect.y1, steel);
      for (const z of [rect.y1 + 6, rect.y2 - 6]) this.box(x, 3, z, rect.x2 - rect.x1 - 12, 2, 3, stripe);
    }
    for (const rect of this.game.map.cover) {
      const x = (rect.x1 + rect.x2) / 2, y = (rect.y1 + rect.y2) / 2;
      for (let offset = -60; offset <= 60; offset += 30) {
        this.box(x + offset, 6, y, 2, 12, rect.y2 - rect.y1, steel);
        const panel = this.box(x + offset, 13, y, 27, 1.5, rect.y2 - rect.y1, cells); panel.rotation.z = .18;
        for (let z = rect.y1 + 15; z < rect.y2; z += 20) this.box(x + offset, 14, z, 25, .6, .7, steel);
      }
    }
  }

  createSites() {
    this.sites = [];
    for (const site of [...this.game.oil, ...this.game.beacons]) {
      const oil = this.game.oil.includes(site), model = createModel(this.game.map.future ? oil ? 'future_oil' : 'future_beacon' : oil ? 'oil' : 'beacon', '#dac17b'); model.scale.setScalar(oil ? 13 : 10);
      const sprite = oil && !this.game.map.future ? this.attachArchitecture(model, 'oil', '#dac17b', 8.5) : null;
      model.userData.entity = site; model.position.set(site.x, this.elevation(site.x, site.y), site.y); this.scene.add(model); this.sites.push({ entity: site, model, owner: null, sprite });
    }
    this.ores = this.game.ore.map(ore => { const model = createModel(`ore_${ore.kind}`); model.scale.setScalar(22); model.position.set(ore.x, 1, ore.y); this.scene.add(model); return { ore, model }; });
    for (const site of this.game.resourceSites || []) {
      const model = createModel(`resource_${site.type}`);
      model.scale.setScalar(10);
      model.position.set(site.x, this.sampleGround(site.x, site.y) - .42, site.y);
      model.userData.entity = site;
      this.scene.add(model);
      this.sites.push({ entity: site, model, owner: null, sprite: null });
    }
  }

  updateSiteOwners() {
    for (const site of this.sites) {
      const { entity, model } = site;
      model.visible = this.game.hasExploredFor(0, entity.x, entity.y);
      if (entity.owner === site.owner || (entity.owner !== 0 && !this.game.isVisibleFor(0, entity.x, entity.y))) continue;
      if (!site.teamMaterials) {
        const local = new Map();
        model.traverse(mesh => {
          if (!mesh.isMesh || mesh.material.name !== '阵营标识') return;
          const original = mesh.material;
          if (!local.has(original)) local.set(original, original.clone());
          mesh.material = local.get(original);
        });
        site.teamMaterials = [...local.values()];
      }
      site.owner = entity.owner;
      const color = teamVisual(site.owner,0,this.game).color;
      for (const material of site.teamMaterials) {
        material.color.set(color);
        material.emissive.set(color);
      }
      if (site.sprite) site.sprite.material.map = spriteTexture('oil', color);
    }
  }

  createFog() {
    this.fogSmall = makeCanvas(this.game.fog.cols, this.game.fog.rows); this.fogCanvas = makeCanvas(560, 360); this.fogTexture = this.track(new THREE.CanvasTexture(this.fogCanvas)); this.fogTexture.colorSpace = THREE.SRGBColorSpace;
    const material = this.track(new THREE.MeshBasicMaterial({ map: this.fogTexture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    // 透视镜头下保留遮罩的透明度和深度，以灰蓝雾色衔接未探索的山坡。小地图仍用原图。
    const mist = this.fieldMist = {value: new THREE.Color(0,0,0)};
    material.onBeforeCompile = shader => {
      shader.uniforms.fieldMist = mist;
      shader.fragmentShader = 'uniform vec3 fieldMist;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb += fieldMist;'
      );
    };
    const geometry = this.track(createBattleFogGeometry(this.world, (x, z) => this.elevation(x, z), { water: !!this.waterMesh, mobile: this.mobileBudget }));
    const mesh = new THREE.Mesh(geometry, material); mesh.name='战场迷雾';mesh.renderOrder = 5; this.fogMesh=mesh;this.scene.add(mesh);
  }

  updateFog() {
    const { cols, rows, visible, explored } = this.game.fog, ctx = this.fogSmall.getContext('2d'); ctx.clearRect(0, 0, cols, rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * cols + x; if (visible[i]) continue; ctx.fillStyle = explored[i] ? 'rgba(13,21,26,.52)' : 'rgba(7,12,17,.96)'; ctx.fillRect(x, y, 1, 1); }
    // 仅清除驻留目标的视觉遮罩，不修改可见性网格或暴露周围敌军。
    for(const b of this.game.buildings.filter(b=>b.hp>0&&b.sabotage?.owner===0)){
      const cell=this.game.world.fog,half=b.size*.65;ctx.clearRect((b.x-half)/cell,(b.y-half)/cell,half*2/cell,half*2/cell);
    }
    const fog = this.fogCanvas.getContext('2d'); fog.clearRect(0, 0, 560, 360); fog.filter = 'blur(9px)'; fog.drawImage(this.fogSmall, -5, -5, 570, 370); fog.filter = 'none'; this.fogTexture.needsUpdate = true;
    const dummy = new THREE.Object3D(), sceneryVisible = new Map();
    const knownBuildings = this.game.buildings.filter(b => b.owner === 0 || this.game.canSeeEntity(0, b)).map(b=>{const harbor=islandHarbor(this.game.map,b);return harbor?{...b,harborAngle:harbor.angle}:b;});
    for (const mesh of this.bridges) mesh.visible = this.game.hasExploredFor(0, mesh.position.x, mesh.position.z);
    for(const entry of this.theaterScenery||[])entry.group.visible=this.game.hasExploredFor(0,entry.x,entry.y)&&(!entry.entityId||this.game.getEntity(entry.entityId)?.hp<=0);
    // 场景植被固定不动，只有建筑布局、探索或倒伏的变化需要改实例矩阵。
    const layout = knownBuildings.map(b => [b.id,b.type,b.x,b.y,b.size].join(',')).join('/');
    const changed = this.knownLayout !== layout;
    this.knownLayout = layout;
    for (const layer of this.environment) {
      const { mesh, transforms, foliage, angle } = layer;
      let dirty = false;
      if (!layer.visibility) layer.visibility = new Int8Array(transforms.length).fill(-1);
      transforms.forEach((point, index) => {
        if (!sceneryVisible.has(point)) {
          if (changed) point.cleared ||= sceneryClearance(point, knownBuildings, [], !!foliage, this.world.width);
          point.known = !point.cleared && this.game.hasExploredFor(0, point.x, point.z);
          sceneryVisible.set(point, point.known);
        }
        const known = sceneryVisible.get(point);
        if (layer.visibility[index] === Number(known)) return;
        layer.visibility[index] = Number(known);
        dirty = true;
        if (foliage) this.placeFoliage(dummy, point, foliage, angle, known);
        else { dummy.position.set(point.x, point.heightOffset ?? this.sampleGround(point.x, point.z), point.z); dummy.rotation.set(0, point.angle, point.pitch || 0); dummy.scale.set(known ? point.scale : 0, known ? point.verticalScale ?? point.scale : 0, known ? point.depthScale ?? point.scale : 0); }
        dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix);
      });
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  createOverlays() {
    this.overlayCanvas = makeCanvas(1, 1); this.overlayCanvas.className = 'world-overlay'; Object.assign(this.overlayCanvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    this.canvas.after(this.overlayCanvas); this.overlay = this.overlayCanvas.getContext('2d');
    this.selectionGeometry = this.track(new THREE.RingGeometry(.94, 1, 64)); this.selectionGeometry.rotateX(-Math.PI / 2);
    this.selectionMaterial = this.track(new THREE.MeshBasicMaterial({ color: teamVisual(0).color, transparent: true, opacity: .78, depthWrite: false })); this.placement = null;
    this.enemySelectionMaterial = this.track(new THREE.MeshBasicMaterial({ color: teamVisual(1).color, transparent: true, opacity: .85, depthWrite: false }));
  }

  resize() {
    if (this.disposed) return;
    ensureBattleCanvas(this.canvas, document);
    const rect = this.canvas.getBoundingClientRect(); if (rect.width < 1 || rect.height < 1) return;
    this.webgl.setPixelRatio(armyRenderBudget(this.quality, this.framedUnits?.size || 0, devicePixelRatio, rect,this.mobileBudget).pixelRatio*this.adaptiveRender.scale);
    this.viewport = { width: rect.width, height: rect.height }; this.webgl.setSize(rect.width, rect.height, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.webgl.getPixelRatio()); this.composer.setSize(rect.width, rect.height);
      this.ambientPass.setSize(Math.round(rect.width * .65), Math.round(rect.height * .65));
    }
    const dpr = Math.min(devicePixelRatio, 2); this.overlayCanvas.width = rect.width * dpr; this.overlayCanvas.height = rect.height * dpr; this.overlay.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.clampCamera(); this.updateCamera();
  }

  fieldTarget() {
    return this.field && this.game.getEntity(this.field.id);
  }

  startField(next = false, requested) {
    const subject = requested ?? fieldSubject(this.game,this.center,next ? this.field?.id : undefined);
    if (!canFollow(subject)) return false;
    if (!this.field) {
      this.field = {commandCenter:{...this.center}, commandZoom:this.camera.zoom, background:this.scene.background};
      this.viewCamera = this.fieldCamera;
      this.scene.background = new THREE.Color(this.game.map.future ? '#212838' : '#a2bdc6');
      this.camera.zoom = 2;
      this.cameraAzimuth = Math.PI/3;
      if (!this.fieldBackdrop) {
        this.fieldBackdrop = fieldHorizon(this.world,this.game.map,resource=>this.track(resource),this.terrainMesh?.material.userData.landscapeUniforms?.geoSkyTint);
        this.scene.add(this.fieldBackdrop);
      }
      this.fieldBackdrop.visible = true;
    }
    this.field.awaitFirstShip = false;
    this.field.id = subject.id;
    this.field.lastTime = this.game.time;
    const margin = Math.min(subject.x,subject.y,this.world.width-subject.x,this.world.height-subject.y);
    if (margin<fieldDistance(UNITS[subject.type].tags))
      this.cameraAzimuth = Math.atan2(subject.x-this.world.width/2,subject.y-this.world.height/2);
    this.updateCamera();
    this.refreshViewFoliage();
    return true;
  }

  endField() {
    if (!this.field) return;
    const {commandCenter,commandZoom,background} = this.field;
    this.field = null;
    this.fieldBackdrop.visible = false;
    this.viewCamera = this.commandCamera;
    this.scene.background = background;
    this.camera.zoom = commandZoom;
    Object.assign(this.center,commandCenter);
    this.cameraElevation = battleElevation(this.viewMode);
    this.cameraAzimuth = battleAzimuth(this.viewMode);
    this.clampCamera(); this.updateCamera(); this.refreshViewFoliage();
  }

  turnField() {
    if (!this.field) return;
    this.field.chase = false;
    this.cameraAzimuth = (this.cameraAzimuth+Math.PI/4) % (2*Math.PI);
    this.updateCamera(); this.refreshViewFoliage();
  }

  commandView() {
    return this.field ? {center:{...this.field.commandCenter},zoom:this.field.commandZoom} :
      {center:{...this.center},zoom:this.camera.zoom};
  }

  centerOn(x, y) { this.endField(); this.center.x = x; this.center.y = y; this.clampCamera(); this.updateCamera(); }

  setViewMode(mode) {
    this.endField();
    this.viewMode = mode === 'tactical' ? 'tactical' : 'immersive'; this.cameraElevation = battleElevation(this.viewMode); this.cameraAzimuth = battleAzimuth(this.viewMode);
    try { localStorage.setItem('great-powers-battle-view', this.viewMode); } catch { /* 当前视角仍会立即生效。 */ }
    this.clampCamera(); this.updateCamera();
    this.refreshViewFoliage();
  }

  refreshViewFoliage() {
    const dummy = new THREE.Object3D();
    for (const { mesh, transforms, foliage, angle } of this.environment) if (foliage) {
      transforms.forEach((p, i) => {
        this.placeFoliage(dummy, p, foliage, angle, p.known !== false); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.updateFoliageLayers();
  }

  clampCamera() {
    const extents = groundExtents(this.viewport.width, this.viewport.height, this.camera.zoom, this.cameraElevation, this.cameraAzimuth);
    const halfWidth = extents.x, halfHeight = extents.y;
    this.center.x = clamp(this.center.x, Math.min(halfWidth, this.world.width / 2), Math.max(this.world.width - halfWidth, this.world.width / 2));
    this.center.y = clamp(this.center.y, Math.min(halfHeight, this.world.height / 2)-(this.game.map.cameraNorthMargin||0), Math.max(this.world.height - halfHeight, this.world.height / 2)); this.camera.x = this.center.x - halfWidth; this.camera.y = this.center.y - halfHeight;
  }

  updateCamera() {
    const halfWidth = this.viewport.width / this.camera.zoom / 2, halfHeight = this.viewport.height / this.camera.zoom / 2;
    const subject = this.fieldTarget();
    if (this.field && canFollow(subject)) {
      this.center.x = subject.x; this.center.y = subject.y;
      const model = this.entities.get(subject.id)?.model;
      const height = (model?.visible ? model.position.y : Math.max(0,this.elevation(subject.x,subject.y))) + 7;
      const { chase, lastTime } = this.field;
      this.field.lastTime = this.game.time;
      if (chase) this.cameraAzimuth = followHeading(this.cameraAzimuth, subject.angle || 0, this.game.time - lastTime);
      const framing = subject.type === 'freightPlane' ? 1.32 : 1;
      const range = fieldDistance(UNITS[subject.type].tags)*framing*(chase ? 1.74 : 2)/this.camera.zoom;
      const clearance = subject.type === 'freightPlane' && this.game.map.snowToSea ? 66 : 0;
      const eye = fieldEye(subject.x,subject.y,height,this.cameraAzimuth,range,(x,y)=>Math.max(0,this.elevation(x,y))+clearance,chase ? .29 : .57);
      this.cameraElevation = Math.atan2(eye.y-height,range);
      this.fieldCamera.aspect = this.viewport.width/this.viewport.height;
      this.fieldCamera.position.set(eye.x,eye.y,eye.z);
      this.fieldCamera.lookAt(subject.x,height,subject.y);
    } else {
      Object.assign(this.viewCamera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
      const reach = 2075*Math.cos(this.cameraElevation);
      const targetHeight = this.game.map.snowToSea ? Math.max(0,terrainHeight(this.game,this.center.x,this.center.y)) : 0;
      this.viewCamera.position.set(this.center.x+Math.sin(this.cameraAzimuth)*reach,2075*Math.sin(this.cameraElevation)+targetHeight,this.center.y+Math.cos(this.cameraAzimuth)*reach);
      this.viewCamera.lookAt(this.center.x,targetHeight,this.center.y);
    }
    this.viewCamera.updateProjectionMatrix(); this.viewCamera.updateMatrixWorld();
    if (this.sun) {
      const radius = this.field && UNITS[subject?.type]?.tags.includes('infantry') ? 280 :
        Math.max(700, halfWidth * 1.3, halfHeight / Math.sin(this.cameraElevation) * 1.3);
      this.sun.shadow.bias = radius === 280 ? -.000035 : -.0001;
      const snappedX = Math.round(this.center.x / 4) * 4, snappedY = Math.round(this.center.y / 4) * 4;
      this.sun.position.set(snappedX - 1750, 1850, snappedY - 1050); this.sun.target.position.set(snappedX, 0, snappedY);
      Object.assign(this.sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius }); this.sun.shadow.camera.updateProjectionMatrix();
    }
    if (this.ambientPass && !this.field) {
      this.ambientPass.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(this.viewCamera.projectionMatrix);
      this.ambientPass.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(this.viewCamera.projectionMatrixInverse);
    }
  }

  setPointerRay(x, y) {
    this.raycaster.setFromCamera(new THREE.Vector2(x / this.viewport.width * 2 - 1, 1 - y / this.viewport.height * 2), this.viewCamera);
  }

  screenToWorld(x, y, flat = false) {
    this.setPointerRay(x, y);
    const ray = this.raycaster.ray;
    if (!flat) {
      const hit = intersectBattlefieldSurface(ray, (px, py) => Math.max(this.elevation(px, py), 0), this.world);
      if (hit) return hit;
    }
    const point = ray.intersectPlane(this.groundPlane, new THREE.Vector3());
    return { x: point?.x || 0, y: point?.z || 0 };
  }

  worldToScreen(x, y, height = this.elevation(x, y)) { const point = vector(x, y, height).project(this.viewCamera); if(this.field && (point.z < -1 || point.z > 1)) return {x:-1e6,y:-1e6}; return { x: (point.x + 1) * this.viewport.width / 2, y: (1 - point.y) * this.viewport.height / 2 }; }
  pickPoint(x, y) {
    const entity = this.pickEntity(x, y);
    return entity ? { x: entity.x, y: entity.y } : this.screenToWorld(x, y);
  }
  pickEntity(x, y) {
    this.setPointerRay(x, y);
    const targets = [];
    for (const entry of [...this.entities.values(), ...this.sites]) entry.model.traverseVisible(object => {
      if (object.isMesh || object.isSprite) targets.push(object);
    });
    this.raycaster.layers.enable(1);
    const hits = this.raycaster.intersectObjects(targets, false);
    let model = hits[0]?.object;
    while (model && !model.userData.entity) model = model.parent;
    const direct = model?.userData.entity || null;
    return pickBridgeShip(this, x, y, direct);
  }
  selectionCenter({ entity, model, displayTopHeight, topHeight }) {
    return this.worldToScreen(entity.x, entity.y, model.position.y + (displayTopHeight ?? topHeight) * .5);
  }

  isSelectable({ entity, model }) {
    return model.visible && entity.owner === 0 && entity.hp > 0 && !entity.embarkedIn && !FREIGHT_TYPES.includes(entity.type);
  }

  pickSelection(x, y, touch = false) {
    const direct = this.entities.get(this.pickEntity(x, y)?.id);
    if (direct && this.isSelectable(direct)) return direct.entity;
    return nearestScreenSelection(this.entities.values(), x, y, selectionTolerance(touch), entry => this.selectionCenter(entry), entry => this.isSelectable(entry));
  }

  selectScreenBox(start, end, additive) {
    const left = Math.min(start.x, end.x), right = Math.max(start.x, end.x);
    const top = Math.min(start.y, end.y), bottom = Math.max(start.y, end.y);
    const units = [], buildings = [];
    for (const entry of this.entities.values()) {
      if (!this.isSelectable(entry)) continue;
      const { x, y } = this.selectionCenter(entry);
      if (x < left || x > right || y < top || y > bottom) continue;
      (entry.entity.kind === 'unit' ? units : buildings).push(entry.entity.id);
    }
    const ids = units.length ? units : buildings.slice(0, 1);
    this.game.selected = [...new Set([...(additive ? this.game.selected : []), ...ids])];
    this.game.events.selection?.();
  }
  selectSameType(entity, additive = false) {
    const visible = [];
    for (const entry of this.entities.values()) {
      if (!entry.model.visible || entry.entity.kind !== 'unit') continue;
      const p = this.worldToScreen(entry.entity.x, entry.entity.y, entry.model.position.y + 10);
      if (p.x >= 0 && p.x <= this.viewport.width && p.y >= 0 && p.y <= this.viewport.height) visible.push(entry.entity.id);
    }
    return this.game.selectSameType(entity, visible, additive);
  }
  pan(dx, dy) { this.endField(); const delta = groundPan(dx, dy, this.camera.zoom, this.cameraElevation, this.cameraAzimuth); this.center.x += delta.x; this.center.y += delta.y; this.clampCamera(); this.updateCamera(); }
  zoomAt(factor, sx, sy) {
    if (this.field) {
      this.camera.zoom = clamp(this.camera.zoom*factor,1.15,3.6);
      this.updateCamera();return;
    }
    const before = this.screenToWorld(sx, sy); this.camera.zoom = clamp(this.camera.zoom * factor, .45, 2.4); this.updateCamera(); const after = this.screenToWorld(sx, sy); this.center.x += before.x - after.x; this.center.y += before.y - after.y; this.clampCamera(); this.updateCamera(); this.updateFoliageLayers(); }

  createEntity(entity) {
    const color = teamVisual(entity.owner,0,this.game).color, name = equipmentModel(entity.equipmentFaction || this.game.players[entity.owner].faction, entity.type, this.game.map.future);
    const appearance = frontlineEnabled(this.game) && entity.type === 'refinery' ? 'frontlineWarehouse'
      : entity.type === 'freightPlane' && name === 'airlift' ? 'freightPlane' : name;
    const model = createModel(appearance, color);
    const localResources=[];
    const harbor = entity.type === 'dock' && islandHarbor(this.game.map, entity);
    const trackLocal = resource => { localResources.push(resource); return resource; };
    let support = null;
    if (harbor?.berthCount) support = createCaiPiers(entity, harbor, trackLocal);
    else if (entity.type === 'dock' && frontlineEnabled(this.game)) support = createFrontlinePiers(this.game, entity, trackLocal);
    if (support) this.scene.add(support);
    if (entity.type === 'airfield' && !this.game.map.future) groundAirfieldPavement(model, entity, (x, y) => this.elevation(x, y), resource => localResources.push(resource), this.game.map);
    const unscaledBounds = new THREE.Box3().setFromObject(model), size = unscaledBounds.getSize(new THREE.Vector3());
    const groundClearance = Math.max(0, -unscaledBounds.min.y);
    const scale = entity.kind === 'building' ? entity.size / 7.2 : unitModelScale(entity.type, size, UNIT_SCALE[entity.type], this.game.map.future);
    let damageDetail = null;
    model.scale.setScalar(scale);
    if (!this.game.map.future && ['barracks', 'factory', 'armory'].includes(entity.type)) {
      model.scale.setScalar(1); attachCamouflageCanopy(model, resource => this.track(resource)); model.scale.setScalar(scale);
    }
    if (entity.kind === 'building') {
      model.scale.setScalar(1);
      if (!this.damageTemplates.has(name)) { damageDetail = structuralDamage(model, resource => this.track(resource)); this.damageTemplates.set(name, damageDetail.clone()); }
      else { damageDetail = this.damageTemplates.get(name).clone(); model.add(damageDetail); }
      model.scale.setScalar(scale);
    }
    model.userData.entity = entity;
    const sprite = entity.kind === 'building' && !MODEL_ONLY_BUILDINGS.has(entity.type) && !this.game.map.future ? this.attachArchitecture(model, name, color) : null;
    if (entity.kind === 'building') model.rotation.y = facilityRotation(entity, this.game.map.future);
    const entrance = entity.kind === 'building' && ['barracks', 'factory', 'armory'].includes(entity.type) ? this.createEntrance(entity, model, scale) : null;
    this.readableMaterials ||= new Map();
    const infantry = entity.kind === 'unit' && UNITS[entity.type].tags.includes('infantry');
    model.traverse(mesh => {
      if (!mesh.isMesh) return;
      const finish = material => {
        const cosmetic = entity.owner===0 && this.growthAppearance?.theme.id!=='standard' && this.growthAppearance?.theme && ['装甲钢','航空涂层'].includes(material.name);
        const domain=infantry?'personnel':entity.kind==='building'?'building':UNITS[entity.type].tags.includes('ship')?'naval':UNITS[entity.type].tags.includes('air')?'air':'land';
        const key = `${material.uuid}:${infantry}:${domain}:${cosmetic?this.growthAppearance.theme.id:'standard'}`;
        if (!this.readableMaterials.has(key)) {
          let adjusted = readableMaterial(material, infantry,domain);
          if(cosmetic){if(adjusted===material)adjusted=material.clone();adjusted.color.lerp(new THREE.Color(this.growthAppearance.theme.color),.35);}
          this.readableMaterials.set(key, adjusted === material ? material : this.track(adjusted));
        }
        return this.readableMaterials.get(key);
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(finish) : finish(mesh.material);
    });
    let airShadow = null;
    if (entity.kind === 'unit' && UNITS[entity.type].tags.includes('air')) {
      model.traverse(mesh => { if (mesh.isMesh) mesh.castShadow = false; });
      this.airShadowGeometry ||= this.track(new THREE.PlaneGeometry(1, 1));
      const shadowMaterial = new THREE.MeshBasicMaterial({ map: this.smokeTexture, color: '#0b171a', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
      airShadow = new THREE.Mesh(this.airShadowGeometry, shadowMaterial); airShadow.rotation.x = -Math.PI / 2;
      airShadow.scale.set(unitRadius(entity) * 2.3, unitRadius(entity) * 1.25, 1); this.scene.add(airShadow);
    }
    const identity = this.createIdentityMarker(entity); this.scene.add(identity);
    const ring = new THREE.Mesh(this.selectionGeometry, entity.owner === 0 ? this.selectionMaterial : this.enemySelectionMaterial); ring.visible = false; this.scene.add(model, ring);
    const exhausts = [];
    if (entity.kind === 'unit') for (const nozzle of aircraftExhaustLayout(entity.type, unscaledBounds, model.userData.jetExhausts)) {
      const exhaust = this.effectSprite('#89c7ff'); exhaust.position.set(nozzle.x, nozzle.y, nozzle.z);
      exhaust.userData.nozzleRadius = nozzle.radius; exhaust.scale.set(nozzle.radius*3, nozzle.radius*1.8, 1);
      exhaust.visible = false; model.add(exhaust); exhausts.push(exhaust);
    }
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model), topHeight = bounds.max.y;
    this.modelEffectHeights ||= new Map();
    if (entity.kind === 'unit' && !this.game.map.future) this.modelEffectHeights.set(entity.type, Math.max(2, topHeight * .65));
    const hull = UNITS[entity.type]?.tags.includes('ship') ? {
      stern: Math.max(1, -bounds.min.x), bow: Math.max(1, bounds.max.x), beam: Math.max(4, bounds.max.z - bounds.min.z)
    } : null;
    const rotors = []; model.traverse(object => { if (/^rotor_\d+_/.test(object.name)) rotors.push(object); });
    let submergedMaterials = null;
    if (entity.type === 'submarine') {
      submergedMaterials = [];
      // 潜航轮廓按敌我复用同一材质，反复补充潜艇时也只占两个名额。
      this.submarineSilhouettes ??= new Map();
      const friendly = entity.owner === 0;
      if (!this.submarineSilhouettes.has(friendly)) {
        const hidden = this.track(new THREE.MeshBasicMaterial({
          color: '#549bb9', transparent: true, opacity: friendly ? .65 : .48, depthWrite: false, depthTest: false
        }));
        this.submarineSilhouettes.set(friendly, hidden);
      }
      const hidden = this.submarineSilhouettes.get(friendly);
      model.traverse(mesh => { if (mesh.isMesh) submergedMaterials.push({ mesh, original: mesh.material, hidden }); });
    }
    rotors.sort((a, b) => Number(a.name.split('_')[1]) - Number(b.name.split('_')[1]));
    let distantPersonnel = null, lodJoints = [];
    if (['rifle', 'engineer', 'scout'].includes(name)) {
      this.personnelTemplates ||= new Map();
      const key = `${name}:${entity.owner}`;
      if (!this.personnelTemplates.has(key)) this.personnelTemplates.set(key, personnelLOD(model, value => this.track(value)));
      distantPersonnel = this.personnelTemplates.get(key).clone(true); distantPersonnel.visible = false;
      lodJoints = ['upper_body', 'weapon_pose', 'leg_left', 'leg_right', 'knee_left', 'knee_right'].map(joint => [model.getObjectByName(joint), distantPersonnel.getObjectByName(joint)]).filter(pair => pair.every(Boolean));
      model.add(distantPersonnel);
    }
    if(entity.owner===0&&entity.type==='hq'&&this.growthAppearance?.baseDecor){const geometry=this.track(new THREE.RingGeometry(4,4.22,48));geometry.rotateX(-Math.PI/2);const material=this.track(new THREE.MeshStandardMaterial({name:'阵营标识',color:'#d7b36a',roughness:.5,side:THREE.DoubleSide}));const trim=new THREE.Mesh(geometry,material);trim.position.y=.16;model.add(trim);}
    const damageMeshes = [];
    model.traverse(mesh => { if (mesh.isMesh) damageMeshes.push({ mesh, original: mesh.material }); });
    const tracks = []; model.traverse(object => { if (object.isInstancedMesh && object.name.startsWith('track_belt_')) tracks.push(object); });
    const propeller = UNITS[entity.type]?.tags.includes('ship') ? model.getObjectByName('naval_propeller') : null;
    const value = { propeller, localResources, support, model, ring, identity, entity, scale, groundClearance, airShadow, hull, sprite, entrance, exhausts, topHeight, submergedMaterials, damageDetail, damageMeshes, personnelLOD: distantPersonnel, lodJoints, damageStage: 0, heading: entity.angle, lastX: entity.x, lastY: entity.y, trackX: entity.x, trackY: entity.y, trailAt: 0, smokeAt: 0, healthEcho: entity.hp / entity.maxHp, healthAt: this.game.time, airDefenseRadar: model.getObjectByName('air_defense_radar'), weapon: model.getObjectByName('weapon'), barrel: model.getObjectByName('barrel'), upperBody: model.getObjectByName('upper_body'), weaponPose: model.getObjectByName('weapon_pose'), tracks, legs: [model.getObjectByName('leg_left'), model.getObjectByName('leg_right')].filter(Boolean), rotors, bank: 0, pitch: 0, deckModels: new Map() }; this.entities.set(entity.id, value); return value;
  }

  setDamageStage(entry, stage) {
    if (entry.damageStage === stage || entry.submergedMaterials) return;
    entry.damageStage = stage;
    const adjust = source => {
      if (!stage) return source;
      const key = `${source.uuid}:${stage}`;
      if (!this.damageMaterials.has(key)) {
        const material = damagedMaterial(source, stage); this.damageMaterials.set(key, material === source ? source : this.track(material));
      }
      return this.damageMaterials.get(key);
    };
    for (const { mesh, original } of entry.damageMeshes) mesh.material = Array.isArray(original) ? original.map(adjust) : adjust(original);
    if (entry.damageDetail) entry.damageDetail.visible = stage === 2;
  }

  addLossWreck(entry) {
    const aircraft = confirmedAircraftLoss(entry, this.game);
    if (!aircraft && !confirmedShipLoss(entry, this.game)) return;
    this.setDamageStage(entry, 2); entry.model.userData.entity = null;
    this.scene.add(entry.model);
    const decks = [...entry.deckModels.values()].map(model => ({ model, x: model.position.x, y: model.position.y, z: model.position.z }));
    this.wrecks.push({ model: entry.model, aircraft, type: entry.entity.type, owner: entry.entity.owner,
      x: entry.entity.x, y: entry.entity.y, heading: entry.entity.angle, seed: entry.entity.id, decks, start: this.game.time,
      height: new THREE.Box3().setFromObject(entry.model).getSize(new THREE.Vector3()).y, baseY: entry.model.position.y, smokeAt: 0 });
    while (this.wrecks.length > 12) this.scene.remove(this.wrecks.shift().model);
  }

  updateShipwrecks() {
    this.wrecks = this.wrecks.filter(wreck => {
      const age = this.game.time - wreck.start;
      if (wreck.aircraft) {
        const rotor = UNITS[wreck.type].tags.includes('rotorcraft') || !this.game.map.future && this.game.players[wreck.owner]?.faction === 'nato' && ['airlift','freightPlane'].includes(wreck.type), pose = aircraftCrashPose(age, wreck.baseY, wreck.heading, wreck.seed, rotor);
        const x = Math.max(18, Math.min(this.world.width - 18, wreck.x + pose.x)), y = Math.max(18, Math.min(this.world.height - 18, wreck.y + pose.y));
        const water = !!this.game.map.water && !this.game.isNavalBlocked(x, y, 0), floor = water ? 2 : this.elevation(x, y) + 2;
        wreck.model.visible = this.game.isVisibleFor(0, x, y);
        wreck.model.position.set(x, floor + pose.height, y);
        wreck.model.rotation.set(pose.pitch, -wreck.heading + pose.yaw, pose.roll);
        if (pose.complete) {
          if (wreck.model.visible) {
            this.cosmeticEffects.push({ type: 'explosion', targetType: wreck.type, surface: water ? 'water' : 'ground', x, y, owner: wreck.owner, age: 0, start: this.game.time, duration: 2, size: 58 });
            this.cosmeticEffects = this.cosmeticEffects.slice(-24);
          }
          this.scene.remove(wreck.model); return false;
        }
      } else {
        const pose = sinkingPose(age, wreck.height);
        if (pose.complete) { this.scene.remove(wreck.model); return false; }
        const sign = wreck.seed % 2 ? 1 : -1;
        wreck.model.visible = this.game.isVisibleFor(0, wreck.x, wreck.y);
        wreck.model.position.y = wreck.baseY - pose.depth;
        wreck.model.rotation.x = pose.roll * 2.6 * sign; wreck.model.rotation.z = pose.pitch * (wreck.seed % 3 ? 2.2 : -4.5);
        for (const deck of wreck.decks) { deck.model.position.z = deck.z + sign * Math.min(3, age * age * .1); deck.model.rotation.z = sign * Math.min(.6, age * .12); }
      }
      if (wreck.model.visible && age < (wreck.aircraft ? 3.1 : 4) && this.game.time >= wreck.smokeAt && this.trails.length < 120) {
        this.smokeField.emit({x:wreck.model.position.x,y:wreck.model.position.y+wreck.height*.35,z:wreck.model.position.z,size:wreck.aircraft?11:18,life:3.8,density:1.2,rise:18,start:this.game.time});wreck.smokeAt=this.game.time+.18;
      }
      return true;
    });
  }

  createIdentityMarker(entity) {
    const root = new THREE.Group(), building = entity.kind === 'building';
    const key = `${building ? '建筑' : '单位'}:${entity.owner}`;
    this.identityStyles ||= new Map();
    if (!this.identityStyles.has(key)) {
      const positions = [];
      if (building) {
        for (const x of [-1, 1]) for (const z of [-1, 1]) positions.push(x * .66, 0, z, x, 0, z, x, 0, z, x, 0, z * .66);
      } else {
        const hostile = entity.owner !== 0;
        for (let side = 0; side < (hostile ? 4 : 2); side++) {
          const angle = side * Math.PI * 2 / (hostile ? 4 : 2) + Math.PI / 4;
          for (let step = 0; step < 10; step++) {
            for (const n of [step, step + 1]) { const a = angle + n / 10 * .65; positions.push(Math.cos(a), 0, Math.sin(a)); }
          }
        }
      }
      const geometry = this.track(new THREE.BufferGeometry()); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const material = this.track(new THREE.LineBasicMaterial({ color: teamVisual(entity.owner,0,this.game).color, transparent: true, opacity: .85, depthWrite: false, toneMapped: false }));
      this.identityStyles.set(key, { geometry, material });
    }
    const { geometry, material } = this.identityStyles.get(key);
    root.add(new THREE.LineSegments(geometry, material));
    const radius = this.game.map.future ? identityRadius(entity, UNITS[entity.type]?.tags) : presentationRadius(entity.type, identityRadius(entity, UNITS[entity.type]?.tags)); root.scale.set(radius, 1, radius);
    return root;
  }

  createEntrance(building, model, scale) {
    const infantry = building.type === 'barracks', exit = productionExit(building, infantry ? 'rifle' : 'tank');
    const root = new THREE.Group(), rotation = model.rotation.y, dx = (exit.x - building.x) / scale, dz = (exit.y - building.y) / scale;
    root.scale.setScalar(1 / scale); root.position.set(Math.cos(rotation) * dx - Math.sin(rotation) * dz, 0, Math.sin(rotation) * dx + Math.cos(rotation) * dz); root.rotation.y = -exit.angle - rotation;
    const steel = this.track(new THREE.MeshStandardMaterial({ color: '#59666a', roughness: .58, metalness: .62 }));
    const concrete = this.track(new THREE.MeshStandardMaterial({ color: '#808779', roughness: .94 }));
    const stripes = this.track(new THREE.MeshStandardMaterial({ color: '#d1b15f', roughness: .76 }));
    const lampMaterial = this.track(new THREE.MeshStandardMaterial({ color: '#8cedce', emissive: '#70c3ae', emissiveIntensity: .7 }));
    const height = infantry ? 20 : 31, width = infantry ? 23 : 48;
    const piece = (w, h, d, x, y, z, material) => { const mesh = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, h, d)), material); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); return mesh; };
    piece(36, .6, width + 8, 12, .4, 0, concrete);
    for (const z of [-width / 2, width / 2]) { piece(4, height, 4, 0, height / 2, z, steel); piece(30, .7, 1.6, 15, .9, z - Math.sign(z) * 3, stripes); }
    piece(5, 4, width + 4, 0, height, 0, steel);
    const door = piece(2, height - 4, width - 5, 0, height / 2 + 1, 0, steel);
    for (let x = 7; x < 28; x += 12) piece(4, .7, 7, x, 1, width / 2 - 7, stripes);
    piece(4, 2, 5, 2, height + 3, width / 2, lampMaterial);
    model.add(root); return { root, door, lampMaterial, height };
  }

  entityAnchor(entity) {
    const entry = this.entities.get(entity.id);
    if (!entry) return this.worldToScreen(entity.x, entity.y);
    if (!entry.sprite) return this.worldToScreen(entity.x, entity.y, entry.model.position.y + (entry.displayTopHeight ?? entry.topHeight) + 9);
    const point = this.worldToScreen(entity.x, entity.y + entry.sprite.position.z * entry.scale, entry.model.position.y + entry.sprite.position.y * entry.scale);
    point.y -= entry.sprite.scale.y * entry.scale * this.camera.zoom / 2;
    return point;
  }

  getShipSoundState() {
    return this.disposed ? null : this.wakes?.sound ?? null;
  }

  updateEntities(now) {
    const ships = [];
    const dt = this.game.paused ? 0 : Math.min(.05, Math.max(0, (now - (this.lastEntityFrame ?? now)) / 1000)); this.lastEntityFrame = now;
    const entities = [...this.game.buildings, ...this.game.units];
    const active = new Set(), visibleIds = new Set(), framed = new Set(), framedUnits = [];
    const shotAims = new Map(this.game.effects.filter(effect => effect.type === 'shot').map(effect => [effect.sourceId, effect]));
    const targeted = new Set(this.game.selected.map(id => this.game.getEntity(id)).filter(entity => entity?.owner === 0).map(entity => entity.order?.targetId || entity.targetId).filter(Boolean));
    for (const entity of entities) {
      if (entity.hp <= 0) continue;
      active.add(entity.id);
      if (!this.game.canSeeEntity(0, entity)) continue;
      const unit = entity.kind === 'unit';
      const point = this.worldToScreen(entity.x, entity.y, unit && UNITS[entity.type].tags.includes('air') ? 50 : 0);
      const followed = this.field?.id === entity.id;
      if (!followed && !inDetailViewport(point, this.viewport, 320)) continue;
      visibleIds.add(entity.id);
      if (unit && (followed || inDetailViewport(point, this.viewport))) {
        framed.add(entity.id);
        framedUnits.push(entity);
      }
    }
    this.framedUnits = framed;
    const detail = armyDetailPlan(framedUnits, this.camera.zoom, this.quality, this.game.selected, this.center, this.armyDetail);
    this.armyDetail = detail;
    this.cargoDetail = landingDetailPlan(framedUnits, this.camera.zoom, this.quality, this.game.selected, this.center, this.cargoDetail);
    for (const entity of entities) {
      if (entity.hp <= 0) continue;
      const visible = visibleIds.has(entity.id);
      let cached = this.entities.get(entity.id);
      if (!visible) {
        if (cached) {
          cached.entity = entity;
          cached.track?.clear();
          cached.model.visible = cached.identity.visible = cached.ring.visible = false;
          if (cached.airShadow) cached.airShadow.visible = false;
          if (cached.support) cached.support.visible = false;
          if (cached.deliveryCanopy) cached.deliveryCanopy.visible = false;
          cached.lastX = entity.x;
          cached.lastY = entity.y;
          if (entity.embarkedIn) cached.flightHeight = undefined;
        }
        if(entity.kind==='building')this.updateFoundation(entity,false);
        continue;
      }
      // 异步素材到达后，只替换相应飞机的显示对象，不重置单位、命令或对局状态。
      if(cached&&!cached.model.userData.openAsset&&['bomber','ewPlane','navalFighter','navalStrike'].includes(entity.type)&&!this.game.map.future){
        const name=equipmentModel(entity.equipmentFaction || this.game.players[entity.owner].faction,entity.type);
        if(visualLibrary().models.get(name)?.userData.openAsset==='free-aircraft'){
          if(cached.airShadow){this.scene.remove(cached.airShadow);cached.airShadow.material.dispose();}
          cached.exhausts.forEach(sprite=>sprite.material.dispose());this.scene.remove(cached.model,cached.ring,cached.identity);
          const old=cached;cached=this.createEntity(entity);
          for(const field of ['heading','bank','pitch','healthEcho','healthAt','flightHeight'])if(old[field]!==undefined)cached[field]=old[field];
        }
      }
      const entry = cached || this.createEntity(entity);
      entry.entity = entity; entry.model.userData.entity = entity; entry.model.visible = visible;
      animateStrategicEquipment(entry,entity,this.game,dt);
      animateLandingCraft(entry,entity,this.game,dt);
      if (entry.propeller) entry.propeller.rotation.x = this.game.time * (entity.order ? 10 : 1.5);
      if (entity.kind === 'building') this.updateFoundation(entity, visible);
      const damage = damagePresentation(entity); this.setDamageStage(entry, damage.stage);
      const moving = Math.hypot(entity.x - entry.lastX, entity.y - entry.lastY) > .05;
      // 位置相同的单位复用地形高度，动画、标记、阴影共用本帧的地面基准。
      if (entry.groundX !== entity.x || entry.groundY !== entity.y) {
        entry.groundX = entity.x; entry.groundY = entity.y;
        const onLand = entity.kind === 'unit' && !UNITS[entity.type].tags.some(tag => tag === 'air' || tag === 'ship');
        entry.groundHeight = onLand ? this.sampleGround(entity.x, entity.y) : this.elevation(entity.x, entity.y);
      }
      const ground = entry.groundHeight;
      let height = ground, deckHeight;
      if (entity.kind === 'unit') {
        const tags = UNITS[entity.type].tags;
        const cruise = aircraftCruiseHeight(entity.type, tags, this.game.map.future, entry.model.userData.tandemRotors);
        const nominal = Math.max(0, ground) + cruise;
        const overRidge = entity.type === 'freightPlane' && this.game.map.snowToSea && !this.game.aircraftGrounded(entity);
        const cruiseHeight = overRidge ? cargoOverRidge(this.game.map,entity.x,entity.y,nominal) : nominal;
        const animation = unitAnimation(entry, entity, dt, this.game.time);
        if (entry.upperBody && entity.type === 'rifle') {
          const aimTarget = this.game.getEntity(entity.order?.type === 'attack' ? entity.order.targetId : entity.targetId);
          const shot = shotAims.get(entity.id);
          if (shot) { entry.shotAim = shot; entry.shotAimAt = this.game.time; }
          const shotAim = this.game.time - (entry.shotAimAt ?? -10) < .5 ? entry.shotAim : null;
          const targetTags = UNITS[aimTarget?.type || shotAim?.targetType]?.tags || [];
          const airborne = aimTarget && !this.game.aircraftGrounded(aimTarget) && !aimTarget.embarkedIn;
          const targetAltitude = aircraftCruiseHeight(aimTarget?.type || shotAim?.targetType, targetTags, this.game.map.future);
          const targetHeight = aimTarget ? this.elevation(aimTarget.x, aimTarget.y) + (airborne && targetTags.includes('air') ? targetAltitude : 3) : height;
          const visibleTarget = aimTarget && this.game.canSeeEntity(0, aimTarget);
          animation.aiming = !!(visibleTarget || shotAim);
          const aimPitch = visibleTarget
            ? weaponElevation(Math.hypot(aimTarget.x - entity.x, aimTarget.y - entity.y), targetHeight - height)
            : shotAim ? weaponElevation(Math.hypot(shotAim.toX - entity.x, shotAim.toY - entity.y), targetTags.includes('air') ? targetAltitude : 0) : 0;
          animation.aimPitch += (aimPitch - animation.aimPitch) * (1 - Math.exp(-dt * 9));
        }
        if (entry.model.userData.tandemRotors) height = this.game.aircraftGrounded(entity) ? ground+4 : cruiseHeight+Math.sin(this.game.time*2+entity.id);
        else if (tags.includes('jet')) height = this.game.aircraftGrounded(entity) ? ground + 4 : cruiseHeight * (entity.deployment ? Math.min(1, (this.game.time - entity.deployment.start) / 2.6) : 1) + Math.sin(now * .001 + entity.id) * 2;
        if (tags.includes('deck') && (entity.deckApproach || entity.deployment)) {
          const carrierId = entity.deckApproach?.carrierId ?? entity.deployment?.buildingId;
          if (this.game.getEntity(carrierId)?.type === 'carrier') {
            const scale = this.entities.get(carrierId)?.scale ?? CARRIER_MODEL_LENGTH / 24;
            deckHeight = 2 + CARRIER_DECK_HEIGHT * scale;
          }
        }
        if (entity.deckApproach) {
          const base = deckHeight ?? 15;
          const remaining = clamp((entity.deckApproach.until - this.game.time) / 2.4, 0, 1);
          height = base + (cruiseHeight - base) * remaining;
        }
        if (entity.embarkedIn) height = deckHeight ?? 15;
        else if (tags.includes('drone')) height = this.game.aircraftGrounded(entity) ? ground + 4 : cruiseHeight + Math.sin(this.game.time * 3 + entity.id) * 1.5;
        else if (tags.includes('rotorcraft')) height = this.game.aircraftGrounded(entity) ? ground+4 : cruiseHeight+Math.sin(this.game.time*2+entity.id);
        if (entity.type === 'airlift' && !moving && this.game.transportGrounded(entity)) height = ground + 6;
        if (!this.game.map.future && AIRCRAFT_LENGTHS[entity.type] && !entity.embarkedIn && (this.game.aircraftGrounded(entity) || entity.type === 'airlift' && !moving && this.game.transportGrounded(entity))) height = aircraftGroundHeight(this.game, entity, entry, ground);
        else if (tags.includes('ship')) {
          const wave=oceanWavePose(entity.x,entity.y,this.game.time,Math.max(0,-coastDistance(this.game.map,entity.x,entity.y)));
          height=2+wave.height;
          if(!tags.includes('submerged')){
            const pose=vesselMotion(wave,entry.heading,entity.angle-entry.heading,animation.speed,this.weather,
              ['carrier','containerShip','amphibious','supplyShip'].includes(entity.type));
            entry.model.rotation.x=pose.roll;entry.model.rotation.z=pose.pitch;
          }
        }
        if (entry.submergedMaterials) {
          const pose = submarinePose(this.game, entity, now); height = pose.height;
          entry.model.scale.y = entry.scale * pose.verticalScale; entry.displayTopHeight = entry.topHeight * pose.verticalScale;
          entry.submergedMaterials.forEach(({ mesh, original, hidden }) => {
            mesh.material = pose.surfaced ? original : hidden; mesh.castShadow = pose.surfaced; mesh.renderOrder = pose.surfaced ? 0 : 2;
          });
        }
        let bodyHeading = entity.angle;
        if (entry.upperBody) {
          const aimDelta = Math.atan2(Math.sin(entity.angle - animation.turret), Math.cos(entity.angle - animation.turret));
          bodyHeading = animation.turret + (animation.speed > .1 ? clamp(aimDelta, -1.05, 1.05) : 0);
        }
        const turn = Math.atan2(Math.sin(bodyHeading - entry.heading), Math.cos(bodyHeading - entry.heading));
        entry.heading += turn * (1 - Math.exp(-dt * (tags.includes('infantry') ? 18 : 9)));
        entry.model.rotation.y = -entry.heading;
        if (!tags.some(t => ['air', 'ship', 'infantry'].includes(t))) {
          const pose=vehicleSuspension(entry,{x:entity.x,z:entity.y,heading:entry.heading,speed:animation.speed,dt,ground:this.sampleGround,centerHeight:ground});
          entry.pitch=pose.pitch;entry.model.rotation.z=pose.pitch;entry.model.rotation.x=pose.roll;height+=pose.lift;
        }
        if (!this.game.map.future && tags.includes('rotorcraft') && !tags.includes('jet')) {
          entry.flightHeight ??= height;
          entry.flightHeight += (height - entry.flightHeight) * (1 - Math.exp(-dt * 5));
          height = entry.flightHeight;
        }
        if (tags.includes('jet')) {
          const flightPose = entry.model.userData.tandemRotors ? null : fixedWingHeight(this.game, entity, entry, ground, cruiseHeight, deckHeight);
          if (flightPose) {
            height = flightPose.height;
            entry.pitch += (flightPose.pitch - entry.pitch) * (1 - Math.exp(-dt * 5)); entry.model.rotation.z = entry.pitch;
          } else {
            const target=this.game.getEntity(entity.order?.targetId || entity.targetId);
            const combat=airCombatPose(entity,target,this.game.time,this.game.map.future);
            height+=combat.height;entry.pitch+=(combat.pitch-entry.pitch)*(1-Math.exp(-dt*5));entry.model.rotation.z=entry.pitch;
          }
          entry.bank += (aircraftBankTarget(entity, turn, this.game.aircraftGrounded(entity), height - (deckHeight ?? ground)) - entry.bank) * (1 - Math.exp(-dt * 5));
          entry.model.rotation.x = entry.bank;
          if (entity.deckApproach || entity.reinforcement?.cargo) entry.flightHeight = height;
          else {
            entry.flightHeight ??= height;
            entry.flightHeight += (height - entry.flightHeight) * (1 - Math.exp(-dt * 5));
          }
          if (overRidge) entry.flightHeight = Math.max(entry.flightHeight,cruiseHeight-50);
          height = entry.flightHeight;
        }
        if(entity.fuelEmergencyAt!==undefined&&!this.game.aircraftGrounded(entity)){height=Math.max(10,height*(1-Math.min(.92,(this.game.time-entity.fuelEmergencyAt)/FUEL.emergencySeconds)));entry.model.rotation.z=-.1;}
        if (entry.airDefenseRadar) entry.airDefenseRadar.rotation.y += dt * .7;
        if (entry.weapon) { entry.weapon.rotation.y = weaponMountYaw(entity.type, entry.heading, animation.turret); entry.weapon.position.x = 0; }
        if (entry.barrel) animateIdleGun(entry, animation, dt);
        if (entry.upperBody) {
          entry.upperBody.rotation.y = clamp(Math.atan2(Math.sin(entry.heading - animation.turret), Math.cos(entry.heading - animation.turret)), -1.1, 1.1);
          wetGroundMotion(animation,this.weather,entity.angle,dt);
          updatePersonnelPosture(entry, animation, entity, this.game, dt, animation.aiming);
          sampleFooting(entry, this.sampleGround, detail.near.has(entity.id) || this.field?.id === entity.id);
        }
        const detailedTracks=detail.tracks&&framed.has(entity.id);
        for (const track of entry.tracks) track.visible = detailedTracks;
        if (entry.tracks.length && detailedTracks) animateTracks(entry.tracks, animation.travel, animation.turnTravel);
        if (entry.legs.length) animateStride(entry, animation, entity.id, this.game.time);
        syncPersonnelLOD(entry, !detail.near.has(entity.id) && this.field?.id !== entity.id);
        syncOpenAssetLOD(entry, openAssetDetail(this.camera.zoom, this.quality, framed.size, this.game.selected.includes(entity.id), entry.openAssetLevel));
        if (tags.includes('drone') || entry.rotors.length) {
          const activeFlight = this.game.time >= entity.stunUntil && !this.game.aircraftGrounded(entity) && !entity.embarkedIn;
          const rotorSpeed = rotorMotion(entry, activeFlight, dt);
          entry.rotors.forEach((rotor, index) => { rotor.rotation[rotor.userData.rotationAxis||'y'] += dt * rotorSpeed * (index % 2 ? -1 : 1); });
          const smoothing = 1 - Math.exp(-dt * 7);
          entry.bank += ((activeFlight ? clamp(turn * .45, -.17, .17) : 0) - entry.bank) * smoothing;
          entry.pitch += ((moving && activeFlight ? -.09 : 0) - entry.pitch) * smoothing;
          entry.model.rotation.x = entry.bank; entry.model.rotation.z = entry.pitch;
          if (tags.includes('drone')) height += Math.sin(this.game.time * 2.3 + entity.id * .7) * .7;
        }
      } else if (entity.type === 'dock') entry.model.rotation.y = frontlineEnabled(this.game)?-this.game.frontlineHarborAngle(entity):-(islandHarbor(this.game.map,entity)?.angle ?? (entity.x > this.world.width / 2 ? Math.PI : 0));
      else if (entity.type === 'turret') entry.model.rotation.y = -entity.angle;
      if (entity.kind==='unit') animatePriorityAircraft(entry,entity,this.game,dt,height-ground);
      if(entity.type==='containerShip') {
        entry.cargoLoad??=entry.model.getObjectByName('cargo_load');
        if(entry.cargoLoad)entry.cargoLoad.visible=(entity.freight?.value??900)>0;
      }
      if(entry.support) {
        entry.support.visible=visible;
        if(visible) entry.support.userData?.updateBerths?.(this.game,now);
      }
      animateFacility(entry.model, entity, this.game);
      if (!this.game.map.future && AIRCRAFT_LENGTHS[entity.type]) {
        const cruise = aircraftCruiseHeight(entity.type, UNITS[entity.type].tags, false, entry.model.userData.tandemRotors);
        const surface = deckHeight ?? airfieldSurfaceHeight(this.game, entity, ground);
        const flightBase = UNITS[entity.type].tags.includes('deck') ? 0 : ground;
        const factor = flightScaleFactor(height - surface, entity.type, flightBase + cruise - surface);
        entry.model.scale.setScalar(entry.scale * factor); entry.displayTopHeight = entry.topHeight * factor;
        entry.flightScaleFactor = factor;
      }
      const groundFactor = groundPresentationFactor(entity, UNITS[entity.type]?.tags, this.camera.zoom, this.presentation, this.game.map.future);
      if (entity.kind === 'unit' && !UNITS[entity.type]?.tags.some(t => ['air', 'ship', 'submerged'].includes(t))) {
        entry.model.scale.setScalar(entry.scale * groundFactor);
        entry.displayTopHeight = entry.topHeight * groundFactor;
      }
      entry.groundFactor = groundFactor;
      const identitySize = this.game.map.future ? identityRadius(entity, UNITS[entity.type]?.tags) : presentationRadius(entity.type, identityRadius(entity, UNITS[entity.type]?.tags));
      entry.identity.scale.set(identitySize * groundFactor, 1, identitySize * groundFactor);
      if(entity.deliveryKind==='parachute'&&entity.deliveryUntil>this.game.time){
        const fraction=Math.max(0,Math.min(1,(entity.deliveryUntil-this.game.time)/3));height+=fraction*105;
        const infantry=UNITS[entity.type].tags.includes('infantry');
        if(!entry.deliveryCanopy){
          const style=infantry?'deliveryCanopyTemplate':'vehicleCanopyTemplate';
          this[style]??=createDeliveryCanopy(r=>this.track(r),!infantry);
          entry.deliveryCanopy=this[style].clone();this.scene.add(entry.deliveryCanopy);
        }
        const size=infantry?16:28;
        entry.deliveryCanopy.scale.setScalar(size);entry.deliveryCanopy.position.set(entity.x,height+size*1.35,entity.y);entry.deliveryCanopy.visible=visible;
      }else if(entry.deliveryCanopy){this.scene.remove(entry.deliveryCanopy);entry.deliveryCanopy=null;}
      entry.model.position.set(entity.x, height, entity.y);
      if (entry.airShadow) {
        const rotor = UNITS[entity.type].tags.includes('rotorcraft') || entry.model.userData.tandemRotors;
        const opacity = aircraftShadowOpacity(height - ground, rotor);
        entry.airShadow.visible = visible && !entity.embarkedIn && opacity > .005;
        entry.airShadow.material.opacity = opacity; entry.airShadow.position.set(entity.x, Math.max(2.2, airfieldSurfaceHeight(this.game, entity, ground) + .3), entity.y);
        entry.airShadow.rotation.z = entity.angle;
      }
      const submerged = entity.type === 'submarine' && entry.submergedMaterials?.[0]?.mesh.material === entry.submergedMaterials?.[0]?.hidden;
      entry.identity.visible = identityVisible(entity, visible, submerged);
      entry.identity.position.set(entity.x, entry.hull ? 2 : ground + 1.4, entity.y);
      if (entity.type === 'carrier') {
        const parked = entity.passengers.map(id => this.game.getEntity(id)).filter(p => p?.hp > 0);
        const display=entity.deckAircraft||parked,slots=carrierSlots(this.game.carrierAircraft(entity));
        const ids = new Set(display.map(p => p.id));
        for (const [id, plane] of entry.deckModels) if (!ids.has(id)) { entry.model.remove(plane); entry.deckModels.delete(id); }
        display.forEach((plane, i) => {
          let mesh = entry.deckModels.get(plane.id);
          const parkedName=`parked_${equipmentModel(this.game.players[entity.owner].faction,plane.type,this.game.map.future)}`;
          const hasOpenTemplate=visualLibrary().models.has(parkedName);
          const key=`${entity.owner}:${plane.type}:${hasOpenTemplate}`;
          if(mesh&&mesh.userData.deckTemplateKey!==key){entry.model.remove(mesh);entry.deckModels.delete(plane.id);mesh=null;}
          if (!mesh) {
            if(!this.deckTemplates.has(key)){
              const template=hasOpenTemplate?createModel(parkedName,teamVisual(entity.owner,0,this.game).color):createCarrierParkedAircraft(plane.type,teamVisual(entity.owner,0,this.game).color),resources=new Set();
              template.traverse(m=>{if(m.isMesh){resources.add(m.geometry);resources.add(m.material);}});resources.forEach(r=>this.track(r));this.deckTemplates.set(key,template);
            }
            mesh = this.deckTemplates.get(key).clone(true);
            mesh.userData.deckTemplateKey=key;
            entry.model.add(mesh); entry.deckModels.set(plane.id, mesh);
          }
          const pose = carrierDeckPose(plane.carrierSlot??slots.get(plane.id)??i, plane.deckTaxi);
          mesh.position.set(pose.x, CARRIER_DECK_HEIGHT, pose.z);
          mesh.rotation.y = pose.yaw;
        });
      }
      if(entity.type==='landing'&&entity.owner===0){
        const passengers=(entity.passengers||[]).map(id=>this.game.getEntity(id)).filter(u=>u?.hp>0&&u.embarkedIn===entity.id),ids=new Set(passengers.map(u=>u.id));
        for(const[id,model]of entry.deckModels)if(!ids.has(id)){entry.model.remove(model);entry.deckModels.delete(id);}
        const detailed=this.cargoDetail.has(entity.id);
        if(detailed)for(const item of landingCargoLayout(passengers)){
          const {unit}=item;let cargo=entry.deckModels.get(unit.id);
          if(!cargo){
            cargo=createModel(equipmentModel(this.game.players[entity.owner].faction,unit.type),teamVisual(entity.owner,0,this.game).color);
            if(UNITS[unit.type].tags.includes('infantry')){
              this.personnelTemplates||=new Map();const key=`cargo:${unit.type}:${entity.owner}`;
              if(!this.personnelTemplates.has(key))this.personnelTemplates.set(key,personnelLOD(cargo,value=>this.track(value)));
              cargo=this.personnelTemplates.get(key).clone(true);
            }
            entry.model.add(cargo);entry.deckModels.set(unit.id,cargo);
          }
          cargo.scale.setScalar(item.scale);cargo.position.set(item.x,item.y,item.z);cargo.visible=true;
        }
        if(!detailed)for(const cargo of entry.deckModels.values())cargo.visible=false;
      }
      if (entry.entrance) {
        const age = this.game.time - ((entity.exitUntil || -10) - 2.6), open = entity.exitUntil > this.game.time ? Math.min(1, age / .3) : Math.max(0, 1 - (this.game.time - (entity.exitUntil || -10)) / .45);
        entry.entrance.door.scale.y = Math.max(.03, 1 - open); entry.entrance.door.position.y = entry.entrance.height - 2 - (entry.entrance.height - 4) * (1 - open) / 2;
        entry.entrance.lampMaterial.emissiveIntensity = entity.active ? .9 + Math.sin(now * .005) * .4 : .4;
      }
      if (entry.hull && this.ocean) {
        if (submerged || entity.embarkedIn || entity.stowed) entry.track?.clear();
        else queueShip(ships, entry, UNITS[entity.type].speed, this.field?.id === entity.id, this.game.time);
      } else if (entity.kind === 'unit' && moving && this.game.time >= entry.trailAt && this.trails.length < 100 &&
          !UNITS[entity.type].tags.some(t => ['air', 'infantry', 'ship', 'submerged'].includes(t))) {
        this.smokeField.emit({x:entity.x-Math.cos(entity.angle)*16,y:height+2,z:entity.y-Math.sin(entity.angle)*16,size:7,life:1.6-(this.weather?.rain||0),density:.2,rise:2,wind:.6+(this.weather?.wind||0),color:this.weather?.rain>.28?[.36,.42,.44]:this.game.map.climate==='cold'||this.weather?.snowfall>.21?[.68,.75,.78]:[.43,.35,.24],start:this.game.time});
        entry.trailAt = this.game.time + .22;
      }
      if (entity.kind === 'unit') this.updateTerrainContact(entry, visible);
      if (entity.kind === 'unit' && visible && moving && !UNITS[entity.type].tags.some(tag => ['air', 'ship', 'infantry'].includes(tag)) && Math.hypot(entity.x - entry.trackX, entity.y - entry.trackY) >= 13) {
        this.leaveTracks(entry); entry.trackX = entity.x; entry.trackY = entity.y;
      }
      if (visible && damage.smoke && this.game.time >= entry.smokeAt && this.trails.length < 120) {
        const smokeHeight=height+(entry.displayTopHeight??entry.topHeight)+2;
        this.smokeField.emit({x:entity.x,y:smokeHeight,z:entity.y,size:damage.smokeSize*.55,life:damage.fire?3.8:2.7,density:damage.fire?1.4:.7,rise:damage.fire?17:10,source:entity,start:this.game.time});
        if (damage.fire && this.trails.length < 120) {
          const fire = this.effectSprite('#ffae61'); fire.position.set(entity.x,smokeHeight,entity.y); this.scene.add(fire);
          this.trails.push({ sprite: fire, baseY: fire.position.y, start: this.game.time, damageFire: true, sourceEntity: entity, damageSize: damage.smokeSize * .5 });
        }
        entry.smokeAt = this.game.time + damage.interval;
      }
      entry.lastX = entity.x; entry.lastY = entity.y;
      if (entry.exhausts.length) {
        const exhaustState = aircraftExhaustState(entity, this.game.aircraftGrounded(entity), this.game.time);
        for (const exhaust of entry.exhausts) {
          exhaust.visible = visible && exhaustState.visible;
          exhaust.material.opacity = exhaustState.opacity * (.9 + Math.sin(now*.025+entity.id)*.1);
          exhaust.scale.x = exhaust.userData.nozzleRadius * 3 * exhaustState.length;
        }
      }
      entry.ring.visible = visible && (this.game.selected.includes(entity.id) || entity.owner !== 0 && (this.hoveredId === entity.id || targeted.has(entity.id))); entry.ring.position.set(entity.x, ground + .65, entity.y);
      if (UNITS[entity.type]?.tags.includes('ship')) entry.ring.position.y = 3;
      const radius = entity.kind === 'building' ? entity.size * .65 : this.game.map.future ? unitRadius(entity) + 4 : presentationRadius(entity.type, unitRadius(entity) + 4); entry.ring.scale.set(radius * groundFactor, 1, radius * groundFactor);
    }
    for (const [id, entry] of this.entities) if (!active.has(id)) {
      if (entry.airShadow) { this.scene.remove(entry.airShadow); entry.airShadow.material.dispose(); }
      entry.exhausts.forEach(sprite => sprite.material.dispose()); this.scene.remove(entry.model, entry.ring, entry.identity); this.removeFoundation(id); this.addLossWreck(entry);if(entry.support)this.scene.remove(entry.support);if(entry.deliveryCanopy)this.scene.remove(entry.deliveryCanopy);entry.localResources?.forEach(r=>r.dispose());this.entities.delete(id);
    }
    if (ships.length && !this.wakes) this.wakes = new WakeSurface(this);
    this.wakes?.update(this, ships);
    this.updateShipwrecks();
    this.updateSiteOwners();
    for (const { ore, model } of this.ores) { model.visible = ore.amount > 0 && this.game.hasExploredFor(0, ore.x, ore.y); model.scale.setScalar(22 * (.55 + .45 * ore.amount / ore.max)); }
  }

  createTracks() {
    const geometry = this.track(new THREE.PlaneGeometry(1, 1)); geometry.rotateX(-Math.PI / 2);
    const stamp = makeCanvas(32, 128), ctx = stamp.getContext('2d');
    ctx.fillStyle = '#fff'; for (let y = 0; y < 128; y += 8) ctx.fillRect(2, y, 28, 4);
    ctx.globalCompositeOperation = 'destination-in'; const fade = ctx.createLinearGradient(0, 0, 32, 0); fade.addColorStop(0, 'transparent'); fade.addColorStop(.2, '#fff'); fade.addColorStop(.8, '#fff'); fade.addColorStop(1, 'transparent'); ctx.fillStyle = fade; ctx.fillRect(0, 0, 32, 128);
    const texture = this.track(new THREE.CanvasTexture(stamp));
    const material = this.track(new THREE.MeshBasicMaterial({ map: texture, color: '#31362d', transparent: true, opacity: .16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    this.trackMesh = new THREE.InstancedMesh(geometry, material, 600); this.trackMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.trackMesh.frustumCulled = false; this.trackMesh.count = 0;
    this.trackMarks = []; this.trackCursor = 0; this.scene.add(this.trackMesh); this.trackDummy = new THREE.Object3D();
    if (this.game.map.future) return;
    const sole=makeCanvas(32,64), brush=sole.getContext('2d');
    brush.fillStyle='#bcbcbc';
    brush.beginPath(); brush.ellipse(16,18,10,15,0,0,TAU); brush.ellipse(16,47,7,10,0,0,TAU); brush.fill();
    brush.fillStyle='#fff';
    for(let y=10;y<26;y+=5)brush.fillRect(9,y,14,2);
    brush.fillRect(11,47,10,4);
    const print=this.track(new THREE.MeshBasicMaterial({map:this.track(new THREE.CanvasTexture(sole)),color:'#344d5d',opacity:.42,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    this.footMesh=new THREE.InstancedMesh(geometry,print,640);this.footMesh.name='雪地脚印';
    this.footMesh.frustumCulled=false;this.footMesh.count=0;this.footMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.footMarks=[];this.footCursor=0;this.scene.add(this.footMesh);
  }

  updateTerrainContact(entry, visible) {
    const u=entry.entity, tags=UNITS[u.type].tags;
    if (!visible || u.embarkedIn || u.deliveryUntil>this.game.time || u.hp<=0 || tags.includes('air') || tags.includes('ship')) {
      entry.terrainPosition=null;entry.stepRemainder=0;return;
    }
    const end={x:u.x,y:u.y,time:this.game.time};
    if (this.footMesh && tags.includes('infantry')) {
      for (const mark of trailSamples(entry,end,8)) {
        const map=this.game.map;
        if(map.snowToSea&&snowBridge(map,mark.x,mark.y))continue;
        const surface=map.snowToSea?snowSurface(map,mark.x,mark.y):null;
        const snow=surface?surface.snow>.5:map.climate==='cold';
        const weather=localWeather(map,mark.x,mark.y,this.game.time,surface);
        if(!snow&&weather.rain<.42)continue;
        mark.life=snow?31-11*weather.snowfall:11-5*weather.rain;
        this.footMarks[this.footCursor]=mark;this.footCursor=(this.footCursor+1)%this.footMesh.instanceMatrix.count;
      }
    } else if (['tank','elite'].includes(u.type)) {
      const start=entry.terrainPosition;
      entry.terrainPosition=end;
      if (!start || end.time-start.time>.6) return;
      for (const point of this.treeContacts.cross(start,end,12,this.game.time,(x,y)=>this.game.isVisibleFor(0,x,y))) this.fallingTrees.add(point);
    }
  }

  updateFallingTrees() {
    if (!this.fallingTrees.size) return;
    for (const point of this.fallingTrees) {
      for (const {layer,index} of point.instances || []) {
        this.placeFoliage(this.trackDummy, point, layer.foliage, layer.angle, point.known!==false);
        this.trackDummy.updateMatrix();layer.mesh.setMatrixAt(index,this.trackDummy.matrix);layer.mesh.instanceMatrix.needsUpdate=true;
      }
      if (this.game.time-point.fallenAt>=.55) this.fallingTrees.delete(point);
    }
  }

  leaveTracks({ entity, heading }) {
    for (const side of [-1, 1]) {
      const mark = { x: entity.x - Math.sin(heading) * side * 17, y: entity.y + Math.cos(heading) * side * 17, angle: heading, start: this.game.time, width: entity.type === 'harvester' ? 3 : 5 };
      this.trackMarks[this.trackCursor] = mark; this.trackCursor = (this.trackCursor + 1) % 600;
    }
  }

  updateTracks() {
    let count = 0;
    for (const mark of this.trackMarks) {
      const age = this.game.time - mark.start;
      if (age > 24 || !this.game.isVisibleFor(0, mark.x, mark.y)) continue;
      const dummy = this.trackDummy; dummy.position.set(mark.x, this.elevation(mark.x, mark.y) + .18, mark.y); dummy.rotation.y = Math.PI / 2 - mark.angle;
      dummy.scale.set(mark.width * Math.min(1, (24 - age) / 6), 1, 15); dummy.updateMatrix(); this.trackMesh.setMatrixAt(count++, dummy.matrix);
    }
    this.trackMesh.count = count; this.trackMesh.instanceMatrix.needsUpdate = true;
    this.updateFallingTrees();
    if (!this.footMesh) return;
    let prints=0;
    for (const mark of this.footMarks) {
      const age=this.game.time-mark.start;
      if(age>mark.life||!this.game.isVisibleFor(0,mark.x,mark.y))continue;
      const dummy=this.trackDummy, height=this.elevation(mark.x,mark.y);
      dummy.position.set(mark.x,height+.26,mark.y);
      dummy.rotation.set(0,Math.PI/2-mark.heading,0);
      const fade=Math.min(1,(mark.life-age)/Math.min(8,mark.life*.55));
      dummy.scale.set(4.8*fade,1,8.4*fade);dummy.updateMatrix();
      this.footMesh.setMatrixAt(prints++,dummy.matrix);
    }
    this.footMesh.count=prints;this.footMesh.instanceMatrix.needsUpdate=true;
  }

  effectSprite(color, smoke = false) {
    const sprite = this.trailPool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    const material = sprite.material, map = smoke ? this.smokeTexture : this.fireTexture;
    if (material.map !== map) { material.map = map; material.needsUpdate = true; }
    material.color.set(color); material.opacity = 1; material.rotation = 0;
    material.blending = smoke ? THREE.NormalBlending : THREE.AdditiveBlending;
    sprite.visible = true; sprite.renderOrder = 3; sprite.position.set(0,0,0); sprite.scale.set(1,1,1); return sprite;
  }

  releaseTrail(sprite) {
    this.scene.remove(sprite);
    // 仅回收烟迹 Sprite；水面网格和爆炸组仍按各自生命周期释放。
    if (sprite.isSprite && this.trailPool.length < 120) this.trailPool.push(sprite);
    else sprite.material.dispose();
  }

  effectHeight(type, x, y) {
    const tags = UNITS[type]?.tags || [];
    if (tags.includes('air')) return Math.max(0, this.elevation(x, y)) + aircraftCruiseHeight(type, tags, this.game.map.future) + 3;
    return this.elevation(x, y) + (BUILDINGS[type] ? 28 : !this.game.map.future && this.modelEffectHeights?.has(type) ? this.modelEffectHeights.get(type) : type === 'tank' ? 21.3 : tags.includes('infantry') ? 15.5 : 18);
  }

  releaseEffect(group) {
    group.traverse(item => {
      // Sprite 四边形由 Three 全局共享，碎片实例则需要单独回收矩阵缓冲。
      if (item.isInstancedMesh) item.dispose();
      if (!item.isSprite && item.geometry && item.geometry !== this.selectionGeometry) item.geometry.dispose();
      item.material?.dispose();
    });
  }

  updateEffects() {
    this.trails = this.trails.filter(trail => {
      const age = this.game.time - trail.start;
      const lifetime = trail.damageFire ? .5 : trail.missile ? .95 : 1.6;
      if (age > lifetime || trail.sourceEntity && !damagePresentation(trail.sourceEntity).smoke) { this.releaseTrail(trail.sprite); return false; }
      const size = trail.damageSize ? trail.damageSize * (1 + age * .65) : trail.explosionSize ? trail.explosionSize * (.6 + Math.max(0, age) * 1.2) : trail.muzzle ? 7 + age * 9 : trail.ship ? 25 + age * 13 : trail.missile ? 14 + age * 14 : 13 + age * 12;
      trail.sprite.scale.set(size, trail.ship ? 8 + age * 4 : size, 1); trail.sprite.material.opacity = Math.max(0, 1 - Math.max(0, age) / lifetime) * (trail.torpedo ? .42 : trail.damage ? .65 : trail.muzzle ? .2 : trail.ship ? .34 : trail.missile ? .38 : .15);
      if (trail.damageFire) trail.sprite.material.opacity = Math.max(0, 1 - age / lifetime) * .8;
      if (!trail.ship) trail.sprite.position.y = trail.baseY + age * (trail.damage ? 13 : 3);
      trail.sprite.visible = this.game.isVisibleFor(0, trail.sprite.position.x, trail.sprite.position.z); return true;
    });
    this.cosmeticEffects = this.cosmeticEffects.filter(e => { e.age = this.game.time - e.start; return e.age < e.duration; });
    const allEffects = [...this.game.effects, ...this.cosmeticEffects];
    const current = new Set(allEffects);
    for (const effect of allEffects) {
      if (effect.type === 'sound') continue;
      const source = effect.type === 'sonar' ? this.game.getEntity(effect.sourceId) : null;
      const visible = effect.type==='nuclearBlast'||this.game.isVisibleFor(0, effect.x, effect.y) && (effect.type !== 'sonar' || effect.owner === 0 || source && this.game.canSeeEntity(0, source));
      if (this.effects.has(effect)) this.effects.get(effect).visible = !!visible;
      if (!visible) continue;
      const t = effect.age / effect.duration; let group = this.effects.get(effect);
      if (!group) {
        // 装饰特效有全局上限，额外保留摧毁事件名额；不改变模拟中的命中与伤害。
        const budget = this.viewport.width < 1000 || (this.framedUnits?.size || 0) > 80 ? 40 : 72;
        if (['shot', 'hit', 'explosion'].includes(effect.type) && this.effects.size >= budget + (effect.destroyed ? 12 : 0)) continue;
        group = new THREE.Group(); group.renderOrder = 3;
        if (effect.type==='nuclearBlast') {
          createDeterrenceBlast(group);
          if (!this.game.map.water || this.game.isNavalBlocked(effect.x,effect.y,0)) {
            this.scorchMarks[this.scorchCursor] = { x: effect.x, y: effect.y, size: Math.min(380, effect.size * 1.1), angle: 0, start: this.game.time };
            this.scorchCursor = (this.scorchCursor + 1) % 80;
          }
        }
        else if (effect.type === 'shot') this.createWeaponEffect(effect, group);
        else if (['hit', 'explosion'].includes(effect.type)) this.createImpactEffect(effect, group);
        else if (effect.type === 'subLaunch') {
          for (let i = 0; i < 2; i++) group.add(new THREE.Mesh(this.selectionGeometry, new THREE.MeshBasicMaterial({ color:'#cce7e7', transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide })));
          for (let i = 0; i < 4; i++) group.add(this.effectSprite('#d5eef2', true));
        }
        else if (effect.type === 'supplyDrop') {
          const crate = new THREE.Mesh(new THREE.BoxGeometry(14, 11, 12), new THREE.MeshStandardMaterial({ color: '#69756a', roughness: .75, metalness: .25 })); crate.castShadow = true; group.add(crate);
          const canopy = new THREE.Mesh(new THREE.SphereGeometry(15, 20, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d4ded6', roughness: .85, side: THREE.DoubleSide })); canopy.position.y = 27; group.add(canopy);
          for (const [x, z] of [[-10,-10],[-10,10],[10,-10],[10,10]]) group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 27, z), new THREE.Vector3(x * .45, 6, z * .45)]), new THREE.LineBasicMaterial({ color: '#ccd7cf' })));
        }
        else if (['order', 'build', 'capture', 'ability', 'jam', 'sonar'].includes(effect.type)) group.add(new THREE.Mesh(this.selectionGeometry, new THREE.MeshBasicMaterial({ color: effect.type === 'jam' ? '#c2a4ff' : effect.type === 'sonar' ? '#83ccd9' : effect.owner === 1 ? '#fb7968' : '#8cdff0', transparent: true, depthWrite: false })));
        group.position.set(effect.x, group.userData.impactHeight ?? effect.height ?? (effect.surface === 'ground' ? this.elevation(effect.x,effect.y) + 8 : effect.surface === 'water' ? 4 : this.elevation(effect.x,effect.y)+2), effect.y); this.scene.add(group); this.effects.set(effect, group);
        if (effect.type === 'sonar') group.position.y = 3;
      }
      if (effect.type==='nuclearBlast')animateDeterrenceBlast(effect,group);
      else if (effect.type === 'shot') this.animateWeaponEffect(effect, group);
      else if (['hit', 'explosion'].includes(effect.type)) this.animateImpactEffect(effect, group);
      else if (effect.type === 'subLaunch') {
        for (let i = 0; i < 2; i++) { const ring = group.children[i], a = Math.max(0,t-i*.13), r = 10+a*55;
          ring.scale.set(r,1,r); ring.position.y=i*.15; ring.material.opacity=Math.max(0,1-a)*.45;
        }
        for (let i = 0; i < 4; i++) { const plume=group.children[i+2], a=i*Math.PI/2, height=Math.sin(Math.min(1,t*1.3)*Math.PI)*32;
          plume.position.set(Math.cos(a)*t*10,height*(.65+i*.1),Math.sin(a)*t*10);
          plume.scale.set(13+t*22,18+height*.7,1);plume.material.opacity=Math.sin(t*Math.PI)*.6;
        }
      }
      else if (effect.type === 'supplyDrop') {
        group.position.y = 7 + (1 - t) * 80; group.rotation.y = Math.sin(t * 4) * .15;
        group.children.forEach(mesh => { mesh.material.transparent = true; mesh.material.opacity = t > .8 ? (1 - t) * 5 : 1; });
      } else if (group.children[0]) { const pulse = ['jam', 'sonar'].includes(effect.type), radius = pulse ? effect.size * t : effect.type === 'ability' ? 245 * Math.min(1, t * 2) : 10 + t * 24; group.children[0].scale.set(radius, 1, radius); group.children[0].material.opacity = (1 - t) * (pulse ? .3 : 1); }
    }
    for (const [effect, group] of this.effects) if (!current.has(effect)) { this.releaseEffect(group); this.scene.remove(group); this.effects.delete(effect); }
    this.updateCombatAtmosphere();
    this.smokeField?.update(this.game.time,{visible:(x,z)=>this.game.isVisibleFor(0,x,z),sourceAlive:source=>damagePresentation(source).smoke&&this.game.canSeeEntity(0,source),high:this.quality==='high'&&this.adaptiveRender.scale>.8});
  }

  updateProjectileModels(now) {
    const active = new Set();
    for (const p of this.game.projectiles) {
      if (p.queued) continue;
      if (p.finished) continue;
      active.add(p.id);
      let model = this.projectileModels.get(p.id);
      const fresh = !model;
      if (fresh) {
        const color = teamVisual(p.owner,0,this.game).color;
        if (['wing', 'loitering'].includes(p.kind)) {
          model = createModel(p.kind === 'wing' ? 'strike' : 'drone', color);
          model.scale.setScalar(p.kind === 'wing' ? 6 : 3);
        } else {
          if (!this.munitionTemplates.has(p.kind)) {
            const template = new THREE.Group();
            const material = this.track(new THREE.MeshStandardMaterial({ color: p.kind === 'torpedo' ? '#58676b' : '#d2d9d7', metalness: .65, roughness: .42 }));
            const geometry = this.track(new THREE.CapsuleGeometry(1.1, 11, 4, 12)), finGeometry = this.track(new THREE.BoxGeometry(3, 4, .35));
            const body = new THREE.Mesh(geometry, material); body.rotation.z = -Math.PI / 2; template.add(body);
            for (const angle of [0, Math.PI / 2]) { const fin = new THREE.Mesh(finGeometry, material); fin.position.x = -4; fin.rotation.x = angle; template.add(fin); }
            this.munitionTemplates.set(p.kind, template);
          }
          model = this.munitionTemplates.get(p.kind).clone();
          if (p.kind === 'nuclear') {
            const warhead = new THREE.Mesh(this.track(new THREE.CapsuleGeometry(1.7, 5, 4, 12)), this.track(new THREE.MeshStandardMaterial({ color: '#c9d0ce', roughness: .6, metalness: .35 })));
            warhead.rotation.z = -Math.PI / 2; warhead.name = 'strategic-warhead'; warhead.visible = false; model.add(warhead); model.userData.warhead = warhead;
          }
        }
        const plume = this.effectSprite(p.kind === 'torpedo' ? '#bbebee' : '#ffb578'); plume.position.set(p.kind === 'wing' ? -4.8 : -7, .4, 0); plume.scale.set(p.kind === 'wing' ? 2.5 : 12, p.kind === 'wing' ? .6 : 3, 1); model.add(plume);
        if (['bomb', 'torpedo'].includes(p.kind)) plume.visible = false;
        this.scene.add(model); this.projectileModels.set(p.id, model);
      }
      model.visible = p.kind==='nuclear'||p.owner === 0 || this.game.isVisibleFor(0, p.x, p.y);
      const scale = projectileDisplayScale(p.kind, this.camera.zoom, this.field);
      if (scale) model.scale.setScalar(scale);
      // 只在首次看见起始帧时产生焰光。切换视野或读档到飞行中段不补播。
      if (fresh && model.visible && p.age <= (this.game.online ? .21 : .16) && ['nuclear','ballistic','rocket','missile'].includes(p.kind)) {
        const x = p.startX, y = p.startY;
        if (this.game.isVisibleFor(0, x, y)) {
          const heavy = scale > 3;
          const height = Math.max(this.elevation(x, y) + 8, p.sourceHeight || 20);
          const time = this.game.time - p.age;
          const water = p.flightRole === 'sub-launched';
          this.surgeField.emit(x, y, water ? 4 : height, heavy ? 49 : 19, (this.game.fxTime ?? this.game.time) - p.age, water ? 'water' : 'launch');
          if (!water) {
            this.combatFlash(x, y, height, '#ffb76f', heavy ? 14500 : 3600, heavy ? .2 : .12);
            this.smokeField.emit({ x, y:height, z:y, size:heavy ? 23 : 10, density:.62, life:heavy ? 2.5 : 1.15, start:time, rise:8, spread:12 });
          }
        }
      }
      if (p.kind === 'nuclear' && model.userData.warhead) {
        const terminal = p.age / DETERRENCE.flight >= .6;
        for (const child of model.children) child.visible = child === model.userData.warhead ? terminal : !terminal;
      }
      const pose = projectileFlightPose(p), height = pose.height + (p.kind === 'wing' ? Math.sin(now * .004 + p.id) * 2 : 0);
      model.position.set(p.x, height, p.y); model.rotation.y = -p.angle; model.rotation.z = pose.pitch;
      if (model.visible && p.kind === 'torpedo' && this.game.time >= (p.trailAt || 0) && this.trails.length < 100) {
        this.waterTrailGeometry ||= this.track(new THREE.PlaneGeometry(1, 1));
        const material = new THREE.MeshBasicMaterial({ map: this.smokeTexture, color: '#d4e9e9', transparent: true, opacity: .45, depthWrite: false });
        const sprite = new THREE.Mesh(this.waterTrailGeometry, material); sprite.rotation.x = -Math.PI / 2; sprite.rotation.z = -p.angle;
        sprite.position.set(p.x, 2.4, p.y); sprite.scale.set(25, 8, 1);
        this.scene.add(sprite); this.trails.push({ sprite, baseY: 2.4, start: this.game.time, ship: true, torpedo: true }); p.trailAt = this.game.time + .08;
      }
      if(['nuclear','ballistic','rocket','missile'].includes(p.kind))this.ballisticTrails.sample(p.id,{x:p.x,y:height,z:p.y},this.game.time,{visible:model.visible,heavy:['nuclear','ballistic'].includes(p.kind)});
    }
    this.surgeField.update(this.game.fxTime ?? this.game.time, (x,y) => this.game.isVisibleFor(0,x,y),
      this.mobileBudget || this.adaptiveRender.scale < .8 || this.effects.size > 32);
    this.ballisticTrails.update(this.game.time,{active,visible:(x,z)=>this.game.isVisibleFor(0,x,z)});
    for (const [id, model] of this.projectileModels) if (!active.has(id)) { model.children.at(-1)?.material?.dispose(); this.scene.remove(model); this.projectileModels.delete(id); }
  }

  drawOverlay() {
    if(this.terrainMesh?.material.userData.landscapeUniforms?.geoTime)this.terrainMesh.material.userData.landscapeUniforms.geoTime.value=this.game.time;
    const ctx = this.overlay; ctx.clearRect(0, 0, this.viewport.width, this.viewport.height);
    this.bridgeShips = bridgeShipMarkers(this);
    drawFront(this,ctx);
    if (weatherState(this.game.map, this.game.time).phase === 'storm') {
      ctx.strokeStyle = '#a5d1e526'; ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) { const x = hash(i, 7) * this.viewport.width, y = (hash(i, 9) * this.viewport.height + this.game.time * 45) % this.viewport.height; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y - 8); ctx.stroke(); }
    }
    // 追随视角只叠加天气，避免远处的地标和血条穿过山体。退出追随后恢复指挥标记。
    if (this.field?.chase) return;
    const selected = new Set(this.game.selected), bars = [], viewportRect = this.canvas.getBoundingClientRect();
    this.drawOrderRoutes();
    if(isLifeline(this.game)&&this.freightRoutesVisible!==false){
      const c=this.game.logistics[0].seaControl,home=this.game.freightDestination(0,true);
      if(home)for(const lane of Object.keys(FREIGHT_LANES)){
        const points=[this.game.freightEntry(0,true),...freightLanePoints(lane,home,this.game.map),islandHarbor(this.game.map,home)?.approach || this.game.navalGoal(home.x,home.y,100)];
        ctx.save();ctx.strokeStyle=lane===c.lane?'#83d9d1aa':'#e2bb7666';ctx.lineWidth=lane===c.lane?2:1;ctx.setLineDash([8,9]);ctx.beginPath();
        points.forEach((v,i)=>{const p=this.worldToScreen(v.x,v.y,4);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.stroke();ctx.restore();
      }
    }
    const zone=(x,y,radius,color)=>{ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color+'14';ctx.lineWidth=2;ctx.setLineDash([9,7]);ctx.beginPath();for(let i=0;i<=72;i++){const a=i/72*TAU,p=this.worldToScreen(x+Math.cos(a)*radius,y+Math.sin(a)*radius,3);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();};
    for(const w of this.game.nuclearWarnings()) {zone(w.x,w.y,DETERRENCE.radius,'#ffc785');const p=this.worldToScreen(w.x,w.y,8);ctx.save();ctx.font='600 13px "Noto Sans SC",sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#111b21';const label=`核威慑落区 · ${Math.ceil(w.remaining)} 秒`;ctx.strokeText(label,p.x,p.y);ctx.fillStyle='#ffd49e';ctx.fillText(label,p.x,p.y);ctx.restore();}
    if(this.game.pendingNuclear&&this.pointer)zone(this.pointer.x,this.pointer.y,DETERRENCE.radius,'#ffc785');
    for(const u of this.game.activeUnits(0).filter(u=>selected.has(u.id)&&['abm','counterIntel','supply'].includes(u.type)))zone(u.x,u.y,UNITS[u.type].range,u.type==='supply'?'#7fd9a4':u.type==='abm'?'#82d5ee':this.game.counterIntelState(u)==='ready'?'#d0bbef':'#879393');
    if (selected.size === 1) {
      const u = this.game.getEntity([...selected][0]);
      if (u?.owner === 0 && supportsCombatStance(u) && combatStance(u) === 'guard' && u.type !== 'abm') zone(u.x,u.y,UNITS[u.type].range,'#b1d7ab');
    }
    const obstacles = [...this.canvas.parentElement.querySelectorAll('.battle-hud, .command-toolbar, .camera-tools, .building-info:not([hidden]), .compact-radar:not([hidden]), .attack-alert:not([hidden]), .nuclear-alert:not([hidden]), .toast')].map(element => {
      const rect = element.getBoundingClientRect(); return { x: rect.x - viewportRect.x, y: rect.y - viewportRect.y, width: rect.width, height: rect.height };
    });
    for (const entry of this.entities.values()) {
      const { entity, model, scale, sprite } = entry, ratio = clamp(entity.hp / entity.maxHp, 0, 1), hovered = this.hoveredId === entity.id, isSelected = selected.has(entity.id);
      const elapsed = Math.max(0, this.game.time - entry.healthAt); entry.healthAt = this.game.time;
      entry.healthEcho = Math.max(ratio, entry.healthEcho - elapsed * .24);
      const carrierLabel = entity.type === 'carrier' && entity.owner === 0 && model.visible ? carrierAirGroupLabel(this.game, entity) : '';
      if (!showHealthBar(entity, model.visible, isSelected, hovered, this.game.time - (entity.lastDamageAt ?? -100) < 2) && !carrierLabel) continue;
      let screen;
      if (sprite) { screen = this.entityAnchor(entity); screen.y -= 7; }
      else screen = this.worldToScreen(entity.x, entity.y, model.position.y + (entry.displayTopHeight ?? entry.topHeight) + 9);
      if (screen.x < 0 || screen.x > this.viewport.width || screen.y < 0 || screen.y > this.viewport.height) continue;
      const infantry = entity.kind === 'unit' && UNITS[entity.type].tags.includes('infantry'), robot = entity.kind === 'unit' && isLunarRobot(this.game.map, entity.type), ammo = robot ? 10 : UNITS[entity.type]?.ammo;
      const presentation = healthBarPresentation(entity, { infantry, ship: UNITS[entity.type]?.tags.includes('ship'), selected: isSelected, hovered, selectedCount: selected.size, recentlyHit: this.game.time - (entity.lastDamageAt ?? -100) < 2 });
      const numeric = presentation.numeric;
      const label = `${entity.owner === 0 ? '' : this.game.isAlly?.(0, entity.owner) ? '友 ' : '敌 '}${Math.ceil(entity.hp)}/${Math.ceil(entity.maxHp)}`;
      const stance = entity.owner === 0 && isSelected && supportsCombatStance(entity) ? combatStance(entity) : 'free';
      const status = presentation.detailed ? fuelStatus(this.game,entity) || carrierLabel || (entity.stunUntil > this.game.time ? '瘫痪' : entity.ewSuppressedUntil > this.game.time ? '防空受压制' : entity.jammedUntil > this.game.time ? '干扰' : robot && entity.battery <= 0 ? '电量耗尽' : entity.reinforcement ? entity.reinforcement.phase==='inbound'?'增援在途':'撤出战区' : entity.freight ? entity.freight.phase === 'unloading' ? '物资交付' : entity.freight.phase === 'outbound' ? '空载返航' : '补给运输' : entity.order?.type === 'patrol' ? '巡逻' : entity.order?.type === 'rearm' || entity.order?.type === 'restock' ? robot ? '充电整备' : UNITS[entity.type]?.tags.includes('ship') ? '返港整备' : '补给' : stance !== 'free' ? COMBAT_STANCES[stance].name : '') : '';
      ctx.font = '500 10px "Noto Sans SC",sans-serif';
      const iconWidth = personnelIconWidth(entity.type, numeric, this.game.map.future);
      const shownAmmo = presentation.detailed ? ammo : 0;
      const shownFuel = presentation.detailed && entity.owner===0 && !!fuelProfile(this.game,entity);
      const width = Math.max(presentation.width, shownFuel?80:0, numeric ? Math.ceil(ctx.measureText(label).width) + 8 + iconWidth : 0, status ? Math.ceil(ctx.measureText(status).width) + 8 : 0);
      bars.push({ id: entity.id, entity, ratio, echo: entry.healthEcho, selected: isSelected, numeric, label, iconWidth, status, fuel:shownFuel?entity.fuel:null, ammo: shownAmmo, trackHeight: presentation.trackHeight, maxOffset: presentation.maxOffset, charge: robot ? entity.battery / 10 : entity.ammo, anchorX: screen.x, anchorY: screen.y, width, height: presentation.trackHeight + 2 + (numeric ? 12 : 0) + (shownFuel ? 10 : 0) + (shownAmmo ? shownFuel?10:5 : 0) + (status ? 12 : 0), priority: presentation.priority });
    }
    const repairs = this.game.ownedBuildings(0).filter(b => b.repairing && b.hp < b.maxHp).map(building => {
      const point = this.entityAnchor(building);
      return { id: building.id, anchorX: point.x + 55, anchorY: point.y - 7, width: 30, height: 30, priority: 5 };
    });
    this.repairBadges = layoutHealthBars(repairs, this.viewport, obstacles);
    this.healthBars = layoutHealthBars(bars, this.viewport, [...obstacles, ...this.repairBadges], healthBarBudget(this.viewport));
    if (this.bridgeShips.length) drawBridgeShips(this, [...obstacles, ...this.repairBadges, ...this.healthBars]);
    for (const bar of this.healthBars) {
      const { entity, x, y, width, numeric, ammo } = bar, top = y + (numeric ? 12 : 0), style = healthVisual(entity.owner, bar.ratio,0,this.game);
      if (bar.priority >= 5 && (Math.abs(x + width / 2 - bar.anchorX) > 12 || Math.abs(y + bar.height - bar.anchorY) > 12)) {
        ctx.strokeStyle = style.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + width / 2, y + bar.height); ctx.lineTo(bar.anchorX, bar.anchorY + 4); ctx.stroke();
      }
      if (numeric) {
        if (bar.iconWidth) drawPersonnelIcon(ctx, x + 8, y + 5, entity.type);
        const labelX = x + (width + bar.iconWidth) / 2;
        ctx.font = '500 10px "Noto Sans SC",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
        ctx.strokeStyle = '#0b1218'; ctx.strokeText(bar.label, labelX, y + 9);
        ctx.fillStyle = style.frame; ctx.fillText(bar.label, labelX, y + 9);
      }
      const track = bar.trackHeight, inner = width - 4;
      ctx.fillStyle = '#081116ed'; ctx.fillRect(x, top, width, track);
      ctx.strokeStyle = style.warning ? '#f3c66e' : style.frame; ctx.lineWidth = 1; ctx.strokeRect(x + .5, top + .5, width - 1, track - 1);
      ctx.fillStyle = style.echo; ctx.fillRect(x + 2, top + 1, inner * bar.echo, track - 2);
      ctx.fillStyle = style.fill; ctx.fillRect(x + 2, top + 1, inner * bar.ratio, track - 2);
      // 用固定屏幕间隔恢复小格，不额外创建对象或改变血条布局预算。
      ctx.fillStyle = '#081116d9';
      const cells = entity.kind === 'building' ? 8 : width >= 40 ? 6 : 4;
      for (let i = 1; i < cells; i++) ctx.fillRect(Math.round(x + 2 + inner * i / cells), top + 1, 1, track - 2);
      const withFuel=bar.fuel!==null;
      if(withFuel){
        ctx.font='500 8px sans-serif';ctx.textAlign='left';ctx.fillStyle='#a9d8eb';ctx.fillText('动力',x,top+track+9);
        ctx.fillStyle='#253743';ctx.fillRect(x+21,top+track+4,width-23,4);ctx.fillStyle=bar.fuel<=FUEL.critical?'#ff866d':'#64ceec';ctx.fillRect(x+21,top+track+4,(width-23)*bar.fuel/100,4);
      }
      const ammoY=top+track+(withFuel?14:2),ammoX=x+(withFuel?21:2),ammoWidth=width-(withFuel?23:4);
      if(ammo){
        if(withFuel){ctx.font='500 8px sans-serif';ctx.textAlign='left';ctx.fillStyle='#e7d49a';ctx.fillText('弹药',x,ammoY+5);}
        for(let i=0;i<ammo;i++){ctx.fillStyle=i<bar.charge?(withFuel?'#dfc17a':style.frame):'#273a47';ctx.fillRect(ammoX+i*ammoWidth/ammo,ammoY,Math.max(1,ammoWidth/ammo-1),withFuel?4:2);}
      }
      if(bar.status){const baseline=top+track+(withFuel?10:0)+(ammo?withFuel?22:15:10);ctx.font='500 9px "Noto Sans SC",sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#0b1218';ctx.strokeText(bar.status,x+width/2,baseline);ctx.fillStyle='#f4ce82';ctx.fillText(bar.status,x+width/2,baseline);}

    }
    if (this.dragBox) {
      const { start: a, end: b } = this.dragBox; ctx.fillStyle = 'rgba(104,220,239,.1)'; ctx.strokeStyle = '#8de5f0'; ctx.lineWidth = 1; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
    for (const building of this.game.ownedBuildings(0)) if (selected.has(building.id) && building.rallyPoint) {
      const start = this.worldToScreen(building.x, building.y), point = this.worldToScreen(building.rallyPoint.x, building.rallyPoint.y);
      ctx.save(); ctx.strokeStyle = '#b6ead7'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(point.x, point.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#91d8b5'; ctx.beginPath(); ctx.moveTo(point.x, point.y - 22); ctx.lineTo(point.x + 18, point.y - 17); ctx.lineTo(point.x, point.y - 10); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(point.x, point.y); ctx.lineTo(point.x, point.y - 22); ctx.stroke(); ctx.restore();
    }
    for(const effect of this.game.effects)if(effect.type==='fuelTransfer'&&this.game.isVisibleFor(0,effect.x,effect.y)&&this.game.isVisibleFor(0,effect.toX,effect.toY)){
      const source=this.entities.get(effect.sourceId),target=this.entities.get(effect.targetId);
      const a=this.worldToScreen(effect.x,effect.y,(source?.model.position.y||0)+8),b=this.worldToScreen(effect.toX,effect.toY,(target?.model.position.y||0)+8);
      ctx.save();ctx.strokeStyle='#75d7ec';ctx.globalAlpha=1-effect.age/effect.duration;ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();
    }
    for (const effect of this.game.effects) if (effect.type === 'income' && this.game.isVisibleFor(0, effect.x, effect.y)) {
      const point = this.worldToScreen(effect.x, effect.y, 20 + effect.age / effect.duration * 32); ctx.font = '600 13px "Noto Sans SC",sans-serif'; ctx.fillStyle = '#e9cd90'; ctx.textAlign = 'center'; ctx.fillText(`+${effect.amount}`, point.x, point.y);
    }
    for (const badge of this.repairBadges) drawRepairBadge(ctx, { x: badge.x + 15, y: badge.y + 37 }, this.game.time, this.game.players[0].credits <= 0);
    if(this.game.challenge?.id==='recon'){
      const d=CHALLENGES.recon,intel=this.game.challenge.intel;
      const label=(point,text,color)=>{const p=this.worldToScreen(point.x,point.y,6);ctx.save();ctx.font='600 12px sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#122025';ctx.strokeText(text,p.x,p.y);ctx.fillStyle=color;ctx.fillText(text,p.x,p.y);ctx.restore();};
      d.nodes.forEach((node,i)=>{const color=i<intel.completed?'#8bd5ad':i===intel.completed?'#f2cf7d':'#9dafbd';zone(node.x,node.y,node.radius,color);label(node,`${i+1} · ${node.name}${i<intel.completed?' · 已记录':i===intel.completed?` · ${intel.progress.toFixed(1)} / ${d.scanTime} 秒`:''}`,color);});
      zone(d.objective.x,d.objective.y,d.objective.radius,'#8bd5ad');label(d.objective,intel.completed===d.nodes.length?'情报齐备 · 返回撤离区':'撤离区 · 等待情报','#b4e8ca');
    }
    if (this.game.challenge?.id==='corridor') {
      const {x,y,radius}=CHALLENGES.corridor.objective,center={x,y};ctx.save();ctx.strokeStyle='#efcc7f';ctx.lineWidth=2;ctx.setLineDash([8,6]);ctx.beginPath();
      for(let i=0;i<=48;i++){const a=i/48*TAU,p=this.worldToScreen(center.x+Math.cos(a)*radius,center.y+Math.sin(a)*radius,2);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);}ctx.stroke();ctx.setLineDash([]);
      const p=this.worldToScreen(center.x,center.y,4);ctx.fillStyle='#ffe2a0';ctx.font='600 12px sans-serif';ctx.textAlign='center';ctx.fillText(this.game.time<45?`撤离区 · ${Math.ceil(45-this.game.time)}秒后开放`:'撤离区 · 清除周围敌军',p.x,p.y);ctx.restore();
    }
    if(this.game.challenge?.id==='beachhead'){
      const d=CHALLENGES.beachhead,p=this.worldToScreen(d.objective.x,d.objective.y,6),hold=this.game.challenge.beachhead.hold;
      const color=this.game.getEntity(d.objective.siteId)?.owner===0?'#8bd5ad':'#f2cf7d';
      zone(d.objective.x,d.objective.y,d.objective.radius,color);
      ctx.save();ctx.font='600 12px sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#122025';
      const text=`东岸通信站 · 驻守 ${hold.toFixed(1)} / ${d.holdTime} 秒`;ctx.strokeText(text,p.x,p.y-48);ctx.fillStyle=color;ctx.fillText(text,p.x,p.y-48);ctx.restore();
    }
    if (this.game.challenge) {
      const entity=this.game.getEntity(this.game.challenge.targetId),entry=entity&&this.entities.get(entity.id);
      if(entry?.model.visible){const p=this.entityAnchor(entity);ctx.save();ctx.fillStyle='#ffe2a0';ctx.strokeStyle='#18201b';ctx.lineWidth=3;ctx.textAlign='center';ctx.font='600 12px sans-serif';ctx.strokeText('保护目标',p.x,p.y-22);ctx.fillText('保护目标',p.x,p.y-22);ctx.restore();}
    }
    for (const unit of this.game.activeUnits(0).filter(u => selected.has(u.id) && u.order?.type === 'patrol')) {
      const order = unit.order, a = this.worldToScreen(order.originX, order.originY), b = this.worldToScreen(order.destinationX, order.destinationY);
      ctx.save(); ctx.strokeStyle = '#a1deca'; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, TAU); ctx.stroke(); } ctx.restore();
    }
    for(const b of this.game.buildings.filter(b=>b.hp>0&&b.sabotage&&(b.owner===0||this.game.canSeeEntity(0,b)))){
      const p=this.entityAnchor(b);ctx.save();ctx.fillStyle='#351a1bef';ctx.strokeStyle='#ff997c';ctx.lineWidth=1;ctx.fillRect(p.x-59,p.y-25,118,20);ctx.strokeRect(p.x-59,p.y-25,118,20);
      ctx.fillStyle='#ffbd9a';ctx.beginPath();ctx.arc(p.x-47,p.y-15,4,0,TAU);ctx.fill();ctx.beginPath();ctx.moveTo(p.x-45,p.y-19);ctx.quadraticCurveTo(p.x-43,p.y-24,p.x-39,p.y-21);ctx.stroke();
      ctx.font='600 11px "Noto Sans SC",sans-serif';ctx.textAlign='center';ctx.fillText(`定时破坏 ${Math.max(0,Math.ceil(b.sabotage.detonateAt-this.game.time))}s`,p.x+7,p.y-11);ctx.restore();
    }
    for(const s of this.game.resourceSites||[])if(this.game.isVisibleFor(0,s.x,s.y)){
      const p=this.worldToScreen(s.x,s.y,this.elevation(s.x,s.y)+48);if(p.x<0||p.y<0||p.x>this.viewport.width||p.y>this.viewport.height)continue;
      ctx.save();ctx.font='500 10px "Noto Sans SC",sans-serif';ctx.textAlign='center';ctx.strokeStyle='#101b20';ctx.lineWidth=3;const text=`${RESOURCE_TYPES[s.type].name} · ${s.type==='depot'?`${s.owner===0?'我方':s.owner===1?'敌方':'中立'} · `:''}${Math.ceil(s.amount)}`;ctx.strokeText(text,p.x,p.y);ctx.fillStyle=s.owner===1?'#ffa494':s.owner===0?'#8ce0d8':'#e6cd91';ctx.fillText(text,p.x,p.y);ctx.restore();
    }
    for (const beacon of this.game.beacons) {
      if (!beacon.name || !this.game.isVisibleFor(0, beacon.x, beacon.y)) continue;
      const p = this.worldToScreen(beacon.x, beacon.y, this.elevation(beacon.x, beacon.y) + 48);
      if (p.x < 0 || p.y < 0 || p.x > this.viewport.width || p.y > this.viewport.height) continue;
      ctx.save(); ctx.textAlign = 'center'; ctx.font = '600 11px sans-serif'; ctx.strokeStyle = '#142326'; ctx.lineWidth = 4;
      ctx.fillStyle = beacon.owner === null ? '#f0d393' : teamVisual(beacon.owner,0,this.game).color;
      ctx.strokeText(beacon.name, p.x, p.y); ctx.fillText(beacon.name, p.x, p.y); ctx.restore();
    }
    this.drawAttackFeedback();
    for(const {entity:e,definition:d} of theaterFacilities(this.game))if(this.game.hasExploredFor(0,e.x,e.y)){
      const p=this.worldToScreen(e.x,e.y,this.elevation(e.x,e.y)+(e.hp>0?65:12));
      if(p.x<0||p.y<0||p.x>this.viewport.width||p.y>this.viewport.height)continue;
      ctx.save();ctx.textAlign='center';ctx.font='600 11px sans-serif';ctx.lineWidth=4;ctx.strokeStyle='#172629';
      const label=`${d.name} · ${e.hp<=0?'待修复':`${Math.ceil(e.hp/e.maxHp*100)}%`}`;
      ctx.strokeText(label,p.x,p.y);ctx.fillStyle=e.owner===0?'#b8f0d8':'#f2cb88';ctx.fillText(label,p.x,p.y);ctx.restore();
    }
    if (this.pointer && (this.game.pendingAbility || ['attackMove', 'rally'].includes(this.game.orderMode))) {
      const point = this.worldToScreen(this.pointer.x, this.pointer.y); ctx.strokeStyle = '#c4edf2'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(point.x, point.y, 18, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(point.x - 26, point.y); ctx.lineTo(point.x + 26, point.y); ctx.moveTo(point.x, point.y - 26); ctx.lineTo(point.x, point.y + 26); ctx.stroke();
    }
  }

  drawOrderRoutes() {
    const ctx=this.overlay, markers=[];this.orderRoutes=orderRoutes(this.game);
    for(const route of this.orderRoutes){
      const project = p => this.worldToScreen(p.x, p.y, this.elevation(p.x, p.y) + 2);
      const points = route.points.map(project), arrow = destinationArrow(points);
      const line=route.queued.length?points:(arrow?.line||points), end=project(route.destination);
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash([5,7]);ctx.lineDashOffset=-this.game.time*9;
      ctx.beginPath();line.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
      ctx.strokeStyle='#0a191e';ctx.globalAlpha=.5;ctx.lineWidth=3;ctx.stroke();
      ctx.strokeStyle=route.color;ctx.globalAlpha=.8;ctx.lineWidth=1.3;ctx.stroke();ctx.setLineDash([]);
      // 重叠的落点只画一次箭头，路径与实际编队目标保持不变。
      if(arrow&&!route.queued.length&&!markers.some(m=>m.color===route.color&&Math.hypot(m.x-end.x,m.y-end.y)<12)){
        markers.push({...end,color:route.color});ctx.globalAlpha=1;ctx.fillStyle=route.color;ctx.strokeStyle='#10252b';ctx.lineWidth=2.5;
        ctx.beginPath();arrow.outline.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();ctx.fill();
      }
      ctx.restore();
      if (route.queued.length) {
        ctx.save(); ctx.lineWidth=1.4; ctx.setLineDash([3,7]); ctx.globalAlpha=.5;
        let previous=end;
        if(route===this.orderRoutes[0]){ctx.setLineDash([]);ctx.globalAlpha=.95;ctx.fillStyle='#12252b';ctx.strokeStyle=route.color;ctx.beginPath();ctx.arc(end.x,end.y,10,0,TAU);ctx.fill();ctx.stroke();ctx.fillStyle='#e1f2f0';ctx.font='600 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('1',end.x,end.y);ctx.setLineDash([3,7]);ctx.globalAlpha=.5;}
        route.queued.forEach((goal,index)=>{
          const next=project(goal); ctx.strokeStyle=goal.type==='attackMove'?'#f1a291':'#a5ded8';
          ctx.beginPath(); ctx.moveTo(previous.x,previous.y); ctx.lineTo(next.x,next.y); ctx.stroke();
          if(route===this.orderRoutes[0]){
            ctx.setLineDash([]);ctx.globalAlpha=.95;ctx.fillStyle='#12252b';ctx.beginPath();ctx.arc(next.x,next.y,10,0,TAU);ctx.fill();ctx.stroke();
            ctx.fillStyle='#e1f2f0';ctx.font='600 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(index+2),next.x,next.y);ctx.setLineDash([3,7]);ctx.globalAlpha=.5;
          }
          previous=next;
        });ctx.restore();
      }
    }
  }

  updatePlacement() {
    const type = this.game.placingBuilding ? this.game.pendingBuilding : null;
    if (this.placement && this.placement.type !== type) { this.scene.remove(this.placement.model); this.placement = null; }
    if (!type || !this.pointer) { if (this.placement) this.placement.model.visible = false; return; }
    if (!this.placement) {
      const name = equipmentModel(this.game.players[0].faction, type, this.game.map.future);
      const model = createModel(name), sprite = !this.game.map.future && !MODEL_ONLY_BUILDINGS.has(type) ? this.attachArchitecture(model, type, '#59d7ec') : null;
      if (sprite) sprite.material.opacity = .55;
      model.traverse(mesh => { if (!mesh.isMesh) return; if (!sprite) { mesh.material = this.track(mesh.material.clone()); mesh.material.transparent = true; mesh.material.opacity = .48; } mesh.castShadow = false; });
      model.scale.setScalar(BUILDINGS[type].size / 7.2); model.rotation.y = facilityRotation({ type, owner: 0, spawnAngle: this.game.map.spawns?.[0]?.angle }, this.game.map.future); this.scene.add(model); this.placement = { type, model, sprite };
    }
    const valid = this.game.canPlace(0, type, this.pointer.x, this.pointer.y); this.placement.model.visible = true;
    const harbor=type==='dock' && islandHarbor(this.game.map,{...this.pointer,type,owner:0});
    const anchor=harbor?.berthCount ? harbor : this.pointer;
    if(harbor?.berthCount) this.placement.model.rotation.y=-harbor.angle;
    this.placement.model.position.set(anchor.x,this.elevation(anchor.x,anchor.y),anchor.y);
    this.placement.model.traverse(mesh => { if (mesh.isMesh) mesh.material.color.set(valid ? '#87d7b1' : '#ee7366'); });
    if (this.placement.sprite) this.placement.sprite.material.color.set(valid ? '#ade4cf' : '#f17a72');
  }

  async prepareFrame() {
    // 并行预编译外景材质，避免首次真实绘制时同步等待一批 GPU 程序。
    this.updateEntities(performance.now());this.updateEffects();this.updateProjectileModels(performance.now());
    this.armyBatches.update(this.entities.values(),this.framedUnits||new Set());this.identityBatches.update(this.entities.values(),this.framedUnits||new Set());
    await this.webgl.compileAsync(this.scene,this.viewCamera);
  }

  render(now = 0) {
    if (this.disposed) return;
    ensureBattleCanvas(this.canvas, document);
    if (this.webgl.getContext().isContextLost()) throw new Error('图形设备连接中断，请等待设备恢复后重试流畅画质');
    if (this.field) {
      this.fieldBackdrop.material.uniforms.clock.value = this.game.time;
      if (canFollow(this.fieldTarget())) this.updateCamera();
      else this.endField();
    }
    updateDaylight(this);
    if (this.field && this.haze) this.fieldMist.value.copy(this.haze.color).multiplyScalar(.32);
    else this.fieldMist.value.setRGB(0,0,0);
    this.updateEntities(now); this.updateEffects(); this.updateProjectileModels(now); this.updateTracks(); this.updatePlacement();
    if (now - this.lastFog >= 180) { this.updateFog(); this.lastFog = now; }
    if(this.ocean)this.ocean.time.value=this.game.time;
    if (this.shoreMaterial) this.shoreMaterial.opacity = .4 + Math.sin(now * .0012) * .05;
    const visibleUnits = this.framedUnits || new Set();
    const budget = armyRenderBudget(this.quality, visibleUnits.size, devicePixelRatio, this.viewport,this.mobileBudget);
    const resolution=budget.pixelRatio*this.adaptiveRender.update(now,{hidden:document.hidden,paused:this.game.paused});
    if (Math.abs(this.webgl.getPixelRatio()-resolution)>.001) this.resize();
    if (this.sun.shadow.mapSize.x !== budget.shadowSize) {
      this.sun.shadow.mapSize.set(budget.shadowSize, budget.shadowSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
    this.webgl.shadowMap.autoUpdate = false;
    // 换画质或军团预算导致阴影贴图重建时，不能跳过初始化帧。
    this.webgl.shadowMap.needsUpdate = !this.sun.shadow.map || !this.lastShadowFrame || now - this.lastShadowFrame >= budget.shadowInterval;
    if (this.webgl.shadowMap.needsUpdate) this.lastShadowFrame = now;
    this.armyBatches.update(this.entities.values(), visibleUnits);
    this.identityBatches.update(this.entities.values(),visibleUnits);
    this.updateFoliageLayers();
    updateOceanReflection(this,now,visibleUnits.size);
    if(this.ambientPass)this.ambientPass.enabled=this.quality==='high'&&this.adaptiveRender.scale>.82&&visibleUnits.size<=144;
    const restorePhoto = this.photoRequest && hidePhotoMarkers(this);
    if(!this.field&&this.quality==='high'&&this.composer&&!this.postprocessingFailed){
      try{this.composer.render();}catch(error){this.postprocessingFailed=true;console.warn('高级画面处理异常，本局继续使用基础渲染。',error);this.scene.overrideMaterial=null;this.webgl.autoClear=true;this.webgl.setRenderTarget(null);this.webgl.render(this.scene,this.viewCamera);}
    }else { this.webgl.setRenderTarget(null); this.webgl.render(this.scene, this.viewCamera); }
    if (restorePhoto) readPhoto(this, restorePhoto);
    this.drawOverlay();
    if (now - this.lastMinimap >= 180) { this.drawMinimap(); this.lastMinimap = now; }
  }

  drawAttackFeedback() {
    const ctx = this.overlay, time = this.game.time;
    for (const entry of this.entities.values()) {
      const entity = entry.entity, age = time - (entity.lastDamageAt ?? -100);
      if (!entry.model.visible || entity.owner !== 0 || age < 0 || age > 1.15) continue;
      const point = this.worldToScreen(entity.x, entity.y, entry.model.position.y + (entity.kind === 'building' ? entry.topHeight * .45 : 12));
      const radius = clamp((entity.kind === 'building' ? entity.size * .4 : 24) * this.camera.zoom, 16, 58);
      ctx.save(); ctx.globalAlpha = (1 - age / 1.15) * .9; ctx.strokeStyle = '#ff8164'; ctx.lineWidth = 2;
      for (const direction of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(point.x + direction * (radius - 8), point.y - radius * .65); ctx.lineTo(point.x + direction * radius, point.y - radius * .65); ctx.lineTo(point.x + direction * radius, point.y - radius * .3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(point.x + direction * (radius - 8), point.y + radius * .65); ctx.lineTo(point.x + direction * radius, point.y + radius * .65); ctx.lineTo(point.x + direction * radius, point.y + radius * .3); ctx.stroke();
      }
      ctx.restore();
    }
    const age = time - (this.game.lastAttackVoiceAt ?? -100);
    if (age >= 0 && age < .85) {
      ctx.save(); ctx.strokeStyle = `rgba(245,85,65,${(1 - age / .85) * .35})`; ctx.lineWidth = 5;
      ctx.strokeRect(2.5, 2.5, this.viewport.width - 5, this.viewport.height - 5); ctx.restore();
    }
  }

  drawMinimapAlerts(ctx, width, height) {
    for (const alert of this.game.attackAlerts || []) {
      const age = this.game.time - alert.at; if (age > 7) continue;
      const x = alert.x / this.world.width * width, y = alert.y / this.world.height * height, pulse = (this.game.time * 1.8) % 1;
      ctx.save(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#ff8c72'; ctx.globalAlpha = (1 - age / 7) * (1 - pulse * .5);
      ctx.beginPath(); ctx.arc(x, y, 5 + pulse * 9, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#fff0ce'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); ctx.restore();
    }
  }

  drawMinimap() {
    const ctx = this.mctx, width = this.minimap.width, height = this.minimap.height; ctx.clearRect(0, 0, width, height);
    if (this.game.isControlLocked(0)) {
      const image = ctx.createImageData(width, height), tick = Math.floor(this.game.time * 10);
      for (let i = 0; i < image.data.length; i += 4) {
        const x = i / 4 % width, y = Math.floor(i / 4 / width);
        const n = ((x * 73856093) ^ (y * 19349663) ^ (tick * 83492791)) >>> 0;
        const shade = 30 + (n % 100) * .6 + (y % 4 ? 0 : 25);
        image.data[i] = shade; image.data[i + 1] = shade; image.data[i + 2] = shade + 4; image.data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0); ctx.fillStyle = '#071015dc'; ctx.fillRect(0, height / 2 - 17, width, 34);
      ctx.fillStyle = '#f7cf85'; ctx.font = '500 12px "Noto Sans SC",sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`指挥链路干扰 · ${Math.max(1, Math.ceil(this.game.players[0].cyberLockedUntil - this.game.time))} 秒`, width / 2, height / 2 + 4);
      return;
    }
    if (!this.game.hasRadarIntel(0)) {
      ctx.fillStyle = '#0e171d'; ctx.fillRect(0, 0, width, height); ctx.strokeStyle = '#263842'; ctx.lineWidth = 1;
      for (let y = 0; y < height; y += 12) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
      ctx.fillStyle = '#95abb4'; ctx.font = '500 12px "Noto Sans SC",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(this.game.hasBuilding(0, 'radar') ? '电力不足 · 雷达离线' : '雷达站未建造', width / 2, height / 2); this.drawMinimapAlerts(ctx, width, height); return;
    }
    ctx.drawImage(this.minimapTerrain, 0, 0, width, height);
    const sx = width / this.world.width, sy = height / this.world.height;
    if (this.game.map.combinedArms) {
      ctx.strokeStyle = '#e8c882'; ctx.lineWidth = 1;
      for (const beach of this.game.map.beaches) {
        ctx.strokeRect(beach.x1 * sx, beach.y1 * sy, (beach.x2 - beach.x1) * sx, (beach.y2 - beach.y1) * sy);
      }
    }
    for (const bridge of this.game.map.bridges) { ctx.fillStyle = '#a0a296'; ctx.fillRect((bridge.x1??(this.game.map.water ? this.game.map.water.x1 - 38 : 1010)) * sx, bridge.y1 * sy, (bridge.x2?bridge.x2-bridge.x1:this.game.map.water ? this.game.map.water.x2 - this.game.map.water.x1 + 76 : 220) * sx, (bridge.y2 - bridge.y1) * sy); }
    for (const { ore, model } of this.ores) if (model.visible) {
      ctx.fillStyle = ore.kind === 'gem' ? '#93b9b8' : '#c6ae75';
      ctx.fillRect(ore.x * sx - 2, ore.y * sy - 2, 4, 4);
    }
    // 主视图已经保存玩家最后看到的归属；雷达共用这份记录，迷雾内的易主不提前着色。
    for (const site of this.sites) if (site.model.visible) {
      ctx.fillStyle = teamVisual(site.owner,0,this.game).color;
      const size = site.entity.type ? 4 : 5;
      ctx.fillRect(site.entity.x * sx - 2, site.entity.y * sy - 2, size, size);
    }
    for (const entity of [...this.game.buildings, ...this.game.units]) if (entity.hp > 0 && this.game.canSeeEntity(0, entity)) {
      ctx.fillStyle = teamVisual(entity.owner,0,this.game).color; const size = entity.kind === 'building' ? 5 : 3;
      if (entity.owner === 0) ctx.fillRect(entity.x * sx - size / 2, entity.y * sy - size / 2, size, size);
      else { const x = entity.x * sx, y = entity.y * sy; ctx.beginPath(); ctx.moveTo(x, y - size); ctx.lineTo(x + size, y); ctx.lineTo(x, y + size); ctx.lineTo(x - size, y); ctx.closePath(); ctx.fill(); }
    }
    ctx.drawImage(this.fogCanvas, 0, 0, width, height);
    this.drawMinimapAlerts(ctx, width, height);
    const {width:viewWidth,height:viewHeight}=this.viewport;
    ctx.beginPath();
    for (const [i,[x,y]] of [[0,0],[viewWidth,0],[viewWidth,viewHeight],[0,viewHeight]].entries()) {
      const point=this.screenToWorld(x,y,true);
      if(i===0)ctx.moveTo(point.x*sx,point.y*sy);else ctx.lineTo(point.x*sx,point.y*sy);
    }
    ctx.closePath();ctx.strokeStyle='#d5edf0';ctx.lineWidth=1;ctx.stroke();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.webgl.setRenderTarget(null);this.releasedResources=releaseBattleResources(this.scene);
    this.armyBatches.dispose();this.identityBatches?.dispose();this.smokeField?.dispose();this.ballisticTrails?.dispose();
    this.webgl.setRenderTarget(null); this.webgl.resetState();
    this.composer?.passes.forEach(pass => pass.dispose()); this.composer?.dispose();
    this.projectileModels.forEach(model => model.children.at(-1)?.material?.dispose());
    this.trails.forEach(trail => trail.sprite.material.dispose()); this.trailPool.forEach(sprite => sprite.material.dispose());
    this.entities.forEach(entry => {entry.exhausts.forEach(sprite => sprite.material.dispose());entry.localResources?.forEach(r=>r.dispose());});
    this.ownedResources.forEach(resource => {
      resource.dispose();
      // 本局生成的画布不再保留大块原生像素；共享图片与数据贴图不在此处改动。
      if(resource.isCanvasTexture&&resource.image?.getContext&&resource.image!==this.canvas){resource.image.width=resource.image.height=1;}
    });
    this.effects.forEach(group => this.releaseEffect(group));
    this.minimapTerrain.width = this.minimapTerrain.height = 1;
    this.fallbackParticleTextures.forEach(texture=>texture.dispose()); this.overlayCanvas.remove(); this.webgl.dispose();
    // 只在退局时等待已提交的 GPU 清理，避免紧接着重开大地图出现双份峰值。
    const gl=this.webgl.getContext();if(!gl.isContextLost())gl.finish();
    this.scene.clear();this.entities.clear();this.effects.clear();this.projectileModels.clear();this.environment.length=0;this.ownedResources.length=0;
  }
}

Object.assign(Renderer.prototype, realisticEffects);
