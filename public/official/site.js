// 包清单不可用时，链接仍指向同版本的离线文件。
fetch('/downloads/manifest.json',{cache:'no-store',signal:AbortSignal.timeout(7000)})
  .then(r=>{if(!r.ok)throw Error();return r.json()}).then(m=>{
  const tag='v'+m.version, file=m.files?.find(f=>f.name===m.offlineFile);
  const packageBase = 'packages/Great-Powers-RTS-' + tag;
  const matchesRelease = file?.name === packageBase + '.zip'
    || /^[0-9a-z-]{1,64}$/.test(m.webBuild || '') && file?.name === packageBase + '-' + m.webBuild + '.zip';
  if(m.releaseTag!==tag||!/^v\d+\.\d+\.\d+$/.test(tag)||!file||!matchesRelease||!Number.isSafeInteger(file.size)||file.size<=0||!/^[a-f0-9]{64}$/.test(file.sha256))return;
  for(const a of document.querySelectorAll('[data-latest-offline]')){a.href='/api/download?file='+encodeURIComponent(file.name);a.title=`下载 ${m.version} 离线包，约 ${Math.ceil(file.size/1048576)} MB`;}
  for(const a of document.querySelectorAll('[data-latest-release]'))a.href='https://github.com/chencheng666/great-powers-rts/releases/tag/'+tag;
}).catch(()=>{});

// 每次只让当前帧进入无障碍树，也让窄屏用户在原处切换实机图。
const shots = document.querySelectorAll('[data-shot]');
for (const choice of shots) choice.addEventListener('click',()=>{
  for (const item of shots) item.setAttribute('aria-pressed', String(item === choice));
  for (const frame of document.querySelectorAll('[data-picture]')) {
    frame.hidden = frame.dataset.picture !== choice.dataset.shot;
    if (!frame.hidden) document.querySelector('#frames figcaption').textContent = frame.getAttribute('aria-label');
  }
});
const reveal = () => {
  const links = { '#doctrine':'latest', '#recon':'latest', '#platforms':'community', '#impact-stage':'show-lab', '#support-author':'support-author', '#show-lab':'show-lab' };
  const destination = document.getElementById(links[location.hash]);
  if (!destination) return;
  const fold = destination.closest('details');
  if (fold) fold.open = true;
  (fold || destination).scrollIntoView({block:'center'});
};
reveal();
window.addEventListener('hashchange',reveal);
if (!document.querySelector('#support-author')) document.querySelector('.coffee').hidden=true;
