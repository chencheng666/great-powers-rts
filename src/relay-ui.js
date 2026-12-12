import { RELAY, RELAY_BRIEF, PRIORITIES, relayScores, relayWindow, relayFactor, setRelayPriority, slotScore } from './tidal-relay.js';
import { FREIGHT_STATUS } from './maritime-logistics.js';
import { SUPPLY_ROUTES } from './logistics-economy.js';

// 从雪岭的实际岛岸、桥梁和六个出生点制图，CSS 只负责缩放。
export function relayChart(map) {
  const color = side => [0,1,4].includes(side) ? '#87f4df' : '#ffad83';
  return `<svg class="relay-chart" role="img" aria-label="雪岭入海，东西两岸各三座基地" viewBox="0 0 7680 5760">
    <defs>
      <linearGradient id="ridge" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8fa6a0"/><stop offset=".44" stop-color="#446658"/><stop offset="1" stop-color="#224841"/></linearGradient>
      <pattern id="sea-grid" width="720" height="720" patternUnits="userSpaceOnUse"><path d="M720 0H0V720" fill="none" stroke="#abc5b5" opacity=".28" stroke-width="26"/></pattern>
    </defs>
    ${map.islands.map(i=>`<polygon points="${i.points.join(' ')}" fill="url(#ridge)" stroke="#b6d0bd" stroke-width="28"/>`).join('')}
    ${map.mountains.flatMap(r=>[.55,.86,1.16].map(k=>`<ellipse cx="${(r.x1+r.x2)/2}" cy="${(r.y1+r.y2)/2}" rx="${(r.x2-r.x1)*k*.5}" ry="${(r.y2-r.y1)*k*.5}" stroke="#f1eee2" stroke-width="18" opacity=".53" fill="none"/>`)).join('')}
    <rect width="7680" height="5760" fill="url(#sea-grid)"/>
    ${map.roads.map(path=>`<polyline fill="none" points="${path.join(' ')}" stroke-width="32" stroke="#c4d5bd" opacity=".65"/>`).join('')}
    ${map.bridges.map(b=>`<path d="M${b.x1} ${(b.y1+b.y2)/2}H${b.x2}" stroke-width="75" stroke="#e9d69c"/>`).join('')}
    ${map.beacons.map(p=>`<path transform="translate(${p.x} ${p.y})" d="M0 -135 135 0 0 135 -135 0Z" fill="#ffe3a1" stroke="#182e2b" stroke-width="48"/>`).join('')}
    ${map.spawns.map(p=>`<g transform="translate(${p.x} ${p.y})" stroke="${color(p.side)}"><circle r="202" fill="#122727" stroke-width="44"/><circle r="96" fill="${color(p.side)}"/></g>`).join('')}
  </svg>`;
}

export const relayRules = `<p>${RELAY_BRIEF}</p><p>每 45 秒交替一次空运和海运加分窗口，以卸货完成时为准。点选优先线路，备航与卸货速度调至 160%，另一条降至 70%，25 秒后可以再调。指挥中心代收小包只得 1 分。</p><p>点航班跟拍运输，点信标查看位置，派工程师接管。若一队全部出局，另一队直接获胜。</p>`;

export function relayReport(game) {
  const [home, away] = relayScores(game), slot = game.relay.slots[0];
  const partners = game.relay.slots.flatMap((s, i) =>
    i && game.isAlly(0,i) ? [`友军 ${i+1} 贡献 ${slotScore(s)} 分`] : []);
  return `<section class="relay-report"><strong>潮汐接力　${home} ∶ ${away}</strong><p>个人贡献 ${slotScore(slot)} 分　·　空运 ${slot.air}　海运 ${slot.sea}　窗口加分 ${slot.bonus}　信标 ${slot.beacon}</p><p>${partners.join("　·　")}</p></section>`;
}

function freightFor(game, sea) {
  return game.economicFreight(0, sea ? 'containerShip' : 'freightPlane')[0];
}
function flightText(game, slot, sea) {
  const f = freightFor(game, sea)?.freight;
  if (!f) {
    if (!game.freightDestination(0, sea)) return '接收设施缺失';
    const eta = (game.logistics[0][sea ? 'nextSea' : 'nextAir'] - game.time) / relayFactor(slot, sea);
    return eta > 0 ? `备航 ${Math.ceil(eta)} 秒` : '等待放行';
  }
  if (f.phase === 'unloading' && f.blockedReason === 'unloading') {
    return `卸货 ${Math.floor(100 * f.progress / SUPPLY_ROUTES[sea?'sea':'air'].unload)}%`;
  }
  return FREIGHT_STATUS[f.blockedReason || f.phase] || '运输中';
}

export function relayPanel(root, state, onFollow) {
  const el = name => root.querySelector('[data-relay="'+name+'"]');
  const controls = [...root.querySelectorAll('[data-priority]')];
  const home = el('home'), away = el('away'), phase = el('phase'), lock = el('lock');
  const air = el('air'), sea = el('sea'), beacon = el('beacon'), fold = el('fold'), body = el('body');
  let battle, site = 0;
  function toggle(open) {
    body.hidden = !open;
    fold.setAttribute('aria-expanded', String(open));
  }
  fold.onclick = () => toggle(body.hidden);
  for (const b of controls) b.onclick = () => {
    if (setRelayPriority(state.game, 0, b.dataset.priority)) update(state.game);
  };
  for (const b of [air, sea]) b.onclick = () => {
    const unit = freightFor(state.game, b === sea);
    if (unit) { state.renderer.startField(false, unit); onFollow(); }
  };
  beacon.onclick = () => {
    const points = state.game.beacons, p = points[site];
    state.renderer.centerOn(p.x, p.y);
    site = (site + 1) % points.length;
    update(state.game);
  };
  function update(game) {
    if (game.relay !== battle) {
      battle = game.relay; site = 0;
      root.hidden = !game.relay;
      toggle(!matchMedia('(max-width: 800px), (max-height: 610px)').matches);
    }
    if (!game.relay) return;
    const [a, b] = relayScores(game), slot = game.relay.slots[0], window = relayWindow(game.time);
    home.textContent = a; away.textContent = b;
    phase.textContent = (window.channel === 'air' ? '空运' : '海运') + ` +2 · ${window.remaining}秒`;
    root.style.setProperty('--home', Math.min(a / RELAY.goal * 100, 100) + '%');
    root.style.setProperty('--away', Math.min(b / RELAY.goal * 100, 100) + '%');
    if (body.hidden) return;
    const wait = Math.ceil(slot.readyAt - game.time);
    lock.textContent = `${PRIORITIES[slot.priority]} · ${wait > 0 ? wait+' 秒后可调' : '可以调度'}`;
    for (const button of controls) {
      button.disabled = wait > 0 || game.paused || !game.running || game.players[0].eliminated || game.isControlLocked(0);
      button.setAttribute('aria-pressed', String(button.dataset.priority === slot.priority));
    }
    for (const button of [air, sea]) {
      const ship = button === sea;
      button.disabled = !freightFor(game, ship);
      button.textContent = (ship ? '海运' : '空运') + ' · ' + flightText(game, slot, ship) + (button.disabled ? '' : ' ↗');
    }
    beacon.textContent = `定位信标 · ${game.beacons[site].name}　${site+1}/${game.beacons.length}`;
  }
  return update;
}
