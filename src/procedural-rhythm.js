// 八小节低鼓和刷镲与山海进行曲的 116 BPM 同拍。在交战或接力终段渐入。
const beat = 60 / 116;
export const RHYTHM_SECONDS = 32 * beat;

export function createRhythmSamples(sampleRate) {
  const samples = new Float32Array(Math.round(sampleRate * RHYTHM_SECONDS));
  let seed = 161118;
  // 先做两套轻微不同的击奏，再按力度交替铺入节拍，首次混音不必逐拍重算波形。
  function hit(drum, pitch) {
    const data = new Float32Array(Math.round(sampleRate * .33));
    let low = 0, phase = 0;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const t = i / sampleRate, dry = seed / 2147483648 - 1;
      low += (dry - low) * (drum ? .065 : .3);
      phase += 2 * Math.PI * (pitch + 88 * Math.exp(-t * 25)) / sampleRate;
      const value = drum ? Math.sin(phase) * Math.exp(-t * 13) + low * .55 * Math.exp(-t * 30) :
        (dry - low) * .55 * Math.exp(-t * 22) + Math.sin(phase * 2.4) * .10 * Math.exp(-t * 15);
      data[i] = value * Math.min(1, t * 465, (.33 - t) * 100);
    }
    return data;
  }

  const drums = [hit(true, 49), hit(true, 48)], brushes = [hit(false, 49), hit(false, 51)];
  for (let bar = 0; bar < 8; bar++) {
    for (const [offset, level, sound] of [[0, .56, drums], [1.5, .2, brushes], [2, .38, drums], [3.5, .15, brushes]]) {
      if (bar % 4 === 3 && offset === 3.5) continue;
      const start = Math.round((bar * 4 + offset) * beat * sampleRate);
      const data = sound[(bar + (offset >= 2 ? 1 : 0)) % 2];
      for (let i = 0; i < data.length; i++) samples[start + i] += data[i] * level;
    }
  }
  return samples;
}
