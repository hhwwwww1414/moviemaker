"""Проверка разборчивости: whisper слушает wav-файлы. Запуск через venv montage."""
import sys, numpy as np, subprocess
from faster_whisper import WhisperModel
m = WhisperModel('medium', compute_type='int8', local_files_only=True)
for f in sys.argv[1:]:
    raw = subprocess.run(['ffmpeg','-loglevel','error','-i',f,'-f','f32le','-ar','16000','-ac','1','-'],capture_output=True).stdout
    s,_ = m.transcribe(np.frombuffer(raw,np.float32), language='ru')
    print(f.split('/')[-1], ' '.join(x.text for x in s))
