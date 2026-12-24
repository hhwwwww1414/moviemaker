import sys
from pathlib import Path
import cv2 as cv,numpy as np
from ink import *
import ink,liebe
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from graphic import _tones

@lru_cache(1)
def field():
    rng=np.random.default_rng(42)
    return sum(cv.resize(rng.standard_normal((i,i)).astype('f'),(768,768),interpolation=cv.INTER_CUBIC)*(.57**j) for j,i in enumerate((9,18,36,72,144,288)))
def vapor(t):
    y,x=np.mgrid[0:216,0:384].astype('f')
    n=field()
    warp=cv.remap(n,x+100,y+t*.62,cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
    v=cv.remap(n,x*.94+y*.7+t*.71+warp*6,y*1.72-x*.89+t*.9+warp*8,cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
    return np.uint8(_tones(.48+.19*v+.07*warp,['0c0710','271027','551047','922084','c74ac6','f49deb']))
def backdrop(rgb):
    ink.canvas.drawImageRect(sk.Image.fromarray(rgb,colorType=sk.ColorType.kRGB_888x_ColorType) if rgb.shape[-1]==4 else sk.Image.fromarray(cv.cvtColor(rgb,cv.COLOR_RGB2RGBA),colorType=sk.ColorType.kRGBA_8888_ColorType),sk.Rect.MakeWH(760,428),sk.SamplingOptions(sk.FilterMode.kLinear))
def opening(f,camera=True):
    backdrop(vapor(f) if f>=66 else (vapor(f)*.24).astype("uint8"))
    if f<66:
        d=[9,5,0,0,-2,-2,-5,-5,0,0,0,0,0,7,7][f%30//2] if camera else 0
        with pose(d,d*.9):liebe.brow(f)
    elif f<144:
        t=(f-66)/78 if camera else .4
        with pose(12-35*t,6-17*t,1+.012*t):liebe.profile(f)
    else:
        t=(f-144)/71 if camera else .5
        with pose(-404-13*t,-137-16*t,1.92):liebe.profile(f)

def finish(a,f):
    small=cv.resize(a,(380,214),interpolation=cv.INTER_AREA)
    glow=cv.resize(cv.GaussianBlur(small,(0,0),5),a.shape[1::-1])
    return cv.addWeighted(a,.91,glow,.1,0)

