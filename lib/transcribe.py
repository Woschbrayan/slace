#!/usr/bin/env python3
"""Speech to text with word timestamps (faster-whisper, runs on the CPU).
Usage: transcribe.py <audio-or-video> [language]   ->   JSON on stdout: {"lang", "duration", "words": [{"w", "s", "e"}]}"""
import json
import os
import subprocess
import sys

import numpy as np

from faster_whisper import WhisperModel

path = sys.argv[1]
lang = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else None
model = WhisperModel(os.environ.get('WHISPER_MODEL', 'small'), device='cpu', compute_type='int8',
                     download_root=os.environ.get('WHISPER_MODELS') or None, cpu_threads=int(os.environ.get('WHISPER_THREADS', '2')))
# decode with ffmpeg (16 kHz mono) instead of PyAV: works with any file ffmpeg reads
raw = subprocess.run([os.environ.get('FFMPEG_BIN', 'ffmpeg'), '-nostdin', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'],
                     check=True, stdout=subprocess.PIPE).stdout
audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
segments, info = model.transcribe(audio, language=lang, word_timestamps=True, vad_filter=True, beam_size=1)
words = []
for seg in segments:
    for w in seg.words or []:
        t = w.word.strip()
        if t:
            words.append({'w': t, 's': round(w.start, 2), 'e': round(w.end, 2)})
print(json.dumps({'lang': info.language, 'duration': round(info.duration, 2), 'words': words}, ensure_ascii=False))
