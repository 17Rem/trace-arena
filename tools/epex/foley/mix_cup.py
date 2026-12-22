"""Regenerate cup.wav from the CC0 coffee_cup_spoon.wav HQ MP3 preview.
Run with the downloaded local path as the only argument. Needs numpy and ffmpeg.
"""
from pathlib import Path
import subprocess
import sys
import wave

import numpy as np

fs=48000
def wave10(p):
    raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(p),'-vn','-ac','1','-ar',str(fs),'-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4').astype(float)

def strike(file,peak,ratio=1,cutoff=6400):
    # Extract only the attack plus clean ringout. Start with sub-ms preroll.
    y=wave10(file)
    i=round((peak-.009)*fs); pre=y[i:i+round(fs*.011)]
    start=i+max(0,np.flatnonzero(abs(pre)>.095*np.max(abs(pre)))[0]-19)
    y=y[start:start+round(.21*fs)]
    v=np.interp(np.arange(round(fs*.190))*ratio,np.arange(len(y)),y,right=0)
    v*=np.minimum(1,np.arange(len(v))[::-1]/(fs*.022))
    bins=np.fft.rfftfreq(16384,1/fs)
    eq=(1-np.exp(-(bins/650)**4))*np.exp(-(bins/cutoff)**6)
    v=np.fft.irfft(np.fft.rfft(v,n=16384)*eq)[:len(v)]
    return v/np.max(abs(v))

def shape(v,drive=1.35):
    t=np.arange(len(v))/fs
    a=np.minimum(1,np.minimum(t/.0003,t[::-1]/.035))
    y=np.tanh(v*drive)*a
    bins=np.fft.rfftfreq(16384,1/fs)
    band=.5+.5*np.cos(np.clip((bins-8650)/2600,0,1)*np.pi)
    w=np.fft.irfft(np.fft.rfft(y,n=16384)*band)[:len(v)]
    w*=np.minimum(1,np.minimum(t/.00017,t[::-1]/.002))
    return w/np.max(abs(w))
def shift(v,d):
    n=round(fs*d)
    return np.pad(v,(n,0))[:len(v)]

if __name__ == '__main__':
    source=Path(sys.argv[1])
    rim=strike(source,.054,.922,5700)
    body=strike(source,7.208,.84,5800)
    ring=strike(source,4.852,.983,6400)
    y=shape(rim+.51*shift(body,.006)+.38*shift(ring,.0053),1.25)
    with wave.open(str(Path(__file__).with_name('cup.wav')),'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(fs//2)
        w.writeframes((np.clip(y[::2],-1,1)*32767).astype('<i2').tobytes())
