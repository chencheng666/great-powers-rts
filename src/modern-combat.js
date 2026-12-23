import { shellImpact } from './shell-craters.js';
import { takeShelter } from './trench-combat.js';
import { caiServiceBerth, caiApproachPoint } from './cai-berths.js';
import { cargoGrounded } from './cargo-airfield.js';
import { isLandingShip,unitMissionReady } from './joint-operations.js';
import { commandEnabled } from './command-doctrines.js';
import { frontlineEnabled, transportWeight } from './frontline-rules.js';
import { FUEL, fuelEnabled, fuelProfile, fuelReadyForAmmo } from './fuel-rules.js';
import { snowLandConnected } from './snow-to-sea.js';
import { unlimitedAmmo } from './commander-sandbox.js';
import { airfieldParking } from './airfield-rules.js';
import { emitBattleSound, weaponSound, impactSound } from './battle-sound.js';
import { UNITS } from './data.js';
import { unitLayer, unitRadius } from './unit-spacing.js';
import { weatherState, hasSignalCover } from './tactical-rules.js';
import { turnToward } from './projectile-flight.js';
import { isLunarRobot } from './lunar-robots.js';
import { battleMetric } from './battle-report.js';
import { DETERRENCE } from './deterrence-rules.js';
import { SUPPLY, ammoStockCost } from './supply-rules.js';
import { weaponsHeld } from './combat-stance.js';
import { isLifeline, harborPlan } from './maritime-logistics.js';
import { legalIslandLanding, islandIndex, islandHarbor } from './island-map.js';
import { watchDepot } from './island-watch.js';
import { carrierSlots, CARRIER_SORTIE_LIMIT, CARRIER_LAUNCH_OFFSET, CARRIER_APPROACH_RADIUS } from './carrier-operations.js';
import { theaterServiceSites, theaterServiceAllowed } from './theater-operations.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const alive = u => u.hp > 0 && !u.embarkedIn;

// 所有阵营和电脑共用同一套弹药、探测、拦截与补给规则。
export const modernCombat = {
  activeUnits(side, type) { return this.ownedUnits(side, type).filter(u => !u.embarkedIn); },

  aircraftServiceSites(u) {
    const rotorDrone = UNITS[u.type].tags.includes('drone');
    return this.ownedBuildings(u.owner).filter(b => (b.type === 'airfield' || rotorDrone && b.type === 'armory') && theaterServiceAllowed(this,b));
  },

  serviceReady(u) {
    return !u.swarmParentId && this.hasPower(u.owner) && this.time - (u.lastDamageAt ?? -10) > 3 && this.time - (u.lastMovedAt ?? -10) >= .5;
  },

  aircraftGrounded(u) {
    if (!UNITS[u.type]?.tags.includes('air')) return false;
    if(u.reinforcement?.cargo)return cargoGrounded(u.reinforcement.cargo);
    if (this.online && typeof u.airfieldGrounded === 'boolean') return u.airfieldGrounded;
    if (u.airfieldOps && ['taxiIn','parked','taxiOut'].includes(u.airfieldOps.phase) && !u.embarkedIn) return true;
    return !!UNITS[u.type]?.tags.includes('air') && !u.embarkedIn && !u.deployment && !u.deckApproach &&
      !['move', 'attackMove', 'attack', 'patrol', 'board'].includes(u.order?.type) && this.time - (u.lastMovedAt ?? -10) >= .5 &&
      this.aircraftServiceSites(u).some(b => distance(b, u) <= b.size * .55 + 24);
  },

  serviceGroundUnit(u, dt, home = null) {
    if (!this.serviceReady(u) || isLunarRobot(this.map, u.type) || UNITS[u.type].tags.some(t => ['air', 'ship', 'logistics'].includes(t))) return false;
    const infantry = UNITS[u.type].tags.includes('infantry');
    home ||= [...this.ownedBuildings(u.owner).filter(b => frontlineEnabled(this)?b.type==='refinery':infantry ? b.type === 'barracks' : ['factory', 'armory'].includes(b.type)),...theaterServiceSites(this,u.owner)].find(b => theaterServiceAllowed(this,b) && distance(b, u) <= b.size * .55 + 40);
    const depot=watchDepot(this,u.owner);
    if(!home && depot && distance(depot,u)<=depot.size*.55+40)home=depot;
    if(home?.id==='island-power'&&!depot)return false;
    if (!home || !theaterServiceAllowed(this,home) || home.hp <= 0 || home.owner !== u.owner || distance(home, u) > home.size * .55 + 40) return false;
    const p = this.players[u.owner], repaired = Math.min((infantry ? 12 : 22) * dt, u.maxHp - u.hp, p.credits / .3);
    u.hp += repaired; p.credits = Math.max(0, p.credits - repaired * .3); battleMetric(this, u.owner, 'repairHP', repaired);
    if (repaired > 0 && this.time >= (u.serviceFXAt || 0)) {
      u.serviceFXAt = this.time + .7;
      this.effects.push({ type: 'shot', style: 'repair', x: home.x, y: home.y, toX: u.x, toY: u.y, targetType: u.type, owner: u.owner, age: 0, duration: .6 });
    }
    return true;
  },

  refillStationAmmo(u, dt) {
    const d = UNITS[u.type];
    if (!d.ammo || isLunarRobot(this.map, u.type) || u.ammo >= d.ammo || !this.serviceReady(u) || !fuelReadyForAmmo(this,u)) return;
    if (isLifeline(this) && d.tags.includes('ship')) {
      const home = this.getEntity(u.order?.homeId), plan = home?.owner === u.owner && home.hp > 0 && home.type === 'dock' ? harborPlan(this,u,home) : null;
      if (!plan?.assigned || plan.waiting || distance(u,plan) > 95) return;
    }
    const interval = d.rearmTime / d.ammo;
    u.rearmProgress = Math.min(interval * 2, u.rearmProgress + dt);
    const cost = d.ammoCost ?? 10;
    while (u.rearmProgress + 1e-9 >= interval && u.ammo < d.ammo && this.players[u.owner].credits >= cost) {
      this.players[u.owner].credits -= cost; u.ammo++; u.rearmProgress = Math.max(0, u.rearmProgress - interval);
      if (d.tags.includes('ship')) battleMetric(this, u.owner, 'portAmmoCost', cost);
    }
  },

  serviceIdleUnit(u, dt) {
    if (u.order || !this.serviceReady(u)) return;
    const tags = UNITS[u.type].tags;
    const atStation = tags.includes('air') ? this.aircraftGrounded(u) : tags.includes('ship') ?
      this.ownedBuildings(u.owner, 'dock').some(b => distance(u, this.navalGoal(b.x, b.y, unitRadius(u) + 10)) <= 115) : this.serviceGroundUnit(u, dt);
    if (atStation) this.refillStationAmmo(u, dt);
  },

  serviceAircraft(u, dt) {
    if(u.swarmParentId)return;
    if (u.hp >= u.maxHp || this.time - (u.lastDamageAt ?? -10) <= 3 || this.time - (u.lastMovedAt ?? -10) < .5 || !this.hasPower(u.owner)) return;
    const home = this.aircraftServiceSites(u).find(b => distance(b, u) <= b.size * .55 + 30 || u.airfieldOps?.phase === 'parked' && u.airfieldOps.homeId === b.id && distance(u, airfieldParking(b,u.airfieldOps.slot)) <= 20);
    if (!home) return;
    const p = this.players[u.owner], repaired = Math.min(22 * dt, u.maxHp - u.hp, p.credits / .3);
    u.hp += repaired; p.credits = Math.max(0, p.credits - repaired * .3); battleMetric(this, u.owner, 'repairHP', repaired);
    if (repaired > 0 && this.time >= (u.serviceFXAt || 0)) {
      u.serviceFXAt = this.time + .7;
      this.effects.push({ type: 'shot', style: 'repair', x: home.x, y: home.y, toX: u.x, toY: u.y, targetType: u.type, owner: u.owner, age: 0, duration: .6 });
    }
  },

  requestResupply(u, home = null) {
    if(u?.type==='supply'&&fuelEnabled(this)&&u.hp>0&&!u.embarkedIn){if(u.order?.type!=='restock'){u.resumeOrder=u.order;u.order={type:'restock'};u.path=[];}return true;}
    if (!u || u.hp <= 0 || u.embarkedIn || ['harvester', 'supply'].includes(u.type) || UNITS[u.type].tags.includes('logistics')) return false;
    if (u.order?.type !== 'rearm') { u.resumeOrder = u.order; u.order = { type: 'rearm' }; u.path = []; u.pathTimer = 0; }
    if (home?.type === 'airfield' && home.hp > 0 && home.owner === u.owner && UNITS[u.type].tags.includes('air')) u.order.homeId = home.id;
    if (home?.type === 'dock' && home.hp > 0 && home.owner === u.owner && UNITS[u.type].tags.includes('ship')) u.order.homeId = home.id;
    return true;
  },

  submarineSurfaced(u) {
    if (u.type !== 'submarine' || u.embarkedIn || u.hp <= 0) return false;
    if(u.fuelServiceId){const supply=this.getEntity(u.fuelServiceId);if(supply?.type==='supplyShip'&&supply.owner===u.owner&&supply.hp>0&&distance(u,supply)<=280&&this.time-(u.lastMovedAt??-10)>=.5)return true;}
    if (u.order && u.order.type !== 'rearm') return false;
    return this.ownedBuildings(u.owner, 'dock').some(home =>
      (!u.order?.homeId || u.order.homeId === home.id) && distance(u, u.order?.type === 'rearm' ? this.shipBerth(u, home) : this.navalGoal(home.x, home.y, unitRadius(u) + 10)) <= 95);
  },

  shipBerth(u, home) {
    if(frontlineEnabled(this)&&u.assignment?.homeId===home.id)return this.frontlineBerth(u,home);
    if (isLifeline(this)) return harborPlan(this,u,home);
    const peers = this.activeUnits(u.owner).filter(v => UNITS[v.type].tags.includes('ship') && v.order?.type === 'rearm' && (!v.order.homeId || v.order.homeId === home.id))
      .sort((a, b) => a.id - b.id);
    const harbor = islandHarbor(this.map, home);
    if (harbor?.berthCount && u.order?.type === 'rearm') return caiServiceBerth(this,u,home,harbor,peers,unitRadius(u));
    const slot = Math.max(0, peers.findIndex(v => v.id === u.id));
    const offset = slot === 0 ? 0 : Math.ceil(slot / 2) * 215 * (slot % 2 ? 1 : -1);
    return this.navalGoal(home.x + (home.owner ? -1 : 1) * (slot >= 7 ? 210 : 0), home.y + offset, unitRadius(u) + 10);
  },

  serviceShip(u, dt, home = null) {
    if (u.hp >= u.maxHp || this.time - (u.lastDamageAt ?? -10) <= 3 || this.time - (u.lastMovedAt ?? -10) < .5 || !this.hasPower(u.owner)) return;
    home ||= this.ownedBuildings(u.owner, 'dock').find(b => distance(u, this.navalGoal(b.x, b.y, unitRadius(u) + 10)) <= 115);
    if (!home || home.owner !== u.owner || home.type !== 'dock' || home.hp <= 0) return;
    if (isLifeline(this)) {
      const plan = harborPlan(this,u,home);
      if (!plan.assigned || plan.waiting || distance(u,plan) > 95) return;
    }
    // 港口泊位沿岸展开，维修不能在远海或持续交火中发生。
    const berth = this.shipBerth(u, home);
    if (berth.waiting) return;
    if (Number.isInteger(berth.slot)) {
      if (distance(u, berth) > 22) return;
    } else if (distance(u, berth) > 95 && distance(u, this.navalGoal(home.x, home.y, unitRadius(u) + 10)) > 115) return;
    const p = this.players[u.owner], repair = Math.min(30 * dt, u.maxHp - u.hp, p.credits / .35);
    u.hp += repair; p.credits = Math.max(0, p.credits - repair * .35); battleMetric(this, u.owner, 'repairHP', repair);
    battleMetric(this,u.owner,'portRepairCost',repair*.35);
    if (repair > 0 && this.time >= (u.serviceFXAt || 0)) {
      u.serviceFXAt = this.time + .7;
      this.effects.push({ type: 'shot', style: 'repair', x: home.x, y: home.y, toX: u.x, toY: u.y, targetType: u.type, owner: u.owner, age: 0, duration: .6 });
    }
  },

  updateElectronicWarfare(dt) {
    const storm = weatherState(this.map, this.time).phase === 'storm';
    for (const u of this.units) {
      if (storm && alive(u) && UNITS[u.type].tags.includes('air') && !hasSignalCover(this, u.owner, u)) u.jammedUntil = this.time + .3;
      u.heat = Math.max(0, (u.heat || 0) - dt * 18);
      if (u.overheated && u.heat < 28) u.overheated = false;
      if (u.embarkedIn) {
        const transport = this.getEntity(u.embarkedIn);
        if (transport?.hp > 0) { u.x = transport.x; u.y = transport.y; }
      }
      if (alive(u) && UNITS[u.type].sonar && this.time >= (u.sonarFXAt || 0)) {
        u.sonarFXAt = this.time + 4;
        emitBattleSound(this, 'sonarPing', u, 'sonar', { sourceId: u.id });
        this.effects.push({ type: 'sonar', sourceId: u.id, x: u.x, y: u.y, size: UNITS[u.type].sonar, owner: u.owner, age: 0, duration: 1.5 });
      }
    }
    for (const plane of this.units.filter(u => alive(u) && u.type === 'ewPlane' && this.time >= u.stunUntil && u.order?.type !== 'rearm' && !this.aircraftGrounded(u))) {
      const active = this.time % 10 < 2.5;
      if (!active) continue;
      for (const target of this.enemyUnits(plane.owner)) {
        if (['aa', 'frigate', 'destroyer'].includes(target.type) && distance(plane, target) <= UNITS.ewPlane.range && this.canSeeEntity(plane.owner, target)) target.ewSuppressedUntil = this.time + .15;
      }
      if (this.time >= (plane.pulseAt || 0)) { plane.pulseAt = this.time + 1; this.effects.push({ type: 'jam', x: plane.x, y: plane.y, size: UNITS.ewPlane.range, owner: plane.owner, age: 0, duration: .8 }); }
    }
    for (const jammer of this.units.filter(u => alive(u) && u.type === 'jammer' && this.time >= u.stunUntil)) {
      const range = UNITS.jammer.range * (this.players[jammer.owner].faction === 'middleeast' ? 1.15 : 1);
      for (const u of this.enemyUnits(jammer.owner)) {
        if (UNITS[u.type].tags.includes('drone') && distance(jammer, u) <= range) u.jammedUntil = this.time + .3;
      }
      if (this.time >= (jammer.pulseAt || 0)) {
        jammer.pulseAt = this.time + 2;
        this.effects.push({ type: 'jam', x: jammer.x, y: jammer.y, size: range, owner: jammer.owner, age: 0, duration: 1.2 });
      }
    }
  },

  laserHeat(u) {
    u.heat = Math.min(100, (u.heat || 0) + 34);
    if (u.heat >= 95) u.overheated = true;
  },

  launchProjectile(source, target, amount, style, { delay = 0 } = {}) {
    if (style === 'carrier') {
      const flights = this.projectiles.filter(p => !p.finished && p.sourceId === source.id && p.kind === 'wing').length;
      if (flights >= source.wing || source.wing <= 0) return false;
    }
    const kind = style === 'ballistic' ? 'ballistic' : style === 'bomber' ? 'bomb' : style === 'carrier' ? 'wing' : style === 'rocket' ? 'rocket' : ['submarine', 'antiSub'].includes(style) ? 'torpedo' : style === 'loiterer' ? 'loitering' : 'missile';
    this.projectiles.push({ id: this.nextProjectileId++, kind, owner: source.owner, sourceId: source.id, targetId: target.id, targetType: target.type, x: source.x, y: source.y, startX: source.x, startY: source.y, toX: target.x, toY: target.y, angle: Math.atan2(target.y - source.y, target.x - source.x), age: 0, jam: 0, amount, hp: kind === 'wing' ? 90 : 38, speed: kind === 'wing' ? 185 : kind === 'torpedo' ? 155 : kind === 'rocket' ? 300 : kind === 'missile' ? 360 : 185, returning: false });
    const p = this.projectiles.at(-1);
    if (kind === 'rocket' && delay > 0) { p.queued = true; p.launchDelay = delay; }
    if(kind==='ballistic'){p.hp=70;p.speed=120;}
    if (kind === 'torpedo') {
      // 艇首沿当前艇身方向发射，然后按原有目标进行有限角速度转弯。
      const offset = style === 'submarine' ? 6.2 * 8 : source.type === 'destroyer' ? 55 : 32;
      p.x = p.startX = Math.max(0, Math.min(this.world.width, source.x + Math.cos(source.angle) * offset));
      p.y = p.startY = Math.max(0, Math.min(this.world.height, source.y + Math.sin(source.angle) * offset));
      p.angle = source.angle;
    }
    p.sourceHeight = UNITS[source.type]?.tags.includes('jet') && !this.aircraftGrounded(source) ? 95 : source.type === 'helicopter' ? 45 : source.type === 'destroyer' ? 35 : 20;
    p.targetHeight = UNITS[target.type]?.tags.includes('jet') && !this.aircraftGrounded(target) ? 95 : target.type === 'helicopter' ? 45 : UNITS[target.type]?.tags.includes('drone') ? 25 : 12;
    const airborne = entity => entity.kind === 'unit' && UNITS[entity.type]?.tags.includes('air') && !this.aircraftGrounded(entity);
    p.flightRole = airborne(source) ? airborne(target) ? 'air-to-air' : 'air-to-ground' : 'surface';
    if (kind === 'bomb') { p.toX = p.x; p.toY = p.y; p.fallDuration = 1.1; }
    if (style === 'submarine') source.exposedUntil = this.time + 4;
    if (!p.queued) emitBattleSound(this, weaponSound(style, target), source, 'launch', { sourceId: source.id });
    return true;
  },

  updateProjectiles(dt) {
    // 平静时跳过全场拦截手扫描，发射后的下一步仍按原顺序拦截。
    if (!this.projectiles.length) return;
    const list = [...this.projectiles];
    // 优先拦截入境弹药；与普通射击共享射击间隔及弹药，不能同时无限输出。
    for (const defender of this.units.filter(u => alive(u) && !weaponsHeld(u) && this.time >= u.stunUntil && u.fireTimer <= 0)) {
      const d = UNITS[defender.type];
      if (!['abm', 'laser', 'aa', 'frigate', 'destroyer', 'fighter', 'aegis', 'navalFighter'].includes(defender.type) || defender.ewSuppressedUntil > this.time || defender.overheated || d.ammo && defender.ammo <= 0 || defender.order?.type === 'rearm') continue;
      if(defender.type==='abm'&&(!this.hasPower(defender.owner)||!this.hasBuilding(defender.owner,'radar')))continue;
      const target = list.filter(p => p.hp > 0 && !p.finished && !p.queued && (p.flightRole !== 'sub-launched' || p.age >= .85) && !this.isAlly(p.owner,defender.owner) && (defender.type==='abm'?['ballistic','nuclear'].includes(p.kind):!['ballistic','nuclear'].includes(p.kind)) && (p.kind!=='nuclear'||p.age>=DETERRENCE.flight*DETERRENCE.terminal) && !['rocket', 'torpedo', 'bomb'].includes(p.kind) && !(defender.type === 'laser' && p.kind === 'wing') && !(['fighter', 'aegis', 'navalFighter'].includes(defender.type) && p.kind !== 'wing') && distance(defender, p) <= d.range && (p.kind==='nuclear'||this.isVisibleFor(defender.owner, p.x, p.y))).sort((a, b) => distance(defender, a) - distance(defender, b))[0];
      if (!target) continue;
      target.hp -= d.damage * (['laser','abm'].includes(defender.type) ? 1 : 1.8);
      defender.fireTimer = d.cooldown;
      defender.turretAngle = Math.atan2(target.y - defender.y, target.x - defender.x);
      if (d.ammo && !unlimitedAmmo(this, defender)) defender.ammo--;
      if (defender.type === 'laser') this.laserHeat(defender);
      this.effects.push({ type: 'shot', x: defender.x, y: defender.y, toX: target.x, toY: target.y, sourceType: defender.type, targetType: target.kind === 'wing' ? 'fighter' : 'drone', style: defender.type === 'laser' ? 'laser' : 'aa', owner: defender.owner, age: 0, duration: .2 });
      emitBattleSound(this, defender.type, defender, 'launch', { sourceId: defender.id });
    }
    for (const p of list) {
      if(p.kind==='nuclear'){this.updateNuclearProjectile(p,dt);continue;}
      let flightDt = dt;
      if (p.queued) {
        const launcher = this.getEntity(p.sourceId);
        if (!launcher || !alive(launcher)) { p.finished = true; continue; }
        const wait = Math.min(dt, p.launchDelay); p.launchDelay = Math.max(0, p.launchDelay - wait);
        if (p.launchDelay > .000001) continue;
        flightDt -= wait; p.queued = false;
        const angle = Math.atan2(p.toY - launcher.y, p.toX - launcher.x), lateral = p.tubeOffset || 0;
        p.x = p.startX = launcher.x - Math.sin(angle) * lateral;
        p.y = p.startY = launcher.y + Math.cos(angle) * lateral; p.angle = angle;
        launcher.lastFireAt = this.time;
        emitBattleSound(this, 'rocket', launcher, 'launch', { sourceId: launcher.id });
      }
      p.age += flightDt;
      if (p.flightRole === 'sub-launched') { if(p.age < .85)continue; flightDt=Math.min(flightDt,p.age-.85); }
      if (p.hp <= 0) { this.finishProjectile(p, true); continue; }
      const source = this.getEntity(p.sourceId), target = this.getEntity(p.targetId);
      const jammed = ['loitering', 'missile', 'wing'].includes(p.kind) && (weatherState(this.map, this.time).phase === 'storm' && !hasSignalCover(this, p.owner, p) || this.enemyUnits(p.owner, 'jammer').some(u => this.time >= u.stunUntil && distance(u, p) <= UNITS.jammer.range * (this.players[u.owner].faction === 'middleeast' ? 1.15 : 1)));
      if (jammed) p.jam += dt;
      else p.jam = Math.max(0, p.jam - dt * .25);
      if (p.jam >= 1.1 && p.kind !== 'wing') { this.finishProjectile(p, true); continue; }
      if (p.returning) {
        if (!source || source.hp <= 0) { this.finishProjectile(p, true); continue; }
        p.toX = source.x; p.toY = source.y;
      } else if (!['ballistic', 'rocket', 'bomb'].includes(p.kind) && !jammed && target?.hp > 0 && this.canSeeEntity(p.owner, target)) {
        p.toX = target.x; p.toY = target.y;
      }
      const remaining = distance(p, { x: p.toX, y: p.toY }), step = p.speed * flightDt * (jammed ? .5 : 1);
      const heading = Math.atan2(p.toY - p.y, p.toX - p.x);
      p.angle = ['wing', 'missile', 'loitering', 'torpedo'].includes(p.kind) ? turnToward(p.angle, heading, (p.kind === 'torpedo' ? 2 : p.kind === 'wing' ? 2.2 : 5) * dt) : heading;
      const blastRadius=p.kind==='ballistic'?105:p.kind==='rocket'?65:p.kind==='bomb'?UNITS.bomber.splash:0;
      if(blastRadius){
        const eta=p.kind==='bomb'?p.fallDuration-p.age:(remaining-8)/p.speed;
        if(eta>0 && eta<=.3)takeShelter(this,p.owner,p.toX,p.toY,blastRadius,.36);
      }
      if (p.kind === 'bomb' && p.fallDuration && p.age < p.fallDuration) continue;
      if (remaining > step + 8) { p.x += Math.cos(p.angle) * step; p.y += Math.sin(p.angle) * step; }
      else if (p.returning) this.finishProjectile(p, false);
      else {
        const hit = entity => {
          const record = { target: entity, amount: p.amount, side: p.owner, sourceId:p.sourceId, stun: 0 };
          if (this.collectingHits) this.pendingHits.push(record); else this.applyHit(record);
        };
        if (blastRadius) {
          takeShelter(this,p.owner,p.toX,p.toY,blastRadius);
          if(p.amount>=12)shellImpact(this,p.toX,p.toY,p.kind==='ballistic'?38:p.kind==='bomb'?24:15,p.owner);
          for (const entity of [...this.units, ...this.buildings]) {
            if (this.isAlly(entity.owner,p.owner) || !alive(entity) || entity.kind === 'unit' && (UNITS[entity.type].tags.includes('submerged') || UNITS[entity.type].tags.includes('air') && !this.aircraftGrounded(entity))) continue;
            const gap = distance(entity, { x: p.toX, y: p.toY });
            if (gap <= blastRadius) {
              const record = { target: entity, amount: p.amount * (1 - gap / (p.kind==='ballistic'?175:100)), side: p.owner, sourceId:p.sourceId, stun: 0 };
              if (this.collectingHits) this.pendingHits.push(record); else this.applyHit(record);
            }
          }
        } else if (target?.hp > 0 && !target.embarkedIn && distance(target, { x: p.toX, y: p.toY }) < 45 && (!UNITS[target.type]?.tags.includes('submerged') || this.canSeeEntity(p.owner, target))) hit(target);
        if(['missile','loitering'].includes(p.kind) && !UNITS[p.targetType]?.tags.includes('air')){
          takeShelter(this,p.owner,p.toX,p.toY,44);
          if(p.amount>=12)shellImpact(this,p.toX,p.toY,13,p.owner);
        }
        emitBattleSound(this, impactSound({ type: p.targetType }, p.kind), { x: p.toX, y: p.toY, owner: p.owner }, 'impact');
        this.effects.push({ type: 'explosion', x: p.toX, y: p.toY, targetType: p.targetType, size: p.kind === 'ballistic' ? 85 : p.kind === 'rocket' ? 42 : 24, owner: p.owner, age: 0, duration: p.kind==='ballistic'?1.2:.7 });
        if (p.kind === 'wing' && source?.hp > 0) p.returning = true;
        else this.finishProjectile(p, false);
      }
      if (p.age > 22) this.finishProjectile(p, p.kind === 'wing');
    }
    this.projectiles = this.projectiles.filter(p => !p.finished);
  },

  finishProjectile(p, intercepted) {
    if (p.finished) return;
    p.finished = true;
    if (intercepted) {
      emitBattleSound(this, 'intercept', p, 'impact');
      this.effects.push({ type: 'hit', x: p.x, y: p.y, targetType: p.kind === 'wing' ? 'fighter' : 'drone', owner: p.owner, age: 0, duration: .4 });
      if (p.kind === 'wing') {
        const source = this.getEntity(p.sourceId);
        if (source) source.wing = Math.max(0, source.wing - 1);
      }
    }
  },

  updateGroundRearm(u, dt) {
    const d = UNITS[u.type], naval = d.tags.includes('ship');
    if (!naval) {
      // 已在保障圈内的部队原地等补弹，不再与补给车相向追逐。
      const truck = this.activeUnits(u.owner, 'supply').find(s => s.stock >= 8 && distance(s, u) <= UNITS.supply.range && s.order?.type !== 'restock' && this.hasLineOfFire(s, u));
      const price = d.ammo && u.ammo < d.ammo ? d.ammoCost ?? 10 : 1;
      if (truck && this.players[u.owner].credits >= price) { u.path = []; return; }
    }
    let homes = this.ownedBuildings(u.owner).filter(b => naval ? b.type === 'dock' : frontlineEnabled(this)?b.type==='refinery':d.tags.includes('infantry') ? b.type === 'barracks' : ['factory', 'armory'].includes(b.type));
    if(!naval)homes=[...homes,...theaterServiceSites(this,u.owner)].filter(b=>theaterServiceAllowed(this,b));
    if(!naval && this.map.islands){const depot=watchDepot(this,u.owner);if(depot)homes.push(depot);homes=homes.filter(b=>islandIndex(this.map,b)===islandIndex(this.map,u));}
    const home = homes.find(b => b.id === u.order?.homeId) || homes.sort((a, b) => distance(a, u) - distance(b, u))[0];
    if (naval && u.order?.type === 'rearm' && home) u.order.homeId = home.id;
    if (!home) return;
    const berth = naval ? this.shipBerth(u, home) : home;
    const docking = Number.isInteger(berth.slot);
    const approach = docking && caiApproachPoint(u, berth, home);
    if (approach) {
      u.rearmProgress = 0;
      this.moveUnit(u, this.navalGoal(approach.x,approach.y,unitRadius(u)+10), dt, 14);
      return;
    }
    if (distance(u, berth) > (docking ? 22 : naval ? 75 : home.size * .55 + 40)) { u.rearmProgress = 0; this.moveUnit(u, berth, dt, docking ? 14 : naval ? 48 : home.size * .55 + 24); return; }
    if (docking) u.angle = berth.angle;
    if (naval && berth.waiting) { u.rearmProgress = 0; return; }
    if (!this.hasPower(u.owner)) return;
    if (naval) this.serviceShip(u, dt, home);
    else this.serviceGroundUnit(u, dt, home);
    if (!this.serviceReady(u)) return;
    this.refillStationAmmo(u, dt);
    if (u.type === 'carrier' && !this.carrierAircraft(u).length && u.wing < d.wing && this.players[u.owner].credits >= 150) {
      u.wingRearm = (u.wingRearm || 0) + dt;
      if (u.wingRearm >= 8) { u.wing++; u.wingRearm = 0; this.players[u.owner].credits -= 150; }
    }
    if ((!d.ammo || u.ammo === d.ammo) && u.hp >= u.maxHp - .01 && this.fuelServiceComplete(u) && (u.type !== 'carrier' || (this.carrierAircraft(u).length || u.wing === d.wing) && (u.defenseAmmo ?? 12) === 12)) {
      this.restoreCombatOrder(u);
      if (naval && !u.order) {
        // 空闲舰艇离开整备泊位，给后续伤舰留下进港空间。
        const goal = docking
          ? this.navalGoal(berth.x+Math.cos(berth.angle)*200,berth.y+Math.sin(berth.angle)*200,unitRadius(u))
          : this.navalGoal(berth.x + (u.owner ? -1 : 1) * 300, home.y + (u.id % 5 - 2) * 210, unitRadius(u));
        const exit=this.findSpawn(goal.x,goal.y,u.type);
        u.order=exit?{type:'move',...exit}:null;
        u.path = []; u.pathTimer = 0;
      }
    }
  },

  restoreCombatOrder(u) {
    battleMetric(this, u.owner, 'resupplies', 1);
    delete u.fuelReturn;delete u.fuelServiceId;
    u.order = u.resumeOrder; u.resumeOrder = null; u.rearmProgress = 0;
  },

  updateSupply(u, dt) {
    const p = this.players[u.owner],depot=watchDepot(this,u.owner);
    const home = [...this.ownedBuildings(u.owner,frontlineEnabled(this)?'refinery':'factory'),...theaterServiceSites(this,u.owner),...(depot?[depot]:[])].filter(b=>theaterServiceAllowed(this,b)&&(!this.map.islands||islandIndex(this.map,b)===islandIndex(this.map,u))).sort((a, b) => distance(a, u) - distance(b, u))[0];
    const manualMove = ['move', 'attackMove'].includes(u.order?.type);
    if (u.stock < 8 && home && !manualMove) {
      if (u.order?.type !== 'restock') { u.resumeOrder = u.order; u.order = { type: 'restock' }; }
    }
    if (u.order?.type === 'restock') {
      if (!home) { this.restoreCombatOrder(u); return; }
      if (distance(u, home) > home.size * .55 + 40) { u.rearmProgress = 0; this.moveUnit(u, home, dt, home.size * .55 + 24); return; }
      if (!this.hasPower(u.owner) || p.credits < SUPPLY.restockPrice) return;
      u.rearmProgress += dt;
      if (u.rearmProgress >= SUPPLY.restockTime && this.fuelServiceComplete(u)) { p.credits -= SUPPLY.restockPrice; u.stock = UNITS.supply.stock; this.restoreCombatOrder(u); }
      return;
    }
    if (u.stock <= 0) {
      u.serviceTargetId = null;
      if (this.patrolStep(u, dt)) return;
      if (manualMove) {
        if (distance(u, u.order) > 10) this.moveUnit(u, u.order, dt, 8);
        else u.order = null;
      }
      return;
    }
    const eligible = v => v !== u && v.type !== 'supply' && !UNITS[v.type].tags.some(t => ['air', 'ship', 'harvester', 'logistics'].includes(t));
    const needs = v => eligible(v) && (p.credits > 0 && (v.hp < v.maxHp - .01 || !isLunarRobot(this.map, v.type) && UNITS[v.type].ammo && v.ammo < UNITS[v.type].ammo) || isLunarRobot(this.map, v.type) && v.order?.type === 'rearm' && v.battery < 100 && this.hasPower(u.owner)) || v!==u&&u.fuelStock>0&&fuelProfile(this,v)?.domain==='land'&&(v.fuel<60||v.fuelReturn&&v.fuel<FUEL.ready);
    const units = this.activeUnits(u.owner), nearby = units.filter(v => eligible(v) && distance(u, v) <= UNITS.supply.range && this.hasLineOfFire(u, v));
    // 范围补弹按同一脉冲覆盖所有单位；多个补给车不能在同一时刻无限叠加。
    u.serviceTimer = Math.max(0, (u.serviceTimer || 0) - dt);
    if (u.serviceTimer <= 1e-9) {
      u.serviceTimer = SUPPLY.pulse;
      const empty = nearby.filter(v => fuelReadyForAmmo(this,v) && !isLunarRobot(this.map, v.type) && UNITS[v.type].ammo && v.ammo < UNITS[v.type].ammo && this.time - (v.suppliedAmmoAt ?? -100) + 1e-9 >= SUPPLY.pulse)
        .sort((a, b) => a.ammo / UNITS[a.type].ammo - b.ammo / UNITS[b.type].ammo || a.id - b.id);
      for (const v of empty) {
        const cost = UNITS[v.type].ammoCost ?? 10, stock = ammoStockCost(v.type, UNITS[v.type].tags);
        if (u.stock < stock || p.credits < cost) continue;
        u.stock -= stock; p.credits -= cost; v.ammo++; v.suppliedAmmoAt = this.time;
        if (v.order?.type === 'rearm' && fuelReadyForAmmo(this,v) && v.hp >= v.maxHp - .01 && v.ammo >= Math.ceil(UNITS[v.type].ammo / 2)) this.restoreCombatOrder(v);
        if (this.time >= (v.supplyFXAt || 0)) {
          v.supplyFXAt = this.time + 2;
          this.effects.push({ type: 'shot', style: 'repair', x: u.x, y: u.y, toX: v.x, toY: v.y, sourceType: 'supply', targetType: v.type, owner: u.owner, age: 0, duration: .5 });
        }
      }
    }
    const damaged = nearby.filter(v => v.hp < v.maxHp - .01 && this.time - (v.lastDamageAt ?? -10) > 3 && v.suppliedRepairAt !== this.time);
    const share = SUPPLY.repairRate * dt / Math.max(1, damaged.length);
    for (const v of damaged) {
      const repair = Math.max(0, Math.min(share, v.maxHp - v.hp, p.credits / SUPPLY.repairPrice, u.stock / SUPPLY.repairStock));
      v.hp += repair; if (v.maxHp - v.hp < 1e-6) v.hp = v.maxHp;
      p.credits = Math.max(0, p.credits - repair * SUPPLY.repairPrice); u.stock = Math.max(0, u.stock - repair * SUPPLY.repairStock);
      if (repair > 0) {
        v.suppliedRepairAt = this.time; battleMetric(this, v.owner, 'repairHP', repair);
        if (this.time >= (v.supplyFXAt || 0)) {
          v.supplyFXAt = this.time + 2;
          this.effects.push({ type: 'shot', style: 'repair', x: u.x, y: u.y, toX: v.x, toY: v.y, sourceType: 'supply', targetType: v.type, owner: u.owner, age: 0, duration: .5 });
        }
      }
    }
    if (['move', 'attackMove'].includes(u.order?.type)) {
      u.serviceTargetId = null;
      if (distance(u, u.order) > 10) { this.moveUnit(u, u.order, dt, 8); return; }
      u.order = null;
    }
    // 手动巡逻优先于自动追车；仍按原规则为途经范围内的友军补给。
    if (this.patrolStep(u, dt)) { u.serviceTargetId = null; return; }
    // 圈内仍有任务时保持位置，避免修好一辆又追另一辆造成整支纵队堵塞。
    if (nearby.some(needs)) { u.serviceTargetId = null; u.path = []; return; }
    if (u.autoSupply !== false && (p.credits > 0 || this.hasPower(u.owner))) {
      let target = this.getEntity(u.serviceTargetId);
      if (target && (!u.serviceProgress || this.time - u.serviceProgress.at >= SUPPLY.stuckTimeout)) {
        if (u.serviceProgress && distance(u, u.serviceProgress) < 20) {
          u.serviceSkipId = target.id; u.serviceSkipUntil = this.time + 8; target = null; u.path = [];
        } else u.serviceProgress = { x: u.x, y: u.y, at: this.time };
      }
      if (!target || target.owner !== u.owner || !alive(target) || !needs(target) || distance(u, target) > SUPPLY.searchRadius) target = null;
      if (!target && this.time >= (u.serviceSearchAt || 0)) {
        u.serviceSearchAt = this.time + SUPPLY.searchInterval;
        const candidates = units.filter(v => needs(v) && distance(u, v) <= SUPPLY.searchRadius && !(v.id === u.serviceSkipId && u.serviceSkipUntil > this.time) && this.time - (v.lastDamageAt ?? -10) > 3 && this.time - (v.lastFireAt ?? -10) > 3).sort((a, b) => distance(u, a) - distance(u, b) || a.id - b.id);
        target = candidates.find(v => {
          if (units.some(s => s.type === 'supply' && s !== u && s.serviceTargetId === v.id && s.autoSupply !== false)) return false;
          const path = this.findPath(u, v, UNITS.supply.range * .75);
          return path.length && distance(path.at(-1), v) <= UNITS.supply.range;
        }) || null;
        if (target) u.serviceProgress = { x: u.x, y: u.y, at: this.time };
      }
      u.serviceTargetId = target?.id ?? null;
      if (target && this.time - (target.lastDamageAt ?? -10) > 3 && this.time - (target.lastFireAt ?? -10) > 3) {
        this.moveUnit(u, target, dt, UNITS.supply.range * .8);
      }
    }
  },

  transportLoad(transport) {
    return (transport.passengers || []).reduce((total, id) => {
      const u = this.getEntity(id); return total + (u && u.hp > 0 ? transportWeight(this,u,transport) : 0);
    }, 0);
  },

  canBoardTransport(u, transport) {
    if (!u || !transport || u === transport || u.kind !== 'unit' || transport.hp <= 0 || u.hp <= 0 || u.owner !== transport.owner || u.embarkedIn || transport.embarkedIn || !UNITS[transport.type].capacity || UNITS[u.type].capacity) return false;
    const tags = UNITS[u.type].tags, weight = transportWeight(this,u,transport);
    if (transport.type === 'carrier') return tags.includes('deck') && (u.homeCarrierId === transport.id || this.carrierAircraft(transport).length < UNITS.carrier.capacity) && transport.passengers.length < UNITS.carrier.capacity;
    if (tags.some(t => ['air', 'ship'].includes(t)) || transport.type === 'apc' && !tags.includes('infantry')) return false;
    return this.transportLoad(transport) + weight <= UNITS[transport.type].capacity + 1e-9;
  },

  transportGrounded(transport) {
    if (transport.type === 'carrier') return this.time - (transport.lastMovedAt ?? -10) >= 1;
    if(isLandingShip(transport.type)&&commandEnabled(this))return this.time-(transport.lastMovedAt??-10)>=.5;
    if (transport.type !== 'airlift') return true;
    return !this.isGroundBlocked(transport.x, transport.y, 35) && this.time - (transport.lastMovedAt ?? -10) >= .5 && !this.buildings.some(b => b.hp > 0 && distance(b, transport) < b.size * .5 + 35);
  },

  boardTransport(u, dt) {
    const transport = this.getEntity(u.order.targetId);
    if (!this.canBoardTransport(u, transport)) {
      if(transport?.type==='carrier'&&transport.landingId===u.id)transport.landingId=null;
      u.deckApproach=null;u.order = null; return;
    }
    if (isLandingShip(transport.type)) {
      if(commandEnabled(this)&&!this.transportGrounded(transport))return;
      const shore = frontlineEnabled(this)?this.landingBoardingPoint(u,transport):this.resolveMoveGoal(u, transport.x, transport.y);
      if(!shore)return;
      if (distance(shore, transport) > 145 || !this.canOccupyUnit(u, shore)) return;
      if (distance(u, transport) > 150) { this.moveUnit(u, shore, dt, 12); return; }
    } else {
      if (!this.transportGrounded(transport)) { if (transport.type === 'carrier') u.deckApproach = null; return; }
      // 固定翼在舰艉外接管着舰，不能要求先飞进小于转弯半径的舰体中心。
      if (distance(u, transport) > (transport.type==='carrier'?CARRIER_APPROACH_RADIUS:65)) { this.moveUnit(u, transport, dt, 45); return; }
    }
    if (transport.type === 'carrier') {
      const landing = this.getEntity(transport.landingId);
      if (landing?.hp > 0 && landing !== u && landing.deckApproach?.until > this.time) return;
      if (!u.deckApproach && transport.passengers.some(id => { const p=this.getEntity(id);return p?.hp>0&&p.deckTaxi&&p.deckTaxi.phase!=='queued'; })) return;
      if (!u.deckApproach || u.deckApproach.carrierId !== transport.id) {
        u.deckApproach = { carrierId: transport.id, start: this.time, until: this.time + 2.4 };
        transport.landingId = u.id;
      }
      this.moveUnit(u, transport, dt, 16);
      if (this.time < u.deckApproach.until) return;
      const slots=this.assignCarrierSlots(transport),used=new Set(slots.values());
      const slot=u.homeCarrierId===transport.id?slots.get(u.id):Array.from({length:UNITS.carrier.capacity},(_,i)=>i).find(i=>!used.has(i));
      if(slot===undefined){u.deckApproach=null;transport.landingId=null;u.order=null;return;}
      u.homeCarrierId = transport.id;u.carrierSlot=slot; u.deckApproach = null; transport.landingId = null;
      u.deckTaxi = { phase: 'in', progress: 0, launch: false };
    }
    transport.passengers.push(u.id); u.embarkedIn = transport.id; u.order = null; u.path = [];
    u.x = transport.x; u.y = transport.y;
    this.selected = this.selected.filter(id => id !== u.id);
    this.fogTimer = 0; this.events.selection?.();
  },

  unloadTransport(transport, emergency = false, step = false) {
    if (!transport || !UNITS[transport.type]?.capacity || !transport.passengers) return 0;
    if (transport.type === 'carrier') return this.launchDeckAircraft(transport, emergency);
    if (!emergency && (!this.transportGrounded(transport) || ['move', 'attackMove', 'patrol'].includes(transport.order?.type))) {
      if (transport.owner === 0) this.events.notice?.('运输单位需要在安全位置停驻后卸载');
      return 0;
    }
    if(this.map.islands && isLandingShip(transport.type) && !emergency && !step){
      transport.unloadQueue=!transport.unloadQueue;
      this.events.notice?.(transport.unloadQueue?'登陆卸载已排队，若无合法沙滩请取消后重新靠岸':'已取消后续卸载，未下船部队仍在舰内');
      return 0;
    }
    let unloaded = 0;
    for (const id of [...transport.passengers]) {
      const passenger = this.getEntity(id);
      if (!passenger || passenger.hp <= 0) { transport.passengers = transport.passengers.filter(value => value !== id); continue; }
      let spot = null;
      for (let n = 0; n < 180; n++) {
        const angle = n * 2.399963, reach = 50 + Math.floor(n / 12) * 12;
        const candidate = { x: transport.x + Math.cos(angle) * reach, y: transport.y + Math.sin(angle) * reach };
        if ((!this.map.islands || !isLandingShip(transport.type) || legalIslandLanding(this.map,candidate)) && this.canOccupyUnit(passenger, candidate) && !this.units.some(v => alive(v) && unitLayer(v) === 'ground' && distance(v, candidate) < unitRadius(v) + unitRadius(passenger) + 4)) { spot = candidate; break; }
      }
      if (!spot && !emergency) continue;
      passenger.embarkedIn = null;
      if (spot) { passenger.x = spot.x; passenger.y = spot.y; if (emergency) { passenger.hp *= .5; passenger.lastDamageAt = this.time; } unloaded++; }
      else this.damage(passenger, passenger.maxHp * 3, transport.lastAttacker ?? null);
      transport.passengers = transport.passengers.filter(value => value !== id);
      if(this.map.islands && !emergency)break;
    }
    if (unloaded) { this.fogTimer = 0; this.events.selection?.(); }
    if (!emergency && transport.owner === 0 && (!step || !unloaded && !transport.unloadBlocked)) this.events.notice?.(unloaded ? `${unloaded} 个作战单位已卸载` : '周围没有安全的陆地卸载位置，请靠近标记沙滩或取消卸载');
    if(step)transport.unloadBlocked=!unloaded;
    return unloaded;
  },

  updateLandingUnload(transport) {
    if(!isLandingShip(transport.type)||!transport.unloadQueue)return;
    if(['move','attackMove','patrol'].includes(transport.order?.type)){transport.unloadQueue=false;return;}
    if(this.time>=(transport.nextUnloadAt||0)){
      this.unloadTransport(transport,false,true);transport.nextUnloadAt=this.time+.75;
      if(!transport.passengers.length)transport.unloadQueue=false;
    }
  },

  carrierAircraft(carrier) { return this.ownedUnits(carrier.owner).filter(u => UNITS[u.type].tags.includes('deck') && u.homeCarrierId === carrier.id); },

  carrierArrivals(carrier) {
    return this.ownedUnits(carrier.owner).filter(plane =>
      UNITS[plane.type].tags.includes('deck') && !plane.embarkedIn &&
      plane.homeCarrierId !== carrier.id && plane.order?.type === 'board' && plane.order.targetId === carrier.id);
  },

  carrierFreeBerths(carrier) {
    return Math.max(0, UNITS.carrier.capacity - this.carrierAircraft(carrier).length - this.carrierArrivals(carrier).length);
  },

  idleCarrierAircraft(carrier) {
    const free = this.carrierFreeBerths(carrier);
    if (!free) return [];
    return this.ownedUnits(carrier.owner)
      .filter(plane => !plane.homeCarrierId && !plane.order && !plane.orderQueue?.length && this.canBoardTransport(plane, carrier))
      .sort((a, b) => distance(a, carrier) - distance(b, carrier) || a.id - b.id)
      .slice(0, free);
  },

  assignNewCarrierAircraft(plane) {
    const carrier = this.ownedUnits(plane.owner, 'carrier')
      .filter(ship => this.canBoardTransport(plane, ship) && this.carrierFreeBerths(ship) > 0)
      .sort((a, b) => distance(a, plane) - distance(b, plane) || a.id - b.id)[0];
    if (!carrier) return null;
    plane.order = { type: 'board', targetId: carrier.id };
    return carrier;
  },

  assignCarrierSlots(carrier) {
    const planes=this.carrierAircraft(carrier),slots=carrierSlots(planes);
    for(const plane of planes)plane.carrierSlot=slots.get(plane.id);
    return slots;
  },

  recallCarrierAircraft(carrier) {
    if(carrier?.type!=='carrier'||carrier.hp<=0)return false;
    carrier.airGroupHold = true;
    for (const plane of this.idleCarrierAircraft(carrier)) {
      plane.order = { type: 'board', targetId: carrier.id };
      plane.path = [];
    }
    for(const plane of this.carrierAircraft(carrier)){
      if(plane.embarkedIn===carrier.id){
        if(plane.deckTaxi?.phase==='out')plane.deckTaxi={phase:'in',progress:1-plane.deckTaxi.progress,launch:false,reversing:true};
        else if(plane.deckTaxi?.phase==='queued')plane.deckTaxi=null;
        else if(plane.deckTaxi)plane.deckTaxi.launch=false;
      }else{this.requestResupply(plane);plane.orderQueue=[];}
      plane.resumeOrder=null;
    }
    this.events.selection?.();return true;
  },

  returnToCarrier(u, dt) {
    const carrier = this.getEntity(u.homeCarrierId);
    if (!carrier || carrier.hp <= 0 || carrier.owner !== u.owner || carrier.type !== 'carrier') { u.homeCarrierId = null;delete u.carrierSlot; return false; }
    if (!this.transportGrounded(carrier)) u.deckApproach = null;
    if (distance(u, carrier) > CARRIER_APPROACH_RADIUS) { this.moveUnit(u, carrier, dt, 45); return true; }
    const order = u.order; u.order = { type: 'board', targetId: carrier.id };
    this.boardTransport(u, dt);
    if (!u.embarkedIn) u.order = order;
    return true;
  },

  launchDeckAircraft(carrier, emergency = false, onlyId = null) {
    if (!emergency && (!this.transportGrounded(carrier) || !this.hasPower(carrier.owner))) return 0;
    if (!emergency && this.projectiles.some(p => !p.finished && p.kind === 'wing' && p.sourceId === carrier.id)) return 0;
    if(!emergency)carrier.airGroupHold=false;
    let count = 0;
    for (const id of [...carrier.passengers]) {
      if (onlyId !== null && id !== onlyId) continue;
      const plane = this.getEntity(id);
      if (!plane || plane.hp <= 0) { carrier.passengers = carrier.passengers.filter(v => v !== id); continue; }
      if (!emergency && (!fuelReadyForAmmo(this,plane) || plane.ammo < UNITS[plane.type].ammo || plane.hp < plane.maxHp - .01)) continue;
      if (!emergency) {
        if (plane.deckTaxi?.phase === 'in') plane.deckTaxi.launch = true;
        else if (!plane.deckTaxi) plane.deckTaxi = { phase: 'queued', progress: 0, launch: true };
        count++;
        continue;
      }
      const angle = carrier.angle + count * .32;
      const goal = this.resolveMoveGoal(plane, carrier.x + Math.cos(angle) * 230, carrier.y + Math.sin(angle) * 230);
      plane.embarkedIn = null; plane.x = carrier.x; plane.y = carrier.y;
      plane.deckTaxi = null;
      plane.angle = plane.turretAngle = angle;
      plane.deployment = { buildingId: carrier.id, start: this.time, until: this.time + 2.6, fromX: plane.x, fromY: plane.y, ...goal };
      if (emergency) { plane.hp *= .5; plane.homeCarrierId = null;delete plane.carrierSlot; plane.lastDamageAt = this.time; }
      this.restoreCombatOrder(plane);
      carrier.passengers = carrier.passengers.filter(v => v !== id); count++;
    }
    if (count) { this.fogTimer = 0; this.events.selection?.(); }
    return count;
  },

  updateCarrierAirGroup(carrier, dt) {
    const assigned=this.carrierAircraft(carrier);this.assignCarrierSlots(carrier);
    if (!this.hasPower(carrier.owner) || !this.transportGrounded(carrier) || this.time - (carrier.lastDamageAt ?? -10) <= 3) return;
    // 每次只允许一架飞机占用甲板滑行通道，舰体移动时自然暂停。
    const deckPlanes = carrier.passengers.map(id => this.getEntity(id)).filter(plane => plane?.hp > 0 && plane.deckTaxi);
    const airborne=assigned.filter(p=>!p.embarkedIn).length,landing=this.getEntity(carrier.landingId);
    const taxi = deckPlanes.find(plane => plane.deckTaxi.phase === 'in') || (airborne<CARRIER_SORTIE_LIMIT&&!carrier.airGroupHold?deckPlanes.find(p=>p.deckTaxi.phase==='out')||deckPlanes.find(p=>p.deckTaxi.phase==='queued'):null);
    const landingActive=landing?.hp>0&&landing.deckApproach?.carrierId===carrier.id&&(landing.order?.type==='board'&&landing.order.targetId===carrier.id||landing.order?.type==='rearm'&&landing.homeCarrierId===carrier.id);
    if(!landingActive&&carrier.landingId){if(landing)landing.deckApproach=null;carrier.landingId=null;}
    if (taxi && !landingActive && (taxi.deckTaxi.phase === 'in' || fuelReadyForAmmo(this,taxi) && taxi.hp >= taxi.maxHp - .01 && taxi.ammo >= UNITS[taxi.type].ammo)) {
      if (taxi.deckTaxi.phase === 'queued') taxi.deckTaxi.phase = 'out';
      taxi.deckTaxi.progress = Math.min(1, taxi.deckTaxi.progress + dt / 2);
      if (taxi.deckTaxi.progress >= 1) {
        if (taxi.deckTaxi.phase === 'in') taxi.deckTaxi = taxi.deckTaxi.launch ? { phase: 'queued', progress: 0, launch: true } : null;
        else {
          const angle = carrier.angle;
          const goal = this.resolveMoveGoal(taxi, carrier.x + Math.cos(angle) * 230, carrier.y + Math.sin(angle) * 230);
          taxi.embarkedIn = null; taxi.x = carrier.x+Math.cos(angle)*CARRIER_LAUNCH_OFFSET; taxi.y = carrier.y+Math.sin(angle)*CARRIER_LAUNCH_OFFSET;
          taxi.angle = taxi.turretAngle = angle; taxi.deckTaxi = null;
          taxi.deployment = { buildingId: carrier.id, start: this.time, until: this.time + 2.6, fromX: taxi.x, fromY: taxi.y, ...goal };
          this.restoreCombatOrder(taxi);
          carrier.passengers = carrier.passengers.filter(id => id !== taxi.id);
          this.fogTimer = 0; this.events.selection?.();
        }
      }
    }
    for (const id of [...carrier.passengers]) {
      const plane = this.getEntity(id); if (!plane || plane.hp <= 0) continue;
      const p = this.players[carrier.owner], d = UNITS[plane.type];
      const repair = Math.min(18 * dt, plane.maxHp - plane.hp, p.credits / .35);
      plane.hp += repair; p.credits = Math.max(0, p.credits - repair * .35); battleMetric(this, plane.owner, 'repairHP', repair);
      plane.rearmProgress += dt;
      if (fuelReadyForAmmo(this,plane) && plane.ammo < d.ammo && plane.rearmProgress >= d.rearmTime / d.ammo && p.credits >= 10) {
        p.credits -= 10; plane.ammo++; plane.rearmProgress = 0;
      }
      if (plane.deckTaxi || carrier.airGroupHold || carrier.order?.type === 'rearm' || !fuelReadyForAmmo(this,plane) || plane.hp < plane.maxHp - .01 || plane.ammo < d.ammo) continue;
      if (!plane.resumeOrder) {
        const target = this.closestEnemy(plane, UNITS.carrier.range, carrier.owner);
        if (target) plane.resumeOrder = { type: 'attack', targetId: target.id, x: target.x, y: target.y };
      }
      if (plane.resumeOrder) this.launchDeckAircraft(carrier, false, plane.id);
    }
  },

  updateAITransports(side=1) {
    for (const t of this.activeUnits(side).filter(u => (isLandingShip(u.type)||u.type==='airlift'))) {
      if (t.order?.type === 'rearm' || t.fuelReturn || t.fuelServiceId || t.deployment || t.reinforcement) continue;
      if(commandEnabled(this)&&t.type==='amphibious'&&t.ammo<=0&&!t.passengers.length){this.requestResupply(t);continue;}
      const water = this.map.water;
      let home = (this.map.snowToSea&&isLandingShip(t.type)?this.navalGoal(this.map.harbors[side].x,this.map.harbors[side].y,70):null) || (isLandingShip(t.type) && this.map.landingApproaches?.[side]) || (this.map.spawns?this.map.spawns[side]:{ x: isLandingShip(t.type) ? water.x2 - unitRadius(t) : water ? water.x2 + 190 : this.world.width - 550, y: this.homeY + 190 });
      let shore = (this.map.snowToSea&&isLandingShip(t.type)?this.map.landingApproaches[side]:null) || (isLandingShip(t.type) && this.map.landingApproaches?.[1-side]) || (this.map.spawns?this.enemyObjective(side):{ x: isLandingShip(t.type) ? water.x1 + unitRadius(t) : water ? water.x1 - 190 : 550, y: this.homeY + 190 });
      const islandTarget=commandEnabled(this)?this.knownIslandObjective(side):null;
      if(islandTarget&&isLandingShip(t.type))shore=this.navalGoal(islandTarget.x-360,islandTarget.y,unitRadius(t)+5);
      if(frontlineEnabled(this)&&t.type==='airlift'){
        const base=this.getEntity(t.assignment?.homeId),parking=base?airfieldParking(base,t.assignment.slot):home;
        home=this.transportLandingPoint(t,parking)||home;
        const island=this.beacons.find(b=>!this.isAlly(b.owner,side)&&this.hasExploredFor(side,b.x,b.y)&&!snowLandConnected(this.map,home,b));
        const target=island||this.players[side].frontlineObjective||shore;
        shore=this.transportLandingPoint(t,target);
        if(!shore)continue;
      }
      t.transportStage ||= 'load';
      const goal = ['load', 'return'].includes(t.transportStage) ? home : shore;
      if (distance(t, goal) > 20) { t.order = { type: 'move', ...goal }; continue; }
      t.order = null;
      if (t.transportStage === 'return') { t.transportStage = 'load'; t.loadStartedAt = this.time; }
      if (t.transportStage === 'load') {
        t.loadStartedAt ??= this.time;
        if (t.passengers.length && (!islandTarget||t.passengers.some(id=>this.getEntity(id)?.type==='engineer')) && (!commandEnabled(this)||unitMissionReady(this,t,shore)&&(!isLandingShip(t.type)||this.activeUnits(side).some(v=>['frigate','destroyer','patrol'].includes(v.type)&&unitMissionReady(this,v,shore)&&distance(v,t)<750))) && (this.transportLoad(t) >= (commandEnabled(this)?Math.min(UNITS[t.type].capacity*.6,12):4) || this.time - t.loadStartedAt > 24) && this.time - t.loadStartedAt > 12) { t.transportStage = 'depart'; continue; }
        for (const unit of this.activeUnits(side).filter(u => (this.map.snowToSea?['rifle','tank','engineer']:['rifle','tank']).includes(u.type) && !u.reinforcement && !u.deliveryUntil && !['board', 'rearm','capture','defuse'].includes(u.order?.type) && (commandEnabled(this)?u.landTransportId===t.id||!u.landTransportId&&distance(u,t)<900: this.map.snowToSea || distance(u,t)<900)).sort((a,b)=>(this.map.snowToSea?Number(b.type==='engineer')-Number(a.type==='engineer'):0)||distance(a,t)-distance(b,t)).slice(0,this.map.snowToSea?4:Infinity)) {
          if (this.canBoardTransport(unit, t)) unit.order = { type: 'board', targetId: t.id };
        }
      } else {
        const carried = [...t.passengers];
        if (this.map.combinedArms && isLandingShip(t.type)) this.unloadTransport(t, false, true);
        else this.unloadTransport(t);
        for (const id of carried) {
          const u = this.getEntity(id);
          if(u?.hp>0&&!u.embarkedIn){delete u.landTransportId;const objective=this.enemyObjective(side),local=this.map.snowToSea&&!snowLandConnected(this.map,u,objective)?this.beacons.find(b=>snowLandConnected(this.map,u,b)):null;u.order=commandEnabled(this)&&u.type==='engineer'&&local&&local.owner!==side?{type:'capture',targetId:local.id,x:local.x,y:local.y}:{type:'attackMove',...(local|| (this.map.combinedArms?objective:{x:300,y:this.homeY}))};}
        }
        if (!t.passengers.length) { t.transportStage = 'return'; t.loadStartedAt = null; }
      }
    }
  }
};
