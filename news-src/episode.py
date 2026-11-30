"""Weekly audio episode: the issue's five ranked papers, spoken with Kokoro-82M (af_heart).

Usage: python3 news-src/episode.py MODEL_DIR
MODEL_DIR holds kokoro-v1.0.int8.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Writes news-src/episodes/issue-<no>.mp3 and issue-<no>.txt (needs pip kokoro-onnx soundfile, and ffmpeg).
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

here = os.path.dirname(os.path.abspath(__file__))
model = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/kokoro')
data = json.loads(subprocess.check_output(['node', os.path.join(here, 'episode-script.mjs')]))
k = Kokoro(os.path.join(model, 'kokoro-v1.0.int8.onnx'), os.path.join(model, 'voices-v1.0.bin'))
parts, rate = [], 24000
for i, s in enumerate(data['sentences']):
    audio, rate = k.create(s['text'], voice='af_heart', speed=1.0, lang='en-us')
    parts += [audio, np.zeros(int(rate * s['pause']), dtype=audio.dtype)]
    print(f"{i + 1}/{len(data['sentences'])}", end='\r', flush=True)
out = os.path.join(here, 'episodes')
os.makedirs(out, exist_ok=True)
base = os.path.join(out, f"issue-{data['issue']}")
sf.write(base + '.wav', np.concatenate(parts), rate)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-ac', '1', '-b:a', '64k', base + '.mp3'], check=True)
os.remove(base + '.wav')
open(base + '.txt', 'w').write(data['plain'] + '\n')
print(f"\nwrote {base}.mp3 ({os.path.getsize(base + '.mp3') // 1024} KB, {sum(len(p) for p in parts) / rate / 60:.1f} min)")
