import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Renderer } from '../src/render.js';
import { Game } from '../src/game.js';
import { bridgeShipMarkers, drawBridgeShips, pickBridgeShip } from '../src/bridge-ships.js';

function scene(mapId = 'ocean', perspective = false) {
  const game = new Game('china', 'russia', {}, { mapId });
  const camera = perspective ? new THREE.PerspectiveCamera(55, 2, 1, 8000)
    : new THREE.OrthographicCamera(-500, 500, 250, -250, 1, 8000);
  const view = Object.assign(Object.create(Renderer.prototype), {
    game, scene: new THREE.Scene(), ownedResources: [], bridges: [], bridgeDecks: [], bridgeShips: [],
    entities: new Map(), sites: [], raycaster: new THREE.Raycaster(), viewCamera: camera,
    viewport: {width: 1000, height: 500}, field: perspective ? {chase:false} : null
  });
  view.createBridges();
  const deck = view.bridgeDecks[0];
  const x = (deck.x1 + deck.x2) / 2, y = (deck.y1 + deck.y2) / 2;
  camera.position.set(x, 503, y+500); camera.lookAt(x, 3, y); camera.updateMatrixWorld();
  const entity = game.addUnit(0,'patrol',x,y);
  const entry = { entity, model: new THREE.Group(), hull: { stern: 35, bow: 42, beam: 20 }, heading: 0 };
  view.entities.set(entity.id, entry);
  const draw = () => view.bridgeShips = bridgeShipMarkers(view);
  return { view, camera, entry, entity, deck, x, y, draw };
}

test('远洋、海峡和雪岭按真实相机与桥高遮挡，露出桥面或驶离后还原', () => {
  for (const map of ['ocean', 'strait', 'snowtosea']) {
    const { view, deck, draw, entry, x, y } = scene(map);
    const altitude = deck.top - 3;
    entry.entity.y = y - altitude;
    const [full] = draw();
    assert.ok(full.center);
    assert.equal(view.pickSelection(full.center.x, full.center.y), entry.entity);
    entry.entity.y = deck.y1 - altitude - 15;
    entry.heading = Math.PI / 2;
    const [partial] = draw();
    assert.equal(partial.center, null);
    assert.ok(partial.polygon.length < full.polygon.length);
    const boundary = view.worldToScreen(x, deck.y1, deck.top);
    assert.ok(partial.polygon.every(p => p.y >= boundary.y - 1e-6));
    entry.entity.y -= 60;
    assert.deepEqual(draw(), []);
    assert.equal(view.pickEntity(full.center.x, full.center.y), null);
    deck.mesh.visible = false;
    entry.entity.y = y - altitude;
    assert.deepEqual(draw(), []);
  }
});

test('高桥按镜头方向投影，不把俯视无遮挡的船误标在桥面上', () => {
  const {camera, entity, draw, x, y} = scene('snowtosea');
  entity.y = y-130;
  assert.ok(draw()[0].center);
  camera.position.set(x,503,y-500); camera.lookAt(x,3,y); camera.updateMatrixWorld();
  assert.deepEqual(draw(), []);
  entity.y = y+130;
  assert.ok(draw()[0].center);
});

test('透视现场遵循视线，进入随船追随或镜头低于桥板后不叠加标记', () => {
  const {view, camera, draw, x, y} = scene('strait', true);
  assert.ok(draw()[0].center);
  view.field.chase = true;
  assert.deepEqual(draw(), []);
  view.field.chase = false;
  camera.position.set(x, 10, y+500); camera.lookAt(x,3,y); camera.updateMatrixWorld();
  assert.deepEqual(draw(), []);
});

test('桥下标签可独立点选，重叠区域优先保留桥面车辆，标记不改变桥梁材质', () => {
  const {view, entity, draw, deck} = scene();
  const labels = [];
  const material = deck.mesh.material;
  const [marker] = draw();
  const direct = { id: 987 };
  view.overlay = new Proxy({fillText: text => labels.push(text)}, { get: (target, key) => target[key] ?? (() => {}) });
  drawBridgeShips(view, []);
  const {x,y} = marker.badge;
  assert.deepEqual(labels, ['桥下']);
  assert.equal(pickBridgeShip(view, x+4,y+4, direct), entity);
  assert.equal(pickBridgeShip(view, marker.center.x,marker.center.y, direct), direct);
  assert.equal(view.pickSelection(x+4,y+4), entity);
  assert.equal(deck.mesh.material,material);
  assert.equal(material.opacity,1);
  assert.equal(material.transparent,false);
  view.game.selected = [entity.id];
  assert.ok(draw()[0].highlighted);
});

test('隐蔽、消失及潜航舰只不可获知，失去视野到下一帧前点击也不泄漏信息', () => {
  const {view, entity, entry, draw} = scene();
  entity.owner = 1;
  let visible = true;
  view.game.canSeeEntity = () => visible;
  const [marker] = draw();
  assert.equal(marker.color, '#ff7668');
  assert.equal(view.pickEntity(marker.center.x, marker.center.y), entity);
  assert.equal(view.pickSelection(marker.center.x, marker.center.y), null);
  visible = false;
  assert.equal(pickBridgeShip(view, marker.center.x, marker.center.y, entity), null);
  assert.deepEqual(draw(), []);
  visible = true;
  entry.model.visible = false;
  assert.deepEqual(draw(), []);
  entry.model.visible = true;
  const hidden = {};
  entry.submergedMaterials = [{mesh:{material:hidden},hidden}];
  assert.deepEqual(draw(), []);
  entry.submergedMaterials = null;
  entity.hp = 0;
  assert.deepEqual(draw(), []);
});
