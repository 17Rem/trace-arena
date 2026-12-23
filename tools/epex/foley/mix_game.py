"""Prepare two original foley recordings for the game. Never overwrites the takes."""
import argparse
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import re
import wave

import numpy as np

RATE=48000
HERE=Path(__file__).parent


def read_pcm(path):
    with wave.open(str(path),'rb') as w:
        if w.getframerate()!=RATE or w.getsampwidth()!=2:
            raise ValueError('Use a 48 kHz PCM16 source')
        a=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())
        return a.astype(float)/32768


def write_clip(dest,pcm):
    with wave.open(str(dest),'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE//2)
        w.writeframes(pcm)


def save(name,y):
    write_clip(HERE/name,(np.clip(y[::2],-1,1)*32767).astype('<i2').tobytes())


def restore_foley(html,directory=HERE):
    """Read only the two original TRACE foley clips from a local v0.12.0 build."""
    expected={
        'cup.wav':(12160,'1179406e63e47e4bee498562f89a749410952a0eec784bdb0dfa73cc2330099e'),
        'steps.wav':(30720,'a31376bfce5b03edef9946a4381ccf1f916f361cb094d8d469f68bf73939f9d9'),
    }
    data=html.read_bytes()
    clips={}
    for name,(size,digest) in expected.items():
        pattern=rb"""['"\x60]([A-Za-z0-9+/]{%d})['"\x60]"""%size
        for match in re.finditer(pattern,data):
            pcm=b64decode(match[1],validate=True)
            if sha256(pcm).hexdigest()==digest:
                clips[name]=pcm
                break
        else:
            raise ValueError('Expected TRACE v0.12.0 audio not found: '+name)
    for name,pcm in clips.items():
        write_clip(directory/name,pcm)


def band(y,low,high):
    pad=2048
    x=np.pad(y,(pad,pad))
    f=np.fft.rfftfreq(len(x),1/RATE)
    eq=(1-np.exp(-(f/low)**4))*np.exp(-(f/high)**6)
    eq*=np.clip((11500-f)/1800,0,1)
    return np.fft.irfft(np.fft.rfft(x)*eq,n=len(x))[pad:-pad]


def trim(y,start,length,fade):
    a=round(start*RATE)
    n=round(length*RATE)
    x=y[a:a+n]
    if len(x)!=n or max(abs(x))<.0001:
        raise ValueError('Check the onset times and duration of your recording')
    t=np.arange(n)/RATE
    return x*np.minimum(1,np.minimum(t/.00035,t[::-1]/fade))


def cup(take,start):
    # Choose the close mic. Remove the ultrasonic clack and room noise before
    # pitching. Each tap has its own attack, leaving space between the rims.
    a=round(start*RATE)
    m=np.argmax(np.max(abs(take[a:a+2400]),axis=0))
    x=trim(take[:,m],start,.22,.025)
    x=band(x,840,7240)
    x/=max(abs(x))
    t=np.arange(round(.190*RATE))/RATE
    def tap(rate,delay,decay):
        u=t-delay
        return np.interp(u*rate*RATE,np.arange(len(x)),x,left=0,right=0)*np.exp(-u/decay)
    y=tap(.898,0,.069)+.71*tap(1.066,.048,.107)
    y=band(np.tanh(y*2.4),720,8100)
    y=trim(y,0,.190,.042)
    return y/max(abs(y))


def steps(take,starts):
    parts=[]
    for start in starts:
        a=round(start*RATE)
        # Keep one mic per foot. Spatial placement is done by the listener.
        channel=np.argmax(np.std(take[a:a+9600],axis=0))
        x=trim(take[:,channel],start,.24,.037)
        body=band(x,85,7400)
        # A small lift around the sole scuff survives phone/laptop speakers.
        y=body+.74*band(body,850,4200)
        y=band(np.tanh(2.6*y/max(abs(y))),68,8800)
        # A quieter toe contact makes each heel-to-toe pair a single step.
        y*=np.interp(np.arange(len(y))/RATE,[0,.08,.135,.24],[1,1,.39,.30])
        y=trim(y,0,.24,.016)
        parts.append(y/max(abs(y)))
    return np.concatenate(parts)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('porcelain',type=Path,nargs='?')
    cli.add_argument('concrete',type=Path,nargs='?')
    cli.add_argument('--from-game',type=Path,help='Local TRACE v0.12.0 HTML with the two finished sound effects')
    cli.add_argument('--rim',type=float,default=.3014)
    cli.add_argument('--feet',type=float,nargs=2,default=(1.049,1.896))
    opts=cli.parse_args()
    if opts.from_game:
        if opts.porcelain or opts.concrete:cli.error('Choose either the game or a pair of recordings')
        restore_foley(opts.from_game)
        raise SystemExit(0)
    if not opts.porcelain or not opts.concrete:cli.error('Provide two recordings or --from-game TRACE.html')
    if min(opts.rim,*opts.feet)<0:cli.error('Times must be non-negative')
    for path in [opts.porcelain,opts.concrete]:
        if path.resolve() in [(HERE/name).resolve() for name in ('cup.wav','steps.wav')]:
            cli.error('Keep the original recording separate from the output clips')
    chime=cup(read_pcm(opts.porcelain),opts.rim)
    gait=steps(read_pcm(opts.concrete),opts.feet)
    save('cup.wav',chime)
    save('steps.wav',gait)
