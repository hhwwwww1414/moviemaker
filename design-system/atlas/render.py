"""Rebuild one plate or the complete review collection."""
from city import City, ROOT
from catalog import styles
import sys
import time

def render(i):
    start=time.monotonic()
    c=City(i)
    im=c.assemble()
    if i in (9,12,27,30,31,40,41,43,46,48,50):
        from craft import craft
        im=craft(i,im)
    elif i in (1,2,4,7,45,64,65,66,68,70,74,76,78,79):
        from paint import paint
        im=paint(i,im)
    elif i in (11,16,20,28,33,44,47,52,53,55,59):
        from graphic import graphic
        im=graphic(i,im)
    else:
        from finish import finish
        im=finish(c)
    assert im.size==(1080,1920) and im.mode=='RGB'
    for folder in ('renders','thumbs'):(ROOT/folder).mkdir(exist_ok=True)
    im.save(ROOT/'renders'/f'{i:02}.png',compress_level=4)
    im.resize((396,704)).save(ROOT/'thumbs'/f'{i:02}.jpg',quality=92,subsampling=0)
    print(f"{i:02} {styles[i]['key']} {time.monotonic()-start:.1f}s",flush=True)
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(render,map(int,sys.argv[1:]) if len(sys.argv)>1 else styles))
