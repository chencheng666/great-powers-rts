import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { formaGeometry, formaShell, formaScenery } from '../src/forma-world.js';
import heights from '../src/forma-stone-height.json' with {type:'json'};

test('Forma 外壳适配扁平与狭长零件，尺寸、贴图和其他实例独立',()=>{
  for (const size of [[4,.05,2],[.07,3,.15],[1,1,1]]) {
    const g=formaShell(size,.12);
    g.computeBoundingBox();
    const actual=g.boundingBox.getSize(new Vector3()).toArray();
    actual.forEach((v,i)=>assert.ok(Math.abs(v-size[i])<1e-5));
    assert.equal(g.attributes.position.count,g.attributes.uv.count);
    assert.equal(g.index.count/3,44);
    g.translate(0,30,0);
    const template=formaGeometry('equipment-shell');
    template.computeBoundingBox();
    assert.equal(template.boundingBox.max.y,.5);
    g.dispose();template.dispose();
  }
});

test('港区、工业、月面道具保持接地，岩片印模四边连续',()=>{
  for (const name of ['cargo','siteOffice','stationGate','warehouse']) {
    const g=formaScenery(name);
    g.computeBoundingBox();
    assert.equal(g.boundingBox.min.y,0);
    assert.equal(g.attributes.position.count,g.attributes.color.count);
    assert.ok(Math.max(...g.index.array)<g.attributes.position.count);
    g.dispose();
  }
  assert.equal(heights.length,1024);
  assert.ok(Math.max(...heights)>140);
  for(let i=0;i<32;i++) for(const edge of [i,992+i,i*32,i*32+31]) assert.equal(heights[edge],0);
});
