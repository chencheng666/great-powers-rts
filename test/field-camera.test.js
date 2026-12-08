import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldEye,fieldSubject,canFollow,fieldDistance} from '../src/field-camera.js';

test('随队镜头优先选中友军，轮换跳过敌方、登船人员和已离场单位',()=>{
  const unit=(id,x,extra={})=>({id,x,y:0,kind:'unit',owner:0,hp:10,...extra});
  const units=[unit(1,20),unit(2,7,{embarkedIn:8}),unit(3,1,{owner:1}),unit(4,10),unit(5,2,{hp:0})];
  const game={units,selected:[3,1],getEntity:id=>units.find(u=>u.id===id)};
  const center={x:0,y:0};
  assert.equal(fieldSubject(game,center).id,1);
  assert.equal(fieldSubject(game,center,1).id,4);
  game.selected=[];assert.equal(fieldSubject(game,center).id,4);
  assert.equal(fieldSubject(game,center,4).id,1);
  assert.equal(canFollow({...units[0],kind:'building'}),false);
  assert.equal(fieldSubject({...game,units:[]},center),null);
});

test('地面、舰艇与飞机按体积取景，地形遮挡时抬高镜头',()=>{
  assert.ok(fieldDistance(['ship'])>fieldDistance(['air']));
  assert.ok(fieldDistance(['air'])>fieldDistance(['infantry']));
  const ridge=(x,y)=>Math.abs(y-50)<1?80:0;
  const eye=fieldEye(0,0,10,0,100,ridge);
  assert.equal(eye.z,100);assert.ok((10+eye.y)/2>=84);
  const flat=fieldEye(0,0,10,Math.PI/2,100,()=>0);
  assert.equal(flat.x,100);assert.ok(Math.abs(flat.y-67)<1e-8);
});
