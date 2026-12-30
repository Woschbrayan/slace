#!/usr/bin/env python3
"""Text to speech for the videos made by Slace (Kokoro, open model, runs on the CPU).
stdin: {"texts": ["scene 1", ...], "voice": "pf_dora", "lang": "pt-br", "speed": 1.0, "out": "/path/voice.wav"}
stdout: {"duration": s, "segments": [{"s": start, "e": end}, ...]}  (one segment per text, 0.35 s of silence between them)"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from phonemizer.backend import EspeakBackend

job = json.load(sys.stdin)
base = os.environ.get('KOKORO_DIR', '/root/kokoro')
k = Kokoro(os.path.join(base, 'kokoro-v1.0.onnx'), os.path.join(base, 'voices-v1.0.bin'))
sr = 24000


# Kokoro learned Portuguese with every diphthong written as ONE symbol ("ei" = A, "ai" = I, "au" = W, "tch" = one letter).
# kokoro_onnx hands them over in two pieces, and the voice sounds foreign. Measured with 3 voices and 318 words: 47 words
# misheard in pieces, 32 in the format of the training. Swapping other symbols by hand (y, r, x) made it worse: leave them.
ESPEAK = EspeakBackend('pt-br', preserve_punctuation=True, with_stress=True, tie='^', language_switch='remove-flags')
ONE = {'a^\u026a': 'I', 'a^\u028a': 'W', 'd^z': '\u02a3', 'd^\u0292': '\u02a4', 'e^\u026a': 'A', 'o^\u028a': 'O', '\u0259^\u028a': 'Q',
       's^s': 'S', 't^s': '\u02a6', 't^\u0283': '\u02a7', '\u0254^\u026a': 'Y'}


def br(text):
    p = ESPEAK.phonemize([text])[0].strip()
    for a, b in ONE.items():
        p = p.replace(a, b)
    return p.replace('^', '').replace('-', '')


gap = np.zeros(int(sr * 0.35), dtype=np.float32)
parts, segments, t = [], [], 0.0
for text in job['texts']:
    text = ' '.join(str(text).split())
    if not text:  # keep one segment per text, even an empty one
        segments.append({'s': round(t, 3), 'e': round(t, 3)})
        continue
    lang = job.get('lang', 'pt-br')
    pt = lang == 'pt-br' and not job.get('raw')
    samples, sr = k.create(br(text) if pt else text, voice=job.get('voice', 'pf_dora'), speed=float(job.get('speed', 1.0)), lang=lang, is_phonemes=pt)
    samples = np.asarray(samples, dtype=np.float32)
    segments.append({'s': round(t, 3), 'e': round(t + len(samples) / sr, 3)})
    parts += [samples, gap]
    t += (len(samples) + len(gap)) / sr
audio = np.concatenate(parts) if parts else np.zeros(sr, dtype=np.float32)
sf.write(job['out'], audio, sr)
print(json.dumps({'duration': round(len(audio) / sr, 3), 'segments': segments}))
