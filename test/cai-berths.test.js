import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { caiBerthLayout, harborPoint } from '../src/cai-berths.js';

test('潮汐海峡两岸按配置生成泊位，满位等待和释放后补位不移动其他船', () => {
  const game = new Game('china','russia',{}, {mapId:'caiStrait'});
  for (const harbor of game.map.harbors) {
    const home = game.ownedBuildings(harbor.owner,'dock')[0];
    const layout = caiBerthLayout(harbor);
    const ships = Array.from({length:layout.length+1},()=>game.addUnit(home.owner,'frigate',harbor.approach.x,home.y));
    ships.forEach(s=>{s.order={type:'rearm',homeId:home.id};});
    for (const b of layout) {
      const berth = game.shipBerth(ships[b.slot],home);
      const target = harborPoint(home,harbor.angle,245,b.across);
      assert.equal(berth.slot,b.slot);
      assert.ok(Math.hypot(berth.x-target.x,berth.y-target.y)<1);
    }
    const last=ships.at(-1);
    assert.equal(game.shipBerth(last,home).waiting,true);
    const oldBerth=game.shipBerth(ships[1],home);
    Object.assign(ships[1],{x:oldBerth.x,y:oldBerth.y,order:null});
    assert.equal(game.shipBerth(last,home).waiting,true);
    ships[1].x+=130;
    assert.equal(game.shipBerth(last,home).slot,1);
    assert.equal(game.shipBerth(ships[2],home).slot,2);
  }
  assert.equal(caiBerthLayout({berthCount:4}).length,4);
});

test('两岸船实际归泊、读回泊位、修复后离开，与港区内重建的位置一致', async () => {
  const {islandHarbor} = await import('../src/island-map.js');
  const game = new Game('china','russia',{}, {mapId:'caiStrait',players:[{faction:'china',controlType:'human'},{faction:'russia',controlType:'human'}]});
  for(const side of [0,1]) {
    const home=game.ownedBuildings(side,'dock')[0], ship=game.ownedUnits(side,'patrol')[0];
    assert.equal(islandHarbor(game.map,{...home,x:home.x+22}).berthCount,6);
    ship.hp-=100;ship.ammo=0;ship.order={type:'rearm',homeId:home.id};
    const target=game.shipBerth(ship,home);
    const restored=Game.fromSave(game.toSave());
    assert.equal(restored.getEntity(ship.id).order.berthSlot,target.slot);
    let nearest=Infinity;
    for(let i=0;i<3200 && ship.order?.type==='rearm';i++){
      game.update(.05);nearest=Math.min(nearest,Math.hypot(ship.x-target.x,ship.y-target.y));
    }
    assert.ok(nearest<=22);assert.equal(ship.hp,ship.maxHp);assert.equal(ship.order?.type,'move');
  }
});

test('岸边号码显示实际进港和靠泊状态，对手预约和迷雾内舰船不泄露', async () => {
  const {caiBerthStates}=await import('../src/cai-berths.js');
  const positions=[{x:100,y:100},{x:300,y:300}];
  const ship={type:'frigate',owner:0,x:200,y:100,order:{type:'rearm',homeId:4,berthSlot:0}};
  const game={activeUnits:()=>[ship],canSeeEntity:()=>false};
  assert.deepEqual(caiBerthStates(game,{id:4,owner:0},positions),['进港','空闲']);
  ship.x=100;
  assert.deepEqual(caiBerthStates(game,{id:4,owner:0},positions),['靠泊','空闲']);
  ship.owner=1;
  assert.deepEqual(caiBerthStates(game,{id:4,owner:1},positions),['空闲','空闲']);
  game.canSeeEntity=()=>true;
  assert.deepEqual(caiBerthStates(game,{id:4,owner:1},positions),['靠泊','空闲']);
});
