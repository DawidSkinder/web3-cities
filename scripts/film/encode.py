"""Mux an exact 30 fps sequence with its stereo master. Keep the website untouched."""
import json
from pathlib import Path
import subprocess
import sys

work=Path(sys.argv[1])
output=Path(sys.argv[2])
output.parent.mkdir(parents=True,exist_ok=True)
shots=json.loads(Path(__file__).with_name('film.json').read_text())
folder='vertical' if '--vertical' in sys.argv else 'frames'
frames=[work/folder/f"{shot.get('tag',shot['shot'])}_{n:04}.jpg"
        for shot in shots if shot['shot']!='old' for n in range(shot['count'])]
assert len(frames)==1400 and all(f.is_file() for f in frames)
with subprocess.Popen([
        'ffmpeg','-hide_banner','-loglevel','error','-n',
        '-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','pipe:0',
        '-i',str(work/'score.wav'),
        '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos+accurate_rnd,format=yuv420p',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
        '-c:v','libx264','-preset','medium','-threads','6','-crf','17','-maxrate','18M','-bufsize','32M',
        '-g','60','-profile:v','high','-level','4.1','-movflags','+faststart',
        '-c:a','aac','-b:a','256k','-af','volume=-2.0dB','-ar','48000',
        '-metadata','title=Web3 Cities v2','-metadata','artist=Dawid Skinder',
        str(output)],stdin=subprocess.PIPE) as encoder:
    for frame in frames:
        encoder.stdin.write(frame.read_bytes())
    encoder.stdin.close()
    if encoder.wait(): raise SystemExit(encoder.returncode)
print(output,output.stat().st_size)
