// 潮汐接力只复用雪岭单机的运输与占领事件。计分与资金分离，离场的队友保留贡献。
export const RELAY = Object.freeze({ goal: 180, duration: 480, window: 45, lock: 25, beacon: 15 });
export const RELAY_BRIEF = '你和两名电脑队友共用比分。空运卸货得 4 分，海运得 6 分，赶上对应窗口再加 2 分。每 15 秒，每座己方信标再得 1 分。先到 180 分或 8 分钟结束时领先的一队获胜。';
export const PRIORITIES = Object.freeze({ air: '空运优先', even: '均衡', sea: '海运优先' });

export function newRelay() {
  return {
    version: 1,
    slots: Array.from({length: 6}, () => ({ priority: 'even', readyAt: 0, air: 0, sea: 0, bonus: 0, beacon: 0 })),
    pulse: 0
  };
}

export function relayWindow(time) {
  const index = Math.floor((time + 1e-7) / RELAY.window);
  return { channel: index % 2 ? 'sea' : 'air', remaining: Math.ceil((index + 1) * RELAY.window - time - 1e-7) };
}

export function setRelayPriority(game, side, priority) {
  const slot = game.relay?.slots[side];
  if (!slot || !Object.hasOwn(PRIORITIES, priority) || !game.running || game.paused ||
      game.players[side].eliminated || game.isControlLocked(side) || game.time < slot.readyAt || slot.priority === priority) return false;
  slot.priority = priority;
  slot.readyAt = game.time + RELAY.lock;
  return true;
}

export function relayFactor(slot, sea) {
  if (slot.priority === 'even') return 1;
  return slot.priority === (sea ? 'sea' : 'air') ? 1.6 : .7;
}

export function recordRelayDelivery(game, side, sea, value) {
  const slot = game.relay.slots[side], channel = sea ? 'sea' : 'air';
  // 指挥中心接收的应急小包只得一分。补发和部队增援不计入运输分。
  if (value <= 0) return 0;
  const points = value < 720 ? 1 : sea ? 6 : 4;
  const bonus = points > 1 && channel === relayWindow(game.time).channel ? 2 : 0;
  slot[channel] += points;
  slot.bonus += bonus;
  return points + bonus;
}

export const slotScore = s => s.air + s.sea + s.bonus + s.beacon;

export function relayScores(game) {
  const totals = [0, 0];
  game.relay.slots.forEach((slot, side) => { totals[game.isAlly(0, side) ? 0 : 1] += slotScore(slot); });
  return totals;
}

// 每一席按自己的航班及卸货进度调度。临近窗口切换且赶不及时，预先把人手留给下一班。
export function planRelayFreight(game, side) {
  const slot = game.relay.slots[side];
  if (slot.readyAt > game.time) return;
  const {channel, remaining} = relayWindow(game.time);
  let best = 'even', weight = 0;
  for (const u of game.units) {
    if (u.owner !== side || !u.freight || u.reinforcement || u.hp <= 0 || u.freight.phase === 'outbound') continue;
    const lane = u.type === 'containerShip' ? 'sea' : 'air';
    const time = ((lane === 'air' ? 6 : 9) - u.freight.progress) / 1.6;
    const score = (u.freight.phase === 'unloading' ? 3 : 1) + ((channel === lane) === (remaining >= time) ? 2 : 0);
    if (score > weight) { weight = score; best = lane; }
  }
  if (weight > 0) setRelayPriority(game, side, best);
}

export function checkRelay(game, homeAlive, awayAlive) {
  const r = game.relay;
  const pulse = Math.floor((game.time + 1e-7) / RELAY.beacon);
  if (pulse > r.pulse) {
    r.pulse = pulse;
    for (const site of game.beacons) if (site.owner != null) r.slots[site.owner].beacon++;
  }
  // 同一步的卸货和信标一并结算，双方同时超线按总分判定。
  if (!homeAlive || !awayAlive) { game.endGame(homeAlive ? 0 : awayAlive ? 1 : 'draw'); return; }
  const [home, away] = relayScores(game);
  if (Math.max(home, away) >= RELAY.goal || game.time + 1e-7 >= RELAY.duration) {
    game.endGame(home === away ? 'draw' : home > away ? 0 : 1);
  }
}

export function validRelay(r, config, state) {
  if (r === undefined) return true;
  if (config.mapId !== 'snowtosea' || config.skirmishLayout !== 'teams' || config.victoryMode !== 'control' ||
      config.commandVersion !== 1 || config.economyMode !== 'convoy' || state.campaign || state.challenge ||
      r?.version !== 1 || !Array.isArray(r.slots) || r.slots.length !== 6 || state.time > RELAY.duration + .05 ||
      r.pulse !== Math.floor((state.time + 1e-7) / RELAY.beacon)) return false;
  return r.slots.every((s, i) => s && typeof s.priority === 'string' && Object.hasOwn(PRIORITIES, s.priority) &&
    Number.isFinite(s.readyAt) && s.readyAt >= 0 && s.readyAt <= state.time + RELAY.lock &&
    ['air','sea','bonus','beacon'].every(k => Number.isSafeInteger(s[k]) && s[k] >= 0) &&
    s.beacon <= r.pulse * 5 && s.bonus % 2 === 0 && s.bonus <= (s.air + s.sea) / 2 &&
    s.air * 180 + s.sea * 150 <= state.logistics[i].delivered && s.sea * 150 <= (state.logistics[i].seaDelivered || 0));
}
