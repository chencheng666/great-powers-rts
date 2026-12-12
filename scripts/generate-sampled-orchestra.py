"""5.0《山海进行曲》：按同一份原创总谱，用仓内 CC0 采样生成两套同步配器。"""
from pathlib import Path
import hashlib
import json
import math
import re
import shutil
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets/third-party/vsco2-selected'
OUT = ROOT / 'releases/music-mountain-sea-v5'
RATE, BPM = 44100, 116
BEAT = 60 / BPM
MANIFEST = json.loads((SOURCE / 'source.json').read_text())
NOTES = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)

# 低音、内声部和顶音分开排列。转位让低音线步进，属和弦的升 C 只用于回到 D 小调。
CHORDS = {
    'Dm': (38, 50, 53, 57), 'Bb': (34, 50, 53, 58), 'F': (41, 48, 53, 57),
    'C': (36, 48, 52, 55), 'Gm': (43, 50, 55, 58), 'A': (33, 49, 52, 57),
    'F/A': (45, 48, 53, 57), 'Dm/A': (45, 50, 53, 57), 'C/E': (40, 48, 52, 55),
    'Am': (45, 48, 52, 57), 'Asus': (33, 50, 52, 57),
}
# 每小节以 MIDI 音高、时值记谱，0 为换气。保留原曲 D-F-A-G 的开头，让它依次由不同声部回答。
THEMES = {
    '岸': ('Dm Bb F C Gm Dm/A Asus A', [
        [(62, 1.5), (65, .5), (69, 1), (67, 1)], [(65, 2), (62, 1.5), (0, .5)],
        [(60, 1), (65, 1), (69, 1.5), (72, .5)], [(67, 2.5), (64, 1), (0, .5)],
        [(62, 1), (67, .5), (69, .5), (70, 2)], [(69, 1.5), (65, .5), (62, 2)],
        [(64, 2), (62, 2)], [(61, 2), (0, 1), (57, 1)],
    ]),
    '潮': ('F C/E Dm Bb Gm F/A Bb C', [
        [(69, 2.5), (67, .5), (65, 1)], [(67, 1), (72, 1.5), (67, .5), (64, 1)],
        [(65, 1.5), (69, .5), (74, 2)], [(72, 1), (70, 1), (65, 1), (0, 1)],
        [(67, 1), (70, 1), (74, 2)], [(72, 1.5), (69, .5), (65, 2)],
        [(62, 1.5), (65, .5), (70, 1), (69, 1)], [(67, 2.5), (0, .5), (64, 1)],
    ]),
    '谷': ('Gm Dm F C Am Bb Gm A', [
        [(0, 1), (62, 1), (67, 2)], [(65, 3), (0, 1)],
        [(60, 2), (65, 1), (69, 1)], [(67, 3), (0, 1)],
        [(64, 1), (69, 1), (72, 2)], [(70, 1.5), (65, .5), (62, 2)],
        [(58, 1.5), (62, .5), (67, 2)], [(64, 2), (61, 1), (0, 1)],
    ]),
    '峰': ('Dm F/A Bb C Dm Gm A Dm', [
        [(62, 1.5), (65, .5), (69, 1), (74, 1)], [(72, 2), (69, 1), (0, 1)],
        [(70, 1.5), (74, .5), (77, 2)], [(76, 1), (72, 2), (67, 1)],
        [(69, 1), (74, 2), (69, 1)], [(70, 1.5), (67, .5), (62, 1), (0, 1)],
        [(64, 1), (69, 1), (61, 2)], [(62, 3), (0, 1)],
    ]),
}
# 每个八小节有主奏、力度、织体。中段留白，让长局里的耳朵有休息的时间。
SECTIONS = [
    ('岸', 'horn', .72, 0), ('潮', 'violin-long', .78, 1),
    ('谷', 'cello-long', .66, 0), ('岸', 'violin-long', .86, 2),
    ('峰', 'trumpet', .91, 2), ('谷', 'horn', .59, 0),
    ('潮', 'cello-long', .71, 1), ('岸', 'horn', .84, 1),
    ('谷', 'violin-long', .78, 2), ('潮', 'violin-long', .91, 2),
    ('峰', 'trumpet', 1, 3), ('岸', 'cello-long', .62, 0),
]
BARS = len(SECTIONS) * 8
SECONDS = BARS * 4 * BEAT
FRAMES = round(SECONDS * RATE)


def load_samples():
    samples = {}
    for entry in MANIFEST['files']:
        path = SOURCE / entry['file']
        assert hashlib.sha256(path.read_bytes()).hexdigest() == entry['sha256']
        audio, rate = sf.read(path, dtype='float32', always_2d=True)
        audio = audio.mean(axis=1)
        if rate != RATE:
            divisor = math.gcd(rate, RATE)
            audio = resample_poly(audio, RATE // divisor, rate // divisor)
        audio = sosfilt(butter(2, 32, fs=RATE, btype='highpass', output='sos'), audio).astype('float32')
        audio /= np.max(np.abs(audio))
        onset = np.flatnonzero(np.abs(audio) > .006)[0]
        audio = audio[max(0, onset - round(RATE * .006)):]
        midi = None
        if entry['pitchName']:
            name, octave = re.fullmatch(r'([A-G])([0-9])', entry['pitchName']).groups()
            # 库内采用 C3=MIDI 60。弦乐保留原始起弓，铜管按持续段均方根校准各音区。
            midi = (int(octave) + 2) * 12 + NOTES[name]
            rms = np.sqrt(np.mean(audio[:RATE] ** 2))
            audio *= np.clip(.24 / rms, .52, 1.35)
        samples.setdefault(entry['family'], []).append((midi, audio))
    return samples


def compose():
    rng = np.random.default_rng(20261212)
    events = []

    def play(family, pitch, beat, duration, strength, pan, calm=1, battle=1):
        # 两版共用同一演奏时刻。长音提前少许入弓，弱拍稍后落下，小幅偏差不影响循环长度。
        pickup = .058 if family == 'violin-long' else .016 if family == 'horn' else 0
        onset = beat * BEAT + rng.uniform(-.01, .01) - pickup
        events.append(dict(family=family, pitch=pitch, at=onset, duration=duration * BEAT,
                           velocity=strength * rng.uniform(.95, 1.04), pan=pan,
                           calm=calm, battle=battle))

    for section, (theme, lead, energy, texture) in enumerate(SECTIONS):
        harmony, phrase = THEMES[theme]
        for bar, chord_name in enumerate(harmony.split()):
            start = (section * 8 + bar) * 4
            chord = CHORDS[chord_name]
            level = energy * [.9, .81, .94, .86, 1, .94, .87, .72][bar]
            ending = section == len(SECTIONS) - 1 and bar >= 6
            # 低弦支撑，向上声部在和弦变化时交换位置。
            play('cello-long', chord[0], start, 3.86, level * .62, .18)
            play('violin-long', chord[1] + 12, start, 3.84, level * .32, -.5, 1, .77)
            play('violin-long', chord[2] + 12, start + .08, 3.74, level * .28, .29, 1, .72)
            if texture or bar in (0, 4):
                play('horn', chord[3], start, 3.45, level * .36, .34, .64, 1)
            cursor = 0
            for pitch, beats in phrase[bar]:
                if pitch:
                    weight = level * (.92 if cursor in (0, 2) else .8) * (1 if beats >= 1 else .84)
                    shift = -12 if lead == 'cello-long' else 0
                    # 同一旋律在探索段由圆号或弦乐主奏，交战段由小号接过高潮。
                    play(lead, pitch + shift, start + cursor, beats * .94, weight,
                         .12 if shift else -.16, .48 if lead == 'trumpet' else 1, .78)
                    if lead == 'trumpet':
                        play('violin-long', pitch, start + cursor, beats * .96, weight, -.32, .88, .5)
                    if texture and lead != 'trumpet' and bar in (0, 2, 4, 6):
                        play('trumpet', pitch, start + cursor, beats * .83, weight * .72, .15, 0, 1)
                    if texture >= 2 and beats >= 1:
                        play('horn', pitch - 12, start + cursor, beats * .92, weight * .61, .22, .27, 1)
                cursor += beats
            assert cursor == 4
            if ending:
                continue
            # 探索段留出空间，交战段加入错位跳弓、低音应答和有轻重的鼓组。
            for step, index in enumerate([1, 3, 2, 3, 1, 2, 3, 2]):
                if step == 7 and bar in (3, 7):
                    continue
                accent = [.61, .29, .42, .48, .55, .3, .42, .31][step]
                if texture == 0 and step % 2:
                    continue
                play('violin-short', chord[index] + 12, start + step * .5, .42, level * accent,
                     -.38 if step % 2 else .31, [.12, .41, .62, .69][texture], .9)
            for offset in ([0, 1.5, 2, 3.5] if texture >= 2 else [0, 2]):
                play('cello-short', chord[0] + (12 if offset % 1 else 0), start + offset, .47,
                     level * (.68 if offset % 1 == 0 else .45), .37, .32, 1)
            if bar in (0, 4) or texture:
                play('bass-drum', None, start, 1.65, level * .92, 0, .21, 1)
                if bar % 2 == 0:
                    play('timpani', None, start, 2.45, level * .53, -.32, .24, 1)
            for offset in ([1, 2.5, 3] if texture >= 2 else [3]):
                play('snare', None, start + offset, .6, level * (.48 if offset % 1 == 0 else .28),
                     .19, .035, 1)
            if bar == 7 and section in (0, 2, 3, 6, 8, 9):
                for i in range(6):
                    play('snare', None, start + 3.25 + i / 8, .18, .12 + .064 * i, .22, .08, 1)
            if bar == 0 and section in (1, 3, 4, 7, 9, 10):
                play('cymbal', None, start, 6, .62, -.18, .34, 1)
    return events


def voice(samples, event, index):
    family = event['family']
    group, pitch = samples[family], event['pitch']
    if pitch is None:
        _, sample = group[index % len(group)]
        ratio = 1
    else:
        root, sample = min(group, key=lambda pair: abs(pair[0] - pitch))
        ratio = 2 ** ((pitch - root) / 12)
    sustained = pitch is not None and 'short' not in family
    tail = .16 if sustained else .07
    length = min(int((event['duration'] + tail) * RATE), int((len(sample) - 1) / ratio))
    positions = np.arange(length) * ratio
    base = positions.astype('int32')
    result = (sample[base] + (sample[base + 1] - sample[base]) * (positions - base)).astype('float32')
    attack = min(round(RATE * .006), length)
    result[:attack] *= np.linspace(0, 1, attack)
    if sustained:
        # 换气前微收，长音中段渐强；短音避免完全切掉起弓以后的共鸣。
        result *= np.interp(np.arange(length) / length, [0, .12, .54, .84, 1], [.61, .86, 1, .87, .66])
    release = min(int(tail * RATE), length // 2)
    result[-release:] *= np.linspace(1, 0, release) ** 2
    return result


def mix_score(events, samples):
    tracks = {mode: np.zeros((FRAMES, 2), dtype='float32') for mode in ['calm', 'battle']}
    # 事件只合成一次，分别送至两套配器。跨越循环点的早起音与释放段都写回另一端。
    for i, event in enumerate(events):
        signal = voice(samples, event, i)
        angle = (event['pan'] + 1) * math.pi / 4
        stereo = signal[:, None] * np.array([math.cos(angle), math.sin(angle)], dtype='float32')
        stereo *= event['velocity'] ** 1.18
        start = round(event['at'] * RATE) % FRAMES
        split = min(FRAMES - start, len(signal))
        for mode, mix in tracks.items():
            gain = event[mode]
            if gain:
                mix[start:start + split] += stereo[:split] * gain
                mix[:len(signal) - split] += stereo[split:] * gain
    rng = np.random.default_rng(512)
    t = np.arange(round(RATE * 1.75)) / RATE
    for channel in [0, 1]:
        ir = rng.normal(size=len(t)) * np.exp(-t * 4.7) * .003
        ir[:round(RATE * .025)] = 0
        ir = sosfilt(butter(2, 4500, fs=RATE, output='sos'), ir).astype('float32')
        for delay, gain in [(.023, .18), (.041, .12), (.073, .08), (.113, .04)]:
            ir[round((delay + .006 * channel) * RATE)] += gain
        for mix in tracks.values():
            room = fftconvolve(mix[:, channel], ir) * .57
            mix[:, channel] += room[:FRAMES]
            mix[:len(ir) - 1, channel] += room[FRAMES:]
    # 各轨保留峰值余量，较弱的探索段不强行拉到与高潮一样响。
    for mode, mix in tracks.items():
        target = .105 if mode == 'calm' else .13
        mix *= target / np.sqrt(np.mean(mix ** 2))
        np.tanh(mix, out=mix)
        mix *= min(1, .84 / np.max(np.abs(mix)))
    return tracks


def encode(source, target):
    if sys.platform == 'darwin':
        subprocess.run(['/usr/bin/afconvert', str(source), str(target), '-f', 'm4af', '-d', 'aac',
                        '-b', '144000', '-q', '127'], check=True)
    else:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(source), '-c:a', 'aac',
                        '-b:a', '144k', str(target)], check=True)


def verify(mode, mix):
    wav, target = OUT / (mode + '.wav'), OUT / ('mountain-sea-' + mode + '.m4a')
    sf.write(wav, mix, RATE, subtype='PCM_24')
    encode(wav, target)
    decoded = OUT / (mode + '-decoded.wav')
    if sys.platform == 'darwin':
        subprocess.run(['/usr/bin/afconvert', str(target), str(decoded), '-f', 'WAVE', '-d', 'LEF32'], check=True)
    else:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(target), '-c:a', 'pcm_f32le', str(decoded)], check=True)
    pcm, rate = sf.read(decoded, dtype='float32')
    assert rate == RATE and pcm.shape[1] == 2 and abs(len(pcm) - FRAMES) < 1024
    peak, rms = float(np.max(np.abs(pcm))), float(np.sqrt(np.mean(pcm ** 2)))
    assert peak < .98 and .06 < rms < .16
    return dict(mode=mode, seconds=SECONDS, decodedFrames=len(pcm), peak=peak, rms=rms,
                bytes=target.stat().st_size, sha256=hashlib.sha256(target.read_bytes()).hexdigest())


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    events = compose()
    tracks = mix_score(events, load_samples())
    reports = [verify(mode, mix) for mode, mix in tracks.items()]
    assert reports[0]['decodedFrames'] == reports[1]['decodedFrames']
    (OUT / 'score.json').write_text(json.dumps(dict(bpm=BPM, bars=BARS, events=events)))
    report = dict(title='山海进行曲', edition='5.0', bpm=BPM, bars=BARS, originalScore=True,
                  sampledPerformance=True, liveOrchestraRecording=False, source=MANIFEST['source'],
                  license=MANIFEST['license'], samples=len(MANIFEST['files']), tracks=reports)
    result = json.dumps(report, ensure_ascii=False, indent=2) + '\n'
    (OUT / 'report.json').write_text(result)
    # 试听从两份实际音轨截取，演示一次交叉淡化后再回到探索段。
    start = round(8 * 4 * BEAT * RATE)
    fade = np.interp(np.arange(35 * RATE) / RATE, [0, 7, 12, 24, 31, 35], [0, 0, 1, 1, 0, 0])[:, None]
    snippet = slice(start, start + len(fade))
    sf.write(OUT / 'preview.wav', tracks['calm'][snippet] * (1 - fade) + tracks['battle'][snippet] * fade, RATE)
    encode(OUT / 'preview.wav', OUT / '山海进行曲-35秒试听.m4a')
    for mode in tracks:
        name = 'mountain-sea-' + mode + '.m4a'
        shutil.copyfile(OUT / name, ROOT / 'assets/audio' / name)
    (ROOT / 'assets/audio/mountain-sea-manifest.json').write_text(result)
    print(result)


if __name__ == '__main__':
    main()
