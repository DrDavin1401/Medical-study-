"""Synthesises a quiet SFX bed (soft 'pop' on every text slam, light whoosh on every text exit).
Reads sfx_times.json written by render.js, writes sfx.wav. No voiceover/music is generated."""
import json, math, random, struct, sys, wave

SR = 44100
DUR = 26.6
random.seed(7)
times = json.load(open(sys.argv[1]))
out = [0.0] * int(SR * (DUR + 0.5))

def add(t0, samples, gain):
    i0 = int(t0 * SR)
    for i, v in enumerate(samples):
        if i0 + i < len(out):
            out[i0 + i] += v * gain

def pop():
    n = int(0.14 * SR); s = []; ph = 0.0
    for i in range(n):
        t = i / SR
        f = 520 * math.exp(-t * 7) + 230            # downward pitch sweep
        ph += 2 * math.pi * f / SR
        s.append(math.sin(ph) * math.exp(-t / 0.035))
    return s

def whoosh():
    n = int(0.28 * SR); s = []; lp = 0.0
    for i in range(n):
        x = i / n
        a = 0.04 + 0.35 * x                          # cutoff sweeps up
        lp += a * (random.uniform(-1, 1) - lp)
        s.append(lp * math.sin(math.pi * x) ** 2)
    return s

P, Wh = pop(), whoosh()
for t in times['pops']:
    add(t, P, 0.55)
for t in times['whooshes']:
    add(max(0, t - 0.03), Wh, 0.45)

peak = max(abs(v) for v in out) or 1
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(struct.pack('<h', int(v / peak * 0.55 * 32767)) for v in out))
print('sfx.wav written')
