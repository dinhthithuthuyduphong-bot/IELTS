#!/usr/bin/env python3
"""Nhạc nền tu tiên (sáng tác gốc) -> assets/bgm.mp3

Viết MIDI bằng mido rồi render bằng fluidsynth + FluidR3_GM soundfont (MIT), nén mp3 bằng ffmpeg.
Cần: pip install mido; apt-get install fluidsynth fluid-soundfont-gm ffmpeg
Bố cục (76 bpm, 4/4, 24 ô nhịp ~76 s, lặp được):
  1-4   mở màn: chiêng + timpani, dàn dây trầm, hợp xướng, đàn tranh rải
  5-12  chủ đề A: sáo shakuhachi dẫn giai điệu, đàn tranh đệm, trống nhẹ
  13-20 cao trào B: dàn dây + nhị (violin) + hợp xướng + trống taiko
  21-24 kết, quay về hợp âm Rê thứ để vòng lặp nối mượt
"""
import os, subprocess, sys
from mido import Message, MetaMessage, MidiFile, MidiTrack, bpm2tempo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPB = 480
BAR = 4 * TPB
SF = "/usr/share/sounds/sf2/FluidR3_GM.sf2"

# ---- hòa âm (Rê thứ ngũ cung) ----
D = {"Dm": [50, 57, 62, 65, 69], "Bb": [46, 53, 58, 62, 65], "C": [48, 55, 60, 64, 67],
     "F": [41, 53, 57, 60, 65], "Gm": [43, 50, 55, 62, 67], "Am": [45, 52, 57, 60, 64]}
PROG_A = ["Dm", "Bb", "C", "Dm", "F", "Bb", "C", "Dm"]
PROG_B = ["Dm", "Bb", "C", "Am", "F", "Gm", "C", "Dm"]
PROG = ["Dm", "Bb", "C", "Dm"] + PROG_A + PROG_B + ["Dm", "Bb", "C", "Dm"]

A4, G4, F4, D4, C5, D5, F5, G5, A5, C6 = 69, 67, 65, 62, 72, 74, 77, 79, 81, 84
MEL_A = [[(A4, 1.5), (G4, .5), (A4, 1), (C5, 1)], [(D5, 3), (C5, .5), (A4, .5)],
         [(G4, 1.5), (A4, .5), (G4, 1), (F4, 1)], [(D4, 4)],
         [(F4, 1), (G4, 1), (A4, 1), (C5, 1)], [(D5, 1.5), (F5, .5), (D5, 1), (C5, 1)],
         [(A4, 1.5), (C5, .5), (G4, 1), (A4, 1)], [(D4, 4)]]
MEL_B = [[(D5, 1.5), (F5, .5), (G5, 1), (A5, 1)], [(G5, 2), (F5, 1), (D5, 1)],
         [(C5, 1.5), (D5, .5), (F5, 1), (C5, 1)], [(A4, 4)],
         [(D5, 1.5), (F5, .5), (G5, 1), (A5, 1)], [(C6, 2), (A5, 1), (G5, 1)],
         [(F5, 1.5), (G5, .5), (D5, 1), (C5, 1)], [(D5, 4)]]

ev = {}  # channel -> list of (tick, msg)


def put(ch, t, msg):
    ev.setdefault(ch, []).append((int(t), msg))


def note(ch, t, n, dur, vel):
    put(ch, t, Message("note_on", channel=ch, note=n, velocity=vel))
    put(ch, t + int(dur) - 10, Message("note_off", channel=ch, note=n, velocity=0))


def setup(ch, prog, vol=100, rev=110, cho=30, pan=64):
    put(ch, 0, Message("program_change", channel=ch, program=prog))
    for cc, v in ((7, vol), (91, rev), (93, cho), (10, pan)):
        put(ch, 0, Message("control_change", channel=ch, control=cc, value=v))


# kênh: 0 sáo, 1 dàn dây, 2 hợp xướng, 3 đàn tranh, 4 bass cello, 5 nhị (violin), 6 timpani, 9 bộ gõ
setup(0, 77, 112, 120, 20, 70)   # Shakuhachi
setup(1, 49, 92, 115, 40, 60)    # Slow strings
setup(2, 52, 70, 127, 40, 64)    # Choir aahs
setup(3, 107, 96, 100, 10, 44)   # Koto (đàn tranh)
setup(4, 42, 88, 90, 0, 64)      # Cello
setup(5, 40, 100, 120, 30, 84)   # Violin ~ nhị hồ
setup(6, 47, 110, 100, 0, 64)    # Timpani
put(9, 0, Message("control_change", channel=9, control=91, value=100))

# dàn dây + bass + hợp xướng theo hợp âm
for b, c in enumerate(PROG):
    t = b * BAR
    climax = 12 <= b < 20
    v = 70 if b < 4 else (62 if b < 12 else 86 if climax else 60)
    for n in D[c][1:4]:
        note(1, t, n, BAR, v)
    if climax:
        for n in D[c][2:5]:
            note(1, t, n + 12, BAR, v - 14)
    note(4, t, D[c][0] - 12 if D[c][0] > 47 else D[c][0], BAR / 2, 80 if climax else 64)
    note(4, t + BAR / 2, D[c][0] - 12 if D[c][0] > 47 else D[c][0], BAR / 2, 70 if climax else 56)
    if b < 4 or climax or b >= 20:
        for n in (D[c][2], D[c][4]):
            note(2, t, n, BAR, 58 if b < 4 else 74 if climax else 48)

# đàn tranh rải (móc tám), lướt lên ở ô đầu & trước cao trào
for b, c in enumerate(PROG):
    t = b * BAR
    tones = sorted(set(D[c][1:] + [x + 12 for x in D[c][1:]]))
    patt = [0, 2, 3, 5, 6, 5, 3, 2] if b % 2 == 0 else [1, 3, 4, 6, 7, 6, 4, 3]
    vel = 58 if 12 <= b < 20 else 66
    for i, k in enumerate(patt):
        note(3, t + i * TPB / 2, tones[min(k, len(tones) - 1)], TPB * 1.5, vel + (8 if i == 0 else 0))
for start in (0, 11 * BAR + 2 * TPB):  # glissando ngũ cung
    gl = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86]
    for i, n in enumerate(gl):
        note(3, start + i * 40, n, TPB * 2, 70 + i * 3)

# giai điệu
def melody(ch, bars, startbar, vel, octave=0):
    for i, bar in enumerate(bars):
        t = (startbar + i) * BAR
        for n, d in bar:
            note(ch, t, n + octave, d * TPB, vel)
            t += d * TPB


melody(0, MEL_A, 4, 100)
melody(0, MEL_B, 12, 84)          # sáo bè trên
melody(5, MEL_B, 12, 108, -12)    # nhị bè dưới
melody(1, MEL_B, 12, 80)          # dàn dây cùng giai điệu
melody(0, [[(A4, 2), (G4, 2)], [(F4, 2), (G4, 2)], [(A4, 3), (C5, 1)], [(D5, 4)]], 20, 80)

# bộ gõ: chiêng (Chinese cymbal 52), timpani, taiko (bass drum 35/36, tom 41/45)
note(9, 0, 52, BAR * 2, 110)
note(6, 0, 38, BAR, 120)
for k in range(12):  # cuộn timpani trước cao trào
    note(6, 11 * BAR + 2 * TPB + k * TPB / 6, 38, TPB / 6, 60 + k * 5)
note(9, 12 * BAR, 52, BAR * 2, 120)
note(9, 12 * BAR, 49, BAR, 100)
for b in range(4, 20):
    t = b * BAR
    if b < 12:
        note(9, t, 35, TPB, 70)
        if b % 2:
            note(9, t + 3.5 * TPB, 41, TPB / 2, 50)
    else:
        for off, n, v in ((0, 35, 110), (1.5, 41, 80), (2, 36, 96), (3, 45, 80), (3.5, 41, 90)):
            note(9, t + off * TPB, n, TPB / 2, v)
note(6, 20 * BAR, 38, BAR, 100)

mid = MidiFile(ticks_per_beat=TPB)
meta = MidiTrack()
meta.append(MetaMessage("set_tempo", tempo=bpm2tempo(76), time=0))
mid.tracks.append(meta)
for ch, lst in sorted(ev.items()):
    tr = MidiTrack()
    lst.sort(key=lambda x: (x[0], 0 if x[1].type in ("program_change", "control_change") else 1 if x[1].type == "note_off" else 2))
    last = 0
    for t, m in lst:
        tr.append(m.copy(time=t - last))
        last = t
    mid.tracks.append(tr)

tmp = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
mp = os.path.join(tmp, "bgm.mid")
wav = os.path.join(tmp, "bgm.wav")
mid.save(mp)
total = 24 * 60 / 76 * 4
subprocess.run(["fluidsynth", "-ni", "-g", "0.9", "-r", "44100", "-o", "synth.reverb.room-size=0.85",
                "-o", "synth.reverb.width=1", "-o", "synth.reverb.level=0.8", "-F", wav, SF, mp], check=True,
               stdout=subprocess.DEVNULL)
out = os.path.join(ROOT, "assets", "bgm.mp3")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-t", f"{total:.2f}",
                "-af", "afade=t=in:d=0.05,loudnorm=I=-18:TP=-2", "-ac", "2", "-b:a", "72k", out], check=True)
print("wrote", out, os.path.getsize(out) // 1024, "KB")
