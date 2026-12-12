import { createRhythmSamples } from './procedural-rhythm.js';
import { RELAY, relayScores } from './tidal-relay.js';

// 只在第一次进入高强度段落时生成。即使设备采样率很高，八小节低频节奏的缓存也小于 1.1 MB。
const rhythmBuffers = new WeakMap();
function rhythmBuffer(context) {
  if (!rhythmBuffers.has(context)) {
    const rate = 16000, data = createRhythmSamples(rate);
    const buffer = context.createBuffer(1, data.length, rate);
    buffer.getChannelData(0).set(data);
    rhythmBuffers.set(context, buffer);
  }
  return rhythmBuffers.get(context);
}

// 两套同长度配器用流式媒体播放，避免把数分钟的多轨PCM一次性展开到内存。
export function battleMusicIntensity(game) {
  if(!game?.running||game.paused)return 0;
  const now=game.time,side=0;
  let intensity=0;
  // 潮汐接力的最后一分钟或接近达标时，利用公开计分板渐入铜管和鼓点。
  if (game.relay) {
    const lead = Math.max(...relayScores(game));
    const finale = Math.max(0, 1 - (RELAY.duration - now) / 60, 1 - (RELAY.goal - lead) / 26);
    intensity = Math.min(1, finale) * .86;
  }
  for(const unit of game.units){
    if(unit.owner!==side||unit.hp<=0||unit.embarkedIn)continue;
    const age=now-Math.max(unit.lastDamageAt??-100,unit.lastFireAt??-100);
    intensity+=Math.max(0,1-age/8)*.26;
    if(intensity>=1)return 1;
  }
  for(const shot of game.projectiles||[]){
    if(shot.owner===side||shot.targetOwner===side)intensity+=.085;
    if(intensity>=1)return 1;
  }
  return intensity;
}
export class AdaptiveBattleMusic {
  constructor(context,bus,urls,mediaFactory=url=>new Audio(url)) {
    this.context=context;this.bus=bus;this.mix=0;this.lastSync=-Infinity;this.ended=false;
    this.layers=urls.map(url=>{
      const audio=mediaFactory(url);audio.loop=true;audio.preload='none';
      const source=context.createMediaElementSource(audio),gain=context.createGain();gain.gain.value=0;
      source.connect(gain);gain.connect(bus);return{audio,source,gain,ready:false};
    });
  }
  async play(){
    const pending = this.layers.map(async layer => {
      await layer.audio.play();
      if (this.ended) return false;
      const playing = this.layers.find(other => other.ready);
      // 新到的配器先追上已播放的轨道。即使载入期间切换了状态，也不能把主旋律拉回开头。
      if (playing && Math.abs(playing.audio.currentTime - layer.audio.currentTime) > .045) {
        try { layer.audio.currentTime = playing.audio.currentTime; } catch { /* 下次校时重试。 */ }
        this.lastSync = this.context.currentTime;
      }
      layer.ready = true;
      this.update(this.mix);
      return true;
    });
    try{await Promise.any(pending);}catch{return false;}
    if(this.ended){this.stop();return false;}
    this.update(0);return true;
  }
  update(target){
    if(this.ended)return;
    const previous=this.mix;
    const now=this.context.currentTime;target=Math.max(0,Math.min(1,Number.isFinite(target)?target:0));
    this.mix=target;
    const [calm,battle]=this.layers;
    const calmReady = calm.ready && !(calm.audio.readyState < 3);
    const battleReady = battle.ready && !(battle.audio.readyState < 3);
    if (!calmReady && !battleReady) { this.stopRhythm(); return; }
    if (!calmReady) target = 1;
    if (!battleReady) target = 0;
    // 线性互补避免两套相关配器在中点叠加抬升音量，变化用增益节点平滑。
    const transition=target >= previous ? .65 : 2.8;
    calm.gain.gain.setTargetAtTime(1-target,now,transition);battle.gain.gain.setTargetAtTime(target,now,transition);

    if(now-this.lastSync>2&&calmReady&&battleReady){
      this.lastSync=now;
      // 其中一轨刚从缓冲中恢复时，只校正当前较轻的一轨，避免主旋律跳动。
      const leader = target > .5 ? battle.audio : calm.audio;
      const follower = target > .5 ? calm.audio : battle.audio;
      if (Math.abs(leader.currentTime - follower.currentTime) > .045) {
        try { follower.currentTime = leader.currentTime; } catch { /* 尚不能跳转，等待下一次校时。 */ }
      }
    }
    // 回退到单条交战配器时也只根据真实强度进入鼓点。
    this.updateRhythm(this.mix, target > .5 ? battle.audio : calm.audio);
  }
  updateRhythm(mix, clock) {
    const context = this.context, now = context.currentTime;
    const intensity = Math.max(0, (mix - .48) / .52);
    if (!context.createBuffer || !Number.isFinite(clock.currentTime)) return;
    if (this.rhythm) {
      const { start, duration } = this.rhythm;
      const offset = (now - start - clock.currentTime) % duration;
      // 网络缓冲、跳转和切到后台都可能造成节拍漂移，等两轨的音频时钟恢复后重新对拍。
      if (Math.abs(offset - Math.round(offset / duration) * duration) > .09) this.stopRhythm();
    }
    if (intensity > 0 && !this.rhythm) {
      const buffer = rhythmBuffer(context);
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(this.bus);
      const offset = clock.currentTime % buffer.duration;
      source.start(now, offset);
      this.rhythm = { source, gain, duration: buffer.duration, start: now - offset };
    }
    this.rhythm?.gain.gain.setTargetAtTime(.105 * intensity ** 1.4, now, intensity > .65 ? .72 : 1.8);
  }

  stopRhythm() {
    if (!this.rhythm) return;
    this.rhythm.source.stop();
    this.rhythm.source.disconnect();
    this.rhythm.gain.disconnect();
    this.rhythm = null;
  }

  stop() {
    this.ended = true;
    this.stopRhythm();
    for (const { audio } of this.layers) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
  }
  disconnect(){for(const {source,gain}of this.layers){source.disconnect();gain.disconnect();}}
}
