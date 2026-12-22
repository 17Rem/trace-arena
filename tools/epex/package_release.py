"""Package the local build for download without the unused reload recordings and cover art."""
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BUILD = ROOT/'EPEX单机版.html'
VERSION = json.loads((HERE/'package.json').read_text('utf8'))['version']
DEST = ROOT/'output'/'releases'/('v'+VERSION)
RELOAD = ('reload_in', 'reload_mag', 'reload_charge', 'reload_click')


def release_bytes(data):
    with TemporaryDirectory(prefix='trace-release-') as folder:
        for key in RELOAD:
            source = ROOT/'public/epex/assets/audio/user'/(key+'.mp3')
            original = b64encode(source.read_bytes())
            if data.count(original) != 1:
                raise ValueError('Build and local sound inputs disagree for '+key)
            clean = Path(folder)/source.name
            # Only the first 0.4 s after the transient is played for these two
            # clips. Leave a margin for the leading silence and MP3 framing.
            length = ['-t', '0.59'] if key in ('reload_in', 'reload_mag') else []
            subprocess.run([
                'ffmpeg', '-v', 'error', '-nostdin', '-i', str(source),
                '-map', '0:a:0', *length, '-map_metadata', '-1', '-map_chapters', '-1',
                '-c:a', 'copy', '-id3v2_version', '0', '-write_id3v1', '0', str(clean),
            ], check=True)
            audio = clean.read_bytes()
            if not audio or audio.startswith(b'ID3') or audio[-128:-125] == b'TAG':
                raise ValueError('Unexpected MP3 container for '+key)
            data = data.replace(original, b64encode(audio))
    return data


def package():
    if not BUILD.is_file():
        raise SystemExit('请先运行 npm --prefix tools/epex run build')
    data = release_bytes(BUILD.read_bytes())
    DEST.mkdir(parents=True, exist_ok=True)
    html = DEST/'TRACE.html'
    archive = DEST/'TRACE.zip'
    html.write_bytes(data)
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED, compresslevel=9) as z:
        z.writestr(BUILD.name, data)
    with ZipFile(archive) as z:
        if z.namelist() != [BUILD.name] or z.read(BUILD.name) != data:
            raise ValueError('Release archive verification failed')
    checks = [sha256(p.read_bytes()).hexdigest()+'  '+p.name for p in (html, archive)]
    (DEST/'SHA256SUMS.txt').write_bytes(('\n'.join(checks)+'\n').encode('ascii'))
    print('\n'.join(checks))


if __name__ == '__main__':
    package()
