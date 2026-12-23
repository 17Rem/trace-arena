"""Prepare porcelain and footstep recordings for the game. Never overwrites the takes."""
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
    """Read only the two original TRACE foley clips from a local v0.13.0 build."""
    expected={
        'cup.wav':(12160,'29c9cdf6ee9c78b368a135f4cd111943fd2b45a5898f9aca8b5bacb92e799350'),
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
            raise ValueError('Expected TRACE v0.13.0 audio not found: '+name)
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


def cup(body,rim,knock=.283,start=.3005):
    """Two independent strikes. Both start together with the real cup wall.
    A longer bright rim for one headshot, a drier tap for rapid follow-ups.
    The game reads only the appropriate region of the mono buffer per hit.
    """
    def layer(take,at,hp,lp,rate,decay,seconds):
        i=round(at*RATE)
        if i+round(.24*RATE)>len(take):raise ValueError("Recording too short for this cup strike")
        channel=np.argmax(np.max(abs(take[i:i+1500]),axis=0))
        dry=band(trim(take[:,channel],at,.24,.015),hp,lp)
        t=np.arange(round(RATE*seconds))/RATE
        x=np.interp(t*rate*RATE,np.arange(len(dry)),dry,left=0,right=0)
        return (x/max(abs(x)))*np.exp(-t/decay)
    def strike(seconds,params):
        low,high,amount,depth,colour,decay=params
        wall=layer(body,knock,275,4700,low,.031,seconds)
        edge=layer(rim,start,1000,4900,high,decay,seconds)
        knock2=layer(body,knock,580,3600,depth,.018,seconds)
        x=band(np.tanh(1.4*(wall*amount+edge+knock2*colour)),250,6250)
        x=trim(x,0,seconds,seconds*.38)
        return x/max(abs(x))
    full=strike(.126,(1.08,.824,.32,1.49,.34,.17))
    soft=strike(.064,(1.18,.809,1.16,1.36,.57,.017))
    return np.concatenate((full,soft))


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
    cli.add_argument('body',type=Path,nargs='?')
    cli.add_argument('concrete',type=Path,nargs='?')
    cli.add_argument('--from-game',type=Path,help='Local TRACE v0.13.0 HTML with the two finished sound effects')
    cli.add_argument('--rim',type=float,default=.3005)
    cli.add_argument('--knock',type=float,default=.283)
    cli.add_argument('--feet',type=float,nargs=2,default=(1.049,1.896))
    opts=cli.parse_args()
    if opts.from_game:
        if opts.porcelain or opts.body or opts.concrete:cli.error('Choose either the game or three recordings')
        restore_foley(opts.from_game)
        raise SystemExit(0)
    if not opts.porcelain or not opts.body or not opts.concrete:cli.error('Provide three recordings or --from-game TRACE.html')
    if min(opts.rim,opts.knock,*opts.feet)<0:cli.error('Times must be non-negative')
    for path in [opts.porcelain,opts.body,opts.concrete]:
        if path.resolve() in [(HERE/name).resolve() for name in ('cup.wav','steps.wav')]:
            cli.error('Keep the original recording separate from the output clips')
    chime=cup(read_pcm(opts.body),read_pcm(opts.porcelain),opts.knock,opts.rim)
    gait=steps(read_pcm(opts.concrete),opts.feet)
    save('cup.wav',chime)
    save('steps.wav',gait)
