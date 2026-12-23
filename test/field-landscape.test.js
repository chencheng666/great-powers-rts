import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { MAPS } from '../src/data.js';
import { BLUEPRINTS, workCode } from '../src/workshop.js';
import { farmland, shelterbelt } from '../src/field-landscape.js';
import { coverPlacements, trenchGeometry, trenchLines, trenchPlacements } from '../src/cover-scenery.js';
import { onPavement } from '../src/map-scenery.js';
import { terrainHeight } from '../src/visual-detail.js';
import { inCover } from '../src/tactical-rules.js';

const start = w => new Game('china','asia',{},{workCode:workCode(w)});
const mainRoad = [{points:[[0,720],[2240,720]],width:54}];

test('田界和林带由地图决定，三个共创主题沿用同一布局，月面、工厂和群岛不铺田',()=>{
  const base=farmland(start(BLUEPRINTS[0]));
  assert.ok(base.length>8 && shelterbelt(base).length>30);
  for(const w of BLUEPRINTS){
    const plots=farmland(start(w));
    assert.deepEqual(plots,base);
    assert.deepEqual(shelterbelt(plots),shelterbelt(base));
  }
  for(const map of [MAPS.meridian,MAPS.ironworks,MAPS.caiStrait])assert.deepEqual(farmland({map,world:map.world}),[]);
});

test('共创默认公路的路面上不摆沙袋或壕沟，岩壁下的坡面连续',()=>{
  for (const w of BLUEPRINTS) {
    const g=start(w), original=JSON.stringify(g.map);
    const lines=trenchLines(g,mainRoad);
    assert.ok(lines.length>0);
    for (const line of lines) for(const [x,z] of line){
      assert.ok(!onPavement(mainRoad,x,z,14));
      assert.ok(inCover(g.map,{kind:'unit',type:'rifle',x,y:z}));
    }
    for (const p of coverPlacements(g,()=>0,[],mainRoad)) assert.ok(!onPavement(mainRoad,p.x,p.z,15));
    for(const b of g.map.barriers) {
      const x=(b.x1+b.x2)/2, z=(b.y1+b.y2)/2;
      assert.ok(terrainHeight(g,x,z)>-12);
      assert.ok(g.isGroundBlocked(x,z,1));
    }
    assert.equal(JSON.stringify(g.map),original);
  }
});

test('斜向道路裁断壕沟，坡面护壁贴地，保留原有掩体范围',()=>{
  const g=new Game('china','asia',{},{mapId:'valleyTraining'});
  const roads=[{points:[[1270,590],[1650,910]],width:38}];
  const lines=trenchLines(g,roads);
  assert.ok(lines.length>0);
  const pieces=trenchPlacements(lines,(x,z)=>x*.06-z*.04);
  assert.ok(pieces.length>12);
  for (const p of pieces) {
    assert.ok(inCover(g.map,{kind:'unit',type:'rifle',x:p.x,y:p.z}));
    assert.ok(!onPavement(roads,p.x,p.z,15));
    assert.ok(Math.abs(p.pitch)<.08);
    assert.ok(Math.abs(p.heightOffset+.45-(p.x*.06-p.z*.04))<1e-6);
  }
  assert.deepEqual(trenchLines({map:MAPS.meridian},[]),[]);
});

test('雪岭入海的壕沟避开河岸设施，土垒和护壁可合批绘制',()=>{
  const g=new Game('china','asia',{},{mapId:'snowtosea'});
  const routes=g.map.roads.map(points=>({points,width:38}));
  const lines=trenchLines(g,routes);
  const pieces=trenchPlacements(lines,(x,z)=>terrainHeight(g,x,z));
  assert.ok(pieces.length>50 && pieces.length<220);
  for(const p of pieces) assert.ok(!g.isGroundBlocked(p.x,p.z,12)&&!onPavement(routes,p.x,p.z,14));
  for(const cold of [true,false]){
    const geo=trenchGeometry(cold);
    assert.ok(geo.index.count/3<=180);
    assert.equal(geo.attributes.position.count,geo.attributes.color.count);
    for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite));
    geo.dispose();
  }
});
