"""Check both download formats and compare decoded audio with the local build."""
import argparse
from hashlib import sha256
from zipfile import ZipFile

from lab import fresh, play
from package_release import BUILD, DEST


def sample_hashes(src, channel):
    with fresh(channel,source=src,seed=741) as p:
        p.click('#btn-settings');p.click('[data-tabbtn=audio]')
        p.wait_for_function("Object.values(__rangeGame.audio.samples||{}).flat().length===68 && !!__rangeGame.audio.footfalls")
        return p.evaluate("""async ()=>{
          const rows=Object.entries(__rangeGame.audio.samples).flatMap(([name,v])=>v.map(({buf,off},i)=>[name,i,buf,off]))
          const kit=__rangeGame.audio
          rows.push(['footfalls',0,kit.footfalls,0])
          kit.setSingleMode(true)
          for(const [id,voice] of Object.entries(kit.duelBank)){
            voice.buffers.forEach((buf,i)=>rows.push(['duel-'+id,i,buf,0]))
          }
          kit.setSingleMode(false)
          const all={}
          for(const [cat,i,buf,off] of rows){
            const cols=[off,buf.sampleRate,buf.numberOfChannels],m=cat==='reloadMag'?Math.round((off+.465)*buf.sampleRate):buf.length
            for(let k=0;k<buf.numberOfChannels;k++){
              const data=buf.getChannelData(k).slice(0,m)
              const hash=await crypto.subtle.digest('SHA-256',data)
              cols.push(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''))
            }
            all[cat+'-'+i]=[cols,buf.duration]
          }
          return all
        }""")


def verify(channel):
    html=DEST/'TRACE.html'
    with ZipFile(DEST/'TRACE.zip') as z:
        assert z.namelist()==[BUILD.name]
        assert z.read(BUILD.name)==html.read_bytes()
    lines=(DEST/'SHA256SUMS.txt').read_text('ascii').splitlines()
    assert len(lines)==2 and {s.split('  ')[-1] for s in lines}=={'TRACE.html','TRACE.zip'}
    for line in lines:
        expected,filename=line.split('  ')
        assert filename in ('TRACE.html','TRACE.zip')
        assert sha256((DEST/filename).read_bytes()).hexdigest()==expected
    original=sample_hashes(BUILD,channel)
    release=sample_hashes(html,channel)
    # Both magazine clips play for at most 0.4 s after the recorded offset.
    # Compare the whole usable interval and a short margin on every channel.
    assert len(original)==84 and original.keys()==release.keys()
    assert len([name for name in original if name.startswith('duel-')])==15
    assert original['footfalls-0'][1]==.48
    for key,(signature,duration) in release.items():
        assert signature==original[key][0],key
        if key.startswith('reloadMag-'):
            assert signature[0]+.465<duration<.7,(key,duration)
        else:
            assert duration==original[key][1],key
    with fresh(channel,source=html,seed=372) as p:
        play(p,'arena',bots=10)
        assert p.evaluate('__rangeGame.bots.length===10 && __rangeGame.player.alive')
    print(channel,'HTML and ZIP match. 68 MP3, 1 PCM and 15 synthesized buffers match. Offline game entered with 10 bots.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--channel',choices=('msedge','chrome','chromium'),default='msedge')
    verify(parser.parse_args().channel)
