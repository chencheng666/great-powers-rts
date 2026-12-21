export const QUICK_PRESETS = Object.freeze({
  snow: { mapId:'snowtosea',difficulty:'standard',victory:'control',description:'与 5 个电脑阵营争夺河谷，护送海空补给抵达前线。' },
  cai: { mapId: 'caiStrait', difficulty: 'standard', victory: 'control', description: '潮汐海峡 · 收复台岛。控制三座信标并守住 30 秒。' },
  land: { mapId: 'valleyTraining', difficulty: 'recruit', victory: 'quick', description: '灰谷地带 · 新兵难度。跟着六步教学，学会指挥第一支部队。' },
  sea: { mapId: 'confluence', difficulty: 'recruit', victory: 'quick', description: '山海会战 · 新兵难度 · 建造船坞，组织海陆协同' },
  combined: { mapId: 'confluence', difficulty: 'standard', victory: 'control', description: '山海会战 · 山口、港岛与外海 · 据点争夺' },
  control: { mapId: 'strategic', difficulty: 'standard', victory: 'control', description: '战略纵深 · 标准难度 · 争夺据点，累计积分获胜' },
});

// 官网链接仅预选玩法，不在页面加载时发出开局命令。六方实验区保持独立。
export function entryPreset(search, candidate = false) {
  if (candidate) return null;
  const ids = new URLSearchParams(search).getAll('preset');
  return ids.length === 1 && ['land', 'snow', 'cai'].includes(ids[0]) ? ids[0] : 'snow';
}

function setupMenuPanels() {
  const menu = document.querySelector('#start-screen');
  const panels = menu.querySelectorAll('.launch-panel');
  for (const panel of panels) {
    const trigger = menu.querySelector('[data-open-menu="' + panel.id + '"]');
    trigger.addEventListener('click', () => {
      panel.open = true;
      menu.scrollTop = 0;
      panel.querySelector('summary').focus({ preventScroll:true });
    });
    panel.addEventListener('toggle', () => {
      if (panel.open) {
        // 成长奖励也能直接打开自定义战场，兼容不支持 details 分组的旧浏览器。
        for (const other of panels) if (panel !== other) other.open = false;
      } else if (!menu.querySelector('.launch-panel[open]')) {
        trigger.focus({ preventScroll:true });
      }
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || menu.style.display === 'none' || menu.querySelector('.launch-panel[inert]')) return;
    const panel = menu.querySelector('.launch-panel[open]');
    if (!panel || document.querySelector('dialog[open],#modal:not(.hidden)')) return;
    event.preventDefault();
    panel.open = false;
  });
}

export function setupQuickEntry({ onStart, onContinue, candidate = false }) {
  const start = document.querySelector('#quick-start-btn');
  const resume = document.querySelector('#quick-continue-btn');
  const presets = document.querySelector('.quick-presets');
  const description = document.querySelector('#quick-entry-description');
  const buttons = presets.querySelectorAll('[data-quick-preset]');
  let choice = entryPreset(location.search, candidate);
  function select(id) {
    choice = id;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item.dataset.quickPreset === id));
    description.textContent = QUICK_PRESETS[id].description;
  }
  if (candidate) {
    presets.hidden = true;
    description.textContent = '六域会战 · 六方实验战区，每方最多 40 个单位。';
    document.querySelector('[data-open-menu="more-modes"] small').textContent = '任务与沙盘';
    document.querySelector('#quick-campaign-btn').hidden = true;
  } else {
    select(choice);
    for (const button of buttons) button.addEventListener('click', () => select(button.dataset.quickPreset));
  }
  start.addEventListener('click', () => onStart(candidate ? { mapId:'sixfront', difficulty:'standard', victory:'quick' } : QUICK_PRESETS[choice]));
  resume.addEventListener('click', onContinue);
  setupMenuPanels();
  document.querySelector('#quick-online-btn').addEventListener('click', () => document.querySelector('#online-btn').click());
  const menu = document.querySelector('#start-screen');
  document.addEventListener('gp-deploying', event => {
    // 加载模型时锁定部署选项，避免界面已换场、后台仍在载入上一个战场。
    for (const view of menu.querySelectorAll('.launch-view,.launch-panel')) view.inert = !!event.detail;
    if (!event.detail && menu.style.display === 'none') {
      for (const panel of menu.querySelectorAll('.launch-panel[open]')) panel.open = false;
      menu.scrollTop = 0;
    }
    start.disabled = resume.disabled = !!event.detail;
    start.querySelector('span').textContent = event.detail ? '正在准备战场…' : '开始游戏';
  });
  const source = document.querySelector('#deployment-status'), status = document.querySelector('#quick-entry-status');
  new MutationObserver(() => {
    status.hidden = source.hidden;
    status.textContent = source.textContent;
  }).observe(source, { attributes:true, childList:true, characterData:true, subtree:true });
}
