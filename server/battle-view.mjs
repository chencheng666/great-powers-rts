import { observedCraters } from '../src/shell-craters.js';
import { collapseIds } from '../src/trench-damage.js';
import { knownDamage, observedSections } from '../src/trenches.js';
import { packFog } from '../src/network-protocol.js';
import { battleReport } from '../src/battle-report.js';
import { copyLossBreakdown } from '../src/loss-breakdown.js';
import { carrierSlots } from '../src/carrier-operations.js';
const copy = value => JSON.parse(JSON.stringify(value));
export function battleView(game, side, memory = new Map(), {spectator=false}={}) {
  const order=[side,...game.players.map(p=>p.side).filter(s=>s!==side)],mapping=new Map(order.map((s,i)=>[s,i]));
  const owner=value=>value===null||value===undefined?value:mapping.get(value);
  const visible = entity => game.canSeeEntity(side, entity);
  const entities = game.units.filter(e => e.owner === side || !e.embarkedIn && visible(e));
  const ids = new Set(entities.map(e => e.id));
  function entityView(entity) {
    const e = copy(entity); e.owner = owner(e.owner);
    // 后勤避让缓存只在权威模拟中使用，不把历史位置和内部目标编号发给客户端。
    delete e.serviceProgress; delete e.serviceSkipId; delete e.serviceSkipUntil;
    delete e.navigationProgress; delete e.navigationStalled; delete e.navigationAttempts;
    if (entity.kind === 'unit' && game.aircraftGrounded(entity)) e.airfieldGrounded = true;
    else if (entity.kind === 'unit' && entity.airfieldOps) e.airfieldGrounded = false;
    if (entity.type === 'submarine') e.surfaced = game.submarineSurfaced(entity);
    // 已看见的甲板只公开停机外观，不公开在外编队、弹药和任务。
    if(entity.type==='carrier'&&(e.owner!==0||spectator)){
      const slots=carrierSlots(game.carrierAircraft(entity));
      e.deckAircraft=entity.passengers.map(id=>game.getEntity(id)).filter(p=>p?.hp>0).map((p,i)=>({id:(slots.get(p.id)??i)+1,type:p.type,carrierSlot:slots.get(p.id)}));
    }
    if (e.sabotage) e.sabotage.owner = owner(e.sabotage.owner);
    if (entity.type === 'counterIntel' && e.owner === 0 && !spectator) e.counterIntelState = game.counterIntelState(entity);
    if (e.owner !== 0 || spectator) {
      e.order = null; e.orderQueue = []; e.path = []; e.resumeOrder = null; e.targetId = null;
      e.passengers = []; e.embarkedIn = null; e.homeCarrierId = null;
      e.queue = []; e.active = null; e.rallyPoint = null; delete e.freight;
      delete e.serviceTargetId; delete e.stock; delete e.ammo; delete e.cruiseAmmo; delete e.cruiseReadyAt; delete e.defenseAmmo; delete e.defenseReadyAt; delete e.defenseReload;
      delete e.autoDrone; delete e.droneRole;
      delete e.swarmParentId;
      delete e.nuclearEvadeUntil;
      delete e.directUntil; delete e.motionGoal;
      if(e.reaction)e.reaction={low:e.reaction.low,until:e.reaction.until};
      delete e.counterIntelEnabled; delete e.counterIntelState;
      delete e.combatStance; delete e.airfieldOps; delete e.deckTaxi;
      delete e.carrierSlot;delete e.airGroupHold;delete e.landingId;
    } else if (e.order?.targetId && !ids.has(e.order.targetId) && !game.buildings.some(b => b.id === e.order.targetId && visible(b))) {
      // 指令目标是公开资源点时保留；敌军消失后不发送其最新位置。
      if (typeof e.order.targetId === 'number') { e.order = null; e.targetId = null; }
    }
    return e;
  }
  for (const b of game.buildings) if (b.owner !== side && visible(b)) memory.set(b.id, entityView(b));
  for(const [id,b]of memory)if(typeof id==='number'&&b.sabotage?.owner===0&&game.getEntity(id)?.sabotage?.owner!==side)delete b.sabotage;
  for (const [id, b] of memory) if (typeof id === 'number' && game.isVisibleFor(side, b.x, b.y) && !game.buildings.some(e => e.id === id)) memory.delete(id);
  function sites(key) {
    return game[key].map(site => {
      if (game.isVisibleFor(side, site.x, site.y) || site.owner === side || !memory.has(site.id)) {
        const value = copy(site);
        if (!game.isVisibleFor(side, site.x, site.y) && site.owner !== side) { if ('owner' in value) value.owner = null; if ('amount' in value) value.amount = value.max; }
        if ('owner' in value) value.owner = owner(value.owner);
        memory.set(site.id, value);
      }
      return copy(memory.get(site.id));
    });
  }
  // 只同步己方已完工段和亲眼看见的敌壕，保留侦察记录，不公开未施工路线。
  const sections=observedSections(game,side);
  const collapsedTrenches=collapseIds(game,sections,knownDamage(game,side));
  const earthworks=sections.map(([x,y,u,v,s])=>[x,y,u,v,owner(s)]);
  const players=order.map((s,index)=>index===0&&!spectator?{...copy(game.players[s]),side:0,actualSide:s,controlLocked:game.isControlLocked(s)}:{side:index,actualSide:s,faction:game.players[s].faction,eliminated:!!game.players[s].eliminated,controlType:game.players[s].controlType,credits:0,powerIn:0,powerOut:0,controlScore:game.players[s].controlScore,buildQueue:null,readyBuilding:null,abilityCharge:0,abilityCooldown:0,cyberPending:game.players[s].cyberPending?{executeAt:game.players[s].cyberPending.executeAt}:null});
  return {
    ...(game.coop?{coop:copy(game.coop)}:{}),
    battleReport: game.running ? null : (() => { const report = battleReport(game); return report ? { ...report, sides: order.map(s=>report.sides[s]),unitLosses:copyLossBreakdown(report.unitLosses,order), events: report.events.map(e => ({ ...e, owner: owner(e.owner) })) } : null; })(),
    shellCraters:observedCraters(game,side),earthworks,collapsedTrenches,spectator,seatOrder:order,time: game.time, running: game.running, paused: game.paused,
    nuclearWarnings:game.nuclearWarnings().map(w=>({...w,owner:owner(w.owner)})),
    winner: typeof game.winner === 'number' ? owner(game.winner) : game.winner,
    players, units: entities.map(entityView), buildings: [...game.ownedBuildings(side).map(entityView), ...[...memory].filter(([id]) => typeof id === 'number').map(([, b]) => copy(b))],
    ore: sites('ore'), oil: sites('oil'), beacons: sites('beacons'), resourceSites: sites('resourceSites'), fog: packFog(game.fogs[side]),
    projectiles: game.projectiles.filter(p => !p.queued && (p.kind==='nuclear'||game.isVisibleFor(side, p.x, p.y) && game.isVisibleFor(side, p.toX, p.toY))).map(p => ({ ...copy(p), startX:game.isVisibleFor(side,p.startX,p.startY)?p.startX:p.x,startY:game.isVisibleFor(side,p.startX,p.startY)?p.startY:p.y,owner: owner(p.owner), targetId: null, sourceId: null })),
    effects: game.effects.filter(e => e.type==='nuclearBlast'||e.type==='sound'&&e.global||game.isVisibleFor(side, e.x, e.y) && (!Number.isFinite(e.toX) || game.isVisibleFor(side, e.toX, e.toY)) && (e.type!=='sound'||!e.sourceId||!game.getEntity(e.sourceId)||game.canSeeEntity(side,game.getEntity(e.sourceId)))).map(e => ({ ...copy(e), owner: owner(e.owner) }))
  };
}
