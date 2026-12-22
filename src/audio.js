import { ShipSounds } from './ship-sounds.js';
import { acousticPosition } from './battle-sound.js';
import { SnowAmbience } from './snow-ambience.js';
import { AdaptiveBattleMusic, battleMusicIntensity } from './adaptive-music.js';
import { SoundEffects } from './sound-effects.js';
import { MovementSounds, soundPosition } from './battle-sound.js';
import { COMMAND_LINES, normalizeAudioSettings, speechOptions, VOICE_COOLDOWN, VOICE_LINES, VOICE_PRIORITY, voiceFile } from './audio-data.js';
import { NuclearAlarm, nuclearAlarmAudible, terminalNuclearWarning } from './nuclear-alarm.js';

const assets = import.meta.glob(['../assets/audio/*.m4a','!../assets/audio/frontline-sequence.m4a'], { eager: true, query: '?url', import: 'default' });
const portableVoices = import.meta.glob('../assets/audio/portable/*.wav', { eager: true, query: '?url', import: 'default' });
const musicFiles = new Set(['internationale.m4a', 'iron-tide.m4a', 'east-wind.m4a', 'war-theme.m4a', 'final-battle.m4a','mountain-sea-calm.m4a','mountain-sea-battle.m4a']);
const SETTINGS_KEY = 'great-powers-audio-v1';

export class GameAudio {
  constructor() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch { saved = {}; }
    this.settings = normalizeAudioSettings(saved || {});
    this.context = null; this.buffers = new Map(); this.pending = new Map();
    this.active = false; this.paused = false; this.hidden = false; this.scene = null; this.session = 0; this.music = null; this.musicRequest = 0;
    this.voiceQueue = []; this.currentVoice = null; this.cooldowns = new Map(); this.variants = new Map(); this.lastSpeech = 0;
    this.celebrationNodes = new Set();
    this.movement = new MovementSounds(); this.movementTime = 0; this.listener = null;
    this.nuclearWarning = false; this.nuclearAlarm = null;
  }

  async unlock() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      this.context = new Context();
      const ctx = this.context;
      this.master = ctx.createGain(); this.musicBus = ctx.createGain(); this.voiceBus = ctx.createGain(); this.effectsBus = ctx.createGain();
      this.compressor = ctx.createDynamicsCompressor(); this.compressor.threshold.value = -12; this.compressor.ratio.value = 4; this.compressor.attack.value = .01; this.compressor.release.value = .15;
      this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024;
      this.master.connect(this.compressor); this.compressor.connect(this.analyser); this.analyser.connect(ctx.destination);
      this.musicBus.connect(this.master); this.effectsBus.connect(this.master); this.voiceBus.connect(this.master);
      this.nuclearAlarm = new NuclearAlarm(ctx, this.effectsBus);
      this.soundEffects = new SoundEffects(ctx, this.effectsBus);
      this.shipSounds = new ShipSounds(ctx, this.effectsBus, () => this.soundEffects.loopBuffer('ship'));
      this.snowAmbience = new SnowAmbience(ctx,this.effectsBus);
      this.radioFilter = ctx.createBiquadFilter(); this.radioFilter.type = 'lowpass'; this.radioFilter.frequency.value = 4700; this.radioFilter.connect(this.voiceBus);
      this.applySettings();
    }
    try { await this.context.resume(); return this.context.state === 'running'; } catch { return false; }
  }

  async buffer(file) {
    if (this.buffers.has(file)) return this.buffers.get(file);
    if (!this.pending.has(file)) {
      const url = assets[`../assets/audio/${file}`] || portableVoices[`../assets/audio/${file}`];
      if (!url) throw new Error(`缺少音频素材：${file}`);
      this.pending.set(file, fetch(url).then(response => { if (!response.ok) throw new Error('音频载入失败'); return response.arrayBuffer(); }).then(bytes => this.context.decodeAudioData(bytes)).then(buffer => { this.buffers.set(file, buffer); return buffer; }).finally(() => this.pending.delete(file)));
    }
    return this.pending.get(file);
  }

  async startBattle() {
    this.stopBattle(); this.active = true; this.hidden = document.hidden; this.scene = 'battle'; const session = this.session;
    if (!await this.unlock()) return false;
    if (!this.active || session !== this.session) return null;
    this.say('welcome');
    for (const file of Object.keys(assets).map(path => path.split('/').at(-1)).filter(name => !musicFiles.has(name))) this.buffer(file).catch(() => {});
    return this.startMusic();
  }

  async startMenu() {
    this.stopBattle(); this.active = true; this.hidden = document.hidden; this.scene = 'menu';
    const session = this.session;
    if (!await this.unlock() || session !== this.session) return false;
    return this.startMusic();
  }

  async switchMusic(track) {
    this.setSettings({ musicTrack: track });
    const session = this.session;
    if (!this.active || !await this.unlock()) return false;
    if (session !== this.session) return null;
    return this.startMusic();
  }

  async startMusic() {
    const session = this.session, request = ++this.musicRequest;
    const track = this.scene === 'menu' ? 'mountain-sea' : this.settings.musicTrack || 'mountain-sea';
    if(track==='mountain-sea'&&assets['../assets/audio/mountain-sea-calm.m4a']&&assets['../assets/audio/mountain-sea-battle.m4a']){
      const urls=['calm','battle'].map(mode=>assets[`../assets/audio/mountain-sea-${mode}.m4a`]);
      if(urls.some(url=>!url))return false;
      const music=new AdaptiveBattleMusic(this.context,this.musicBus,urls);
      if(!await music.play()){music.stop();music.disconnect();return false;}
      if(!this.active||session!==this.session||request!==this.musicRequest){music.stop();music.disconnect();return null;}
      const old=this.music;this.music=music;old?.stop();old?.disconnect();this.applySettings();return true;
    }
    const url = assets[`../assets/audio/${track}.m4a`]; if (!url) return false;
    // 完整曲目使用浏览器流式解码，开局不再等待整首配乐下载和展开。
    const audio = new Audio(url); audio.loop = true; audio.preload = 'none';
    const source = this.context.createMediaElementSource(audio), gain = this.context.createGain();
    gain.gain.value = 0; source.connect(gain); gain.connect(this.musicBus);
    const music = { stop:()=>{audio.pause();audio.removeAttribute('src');audio.load();}, disconnect:()=>{source.disconnect();gain.disconnect();}, audio };
    try {
      await audio.play();
      if (!this.active || session !== this.session || request !== this.musicRequest) { music.stop();music.disconnect();return null; }
      const old = this.music; this.music = music;
      gain.gain.setTargetAtTime(1,this.context.currentTime,.15);
      if (old) { old.stop();old.disconnect(); }
      this.applySettings(); return true;
    } catch { music.stop();music.disconnect();return this.active && session===this.session && request===this.musicRequest ? false : null; }
  }

  stopBattle() {
    this.soundEffects?.stop(); this.snowAmbience?.stop(); this.shipSounds?.stop(); this.movement.reset();
    this.movementTime = 0; this.musicPollGame = null; this.musicPollTrack = null; this.listener = null;
    this.session++; this.active = false; this.paused = false; this.scene = null;
    this.nuclearWarning = false; this.nuclearAlarm?.setActive(false);
    for (const node of this.celebrationNodes) node.stop();
    this.celebrationNodes.clear();
    if (this.music) { this.music.stop(); this.music.disconnect(); this.music = null; }
    this.clearVoices(); this.cooldowns.clear(); this.lastSpeech = 0;
  }

  clearVoices() {
    this.voiceQueue = [];
    const current = this.currentVoice; this.currentVoice = null;
    if (current?.source) { current.source.onended = null; current.source.stop(); current.source.disconnect(); }
    if (current?.speech) { clearTimeout(current.timeout); current.speech.onend = null; current.speech.onerror = null; window.speechSynthesis.cancel(); }
  }

  setSettings(patch) {
    this.settings = normalizeAudioSettings({ ...this.settings, ...patch });
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* 设置不能持久化时仍正常播放。 */ }
    if (this.settings.muted || this.settings.voice === 0 || this.settings.master === 0) this.clearVoices();
    this.applySettings();
  }

  applySettings() {
    if (!this.context) return;
    const time = this.context.currentTime, settings = this.settings;
    if (settings.muted || !settings.master || !settings.effects) { this.soundEffects?.stop(); this.snowAmbience?.silence(); this.movement.reset(); }
    if (this.paused || this.hidden || settings.muted || !settings.master || !settings.effects) this.shipSounds?.stop();
    this.master.gain.setTargetAtTime(settings.muted || this.hidden ? 0 : settings.master, time, .04);
    const alarm = nuclearAlarmAudible({ active: this.active, paused: this.paused, wanted: this.nuclearWarning, settings });
    this.nuclearAlarm?.setActive(alarm);
    const duck = alarm ? .25 : this.currentVoice ? .45 : 1, pause = this.paused ? .23 : 1;
    this.musicBus.gain.setTargetAtTime(settings.music * duck * pause, time, .12);
    this.voiceBus.gain.setTargetAtTime(settings.voice, time, .04); this.effectsBus.gain.setTargetAtTime(settings.effects * 2, time, .04);
  }

  setPaused(value) {
    const hidden = document.hidden;
    if (this.paused === value && this.hidden === hidden) return;
    this.hidden = hidden; this.paused = value;
    if (value) { this.soundEffects?.stop(); this.snowAmbience?.silence(); this.movement.reset(); }
    if (value && !this.currentVoice?.preview) this.clearVoices();
    this.applySettings();
  }

  syncNuclearWarnings(warnings) {
    const wanted = terminalNuclearWarning(warnings);
    if (this.nuclearWarning === wanted) return;
    this.nuclearWarning = wanted; this.applySettings();
  }

  say(key, { preview = false } = {}) {
    if (!this.active || !this.context || this.settings.muted || !this.settings.master || !this.settings.voice || this.paused && !preview || !VOICE_LINES[key]) return false;
    const now = this.context.currentTime, priority = VOICE_PRIORITY[key] || 0;
    // 手动试听允许在暂停时播放，不改变正常战斗播报的限频。
    if (preview) this.clearVoices();
    else {
      if (now - (this.cooldowns.get(key) ?? -Infinity) < (VOICE_COOLDOWN[key] || 1.7)) return false;
      if (priority === 0 && now - this.lastSpeech < 1.1) return false;
      this.cooldowns.set(key, now); this.lastSpeech = now;
    }
    const index = (this.variants.get(key) || 0) % VOICE_LINES[key].length; this.variants.set(key, index + 1);
    if (this.currentVoice && priority >= 3 && priority > this.currentVoice.priority) this.clearVoices();
    if (this.voiceQueue.some(line => line.key === key)) return false;
    this.voiceQueue.push({ key, index, priority, time: now, preview }); this.voiceQueue.sort((a, b) => b.priority - a.priority);
    this.voiceQueue = this.voiceQueue.slice(0, 3); this.playNextVoice(); return true;
  }

  async playNextVoice() {
    if (this.currentVoice || !this.voiceQueue.length || !this.active || this.paused && !this.voiceQueue[0].preview) return;
    const line = this.voiceQueue.shift(), session = this.session;
    if (this.context.currentTime - line.time > 4) { this.playNextVoice(); return; }
    // 先占用通道，防止异步解码期间多个应答同时播放。
    const token = { ...line, source: null }; this.currentVoice = token;
    if (['portable','portable-female'].includes(this.settings.voiceURI)) { await this.playPortableVoice(token); return; }
    if (this.settings.voiceURI && this.settings.voiceURI !== 'auto' && window.speechSynthesis?.getVoices().some(v => v.voiceURI === this.settings.voiceURI && /^zh(?:-|_)/i.test(v.lang))) { this.playSpeech(token); return; }
    if (!assets[`../assets/audio/${voiceFile(line.key, line.index)}`]) {
      const chinese = window.speechSynthesis?.getVoices().some(voice => /^zh(?:-|_)/i.test(voice.lang));
      if (chinese) this.playSpeech(token);
      else await this.playPortableVoice(token);
      return;
    }
    try {
      const buffer = await this.buffer(voiceFile(line.key, line.index));
      if (session !== this.session || this.currentVoice !== token || !this.active || this.paused && !token.preview || this.settings.muted || !this.settings.voice || !this.settings.master) { if (this.currentVoice === token) this.currentVoice = null; return; }
      const source = this.context.createBufferSource(); source.buffer = buffer; source.connect(COMMAND_LINES.has(line.key) ? this.radioFilter : this.voiceBus);
      source.onended = () => { source.disconnect(); if (this.currentVoice === token) { this.currentVoice = null; this.applySettings(); this.playNextVoice(); } };
      token.source = source; source.start(); this.applySettings();
    } catch { if (this.currentVoice === token) { this.currentVoice = null; this.playNextVoice(); } }
  }

  async playPortableVoice(token) {
    const session = this.session, file = `portable/${this.settings.voiceURI==='portable-female'?'female-':''}${token.key}-${token.index}.wav`;
    try {
      const buffer = await this.buffer(file);
      if (session !== this.session || this.currentVoice !== token || !this.active || this.paused && !token.preview || this.settings.muted || !this.settings.voice || !this.settings.master) return;
      const source = this.context.createBufferSource(); source.buffer = buffer; source.connect(COMMAND_LINES.has(token.key) ? this.radioFilter : this.voiceBus);
      source.onended = () => { source.disconnect(); if (this.currentVoice === token) { this.currentVoice = null; this.applySettings(); this.playNextVoice(); } };
      token.source = source; source.start(); this.applySettings();
    } catch { if (this.currentVoice === token) { this.currentVoice = null; this.applySettings(); this.playNextVoice(); } }
  }

  playSpeech(token) {
    // 不分发系统语音录音；设备音色不可用时回退到自带中文播报。
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      this.playPortableVoice(token); return;
    }
    const synth = window.speechSynthesis;
    const speech = new window.SpeechSynthesisUtterance(VOICE_LINES[token.key][token.index]);
    Object.assign(speech, speechOptions(this.settings, COMMAND_LINES.has(token.key)));
    const voices = synth.getVoices().filter(voice => /^zh(?:-|_)/i.test(voice.lang));
    const voice = voices.find(item => item.voiceURI === this.settings.voiceURI) || voices.find(item => item.localService) || voices[0];
    if (voice) speech.voice = voice;
    token.speech = speech;
    const finish = () => {
      clearTimeout(token.timeout);
      if (this.currentVoice !== token) return;
      this.currentVoice = null; this.applySettings(); this.playNextVoice();
    };
    speech.onend = finish;
    const fallback = () => {
      clearTimeout(token.timeout); speech.onend = null; speech.onerror = null;
      if (this.currentVoice === token) { synth.cancel(); token.speech = null; this.playPortableVoice(token); }
    };
    speech.onerror = fallback;
    token.timeout = setTimeout(() => {
      fallback();
    }, 12000);
    try { synth.speak(speech); this.applySettings(); } catch { fallback(); }
  }

  selection(entities) {
    const entity = entities.find(item => item.kind === 'unit') || entities[0];
    if (!entity) return;
    let key = 'infantrySelected';
    if (entity.kind === 'building') key = 'structureSelected';
    else if (entity.type === 'engineer') key = 'engineerSelected';
    else if (['tank','aa','harvester','elite','loiterer','jammer','laser','rocket','apc','supply'].includes(entity.type)) key = 'armorSelected';
    else if (['fighter','strike','bomber','airlift','aegis','navalFighter','navalStrike','freightPlane'].includes(entity.type)) key = 'airSelected';
    else if (['drone','ghost'].includes(entity.type)) key = 'droneSelected';
    else if (['patrol','frigate','destroyer','carrier','submarine','landing','containerShip'].includes(entity.type)) key = 'navySelected';
    this.say(key);
  }

  celebrate(promoted = false) {
    if (!this.active || !this.context || this.paused || this.settings.muted || !this.settings.master || !this.settings.effects) return;
    const notes = promoted ? [523.25,659.25,783.99,1046.5,1318.51] : [523.25,659.25,783.99,1046.5];
    const ctx = this.context;
    notes.forEach((frequency, index) => {
      const oscillator = ctx.createOscillator(), envelope = ctx.createGain(), start = ctx.currentTime + index * .16;
      oscillator.type = 'sine'; oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(.0001,start); envelope.gain.exponentialRampToValueAtTime(.055,start+.02); envelope.gain.exponentialRampToValueAtTime(.0001,start+.45);
      oscillator.connect(envelope); envelope.connect(this.effectsBus); this.celebrationNodes.add(oscillator);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); this.celebrationNodes.delete(oscillator); };
      oscillator.start(start); oscillator.stop(start+.46);
    });
  }

  syncBattle(game, listener, dt) {
    this.listener = listener;
    const audible = this.active && !this.paused && !this.hidden && game.running &&
      !this.settings.muted && this.settings.master > 0 && this.settings.effects > 0;
    this.snowAmbience?.update(game, listener, audible);
    if(this.music instanceof AdaptiveBattleMusic && !this.hidden && !this.settings.muted && this.settings.master && this.settings.music){
      // 交火强度按模拟时钟抽样，混音交给音频时钟，不跟随渲染帧数反复写入。
      const now=this.context.currentTime;
      if(this.musicPollGame!==game||this.musicPollTrack!==this.music||now>=(this.musicPollAt??0)){
        this.musicPollGame=game;this.musicPollTrack=this.music;this.musicPollAt=now+.25;
        this.music.update(battleMusicIntensity(game));
      }
    }
    if(this.reverbMap!==game.map){this.soundEffects?.reverb?.setTerrain(game.map);this.reverbMap=game.map;}
    if (!audible) {
      this.shipSounds?.stop();
      if (this.soundEffects?.loops.size) this.soundEffects.syncMovement([]);
      if (this.movement.positions.size) this.movement.reset();
      this.movementTime = 0;
      return;
    }
    // 环境与移动声的平滑都由音频节点完成；只按 20 Hz 更新位置，瞬态声音仍即时触发。
    this.movementTime += dt;
    if (this.movementTime < .05) return;
    let groups = this.movement.sample(game, listener, this.movementTime);
    if (listener?.getShipSoundState && this.shipSounds) {
      // 与可见浪花使用同一份运动状态，不额外叠放通用船声，保留独立的潜航声。
      this.shipSounds.update(listener.getShipSoundState(), !!this.currentVoice || this.nuclearWarning);
      if (groups.some(group => group.kind === 'ship')) groups = groups.filter(group => group.kind !== 'ship');
    } else this.shipSounds?.stop();
    this.soundEffects?.syncMovement(groups);
    this.movementTime = 0;
    for (const transition of this.movement.drainTransitions()) this.soundEffects?.play(transition.style, { ...soundPosition(transition.point, listener), owner: transition.owner, phase: 'movement' });
  }

  shot(style, owner = 0, point = null) {
    if (!this.active || !this.context || this.paused || this.settings.muted || !this.settings.master || !this.settings.effects) return false;
    return this.soundEffects.play(style, { ...acousticPosition(point, this.listener), owner, phase: point?.phase });
  }

  async previewEffects() {
    if (!await this.unlock()) return '当前设备未能启动音频，请再次点击试听';
    if (this.settings.muted || !this.settings.master || !this.settings.effects) return '请先取消静音，并调高总音量和战场音效';
    this.soundEffects.play('tank', { preview: true });
    return '正在试听坦克炮声；战场音效由独立滑条控制';
  }
}

export const gameAudio = new GameAudio();
