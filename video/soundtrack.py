"""Render Project Kegel's 45-second instrumental score with NumPy.

Run from the project root: python video/soundtrack.py
All instruments, room reflections and UI tones are synthesized here.
"""
from pathlib import Path
import wave

import numpy as np

SR = 48000
DURATION = 45
TAU = np.pi * 2
rng = np.random.default_rng(534)
mix = np.zeros((DURATION * SR, 2))
room = np.zeros_like(mix)


def seconds(length):
    return np.arange(round(SR * length)) / SR


def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)


def add(at, signal, gain, pan=0, wet=.23):
    """Equal-power pan and a separate send to the short stereo room."""
    start = round(SR * at)
    n = min(len(signal), len(mix) - start)
    if n <= 0:
        return
    p = (pan + 1) * np.pi / 4
    stereo = signal[:n, None] * (gain * np.array([np.cos(p), np.sin(p)]))
    mix[start:start+n] += stereo
    room[start:start+n] += stereo * wet


def fade(t, attack, release):
    return (np.minimum(t / attack, 1) *
            np.minimum((t[-1] - t) / release, 1))


def keys(at, note, gain, pan=0, decay=.33, echo=True):
    """A soft mallet with a brief glass attack and dotted-eighth repeats."""
    t = seconds(decay * 5)
    a = TAU * frequency(note) * t
    voice = (np.sin(a + .52 * np.sin(a * 2.01) * np.exp(-t * 24)) +
             .22 * np.sin(2.003 * a) * np.exp(-t * 5) +
             .065 * np.sin(3.98 * a) * np.exp(-t * 15))
    y = voice * np.exp(-t / decay) * fade(t, .005, .05)
    add(at, y, gain, pan, .4)
    if echo:
        add(at + .375, y, gain * .23, .52, .14)
        add(at + .750, y, gain * .09, -.55, .14)


def pad(at, notes, duration, volume, swell=False):
    """A moving stereo bed. From 30 to 36 s, breathe in one long arc."""
    t = seconds(duration + .53)
    envelope = fade(t, .33, .53) ** 1.25
    if swell:
        envelope *= .22 + .86 * np.sin(np.pi * t / duration) ** 2
    for i, note in enumerate(notes):
        for side in (-1, 1):
            phase = rng.uniform(0, TAU)
            a = TAU * frequency(note) * (1 + side * .00135) * t
            a += .09 * np.sin(t * 2.05 + phase)
            y = (np.sin(a + phase) + .19 * np.sin(2 * a + phase)
                 + .075 * np.sin(3 * a + phase))
            add(at, y * envelope, volume * (.94 ** i), side * .69, .35)


def bass(at, note, length, gain):
    t = seconds(length)
    a = TAU * frequency(note) * t
    y = (np.sin(a) + .41 * np.sin(2 * a) + .16 * np.sin(3 * a) +
         .09 * np.sin(4 * a) * np.exp(-t * 7))
    add(at, y * fade(t, .018, .14) * np.exp(-t * .8), gain, wet=.025)


def thump(at, gain):
    t = seconds(.29)
    phase = TAU * (56 * t + 106 * .026 * (1 - np.exp(-t / .026)))
    y = np.sin(phase) * np.exp(-t * 15) * fade(t, .003, .05)
    add(at, y, gain, wet=0)


def tick(at, gain, pan, rim=False):
    t = seconds(.115 if rim else .07)
    noise = rng.standard_normal(len(t))
    y = np.convolve(noise, [.2, .4, 0, -.4, -.2], mode="same")
    if rim:
        y = y * .43 + np.sin(TAU * 580 * t) + .4 * np.sin(TAU * 839 * t)
    add(at, y * np.exp(-t * (53 if rim else 79)) * fade(t, .001, .02),
        gain, pan, .18)


# One beat every 500 ms. A change of harmony marks each editorial cut.
D = (38, (57, 61, 64, 66))
E = (40, (56, 59, 64, 66))
FS = (42, (57, 61, 64, 68))
A = (33, (56, 59, 61, 64))
BM = (35, (54, 57, 61, 62))
CS = (37, (56, 59, 61, 64))


def arrange():
    # Start, chord, pulse intensity.
    bars = [
        (0, D, .00), (2, E, .34), (4, FS, .70), (6, D, .67), (8, A, .68),
        (10, BM, .72), (12, CS, .76), (14, D, .81), (16, A, .84),
        (18, E, .91), (20, FS, 1.), (22, D, 1.), (23, BM, .86),
        (25, FS, .72), (27, D, .54), (29, E, .31),
        (30, D, .00), (36, D, .77), (38, E, .86), (40, A, .66),
        (41, A, .00), (44, A, .00),
    ]
    for (at, (root, chord), amount), (stop, _, _) in zip(bars, bars[1:]):
        length = stop - at
        pad(at, chord, length, .038 if at == 30 else .026, at == 30)
        if amount == 0:
            bass(at, root, min(length, 2.), .12)
            continue
        for offset, scale, accent in [(0, .56, 1), (.77, .21, .6),
                                      (1, .40, .87), (1.51, .39, .65)]:
            if offset < length:
                bass(at + offset, root, scale, (.09 + .13 * amount) * accent)
        thump(at, .26 * amount)
        if length > 1 and amount > .52:
            thump(at + 1.25, .195 * amount)
        for i in range(length):
            tick(at + .25 + i, .062 * amount, -.32)
            tick(at + .505 + i, .058 * amount, .1, True)
            tick(at + .752 + i, .05 * amount, .38)
        if 16 <= at < 25:
            for offset in (.88, 1.63, 1.88):
                if offset < length:
                    tick(at + offset, .04 * amount, -.5)
        for i, tone in enumerate((1, 2, 3, 2, 0, 1, 3, 2)[:length*4]):
            if i % 2 == 1 or amount >= .7:
                keys(at + .25*i, chord[tone], .046 * amount,
                     .28 if i % 2 else -.28, .14, False)

    # Opening signature, paired comparisons, movement and rising density.
    phrases = [
        (0, [(0, 69), (.375, 73), (.75, 71), (1.5, 64), (2.5, 66), (3, 68)]),
        (4, [(0, 73), (.375, 69), (1, 66), (2, 73), (2.375, 69), (3, 64),
             (4, 71), (4.75, 69), (5.5, 64)]),
        (10, [(0, 66), (.75, 69), (1.375, 73), (2, 68), (2.75, 71),
              (3.375, 76), (4, 69), (4.75, 73), (5.375, 76)]),
        (16, [(0, 73), (.375, 71), (1, 69), (1.5, 64),
              (2, 71), (2.375, 68), (3, 71), (3.5, 76),
              (4, 73), (4.375, 76), (4.75, 78), (5.5, 76), (6, 73)]),
        (23, [(0, 74), (.5, 73), (1, 69), (2, 73), (2.75, 69),
              (3.5, 68), (4, 66), (5.25, 64), (6, 59)]),
        (30, [(0, 62), (1.5, 69), (2.25, 73), (3, 76), (4.5, 69)]),
        (36, [(0, 69), (.375, 73), (.75, 71), (1.5, 64), (2, 71),
              (2.75, 76), (3.5, 71), (4, 69)]),
    ]
    for at, notes in phrases:
        for i, (offset, note) in enumerate(notes):
            keys(at + offset, note, (.124 if i == 0 else .091) *
                 (.74 if at == 30 else 1), .16 * (-1) ** i,
                 .68 if at == 30 else .32)
    # Soft three-count and a resolved A major add9 chord.
    for at in (41, 42, 43):
        keys(at, 76, .109, 0, .15, False)
        bass(at, 45, .4, .078)
    for i, note in enumerate((45, 52, 61, 71, 81)):
        keys(44 + .021*i, note, .14 - i*.012, .2*(-1)**i, .41, False)


def render():
    arrange()
    for i in range(16):
        delay = round(SR * (.023 + i * .033 + rng.uniform(0, .015)))
        mix[delay:] += room[:-delay, ::-1 if i % 2 else 1] * (
            rng.choice([-1, 1]) * .28 * np.exp(-i * .19))
    mix[-int(SR * .4):] *= np.linspace(1, 0, int(SR * .4))[:, None] ** 2
    masters = np.tanh(mix * 1.6)
    masters *= .79 / np.max(np.abs(masters))
    output = Path(".work/score.wav")
    output.parent.mkdir(exist_ok=True)
    with wave.open(str(output), "wb") as wav:
        wav.setparams((2, 2, SR, len(mix), "NONE", "PCM"))
        wav.writeframes(np.rint(masters * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    render()
