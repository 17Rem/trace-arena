"""Render the six firing styles from dry 48 kHz PCM16 effects and ship one mono bank.

The source takes stay outside the repository. Use mix_game.py --from-game
on a released HTML to restore the exact finished bank without these takes.
"""
import argparse
from pathlib import Path
import numpy as np
from mix_game import HERE, RATE, band, read_pcm, trim, write_clip

# Milliseconds per take. Keep the order in sync with deadeye-sound.mjs.
LENGTH = dict(kx4=174, p9=540, rk9=358, sr50=920, burst=150, fan=226)
TAKES = 3


def peak(x):
    return x / max(abs(x))


def glide(t, start, end, slide, release, attack=.001):
    """A short aperiodic pitch sweep, with phase integrated over time."""
    phase = end*t + (start-end)*slide*(1-np.exp(-t/slide))
    return np.sin(2*np.pi*phase) * np.exp(-t/release) * (1-np.exp(-t/attack))


def make_shot(sources, name, take):
    n = round(RATE * LENGTH[name] / 1000)
    t = np.arange(n)/RATE
    y = np.zeros(n)
    pace = (1, .976, 1.021)[take]
    rng = np.random.default_rng(8621 + take + 113*list(LENGTH).index(name))

    def layer(key, start, length, speed, gain, low, high, delay=0):
        # Start, length and delay in ms. Vary the stereo perspective as well
        # as the take. Never pan the close-up samples before 3D placement.
        raw = sources[key]
        src = raw.mean(axis=1) if not take else raw[:, (take-1) % raw.shape[1]]
        cut = trim(src, start/1000, length/1000, min(.035, length/5200))
        offset = round(RATE*delay/1000)
        pos = np.arange(n-offset)*speed
        shot = np.interp(pos, np.arange(len(cut)), cut, right=0)
        y[offset:] += gain*peak(band(shot, low, high))

    def texture(low, high, at, duration, amplitude):
        x = band(rng.normal(size=n), low, high)
        z = np.maximum(t-at, 0)
        y[:] += amplitude*peak(x)*np.minimum(1, z/.001)*np.exp(-z/duration)

    if name == 'kx4':
        # Short, warm pneumatic piston under a distinctly electric pulse.
        # The closing contact should die out before the next 111 ms shot.
        layer('kx4', 264, 161, 1.15*pace, .29, 430, 6050)
        layer('kx4', 265, 110, .51*pace, .23, 670, 3580, 1)
        layer('rk9', [506, 1834, 5353][take], 56, 1.30, .18, 830, 6400, 40)
        y += .59*glide(t, 380*pace, 135, .008, .026)
        y += .43*glide(t, 1370*pace, 390, .014, .020)
        y += .14*glide(t, 2480*pace, 595, .011, .018)
        y += .20*glide(t, 574, 319*pace, .018, .028)
        texture(400, 2090, .001, .019, .67)
        texture(1860, 5000, .001, .007, .64)
        texture(150, 430, .003, .017, .49)
        y *= np.interp(t,[0,.025,.066,.107],[1,1,.78,.29])
    elif name in ('p9','fan'):
        # Separate a warm powder report from the hammer, cylinder, and its
        # reflected slap. Fan-fire gets a smaller case and an earlier latch.
        fan = name == 'fan'
        start = (133.8, 2774, 134)[take]
        speed = pace*(1.19 if fan else 1)
        layer('p9', start, 485, speed, .84, 76, 8100)
        layer('p9', start, 336, .84*speed, .74, 322, 6800, 1.8)
        layer('cylinder', 1907, 172, .81*pace, .63, 830, 7400)
        layer('cylinder', 417, 190, 1.6 if fan else .94, .28 if fan else .56, 540, 7800, 32 if fan else 108)
        y += .58*glide(t, 213, 80*pace, .012, .034)
        texture(125, 410, .002, .034, .67)
        texture(340, 2480, .009, .025, .39)
        texture(1440, 3700, .001, .011, .44)
        if fan:
            y *= np.interp(t,[0,.05,.095,.22],[1,.9,.32,0])
        else:
            layer('p9', start, 255, 1.2, .18, 155, 1500, 77+3*take)
            texture(130, 850, .051, .096, .23)
            layer('cylinder', 1907, 220, .63*pace, .28, 970, 6050, 254+2*take)
    elif name == 'rk9':
        # A hollow wooden report. The two groups of contacts coincide with
        # pulling down and locking the lever, even at maximum hip-fire rate.
        layer('crack', 214.6, 285, 1.18*pace, 1.32, 230, 9100)
        layer('crack', 214.5, 192, .83/pace, .43, 225, 3350, 2.3)
        layer('crack', 215, 123, 1.37, .66, 1110, 7500)
        texture(980, 4700, .0002, .018, .91)
        texture(2500, 7050, .001, .008, .42)
        texture(122, 250, .002, .029, .52)
        texture(440, 1600, .017, .034, .52)
        texture(710, 2340, .047, .046, .17)
        layer('crack', 216, 151, 1.42, .16, 550, 3000, 39+3*take)
        y += .24*glide(t, 480, 199*pace, .01, .026)
        texture(240, 610, .002, .021, .45)
        layer('rk9', (4143,506,2725)[take], 101, .78*pace, .31, 700, 7700, 70)
        layer('rk9', (1833,5352,506)[take], 112, 1.07*pace, .28, 720, 7400, 167)
        layer('rk9', 5352, 114, .68*pace, .13, 680, 2800, 165)
        texture(330, 1050, .179, .012, .095)
    elif name == 'sr50':
        # A charged sniper shot opens with a glassy rip over a heavy kick.
        # Low thunder and an airy pitched wake separate from the dry attack.
        layer('sr50', 66, 1230, 1.18*pace, .98, 89, 9500)
        layer('sr50', 77, 750, .68*pace, .5, 43, 1150, 1)
        y += .43*glide(t, 274, 52*pace, .014, .078)
        y += .22*glide(t, 3830*pace, 226, .048, .063)
        texture(120, 620, .006, .066, .43)
        texture(56, 215, .104, .14, .27)
        y *= np.interp(t, [0,.05,.15,.37,.88],[1,1,.87,.73,.1])
    else:
        # Unscoped sniper fire keeps the beam texture, with no thunder.
        layer('sr50', 81, 237, 1.75*pace, .62, 850, 7500)
        layer('sr50', 129, 211, .79*pace, .32, 1220, 5980, 5)
        y += .32*glide(t, 3830*pace, 590, .021, .023)
        y += .19*glide(t, 1560*pace, 240, .029, .036)
        texture(240, 640, .002, .023, .64)
        texture(118, 270, .002, .022, .39)
        texture(940, 3500, .001, .011, .34)
        y *= np.interp(t, [0,.034,.08,.149],[1,1,.35,0])

    # Gentle saturation before the final anti-alias filter. Normalize per
    # variant, never per-trigger in the audio callback.
    x = band(np.tanh(1.42*y), 51, 9830)
    x *= np.minimum(1, np.minimum(t/.0004, t[::-1]/.02))
    pcm = .96*peak(x[::2])
    pcm[0] = pcm[-1] = 0
    return pcm


def render(stems, dest):
    paths = {k:stems/(k+'.wav') for k in ('kx4','p9','rk9','sr50','crack','cylinder')}
    if any(p.resolve()==dest.resolve() for p in paths.values()):
        raise ValueError('Do not overwrite a source take')
    sources = {key:read_pcm(path) for key,path in paths.items()}
    data = np.concatenate([make_shot(sources, voice, i)
                           for voice in LENGTH for i in range(TAKES)])
    write_clip(dest, np.rint(data*32767).astype('<i2').tobytes())


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('stems', type=Path, help='Directory containing the six isolated effects')
    cli.add_argument('--out', type=Path, default=HERE/'duel.wav')
    args = cli.parse_args()
    render(args.stems, args.out)
