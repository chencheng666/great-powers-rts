import { isDesktop, desktopInvoke } from './desktop.js';
import { isUtools, openUtoolsLink } from './utools-runtime.js';
import { FACTIONS, MAPS, VICTORY_MODES } from './data.js';
import { COOP_PROTOCOL } from './cooperative.js';
import { nickname, roomCode, PROTOCOL_VERSION, SIX_PROTOCOL_VERSION, COMBINED_MAP_CAPABILITY } from './network-protocol.js';
const key='great-powers-player-name-v1';
const candidatePath=()=>/^\/candidate(?:\/|$)/.test(location.pathname);
export class OnlineClient {
  constructor({refreshIcons,prepare,onBattle,onSnapshot,onNotice,onStatus,onInterrupted,onAck,onIdentity,config}) {
    Object.assign(this,{refreshIcons,prepare,onBattle,onSnapshot,onNotice,onStatus,onInterrupted,onAck,onIdentity,config});
    this.prefix=candidatePath()?'/candidate':'';this.expectedProtocol=this.prefix?SIX_PROTOCOL_VERSION:PROTOCOL_VERSION;
    this.dialog=document.querySelector('#online-dialog');this.nameDialog=document.querySelector('#nickname-dialog');this.seq=0;this.retries=0;
    this.dialog.addEventListener('click',e=>{const action=e.target.closest('[data-online]')?.dataset.online;if(action!=='join')this.action(action,e.target.closest('[data-online]'));});
    this.dialog.querySelector('.join-room').addEventListener('submit',e=>{e.preventDefault();this.action('join');});
    this.dialog.querySelector('#join-code').addEventListener('input',()=>this.showError(''));
    this.dialog.addEventListener('change',e=>{if(e.target.id==='online-faction')this.send({type:'faction',faction:e.target.value});});
    this.nameDialog.querySelector('form').addEventListener('submit',e=>{e.preventDefault();this.saveName();});
    this.nameDialog.addEventListener('cancel',()=>{this.pendingOnline=false;});
    this.nameDialog.querySelector('[data-name-cancel]')?.addEventListener('click',()=>{this.pendingOnline=false;this.nameDialog.close();});
    document.querySelector('#online-btn').addEventListener('click',()=>this.open());
    document.querySelector('#player-name-btn').addEventListener('click',()=>this.editName());
    let name='';try{name=localStorage.getItem(key)||'';}catch{}
    this.name=name;this.renderName();
    if(name && ['http:','https:'].includes(location.protocol) && !isDesktop() && !isUtools())fetch(this.prefix+'/api/session').then(r=>r.ok?r.json():null).then(data=>{if(data?.user&&data.room?.code){this.coopAvailable=data.coopAvailable===true;this.user=data.user;this.room=data.room;this.connect().catch(()=>{});}}).catch(()=>{});
  }
  renderName(){document.querySelector('#player-name').textContent=this.name||'指挥官';this.onIdentity?.(this.name);}
  editName(){this.nameDialog.querySelector('input').value=this.name||'';this.nameDialog.querySelector('[role=alert]').textContent='';if(!this.nameDialog.open)this.nameDialog.showModal();}
  async saveName(){
    try{
      const name=nickname(this.nameDialog.querySelector('input').value);
      const resume = !!(this.room || this.dialog.open);
      if(this.user){await this.session(name);this.resetConnection('昵称已更新');}
      this.name=name;try{localStorage.setItem(key,name);}catch{}this.renderName();this.nameDialog.close();
      if(this.pendingOnline){const mode=this.pendingOnline;this.pendingOnline=false;await this.open(mode);}
      else if(resume)await this.connect();
    }catch(e){this.nameDialog.querySelector('[role=alert]').textContent=e.message;}
  }
  async session(name=this.name){
    if(!['http:','https:'].includes(location.protocol))throw new Error('离线文件不能直接联机，请打开在线试玩地址或局域网服务地址');
    let response;
    try{response=await fetch(this.prefix+'/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name}),signal:AbortSignal.timeout(10000)});}
    catch{throw new Error('连接对战服务超时或网络不可达，单机作战仍可使用');}
    const data=await response.json().catch(()=>null);
    if(!response.ok)throw new Error(data?.error||'对战服务暂不可用，单机作战仍可使用');
    if(!data?.user?.id)throw new Error('此地址没有可用的对战服务，请打开在线试玩或局域网服务地址');
    this.coopAvailable=data.coopAvailable===true;this.user=data.user;return data;
  }
  async open(mode){
    if (isUtools()) { try { await openUtoolsLink('online'); } catch (error) { this.onNotice(error.message, true); } return; }
    if (isDesktop()) { await this.openDesktop(); return; }
    if(!this.name){this.pendingOnline=mode==='coop'?'coop':true;this.editName();return;}
    this.dialog.showModal();this.showError('');this.render();this.dialog.querySelector('#online-status').textContent='正在连接战区…';
    try{const prefix=(candidatePath()||(mode!=='coop'&&this.config().mapId==='sixfront'))?'/candidate':'';if(prefix!==this.prefix){if(this.room)throw new Error('切换战区前请先退出当前房间');this.resetConnection('切换战区');this.prefix=prefix;this.expectedProtocol=prefix?SIX_PROTOCOL_VERSION:PROTOCOL_VERSION;}this.candidateControls();await this.session();await this.connect();this.render();}catch(e){if(e.name!=='AbortError')this.showError(e.message);this.render();}
  }
  async openDesktop(){
    if(this.desktopOpening)return;
    this.desktopOpening=true;
    let dialog=document.querySelector('#desktop-online-dialog');
    if(!dialog){
      dialog=document.createElement('dialog');dialog.id='desktop-online-dialog';dialog.className='online-dialog';
      dialog.setAttribute('aria-labelledby','desktop-online-title');
      dialog.innerHTML='<h2 id="desktop-online-title">联网对战</h2><p role="status"></p><p role="alert" class="online-error"></p><footer><button class="secondary-btn" data-desktop-retry>重试连接</button><button class="secondary-btn" data-desktop-return>返回单机</button></footer>';
      document.body.append(dialog);
      dialog.querySelector('[data-desktop-retry]').addEventListener('click',()=>this.openDesktop());
      dialog.querySelector('[data-desktop-return]').addEventListener('click',()=>dialog.close());
    }
    const retry=dialog.querySelector('[data-desktop-retry]');retry.disabled=true;
    dialog.querySelector('[role=status]').textContent='正在加载独立联网窗口，最长等待20秒…';
    dialog.querySelector('[role=alert]').textContent='';if(!dialog.open)dialog.showModal();
    try{await desktopInvoke('desktop_online');dialog.close();}
    catch(e){dialog.querySelector('[role=status]').textContent='联网窗口未能打开';dialog.querySelector('[role=alert]').textContent=String(e);}
    finally{this.desktopOpening=false;retry.disabled=false;}
  }
  clearRetry(){
    clearTimeout(this.retryTimer);
    this.retryTimer=null;
  }
  resetConnection(reason){
    this.clearRetry();
    this.retries=0;
    this.outage=false;
    this.disconnectStatus='';
    const previous=this.socket;
    // 已排队的旧窗口消息和 close 事件不得改写新战区状态。
    this.socket=null;
    this.connecting=null;
    previous?.close(1000,reason);
  }
  connect(){
    this.clearRetry();
    if(this.connecting)return this.connecting;
    if(this.socket?.readyState===WebSocket.OPEN)return Promise.resolve();
    this.disconnectStatus='';
    const attempt=new Promise((resolve,reject)=>{
      const ws=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}${this.prefix||''}/battle-socket`, !this.prefix&&this.coopAvailable?COOP_PROTOCOL:COMBINED_MAP_CAPABILITY);
      this.socket=ws;
      let welcomed=false,protocolError='';
      const fail=message=>{clearTimeout(timeout);reject(new Error(message));};
      const timeout=setTimeout(()=>{fail('连接超时，请重新连接');ws.close();},10000);
      ws.onopen=()=>{
        if(this.socket!==ws)return;
        this.seq=0;this.onStatus('正在确认战区身份');
      };
      ws.onerror=()=>{if(this.socket===ws)fail('无法连接对战服务，请检查网络或重新连接');};
      ws.onmessage=async e=>{
        if(this.socket!==ws)return;
        const m=JSON.parse(e.data);
        if(m.type==='hello'){
          if(m.protocol!==(this.expectedProtocol??PROTOCOL_VERSION)){protocolError='游戏与服务版本不一致，请刷新网页或更新桌面版';fail(protocolError);ws.close();return;}
          this.coopAvailable=m.coopAvailable===true;welcomed=true;clearTimeout(timeout);this.user=m.user;this.room=m.room;this.retries=0;this.outage=false;
          if(this.inBattle&&!m.room){this.inBattle=false;this.onInterrupted?.();}this.render();this.onStatus('已连接');resolve();
        }
        else if(m.type==='room'){this.room=m.room;this.render();}
        else if(m.type==='battle'){this.room=m.room;this.latest=m;this.spectating=!!m.spectator;this.inBattle=true;this.dialog.close();await this.onBattle(m);}
        else if(m.type==='snapshot'){this.room=m.room;this.latest=m;this.onSnapshot(m);this.onStatus(m.config?.coop?(m.view.paused?'等待队友重连':'双人合作'):(m.view.paused?'等待对手重连':'联网对战'));}
        else if(m.type==='error'){this.showError(m.message);this.onNotice(m.message,true);}
        else if(m.type==='ack'){if(!m.ok)this.onNotice('指令未执行，请检查条件或重新选择目标',true);else this.onAck?.(m.action);}
      };
      ws.onclose=e=>{
        clearTimeout(timeout);
        if(this.socket!==ws){
          reject(new DOMException('原连接已替换','AbortError'));
          return;
        }
        this.socket=null;
        const takenOver=e.reason==='会话已在另一窗口打开';
        if(takenOver || protocolError || e.code===1008){
          const message=takenOver?'会话已在另一窗口打开':protocolError||e.reason||'对战服务拒绝了本次连接';
          this.clearRetry();
          this.disconnectStatus=message;
          if(takenOver){this.room=null;this.latest=null;this.inBattle=false;this.spectating=false;}
          this.showError(message);this.onNotice(message,true);this.onStatus(message);
          if(!welcomed)reject(new Error(message));
        }else{
          if(!welcomed)reject(new Error('对战连接已关闭，请重新连接'));
          const canRetry=this.room&&this.retries<7;
          this.disconnectStatus=canRetry?'连接中断，正在重连…':'连接已中断，可手动重连';
          // 每次实际断线只报一次，收到服务端欢迎后才开始计下一次。
          this.onStatus(this.disconnectStatus,this.outage?undefined:'socket-disconnected');
          this.outage=true;
          if(canRetry){
            const delay=Math.min(10000,1000*2**this.retries++);
            this.retryTimer=setTimeout(()=>{
              this.retryTimer=null;
              if(this.room&&!this.socket)this.connect().catch(()=>{});
            },delay);
          }
        }
        this.render();
      };
    });
    const pending=attempt.finally(()=>{if(this.connecting===pending)this.connecting=null;});
    this.connecting=pending;return pending;
  }

  send(message){if(this.socket?.readyState!==WebSocket.OPEN){this.onNotice('连接尚未恢复，请稍候',true);return false;}if(message.type==='command')message.seq=++this.seq;this.socket.send(JSON.stringify(message));return true;}
  showError(message){this.dialog.querySelector('#online-error').textContent=message;}
  candidateControls(){
    this.dialog.querySelector('h2').textContent=this.prefix?'六方自由对战 · 实验候选版':'双人对战';
    let box=this.dialog.querySelector('#candidate-controls');if(!box){box=document.createElement('div');box.id='candidate-controls';box.innerHTML='<p class="report-note">六方自由对战 · 实验模式 · 每席最多40单位（含排队与生产中）· 同时开放一场战局。密集交战可能低帧率。</p><label><input type="checkbox" id="allow-spectators"> 允许跟随席位迷雾观战（不含经济与指令）</label><label>观战席位 <select id="observe-follow">'+Array.from({length:6},(_,i)=>`<option value="${i}">${i+1}号席位</option>`).join('')+'</select></label><button data-online="observe">按房间码观战</button>';this.dialog.querySelector('#online-setup').append(box);}box.hidden=!this.prefix;
  }
  async action(action,button){
    if(!action)return;
    try{
      if(action==='set-ai'||action==='remove-ai'){const seat=Number(button?.dataset.seat);this.send({type:'set-ai',seat,faction:this.aiFactions?.[seat]||this.room?.members[seat]?.faction||'china',remove:action==='remove-ai'});return;}
      if(action==='observe'){if(this.socket?.readyState!==WebSocket.OPEN){await this.session();await this.connect();}this.send({type:'observe',code:roomCode(this.dialog.querySelector('#join-code').value),follow:Number(this.dialog.querySelector('#observe-follow').value)});return;}
      if(action==='close'){this.dialog.close();return;}
      this.showError('');
      if(action==='connect'){await this.session();await this.connect();this.render();return;}
      if(action==='create'||action==='join'||action==='cooperate'){
        const code=action==='join'?roomCode(this.dialog.querySelector('#join-code').value):null;
        if(this.socket?.readyState!==WebSocket.OPEN||this.connecting){await this.session();await this.connect();}
        if(this.room?.code)throw new Error('你已在房间中，请先退出当前房间');
        if(action==='cooperate'){
          if(this.prefix||!this.coopAvailable)throw Error('当前服务尚未开放双人战役');
          this.send({type:'create',mapId:'confluence',faction:this.config().faction,coop:true,victoryMode:'control',nuclearEnabled:false});
        }else if(action==='create')this.send({type:'create',...this.config(),allowSpectators:!!this.dialog.querySelector('#allow-spectators')?.checked});
        else{this.dialog.querySelector('#join-code').value=code;this.send({type:'join',code,faction:this.config().faction});}
      }
      else if(action==='ready'){
        const me=this.room.members.find(m=>m?.id===this.user.id);
        if(!me.ready){this.dialog.querySelector('#online-status').textContent='正在载入战场素材…';await this.prepare();}
        const consent=!!this.dialog.querySelector('#nuclear-consent')?.checked;
        if(!me.ready&&this.room.config.nuclearEnabled&&!consent)throw new Error('请先勾选核威慑规则确认，再准备作战');
        this.send({type:'ready',ready:!me.ready,nuclearConsent:consent});
      }else if(action==='start')this.send({type:'start'});
      else if(action==='leave'){this.leave();this.render();}
    }catch(e){if(e.name!=='AbortError')this.showError(e.message);}
  }
  leave(){
    this.clearRetry();
    if(this.socket?.readyState===WebSocket.OPEN&&!this.connecting)this.send({type:'leave'});
    else this.resetConnection('退出当前房间');
    this.inBattle=false;this.room=null;
  }
  render(){
    const connected=this.socket?.readyState===WebSocket.OPEN,r=this.room,hasRoom=!!r?.code;
    this.dialog.querySelector('#online-status').textContent=connected?'战区已连接 · 游客非排位':this.disconnectStatus||'尚未连接战区';
    this.dialog.querySelector('#online-welcome').textContent=this.user?`${this.user.name} #${this.user.id.slice(0,6)} · ${this.user.wins} 胜 ${this.user.losses} 负 ${this.user.draws} 平`:'指挥官待命';
    this.dialog.querySelector('#online-setup').hidden=hasRoom;this.dialog.querySelector('#online-room').hidden=!hasRoom;
    this.dialog.querySelectorAll('[data-online=create],[data-online=join]').forEach(b=>b.disabled=!connected);
    const coopButton=this.dialog.querySelector('[data-online=cooperate]');
    if(coopButton){coopButton.hidden=!!this.prefix||!this.coopAvailable;coopButton.disabled=!connected;}
    if(!this.prefix){
      const title=this.dialog.querySelector('h2');
      if(title)title.textContent=hasRoom?(r.config.coop?'双人战役':'双人对战'):(this.coopAvailable?'双人对战与合作':'双人对战');
    }
    if(!hasRoom)return;
    this.dialog.querySelector('#room-code').textContent=r.code;
    this.dialog.querySelector('#room-map').textContent=`${MAPS[r.config.mapId].name} · ${VICTORY_MODES[r.config.victoryMode].name}${r.config.nuclearEnabled?' · 核威慑已启用（双方须确认）':' · 常规规则'}${this.prefix?' · 实验模式 · 每席上限40（含排队/生产中）':''}`;
    if(r.config.coop)this.dialog.querySelector('#room-map').textContent='山海守望 · 双人合作，使用房主阵营。共同指挥同一支军队，对抗电脑，不计排位。';
    let consent=this.dialog.querySelector('#nuclear-consent-row');
    if(!consent){consent=document.createElement('label');consent.id='nuclear-consent-row';consent.className='nuclear-consent';consent.innerHTML='<input id="nuclear-consent" type="checkbox"> 我确认启用核威慑：8秒准备、20秒落区预警，敌我区域伤害，每方仅一次；可反导拦截与疏散。';this.dialog.querySelector('#online-room').append(consent);}
    if(this.consentRoom!==r.code){this.dialog.querySelector('#nuclear-consent').checked=false;this.consentRoom=r.code;}consent.hidden=!r.config.nuclearEnabled;
    const me=r.members.find(m=>m?.id===this.user.id),host=me&&r.host===r.members.indexOf(me);
    const list=this.dialog.querySelector('#room-members');list.replaceChildren();
    r.members.forEach((m,i)=>{const row=document.createElement('div');row.className='room-member';const name=document.createElement('strong');name.textContent=m?`${m.name} #${m.id.slice(0,6)}`:'等待指挥官加入';const status=document.createElement('span');status.textContent=m?`${FACTIONS[m.faction].name} · ${m.controlType==='ai'?'电脑 · ':''}${m.eliminated?'已淘汰':m.connected?m.ready?'已准备':'待准备':'已掉线'}${r.host===i?' · 房主':''}`:'空闲席位';row.append(name,status);if(this.prefix&&host&&r.status==='waiting'&&(!m||m.controlType==='ai')){const select=document.createElement('select');select.setAttribute('aria-label',`${i+1}号电脑阵营`);for(const[id,f]of Object.entries(FACTIONS)){const o=document.createElement('option');o.value=id;o.textContent=f.name;select.append(o);}select.value=this.aiFactions?.[i]||m?.faction||'china';select.addEventListener('change',()=>{this.aiFactions??={};this.aiFactions[i]=select.value});const bot=document.createElement('button');bot.textContent=m?'移除电脑':'加入电脑';bot.dataset.online=m?'remove-ai':'set-ai';bot.dataset.seat=i;row.append(select,bot);}list.append(row);});
    const f=this.dialog.querySelector('#online-faction');
    if(!f.options.length)f.innerHTML=Object.entries(FACTIONS).map(([id,d])=>`<option value="${id}">${d.name}</option>`).join('');f.value=me?.faction||Object.keys(FACTIONS)[0];
    const ready=this.dialog.querySelector('[data-online=ready]');ready.textContent=me?.ready?'取消准备':'准备作战';ready.disabled=!me||!connected||r.status!=='waiting';f.disabled=!me||r.status!=='waiting'||!!r.config.coop&&!host;
    this.dialog.querySelector('[data-online=start]').disabled=!connected||r.host!==r.members.indexOf(me)||!r.members.every(m=>m?.ready&&m.connected)||r.status!=='waiting';
  }
}
