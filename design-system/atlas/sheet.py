from PIL import Image,ImageDraw
from pathlib import Path
import sys
def sheet(folder,start=1,end=83,w=105,n=12,dest='/tmp/atlas.jpg'):
    h=round(w*16/9)
    out=Image.new('RGB',(n*(w+3),((end-start)//n+1)*(h+18)),'#222222')
    for j in range(start,end+1):
        p=Path(folder)/f'{j:02}.png'
        if not p.exists():continue
        pos=((j-start)%n*(w+3),(j-start)//n*(h+18))
        out.paste(Image.open(p).resize((w,h)),pos)
        ImageDraw.Draw(out).text((pos[0]+2,pos[1]+h),str(j),'white')
    out.save(dest,quality=92)
if __name__=='__main__':sheet(sys.argv[1],*map(int,sys.argv[2:]))
