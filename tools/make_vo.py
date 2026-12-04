#!/usr/bin/env python3
"""Giọng lồng tiếng chào mừng: chuông gió (tự tổng hợp) + giọng thu sẵn có vang đại điện -> assets/vo_new.mp3, vo_back.mp3
Nguồn giọng: assets/src/vo_*_raw.mp3. Cần numpy + ffmpeg."""
import os, subprocess, wave, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets")
SR = 44100
VOICE_AT = 0.9  # giây: giọng vào sau tiếng chuông


def chime(seed=7, dur=3.2):
    """Chuông gió kim loại: các ống ngũ cung cao, bội âm không hài hòa, gõ ngẫu nhiên dày rồi thưa dần."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(SR * dur)) / SR
    out = np.zeros_like(t)
    tubes = [1567.98, 1760.0, 2093.0, 2349.3, 2637.0, 3136.0]
    hits = sorted(np.concatenate([rng.uniform(0, .5, 6), rng.uniform(.5, 1.4, 4)]))
    for h in hits:
        f = rng.choice(tubes)
        amp = rng.uniform(.25, .6) * (1.0 if h < .6 else .6)
        k = t >= h
        tt = t[k] - h
        for mult, a, tau in ((1, 1, 1.4), (2.76, .45, .6), (5.4, .2, .25), (8.93, .08, .12)):
            out[k] += amp * a * np.sin(2 * np.pi * f * mult * tt + rng.uniform(0, 6.28)) * np.exp(-tt / tau)
        out[k] += amp * .3 * rng.standard_normal(k.sum()) * np.exp(-tt / .004)  # tiếng chạm
    out *= np.minimum(1, (dur - t) / .8).clip(0, 1)
    return out / np.abs(out).max() * .5


def wav(path, x):
    w = wave.open(path, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()


tmp = "/tmp/vo_build"; os.makedirs(tmp, exist_ok=True)
wav(f"{tmp}/chime.wav", chime())
VOICE_FX = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
            "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.3,areverse,"
            "highpass=f=70,equalizer=f=160:t=q:w=1:g=2,equalizer=f=3200:t=q:w=1.2:g=3.5,"
            "acompressor=threshold=-20dB:ratio=3:attack=8:release=200,"
            "aecho=0.9:0.5:70|140|230|340:0.30|0.22|0.15|0.09,apad=pad_dur=1.2")
for k in ("new", "back"):
    src = os.path.join(A, "src", f"vo_{k}_raw.mp3")
    out = os.path.join(A, f"vo_{k}.mp3")
    fc = (f"[0]aresample={SR},aecho=0.8:0.7:120|260:0.35|0.2,volume=0.55[c];"
          f"[1]aresample={SR},{VOICE_FX},adelay={int(VOICE_AT*1000)}[v];"
          "[c][v]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-11:TP=-1:LRA=9")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", f"{tmp}/chime.wav", "-i", src, "-filter_complex", fc,
                    "-ac", "1", "-ar", "44100", "-b:a", "80k", out], check=True)
    print("wrote", out, os.path.getsize(out) // 1024, "KB")
