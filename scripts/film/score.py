"""Web3 Cities • 100 beats. Procedural minimal techno at 14 video frames per beat."""
from pathlib import Path
import sys
import wave
import numpy as np

SR = 48_000
BEAT = 14 / 30
N = round(100 * BEAT * SR)
TAU = np.pi * 2
rng = np.random.default_rng(20261212)
kick, bass, drums, synth, send, fx = [np.zeros((N, 2)) for _ in range(6)]


def seconds(length):
    return np.arange(round(length * SR)) / SR


def fade(t, attack, release):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def put(track, beat, x, pan=0):
    start = round(beat * BEAT * SR)
    x = x[:N-start]
    if x.ndim == 1:
        x = x[:, None] * np.sqrt([1 - pan, 1 + pan])
    track[start:start+len(x)] += x


def noise(t, low, high):
    bins = np.fft.rfftfreq(len(t), 1 / SR)
    color = (1 - np.exp(-(bins / low)**4)) * np.exp(-(bins / high)**4)
    signal = np.fft.irfft(np.fft.rfft(rng.standard_normal(len(t))) * color, len(t))
    return signal / np.std(signal)


def thud():
    # A click, a steep sweep, then a short saturated body landing on G.
    t = seconds(.247)
    p = TAU * (49*t + 1.64*(1-np.exp(-t/.016)) + .61*(1-np.exp(-t/.0014)))
    body = np.sin(p) + .21*np.sin(2*p+.5)*np.exp(-22*t) + .083*np.sin(3*p)
    skin = .39*noise(t, 1000, 9000)*np.exp(-385*t)
    return np.tanh(1.79*(body+skin)*np.exp(-15.8*t)) * fade(t, .00032, .081)


def roll(at, note, velocity, color, slide=0):
    # The bass finishes its release before the next sixteenth. Keep sub mono.
    t = seconds(.117)
    f = hz(note)
    p = TAU*f*(t + .006*(1-np.exp(-t/.012))*(.2+slide))
    env = np.exp(-t * 10)
    x = np.sin(p) + .49*np.sin(2*p+.29) + .22*np.sin(3*p-.6)
    for i in range(4, 26):
        x += 1.62/i * np.sin(i*p+.19) * np.exp(-t*i*2.7) * color
    growl = np.sin(3*p + color*env*2.4*np.sin(4*p)) + .61*np.sin(4*p)
    body = 1.07*np.tanh(1.7*x) + .32*growl
    put(bass, at, velocity*body*env*fade(t, .0028, .019))


def metal(at, velocity, pan, decay):
    t = seconds(.25)
    phases = rng.random(6)
    alloy = sum(np.sin(TAU*(f*t+ph)) for ph, f in
                zip(phases, [5036, 6285, 7251, 7734, 9340, 11104])) / 4
    x = .77*noise(t, 5100, 12900)+.23*alloy
    env = np.exp(-t/decay) + .27*np.exp(-t/.004)
    put(drums, at, 1.24*velocity*np.tanh(x)*env*fade(t, .00055, .045), pan)


def rim(at, v, pan=0):
    t = seconds(.1)
    x = .32*noise(t, 1700, 5100)*np.exp(-t*205)
    for i, f in enumerate([444, 816, 1196, 1790]):
        x += .5*np.sin(TAU*f*t)*np.exp(-t*(56+19*i))
    put(drums, at, 1.64*v*x*fade(t, .0007, .015), pan)


def snap(at, v):
    t = seconds(.27)
    env = sum(np.exp(-np.abs(t-s)*415) for s in [.004, .012, .021, .029])
    env += .43*np.exp(-np.abs(t-.034)*26)
    for pan in [-.54, .54]:
        x = .65*noise(t, 740, 3300) + .35*noise(t, 3400, 8500)
        put(drums, at, 1.72*v*np.tanh(x)*env*fade(t, .001, .042), pan)


def stab(at, note, v, cutoff, decay, pan=0, chord=False):
    # Detuned, filtered saw pair. The moving spectral peak gives the short
    # notes an attack while leaving space for the hats and UI transients.
    t = seconds(min(2, decay*6))
    voices = [0, 7, 10, 15] if chord else [0]
    x = np.zeros_like(t)
    for interval in voices:
        frequency = hz(note+interval)
        p = TAU*frequency*(t+.00027*(1-np.exp(-t/.008)))
        filt = 320 + 1.6*cutoff*np.exp(-t/(.62*decay))
        for n in range(1, min(29, int(12500/frequency))):
            ratio = n*frequency/filt
            amp = (1+2.2*np.exp(-((ratio-.82)/.21)**2)) / (n*(1+ratio**5))
            x += amp*(np.sin(n*p)+.74*np.sin(n*p*1.005+.44))
    x = v*(.83*np.tanh(x*.6/np.sqrt(len(voices)))+.063*x/np.sqrt(len(voices))) * np.exp(-t/decay)*fade(t, .0028, .044)
    put(synth, at, x, pan)
    put(send, at, x, pan)
    for delay, gain in [(.75, .36), (1.5, .15), (2.25, .085)]:
        put(synth, at+delay, gain*x, (-.58 if delay == 1.5 else .58))


def sweep(at, length, level):
    t = seconds(length*BEAT)
    u = t/t[-1]
    x = noise(t, 220, 1050)*(1-u) + .51*noise(t, 1500, 7200)*u
    x *= level*fade(t, .02, .014)*u**2
    put(fx, at-length, x[:, None]*np.sqrt(np.stack([1.66-1.32*u, .34+1.32*u], axis=1)))


def drive(beat):
    if beat < 4:
        return .72
    if beat in [12, 13, 14, 15, 54, 55, 74, 75] or beat > 95:
        return 0
    return 1


hit = thud()
for b in range(96):
    power = drive(b)
    if power:
        put(kick, b, .674*power*hit)
    if b < 4 or power == 0:
        continue
    # Four-beat call and response. Build a little swing into the inside notes.
    bright = np.interp(b, [4, 11, 16, 32, 48, 56, 68, 73, 76, 90, 96],
                       [.26, .85, .42, .94, .46, 1, .62, .15, 1.18, 1, .32])
    pattern = [(31, 31, 31), (31, 31, 43), (31, 31, 31), (34, 31, 29)]
    notes = pattern[b % 4]
    if b % 8 == 7:
        notes = (31, 31, 38)
    for i, vel in enumerate([.267, .39, .219]):
        if i == 2 and b % 8 in [2, 4]:
            continue
        roll(b+[.265, .5, .764][i], notes[i], vel, bright, .76 if i==2 else .02)

    if b >= 8 and b % 2:
        snap(b+.009, .116 if b<56 else .136)
    if b >= 8:
        metal(b+.5, .15 if b < 76 else .17, -.08, .045 if b<32 else .068)
    if b >= 16:
        metal(b+.268, .052, -.41, .011)
        metal(b+.77, .077 if b % 4 == 2 else .047, .47, .018)
        if b%4 in [0, 2]:
            rim(b+.761, .119 if b%4==0 else .084, .34)
        if b%4 == 3:
            rim(b+.264, .122, -.33)
    if 56 <= b < 68 or 76 <= b < 92:
        metal(b+.02, .079, -.28, .023)
        if b%2:
            metal(b+.886, .046, .42, .018)

# A short repeating figure opens up with the skyline. Keep most of the middle
# register free on UI shots. Chord reflections hang behind the dry percussion.
for start in [0, 4, 8, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 76, 80, 84, 88, 92]:
    edge = np.interp(start, [0, 8, 16, 32, 40, 56, 68, 76, 88, 92],
                     [360, 1190, 590, 1620, 650, 1910, 450, 2220, 1580, 590])
    for step, note, velocity, side in [(.51, 43, .146, -.10), (1.263, 50, .135, .23),
                                       (2.015, 43, .127, .06), (3.51, 46, .149, -.28)]:
        if start in (0, 20, 40, 68, 92) and step > 1.5:
            continue
        if start == 52 and step > 1.5:
            continue
        if start%8==4 and note==46:
            note=41
        stab(start+step, note, velocity, edge*rng.uniform(.77, 1.15), .104, side)

for at, root, v in [(0, 43, .25), (4, 43, .18), (10.5, 46, .18), (12, 41, .21),
                    (16, 43, .21), (20, 43, .22), (26.75, 43, .18), (32, 43, .27),
                    (37.5, 46, .21), (40, 41, .23), (46.25, 41, .13), (48, 43, .19),
                    (53.5, 46, .24), (68, 43, .24), (71.5, 41, .18), (76, 43, .31),
                    (79.5, 43, .17), (82, 46, .22), (86, 41, .27), (89.5, 41, .21)]:
    stab(at, root, v, 1140 if at < 76 else 1830, .34, -.08, chord=True)
for i, root in enumerate([43, 43, 46, 41, 41, 43]):
    stab(56+i*2, root, .24, 900+210*i, .215, chord=True)

# The opening trade ticks accelerate into the beat. Five dry mechanical clicks
# identify two menu actions in each flow and the take-off.
for j in range(16):
    rim(.04+3.89*(j/16)**.81, .052+.019*(j%3), -.53+j/15)
for b in [28, 31+8/14, 50, 55, 75]:
    t = seconds(.07)
    x = .35*noise(t, 900, 6300)*np.exp(-410*t)
    x += (.44*np.sin(TAU*645*t)+.18*np.sin(TAU*1300*t))*np.exp(-125*t)
    x *= fade(t, .0003, .016)
    put(fx, b, .48*x)
    put(fx, b+.061, .25*x)
for b in [12, 14, 15, 54, 74]:
    rim(b+.5, .15, -.28)
    rim(b+.766, .095, .14)
for b, length, level in [(7.9, 2, .041), (15.98, 3.36, .061), (32, .85, .042),
                          (56, 3.3, .064), (76, 3.5, .08), (92, 3.65, .072)]:
    sweep(b, length, level)

# A short drop to street level. The motor and road move through the stereo field.
t = seconds(4*BEAT)
u = t/t[-1]
road = .038*noise(t, 290, 1150) + .032*np.sin(TAU*(137*t+32*t*t))
put(fx, 82, (road*np.sin(np.pi*u)**2)[:,None]*np.sqrt(np.stack([.3+1.4*u,1.7-1.4*u],axis=1)))
stab(92, 43, .29, 1620, .53, chord=True)
stab(96, 43, .31, 1280, .48, chord=True)
put(kick, 96, .674*hit)

# Diffuse the synth only. No stereo widening on the bass or reverb on the kick.
for channel in range(2):
    t = seconds(1.82)
    impulse = noise(t, 320, 4200)*np.exp(-t*3)*fade(t, .045, .18)
    impulse /= np.linalg.norm(impulse)
    size = 1 << (N+len(t)).bit_length()
    wet = np.fft.irfft(np.fft.rfft(send[:,channel],size)*np.fft.rfft(impulse,size), size)
    synth[:,channel] += wet[:N]*.48

# Quarter-note breathing in the low end and a short space before the last drop.
t = np.arange(N)/SR
phase = (np.arange(N) % round(SR*BEAT))/SR
duck = 1-.68*(np.exp(-23*phase)+np.exp(-350*(BEAT-phase)))
# Parallel mid-band drive lets the low notes survive small speakers.
freq = np.fft.rfftfreq(N, 1/SR)
def shape(x, eq):
    return np.fft.irfft(np.fft.rfft(x, axis=0)*eq[:,None], n=N, axis=0)

grit = shape(np.tanh(4*bass), (1-np.exp(-(freq/265)**4))*np.exp(-(freq/2250)**4))
synth = shape(synth, (1-np.exp(-(freq/140)**4)) * (1.46 + .90*(1-np.exp(-(freq/800)**2))))
mix = kick + drums + 1.76*fx + (.92*bass + .18*grit + synth)*duck[:,None]
mix = shape(mix, 1-np.exp(-(freq/29)**6))
mix = np.tanh(mix*1.33)*.90
mix *= fade(t, .0002, .66)[:,None]
with wave.open(str(Path(sys.argv[1])/'score.wav'),'wb') as out:
    out.setparams((2,2,SR,0,'NONE',''))
    out.writeframes(np.rint(mix*32767).astype('<i2').tobytes())
