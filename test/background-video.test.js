import test from 'node:test';
import assert from 'node:assert/strict';
import { setupMenuVideo } from '../src/background-video.js';
class Target {
  handlers={};dataset={};attrs={};style={};
  addEventListener(type,fn){(this.handlers[type]||=[]).push(fn)}
  emit(type,detail){for(const fn of this.handlers[type]||[])fn({type,detail})}
  setAttribute(key,value){this.attrs[key]=value}getAttribute(key){return this.attrs[key]??null}hasAttribute(key){return key in this.attrs}removeAttribute(key){delete this.attrs[key]}
}
const settle=()=>new Promise(r=>setImmediate(r));
function fixture(canPlayType){
  const video=new Target(),button=new Target(),menu=new Target(),document=new Target(),promises=[];
  video.canPlayType = canPlayType;
  const reports = [];
  Object.defineProperty(video,'src',{get:()=>video.attrs.src,set:v=>video.attrs.src=v});
  video.pause=()=>{};video.load=()=>{};video.play=()=>new Promise((resolve,reject)=>promises.push({resolve,reject}));
  document.querySelector=s=>({'#menu-background-video':video,'#menu-video-toggle':button,'#start-screen':menu}[s]);
  const environment={document,navigator:{},innerWidth:1200,matchMedia:()=>Object.assign(new Target(),{matches:false}),MutationObserver:class{observe(){}}};
  setupMenuVideo(environment, detail => reports.push(detail));return {video,button,menu,document,promises,reports};
}

test('开局释放视频请求后，旧play的取消不能误停返场背景或产生未处理异常',async()=>{
  const f=fixture();await settle();assert.equal(f.promises.length,1);
  f.document.emit('gp-deploying',true);assert.equal(f.video.getAttribute('src'),null);
  f.document.emit('gp-deploying',false);await settle();assert.equal(f.promises.length,2);
  f.promises[0].reject(new DOMException('正常取消','AbortError'));await settle();
  assert.equal(f.button.textContent,'暂停实机背景');assert.equal(f.button.attrs['aria-pressed'],'true');
  f.promises[1].resolve();
});

test('首选格式解码失败自动播放兼容格式，两种格式都失败才回到海报并提供重试',async()=>{
  const f=fixture();await settle();
  f.video.error={code:1};f.video.emit('error');assert.equal(f.video.dataset.backgroundFormat,'h264');
  f.video.error={code:3};f.video.emit('error');assert.equal(f.video.dataset.backgroundFormat,'vp8');assert.match(f.video.getAttribute('src'),/\.webm$/);
  f.video.error={code:4};f.video.emit('error');assert.equal(f.button.textContent,'重试实机背景');assert.ok(f.video.poster);assert.notEqual(f.button.disabled,true);
  f.button.emit('click');await settle();assert.match(f.video.getAttribute('src'),/\.mp4$/);assert.equal(f.button.textContent,'暂停实机背景');
  f.promises.forEach(p=>p.resolve());
});

test('缺少 H.264 解码器时直接播放 VP8；两种格式均不支持的设备保留静态海报',async()=>{
  const vp8 = fixture(type => type.includes('vp8') ? 'probably' : '');
  await settle();
  assert.equal(vp8.video.dataset.backgroundFormat, 'vp8');
  assert.equal(vp8.promises.length, 1);
  assert.deepEqual(vp8.reports, []);
  vp8.promises[0].resolve();
  const unsupported = fixture(() => '');
  assert.ok(unsupported.video.poster);
  assert.equal(unsupported.promises.length, 0);
  assert.equal(unsupported.button.disabled, true);
});

test('可见状态重复通知不会重复发起播放，真正的拒播保留定向诊断；手势策略允许再次点击',async()=>{
  const f = fixture();
  f.document.emit('visibilitychange');
  assert.equal(f.promises.length, 1);
  f.promises[0].reject(new DOMException('格式不受支持','NotSupportedError')); await settle();
  assert.equal(f.video.dataset.backgroundFormat, 'vp8');
  assert.deepEqual(f.reports, ['MenuVideoError codec:h264 code:play-unsupported']);
  f.promises[1].reject(new DOMException('需要点击','NotAllowedError')); await settle();
  assert.equal(f.button.textContent, '播放实机背景');
  f.button.emit('click');
  f.promises[2].reject(new DOMException('外部取消','AbortError')); await settle();
  assert.equal(f.reports.at(-1), 'MenuVideoError codec:vp8 code:play-aborted');
});
