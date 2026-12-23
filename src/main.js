import { underFire, peeking } from './trench-combat.js';
import { inCrater, inTrench } from './trenches.js';
import { trenchUI } from './trench-ui.js';
import { coopProgress, COOP_STEPS } from './cooperative.js';
import { unitTitle } from './regiment.js';
import { weekStatus } from './weekly.js';
import { missionGoal } from './custom-mission.js';
import './workshop.css';
import { nationProgress, NATION_OUTCOMES, NATION_STAGES } from './nation-campaign.js';
import { operationsUI } from './operations-ui.js';
import { frontlineUI } from './frontline-ui.js';
import { MAIN_MAPS, deploymentMap, onlineMap } from './map-discovery.js';
import { savePhoto } from './field-photo.js';
import { RELAY, relayScores } from './tidal-relay.js';
import { relayPanel, relayChart, relayReport, relayRules } from './relay-ui.js';
import {SKIRMISH_LAYOUTS,skirmishSeats} from './skirmish.js';
import { commandEnabled, COMMAND_DOCTRINES, DOCTRINE_COST, DOCTRINE_TIME, doctrineFor } from './command-doctrines.js';
import { campaignSummary, SNOW_CHAPTERS, CAMPAIGN_KEY, CAMPAIGN_FALLBACK_KEY, CAMPAIGN_RECORD_KEY } from './snow-campaign.js';
import { fuelProfile, fuelStatus, fuelUnitAvailable, FUEL_SUPPORT } from './fuel-rules.js';
import { unitMapSupports, unitAllowedInRoster } from './unit-roster.js';
import { frontlineEnabled, frontlineBuilding, reinforcementProducer, missingProductionFacility, FRONTLINE_BUILDINGS, FRONTLINE_PRODUCERS } from './frontline-rules.js';
import { reinforcementDomain } from './frontline-operations.js';
import { CRUISE, cruiseAvailability } from './submarine-cruise.js';
import { ensureBattleCanvas } from './battle-canvas.js';
import { setupUnitPresentation } from './unit-presentation.js';
import { FACTION_DOCTRINES } from './faction-doctrine.js';
import './v4-readability.css';
import { productionOverview } from './production-overview.js';
import { setupDesktopUpdates } from './desktop-updates.js';
import { carrierAirGroupLabel } from './carrier-airgroup.js';
import { armyComposition, unitRole } from './feedback6-presentation.js';
import { setupMapDiscovery } from './map-discovery-ui.js';
import { setupQuickEntry } from './quick-entry.js';
import { setupTutorial } from './tutorial-ui.js';
import { operationRoutesHTML, nextOperation } from './operation-routes.js';
import './growth-ui.js';
import './feedback-ui.js';
import { setupMenuVideo } from './background-video.js';
import { setupBattleUI } from './battle-ui.js';
import { errorDetail } from './client-diagnostics.js';
import { contextLossMessage, prepareBattleFrame, renderRecovery } from './render-recovery.js';
import { restoreRelatedHonors } from './honor-recovery.js';
import './battle-ui.css';
import { CommanderLoyalty, SANDBOX_FUNDS, applySandbox, canUseSandbox, sandboxSpeed } from './commander-sandbox.js';
import { PlayerTelemetry } from './player-telemetry.js';
import { GAME_VERSION, BUILD_ID } from './version.js';
import { isDesktop, desktopInvoke, desktopNotice } from './desktop.js';
import { isUtools, setupUtools } from './utools-runtime.js';
import { createIcons, icons } from 'lucide';
import { BUILDINGS, BUILD_ORDER, FACTIONS, MAPS, PRODUCERS, UNITS, UNIT_ORDER, VICTORY_MODES, supportsMap, supportsNuclearMap } from './data.js';
import { DETERRENCE } from './deterrence-rules.js';
import { COUNTER_INTEL_LABELS } from './strategic-combat.js';
import { Game } from './game.js';
import { CHALLENGES, challengeStatus, RECON_ACTIVITY_LABELS, BEACHHEAD_ACTIVITY_LABELS } from './challenges.js';
import { CHALLENGE_PROFILE_KEY, CHALLENGE_FILE_LIMIT, emptyChallengeProfile, readChallengeProfile, writeChallengeProfile, challengeRecords, settleChallengeResult, exportChallengeProfile, parseChallengeExport, mergeChallengeProfiles } from './challenge-profile.js';
import './challenges.css';
let Renderer, modelThumbnail, rendererModule;
async function prepareRenderer(options = null) {
  rendererModule ||= Promise.all([import('./render.js'), import('./visual-assets.js')]).then(([render, assets]) => {
    Renderer = render.Renderer; modelThumbnail = assets.modelThumbnail;
  }).catch(error => { rendererModule = null; throw error; });
  await rendererModule;
  return Renderer.prepare(options || {lunar:!!(state.game?.map.future || MAPS[$('#map-select')?.value]?.future)});
}
import { gameAudio } from './audio.js';
import { buildingInformation, placeBuildingPanel, productionDuration } from './battlefield-details.js';
import { teamVisual } from './team-visuals.js';
import { equipmentProfile, equipmentModel, EQUIPMENT_SYSTEMS } from './equipment.js';
import { weatherState, inCover } from './tactical-rules.js';
import { encodeStoredSave, parseSave, readSave, SAVE_LIMIT, writeSave } from './savegame.js';
import './styles.css';
import './mobile.css';
import './phase2.css';
import './visual-v2.css';
import './battlefield-details.css';
import './future.css';
import { isLunarRobot, lunarBuildingProfile } from './lunar-robots.js';
import './session.css';
import './visual-v3.css';
import './player-feedback.css';
import { Catalog } from './catalog.js';
import { CatalogSession } from './catalog-data.js';
import './catalog.css';
import { HONOR_KEY, readHonors, writeHonors, localHonorCandidates, exportHonors, emptyHonors, honorProgress, settleHonors } from './player-honors.js';
import { HonorPanel, honorBadge, honorResultHTML } from './honor-ui.js';
import './honors.css';
import { INTELLIGENCE_RULES } from './intelligence.js';
import './intelligence.css';
import { OnlineClient } from './online-client.js';
import { OnlineGame } from './online-game.js';
import './online.css';
import './commander-sandbox.css';
import './menu-layout.css';
import './experience-polish.css';
import './discovery.css';
import { battleReportHTML } from './battle-report.js';
import './battle-report.css';
import './mobile-battle.css';
import './fan-feedback.css';
import './frontline.css';
import './operations.css';
import './v5.css';
import './frontline-menu.css';
import { shouldPanMap, panConsumesClick, touchTransform, touchDragMode, EdgeScroll, advanceMapPan } from './map-gestures.js';
import { BackgroundPause } from './background-pause.js';
import { DRONE_ROLES, supportsDroneAutonomy } from './drone-autonomy.js';
import { COMBAT_STANCES, supportsCombatStance, combatStance } from './combat-stance.js';
import { isLifeline, LIFELINE, lifelineSummary, harborPlan, freightRules, FREIGHT_STATUS } from './maritime-logistics.js';
import { isIslandWatch, watchPanelHTML, watchSummary } from './island-watch.js';
import { theaterDefinition } from './theater-operations.js';
import { theaterPanelHTML, theaterSummary } from './theater-ui.js';
import { lifelinePanelHTML } from './lifeline-ui.js';
import { loadChallengeThumbnails } from './challenge-thumbnails.js';

setupBattleUI();
setupUnitPresentation(() => state.renderer);
const updateBattleTutorial = setupTutorial({onAction(step) {
  const g=state.game;if(!g?.running||g.paused)return;
  if(step===0){const u=g.activeUnits(0,'tank')[0]||g.activeUnits(0)[0];if(u){g.selectEntity(u);state.renderer.centerOn(u.x,u.y);toast('已选中部队。右键点地面或使用「移动」。');}return;}
  if(step===1){$('#move-btn').click();return;}
  if (step === 4) {
    const target = g.activeUnits(0).find(u => u.hp < u.maxHp) || g.activeUnits(0, 'supply')[0];
    if (target) { g.selected = [target.id]; state.renderer.centerOn(target.x, target.y); updateSelection(); }
    toast('陆军靠近补给车自动维修；飞机与舰艇按 R 返场。整备需要可用设施、电力与资金。');
    return;
  }
  if (step === 5) {
    const engineer = g.activeUnits(0, 'engineer')[0];
    if (engineer) {
      g.selected = [engineer.id]; state.renderer.centerOn(engineer.x, engineer.y); updateSelection();
      toast('工程师已选中，右键油井或雷达信标接管。小地图上可查看据点位置。');
    } else {
      setSidebarCollapsed(false); document.querySelector('[data-tab="units"]').click();
      toast('先在部队栏生产工程师，再带护卫前往据点。');
    }
    return;
  }
  setSidebarCollapsed(false);
  document.querySelector(`[data-tab="${step===2?'build':'units'}"]`).click();
  const target=step===2?document.querySelector(state.game?.frontlineVersion?'[data-build="refinery"]':'[data-build="power"]'):document.querySelector('[data-unit]:not(:disabled)');
  if(target){target.scrollIntoView({block:'nearest'});target.focus();}
}});
const loyalty = new CommanderLoyalty(localStorage);
let sandboxNoticePending = false;
const candidateMode=/^\/candidate(?:\/|$)/.test(location.pathname);
const $ = selector => document.querySelector(selector);
const backgroundPause = new BackgroundPause();
const fmt = amount => Math.floor(amount).toLocaleString('zh-CN');
const seconds = value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
function trenchStatus(g,u) {
  if(u.reaction?.low&&u.reaction.until>g.time){
    if(g.time<u.reaction.drop)return ' · 卧倒避险';
    if(u.reaction.goal)return ' · 匍匐前往'+(u.reaction.goal.kind==='crater'?'弹坑':'战壕');
    if(g.time-u.lastMovedAt<.16)return ' · 匍匐前进';
    return g.time-u.lastFireAt<.32?' · 卧姿还击':' · 卧倒隐蔽';
  }
  if(underFire(u,g.time))return ' · 蹲下避炮';
  if(u.order?.type==='repairTrench')return ' · 修壕 '+(u.order.index+1)+'/'+u.order.points.length;
  if(u.order?.type==='dig')return ' · 挖掘中';
  if(u.order?.type==='crater')return ' · 前往弹坑';
  if(inCrater(g,u))return peeking(u,g.time)?' · 坑内探身射击':' · 弹坑掩护';
  if(!inTrench(g,u))return u.order?.type==='trench'?' · 前往战壕':'';
  if(peeking(u,g.time))return ' · 探身射击';
  if(g.time-u.lastMovedAt<.18)return ' · 弯腰行进';
  return u.order?.type==='trench'?' · 沿壕移动':' · 战壕掩护';
}
const selectionStatus = entity => {
  const d = UNITS[entity.type];
  if (isLifeline(state.game) && entity.owner===0 && entity.order?.type==='rearm' && d?.tags.includes('ship')) {
    const home = state.game.getEntity(entity.order.homeId), plan = home?.hp>0&&home.owner===0 ? harborPlan(state.game,entity,home) : null;
    return `生命 ${Math.ceil(entity.hp)} / ${entity.maxHp} · ${!plan?'正在改派港口':plan.waiting?`外海等待 · 第 ${plan.position} 顺位`:!state.game.hasPower(0)?'断电，整备暂停':state.game.players[0].credits<10?'资金不足，等待恢复':'返港整备'}${d.ammo?` · 弹药 ${entity.ammo} / ${d.ammo}`:''}`;
  }
  if (entity.type === 'counterIntel' && entity.owner === 0) return `生命 ${Math.ceil(entity.hp)} / ${Math.ceil(entity.maxHp)} · ${COUNTER_INTEL_LABELS[state.game.counterIntelState(entity)] || '状态同步中'}`;
  if(entity.type==='nuclearSilo'){const p=state.game.players[entity.owner];return `生命 ${Math.ceil(entity.hp)} / ${entity.maxHp} · ${p.nuclearSpent?'本局已发射':p.nuclearPending?'发射准备中':`准备 ${Math.floor(p.nuclearCharge||0)} / 240 秒`}`;}
  if (entity.kind === 'unit' && isLunarRobot(state.game.map, entity.type)) return `机体 ${Math.ceil(entity.hp)} / ${Math.ceil(entity.maxHp)} · 电池 ${Math.ceil(entity.battery)}%${entity.order?.type === 'rearm' ? entity.battery <= 0 ? ' · 电池耗尽，等待供电救援' : ' · 返场充电／维修' : ''}${entity.stunUntil > state.game.time ? ' · 瘫痪' : ''}`;
  return `生命 ${Math.ceil(entity.hp)} / ${Math.ceil(entity.maxHp)}${entity.type === 'harvester' ? ` · 矿石 ${Math.floor(entity.cargo)} / 210` : ''}${d?.ammo ? ` · 弹药 ${entity.ammo} / ${d.ammo}` : ''}${d?.capacity && entity.type!=='carrier' ? ` · 载重 ${state.game.transportLoad(entity)} / ${d.capacity} 格 · ${entity.passengers.length} 单位` : ''}${entity.type === 'supply' ? ` · 库存 ${Math.floor(entity.stock)} / ${d.stock} · ${entity.autoSupply !== false ? '自动保障' : '驻点保障'}` : ''}${supportsDroneAutonomy(entity) ? ` · ${entity.autoDrone ? DRONE_ROLES[entity.droneRole] || '自主值守' : '手动控制'}` : ''}${entity.type === 'carrier' ? ` · ${carrierAirGroupLabel(state.game, entity)} · 自卫弹 ${entity.defenseAmmo ?? 12} / 12` : ''}${entity.type === 'laser' ? ` · 热量 ${Math.ceil(entity.heat)}%${entity.overheated ? ' 冷却中' : ''}` : ''}${entity.type === 'rocket' ? ` · 展开 ${entity.deployProgress.toFixed(1)} / 2 秒` : ''}${entity.type === 'submarine' ? state.game.submarineSurfaced(entity) ? entity.fuelServiceId?' · 补给浮航':' · 港口浮航' : entity.exposedUntil > state.game.time ? ' · 暴露' : ' · 潜航' : ''}${entity.jammedUntil > state.game.time ? ' · 受干扰' : ''}${entity.order?.type === 'rearm' || entity.order?.type === 'restock' ? (state.game.mapId === 'caiStrait' && d?.tags.includes('ship') ? Number.isInteger(entity.order.berthSlot) ? ' · 返港泊位 '+String(entity.order.berthSlot+1).padStart(2,'0') : ' · 等待分配泊位' : ' · 返场补给') : ''}${entity.escort?' · 正在护卫领队':''}${entity.jointMission?` · 联合任务：${entity.fuelReturn?'整补后归队':entity.jointMission.stage==='assemble'?'集结中':'分段推进'}`:''}${trenchStatus(state.game,entity)}`;
};
const icon = name => `<i data-lucide="${name}"></i>`;
const refreshIcons = () => createIcons({ icons });
const commandSelectionKey = g => `${g.paused}:${g.players[0].credits>=CRUISE.cost}:${g.isControlLocked(0)}:` + g.selected.map(id => { const u = g.getEntity(id); return `${id}:${u?.type==='carrier'?carrierAirGroupLabel(g,u):''}:${u?.fuelEmergencyAt!==undefined?Math.floor(g.time):0}:${Math.floor(u?.fuel??-1)}:${Math.floor(u?.fuelStock??-1)}:${u?.ammo}:${u?.autoFuel}:${u?.escort?.leaderId}:${u?.jointMission?.stage}:${u?.fuelReturn}:${u?.fuelServiceId}:${u?.order?.berthSlot ?? ''}:${u?.orderQueue?.length || 0}:${combatStance(u)}:${u?.type==='submarine'?cruiseAvailability(g,u):''}:${u?.cruiseAmmo || 0}:${Math.max(0,Math.ceil((u?.cruiseReadyAt||0)-g.time))}:${u?.type === 'counterIntel' && u.owner === 0 ? `${u.counterIntelEnabled !== false}:${g.counterIntelState(u)}` : ''}`; }).join(';');

const state = {
  game: null,
  renderer: null,
  faction: 'china',
  mapId: candidateMode?'sixfront':'snowtosea',
  victoryMode: 'quick',
  difficulty: 'recruit',
  tab: 'build',
  keys: new Set(),
  drag: null,
  panning: null,
  cameraPanMode: false,
  edgeScroll: new EdgeScroll(),
  touchStart: null,
  inspectorId: null,
  dismissedInspectorId: null,
  inspectorContent: '',
  inspectorAt: 0,
  touchPoints: new Map(),
  touchLast: null,
  touchPan: false,
  touchPinching: false,
  pinchDistance: 0,
  groups: {},
  lastUI: 0,
  lastFrame: 0,
  loopToken: 0,
  modalMode: null,
  lastPower: true,
  lastSelection: '',
  lastCommandSelection: '',
  sidebarCollapsed: false,
  loading: false,
  renderFailure: null,
  graphicsContextLost: false,
  lastSelectionClick: null,
  nextAutoAt: 45,
  autoSaveFailed: false,
  alertId: null
};

function localHonorProfile() {
  try { return {profile:readHonors(localStorage),error:''}; }
  catch(error) { return {profile:emptyHonors(),error:error.message}; }
}

function updateHonorOverview() {
  const {profile,error}=localHonorProfile(),{rank,next,pointsNeeded,winsNeeded}=honorProgress(profile);
  $('#honor-btn').innerHTML=honorBadge(rank);
  $('#honor-btn').title=`玩家荣誉 · ${rank.name}`;
  $('#commander-title').textContent=error?'荣誉读取异常 · 打开档案查看':`${rank.name} · 等级 ${rank.level}`;
  $('#honor-profile-btn').innerHTML=`${honorBadge(rank)}<span><strong>${rank.name}</strong><small>${error?'荣誉暂不可读':`${fmt(profile.points)} 荣誉 · ${profile.wins} 场胜利`}</small><small>${error?'打开档案查看详情':next?`下一阶 ${next.name} · 还需 ${pointsNeeded} 分、${winsNeeded} 胜`:'最高称号已点亮 · 传奇仍在继续'}</small></span>${icon('chevron-right')}`;
  window.dispatchEvent(new Event('gp-honors-updated'));
  refreshIcons();
}

const honorSession=new CatalogSession();
const honorPanel=new HonorPanel($('#honor-dialog'),{refreshIcons,onRecover:async current=>{
  const local = localHonorCandidates(localStorage).find(p=>JSON.stringify(p)!==JSON.stringify(current));
  const remote = await restoreRelatedHonors({automatic:false});
  const candidates = [local, remote.profile].filter(p=>p&&JSON.stringify(p)!==JSON.stringify(current)&&(p.points||p.wins));
  const profile = candidates.sort((a,b)=>b.points-a.points||b.wins-a.wins)[0];
  return profile ? {profile,message:'找到一份有效旧档案，请核对后恢复；不会自动叠加积分。'} : {message:'没有找到其他有效档案。请用原浏览器、原网址或原离线文件打开并导出荣誉档案，再到这里导入。清除浏览器数据后，本机副本也可能被删除。'};
},onImport:profile=>{writeHonors(localStorage,profile);updateHonorOverview();},onExport:profile=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(exportHonors(profile),null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`大国崛起-荣誉档案-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
},onClose:()=>{
  honorSession.close(state.game,document.hidden);
  if(state.game?.running) { gameAudio.setPaused(state.game.paused);$('#pause-btn').innerHTML=icon(state.game.paused?'play':'pause');refreshIcons(); }
}});

function openHonors() {
  if(state.loading||honorPanel.dialog.open||catalog.dialog.open)return;
  const game=$('#start-screen').style.display==='none'?state.game:null;
  honorSession.open(game);state.keys.clear();state.drag=null;state.panning=null;state.edgeScroll.reset();
  if(state.renderer)state.renderer.dragBox=null;
  updatePanControl();$('#audio-panel').hidden=true;$('#sound-btn').setAttribute('aria-expanded','false');
  if(game?.running)gameAudio.setPaused(true);
  const {profile,error}=localHonorProfile();honorPanel.open(profile,error);
}

const catalogSession = new CatalogSession();
const catalog = new Catalog($('#catalog-dialog'), { refreshIcons, onClose: () => {
  catalogSession.close(state.game, document.hidden);
  if (state.game?.running) {
    gameAudio.setPaused(state.game.paused);
    $('#pause-btn').innerHTML = icon(state.game.paused ? 'play' : 'pause');
    refreshIcons();
  }
} });

function openCatalog(entity = null) {
  if (state.loading || catalog.dialog.open || honorPanel.dialog.open) return;
  const game = $('#start-screen').style.display === 'none' ? state.game : null;
  const selected = entity || game?.getEntity(game.selected[0]);
  catalogSession.open(game);
  state.keys.clear(); state.drag = null; state.panning = null; state.edgeScroll.reset();
  if (state.renderer) state.renderer.dragBox = null;
  updatePanControl();
  $('#audio-panel').hidden = true; $('#sound-btn').setAttribute('aria-expanded', 'false');
  if (game?.running) gameAudio.setPaused(true);
  catalog.open({ faction: selected ? game.players[selected.owner].faction : game?.players[0].faction || state.faction, mapId: game?.mapId || $('#map-select').value, id: selected ? `${selected.kind}:${selected.type}` : 'unit:tank' });
}

function setSidebarCollapsed(collapsed) {
  state.sidebarCollapsed = collapsed;
  $('#command-sidebar').hidden = collapsed;
  $('#compact-radar').hidden = !collapsed;
  if (collapsed) $('#compact-radar').append($('#minimap-shell'));
  else $('#command-sidebar').insertBefore($('#minimap-shell'), $('.sidebar-tabs'));
  $('#app').classList.toggle('battle-wide', collapsed);
  document.documentElement.classList.toggle('battle-wide', collapsed);
  $('#sidebar-btn').setAttribute('aria-expanded', String(!collapsed));
  $('#sidebar-btn').title = $('#sidebar-btn').ariaLabel = collapsed ? '展开指挥面板' : '收起指挥面板';
  $('#sidebar-btn').innerHTML = icon(collapsed ? 'panel-right-open' : 'panel-right-close');
  try { localStorage.setItem('great-powers-sidebar', collapsed ? 'collapsed' : 'expanded'); } catch { /* 浏览器禁用本地存储时，当前对局仍可切换面板。 */ }
  refreshIcons();
  requestAnimationFrame(() => state.renderer?.resize());
}

function updateFullscreenControl() {
  const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  $('#fullscreen-btn').title = $('#fullscreen-btn').ariaLabel = active ? '退出全屏' : '进入全屏';
  $('#fullscreen-btn').setAttribute('aria-pressed', String(active));
  $('#fullscreen-btn').innerHTML = icon(active ? 'minimize' : 'maximize');
  state.keys.clear(); refreshIcons();
  requestAnimationFrame(() => state.renderer?.resize());
}

async function toggleFullscreen() {
  const app = $('#app');
  try {
    if (isDesktop()) { const active = await desktopInvoke('desktop_fullscreen'); $('#fullscreen-btn').setAttribute('aria-pressed', String(active)); $('#fullscreen-btn').ariaLabel = active ? '退出全屏' : '进入全屏'; $('#fullscreen-btn').innerHTML = icon(active ? 'minimize' : 'maximize'); refreshIcons(); state.keys.clear(); requestAnimationFrame(() => state.renderer?.resize()); return; }
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else document.webkitExitFullscreen();
    } else if (app.requestFullscreen) await app.requestFullscreen();
    else if (app.webkitRequestFullscreen) app.webkitRequestFullscreen();
    else toast('当前浏览器不支持网页全屏，可收起指挥面板扩大战场', true);
  } catch { toast('无法进入全屏，请检查浏览器的全屏权限', true); }
  updateFullscreenControl();
}

function drawFactionPicker() {
  const enemyChoice = $('#enemy-select').value || 'random';
  $('#faction-list').innerHTML = Object.entries(FACTIONS).map(([key, faction]) => `
    <button class="faction-option ${state.faction === key ? 'active' : ''}" data-faction="${key}" aria-pressed="${state.faction === key}" style="--faction-color:${faction.color}">
      <span class="faction-symbol">${icon({ china: 'shield', russia: 'flame', nato: 'crosshair', asia: 'radar', middleeast: 'radio-tower' }[key])}</span>
      <span><strong>${faction.name}</strong><small>${EQUIPMENT_SYSTEMS[key].country}原型 · ${faction.summary}</small></span>
      <span class="faction-role">${faction.role}</span>
    </button>`).join('');
  const chosenFaction = FACTIONS[state.faction];
  $('#faction-guide-title').textContent = `${chosenFaction.short} · ${chosenFaction.role} · 专属 ${chosenFaction.elite}`;
  $('#faction-guide-perk').textContent = chosenFaction.perk;
  $('#faction-guide-ability').textContent = `${chosenFaction.ability} · ${chosenFaction.abilityDesc}`;
  const doctrine = FACTION_DOCTRINES[state.faction], guide = $('#faction-doctrine');
  if (guide) {
    guide.hidden = !doctrine;
    guide.innerHTML = doctrine ? `<div><b>${chosenFaction.elite} · ${doctrine.role}</b><small>${doctrine.silhouette}</small></div><p>${doctrine.plan}</p><p><strong>建议编队：</strong>${doctrine.squad.map(type => equipmentProfile(state.faction, type).name).join(' + ')}</p><p class="doctrine-caution"><strong>注意：</strong>${doctrine.weakness}</p>` : '';
  }
  $('#enemy-select').innerHTML = '<option value="random">随机阵营</option>' + Object.entries(FACTIONS).map(([key, value]) => `<option value="${key}">${value.name}${key === state.faction ? ' · 镜像对战' : ''}</option>`).join('');
  $('#enemy-select').value = enemyChoice;
  $('#faction-list').querySelectorAll('button').forEach(button => button.addEventListener('click', () => { state.faction = button.dataset.faction; drawFactionPicker(); }));
  refreshIcons();
}

function toast(message, danger = false) {
  const container = $('#start-screen').style.display !== 'none' || !$('#modal').classList.contains('hidden') ? $('#menu-toast-container') : $('#toast-container');
  const item = document.createElement('div'); item.className = `toast${danger ? ' danger' : ''}`; item.textContent = message;
  container.appendChild(item);
  setTimeout(() => { item.style.opacity = '0'; item.style.transition = 'opacity .3s'; setTimeout(() => item.remove(), 300); }, 2800);
  while (container.children.length > 3) container.firstElementChild.remove();
}

function beep(style, owner = 0, point = null) {
  gameAudio.shot(style, owner, point);
}

async function startGame(save = null, onlinePayload = null) {
  if (state.loading) return;
  state.renderFailure = null;
  try { await deployGame(save, onlinePayload); }
  catch (error) { handleBattleFailure(error, { save, onlinePayload, startup: true }); }
  finally {
    state.recommendedEntry = false;
    state.launchOperation = null;
    state.launchRelay = false;
    state.launchVoyage = false;
    state.loading = false;
    document.dispatchEvent(new CustomEvent('gp-deploying',{detail:false}));
    $('#deployment-status').hidden = true;
    $('#start-btn').disabled = false;
    $('#start-btn').innerHTML = `${icon('play')} 单机作战`;
    refreshIcons();
  }
}

async function deployGame(save = null, onlinePayload = null) {
  const button = $('#start-btn');
  if (state.loading) return;
  state.loading = true;
  document.dispatchEvent(new CustomEvent('gp-deploying',{detail:true}));
  const openingMap=save?.config?.mapId||onlinePayload?.config?.mapId||state.launchOperation?.mapId||CHALLENGES[state.launchChallenge]?.mapId||$('#map-select').value;
  playerTelemetry.begin(openingMap);
  performance.mark('gp-deploy-start');
  $('#deployment-status').hidden = false;
  $('#deployment-status').textContent = '正在载入战场模型，首次进入需要下载，完成后本页复用';
  gameAudio.unlock().catch(() => {});
  button.disabled = true;
  button.innerHTML = `${icon('loader-circle')} 战场部署中`;
  refreshIcons();
  await new Promise(resolve => setTimeout(resolve, 0));
  try {
    await prepareRenderer({lunar:!!MAPS[openingMap]?.future});
  } catch (error) {
    playerTelemetry.error('resource', errorDetail(error, { stage: 'startup' }));
    toast(`战场素材载入失败：${error.message}`, true);
    button.disabled = false;
    state.loading = false;
    button.innerHTML = `${icon('play')} 单机作战`;
    refreshIcons();
    return;
  }
  $('#deployment-status').textContent = '模型已就绪，正在构建战场';
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  ++state.loopToken;
  gameAudio.stopBattle();
  state.renderer?.dispose();
  state.renderer = null;
  state.game = null;
  const enemyChoice = $('#enemy-select').value;
  const candidates = Object.keys(FACTIONS).filter(key => key !== state.faction);
  const enemy = enemyChoice === 'random' ? candidates[Math.floor(Math.random() * candidates.length)] : enemyChoice;
  state.difficulty = $('#difficulty-select').value;
  state.mapId = $('#map-select').value;
  state.victoryMode = document.querySelector('[data-victory].active')?.dataset.victory || 'quick';
  const events = { notice: toast, shot: beep, voice: key => gameAudio.say(key), selection: updateSelection, end: showResult, campaign:showCampaignIntermission };
  state.game = onlinePayload ? new OnlineGame(onlinePayload, events, onlineClient) : save ? Game.fromSave(save, events) : new Game(state.faction, enemy, events, { tidalRelay:state.launchRelay, skirmishLayout:!state.recommendedEntry&&!candidateMode?$('#skirmish-layout').value:null, strategicEnabled:$('#strategic-enabled').checked,sharedArsenal:$('#shared-arsenal').checked,scienceArsenal:$('#science-arsenal').checked, campaignId:state.launchCampaign, sandbox: state.launchChallenge || state.recommendedEntry ? null : loyalty.settings, challengeId:state.launchChallenge,nuclearEnabled:$('#nuclear-enabled').checked,victoryMode: state.victoryMode, difficulty: state.difficulty, mapId: state.mapId,battlefieldScale:$('#expanded-map').checked?1.5:1, ...state.launchOperation });
  state.launchChallenge = null;state.launchCampaign=null;
  if(state.launchOperation){state.mapId=state.game.mapId;state.victoryMode=state.game.victoryMode;state.difficulty='standard';}
  if(state.game.campaign || state.game.map.islandObjective){state.mapId=state.game.mapId;state.victoryMode=state.game.victoryMode;}
  if (state.game.challenge) { state.mapId=state.game.mapId; state.victoryMode=state.game.victoryMode;state.difficulty='standard'; }
  if (onlinePayload) { state.faction=state.game.players[0].faction;state.mapId=state.game.mapId;state.victoryMode=state.game.victoryMode;state.difficulty='standard'; }
  if (save) {
    state.faction = state.game.players[0].faction; state.mapId = save.config.mapId;
    state.victoryMode = save.config.victoryMode; state.difficulty = save.config.difficulty;
    $('#map-select').value = deploymentMap(state.mapId, candidateMode); $('#map-select').dispatchEvent(new Event('change')); $('#difficulty-select').value = state.difficulty;
    $('#expanded-map').checked=state.game.battlefieldScale===1.5;
    drawFactionPicker(); $('#enemy-select').value = state.game.players[1].faction;
    document.querySelectorAll('[data-victory]').forEach(option => option.classList.toggle('active', option.dataset.victory === state.victoryMode));
  }
  if (state.graphicsContextLost) throw new Error(contextLossMessage);
  state.renderer = new Renderer($('#game-canvas'), $('#minimap'), state.game);
  $('#deployment-status').textContent='正在准备光影与地表材质';
  await prepareBattleFrame(state.renderer);
  state.renderer.render(performance.now());
  performance.mark('gp-battle-ready');
  performance.measure('gp-deploy', 'gp-deploy-start', 'gp-battle-ready');
  button.disabled = false;
  state.loading = false;
  button.innerHTML = `${icon('play')} 单机作战`;
  refreshIcons();
  $('#start-screen').style.display = 'none';
  if (matchMedia('(max-width:700px), (pointer:coarse) and (max-width:1000px)').matches) setSidebarCollapsed(true);
  if (onlinePayload) state.renderer.centerOn(state.game.homeX,state.game.homeY);
  window.scrollTo(0, 0);
  $('#side-faction').textContent = state.game.faction.name;
  $('#faction-short').textContent = `我方：${state.game.faction.name}`;
  $('#enemy-short').textContent = state.game.skirmishLayout ? SKIRMISH_LAYOUTS[state.game.skirmishLayout] + (state.game.sharedArsenal?' · 共享军械库':'') : state.game.map.snowToSea?'5个电脑阵营 · 各自为战':state.game.players.length>2?`其他 ${state.game.players.length-1} 方 · 六方实验 · 每席40单位`:`敌方：${state.game.enemyFaction.name}${onlinePayload?' · '+onlinePayload.room.members[1-onlinePayload.seat].name:''}`;
  $('#battle-status').textContent = state.game.sandbox ? '指挥官沙盘 · 不计荣誉' : '战斗进行中';
  $('#battle-objective').textContent = VICTORY_MODES[state.victoryMode].description;
  $('.battlefield').classList.toggle('future', !!state.game.map.future);
  $('#mission-label').textContent = `${state.game.sandbox ? '沙盘演练 · ' : ''}${state.game.map.islandObjective?.name ?? VICTORY_MODES[state.victoryMode].name} · ${state.game.map.name}`;
  if (state.game.challenge) { const d=CHALLENGES[state.game.challenge.id];$('#mission-label').textContent=d.name+' · 战术挑战'; state.renderer.centerOn(d.camera?.x||(state.game.challenge.id==='corridor'?760:1000),d.camera?.y||(state.game.challenge.id==='corridor'?1030:720)); }
  if (state.game.customMission) $('#mission-label').textContent = '共创任务 · '+state.game.map.name;
  if (state.game.nation) $('#mission-label').textContent = '大国时代 · 雪岭入海';
  if (state.game.convoy?.run) $('#mission-label').textContent = state.game.weekly?weekStatus(state.game).rule.name+' · 每周挑战':'雪松桥护航 · 雪岭入海';
  if (state.game.relay) $('#mission-label').textContent = '潮汐接力 · 雪岭入海';
  $('#minimap-map').textContent = state.game.map.name;
  $('#minimap-sector').textContent = state.game.map.sector;
  $('#modal').classList.add('hidden');
  state.modalMode = null;
  state.groups = {};
  for (const [key, ids] of Object.entries(save?.view?.groups || {})) if (/^[1-9]$/.test(key) && Array.isArray(ids)) state.groups[key] = ids.filter(id => state.game.getEntity(id)?.owner === 0);
  state.cameraPanMode = false; state.panning = null; state.drag = null; state.edgeScroll.reset();
  state.lastSelectionClick = null;
  state.touchPoints.clear(); state.touchStart = state.touchLast = null; state.touchPan = state.touchPinching = false;
  state.inspectorId = state.dismissedInspectorId = null; $('#building-info').hidden = true; updatePanControl();
  state.lastPower = state.game.hasPower(0); state.lastSelection = '';
  state.keys.clear(); state.nextAutoAt = state.game.time + 45; state.autoSaveFailed = false;
  $('#pause-btn').innerHTML = icon(save ? 'play' : 'pause');
  $('#attack-alert').hidden = true; state.alertId = null;
  if (save?.view?.center && Number.isFinite(save.view.center.x) && Number.isFinite(save.view.center.y)) {
    if (Number.isFinite(save.view.zoom)) state.renderer.camera.zoom = Math.max(.35, Math.min(2.2, save.view.zoom));
    state.renderer.centerOn(save.view.center.x, save.view.center.y);
  }
  if (state.launchVoyage && !save && !onlinePayload && state.game.challenge?.id === 'lifeline') {
    const escort = state.game.activeUnits(0,'frigate')[0];
    if (state.renderer.startField(false,escort)) state.renderer.field.awaitFirstShip = true;
  }
  $('#audio-panel').hidden = true; $('#sound-btn').setAttribute('aria-expanded', 'false');
  const battle = state.game;
  gameAudio.startBattle().then(ok => { if (state.game === battle) { gameAudio.setPaused(battle.paused); if (ok === false) toast('声音未能启动，可在声音设置中重试', true); } });
  state.tab = 'build';
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.tab === 'build'));
  updateUI(true);
  updateSelection();
  state.lastFrame = 0;
  const token = ++state.loopToken;
  playerTelemetry.activeBattle=state.game.battleId;
  playerTelemetry.initialDelivered=state.game.logistics?.[0]?.delivered||0;
  playerTelemetry.stage(save?'resumed':'ready',state.game.mapId,playerTelemetry.attempt,state.game);
  frontline.start(state.game,!save && !onlinePayload);
  operations.begin(state.game,!save && !onlinePayload);
  requestAnimationFrame(now => frame(now, token));
  if (save) showModal('战局已恢复', `<p>${state.game.map.name} · ${seconds(state.game.time)} · ${state.game.faction.name}</p>`, `<button class="primary-btn" data-modal="resume">${icon('play')} 继续作战</button><button class="secondary-btn" data-modal="menu">返回主界面</button>`);
  if(state.game.campaign&&!save)saveCampaignCheckpoint(true);
  if(state.game.campaign?.status==='intermission')showCampaignIntermission();
  if(onlinePayload&&!state.game.running)showResult(state.game.winner);
  refreshIcons();
}

function updateFieldPanel() {
  const r = state.renderer;
  let unit = r?.fieldTarget();
  const game = state.game;
  const ships = unit ? game.units.filter(u=>u.owner===0 && u.hp>0 && u.freight && !u.embarkedIn) : [];
  const firstShip = ships.find(u=>u.type==='containerShip');
  if (r?.field?.awaitFirstShip && firstShip) {
    r.startField(false,firstShip);
    unit = firstShip;
  }
  $('#field-freight').hidden = !ships.some(u=>u.id!==unit?.id);
  $('#field-controls').hidden = !unit;
  $('#field-view-btn').setAttribute('aria-expanded',String(!!unit));
  if (!unit) return;
  $('#field-chase').setAttribute('aria-pressed', String(!!r.field.chase));
  $('#field-subject').textContent = equipmentProfile(unit.equipmentFaction || game.players[0].faction,unit.type,game.map.future).name;
  const fuel = fuelStatus(game,unit);
  const freight = unit.freight;
  const action = fuel || (freight ? FREIGHT_STATUS[freight.blockedReason || freight.phase] || '运输中' : unit.order ? '执行指令' : '待命');
  $('#field-condition').textContent = r.field.awaitFirstShip ? '护航编队 · 等待首船' : action+' · 耐久 '+Math.ceil(100*unit.hp/unit.maxHp)+'%';
  if (freight) $('#field-condition').textContent += freight.value>0 ? ' · 货值 '+freight.value : ' · 空载';
}

function toggleField() {
  const r = state.renderer;
  if (!r) return;
  if (r.field) r.endField();
  else if (!r.startField()) toast('目前没有可跟随的己方单位');
  updateFieldPanel();
}

function frame(now, token) {
  if (!state.game || token !== state.loopToken) return;
  try { advanceFrame(now, token); }
  catch (error) { handleBattleFailure(error); }
}

function advanceFrame(now, token) {
  const currentGame = state.game;
  const elapsed = state.lastFrame ? Math.max(0, (now - state.lastFrame) / 1000) : 0;
  const dt = Math.min(.05, elapsed);
  state.lastFrame = now;
  if (state.edgeScroll.point || state.keys.size) {
    advanceMapPan(state, elapsed, document.hidden || !document.hasFocus() || catalog.dialog.open ||
      honorPanel.dialog.open || !$('#audio-panel').hidden || !$('#modal').classList.contains('hidden'));
  }
  gameAudio.listener = state.renderer;
  state.game.update(dt);
  operations.record(state.game);
  playerTelemetry.tick(state.game);
  if (loyalty.tick(state.game, !document.hidden)) {
    sandboxNoticePending = true;
    toast('指挥官沙盘已解锁。谢谢你的热爱，也记得休息片刻。');
  }
  if (sandboxNoticePending && !frontline.planning() && !state.game.online && state.game.running && $('#modal').classList.contains('hidden')) { sandboxNoticePending = false; openSandbox(true); }
  if (!state.game.online && state.game.running && !state.game.paused && state.game.time >= state.nextAutoAt) {
    saveProgress('auto', false); state.nextAutoAt = state.game.time + 45;
  }
  gameAudio.setPaused(state.game.paused || document.hidden);
  // 按当前威胁状态同步，而非依赖解说事件；读档、重连和重复快照都不会漏报或叠音。
  gameAudio.syncNuclearWarnings(state.game.running ? state.game.nuclearWarnings() : []);
  state.renderer.render(now);
  frontline.draw(now);
  trench.draw();
  gameAudio.syncBattle(state.game, state.renderer, dt);
  updateBuildingInspector(now);
  $('#zoom-level').textContent = `${Math.round(state.renderer.camera.zoom * 100)}%`;
  $('#battle-view-btn').setAttribute('aria-pressed', String(state.renderer.viewMode === 'immersive'));
  if (now - state.lastUI > 180) { updateFieldPanel(); updateUI(); state.lastUI = now; }
  if (currentGame === state.game && (state.game.running || state.game.paused)) requestAnimationFrame(next => frame(next, token));
}

function handleBattleFailure(error, retry = {}) {
  frontline.reset();
  if (state.renderFailure) return;
  const contextLost = state.graphicsContextLost || /context.?lost|图形设备连接中断/i.test(error?.message || '');
  if(retry.startup)playerTelemetry.stage('failed',playerTelemetry.attemptMap);
  playerTelemetry.error('render', errorDetail(error, { stage: contextLost ? 'context' : retry.startup ? 'startup' : 'frame' }));
  ++state.loopToken;
  state.renderFailure = retry;
  state.loading = false; state.keys.clear(); state.drag = null; state.panning = null;
  if (state.game && !state.game.online) {
    state.game.paused = true;
    // 新战场尚未部署完成，保留上一局已经写入的自动存档和战役检查点。
    if (!retry.startup) saveProgress('auto', false);
  }
  if (contextLost) {
    try { localStorage.setItem(state.renderer?.qualityKey || 'great-powers-quality', 'standard'); } catch { /* 本局仍可选择流畅画质恢复。 */ }
  }
  gameAudio.setPaused(true);
  const recovery = renderRecovery(contextLost ? new Error(contextLossMessage) : error);
  showModal(recovery.title, '<p id="battle-recovery-guide"></p><p id="battle-error-detail"></p>', `${recovery.available ? `<button class="primary-btn" data-modal="recover-render">${icon('refresh-cw')} 流畅画质恢复</button>` : ''}${state.game && !state.game.online ? `<button class="secondary-btn" data-modal="export">${icon('download')} 导出当前战局</button>` : ''}<button class="secondary-btn" data-modal="failure-menu">${icon('house')} 返回主界面</button>`);
  $('#battle-recovery-guide').textContent = recovery.detail;
  $('#battle-error-detail').textContent = `错误信息：${error?.message || String(error)}`;
  if (state.graphicsContextLost) updateGraphicsRecoveryButton();
}

function updateGraphicsRecoveryButton() {
  const button = $('#modal [data-modal="recover-render"]');
  if (!button) return;
  button.disabled = state.graphicsContextLost;
  $('#battle-recovery-guide').textContent = state.graphicsContextLost
    ? '正在等待浏览器恢复图形设备。恢复按钮会自动启用，也可以先导出单机战局。'
    : '图形设备已就绪，可以使用流畅画质恢复战局。';
}

async function recoverBattleView() {
  const retry = state.renderFailure;
  if (!retry || state.graphicsContextLost) return;
  state.renderFailure = null;
  try {
    const qualityKey = MAPS[state.game?.mapId || state.mapId].maxPlayers === 6 ? 'great-powers-quality-six' : 'great-powers-quality';
    try { localStorage.setItem(qualityKey, 'standard'); } catch { /* 恢复按钮仍使用流畅画质。 */ }
    if (!state.game || retry.startup) {
      // 首次部署过程中图形设备断开时，保留已创建的战役、挑战及地图配置。
      const save = retry.save ?? (state.game && !state.game.online ? state.game.toSave() : null);
      state.renderer?.dispose(); state.renderer = null; state.game = null;
      await startGame(save, retry.onlinePayload); return;
    }
    const center = state.renderer?.center;
    state.renderer?.dispose(); state.renderer = null;
    state.renderer = new Renderer($('#game-canvas'), $('#minimap'), state.game, { quality: 'standard' });
    if (center) state.renderer.centerOn(center.x, center.y);
    state.renderer.render(performance.now());
    $('#start-screen').style.display = 'none';
    state.lastFrame = 0;
    const token = ++state.loopToken;
    requestAnimationFrame(now => frame(now, token));
    showModal('画面已恢复', '<p>已启用流畅画质，当前战局已保留。</p>', '<button class="primary-btn" data-modal="resume">继续作战</button>');
    updateUI(true); updateSelection();
  } catch (error) { handleBattleFailure(error, retry); }
}

const frontline = frontlineUI(state,{
  toast, clear:clearOrderButtons, refresh:()=>{updateUI(true);updateSelection();},
  stage:event=>playerTelemetry.stage(event,state.game.mapId,playerTelemetry.attempt,state.game)
});

const trench=trenchUI(state,{toast,clear:clearOrderButtons,refresh:()=>updateUI(true),frontline});
const operations = operationsUI(state,{start:startOperation,restore:startGame,online:()=>onlineClient.open('coop'),toast,refresh:()=>{updateUI(true);updateSelection();},planning:frontline.planning,candidateMode});

const updateRelay = relayPanel($('#relay-panel'), state, updateFieldPanel);

function updateUI(force = false) {
  const g = state.game;
  if(g)$('#cancel-order-btn').hidden=!(g.orderMode||g.pendingAbility||g.placingBuilding);
  if (!g) return;
  const p = g.players[0];
  $('#joint-move-btn').hidden=!commandEnabled(g);
  frontline.sync();
  trench.sync();
  operations.sync(g);
  updateRelay(g);
  updateBattleTutorial(g);
  updateAttackAlert();
  const nuclearWarnings=g.nuclearWarnings();$('#nuclear-alert').hidden=!nuclearWarnings.length;
  if(nuclearWarnings.length)$('#nuclear-alert-detail').textContent=`${Math.ceil(Math.min(...nuclearWarnings.map(w=>w.remaining)))} 秒 · ${nuclearWarnings.length} 处落区 · 点击定位`;
  const incoming=g.players[1].cyberPending,ownPending=p.cyberPending,locked=g.isControlLocked(0),cyber=$('#cyber-status');
  cyber.hidden=!incoming&&!ownPending&&!locked&&!g.hasBuilding(0,'super');
  cyber.classList.toggle('hostile',!!incoming||locked);$('.topbar').classList.toggle('cyber-active',!cyber.hidden);$('.battlefield').classList.toggle('cyber-disrupted',locked);
  cyber.textContent=locked?`链路干扰 ${Math.ceil(p.cyberLockedUntil-g.time)} 秒 · 自动还击保留`:incoming?`网络攻击预警 ${Math.ceil(incoming.executeAt-g.time)} 秒`:ownPending?`网络攻击排程 ${Math.ceil(ownPending.executeAt-g.time)} 秒`:!g.hasPower(0)?'网络战 · 供电中断':p.cyberCharge>=INTELLIGENCE_RULES.cyberCharge?'网络攻击已就绪':`网络战充能 ${Math.ceil(Math.max(0,INTELLIGENCE_RULES.cyberCharge-(p.cyberCharge||0)))} 秒`;
  if(locked){state.drag=null;state.renderer.dragBox=null;}
  $('#save-btn').disabled = !g.running || !!g.online;
  if (g.map.islandObjective) {
    const {name,beacons,hold}=g.map.islandObjective;
    $('#battle-objective').textContent=`${name} · 信标 ${g.islandSignalsHeld}/${beacons.length} · 驻守 ${Math.min(hold,Math.floor(p.controlScore+1e-6))}/${hold} 秒`;
  } else if (g.relay) {
    const [home, away] = relayScores(g);
    $('#battle-objective').textContent = `我方 ${home} · 对方 ${away} · 目标 ${RELAY.goal} 分`;
  } else if (g.customMission) {
    $('#battle-objective').textContent=missionGoal(g.blueprint);
  } else if (g.nation) {
    $('#battle-objective').textContent=nationProgress(g).brief;
  } else if (g.weekly) {
    $('#battle-objective').textContent=weekStatus(g).text;
  } else if (g.convoy?.run) {
    const r=g.convoy.run;
    $('#battle-objective').textContent='已到港 '+r.delivered+' 艘 · 损失 '+r.lost+' 艘';
  } else if (g.skirmishLayout) {
    const scores=skirmishSeats(g.mapId,g.skirmishLayout).map(side=>{
      const p=g.players[side], label=side===0?'我方':g.isAlly(0,side)?'友军':'对手';
      return label+(side+1)+' '+FACTIONS[p.faction].short+' '+(p.eliminated?'出局':g.victoryMode==='control'?Math.floor(p.controlScore):'在场');
    });
    $('#battle-objective').textContent=scores.join(' · ');
  } else if (g.victoryMode === 'control') $('#battle-objective').textContent = `信标积分 ${Math.floor(p.controlScore)} : ${Math.floor(g.players[1].controlScore)} / ${g.controlGoal}`;
  if (g.challenge) { const s=challengeStatus(g);$('#battle-objective').textContent=`${s.definition.name} · 剩余 ${s.seconds} 秒 · ${isIslandWatch(g)?watchSummary(g).status+' · ':g.challenge.operation?theaterSummary(g)+' · ':''}${isLifeline(g)?`海运 ${lifelineSummary(g).delivered} / ${freightRules(g).goal} · `:g.challenge.intel?`情报 ${g.challenge.intel.completed} / ${s.definition.nodes.length} · `:g.challenge.beachhead?`驻守 ${Math.floor(g.challenge.beachhead.hold)} / ${s.definition.holdTime} 秒 · `:''}${s.definition.targetName} ${s.health}%`; }
  if(g.coop)$('#battle-objective').textContent=COOP_STEPS[g.coop.chapter].name+' · '+coopProgress(g.coop);
  if(g.campaign){const c=campaignSummary(g);$('#battle-objective').textContent=`连续战役 ${c.chapter}/3 · ${c.name} · 驻守 ${c.hold}/${c.holdGoal}秒`;}
  const environmentStatus = $('#environment-status');
  environmentStatus.hidden = !g.map.future;
  if (g.map.future) { const weather = weatherState(g.map, g.time); environmentStatus.textContent = `${weather.phase === 'storm' ? '离子扰动' : weather.phase === 'warning' ? '扰动预警' : '通信稳定'} · ${Math.ceil(weather.remaining)} 秒`; }
  $('#credits').textContent = fmt(p.credits);
  $('#power').textContent = `${p.powerIn} / ${p.powerOut}`;
  $('.resource.power').classList.toggle('warning', !g.hasPower(0));
  if (state.lastPower !== g.hasPower(0)) { gameAudio.say(g.hasPower(0) ? 'powerRestored' : 'powerLow'); state.lastPower = g.hasPower(0); }
  if (p.credits < 5 && (p.buildQueue || g.ownedBuildings(0).some(b => b.active))) gameAudio.say('fundsLow');
  const army = armyComposition(g.ownedUnits(0));
  $('#army').textContent = army.total;
  const inventory=productionOverview(g).inventory;
  $('#army-detail').textContent = `兵 ${inventory.infantry} · 车 ${inventory.vehicles} · 空 ${inventory.air} · 海 ${inventory.naval}`;
  $('#army-detail').classList.toggle('no-infantry',inventory.infantry===0);
  if(state.previousArmyGame!==g){state.previousArmyGame=g;state.previousInfantry=inventory.infantry;}
  else if(state.previousInfantry>0&&inventory.infantry===0){toast('人员剩余 0，可在兵营补充；运输中的人员仍计入数量',true);}
  state.previousInfantry=inventory.infantry;
  $('.resource.army').title = `作战部队 ${army.total}，含运输机内乘员；不含自动物流。人员 ${inventory.infantry}，车辆 ${inventory.vehicles}，空军 ${army.air}，海军 ${army.naval}；各型号数量见右侧部队栏`;
  $('#power-meter').style.setProperty('--power-fill', `${Math.max(0, Math.min(100, p.powerIn / Math.max(1, p.powerOut) * 100))}%`);
  $('.resource.power').title = `供电 ${p.powerIn} / 耗电 ${p.powerOut}${g.hasPower(0) ? ' · 供电正常' : ' · 电力不足，建造发电站'}`;
  $('#clock').textContent = seconds(g.time);
  $('#pause-btn').setAttribute('aria-label', g.paused ? '继续作战' : '暂停游戏');
  $('#pause-btn').title = g.paused ? '继续作战' : '暂停游戏';
  $('#minimap-shell').classList.toggle('radar-offline', !g.hasRadarIntel(0));
  $('#battle-status').textContent = !g.running ? '战斗结束' : g.online && onlineClient.socket?.readyState !== WebSocket.OPEN ? '连接中断，正在重连' : g.online && g.paused ? `等待${g.coop?'队友':'对手'}重连 ${Math.max(0,Math.ceil(((g.room?.deadline||Date.now())-Date.now())/1000))} 秒` : !g.hasPower(0) ? '电力不足' : g.pendingBuilding ? '等待部署建筑' : g.pendingAbility ? '选择技能目标' : g.paused ? '战斗暂停' : g.online ? (g.coop?'双人合作':'联网对战') : g.relay ? '接力 · 剩余 ' + seconds(Math.max(0, Math.ceil(RELAY.duration - g.time))) : '战斗进行中';
  const q = p.buildQueue;
  const activeProducer = g.ownedBuildings(0).find(b => b.active) || g.ownedBuildings(0).find(b => b.queue.length);
  if (g.pendingBuilding) {
    $('#queue-title').textContent = lunarBuildingProfile(g.map.future, g.pendingBuilding, BUILDINGS[g.pendingBuilding]).name; $('#queue-time').textContent = '准备部署'; $('#queue-detail').textContent = g.placingBuilding ? '在基地附近的空地上左键放置' : '点击已完成的建筑，再选择部署位置'; $('#queue-progress').style.width = '100%';
  } else if (q) {
    const d = lunarBuildingProfile(g.map.future, q.type, BUILDINGS[q.type]); $('#queue-title').textContent = d.name; $('#queue-time').textContent = `${Math.ceil(d.time / sandboxSpeed(g, 0) - q.progress)} 秒`;
    $('#queue-detail').textContent = p.credits < 5 ? '资金不足，建造暂停' : '建造中 · 资金随进度扣除'; $('#queue-progress').style.width = `${q.progress / (d.time / sandboxSpeed(g, 0)) * 100}%`;
  } else if (activeProducer?.active) {
    const a = activeProducer.active, d = UNITS[a.type]; $('#queue-title').textContent = equipmentProfile(p.faction, a.type, g.map.future).name;
    const duration = productionDuration(g, activeProducer, a.type);
    $('#queue-time').textContent = `${Math.max(0, Math.ceil(duration - a.progress))} 秒`; $('#queue-detail').textContent = `${lunarBuildingProfile(g.map.future, activeProducer.type, BUILDINGS[activeProducer.type]).name} · ${g.map.future && activeProducer.type === 'barracks' && !g.hasPower(0) ? '缺电暂停' : `队列 ${activeProducer.queue.length} 项`}`;
    $('#queue-progress').style.width = `${Math.min(100, a.progress / duration * 100)}%`;
  } else if (activeProducer?.queue.length) {
    const type = activeProducer.queue[0];
    $('#queue-title').textContent = equipmentProfile(p.faction, type, g.map.future).name;
    $('#queue-time').textContent = '排队中';
    $('#queue-detail').textContent = `${lunarBuildingProfile(g.map.future, activeProducer.type, BUILDINGS[activeProducer.type]).name} · 队列 ${activeProducer.queue.length} 项`;
    $('#queue-progress').style.width = '0%';
  } else {
    $('#queue-title').textContent = '建造序列'; $('#queue-time').textContent = '待命'; $('#queue-detail').textContent = '选择建筑或生产单位开始部署'; $('#queue-progress').style.width = '0%';
  }
  $('#queue-cancel').hidden = !(g.pendingBuilding || q || activeProducer);
  $('#queue-cancel').title = g.pendingBuilding || q ? '取消建筑建造并返还已支付资金' : '取消当前单位生产并返还已支付资金';
  if (commandSelectionKey(g) !== state.lastCommandSelection) updateSelection();
  const selectedEntity = g.selected.length === 1 ? g.getEntity(g.selected[0]) : null;
  const healthLabel = $('#selection-panel .selection-health');
  if (selectedEntity && healthLabel) healthLabel.textContent = selectionStatus(selectedEntity);
  updateSidebar(force);
}

function updateProductionOverview(g,root) {
  const {inventory,types,facilities}=productionOverview(g);
  for(const el of root.querySelectorAll('[data-unit-stock]')){
    const type=el.dataset.unitStock,entry=types[type],count=inventory.types[type]||0;
    const domain=frontlineEnabled(g)?reinforcementDomain(type):null,capacity=domain?g.reinforcementCapacity(0,domain):null;
    const inbound=g.ownedUnits(0).filter(u=>u.reinforcement?.type===type&&u.reinforcement.phase==='inbound').length;
    if(frontlineEnabled(g)){const d=UNITS[type];el.closest('button').disabled=!g.hasBuilding(0,'hq')||!g.hasBuilding(0,reinforcementProducer(g,type))||!!(d.requires&&!g.hasBuilding(0,d.requires))||!!(capacity&&capacity.free<=0);}
    el.textContent=(capacity?`编制 ${capacity.used+capacity.pending}/${capacity.capacity} · `:'')+`现有 ${count}`+(inbound?` · 在途 ${inbound}`:'')+(entry?.active?` · ${entry.active>1?`${entry.active}线生产，最快 `:''}${entry.stopped||`剩 ${entry.remaining} 秒`}`:'')+(entry?.queued?` · 排队 ${entry.queued}`:'');
  }
  for(const el of root.querySelectorAll('[data-producer-status]')){
    const tasks=facilities.filter(f=>f.producer===el.dataset.producerStatus);
    const active=tasks.filter(f=>f.type),queued=tasks.reduce((sum,f)=>sum+f.queued,0);
    el.textContent=active.length?`${active.length}线${frontlineEnabled(g)?'准备增援':'生产'} · ${active.map(f=>`${equipmentProfile(g.players[0].faction,f.type,g.map.future).name} ${f.stopped||`${f.remaining}秒`}`).join(' / ')}`:queued?`排队 ${queued} 项`:g.hasBuilding(0,el.dataset.producerStatus)?'待命':'未部署';
  }
  for(const el of root.querySelectorAll('[data-build-time]')){
    const type=el.dataset.buildTime,q=g.players[0].buildQueue;
    if(g.pendingBuilding===type)el.textContent='待部署';
    else if(q?.type===type)el.textContent=g.paused?'已暂停':g.players[0].credits<=0?'缺钱暂停':`剩 ${Math.max(0,Math.ceil(BUILDINGS[type].time/sandboxSpeed(g,0)-q.progress))} 秒`;
  }
}

function updateSidebar(force = false) {
  const g = state.game; if (!g) return;
  const root = $('#sidebar-content');
  if (isLifeline(g)) {
    const s=lifelineSummary(g), key=`lifeline:${Math.ceil(g.time)}:${g.paused}:${g.players[0].credits<10}:${g.hasPower(0)}:${JSON.stringify(s.control)}:${s.ports.map(p=>p.id)}:${s.ships.map(u=>`${u.id}:${u.freight.blockedReason}:${u.freight.phase}`)}`;
    if(!force&&(root.dataset.renderKey===key||root.contains(document.activeElement)&&document.activeElement.matches('select')))return;
    root.dataset.renderKey=key;root.innerHTML=(isIslandWatch(g)?watchPanelHTML(g,icon):'')+theaterPanelHTML(g,icon)+lifelinePanelHTML(g,icon,state.renderer.freightRoutesVisible!==false);
    bindTheaterFocus(root,g);
    root.querySelectorAll('[data-watch-focus]').forEach(button=>button.addEventListener('click',()=>{const e=g.getEntity(button.dataset.watchFocus);if(e)state.renderer.centerOn(e.x,e.y);}));
    root.querySelectorAll('[data-freight]').forEach(input=>input.addEventListener('change',()=>{
      const field=input.dataset.freight;
      if(field==='routes')state.renderer.freightRoutesVisible=input.checked;
      else g.configureFreight(0,{[field]:field==='paused'?input.checked:field==='homeId'?Number(input.value):input.value});
      updateSidebar(true);
    }));
    root.querySelectorAll('[data-lifeline-focus]').forEach(button=>button.addEventListener('click',()=>{const e=g.getEntity(Number(button.dataset.lifelineFocus));if(e)state.renderer.centerOn(e.x,e.y);}));
    refreshIcons();return;
  }
  if (g.challenge) {
    if(g.challenge.operation){
      const key=`theater:${Math.floor(g.time*2)}:${state.tab}`;
      if(!force&&root.dataset.renderKey===key)return;
      root.dataset.renderKey=key;root.innerHTML=theaterPanelHTML(g,icon);bindTheaterFocus(root,g);refreshIcons();return;
    }
    const s=challengeStatus(g),key=`challenge:${g.challenge.id}:${s.seconds}:${s.health}:${s.remaining}:${g.challenge.wave}:${g.challenge.intel?.completed}:${Math.floor((g.challenge.intel?.progress||0)*5)}:${Math.floor((g.challenge.beachhead?.hold||0)*5)}:${s.activity}:${state.tab}`;
    if (!force&&root.dataset.renderKey===key) return;
    root.dataset.renderKey=key;
    const intel=g.challenge.intel,d=s.definition,beachhead=g.challenge.beachhead;
    const progress=intel?`<div><dt>已获情报</dt><dd>${intel.completed} / ${d.nodes.length}</dd></div><div><dt>采集状态</dt><dd>${RECON_ACTIVITY_LABELS[s.activity]}${s.activity==='scanning'?` · ${intel.progress.toFixed(1)} / ${d.scanTime} 秒`:''}</dd></div>`:beachhead?`<div><dt>驻守进度</dt><dd>${beachhead.hold.toFixed(1)} / ${d.holdTime} 秒</dd></div><div><dt>据点状态</dt><dd>${BEACHHEAD_ACTIVITY_LABELS[s.activity]}</dd></div><div><dt>东岸突击</dt><dd>${g.challenge.wave} / ${d.waves.length}${s.nextIn!==null?` · 下波 ${s.nextIn} 秒`:''}</dd></div>`:`<div><dt>突击波次</dt><dd>${g.challenge.wave} / ${d.waves.length}${s.nextIn!==null?` · 下波 ${s.nextIn} 秒`:''}</dd></div><div><dt>剩余敌军</dt><dd>${s.remaining}</dd></div>`;
    const nodes=intel?`<ol class="recon-objectives">${d.nodes.map((n,i)=>`<li class="${i<intel.completed?'complete':i===intel.completed?'current':''}"><button type="button" data-challenge-focus="node-${i}" title="定位${n.name}">${icon(i<intel.completed?'check':'map-pin')}<span>${i+1}. ${n.name}</span><small>${i<intel.completed?'已记录':i===intel.completed?'当前目标':'待侦察'}</small></button></li>`).join('')}</ol>`:'';
    root.innerHTML=`<section class="challenge-objectives"><h3>${d.name}</h3><p>${d.briefing}</p><dl><div><dt>任务目标</dt><dd>${intel?'采集三处情报，侦察员安全撤离':beachhead?'保护登陆舰，接管并驻守东岸通信站':`${d.targetName}存续${g.challenge.id==='corridor'?'并抵达撤离区':'并清除全部突击'}`}</dd></div><div><dt>目标生命</dt><dd>${s.health}%</dd></div><div><dt>剩余时间</dt><dd>${s.seconds} 秒</dd></div>${progress}</dl>${nodes}<p>固定编队 · 有限整备资金 · 不开放生产和外部物资收入</p><p>星级：完成任务；目标生命 ≥70%；${beachhead?'战斗损失':'部队损失'}不超过 1 支。${beachhead?'工程师接管后转为驻站人员，不计战损。':''}挑战不计遭遇战荣誉。</p><button class="secondary-btn" data-challenge-focus="target">${icon('locate-fixed')} 定位${intel?'侦察员':'保护目标'}</button>${g.challenge.id==='corridor'||intel||beachhead?`<button class="secondary-btn" data-challenge-focus="exit">${icon('flag')} 定位${beachhead?'东岸通信站':'撤离区'}</button>`:''}</section>`;
    root.querySelectorAll('[data-challenge-focus]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.challengeFocus,point=key==='exit'?d.objective:key.startsWith('node-')?d.nodes[Number(key.slice(5))]:s.target;if(point)state.renderer.centerOn(point.x,point.y);}));
    refreshIcons(); return;
  }
  updateCommandPanels(root,g);
  const queues = g.ownedBuildings(0).filter(b => PRODUCERS.includes(b.type)).map(b => `${b.type}:${b.active?.type || ''}:${b.queue.join(',')}`).join(';');
  const key = `${g.campaign?.chapter??''}:${g.players[0].doctrine?.id||''}:${g.players[0].doctrinePending?.id||''}:${g.players[0].credits<DOCTRINE_COST}:${state.tab}:${queues}:${g.players[0].buildQueue?.type || ''}:${g.pendingBuilding || ''}:${g.ownedBuildings(0).map(b => b.type).join(',')}:${g.players[0].abilityCharge >= 100}:${g.players[0].abilityCharge>=100}:${g.players[0].abilityCooldown > 0}:${g.players[0].credits < 650}:${g.players[0].credits < 1000}:${(g.players[0].satelliteReadyAt||0)>g.time}:${(g.players[0].satelliteUntil||0)>g.time}:${g.hasPower(0)}`;
  const intelligenceKey=`${(g.players[0].cyberCharge||0)>=INTELLIGENCE_RULES.cyberCharge}:${!!g.players[0].cyberPending}:${g.isControlLocked(0)}:${g.nuclearEnabled}:${(g.players[0].nuclearCharge||0)>=DETERRENCE.charge}:${!!g.players[0].nuclearPending}:${!!g.players[0].nuclearSpent}:${g.players[0].credits<DETERRENCE.cost}`;
  if (!force && root.dataset.renderKey === key&&root.dataset.intelligenceKey===intelligenceKey) {updateProductionOverview(g,root);return;}
  root.dataset.renderKey = key;
  root.dataset.intelligenceKey=intelligenceKey;
  const p = g.players[0], faction = FACTIONS[p.faction];
  if (state.tab === 'build') {
    root.innerHTML = `<p class="content-subhead">基地设施 · 按顺序解锁</p><div class="action-list">${(frontlineEnabled(g)?FRONTLINE_BUILDINGS:BUILD_ORDER).filter(type => (!BUILDINGS[type].nuclear||g.nuclearEnabled)&&(!BUILDINGS[type].naval || g.map.water) && supportsMap(BUILDINGS[type].map, g.mapId)).map(type => {
      const d = lunarBuildingProfile(g.map.future, type, frontlineBuilding(g,type)), locked = !g.canBuild(0, type), queued = p.buildQueue?.type === type || g.pendingBuilding === type;
      const label = locked ? `需要 ${lunarBuildingProfile(g.map.future, d.requires, BUILDINGS[d.requires])?.name || '指挥中心'}` : d.desc;
      const ready = g.pendingBuilding === type;
      return `<button class="action-card ${locked ? 'locked' : ''} ${queued ? 'queued' : ''}" data-build="${type}" ${!ready && (locked || p.buildQueue || g.pendingBuilding) ? 'disabled' : ''} title="${ready ? '建造完成，点击部署' : d.desc}"><span class="action-icon"><img src="${modelThumbnail(frontlineEnabled(g)&&type==='refinery'?'frontlineWarehouse':equipmentModel(p.faction, type, g.map.future), teamVisual(0).color)}" alt=""></span><span class="action-text"><strong>${d.name}</strong><small>${ready ? '已完成 · 点击部署' : label}</small></span><span class="action-cost">${ready ? '部署' : `¤ ${fmt(d.cost)}`}<small data-build-time="${type}">${ready ? '待命' : `${Math.ceil(d.time / sandboxSpeed(g,0))} 秒`}</small></span></button>`;
    }).join('')}</div>`;
    root.querySelectorAll('[data-build]').forEach(button => button.addEventListener('click', () => {
      if (g.pendingBuilding === button.dataset.build) { g.placingBuilding = true; g.orderMode = null; clearOrderButtons(); updateUI(true); }
      else if (g.startBuild(0, button.dataset.build)) updateUI(true);
    }));
  } else if (state.tab === 'units') {
    const origin=g.sharedArsenal?(p.armoryOrigin||p.faction):p.faction;
    const picker=g.sharedArsenal?'<label>装备体系 <select id="armory-origin">'+Object.entries(FACTIONS).map(([id,f])=>'<option value="'+id+'"'+(id===origin?' selected':'')+'>'+f.name+'</option>').join('')+'</select></label>':'';
    root.innerHTML = picker + (frontlineEnabled(g)?FRONTLINE_PRODUCERS:PRODUCERS).map(producer => {
      const types = UNIT_ORDER.filter(type => unitAllowedInRoster(type,g.map) && fuelUnitAvailable(g,type) && (type !== 'harvester' || g.economyMode === 'mining') && UNITS[type].producer && reinforcementProducer(g,type) === producer && (!UNITS[type].faction || UNITS[type].faction === origin) && (!UNITS[type].naval || g.map.water) && unitMapSupports(type,g));
      if (!types.length) return '';
      const facilities = g.ownedBuildings(0, producer), count = facilities.reduce((sum,b) => sum + b.queue.length + (b.active ? 1 : 0),0);
      const producerName = lunarBuildingProfile(g.map.future, producer, frontlineBuilding(g,producer)).name;
      return `<section class="production-group" data-producer="${producer}"><h3><span>${producerName}</span><small data-producer-status="${producer}">${!facilities.length ? '未部署' : count ? `${count} 项生产任务` : '待命'}</small>${count ? `<button class="icon-btn" data-cancel-producer="${producer}" title="取消${producerName}当前生产" aria-label="取消${producerName}当前生产">${icon('x')}</button>` : ''}</h3><div class="action-list">${types.map(type => {
        const d = UNITS[type], missing = missingProductionFacility(g, 0, type), locked = !!missing;
        const profile = equipmentProfile(origin, type, g.map.future);
        const label = locked ? `需要 ${lunarBuildingProfile(g.map.future, missing, frontlineBuilding(g, missing)).name}` : frontlineEnabled(g) ? frontlineUnitDescription(type) : isLunarRobot(g.map, type) ? '电池驱动 · 电力充能' : d.desc;
        return `<button class="action-card ${locked ? 'locked' : ''}" data-unit="${type}" ${locked ? 'disabled' : ''} title="${profile.category} · ${profile.country}：${profile.description}；游戏定位：${d.desc}"><span class="action-icon"><img src="${modelThumbnail(equipmentModel(origin, type, g.map.future), teamVisual(0).color)}" alt=""></span><span class="action-text"><strong>${profile.name}</strong>${unitRole(type, origin) ? `<em class="unit-role">${unitRole(type, origin)}</em>` : ''}<span class="unit-stock" data-unit-stock="${type}">现有 0</span><small>${label} · ${profile.category}</small></span><span class="action-cost">¤ ${fmt(g.unitCost(0, type))}<small>${Math.ceil(productionDuration(g, {owner:0,type:producer}, type))} 秒</small></span></button>`;
      }).join('')}</div></section>`;
    }).join('');
    root.querySelector('#armory-origin')?.addEventListener('change',event=>{p.armoryOrigin=event.target.value;updateUI(true);});
    root.querySelectorAll('[data-unit]').forEach(button => button.addEventListener('click', () => { if (!g.queueUnit(0, button.dataset.unit,origin)) toast(frontlineEnabled(g)?'接收队列或编制已满；舰载机需要有空位的航母':UNITS[button.dataset.unit].limit?'该装备已达到数量上限（含生产队列），或队列已满':'生产队列已满', true); updateUI(true); }));
    root.querySelectorAll('[data-cancel-producer]').forEach(button => button.addEventListener('click', () => {
      const facilities = g.ownedBuildings(0, button.dataset.cancelProducer), facility = facilities.find(b => b.active) || facilities.find(b => b.queue.length);
      if (facility) g.cancelUnitProduction(0, facility.id);
      updateUI(true);
    }));
  } else {
    const ready = g.strategicEnabled!==false && g.hasBuilding(0, 'super') && g.hasPower(0) && p.abilityCharge >= 100 && p.abilityCooldown <= 0 && p.credits >= 650;
    root.innerHTML = `<div class="tactic-panel" style="--faction-color:${faction.color}"><div class="tactic-banner"><strong>${faction.role}</strong><p>${faction.summary}<br>${faction.perk}</p></div><div class="ability-card"><div class="ability-card-header"><strong>${faction.ability}</strong>${icon('crosshair')}</div><p>${faction.abilityDesc}</p><div class="ability-charge"><div style="width:${p.abilityCharge}%"></div></div><div class="ability-meta"><span>充能 ${Math.floor(p.abilityCharge)}%</span><span>消耗 ¤ 650</span></div><button class="ability-button" id="ability-button" ${ready ? '' : 'disabled'}>${ready ? p.faction === 'china' ? '启动协同电子防护' : '选择打击区域' : !g.hasBuilding(0, 'super') ? (frontlineEnabled(g)?'需要指挥中心、仓库与机场':'需要战略武器站') : !g.hasPower(0) ? '电力不足' : p.abilityCooldown > 0 ? `冷却 ${Math.ceil(p.abilityCooldown)} 秒` : p.credits < 650 ? '资金不足' : '正在充能'}</button></div><div class="tactic-details">${g.economyMode==='convoy'?'<div>运输卸货到账：空运720、海运900，护送物资才能保持收入</div>':'<div>黄矿：每份1资金 · 宝石：每份2资金</div>'}<div>中立油井：每座 +11 资金/秒</div><div>雷达信标：占领后获得中央视野与小地图</div><div>断电：炮塔与雷达停用，高级生产减速</div><div>胜利目标：${g.relay ? '接力先到 180 分或限时结束领先' : VICTORY_MODES[g.victoryMode].description.replace('240', String(g.controlGoal))}</div></div></div>`;
    $('#ability-button').addEventListener('click', () => {
      if (p.faction === 'china') g.castAbility(0, 0);
      else { g.pendingAbility = true;g.pendingNuclear=false;g.pendingCruise=null; toast('左键选择已侦察的技能目标区域'); }
      updateUI(true);
    });
    const cooldown = Math.ceil(Math.max(0, (p.satelliteReadyAt || 0) - g.time));
    const satelliteReady = g.hasBuilding(0, 'radar') && g.hasBuilding(0, 'lab') && g.hasPower(0) && p.credits >= 1000 && !cooldown;
    root.querySelector('.tactic-details').firstElementChild.textContent = g.economyMode === 'mining' ? '矿石：黄矿 1／宝石 2 资金' : '空运每批 720、海运每批 900。最短班次间隔 36／60 秒，前班退出后再发下一班，卸货到账。仓库损失后空运改送指挥中心，每批降为 180。';
    if(g.economyMode==='convoy'){
      const route=g.logistics[0],status=(type,channel)=>{
        const u=g.economicFreight(0,type)[0];
        if(u)return FREIGHT_STATUS[u.freight.blockedReason||u.freight.phase]||'运输中';
        if(!g.freightDestination(0,channel==='Sea'))return '缺少接收建筑';
        return `待发 ${Math.max(0,Math.ceil(route[`next${channel}`]-g.time))} 秒`;
      };
      root.querySelector('.tactic-details').insertAdjacentHTML('beforeend',`<div>空运：${status('freightPlane','Air')} · 海运：${status('containerShip','Sea')}</div><div>累计交付 ${Math.floor(route.delivered)} · 运输损失 ${Math.floor(route.lost)} 资金</div>`);
    }
    root.querySelector('.tactic-details').insertAdjacentHTML('beforebegin', `<div class="ability-card"><div class="ability-card-header"><strong>侦察卫星</strong>${icon('satellite')}</div><p>全图视野 8 秒 · 潜航仍需声呐 · 冷却 120 秒</p><div class="ability-meta"><span>${(p.satelliteUntil || 0) > g.time ? '卫星过境中' : cooldown ? `冷却 ${cooldown} 秒` : '待命'}</span><span>¤ 1,000</span></div><button class="ability-button" id="satellite-button" ${satelliteReady ? '' : 'disabled'}>${icon('satellite')} ${satelliteReady ? '请求卫星侦察' : !g.hasBuilding(0, 'lab') || !g.hasBuilding(0, 'radar') ? (frontlineEnabled(g)?'需要仓库与机场雷达':'需要雷达站与实验室') : !g.hasPower(0) ? '电力不足' : cooldown ? '卫星重新部署中' : '资金不足'}</button></div>`);
    $('#satellite-button').addEventListener('click', () => { g.activateSatellite(0); updateUI(true); });
    const cyberReady=g.hasBuilding(0,'super')&&g.hasPower(0)&&!p.cyberPending&&(p.cyberCharge||0)>=INTELLIGENCE_RULES.cyberCharge&&p.credits>=INTELLIGENCE_RULES.cyberCost&&!g.isControlLocked(0);
    root.querySelector('.tactic-details').insertAdjacentHTML('beforebegin',`<div class="ability-card"><div class="ability-card-header"><strong>指令链路干扰</strong>${icon('network')}</div><p>120 秒充能 · 12 秒预警 · 干扰新指令 4 秒<br>部队仍自动还击；源站摧毁或断电立即解除。</p><div class="ability-meta"><span>${Math.floor(p.cyberCharge||0)} / 120 秒</span><span>¤ 500</span></div><button id="cyber-button" class="ability-button" ${cyberReady?'':'disabled'}>${icon('radio-tower')}${cyberReady?'排程网络攻击':p.cyberPending?'攻击已排程':!g.hasBuilding(0,'super')?(frontlineEnabled(g)?'需要指挥中心、仓库与机场':'需要战略武器站'):!g.hasPower(0)?'电力不足':p.credits<500?'资金不足':'网络系统充能中'}</button></div>`);
    if(g.strategicEnabled===false){ $('#cyber-button').disabled=true; $('#ability-button').disabled=true; }
    $('#cyber-button').addEventListener('click',()=>{g.launchCyber(0);updateUI(true);});
    if(g.nuclearEnabled){
      const ready=g.nuclearReady(0),pending=p.nuclearPending;
      root.querySelector('.tactic-details').insertAdjacentHTML('beforebegin',`<div class="ability-card nuclear-control"><div class="ability-card-header"><strong>战略核威慑</strong>${icon('radiation')}</div><p>8 秒可中止准备 · 20 秒公开落区预警<br>敌我均受区域伤害；反导多次拦截、疏散和设施突袭可反制。</p><div class="ability-charge"><div style="width:${Math.min(100,(p.nuclearCharge||0)/DETERRENCE.charge*100)}%"></div></div><div class="ability-meta"><span>${p.nuclearSpent?'本局已发射':pending?'发射准备中':`${Math.floor(p.nuclearCharge||0)} / ${DETERRENCE.charge} 秒`}</span><span>¤ 4,500 · 每局一次</span></div><button id="nuclear-button" class="ability-button" ${ready?'':'disabled'}>${icon('crosshair')}${ready?'选择威慑落区':p.nuclearSpent?'本局次数已用尽':pending?'准备中，落区已公开':!g.hasBuilding(0,'nuclearSilo')?'需要战略威慑发射井':!g.hasPower(0)?'电力不足':!g.hasBuilding(0,'radar')||!g.hasBuilding(0,'lab')?(frontlineEnabled(g)?'需要仓库与机场雷达':'需要雷达站与实验室'):p.credits<4500?'资金不足':'战略系统准备中'}</button></div>`);
      $('#nuclear-button').addEventListener('click',()=>{g.pendingAbility=true;g.pendingNuclear=true;g.pendingCruise=null;g.placingBuilding=false;toast('选择当前可见区域，投入后不退款；落区将公开，友军也需疏散。');});
    }
    if(g.fuelVersion===1)root.querySelector('.tactic-details').insertAdjacentHTML('beforeend','<div>动力独立消耗：低油按返程距离预警并自动返场。补给先供油后补弹；陆军与舰艇耗尽停驶，空中飞机有20秒救援窗口，未获供油会坠毁。</div><div>维修补给车保障陆军；加油机为飞机供油；补给舰停航脱战后供油补弹。机场、港口需供电与资金。</div>');
    root.querySelector('.tactic-details').insertAdjacentHTML('beforeend','<div>物资箱：陆军回收 300；设备回收场：工程师／矿车／补给车回收 900。</div><div>能源仓：工程师接管，40 电力、有限 1800 库存，可作为扩建前哨。</div>');
  }
  if(commandEnabled(g)&&state.tab==='tactics')drawDoctrinePanel(root,g);
  if(g.campaign)drawCampaignPanel(root,g);
  updateProductionOverview(g,root);
  refreshIcons();
}

function bindTheaterFocus(root,g) {
  root.querySelectorAll('[data-theater-focus]').forEach(button=>button.addEventListener('click',()=>{
    const key=button.dataset.theaterFocus,d=theaterDefinition(g);
    const point=key==='objective'?d.objective:key==='collection'?d.collection:g.getEntity(Number(key));
    if(point)state.renderer.centerOn(point.x,point.y);
  }));
}

function updateSelection() {
  const g = state.game; if (!g) return;
  state.lastCommandSelection = commandSelectionKey(g);
  const selected = g.selected.map(id => g.getEntity(id)).filter(Boolean);
  $('#unload-btn').hidden = !selected.some(e => e.kind === 'unit' && UNITS[e.type].capacity);
  $('#unload-btn span').textContent=selected.length&&selected.every(e=>e.type==='carrier')?'起飞':'卸载';
  $('#carrier-recall-btn').hidden=!selected.some(e=>e.type==='carrier');
  $('#carrier-recall-btn').disabled=!selected.some(e=>e.type==='carrier'&&(g.carrierAircraft(e).length || g.carrierArrivals(e).length || g.idleCarrierAircraft(e).length));
  $('#resupply-btn').hidden = !selected.some(e => e.kind === 'unit' && e.type!=='harvester'&&(e.type!=='supply'||fuelProfile(g,e)) && !UNITS[e.type].tags.includes('logistics'));
  const selectionKey = selected.map(entity => entity.id).join(',');
  if (selectionKey !== state.lastSelection) { state.dismissedInspectorId = null; gameAudio.selection(selected); state.lastSelection = selectionKey; }
  const panel = $('#selection-panel');
  panel.dataset.selectionKind = !selected.length ? 'none' : selected.every(e => e.kind === 'unit') ? 'units' : 'building';
  panel.dataset.selectionCount = String(selected.length);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (!selected.length) panel.innerHTML = `<span class="hud-label">当前选择</span><strong>未选择单位</strong><span>${touch ? '轻点选择 · 拖动地图' : '左拖框选 · 右拖平移 · 右键指令'}</span>`;
  else if (selected.length === 1) {
    const e = selected[0], profile = e.kind === 'unit' ? equipmentProfile(e.equipmentFaction || g.players[e.owner].faction, e.type, g.map.future) : null, name = profile ? profile.name : lunarBuildingProfile(g.map.future, e.type, BUILDINGS[e.type]).name;
    const actions = e.kind === 'building' ? `<div class="selection-actions"><button type="button" data-action="repair" class="${e.repairing ? 'active' : ''}" title="${e.hp >= e.maxHp && !e.repairing ? '建筑完好' : e.repairing ? '停止维修' : '维修建筑'}" ${e.hp >= e.maxHp && !e.repairing ? 'disabled' : ''}>${icon('wrench')}</button>${e.type === 'hq' ? '' : `<button type="button" data-action="sell" title="出售建筑，返还一半造价" aria-label="出售建筑">${icon('coins')}<span>出售</span></button>`}</div>` : e.type === 'apc' ? `<div class="selection-actions"><button type="button" data-action="unload" title="乘员下车" aria-label="乘员下车">${icon('log-out')}</button></div>` : '';
    const robot = e.kind === 'unit' && isLunarRobot(g.map, e.type);
    const unitActions = e.kind === 'unit' && e.owner === 0 && !UNITS[e.type].tags.includes('logistics') ? `<div class="selection-actions">${UNITS[e.type].capacity ? `<button type="button" data-action="unload" title="卸载部队" aria-label="卸载部队">${icon('log-out')}</button>` : ''}${robot || fuelProfile(g,e) || UNITS[e.type].ammo || UNITS[e.type].tags.some(t => ['air', 'ship'].includes(t)) ? `<button type="button" data-action="resupply" title="${robot ? '返回充电维修' : '返回基地维修补给'}" aria-label="${robot ? '返回充电维修' : '返回基地维修补给'}">${icon(robot ? 'battery-charging' : 'fuel')}</button>` : ''}${e.type === 'supply' ? `<button type="button" data-action="auto-supply" class="${e.autoSupply !== false ? 'active' : ''}" aria-pressed="${e.autoSupply !== false}" title="自动寻找保障目标" aria-label="自动寻找保障目标">${icon('scan-search')}</button>` : ''}</div>` : '';
    panel.innerHTML = `<span class="hud-label">${unitTitle(g,e)||'当前选择'}${profile ? ` · ${profile.category}` : ''}</span><strong>${name}</strong><span class="selection-health">${selectionStatus(e)}</span>${profile ? `<span class="equipment-detail" title="${profile.description}">${profile.description}${inCover(g.map, e) && !inTrench(g,e) ? ' · 掩体内' : ''}</span>` : ''}${e.kind === 'building' ? actions : unitActions}`;
    if(fuelProfile(g,e)){
      const ammo=UNITS[e.type].ammo;
      panel.insertAdjacentHTML('beforeend',`<div class="fuel-readout"><div><span>动力 <b>${Math.ceil(e.fuel)}%</b></span><progress aria-label="动力余量" max="100" value="${e.fuel}"></progress></div><div><span>弹药 <b>${ammo?`${e.ammo}/${ammo}`:'无武装'}</b></span>${ammo?`<progress aria-label="弹药余量" max="${ammo}" value="${e.ammo}"></progress>`:''}</div><small>${fuelStatus(g,e)||'动力与弹药独立消耗'}${FUEL_SUPPORT[e.type]?` · 供油库存 ${Math.floor(e.fuelStock)}/${FUEL_SUPPORT[e.type].stock}${e.type==='supplyShip'?` · 弹药库存 ${Math.floor(e.ammoStock)}/90`:''}`:''}</small></div>`);
      if(['tanker','supplyShip'].includes(e.type)){
        panel.querySelector('.selection-actions').insertAdjacentHTML('beforeend',`<button type="button" data-action="auto-fuel" class="${e.autoFuel!==false?'active':''}" aria-pressed="${e.autoFuel!==false}" aria-label="自动动力保障" title="自动动力保障">${icon('fuel')}</button>`);
        panel.querySelector('[data-action="auto-fuel"]').addEventListener('click',()=>{if(!g.paused)g.toggleAutoFuel(e);updateSelection();});
      }
    }
    if (supportsDroneAutonomy(e)) panel.querySelector('.selection-actions').insertAdjacentHTML('beforeend', `<button type="button" data-action="auto-drone" class="${e.autoDrone ? 'active' : ''}" aria-pressed="${!!e.autoDrone}" title="自主值守：基地警戒、任务结束返航、低弹低血整备" aria-label="自主值守">${icon('radar')}</button>`);
    if (e.type === 'carrier') {
      panel.querySelector('.selection-health').textContent = `生命 ${Math.ceil(e.hp)} / ${e.maxHp} · ${carrierAirGroupLabel(g, e)} · 自卫弹 ${e.defenseAmmo ?? 12} / 12${e.order?.type === 'rearm' ? ' · 返港整备' : ''}`;
      const launch = panel.querySelector('[data-action="unload"]');
      if (launch) { launch.title = '舰载机起飞'; launch.setAttribute('aria-label', '舰载机起飞'); launch.innerHTML = icon('plane-takeoff'); }
    }
    if (e.freight) panel.querySelector('.selection-health').textContent += ` · ${e.freight.phase === 'unloading' ? `卸货 ${Math.floor(e.freight.progress)} 秒` : e.freight.phase === 'outbound' ? '空载返航' : e.freight.holding ? '等待接收航线' : '物资运输中'} · 待交付 ¤ ${e.freight.value}`;
    if (e.type === 'harvester') panel.insertAdjacentHTML('beforeend', `<div class="selection-actions"><button type="button" data-action="recycle" title="回收矿车，按剩余生命返还一半造价" aria-label="回收矿车">${icon('coins')}</button></div>`);
    if (!panel.querySelector('.selection-actions')) panel.insertAdjacentHTML('beforeend', '<div class="selection-actions"></div>');
    if (e.type === 'counterIntel' && e.owner === 0) {
      const enabled = e.counterIntelEnabled !== false;
      panel.querySelector('.selection-actions').insertAdjacentHTML('beforeend', `<button type="button" data-action="counter-intel" class="${enabled ? 'active' : ''}" aria-pressed="${enabled}" title="${enabled ? '关闭反卫星侦察' : '开启反卫星侦察'}" aria-label="反侦察设备开关">${icon('shield-check')}</button>`);
      panel.querySelector('[data-action="counter-intel"]').addEventListener('click', () => { if (!g.paused) g.toggleCounterIntel(e); updateSelection(); });
    }
    if (e.type === 'submarine' && e.owner === 0 && !g.map.future) {
      const reason = g.isControlLocked(e.owner)?'指令链路受干扰':cruiseAvailability(g,e), ammo = e.cruiseAmmo || 0, cooldown = Math.max(0,Math.ceil((e.cruiseReadyAt || 0)-g.time));
      panel.insertAdjacentHTML('beforeend',`<div class="cruise-control"><span>巡航弹 ${ammo}/${CRUISE.capacity} · ${reason || (cooldown ? '冷却 '+cooldown+'秒' : '对地打击 220–900')}</span><div><button type="button" data-action="buy-cruise" ${g.paused || reason || ammo>=CRUISE.capacity || g.players[0].credits<CRUISE.cost ? 'disabled' : ''}>装填 ¤${CRUISE.cost}</button><button type="button" data-action="cruise" ${g.paused || reason || !ammo || cooldown ? 'disabled' : ''}>选择对地目标</button></div></div>`);
      panel.querySelector('[data-action="buy-cruise"]').addEventListener('click',()=>{g.buyCruise(e);updateSelection();updateUI(true);});
      panel.querySelector('[data-action="cruise"]').addEventListener('click',()=>{g.pendingAbility=true;g.pendingNuclear=false;g.pendingCruise=e.id;g.placingBuilding=false;toast('选择已侦察的敌方地面目标；潜艇发射后短暂暴露');});
    }
    panel.querySelector('.selection-actions').insertAdjacentHTML('beforeend', `<button type="button" data-action="catalog" title="查看图鉴" aria-label="查看图鉴">${icon('book-open')}</button>`);
    panel.querySelector('[data-action="catalog"]').addEventListener('click', () => openCatalog(e));
    panel.querySelector('[data-action="recycle"]')?.addEventListener('click', () => { g.sellHarvester(0, e.id); updateUI(true); });
    panel.querySelector('[data-action="repair"]')?.addEventListener('click', () => { g.toggleRepair(0, e.id); updateSelection(); });
    panel.querySelector('[data-action="sell"]')?.addEventListener('click', () => { g.sellBuilding(0, e.id); updateUI(true); });
    panel.querySelector('[data-action="unload"]')?.addEventListener('click', () => { g.unloadTransport(e); updateSelection(); });
    panel.querySelector('[data-action="resupply"]')?.addEventListener('click', () => { if (!g.paused) g.requestResupply(e); updateSelection(); });
    panel.querySelector('[data-action="auto-supply"]')?.addEventListener('click', () => { if (!g.paused) g.toggleAutoSupply(e); updateSelection(); });
    panel.querySelector('[data-action="auto-drone"]')?.addEventListener('click', () => { if (!g.paused) g.toggleAutoDrone(e); updateSelection(); });
    refreshIcons();
  } else panel.innerHTML = `<span class="hud-label">当前选择</span><strong>${selected.length} 个单位</strong><span>${touch ? '选择指令后轻点目标' : '右键移动或攻击 · A 攻击移动 · S 停止'}</span>`;
  const combatUnits = selected.filter(e => e.owner === 0 && !e.embarkedIn && supportsCombatStance(e));
  if (combatUnits.length) {
    const stances = new Set(combatUnits.map(combatStance)), current = stances.size === 1 ? [...stances][0] : null;
    panel.insertAdjacentHTML('beforeend', `<div class="combat-stance-control"><span>交战姿态 · ${current ? COMBAT_STANCES[current].name : '混合编队'}</span><div role="group" aria-label="陆军交战姿态">${Object.entries(COMBAT_STANCES).map(([key,d]) => `<button type="button" data-stance="${key}" aria-label="${d.name}" aria-pressed="${current===key}" title="${d.name}：${d.description}" ${g.paused || g.isControlLocked(0) ? 'disabled' : ''}>${icon(d.icon)}</button>`).join('')}</div></div>`);
    panel.querySelectorAll('[data-stance]').forEach(button => button.addEventListener('click', () => { g.setCombatStance(button.dataset.stance); updateSelection(); }));
    refreshIcons();
  }
  const pending = Math.max(0, ...selected.filter(e => e.owner === 0).map(e => e.orderQueue?.length || 0));
  if (pending) {
    panel.insertAdjacentHTML('beforeend', `<div class="selection-actions"><button type="button" data-action="clear-waypoints" title="清空 ${pending} 个待执行航点，保留当前指令" aria-label="清空待执行航点">${icon('list-x')}<span class="waypoint-count">${pending}</span></button></div>`);
    panel.querySelector('[data-action="clear-waypoints"]').addEventListener('click', () => { if (!g.paused) g.clearQueuedOrders(); updateSelection(); });
    refreshIcons();
  }
}

function updatePanControl() {
  const button = $('#pan-map-btn');
  button.setAttribute('aria-pressed', String(state.cameraPanMode));
  button.title = state.cameraPanMode ? '拖图已开启 · 轻点选取 · Shift左拖框选 · Esc退出' : '拖拽地图模式（M）';
  const canvas = state.renderer?.canvas || $('#game-canvas');
  if (!canvas) return;
  ensureBattleCanvas(canvas, document);
  canvas.classList.toggle('pan-mode', state.cameraPanMode);
  canvas.classList.toggle('panning', Boolean(state.panning?.moved || state.panning?.button !== undefined && state.panning.button !== 2));
}

function updateBuildingInspector(now) {
  const g = state.game, r = state.renderer, panel = $('#building-info');
  if (!g || !r || !$('#modal').classList.contains('hidden') || g.placingBuilding || g.pendingAbility || state.panning || state.touchPan || state.touchPinching || state.drag?.moved) { panel.hidden = true; return; }
  const selected = g.selected.length === 1 ? g.getEntity(g.selected[0]) : null;
  const hovered = now - (r.hoverChangedAt || now) > 350 ? g.getEntity(r.hoveredId) : null;
  const hasUnitSelection = g.selected.some(id => g.getEntity(id)?.kind === 'unit');
  const entity = selected?.kind === 'building' ? selected : !hasUnitSelection && hovered?.kind === 'building' ? hovered : null;
  const data = buildingInformation(g, entity);
  if (!data || data.id === state.dismissedInspectorId) { panel.hidden = true; return; }
  const anchor = r.entityAnchor(entity);
  if (anchor.x < -20 || anchor.y < -20 || anchor.x > r.viewport.width + 20 || anchor.y > r.viewport.height + 20) { panel.hidden = true; return; }
  const content = JSON.stringify(data);
  if (content !== state.inspectorContent && (state.inspectorId !== data.id || now - state.inspectorAt > 180)) {
    state.inspectorAt = now; state.inspectorContent = content; state.inspectorId = data.id;
    panel.classList.toggle('enemy', !data.own);
    panel.style.setProperty('--team-color', teamVisual(entity.owner).color);
    const actions = data.own ? `<div class="building-info-actions"><button class="icon-btn ${data.repairing ? 'active' : ''}" data-inspect="repair" title="${data.repairing ? '停止维修' : '维修建筑'}" aria-label="${data.repairing ? '停止维修' : '维修建筑'}" ${g.paused || data.ratio === 1 && !data.repairing ? 'disabled' : ''}>${icon('wrench')}</button>${data.producer ? `<button class="icon-btn" data-inspect="rally" title="设置集结点" aria-label="设置集结点" ${g.paused ? 'disabled' : ''}>${icon('flag')}</button><button class="icon-btn" data-inspect="cancel" title="取消此设施当前生产" aria-label="取消此设施当前生产" ${g.paused || !data.production && !data.queue ? 'disabled' : ''}>${icon('circle-x')}</button>` : ''}${entity.type !== 'hq' ? `<button class="icon-btn building-info-sell" data-inspect="sell" title="出售建筑，返还 ${Math.floor(data.cost / 2)} 资金" aria-label="出售建筑" ${g.paused ? 'disabled' : ''}>${icon('coins')}<span>出售</span></button>` : ''}</div>` : '';
    panel.innerHTML = `<div class="building-info-heading"><img src="${modelThumbnail(equipmentModel(g.players[entity.owner].faction, entity.type, g.map.future), teamVisual(entity.owner).color)}" alt=""><div><strong>${data.name}</strong><small>${data.own ? '我方' : '敌方'} · ${data.faction}</small></div><button class="icon-btn building-info-close" data-inspect="close" title="关闭建筑信息" aria-label="关闭建筑信息">${icon('x')}</button></div><div class="building-info-health"><span>生命 ${data.health} / ${data.maxHealth}</span><strong>${data.status}</strong></div><div class="building-info-track"><div style="width:${data.ratio * 100}%"></div></div><p class="building-info-description">${data.description}</p><div class="building-info-stats"><div><small>电力</small><strong>${data.power >= 0 ? '+' : ''}${data.power}</strong></div><div><small>造价</small><strong>¤ ${fmt(data.cost)}</strong></div><div><small>建造</small><strong>${data.time} 秒</strong></div></div>${data.own && data.producer ? `<div class="building-info-production"><div><span>${data.production?.name || '生产线待命'}</span><span>${data.production ? `${data.production.remaining} 秒` : ''}</span></div><div class="building-info-track"><div style="width:${(data.production?.progress || 0) * 100}%"></div></div><small>队列 ${data.queue} 项${data.rally ? ' · 已设置集结点' : ''}</small></div>` : ''}${actions}`;
    refreshIcons();
  }
  panel.hidden = false;
  panel.style.maxHeight = `${Math.max(80, r.viewport.height - 16)}px`;
  const canvasRect = r.canvas.getBoundingClientRect();
  const obstacles = [...$('#battlefield').querySelectorAll('.battle-hud, .camera-tools, .command-toolbar, .compact-radar:not([hidden]), .attack-alert:not([hidden]), .nuclear-alert:not([hidden]), .toast')].map(element => { const rect = element.getBoundingClientRect(); return { x: rect.x - canvasRect.x, y: rect.y - canvasRect.y, width: rect.width, height: rect.height }; });
  const rect = panel.getBoundingClientRect(), point = placeBuildingPanel(anchor, rect, r.viewport, obstacles);
  panel.style.left = `${point.x}px`; panel.style.top = `${point.y}px`;
}

function showModal(title, body, actions, kicker = '指挥系统') {
  backgroundPause.cancel();
  state.edgeScroll.reset(); state.keys.clear();
  state.modalMode = title;
  $('#modal').classList.remove('victory-result');
  $('#modal-content').innerHTML = `<div class="modal-kicker">${kicker}</div><h2>${title}</h2>${body}<div class="modal-actions">${actions}</div>`;
  $('#modal').classList.remove('hidden');
  $('#modal .modal-card').scrollTop = 0;
  refreshIcons();
}

function saveProgress(slot = 'manual', feedback = true) {
  if (state.game?.online) { if(feedback)toast('联网战局由服务器维护，刷新页面可重连');return false; }
  if (!state.game?.running) return false;
  try {
    const save = state.game.toSave({ ...state.renderer?.commandView(), groups: state.groups });
    writeSave(localStorage, slot, save);
    if(state.game.campaign)saveCampaignCheckpoint(false,feedback&&slot==='manual');
    if (isDesktop()) desktopInvoke('desktop_backup', { slot, contents: JSON.stringify(save) }).catch(e => toast(`本地备份失败：${e}`, true));
    if (feedback) toast(`进度已保存 · ${seconds(save.state.time)}`);
    state.autoSaveFailed = false; updateContinueControl();
    return true;
  } catch (error) {
    if (feedback || !state.autoSaveFailed) toast(error.message, true);
    state.autoSaveFailed = true;
    return false;
  }
}

function availableSaves() {
  return ['manual', 'auto'].map(slot => {
    try { return { slot, save: readSave(localStorage, slot) }; }
    catch (error) { return { slot, save: null, error: error.message }; }
  });
}

function updateContinueControl() {
  const saves = availableSaves(), latest = saves.filter(item => item.save).sort((a, b) => b.save.savedAt - a.save.savedAt)[0]?.save;
  $('#continue-btn').disabled = !latest;
  $('#quick-continue-btn').hidden = !latest;
  $('#save-summary').textContent = latest ? `${CHALLENGES[latest.config.challengeId]?.name || MAPS[latest.config.mapId].name} · ${seconds(latest.state.time)} · ${new Date(latest.savedAt).toLocaleString('zh-CN')}` : saves.some(item => item.error) ? '本地存档不可读取，可导入备份文件' : '暂无保存的战局';
}

function showLoadMenu() {
  if (state.game?.running) { state.game.paused = true; gameAudio.setPaused(true); }
  const rows = availableSaves().map(({ slot, save, error }) => `<div class="save-slot"><div><strong>${slot === 'manual' ? '手动存档' : '自动存档'}</strong><small>${save ? `${CHALLENGES[save.config.challengeId]?.name || MAPS[save.config.mapId].name} · ${FACTIONS[save.state.players[0].faction].name} · ${seconds(save.state.time)}<br>${new Date(save.savedAt).toLocaleString('zh-CN')}` : error ? '存档不可读取，请导入备份文件' : '暂无存档'}</small></div><button class="icon-btn" data-modal="load-${slot}" title="读取${slot === 'manual' ? '手动' : '自动'}存档" aria-label="读取${slot === 'manual' ? '手动' : '自动'}存档" ${save ? '' : 'disabled'}>${icon('folder-open')}</button></div>`).join('');
  showModal('继续战局', `${state.game?.running ? '<p>读取前先备份当前战局到自动存档。</p>' : ''}${rows}`, `<button class="secondary-btn" data-modal="import">${icon('upload')} 导入存档</button><button class="primary-btn" data-modal="resume">${state.game ? '返回战场' : '返回'}</button>`);
}

async function loadProgress(slot) {
  if (state.loading) return;
  try {
    // 先读出目标存档，再备份当前战局，避免自动存档被覆盖后读错目标。
    const save = readSave(localStorage, slot);
    if (!save) throw new Error('未找到此存档');
    if (state.game?.running && !saveProgress('auto', true)) return;
    await startGame(save);
  } catch (error) { toast(error.message, true); }
}

async function exportProgress() {
  if (!state.game?.running) return;
  try {
    const save = state.game.toSave({ ...state.renderer?.commandView(), groups: state.groups });
    if (isDesktop()) { if (await desktopInvoke('desktop_export', { contents: JSON.stringify(save) })) toast('存档文件已导出'); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url;
    anchor.download = `Great-Powers-save-${Date.now()}.json`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('存档文件已导出');
  } catch (error) { toast(error.message, true); }
}

function requestMainMenu() {
  if(state.game?.running && state.game.coop){
    showModal('结束双人战役','<p>退出后，你和队友的战役都会结束。双方的对战胜负记录保持不变。</p>',
      '<button class="primary-btn" data-modal="resume">继续作战</button><button class="secondary-btn" data-modal="online-leave">结束合作并返回</button>');
    return;
  }
  if(state.game?.online&&state.game.running){showModal('退出联网对战','<p>退出将判定本局认输。战斗仍在继续。</p>','<button class="primary-btn" data-modal="resume">继续作战</button><button class="secondary-btn" data-modal="online-leave">认输并返回</button>');return;}
  if (!state.game?.running) { returnToMenu(); return; }
  state.game.paused = true; state.keys.clear(); gameAudio.setPaused(true);
  showModal('返回主界面', `<p>${state.game.map.name} · 当前进度 ${seconds(state.game.time)}</p><p>是否保存本次战局？</p>`, `<button class="primary-btn" data-modal="save-menu">${icon('save')} 保存并返回</button><button class="secondary-btn" data-modal="discard-menu">不保存返回</button><button class="secondary-btn" data-modal="resume">取消</button>`);
}

function returnToMenu() {
  operations.close();
  frontline.reset();
  if(state.game?.running) playerTelemetry.stage('left',state.game.mapId,playerTelemetry.attempt,state.game);
  backgroundPause.cancel();
  if(state.game?.online)onlineClient.leave();
  ++state.loopToken; state.keys.clear(); state.game = null;
  state.renderFailure = null; state.lastSelectionClick = null;
  playerTelemetry.tick(null);
  loyalty.tick(null, !document.hidden);
  state.renderer?.dispose(); state.renderer = null; gameAudio.stopBattle();
  state.drag = state.panning = null; state.edgeScroll.reset();
  state.touchPoints.clear(); state.inspectorId = state.dismissedInspectorId = null;
  $('#building-info').hidden = true; $('#attack-alert').hidden = true;$('#nuclear-alert').hidden=true; $('#audio-panel').hidden = true;
  $('#toast-container').replaceChildren(); $('#modal').classList.add('hidden'); state.modalMode = null;
  $('#start-screen').style.display = ''; $('#pause-btn').innerHTML = icon('pause');
  $('#menu-music-toggle').setAttribute('aria-pressed', 'false'); $('#menu-music-toggle').textContent = '开启首页配乐 · 山海进行曲';
  updateContinueControl(); refreshIcons();
  updateHonorOverview();
}

function updateAttackAlert() {
  const g = state.game, alerts = (g.attackAlerts || []).filter(alert => g.time - alert.at < 7);
  const alert = alerts.sort((a, b) => Number(b.building) - Number(a.building) || b.at - a.at)[0];
  const panel = $('#attack-alert'); panel.hidden = !alert;
  if (!alert) { state.alertId = null; return; }
  const label = alert.building ? lunarBuildingProfile(g.map.future, alert.type, BUILDINGS[alert.type]).name : equipmentProfile(g.players[0].faction, alert.type, g.map.future).name;
  $('#attack-alert-title').textContent = alert.building ? '基地遭到攻击' : '部队遭到攻击';
  $('#attack-alert-detail').textContent = `${label} · ${alerts.length > 1 ? `${alerts.length} 处受袭` : '请求支援'}`;
  state.alertId = alert.id;
}

function locateAttack() {
  const alert = state.game?.attackAlerts?.find(item => item.id === state.alertId);
  if (alert) state.renderer.centerOn(alert.x, alert.y);
}

function showHelp() {
  if (state.game?.relay) { $('#relay-help').click(); return; }
  if (state.game?.running) state.game.paused = true;
  gameAudio.setPaused(true);
  const mission = state.game?.challenge && CHALLENGES[state.game.challenge.id];
  const missionRules = mission?.operation ? ' 固定任务编队，不开放自由生产；增援、运输、工业与采矿收入依本关规则。' : mission && isLifeline(state.game) ? ' 固定护航编队，海运抵港才结算，应急空运不计任务交付。' : ' 固定编队与整备资金，不开放生产和外部收入。';
  showModal('操作说明', `<p>${mission ? mission.briefing+missionRules : VICTORY_MODES[state.game?.victoryMode || 'quick'].description+'即可获胜。常规地图依靠运输机和集装箱船交付物资，子午月表保留自动采矿；工程师可占领油井。'}补给车自动维护陆军，舰艇和潜艇按 R 返港维修补弹。先选中一名单位，按 T 或点「同型」可选中全图同型号我方单位。兼容舰载机右键本方航母着舰，选中航母按 U 起飞。运输单位按 U 卸载，潜艇需要声呐探测。</p>
    <div class="keyline"><span>选择 / 框选部队</span><kbd>左键 / 拖动</kbd></div>
    <div class="keyline"><span>移动 / 攻击目标</span><kbd>右键 / 触屏选中后点空地</kbd></div>
    <div class="keyline"><span>画战壕 / 开挖</span><kbd>D / Enter</kbd></div>
    <div class="keyline"><span>右键点壕进入或沿壕移动</span><kbd>壕外离开</kbd></div>
    <div class="keyline"><span>攻击移动 / 巡逻 / 停止</span><kbd>A / P / S</kbd></div>
    <div class="keyline"><span>返场整备 / 卸载或起飞</span><kbd>R / U</kbd></div>
    <div class="keyline"><span>单机战术暂停 / 执行路线</span><kbd>G</kbd></div>
    <p>暂停时选部队，右键连续标点，或点移动、攻击后选落点。切换队伍可分头规划。箭头调整次序，取消将保留原指令。预估时间和余油按直线计算，未计绕路与交火。</p>
    <p>点「队形」切换阵型或指定同层护卫领队。移动预览中，绿色圆点表示预计进入掩体，橙色叉号表示落点受阻。单选或悬停可查看兵种标识。</p>
    <div class="keyline"><span>选中所有作战单位</span><kbd>空格</kbd></div>
    <div class="keyline"><span>保存 / 选择编队</span><kbd>Ctrl+1~9 / 1~9</kbd></div>
    <div class="keyline"><span>平移 / 缩放</span><kbd>右键或中键拖动 / 滚轮</kbd></div>
    <div class="keyline"><span>拖图模式 / 临时框选</span><kbd>M / Shift+左拖</kbd></div>
    <div class="keyline"><span>工厂集结点</span><kbd>选中工厂后右键</kbd></div>
    <div class="keyline"><span>全屏 / 收起指挥面板</span><kbd>F / B</kbd></div>
    <div class="keyline"><span>暂停 / 返回基地</span><kbd>Esc / H</kbd></div>
    <p><a href="${new URL('../THIRD-PARTY-ASSETS.txt', import.meta.url).href}" download="第三方模型与材质署名.txt">第三方模型与材质署名（含 Wildfire Games）</a></p>`, '<button class="primary-btn" data-modal="resume">进入战场</button>');
}

function openSandbox(reward = false) {
  if (state.game?.running && !state.game.online) { state.game.paused = true; gameAudio.setPaused(true); }
  if (!loyalty.unlocked) {
    showModal('指挥官沙盘 · 忠实玩家奖励', `<p>同一次打开游戏，累计前台有效游玩满 2 小时后解锁。暂停、后台和观战不计时，刷新页面会重置本次进度。</p><p>本次已游玩 ${Math.floor(loyalty.activeMs / 60000)} / 120 分钟。按自己的节奏玩，也记得休息。</p><p>解锁后可选择起始资金、2 倍或 3 倍生产速度，以及无限弹药。仅用于普通单机演练。</p>`, '<button class="primary-btn" data-modal="resume">知道了</button>', '指挥官福利'); return;
  }
  const settings = state.game?.sandbox || loyalty.settings || { credits: 100000, speed: 2, unlimitedAmmo: false };
  showModal('指挥官沙盘', `${reward?'<p class="sandbox-reward">感谢你的热爱！你已解锁忠实玩家奖励。先休息一下，随时回来演练。</p>':''}<p>自由尝试战术的游戏修改器。仅普通双阵营单机可用，沙盘局独立标记，不计荣誉和挑战成绩。</p><div class="sandbox-fields"><label>起始 / 整备资金<select id="sandbox-credits">${SANDBOX_FUNDS.map(n=>`<option value="${n}" ${n===settings.credits?'selected':''}>${fmt(n)} 金币</option>`).join('')}</select></label><label>造兵与建造速度<select id="sandbox-speed"><option value="2" ${settings.speed===2?'selected':''}>2 倍 · 保留生产过程</option><option value="3" ${settings.speed===3?'selected':''}>3 倍 · 保留生产过程</option></select></label><label class="sandbox-check"><input type="checkbox" id="sandbox-ammo" ${settings.unlimitedAmmo?'checked':''}>无限弹药 · 无需补弹</label></div><p>只增强我方；维修、舰载机损失、机器人电量与射速维持原规则。资金用于新局；应用当前局时只补足到所选值，不降低已有资金。开启后本局始终属于沙盘演练。</p>${loyalty.storageError?'<p role="alert">本机存储不可用，设置仅在本次页面有效。</p>':''}`, `<button class="primary-btn" data-modal="sandbox-save">下次普通单机启用</button>${state.game?.running&&canUseSandbox(state.game)?'<button class="secondary-btn" data-modal="sandbox-apply">应用当前局并标记为沙盘</button>':''}<button class="secondary-btn" data-modal="sandbox-disable">下次恢复标准规则</button><button class="secondary-btn" data-modal="resume">暂不启用</button>`, '忠实玩家奖励');
}
function configureSandbox(current) {
  const settings = { credits: Number($('#sandbox-credits').value), speed: Number($('#sandbox-speed').value), unlimitedAmmo: $('#sandbox-ammo').checked };
  if (current) { applySandbox(state.game, settings); $('#mission-label').textContent = `沙盘演练 · ${state.game.map.name}`; $('#battle-status').textContent = '指挥官沙盘 · 不计荣誉'; }
  loyalty.configure(settings);
  toast(loyalty.storageError ? '设置已生效，本机存储不可用，刷新后需重新设置' : current ? '当前局已开启指挥官沙盘' : '下次新开普通单机将启用指挥官沙盘');
  closeModal(); updateUI(true);
}

function selectSameModel() {
  const g = state.game;
  if (!g?.running || g.spectator) return;
  if (!g.selectSelectedType()) { toast('先选中一名单位，再点「同型」或按 T'); return; }
  const unit = g.getEntity(g.selected[0]);
  toast(`已选中全部同型：${equipmentProfile(g.players[0].faction, unit.type, g.map.future).name} × ${g.selected.length}`);
  updateSelection();
}

function showPause() {
  if (!state.game || !state.game.running) return;
  if(state.game.online){showModal('联网对战','<p>战斗继续进行，双方只能在掉线重连期间共同暂停。</p>','<button class="primary-btn" data-modal="resume">返回战场</button><button class="secondary-btn" data-modal="menu">退出对战</button>');return;}
  state.game.paused = true;
  gameAudio.setPaused(true);
  $('#pause-btn').innerHTML = icon('play'); refreshIcons();
  const graphics = `<label class="graphics-setting">画质<select data-quality aria-label="画质"><option value="high" ${state.renderer.quality === 'high' ? 'selected' : ''}>精细</option><option value="standard" ${state.renderer.quality === 'standard' ? 'selected' : ''}>流畅</option></select></label>`;
  showModal('战斗暂停', `<p>${state.game.map.name} · 当前战斗时长 ${seconds(state.game.time)}</p>${graphics}`, `<button class="primary-btn" data-modal="resume">${icon('play')} 继续作战</button><button class="secondary-btn" data-modal="save">${icon('save')} 保存进度</button><button class="secondary-btn" data-modal="load">${icon('folder-open')} 读取存档</button><button class="secondary-btn" data-modal="export">${icon('download')} 导出存档</button><button class="secondary-btn" data-modal="menu">${icon('house')} 返回主界面</button><button class="secondary-btn" data-modal="restart">${icon('rotate-ccw')} 重新开始</button><button class="secondary-btn" data-modal="sandbox">指挥官沙盘${loyalty.unlocked?'':' · 待解锁'}</button>`, '战场控制');
}

function challengeTime(time) {
  if(time===null)return '--';
  const ticks=Math.round(time*10);
  return `${Math.floor(ticks/600).toString().padStart(2,'0')}:${(Math.floor(ticks/10)%60).toString().padStart(2,'0')}.${ticks%10}`;
}

function challengeStars(stars) {
  return `<span class="challenge-best-stars" aria-label="${stars} 星">${[1,2,3].map(n=>`<span class="${n<=stars?'earned':''}">${icon('star')}</span>`).join('')}</span>`;
}

function showChallenges(notice='',danger=false) {
  state.pendingChallengeImport=null;
  state.challengeImportRequest=null;
  let profile=emptyChallengeProfile(),error='';
  try { profile=readChallengeProfile(localStorage); } catch(failure) { error=failure.message; }
  const records=challengeRecords(profile),values=Object.values(records),recent=profile.results.slice().sort((a,b)=>b.at-a.at||a.battleId.localeCompare(b.battleId)).slice(0,8);
  const overview=error?'':`<p class="challenge-overview">${icon('medal')} 已通关 ${values.filter(r=>r.wins>0).length} / ${values.length} · 最佳 ${values.reduce((sum,r)=>sum+r.bestStars,0)} / ${values.length*3} 星</p>`;
  const history=recent.length?`<details class="challenge-history"><summary>最近挑战 · ${profile.results.length} 次尝试</summary><ol>${recent.map(r=>`<li><div><strong>${CHALLENGES[r.challengeId].name}</strong><small>${new Date(r.at).toLocaleString('zh-CN')}</small></div><span>${r.winner===0?`${r.stars} 星`:'未完成'}</span><time>${challengeTime(r.time)}</time></li>`).join('')}</ol></details>`:'';
  showModal('战术挑战',`${overview}${operationRoutesHTML(records)}<p id="challenge-profile-message" class="${error||danger?'challenge-warning':'challenge-notice'}" role="${error||danger?'alert':'status'}" ${error||notice?'':'hidden'}></p><div class="challenge-list">${Object.entries(CHALLENGES).map(([id,d])=>{
    const r=records[id];
    return `<article class="challenge-choice"><img data-challenge-model="${equipmentModel('china',d.targetType,false)}" alt="${d.targetName}" style="visibility:hidden"><div><h3>${d.name}</h3><div class="challenge-personal-best">${challengeStars(r.bestStars)}<span>${error?'成绩暂不可读取':r.wins?`最快 ${challengeTime(r.fastestTime)} · ${r.wins} / ${r.attempts} 次通关`:`尚未通关 · ${r.attempts} 次尝试`}</span></div><p>${d.briefing}</p><p>${d.limit} 秒时限 · ${d.budget} 起始整备资金 · ${d.freight?'海运护航 · 有限补发':'固定编队'}</p><button class="primary-btn" data-modal="challenge-${id}">${icon('play')} ${r.attempts?'再次挑战':'开始挑战'}</button></div></article>`;
  }).join('')}</div>${history}<p class="challenge-local-note">本机挑战成绩 · 不计普通荣誉 · 未与服务器同步</p>`, `<button class="secondary-btn" data-modal="resume">返回</button><button class="icon-btn" data-modal="challenge-export" title="导出挑战成绩备份" aria-label="导出挑战成绩备份" ${error?'disabled':''}>${icon('download')}</button><button class="icon-btn" data-modal="challenge-import" title="合并导入挑战成绩" aria-label="合并导入挑战成绩">${icon('upload')}</button>`,'独立任务');
  $('#challenge-profile-message').textContent=error||notice;
  $('#modal .modal-actions').classList.add('challenge-profile-actions');
  const list = $('#modal .challenge-list');
  const images = [...list.querySelectorAll('[data-challenge-model]')];
  loadChallengeThumbnails({
    prepare: () => prepareRenderer(), images,
    thumbnail: model => modelThumbnail(model, teamVisual(0).color),
    isCurrent: () => state.modalMode === '战术挑战' && $('#modal .challenge-list') === list && !$('#modal').classList.contains('hidden'),
    onFailure: () => {
      const message = $('#challenge-profile-message');
      message.hidden = false;
      message.textContent = [error || notice, '模型资料暂未载入，仍可查看任务；开始作战时会重试加载。'].filter(Boolean).join(' ');
    }
  }).then(ready => { if (ready) images.forEach(image => { image.style.visibility = "visible"; }); });
}

function exportChallengeRecords() {
  try {
    const data=exportChallengeProfile(readChallengeProfile(localStorage)),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`大国崛起-挑战成绩-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  } catch(error) { showChallenges(error.message,true); }
}

async function previewChallengeImport(file) {
  if(!file)return;
  const request={};state.challengeImportRequest=request;
  try {
    if(file.size>CHALLENGE_FILE_LIMIT)throw new Error('挑战成绩文件过大');
    const text=await file.text();
    if(state.challengeImportRequest!==request||state.loading||state.modalMode!=='战术挑战')return;
    const incoming=parseChallengeExport(text),merged=mergeChallengeProfiles(readChallengeProfile(localStorage),incoming);
    state.pendingChallengeImport=incoming;
    showModal('合并挑战成绩',`<p>备份包含 ${incoming.results.length} 场挑战，将新增 ${merged.added} 场记录。</p><p>重复战局不会累计，较低星级或失败记录不会覆盖最佳成绩。普通荣誉和战局存档保持不变。</p>`, `<button class="primary-btn" data-modal="challenge-confirm-import">${icon('git-merge')} 合并成绩</button><button class="secondary-btn" data-modal="challenges">取消</button>`,'本机档案');
  } catch(error) { showChallenges(error.message,true); }
}

function confirmChallengeImport() {
  if(!state.pendingChallengeImport)return;
  try {
    const merged=mergeChallengeProfiles(readChallengeProfile(localStorage),state.pendingChallengeImport);
    writeChallengeProfile(localStorage,merged.profile);showChallenges(`已合并 ${merged.added} 场新记录，最佳成绩已保留。`);
  } catch(error) { showChallenges(error.message,true); }
}

function showChallengeResult(game,win) {
  let settlement,error='';
  try { settlement=settleChallengeResult(localStorage,game); } catch(failure) { error=failure.message; }
  if(state.lastResultBattleId!==game.battleId) {
    state.lastResultBattleId=game.battleId;gameAudio.setPaused(false);gameAudio.say(win?'victory':'defeat');if(win)gameAudio.celebrate(false);
  }
  const record=settlement&&challengeRecords(settlement.profile)[game.challenge.id];
  const nextMission = win && settlement ? nextOperation(game.challenge.id, challengeRecords(settlement.profile)) : null;
  const praise=!win?'这次尝试不会降低最佳成绩。整备后再来。':settlement?.previous.wins===0?'首次突破，新的战术履历属于你。':settlement?.improved.includes('stars')?'星级突破！这次指挥比上一次更出色。':settlement?.improved.includes('time')?'刷新最快通关！你的战术执行更利落了。':'任务完成，每一次稳健的指挥都值得肯定。';
  const best=record?`<p class="challenge-result-record">${challengeStars(record.bestStars)} 最佳星级 · 最快 ${challengeTime(record.fastestTime)}<small>${record.wins} / ${record.attempts} 次通关 · ${settlement.status==='duplicate'?'本局已记录，未重复累计':'本局成绩已保存'}</small></p>`:'';
  showModal(win?'挑战完成':'挑战未完成',`<div class="challenge-result-stars" aria-label="${game.challenge.stars} 星">${[1,2,3].map(n=>`<span class="${n<=game.challenge.stars?'earned':''}">${icon('star')}</span>`).join('')}</div><p>${CHALLENGES[game.challenge.id].name} · ${challengeTime(game.time)}</p><p>${game.challenge.reason}</p><p>${praise}</p>${best}${error?'<p class="challenge-warning" id="challenge-save-warning" role="alert"></p>':''}${battleReportHTML(game)}`,`${error?`<button class="secondary-btn" data-modal="retry-challenge-record">${icon('refresh-cw')} 重试保存成绩</button>`:''}<button class="primary-btn" data-modal="retry-challenge">${icon('rotate-ccw')} 再次挑战</button>${nextMission?`<button class="primary-btn" data-modal="challenge-${nextMission}">下一任务 · ${CHALLENGES[nextMission].name}</button>`: ''}<button class="secondary-btn" data-modal="challenges">作战路线 / 挑战档案</button><button class="secondary-btn" data-modal="menu">返回主界面</button>`,'战术训练');
  if(error)$('#challenge-save-warning').textContent=error;
}


const commandText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function updateCommandPanels(root,g){
 const p=g.players[0],pending=p.doctrinePending,set=(selector,text)=>{const e=root.querySelector(selector);if(e&&e.textContent!==text)e.textContent=text;};
 for(const b of root.querySelectorAll('[data-doctrine]'))b.disabled=g.paused||!!p.doctrine||!!pending||p.credits<DOCTRINE_COST||!g.hasBuilding(0,'hq')||!g.hasPower(0);
 const retreat=root.querySelector('[data-campaign-retreat]');if(retreat)retreat.disabled=g.paused;
 if(pending)set(`[data-doctrine="${pending.id}"]`,`剩余${Math.max(0,Math.ceil(DOCTRINE_TIME-pending.progress))}秒`);
 const charge=root.querySelector('.ability-charge>div');if(charge)charge.style.width=`${p.abilityCharge}%`;
 set('#ability-button .ability-count','');
 const meta=id=>root.querySelector(id)?.closest('.ability-card')?.querySelector('.ability-meta>span');
 const chargeMeta=meta('#ability-button');if(chargeMeta)chargeMeta.textContent=`充能 ${Math.floor(p.abilityCharge)}%`;
 const satellite=meta('#satellite-button');if(satellite)satellite.textContent=(p.satelliteUntil||0)>g.time?'卫星过境中':p.satelliteReadyAt>g.time?`冷却 ${Math.ceil(p.satelliteReadyAt-g.time)} 秒`:'待命';
 const cyber=meta('#cyber-button');if(cyber)cyber.textContent=`${Math.floor(p.cyberCharge||0)} / 120 秒`;
 if(g.campaign){const c=campaignSummary(g);set('[data-campaign-oil]',`油井 ${c.oil}/${c.oilGoal} · 驻守 ${c.hold}/${c.holdGoal}秒`);set('[data-campaign-delivered]',`阶段交付 ${c.delivered}/${c.deliveredGoal}`);set('[data-campaign-sea]',`阶段海运 ${c.sea}/${c.seaGoal}`);for(const site of c.sites)set(`[data-campaign-focus="${site.id}"]`,`${site.owned?'已接管':'待接管'} · ${site.name}`);}
}
function drawDoctrinePanel(root,g){
 const p=g.players[0],active=doctrineFor(g,0),pending=p.doctrinePending;
 root.insertAdjacentHTML('afterbegin',`<section class="command-doctrine"><h3>指挥中心 · 作战方向</h3><p>每局选择一条，准备${DOCTRINE_TIME}秒，投入${DOCTRINE_COST}资金；完成后锁定，断电或指挥中心损失暂停。</p>${COMMAND_DOCTRINES[p.faction].map(d=>`<article><strong>${d.name}${active?.id===d.id?' · 已生效':pending?.id===d.id?' · 准备中':''}</strong><p>${d.description}</p><button class="secondary-btn" data-doctrine="${d.id}" ${g.paused||p.doctrine||pending||p.credits<DOCTRINE_COST||!g.hasBuilding(0,'hq')||!g.hasPower(0)?'disabled':''}>${active?.id===d.id?'已生效':pending?.id===d.id?`剩余${Math.ceil(DOCTRINE_TIME-pending.progress)}秒`:'选择此方向'}</button></article>`).join('')}</section>`);
 root.querySelectorAll('[data-doctrine]').forEach(b=>b.addEventListener('click',()=>{g.chooseDoctrine(0,b.dataset.doctrine);updateUI(true);}));
}
function drawCampaignPanel(root,g){
 const c=campaignSummary(g);root.insertAdjacentHTML('afterbegin',`<section class="campaign-objectives"><h3>第${c.chapter}章 · ${c.name}</h3><p>${c.brief}</p>${c.sites.map(s=>`<button class="secondary-btn" data-campaign-focus="${s.id}">${s.owned?'已接管':'待接管'} · ${s.name}</button>`).join('')}<p data-campaign-oil>油井 ${c.oil}/${c.oilGoal} · 驻守 ${c.hold}/${c.holdGoal}秒</p>${c.deliveredGoal?`<p data-campaign-delivered>阶段交付 ${c.delivered}/${c.deliveredGoal}</p>`:''}${c.seaGoal?`<p data-campaign-sea>阶段海运 ${c.sea}/${c.seaGoal}</p>`:''}<button class="secondary-btn" data-campaign-retreat ${g.paused?'disabled':''}>撤退重组</button></section>`);
 root.querySelectorAll('[data-campaign-focus]').forEach(b=>b.addEventListener('click',()=>{const p=g.beacons.find(s=>s.id===b.dataset.campaignFocus);if(p)state.renderer.centerOn(p.x,p.y);}));root.querySelector('[data-campaign-retreat]')?.addEventListener('click',()=>g.retreatSnowCampaign());
}
function saveCampaignCheckpoint(stageStart=false,feedback=true){
 const g=state.game;if(!g?.campaign||!g.running)return false;
 try{const save=g.toSave(state.renderer.commandView());const text=encodeStoredSave(save);if(stageStart)localStorage.setItem(CAMPAIGN_FALLBACK_KEY,text);localStorage.setItem(CAMPAIGN_KEY,text);if(feedback)toast('连续战役检查点已保存');return true;}catch(e){toast(`检查点未能保存：${e.message}`,true);return false;}
}
function showCampaignMenu(){
 let exists=false;try{exists=!!localStorage.getItem(CAMPAIGN_KEY);}catch{}
 showModal('雪岭入海 · 连续战役',`<p>在同一张大地图完成三段作战，部队损伤、弹药、动力、资金、作战方向和已占领区域持续保留。</p><ol>${SNOW_CHAPTERS.map(c=>`<li><strong>${c.name}</strong>：${c.brief}</li>`).join('')}</ol><p>五个电脑阵营持续行动；阶段间暂停整备，支持保存、撤退与读取检查点。新开战役会在部署成功后替换本机战役检查点。</p>`,`${exists?'<button class="primary-btn" data-modal="campaign-load">继续最近进度</button><button class="secondary-btn" data-modal="campaign-stage-load">读取阶段起点</button>':''}<button class="secondary-btn" data-modal="campaign-new">开始新战役</button><button class="secondary-btn" data-modal="resume">返回</button>`);
}
async function loadCampaignCheckpoint(stage=false){try{const text=localStorage.getItem(stage?CAMPAIGN_FALLBACK_KEY:CAMPAIGN_KEY);if(!text)throw Error('没有可读取的战役检查点');const save=parseSave(text);if(!save.state.campaign)throw Error('检查点不属于连续战役');await startGame(save);}catch(e){toast(e.message,true);}}
function showCampaignIntermission(stageStart=false){
 const g=state.game;if(!g?.campaign||!g.running)return;g.paused=true;saveCampaignCheckpoint(stageStart,false);gameAudio.setPaused(true);const c=campaignSummary(g);
 showModal(`整备 · 第${c.chapter}章 ${c.name}`,`<p>${commandText(c.reason)}</p><p>${c.brief}</p><p>资金 ${Math.floor(g.players[0].credits)} · 存续部队 ${g.ownedUnits(0).length}。继续后按实际油弹和损伤付费整备；可在战术页选择作战方向。</p>`,`<button class="primary-btn" data-modal="campaign-next">继续本阶段</button><button class="secondary-btn" data-modal="campaign-checkpoint">保存检查点</button><button class="secondary-btn" data-modal="export">导出完整战局</button><button class="secondary-btn" data-modal="menu">返回主界面</button>`);
}
function showCampaignResult(g,winner){
 if(winner===0)try{localStorage.setItem(CAMPAIGN_RECORD_KEY,JSON.stringify({version:1,battleId:g.battleId,completedAt:Date.now(),time:g.time,faction:g.players[0].faction,retreats:g.campaign.retreats}));}catch(e){toast(`战役已通关，记录保存失败：${e.message}`,true);}
 showModal(winner===0?'雪岭入海 · 全线贯通':'战役受挫',`<p>${commandText(g.campaign.reason)}</p><p>完成 ${g.campaign.completed.length}/3 章 · 用时 ${seconds(g.time)} · 撤退重组 ${g.campaign.retreats} 次</p>${operations.result(g)}${battleReportHTML(g)}`,`<button class="primary-btn" data-modal="campaign-stage-load">读取阶段起点</button><button class="secondary-btn" data-modal="campaign-load">读取最近进度</button><button class="secondary-btn" data-modal="restart">重新开始战役</button><button class="secondary-btn" data-modal="menu">返回主界面</button>`);
}

function restartBattle() { if(state.game?.customMission)return startOperation({mapId:'valley',workCode:state.game.customMission.code}); if(state.game?.nation)return startOperation({nation:true}); if(state.game?.convoy?.run)return startOperation({convoyRun:true,week:state.game.weekly?.week}); if (state.game?.relay) return startRelay(); state.launchCampaign=state.game?.campaign?'snowline':null;state.launchChallenge=state.game?.challenge?.id;startGame(); }

function showResult(winner) {
  $('#menu-toast-container').replaceChildren();$('#toast-container').replaceChildren();
  const game=state.game,win=winner===0,draw=winner==='draw';
  operations.review(game);
  // 最后一班货船损失或到港时，战局已停止刷新，立即同步计数和时间。
  if(game.convoy?.run||game.nation||game.customMission||game.coop)updateUI(true);
  if(game.customMission){
    gameAudio.say(win?'victory':'defeat');
    showModal(win?'共创任务完成':'共创任务未完成',operations.result(game)+battleReportHTML(game),
      '<button class="primary-btn" data-modal="restart">再试一次</button><button class="secondary-btn" data-modal="remix">返回编辑</button><button class="secondary-btn" data-modal="menu">返回主界面</button>','玩家共创');
    state.keys.clear();return;
  }
  if(game.nation){
    const n=game.nation;
    gameAudio.say(win?'victory':'defeat');
    if(win)gameAudio.celebrate(false);
    showModal(NATION_OUTCOMES[n.outcome]||'战役结束',`<p>${NATION_STAGES[n.chapter]} · 用时 ${seconds(game.time)} · 发展度 ${Math.floor(n.growth)} · 商港收益 ${Math.floor(n.trade)}</p>`+operations.result(game)+battleReportHTML(game),
      '<button class="primary-btn" data-modal="restart">新战役</button><button class="secondary-btn" data-modal="menu">返回主界面</button>','大国时代');
    state.keys.clear();return;
  }
  if(game.convoy?.run){
    gameAudio.say(win?'victory':'defeat');
    showModal(game.weekly?(win?'本周挑战完成':'挑战未完成'):(win?'护航完成':'航线失守'),operations.result(game)+battleReportHTML(game),
      '<button class="primary-btn" data-modal="restart">再试一次</button><button class="secondary-btn" data-modal="menu">返回主界面</button>',game.weekly?weekStatus(game).rule.name:'雪松桥护航');
    state.keys.clear();return;
  }
  if(game.campaign){showCampaignResult(game,winner);state.keys.clear();return;}
  if (game.challenge) {
    updateUI(true);
    $('#battle-status').textContent=win?'挑战完成':'挑战未完成';
    showChallengeResult(game,win);state.keys.clear();return;
  }
  if(game.online&&game.coop){
    showModal(draw?'合作中止':win?'共同胜利':'防线失守',
      `<p>山海守望 · ${COOP_STEPS[game.coop.chapter].name} · 双人战役不计入对战胜负</p>${operations.result(game)}${battleReportHTML(game)}`,
      '<button class="primary-btn" data-modal="online-lobby">返回大厅</button><button class="secondary-btn" data-modal="menu">返回主界面</button>');
    return;
  }
  if(game.online){gameAudio.say(draw?'draw':win?'victory':'defeat');if(win)gameAudio.celebrate(false);showModal(draw?'战局平局':win?'对战胜利':'重整旗鼓',`<p>${game.map.name} · ${seconds(game.time)} · 战绩由服务器结算</p>${operations.result(game)}${battleReportHTML(game)}`,'<button class="primary-btn" data-modal="online-lobby">返回对战大厅</button><button class="secondary-btn" data-modal="menu">返回主界面</button>');return;}
  if (game.sandbox) {
    showModal('沙盘演练结束', `<p>${game.map.name} · ${seconds(game.time)} · ${win?'演练胜利':draw?'演练平局':'演练结束'}</p><p>本局使用指挥官沙盘，不计正常荣誉、挑战或联网战绩。</p>${battleReportHTML(game)}`, '<button class="primary-btn" data-modal="restart">再开一局</button><button class="secondary-btn" data-modal="menu">返回主界面</button>', '自由演练');
    state.keys.clear(); return;
  }
  let settlement,error='';
  try {
    settlement=settleHonors(localStorage,{battleId:game.battleId,winner:typeof winner === 'number' && winner > 0 ? 1 : winner,difficulty:state.difficulty,mode:game.victoryMode,mapId:game.mapId,faction:game.players[0].faction,time:game.time});
  } catch(failure) { error=failure.message; }
  if(state.lastResultBattleId!==game.battleId) {
    state.lastResultBattleId=game.battleId;
    gameAudio.setPaused(false);gameAudio.say(draw?'draw':win?'victory':'defeat');
    if(win&&settlement?.status==='awarded')gameAudio.celebrate(settlement.toRank.index>settlement.fromRank.index);
  }
  const missionSuccess=game.relay ? '接力获胜' : game.map.islandObjective?.success;
  $('#battle-status').textContent = draw ? '双方平局' : win ? missionSuccess ?? '任务完成' : '任务失败';
  const award=win&&settlement?honorResultHTML(settlement,game.victoryMode):`<p>${draw?'双方平局。':win?`${game.map.name}由你控制。这场胜利值得庆祝。`:'一场失利不会抹去你的战绩。整备部队，再次出发。'}</p>${!win?'<p>荣誉积分不会减少，已获得的称号始终保留。</p>':''}`;
  showModal(draw?'战役平局':win?missionSuccess ?? '战役胜利':'重整旗鼓',`${game.relay ? relayReport(game) : ''}${award}<p class="result-battle-summary">${game.map.name} · ${game.relay ? '潮汐接力' : VICTORY_MODES[game.victoryMode].name} · ${game.difficulty.name}难度 · ${seconds(game.time)} · 剩余部队 ${game.ownedUnits(0).length} · 油井 ${game.oil.filter(o=>o.owner===0).length} · 信标 ${game.beacons.filter(site=>site.owner===0).length}</p>${error?'<p class="honor-warning" id="honor-save-warning" role="alert"></p>':''}`,`${error?`<button class="secondary-btn" data-modal="retry-honor">${icon('refresh-cw')} 重试保存荣誉</button>`:''}<button class="primary-btn" data-modal="restart">${icon('play')} 再战一局</button><button class="secondary-btn" data-growth-open>成长奖励 / 分享战报</button><button class="secondary-btn" data-modal="honors">${icon('award')} 荣誉档案</button><button class="secondary-btn" data-modal="menu">${icon('house')} 返回主界面</button>`,draw?'战局结束':win?'凯旋归来':'征途仍在继续');
  if(error)$('#honor-save-warning').textContent=error;
  $('#modal .modal-actions').insertAdjacentHTML('beforebegin', operations.result(game)+battleReportHTML(game));
  if(win)$('#modal').classList.add('victory-result');
  state.keys.clear();updateHonorOverview();
}

function closeModal() {
  backgroundPause.cancel();
  state.pendingChallengeImport=null;
  state.challengeImportRequest=null;
  if (state.renderFailure) { returnToMenu(); return; }
  if(state.game?.campaign?.status==='intermission'){showCampaignIntermission();return;}
  $('#modal').classList.add('hidden');
  state.modalMode = null;
  if (state.game?.winner !== null && state.game?.winner !== undefined) {
    returnToMenu();
    return;
  }
  if (state.game?.paused && !frontline.planning()) { state.game.paused = false; $('#pause-btn').innerHTML = icon('pause'); refreshIcons(); }
  gameAudio.setPaused(false);
}

function canvasPoint(event) { const rect = $('#game-canvas').getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; }
function beginPatrol() {
  const g=state.game;if(!g?.running||g.paused||g.isControlLocked(0))return;
  const units=g.activeUnits(0).filter(u=>g.selected.includes(u.id));
  if(!units.length){toast('先选择要巡逻的部队');return;}
  g.placingBuilding=false;g.orderMode='patrol';clearOrderButtons();$('#patrol-btn').classList.add('active');
  toast('在战场上左键或右键指定巡逻终点；点“停止”结束');
}

function clearOrderButtons() { for (const id of ['dig-btn','trench-btn','crater-btn','repair-trench-btn','move-btn', 'attack-btn', 'patrol-btn','joint-move-btn']) $(`#${id}`).classList.remove('active'); }

function setupControls() {
  const canvas = $('#game-canvas');
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    state.graphicsContextLost = true;
    if (state.game && !state.loading) handleBattleFailure(new Error(contextLossMessage));
    // 所有旧 GPU 句柄都属于丢失前的上下文。在设备恢复前清理，避免用新上下文删除旧缓冲。
    // 保留渲染器的镜头位置以及独立的游戏状态，直到玩家恢复或退出。
    state.renderer?.dispose();
    updateGraphicsRecoveryButton();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    state.graphicsContextLost = false;
    updateGraphicsRecoveryButton();
  });
  $('#battlefield').addEventListener('contextmenu', event => {
    if (state.game?.running && !event.target.closest('input, textarea, [contenteditable="true"]')) event.preventDefault();
  });
  canvas.addEventListener('pointerdown', event => {
    const g = state.game, r = state.renderer; if (!g || !g.running) return;
    if (event.button !== 0 || g.placingBuilding || g.pendingAbility || g.orderMode || event.altKey || state.cameraPanMode) state.lastSelectionClick = null;
    state.edgeScroll.reset();
    const p = canvasPoint(event); canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'touch') {
      if (!state.touchPoints.size) { state.touchPan = state.touchPinching = false; state.pinchDistance = 0; }
      if (g.placingBuilding) r.pointer = r.screenToWorld(p.x, p.y);
      state.touchPoints.set(event.pointerId, p);
      state.touchLast = p;
      state.touchStart = p;
      if (state.touchPoints.size > 1) {
        trench.cancelStroke();state.touchPinching = true; state.drag = null; r.dragBox = null;
        const [a, b] = [...state.touchPoints.values()]; state.pinchDistance = Math.hypot(a.x - b.x, a.y - b.y); state.touchLast = {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
        return;
      }
    }
    if (event.pointerType !== 'touch' && shouldPanMap({button:event.button,alt:event.altKey,shift:event.shiftKey,panMode:state.cameraPanMode,targeting:!!(g.placingBuilding||g.pendingAbility||g.orderMode)})) { state.panning = { ...p, start: p, button: event.button, alt: event.altKey, moved: false }; updatePanControl(); return; }
    if (g.paused && !frontline.planning()) return;
    if(event.button===0 && trench.down(r.screenToWorld(p.x,p.y)))return;
    if (event.button === 0) { state.drag = { start: p, end: p, moved: false, additive: event.shiftKey }; }
  });
  canvas.addEventListener('pointermove', event => {
    const g = state.game, r = state.renderer; if (!g || !r) return;
    const p = canvasPoint(event); r.pointer = r.screenToWorld(p.x, p.y);
    if(!state.touchPinching)trench.move(r.pointer);
    state.edgeScroll.move(event, p);
    const hoveredId = state.edgeScroll.moving ? null : r.pickEntity(p.x, p.y)?.id ?? null;
    if (hoveredId !== r.hoveredId) {
      r.hoverChangedAt = performance.now();
      if (g.selected.length !== 1 || g.getEntity(g.selected[0])?.kind !== 'building') state.dismissedInspectorId = null;
    }
    r.hoveredId = hoveredId;
    if (event.pointerType === 'touch') {
      if (!state.touchPoints.has(event.pointerId)) return;
      state.touchPoints.set(event.pointerId, p);
      if (state.touchPoints.size > 1) {
        const [a, b] = [...state.touchPoints.values()];
        const next = Math.hypot(a.x - b.x, a.y - b.y);
        const center = {x:(a.x+b.x)/2,y:(a.y+b.y)/2}, delta=touchTransform(state.touchLast,center,state.pinchDistance,next);
        r.pan(delta.dx,delta.dy); r.zoomAt(delta.scale,center.x,center.y);
        state.touchLast = center; state.pinchDistance = next; state.touchPinching = true; return;
      }
      const gesture = touchDragMode({ targeting: !!(g.placingBuilding || g.pendingAbility || g.orderMode), panning: state.touchPan, distance: Math.hypot(p.x - state.touchStart.x, p.y - state.touchStart.y) });
      if (gesture === 'target') { state.touchLast = p; return; }
      if (state.touchLast && gesture === 'pan') {
        state.touchPan = true; r.pan(state.touchLast.x - p.x, state.touchLast.y - p.y);
        state.drag = null; r.dragBox = null;
      }
      state.touchLast = p; return;
    }
    if (state.panning) {
      state.panning.moved ||= Math.hypot(p.x - state.panning.start.x, p.y - state.panning.start.y) > 6;
      if (state.panning.moved) { r.pan(state.panning.x - p.x, state.panning.y - p.y); state.panning.x = p.x; state.panning.y = p.y; }
      updatePanControl(); return;
    }
    if (state.drag) { state.drag.end = p; state.drag.moved ||= Math.hypot(p.x - state.drag.start.x, p.y - state.drag.start.y) > 6; r.dragBox = state.drag.moved && !g.placingBuilding && !g.pendingAbility && !g.orderMode ? state.drag : null; }
  });
  canvas.addEventListener('pointerup', event => {
    const g = state.game, r = state.renderer; if (!g || !r || !g.running) return;
    const p = canvasPoint(event);
    if (event.pointerType === 'touch') {
      state.touchPoints.delete(event.pointerId);
      if (state.touchPan || state.touchPinching) {
        state.drag = null; r.dragBox = null;
        if (state.touchPoints.size === 0) { state.touchPan = false; state.touchPinching = false; state.pinchDistance = 0; state.touchLast = null; }
        return;
      }
      state.touchLast = null;
    }
    if (state.panning) { const pan = state.panning; state.panning = null; updatePanControl(); if (panConsumesClick(pan)) return; }
    if (g.paused && !frontline.planning()) return;
    if(['dig','trench','repairTrench','crater'].includes(g.orderMode)&&trench.up(r.screenToWorld(p.x,p.y),event.button)){state.drag=null;return;}
    if (event.button === 2) {
      const world = r.pickPoint(p.x, p.y);
      if (g.pendingAbility) { g.pendingAbility = false;g.pendingNuclear=false;g.pendingCruise=null; toast('已取消技能定位'); }
      else if (g.placingBuilding) { g.placingBuilding = false; toast('已退出部署，建筑仍保留在建造面板'); }
      else {
        frontline.issue(world, event.shiftKey && !['patrol','rally','escort'].includes(g.orderMode));
        g.orderMode = null; clearOrderButtons();
      }
      updateUI(true); return;
    }
    if (event.button !== 0) return;
    const previousClick = state.lastSelectionClick;
    state.lastSelectionClick = null;
    const world = g.placingBuilding ? r.screenToWorld(p.x, p.y) : g.pendingAbility || g.orderMode ? r.pickPoint(p.x, p.y) : null;
    if (g.pendingBuilding && g.placingBuilding) { if (!g.placeBuilding(0, g.pendingBuilding, world.x, world.y)) toast('此处无法部署，请靠近己方建筑并避开障碍', true); updateUI(true); }
    else if (g.pendingAbility) { const cruise=g.pendingCruise; const accepted=cruise?g.launchCruiseAt(cruise,world.x,world.y):g.pendingNuclear?g.launchNuclear(world.x,world.y):g.castAbility(world.x,world.y); if(!accepted)toast(cruise?'请选择射程220–900内已侦察的敌方地面目标':'技能未就绪，或目标区域尚未侦察',true);else if(cruise||g.pendingNuclear){g.pendingAbility=false;g.pendingNuclear=false;g.pendingCruise=null;} updateUI(true); }
    else if (g.orderMode === 'rally') { g.command(world.x, world.y); g.orderMode = null; }
    else if (['attackMove','move','patrol','jointMove','escort'].includes(g.orderMode)) { frontline.issue(world,event.shiftKey && !['patrol','escort'].includes(g.orderMode)); clearOrderButtons(); }
    else if (state.drag?.moved) r.selectScreenBox(state.drag.start, p, state.drag.additive);
    else {
      state.dismissedInspectorId = null;
      const target = r.pickSelection(p.x, p.y, event.pointerType === 'touch');
      if (event.pointerType === 'touch' && !target && g.selected.some(id => {
        const unit=g.getEntity(id);
        return unit?.kind==='unit'&&unit.owner===0&&!unit.reinforcement&&!unit.embarkedIn&&unit.hp>0;
      })) {
        const point=r.pickPoint(p.x,p.y);
        frontline.issue(point);
        state.drag=null;r.dragBox=null;
        updateUI(true);return;
      }
      const picked = g.selectEntity(target, event.shiftKey);
      if (picked?.kind === 'unit' && event.pointerType !== 'touch') {
        state.lastSelectionClick = { id: picked.id, previousId: previousClick?.id };
      }
    }
    state.drag = null; r.dragBox = null;
  });
  canvas.addEventListener('dblclick', event => {
    const g = state.game, click = state.lastSelectionClick;
    if (!g?.running || (g.paused && !frontline.planning()) || state.cameraPanMode || event.altKey || !click || click.previousId !== click.id) return;
    state.renderer.selectSameType(g.getEntity(click.id), event.shiftKey);
    state.lastSelectionClick = null;
    event.preventDefault();
  });
  const cancelGesture = () => { trench.cancelStroke();state.edgeScroll.reset(); state.drag = state.panning = state.touchStart = state.touchLast = null; state.touchPoints.clear(); state.touchPan = state.touchPinching = false; state.pinchDistance = 0; if(state.renderer)state.renderer.dragBox = null; updatePanControl(); };
  canvas.addEventListener('pointercancel', cancelGesture);
  canvas.addEventListener('lostpointercapture', event => { if(state.touchPoints.has(event.pointerId)||state.panning)cancelGesture(); });
  window.addEventListener('blur', cancelGesture);
  document.addEventListener('visibilitychange', () => { if(document.hidden)cancelGesture(); });
  canvas.addEventListener('pointerleave', event => { state.edgeScroll.reset(); if(event.relatedTarget?.closest?.('#building-info'))return; if (state.renderer) state.renderer.hoveredId = null; });
  $('#building-info').addEventListener('pointerleave',event=>{if(event.relatedTarget!==canvas&&state.renderer)state.renderer.hoveredId=null;});
  canvas.addEventListener('wheel', event => { if (!state.renderer) return; event.preventDefault(); const p = canvasPoint(event); state.renderer.zoomAt(event.deltaY < 0 ? 1.09 : 1 / 1.09, p.x, p.y); }, { passive: false });
  $('#minimap').addEventListener('pointerdown', event => { if (!state.renderer || !state.game?.hasRadarIntel(0) || state.game.isControlLocked(0)) return; const rect = event.currentTarget.getBoundingClientRect(); state.renderer.centerOn((event.clientX - rect.left) / rect.width * state.game.world.width, (event.clientY - rect.top) / rect.height * state.game.world.height); });
  $('#minimap').addEventListener('pointermove', event => { if (!(event.buttons & 1) || !state.renderer || !state.game?.hasRadarIntel(0) || state.game.isControlLocked(0)) return; const rect = event.currentTarget.getBoundingClientRect(); state.renderer.centerOn((event.clientX - rect.left) / rect.width * state.game.world.width, (event.clientY - rect.top) / rect.height * state.game.world.height); });
  document.addEventListener('click',event=>{
    const g=state.game;if(!g?.running||!g.isControlLocked(0)||$('#start-screen').style.display!=='none')return;
    if(event.target.closest('[data-build],[data-unit],[data-cancel-producer],[data-action]:not([data-action="catalog"]),[data-inspect]:not([data-inspect="close"]),#move-btn,#attack-btn,#patrol-btn,#stop-btn,#unload-btn,#resupply-btn,#ability-button,#satellite-button,#cyber-button')){event.preventDefault();event.stopImmediatePropagation();toast('指令链路暂受干扰，部队仍自动还击',true);}
  },true);
  window.addEventListener('keydown', event => {
    if (catalog.dialog.open || honorPanel.dialog.open) return;
    if (event.target.closest('input, select, textarea, [contenteditable="true"]')) return;
    if ((event.ctrlKey || event.metaKey || event.altKey) && !/^[1-9]$/.test(event.key)) return;
    if (event.key === 'Escape' && (document.fullscreenElement || document.webkitFullscreenElement || isDesktop() && $('#fullscreen-btn').getAttribute('aria-pressed') === 'true')) { event.preventDefault(); toggleFullscreen(); return; }
    const g = state.game; if (!g || $('#start-screen').style.display !== 'none') return;
    const key = event.key.toLowerCase();
    if(key==='j'&&!event.repeat){event.preventDefault();operations.board();return;}
    if (key==='g' && !event.repeat && !g.online && $('#modal').classList.contains('hidden')) {
      event.preventDefault();frontline.toggle();return;
    }
    if (frontline.planning() && key==='escape' && !g.orderMode) {frontline.toggle(false);return;}
    if (frontline.planning() && ['p','s','u','r','v'].includes(key)) return;
    if (key === 'f' && !event.repeat) { event.preventDefault(); toggleFullscreen(); return; }
    if (key === 'b' && !event.repeat) { event.preventDefault(); setSidebarCollapsed(!state.sidebarCollapsed); return; }
    if (key === 'f8' && !event.repeat && g.running && $('#modal').classList.contains('hidden')) {
      event.preventDefault(); savePhoto(state.renderer, toast); return;
    }
    if (key === 'v' && !event.repeat && $('#modal').classList.contains('hidden')) { event.preventDefault();toggleField();return; }
    if (key === 'm' && !event.repeat) { event.preventDefault(); state.cameraPanMode = !state.cameraPanMode; updatePanControl(); return; }
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
    if (key.startsWith('arrow')) state.keys.add(key);
    if (key === 'escape') { if(g.pendingAbility){g.pendingAbility=false;g.pendingNuclear=false;g.pendingCruise=null;updateUI(true);}else if (g.placingBuilding) { g.placingBuilding = false; updateUI(true); } else if (g.orderMode) { g.orderMode = null; clearOrderButtons(); } else if (!$('#modal').classList.contains('hidden')) closeModal(); else if (state.renderer.field) { state.renderer.endField();updateFieldPanel(); } else if (state.cameraPanMode) { state.cameraPanMode = false; updatePanControl(); } else showPause(); return; }
    if (!g.running || (g.paused && !frontline.planning()) || !$('#modal').classList.contains('hidden')) return;
    if(g.isControlLocked(0)&&['a','p','s','u','r'].includes(key))return;
    if(!event.repeat&&!event.ctrlKey&&!event.metaKey&&trench.key(key)){event.preventDefault();return;}
    if (key >= '1' && key <= '9') {
      if (event.ctrlKey || event.metaKey) { event.preventDefault(); state.groups[key] = [...g.selected]; toast(`编队 ${key} 已保存`); }
      else if (state.groups[key]) { g.selected = state.groups[key].filter(id => g.getEntity(id)?.owner === 0); updateSelection(); const target = g.getEntity(g.selected[0]); if (target && event.shiftKey) state.renderer.centerOn(target.x, target.y); }
    } else if (key === ' ') { g.selectAllCombat(); }
    else if (key === 't' && !event.repeat) { event.preventDefault(); selectSameModel(); }
    else if (key === 'a') { g.placingBuilding = false; g.orderMode = 'attackMove'; clearOrderButtons(); $('#attack-btn').classList.add('active'); toast('左键或右键指定攻击移动目标'); }
    else if (key === 'p') beginPatrol();
    else if (key === 's') { g.stopSelected(); clearOrderButtons(); }
    else if (key === 'h') state.renderer.centerOn(state.game.homeX||state.game.map.spawns?.[0]?.x||280,state.game.online?state.game.homeY:state.game.map.spawns?.[0]?.y||state.game.homeY);
    else if (key === 'u') { for (const id of state.game.selected) state.game.unloadTransport(state.game.getEntity(id)); updateSelection(); }
    else if (key === 'r') { for (const id of state.game.selected) state.game.requestResupply(state.game.getEntity(id)); updateSelection(); }
  });
  window.addEventListener('keyup', event => state.keys.delete(event.key.toLowerCase()));
  window.addEventListener('resize', () => state.renderer?.resize());
  const narrowBattle = matchMedia('(max-width:700px), (pointer:coarse) and (max-width:1000px)');
  narrowBattle.addEventListener('change', () => { if (narrowBattle.matches) setSidebarCollapsed(true); if (state.game) updateSelection(); });
  window.addEventListener('blur', () => state.keys.clear());
  new ResizeObserver(() => state.renderer?.resize()).observe($('#battlefield'));
  document.addEventListener('fullscreenchange', updateFullscreenControl);
  document.addEventListener('webkitfullscreenchange', updateFullscreenControl);
  $('#fullscreen-btn').addEventListener('click', toggleFullscreen);
  $('#catalog-btn').addEventListener('click', () => openCatalog());
  $('#menu-catalog-btn').addEventListener('click', () => openCatalog());
  $('#honor-btn').addEventListener('click', openHonors);
  $('#honor-profile-btn').addEventListener('click', openHonors);
  $('#sidebar-btn').addEventListener('click', () => setSidebarCollapsed(!state.sidebarCollapsed));
  $('#mobile-more-btn').addEventListener('click', () => { const open=$('.top-actions').classList.toggle('mobile-expanded');$('#mobile-more-btn').setAttribute('aria-expanded',String(open)); });
  $('#cancel-order-btn').addEventListener('click', () => { const g=state.game;if(!g)return;g.orderMode=null;g.pendingAbility=false;g.pendingNuclear=false;g.pendingCruise=null;g.placingBuilding=false;clearOrderButtons();updateUI(true); });
  $('#sidebar-close').addEventListener('click', () => setSidebarCollapsed(true));
  $('#pan-map-btn').addEventListener('click', () => { state.cameraPanMode = !state.cameraPanMode; updatePanControl(); });
  for (const [id, factor] of [['zoom-out-btn', 1 / 1.15], ['zoom-in-btn', 1.15]]) $( `#${id}`).addEventListener('click', () => { const r = state.renderer; if (r) r.zoomAt(factor, r.viewport.width / 2, r.viewport.height / 2); });
  $('#field-view-btn').addEventListener('click',toggleField);
  $('#field-return').addEventListener('click',()=>{state.renderer?.endField();updateFieldPanel();});
  $('#field-freight').addEventListener('click',()=>{
    const r=state.renderer;
    if (!r?.field) return;
    const ships=state.game.units.filter(u=>u.owner===0 && u.hp>0 && u.freight && !u.embarkedIn);
    const next=ships[(ships.findIndex(u=>u.id===r.field.id)+1)%ships.length];
    if (next) r.startField(false,next);
    updateFieldPanel();
  });
  $('#field-turn').addEventListener('click',()=>{state.renderer?.turnField();updateFieldPanel();});
  $('#field-photo').addEventListener('click', () => {
    if (state.game?.running) savePhoto(state.renderer, toast);
  });
  $('#field-chase').addEventListener('click',()=>{
    const field = state.renderer?.field;
    if (!field) return;
    field.chase = !field.chase;
    updateFieldPanel();
  });
  $('#field-next').addEventListener('click',()=>{state.renderer?.startField(true);updateFieldPanel();});
  $('#battle-view-btn').addEventListener('click', () => { const r = state.renderer; if (r) r.setViewMode(r.viewMode === 'immersive' ? 'tactical' : 'immersive'); });
  $('#building-info').addEventListener('click', event => {
    const action = event.target.closest('[data-inspect]')?.dataset.inspect, g = state.game, id = state.inspectorId;
    if (action === 'close') { state.dismissedInspectorId = id; $('#building-info').hidden = true; return; }
    if (!g || g.paused) return;
    if (action === 'repair') g.toggleRepair(0, id);
    if (action === 'sell') g.sellBuilding(0, id);
    if (action === 'cancel') g.cancelUnitProduction(0, id);
    if (action === 'rally') { g.selected = [id]; g.orderMode = 'rally'; state.cameraPanMode = false; updatePanControl(); }
    updateSelection(); updateUI(true);
  });
  $('#joint-move-btn').addEventListener('click',()=>{const g=state.game;if(!g||g.paused||!commandEnabled(g))return;g.placingBuilding=false;g.orderMode='jointMove';clearOrderButtons();$('#joint-move-btn').classList.add('active');toast('选择推进地点：同层部队先集结，低油缺弹先整补，再加入编队');});
  $('#move-btn').addEventListener('click', () => { if (!state.game) return; state.game.placingBuilding = false; state.game.orderMode = 'move'; clearOrderButtons(); $('#move-btn').classList.add('active'); toast('在战场上左键或右键指定移动目标'); });
  $('#attack-btn').addEventListener('click', () => { if (!state.game) return; state.game.placingBuilding = false; state.game.orderMode = 'attackMove'; clearOrderButtons(); $('#attack-btn').classList.add('active'); toast('在战场上左键或右键指定攻击移动目标'); });
  $('#patrol-btn').addEventListener('click', beginPatrol);
  $('#unload-btn').addEventListener('click', () => { const g = state.game; if (!g || g.paused) return; for (const id of [...g.selected]) g.unloadTransport(g.getEntity(id)); updateSelection(); });
  $('#carrier-recall-btn').addEventListener('click',()=>{const g=state.game;if(!g||g.paused)return;for(const id of g.selected){const carrier=g.getEntity(id);if(carrier?.type==='carrier')g.recallCarrierAircraft(carrier);}updateSelection();toast('已下达返舰指令，航母停航后逐架着舰');});
  $('#resupply-btn').addEventListener('click', () => { const g = state.game; if (!g || g.paused) return; for (const id of g.selected) g.requestResupply(g.getEntity(id)); updateSelection(); });
  $('#toolbar-toggle').addEventListener('click', () => {
    const collapsed = $('#command-toolbar').classList.toggle('collapsed');
    $('#toolbar-toggle').setAttribute('aria-expanded', String(!collapsed));
    $('#toolbar-toggle').setAttribute('aria-label', collapsed ? '展开部队指令' : '收起部队指令');
    $('#toolbar-toggle').title = collapsed ? '展开部队指令' : '收起部队指令';
    $('#toolbar-toggle').innerHTML = icon(collapsed ? 'chevron-left' : 'chevron-right'); refreshIcons();
  });
  $('#same-type-btn').addEventListener('click', selectSameModel);
  $('#all-btn').addEventListener('click', () => state.game?.selectAllCombat());
  $('#stop-btn').addEventListener('click', () => { state.game?.stopSelected(); clearOrderButtons(); });
  $('#home-btn').addEventListener('click', () => state.renderer?.centerOn(state.game.homeX||state.game.map.spawns?.[0]?.x||280,state.game.online?state.game.homeY:state.game.map.spawns?.[0]?.y||state.game.homeY));
  $('#queue-cancel').addEventListener('click', () => {
    const g = state.game; if (!g) return;
    if (g.pendingBuilding || g.players[0].buildQueue) g.cancelBuilding(0);
    else {
      const producer = g.ownedBuildings(0).find(b => b.active) || g.ownedBuildings(0).find(b => b.queue.length);
      if (producer) g.cancelUnitProduction(0, producer.id);
    }
    updateUI(true);
  });
  document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => { state.tab = tab.dataset.tab; document.querySelectorAll('.tab').forEach(item => { item.classList.toggle('active', item === tab); item.setAttribute('aria-selected', item === tab ? 'true' : 'false'); }); updateSidebar(true); }));
  $('#help-btn').addEventListener('click', showHelp);
  $('#pause-btn').addEventListener('click', () => { if (state.game?.paused) closeModal(); else showPause(); });
  $('#save-btn').addEventListener('click', () => saveProgress());
  $('#menu-btn').addEventListener('click', requestMainMenu);
  $('#continue-btn').addEventListener('click', showLoadMenu);
  $('#import-btn').addEventListener('click', importDesktopOrWeb);
  $('#attack-alert').addEventListener('click', locateAttack);
  $('#nuclear-alert').addEventListener('click',()=>{const w=state.game?.nuclearWarnings().sort((a,b)=>a.remaining-b.remaining)[0];if(w)state.renderer.centerOn(w.x,w.y);});
  $('#save-file').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = '';
    if (!file || state.loading) return;
    try {
      if (file.size > SAVE_LIMIT) throw new Error('存档文件过大，无法读取');
      const save = parseSave(await file.text());
      if (state.game?.running && !saveProgress('auto', true)) return;
      await startGame(save);
    } catch (error) { toast(error.message, true); }
  });
  $('#sound-btn').addEventListener('click', () => {
    $('#audio-panel').hidden = !$('#audio-panel').hidden;
    $('#sound-btn').setAttribute('aria-expanded', String(!$('#audio-panel').hidden));
    gameAudio.unlock().catch(() => {});
  });
  $('#audio-close').addEventListener('click', () => { $('#audio-panel').hidden = true; $('#sound-btn').setAttribute('aria-expanded', 'false'); });
  $('#audio-test').addEventListener('click', () => { gameAudio.unlock().then(ok => { if (ok) gameAudio.say('welcome', { preview: true }); }).catch(() => {}); });
  $('#audio-effects-test').addEventListener('click', async () => {
    $('#audio-effects-status').textContent = await gameAudio.previewEffects();
  });
  let musicSelection = 0;
  async function playSelectedMusic() {
    const request = ++musicSelection, select = $('#audio-music-track'), status = $('#audio-music-status');
    if (!state.game?.running) {
      gameAudio.setSettings({ musicTrack: select.value });
      status.textContent = '已保存配乐，下次开局播放';
      return;
    }
    status.textContent = '正在切换配乐…';
    const playing = await gameAudio.switchMusic(select.value);
    if (playing === null || request !== musicSelection) return;
    const { muted, master, music } = gameAudio.settings;
    status.textContent = playing
      ? muted || !master || !music ? '已切换，当前配乐音量为零' : '正在播放《' + select.selectedOptions[0].textContent.split(' · ')[0] + '》'
      : '未能播放，请点击“播放所选配乐”重试';
  }
  $('#menu-music-toggle').addEventListener('click', async () => {
    const button = $('#menu-music-toggle');
    if (gameAudio.scene === 'menu' && gameAudio.active) {
      gameAudio.stopBattle(); button.setAttribute('aria-pressed', 'false'); button.textContent = '开启首页配乐 · 山海进行曲';
      return;
    }
    button.disabled = true;
    const played = await gameAudio.startMenu();
    button.disabled = false;
    if (gameAudio.scene !== 'menu') return;
    button.setAttribute('aria-pressed', String(played === true));
    button.textContent = played ? '暂停首页配乐 · 山海进行曲' : '首页配乐未能播放，点击重试';
  });
  $('#audio-music-track').addEventListener('change', playSelectedMusic);
  $('#audio-music-play').addEventListener('click', playSelectedMusic);
  $('#audio-voice').addEventListener('change', event => { gameAudio.setSettings({ voiceURI: event.target.value }); });
  window.speechSynthesis?.addEventListener('voiceschanged', updateVoiceOptions);
  $('#audio-muted').addEventListener('change', event => { gameAudio.setSettings({ muted: event.target.checked }); updateAudioControls(); });
  document.querySelectorAll('[data-audio]').forEach(slider => slider.addEventListener('input', () => { gameAudio.setSettings({ [slider.dataset.audio]: Number(slider.value) / 100 }); updateAudioControls(); }));
  document.addEventListener('pointerdown', event => { if (!event.target.closest('#audio-panel, #sound-btn')) { $('#audio-panel').hidden = true; $('#sound-btn').setAttribute('aria-expanded', 'false'); } });
  $('#start-btn').addEventListener('click', () => startGame());
  $('#sandbox-btn').addEventListener('click', () => openSandbox());
  $('#quick-campaign-btn').addEventListener('click',showCampaignMenu);
  $('#challenge-btn').addEventListener('click', () => showChallenges());
  $('#challenge-profile-file').addEventListener('change',event=>{const file=event.target.files[0];event.target.value='';previewChallengeImport(file);});
  document.querySelectorAll('[data-victory]').forEach(button => button.addEventListener('click', () => {
    state.victoryMode = button.dataset.victory;
    document.querySelectorAll('[data-victory]').forEach(option => option.classList.toggle('active', option === button));
  }));
  $('#modal-close').addEventListener('click', closeModal);
  $('#modal').addEventListener('change', event => { if (event.target.matches('[data-quality]')) state.renderer?.setQuality(event.target.value); });
  $('#modal').addEventListener('click', event => {
    if (state.loading) return;
    if (event.target === $('#modal')) closeModal();
    const filter = event.target.closest('[data-report-filter]');
    if (filter) {
      const report=filter.closest('.battle-report'),kind=filter.dataset.reportFilter;
      report.querySelectorAll('[data-report-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===filter)));
      const rows=[...report.querySelectorAll('[data-event-kind]')]; rows.forEach(row=>{row.hidden=kind!=='all'&&row.dataset.eventKind!==kind;});
      report.querySelector('.report-empty').hidden=rows.some(row=>!row.hidden); return;
    }
    const action = event.target.closest('[data-modal]')?.dataset.modal; if (!action) return;
    if(action==='relay-start'){startRelay();return;}
    if(action==='campaign-new'){state.launchCampaign='snowline';$('#map-select').value='snowtosea';$('#map-select').dispatchEvent(new Event('change'));startGame();return;}
    if(action==='campaign-stage-load'){loadCampaignCheckpoint(true);return;}
    if(action==='campaign-load'){loadCampaignCheckpoint();return;}
    if(action==='campaign-next'){if(state.game?.continueSnowCampaign()){closeModal();updateUI(true);}return;}
    if(action==='campaign-retreat'){state.game?.retreatSnowCampaign();return;}
    if(action==='campaign-checkpoint'){saveCampaignCheckpoint();return;}
    if (action.startsWith('challenge-')&&Object.hasOwn(CHALLENGES,action.slice(10))) { state.launchChallenge=action.slice(10);startGame();return; }
    if (action === 'recover-render') recoverBattleView();
    else if (action === 'failure-menu') returnToMenu();
    else if (action === 'resume') closeModal();
    else if (action === 'online-leave') returnToMenu();
    else if (action === 'online-lobby') { returnToMenu();onlineClient.open(); }
    else if (action === 'sandbox') openSandbox();
    else if (action === 'sandbox-save') configureSandbox(false);
    else if (action === 'sandbox-apply') configureSandbox(true);
    else if (action === 'sandbox-disable') { loyalty.configure(null); toast('后续普通单机恢复标准规则；当前沙盘局保留标记和设置'); closeModal(); }
    else if (action === 'honors') openHonors();
    else if (action === 'retry-honor' && state.game && state.game.winner!==null) showResult(state.game.winner);
    else if (action === 'retry-challenge') restartBattle();
    else if (action === 'retry-challenge-record'&&state.game?.challenge&&!state.game.running) showResult(state.game.winner);
    else if (action === 'challenge-export') exportChallengeRecords();
    else if (action === 'challenge-import') $('#challenge-profile-file').click();
    else if (action === 'challenge-confirm-import') confirmChallengeImport();
    else if (action === 'challenges') showChallenges();
    else if (action === 'save') saveProgress();
    else if (action === 'load') showLoadMenu();
    else if (action?.startsWith('load-')) loadProgress(action.slice(5));
    else if (action === 'export') exportProgress();
    else if (action === 'import') importDesktopOrWeb();
    else if (action === 'restart') {
      if (!state.game?.running) restartBattle();
      else showModal('重新开始', '<p>当前战局将备份到自动存档，然后重新部署。</p>', '<button class="primary-btn" data-modal="confirm-restart">保存后重新开始</button><button class="secondary-btn" data-modal="resume">取消</button>');
    } else if (action === 'confirm-restart') { if (saveProgress('auto', true)) restartBattle(); }
    else if (action === 'remix'&&state.game?.customMission&&!state.game.running) {
      const code=state.game.customMission.code;returnToMenu();operations.remix(code);
    }
    else if (action === 'menu') requestMainMenu();
    else if (action === 'save-menu') { if (saveProgress('manual', true)) returnToMenu(); }
    else if (action === 'discard-menu') returnToMenu();
  });
  document.addEventListener('visibilitychange', () => {
    playerTelemetry.tick(state.game);
    loyalty.tick(state.game, !document.hidden);
    gameAudio.setPaused(document.hidden || !!state.game?.paused);
    if (document.hidden && state.game?.running && !state.game.online) {
      saveProgress('auto', false); backgroundPause.hide(state.game); gameAudio.setPaused(true);
      $('#pause-btn').innerHTML = icon('play'); refreshIcons();
    } else if (!document.hidden && backgroundPause.resume(state.game, !$('#modal').classList.contains('hidden') || catalog.dialog.open || honorPanel.dialog.open)) {
      gameAudio.setPaused(false);
      $('#pause-btn').innerHTML = icon('pause'); refreshIcons();
      updateUI(); updateSelection(); playerTelemetry.tick(state.game);
    }
    state.lastFrame = 0; state.keys.clear();
  });
  window.addEventListener('beforeunload', () => { if (state.game?.running) saveProgress('auto', false); });
  window.addEventListener('storage',event=>{if(event.key===HONOR_KEY)updateHonorOverview();if(event.key===CHALLENGE_PROFILE_KEY&&state.modalMode==='战术挑战')showChallenges();});
}

function updateAudioControls() {
  const settings = gameAudio.settings;
  $('#audio-muted').checked = settings.muted;
  $('#audio-music-track').value = settings.musicTrack || 'mountain-sea';
  document.querySelectorAll('[data-audio]').forEach(slider => { slider.value = Math.round(settings[slider.dataset.audio] * 100); });
  document.querySelectorAll('[data-audio-value]').forEach(output => { output.value = `${Math.round(settings[output.dataset.audioValue] * 100)}%`; });
  $('#sound-btn').innerHTML = icon(settings.muted || !settings.master ? 'volume-x' : 'volume-2'); refreshIcons();
  updateVoiceOptions();
}

function updateVoiceOptions() {
  const select = $('#audio-voice');
  select.replaceChildren();
  for (const [value, label] of [['auto', '系统默认中文'], ['portable', '内置男声电台（合成）'], ['portable-female','内置女声电台（合成）'], ...(window.speechSynthesis?.getVoices() || []).filter(v => /^zh(?:-|_)/i.test(v.lang)).map(v => [v.voiceURI, v.name])]) {
    const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option);
  }
  select.value = gameAudio.settings.voiceURI || 'auto';
  if (select.selectedIndex < 0) select.value = 'auto';
}

const playerTelemetry=new PlayerTelemetry({version:`${GAME_VERSION}+${BUILD_ID}`,desktop:isDesktop(),enabled:!isUtools(),getGame:()=>state.game});
setupMenuVideo(globalThis, detail => playerTelemetry.error('resource', detail),event=>playerTelemetry.stage(event,'menu','menu'));
const onlineClient=new OnlineClient({
  onIdentity:name=>playerTelemetry.identify(name),
  refreshIcons, prepare:()=>prepareRenderer(),onNotice:toast,
  onAck:action=>{const voice={build:'construction',train:'queued',place:'deployed',stop:'stopOrder',move:'moveOrder',cyber:'cyberLaunch',satellite:'ability'}[action];if(state.game?.online&&voice)gameAudio.say(voice);},
  config:()=>{
    const selected = $('#map-select').value, mapId = onlineMap(selected);
    return {mapId, victoryMode:state.victoryMode, faction:state.faction,
      nuclearEnabled:mapId === selected && supportsNuclearMap(mapId) && $('#nuclear-enabled').checked};
  },
  onBattle:async payload=>{
    if(state.game?.online&&state.game.battleId===payload.config.battleId){state.game.apply(payload);return;}
    // 从官网入口刷新时，恢复中的房间优先于战区入口。
    operations.close();
    await startGame(null,payload);
    if(state.game?.online&&onlineClient.latest?.config.battleId===state.game.battleId)state.game.apply(onlineClient.latest);
  },
  onSnapshot:payload=>{if(state.game?.online&&state.game.battleId===payload.config.battleId)state.game.apply(payload);},
  onStatus:(message,event)=>{if(event==='socket-disconnected')playerTelemetry.error('network', 'NetworkError code:socket-disconnected');if(state.game?.online)$('#battle-status').textContent=message;},
  onInterrupted:()=>{if(state.game?.online){operations.close();state.game.running=false;showModal('战局已取消','<p>服务器维护或房间已过期，本局未记录胜负。</p>','<button class="primary-btn" data-modal="online-lobby">返回对战大厅</button>');}}
});
drawFactionPicker();
const deploymentIds = candidateMode ? ['sixfront'] : [...MAIN_MAPS, 'commanderTrial'];
$('#map-select').innerHTML = deploymentIds.map(id => `<option value="${id}">${MAPS[id].name} · ${MAPS[id].sector}</option>`).join('');
$('#map-select').value = state.mapId;
const updateMapRules=()=>{
  $('#skirmish-rules').hidden=candidateMode||MAPS[$('#map-select').value]?.maxPlayers!==6;
  const mapId=$('#map-select').value,objective=MAPS[mapId]?.islandObjective,enabled=supportsNuclearMap(mapId);
  $('#online-map-note').textContent = candidateMode ? '六方实验战区 · 六域会战' :
    `好友双人房使用${MAPS[onlineMap(mapId)].name}${mapId!==onlineMap(mapId)?'（当前地图限单机）':''}。六人房可从官网六方实验入口进入。`;
  $('#nuclear-option').hidden=!enabled;
  if(!enabled) $('#nuclear-enabled').checked=false;
  for(const button of document.querySelectorAll('[data-victory]')){
    const control=button.dataset.victory==='control';
    button.disabled=!!objective&&!control;
    if(objective) button.classList.toggle('active',control);
    if(control) {
      button.firstChild.nodeValue=objective?.name ?? '据点控制';
      button.querySelector('small').textContent=objective?`守住三座信标 ${objective.hold} 秒`:'累计 240 分';
    }
  }
};
$('#map-select').addEventListener('change',updateMapRules);updateMapRules();
$('#shared-arsenal').addEventListener('change',()=>{const science=$('#science-arsenal');science.disabled=!$('#shared-arsenal').checked;if(science.disabled)science.checked=false;});
setupMapDiscovery();
if (location.protocol === 'file:') $('#desktop-download-link').href = 'https://www.daguojueqi.site/downloads/';
setupControls();

function startOperation(options) {
  if (state.loading || candidateMode) return;
  state.launchOperation = options;
  state.launchRelay = false;
  state.recommendedEntry = true;
  state.launchChallenge = state.launchCampaign = null;
  $('#map-select').value = deploymentMap(options.mapId||'snowtosea');
  $('#map-select').dispatchEvent(new Event('change'));
  $('#difficulty-select').value = 'standard';
  startGame();
}

function startRelay() {
  if (state.loading || candidateMode) return;
  state.launchRelay = true;
  state.recommendedEntry = true;
  state.launchChallenge = state.launchCampaign = null;
  $('#map-select').value = 'snowtosea';
  $('#map-select').dispatchEvent(new Event('change'));
  $('#difficulty-select').value = 'standard';
  document.querySelectorAll('[data-victory]').forEach(button => button.classList.toggle('active', button.dataset.victory === 'control'));
  startGame();
}

$('#relay-entry').hidden = candidateMode;
if (!candidateMode) $('#relay-entry .relay-art').innerHTML = relayChart(MAPS.snowtosea);
$('#relay-entry').onclick = () => {
  if (state.loading) return;
  showModal('潮汐接力', relayRules, '<button class="primary-btn" data-modal="relay-start">开始接力</button><button class="secondary-btn" data-modal="resume">返回</button>', '雪岭入海　/　单机 3 对 3');
};
$('#relay-help').onclick = () => {
  const g = state.game;
  if (!g?.relay || !g.running || g.paused) return;
  g.paused = true; gameAudio.setPaused(true);
  showModal('潮汐接力', relayReport(g) + relayRules, '<button class="primary-btn" data-modal="resume">继续接力</button>', '调度说明');
};
$('#quick-voyage-btn').hidden = candidateMode;
$('#quick-voyage-btn').addEventListener('click',()=>{
  if (candidateMode || state.loading) return;
  state.launchChallenge='lifeline';state.launchVoyage=true;startGame();
});
if(typeof IntersectionObserver==='function'){
  const cards=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      const mapId=target.dataset.mapChoice || target.dataset.growthMap || ({land:'valleyTraining',snow:'snowtosea',cai:'caiStrait'})[target.dataset.quickPreset];
      playerTelemetry.stage('shown',mapId,'menu');cards.unobserve(target);
    }
  });
  for(const c of document.querySelectorAll('[data-quick-preset]'))cards.observe(c);
  const growth=$('#growth-content');
  new MutationObserver(()=>{for(const c of growth.querySelectorAll('[data-growth-map]'))cards.observe(c)}).observe(growth,{childList:true});
  const list=$('#map-browser-list');
  new MutationObserver(()=>{for(const c of list.children)if(c.dataset.mapChoice)cards.observe(c)}).observe(list,{childList:true});
}
setupQuickEntry({
  candidate: candidateMode,
  onContinue: () => $('#continue-btn').click(),
  onStart: preset => {
    if (state.loading) return;
    state.faction = 'china'; state.launchChallenge = null; state.recommendedEntry = true;
    $('#map-select').value = preset.mapId; $('#map-select').dispatchEvent(new Event('change'));
    $('#difficulty-select').value = preset.difficulty; $('#enemy-select').value = 'random';
    $('#nuclear-enabled').checked = false; $('#expanded-map').checked = true;
    document.querySelectorAll('[data-victory]').forEach(button => button.classList.toggle('active', button.dataset.victory === preset.victory));
    drawFactionPicker(); startGame();
  },
});
try { setSidebarCollapsed(matchMedia('(max-width:700px), (pointer:coarse) and (max-width:1000px)').matches || localStorage.getItem('great-powers-sidebar') === 'collapsed'); } catch { setSidebarCollapsed(matchMedia('(max-width:700px), (pointer:coarse) and (max-width:1000px)').matches); }
updateAudioControls();
updateHonorOverview();
restoreRelatedHonors({onRestored:()=>{updateHonorOverview();toast('已恢复本站旧地址的本机荣誉档案');}});
updateContinueControl();
refreshIcons();
// 只在玩家明确准备开局时预取，首屏不与视频、模型抢占网络。
for (const id of ['start-btn', 'quick-start-btn']) $('#' + id).addEventListener('pointerenter', () => { if (matchMedia('(hover: hover)').matches) prepareRenderer().catch(() => {}); }, { once: true });
performance.mark('gp-menu-ready');
// 公开入口只展示介绍或编辑器，链接不能下达指令、提交作品或者替换玩家存档。
const operationLinks=new URLSearchParams(location.search).getAll('operation');
if(!candidateMode&&operationLinks.length===1&&['hub','studio','empire'].includes(operationLinks[0])&&!state.game&&!state.loading){
  operations.open(operationLinks[0]);
}

async function importDesktopOrWeb() {
 if (!isDesktop()) { $('#save-file').click(); return; }
 if (state.loading) return;
 try { const text = await desktopInvoke('desktop_import'); if (!text) return; const save = parseSave(text); if (state.game?.running && !saveProgress('auto', true)) return; await startGame(save); } catch (e) { toast(String(e), true); }
}
desktopNotice();
setupDesktopUpdates({enabled:isDesktop(),version:GAME_VERSION,openDownloads:()=>desktopInvoke('desktop_downloads')});
if (location.protocol === 'file:' || isDesktop()) $('#offline-telemetry-note').hidden = false;
setupUtools();

function frontlineUnitDescription(type) {
  if(type==='airlift')return '8格载重：1辆重型坦克或3辆轻车，人员每人1格；在安全陆地着陆装卸。';
  if(type==='navalFighter')return '从后方直接转场至本方航母；在途与出击均占航母编制，负责制空与舰队护航。';
  const d=UNITS[type],description=d.desc.replaceAll('兵工厂','后勤仓库').replaceAll('战车工厂','后勤仓库').replaceAll('实验室','机场保障').replaceAll('雷达站','机场雷达').replaceAll('回厂','回仓库').replaceAll('另造','另行申请增援');
  return description+(d.tags.includes('ship')?' 从外海驶入，占1个港口编制泊位。':d.tags.includes('air')?' 从后方飞抵，占1个机场编制机位。':' 从后方空运至本方仓库接收区。');
}
