"""The order in the skill's table is the stable review ID."""
import re, json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
SKILL = ROOT/'claude-drawing'
sys.path.insert(0,str(SKILL/'lib'))
modules = re.findall(r"`lib/(\w+)\.py` · `(\w+)`",(SKILL/'SKILL.md').read_text())
styles = {}
for i,(pair,row) in enumerate(zip(modules,(ROOT/'styles.tsv').read_text().splitlines(),strict=True),1):
    name,family,note,colors=row.split('\t')
    styles[i]=dict(id=i,key=pair[0],engine=pair[1],name=name,family=family,note=note,
                   palette=['#'+v for v in colors.split()],seed=19830+i)
assert len(styles)==83
if __name__=='__main__':
    (ROOT/'catalog.js').write_text('window.CATALOG='+json.dumps(list(styles.values()),ensure_ascii=False,indent=2)+';\n')
