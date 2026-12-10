import { resourceDetail } from './client-diagnostics.js';

const sources = [
  { format: 'h264', type: 'video/mp4; codecs="avc1.64001f"', url: new URL('../assets/videos/battle-montage-20261026.mp4', import.meta.url).href },
  { format: 'vp8', type: 'video/webm; codecs="vp8"', url: new URL('../assets/videos/battle-montage-vp8.webm', import.meta.url).href }
];
const poster = new URL('../assets/videos/battle-montage-poster-20261026.jpg', import.meta.url).href;

export function setupMenuVideo(environment = globalThis, reportPlaybackError = () => {}, reportState = () => {}) {
  const { document, navigator, innerWidth } = environment;
  const video = document.querySelector('#menu-background-video'), button = document.querySelector('#menu-video-toggle'), menu = document.querySelector('#start-screen');
  const reduced = environment.matchMedia('(prefers-reduced-motion: reduce)');
  const supported = sources.filter(source => !video.canPlayType || !!video.canPlayType(source.type));
  let deploying = false, generation = 0, index = 0;
  let stopped = environment.matchMedia('(pointer: coarse)').matches || innerWidth <= 700 || reduced.matches || !!navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || '');
  video.poster = poster;
  video.muted = true;

  function release() {
    if (!video.hasAttribute('src')) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  function nextSource() {
    ++generation;
    index++;
    if(index>=supported.length)reportState('videoFallback');
    video.dataset.backgroundState = 'switching';
    release();
    sync();
  }

  function sync() {
    const source = supported[index];
    const active = !!source && !stopped;
    button.disabled = !supported.length;
    button.textContent = !supported.length ? '当前设备使用静态背景' : !source ? '重试实机背景' : stopped ? '播放实机背景' : '暂停实机背景';
    button.setAttribute('aria-pressed', String(active));
    if (deploying || !source) {
      ++generation;
      video.dataset.backgroundState = deploying ? 'suspended' : 'unavailable';
      release();
      return;
    }
    if (stopped || document.hidden || menu.style.display === 'none') {
      ++generation;
      video.dataset.backgroundState = 'paused';
      video.pause();
      return;
    }
    if (video.dataset.backgroundState === 'playing') return;
    const current = ++generation;
    video.dataset.backgroundState = 'playing';
    video.dataset.backgroundFormat = source.format;
    if (video.getAttribute('src') !== source.url) video.src = source.url;

    // 显隐或部署产生的旧播放请求由代数淘汰；同一资源的真实故障仍按编码分别记入日志。
    const rejected = error => {
      if (current !== generation) return;
      if (error?.name === 'NotSupportedError' || [2, 3, 4].includes(video.error?.code)) {
        const detail = video.error?.code ? resourceDetail(video, environment) : null;
        reportPlaybackError(detail || `MenuVideoError codec:${source.format} code:play-unsupported`);
        nextSource();
      } else {
        if (error?.name !== 'NotAllowedError') {
          const reason = error?.name === 'AbortError' ? 'play-aborted' : 'play-failed';
          reportPlaybackError(`MenuVideoError codec:${source.format} code:${reason}`);
        }
        stopped = true;
        sync();
      }
    };
    try { Promise.resolve(video.play()).catch(rejected); } catch (error) { rejected(error); }
  }

  video.addEventListener('playing',()=>{if(index>0)reportState('videoRecovered')});
  button.addEventListener('click', () => {
    if (index >= supported.length) { index = 0; stopped = false; }
    else stopped = !stopped;
    sync();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) stopped = true; sync(); });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('gp-deploying', event => { deploying = !!event.detail; sync(); });
  new environment.MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['style'] });
  video.addEventListener('error', () => {
    if (deploying || !video.hasAttribute('src') || ![2, 3, 4].includes(video.error?.code)) return;
    nextSource();
  });
  sync();
}
