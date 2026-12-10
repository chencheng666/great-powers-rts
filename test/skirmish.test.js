import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { skirmishSeats, startProduction } from '../src/skirmish.js';
import { unitMapSupports } from '../src/unit-roster.js';
const make=(mapId,skirmishLayout,extra={})=>new Game('china','nato',{}, {mapId,skirmishLayout,...extra});

test('独立遭遇战保留出生编号并跳过空席和空基地',()=>{
  for(const map of ['snowtosea','sixfront'])for(const [layout,total] of [['duel',2],['four',4],['ffa6',6]]){
    const game=make(map,layout), seats=skirmishSeats(map,layout);
    assert.equal(seats.length,total);
    assert.deepEqual(game.players.filter(p=>!p.eliminated).map(p=>p.side),seats);
    assert.deepEqual(game.buildings.filter(b=>b.type==='hq').map(b=>b.owner),seats);
    assert.deepEqual(game.enemySides(0),seats.slice(1));
  }
});
test('组队目标和伤害过滤、跨阵营装备和开局设置能随存档往返',()=>{
  const g=make('snowtosea','teams',{sharedArsenal:true,scienceArsenal:true,strategicEnabled:false});
  assert.deepEqual(g.enemySides(0),[2,3,5]);
  const ally=g.ownedUnits(1,'tank')[0], tank=g.ownedUnits(0,'tank')[0], hp=ally.hp;
  assert.equal(g.canAttack(tank,ally),false);
  g.damage(ally,40,0);assert.equal(ally.hp,hp);
  assert.equal(g.queueUnit(0,'tank','russia'),true);
  const queue=g.buildings.find(b=>b.equipmentQueue?.includes('tank/russia'));
  assert.ok(queue);
  assert.equal(unitMapSupports('railgun',g),true);
  const imported=Game.fromSave(g.toSave());
  assert.equal(imported.isAlly(0,4),true);assert.equal(imported.strategicEnabled,false);
  assert.equal(imported.castAbility(0,0),false);assert.equal(imported.launchCyber(1),false);
  assert.equal(startProduction(imported.buildings.find(b=>b.id===queue.id)).equipmentId,'tank/russia');
  const model=imported.spawnUnit(0,'tank',tank.x,tank.y,false,'tank/russia');
  assert.equal(Game.fromSave(imported.toSave()).getEntity(model.id).equipmentFaction,'russia');
});
test('经典单机仍使用自己的装备和原有地图规则',()=>{
  const game=make('snowtosea',undefined,{sharedArsenal:true,scienceArsenal:true,strategicEnabled:false});
  assert.equal(game.sharedArsenal,false);assert.equal(game.strategicEnabled,true);
  assert.equal(game.queueUnit(0,'tank','russia'),false);
  assert.equal(Boolean(unitMapSupports('railgun',game)),false);
  assert.equal(Game.fromSave(game.toSave()).skirmishLayout,null);
});

test('连续寻路清除前一支部队的临时障碍和搜索状态',()=>{
  const g=make('sixfront','duel'), tank=g.ownedUnits(0,'tank')[0];
  const start={x:tank.x,y:tank.y}, goal={x:start.x+320,y:start.y+100};
  const original=g.findPath(tank,goal,0);
  assert.ok(original.length);
  const blocker=g.spawnUnit(0,'tank',original[0].x,original[0].y);
  g.findPath(tank,goal,0,[blocker]);
  blocker.x=goal.x+1200;blocker.y=goal.y;
  const reused=g.findPath(tank,goal,0);
  g.groundNavigation.clear();
  assert.deepEqual(reused,g.findPath(tank,goal,0));
  assert.deepEqual(reused,original);
});

test('寻路可以重试不同终点，并还原临时打开的地形和关闭的通道',async()=>{
  const {NavigationGrid}=await import('../src/navigation-grid.js');
  const {default:PF}=await import('pathfinding');
  const finder=new PF.AStarFinder(), grid=new NavigationGrid(5,1);
  grid.setWalkableAt(0,0,false);
  grid.setTemporary(0,0,true);
  grid.setTemporary(2,0,false);
  assert.deepEqual(grid.search(finder,0,0,4,0),[]);
  assert.deepEqual(grid.search(finder,0,0,1,0),[[0,0],[1,0]]);
  grid.setTemporary(2,0,true);
  assert.equal(grid.search(finder,4,0,0,0).length,5);
  grid.restoreObstacles();
  assert.equal(grid.isWalkableAt(0,0),false);
  assert.equal(grid.isWalkableAt(2,0),true);
});
