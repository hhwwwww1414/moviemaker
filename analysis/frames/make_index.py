"""Combine review marks with measured frame data and optional local transcripts."""
import csv
import json
from pathlib import Path
from statistics import median

root = Path(__file__).resolve().parent
clips = json.loads((root / 'index.json').read_text())
for line in (root/'beats.txt').read_text().splitlines():
    n,label = line.split(' ',1)
    if n.startswith('0') and len(n)==2:
        clip = clips[int(n)-1]
        assert clip['id']==n
        clip.update(title=label, beats=[])
    else:
        clip['beats'].append((int(n),label))


def sec(stamp):
    hh,mm,ss=stamp.replace(',','.').split(':')
    return int(hh)*3600+int(mm)*60+float(ss)


with (root/'beats.csv').open('w',newline='') as stream:
    out=csv.writer(stream)
    out.writerow('id first_frame stop_frame_exclusive start_s stop_s duration_s description'.split())
    for item in clips:
        key, fps, n = item['id'],item['fps'],item['frames']
        starts = [b[0] for b in item['beats']]+[n]
        assert starts[0]==0 and starts==sorted(set(starts))
        for (frame,desc),end in zip(item['beats'], starts[1:]):
            out.writerow([key,frame,end,round(frame/fps,4),round(end/fps,4),round((end-frame)/fps,4),desc])
        print(key, len(starts)-1,round(median([b-a for a,b in zip(starts,starts[1:])])/fps,2))
        srt = root.parent/'speech'/f'{key}.srt'
        item['speech']=[]
        if srt.exists():
            for block in srt.read_text().strip().split('\n\n'):
                _, span, *words = block.splitlines()
                item['speech'].append([*map(sec, span.split(' --> ')), ' '.join(words)])
        with (root/key/'frames.csv').open() as stream2:
            item['change'] = [float(r['changed_pct']) for r in csv.DictReader(stream2)]
        assert len(item['change'])==n
        assert all((root/key/'atlas'/f'{j//100:03}.jpg').exists() for j in range(0,n,100))
(root/'data.js').write_text('const clips='+json.dumps(clips,ensure_ascii=False)+';\n')
