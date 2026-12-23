"""Generate an original plate for every material using the corresponding Claude Drawing class."""
from catalog import ROOT, styles
import importlib,sys
import numpy as np
from PIL import Image

def draw(i):
    spec=styles[i]
    cls=getattr(importlib.import_module(spec['key']),spec['engine'])
    w,h=540,960
    dims={9:(135,240),21:(270,480),50:()}.get(i,(w,h))
    kw={9:dict(scale=4),55:dict(block=(8,8,532,952)),41:dict(scale=3),50:dict(title='MOSCOW'),47:dict(sensor=(270,480)),40:dict(cols=56),46:dict(cols=54,rows=60)}.get(i,{})
    if i==46:kw['opening']=(18,18,522,800)
    a=cls(*dims,seed=spec['seed'],**kw)
    sky,far,wall,accent=spec['palette']
    if i==1:
        a.paper();a.sun(137,160,79);a.birds([(310,113,.75),(339,127,.51),(357,110,.48)])
    if i==2:
        from watercolor import hexc
        a.paper();a.gradient_wash(-10,510,hexc('#65b4d7'),hexc('#fcdfaa'));a.stroke([(0,193),(188,129),(340,135)],41,hexc('#77c3df'),.28)
    if i==3:a.background(sky)
    if i==4:a.paper()
    if i==5:
        a.sky(horizon=382);a.cumulus(120,226,408,161);a.cumulus(481,265,261,64);a.sun_flare(0,7,.6)
    if i==6:a.fill(a.circle(123,162,100),accent)
    if i==7:
        y,x=np.mgrid[:h,:w]
        angle=np.arctan2(y-148,x-169)+1.2
        fg=np.stack([.12+.78*(np.hypot(y-148,x-169)<71),.35+.3*np.cos(angle*2)**2,.62+.19*np.sin(angle*5)],2)
        a.layer(fg,angle);a.layer(fg,angle,(18,43),(5,11),density=2)
    if i==8:
        a.bokashi(a.rect(0,0,w,h),'#285573',0,320)
        a.block(a.circle(154,154,88),accent);a.cloud_band(-60,173,207,18);a.cloud_band(215,580,97,9)
    if i==9:a.gradient(0,0,135,240,'#321b7f','#ff6d52',steps=16);a.circle(34,52,21,'#ffe47a')
    if i==10:a.backdrop(sky);a.ball(153,144,82,'#ffc177')
    if i==11:a.coat(-24,-24,564,984);a.develop()
    if i==12:a.cross(a.cells(a.circle(144,156,72)),accent)
    if i==13:a.background('#72503b',kind='wood')
    if i==14:a.board(sky)
    if i==15:a.desk();a.notebook(20,25,516,934,tabs=())
    if i==16:a.slate();a.circle(139,145,65)
    if i==17:a.sky();a.skyline()
    if i==18:a.paper(sky)
    if i==19:
        a.backdrop(top=sky);a.cloud(5,5,4);a.box(3,3,0,7,7,2)
    if i==20:a.backdrop()
    if i==21:
        a.sky()
        for j in range(13):a.ball((j%5-2)*1.12,3.8+j//5*.85,3+j%3,.53,[sky,accent,'#fff6b8'][j%3])
        return a.render()
    if i==22:a.paper(sky)
    if i==23:a.board()
    if i==24:a.backdrop(base=sky,blobs=[(120,143,280,340,'#f898b8',.8),(370,340,330,210,'#7571dc',.9)])
    if i==25:a.paper(margin=22,module=86)
    if i==26:a.sky();a.stars(n=550);a.sun(163,202,122);a.floor()
    if i==27:a.desk();return a._render(1)
    if i==28:a.rock()
    if i==29:a.wall();a.grid((0,0,w,h),38);return a.image()
    if i==30:
        a.frame(6,6,w-6,h-6,32,colour='black');return a._render(1)
    if i==31:a.wall()
    if i==32:a.desk()
    if i==33:a.sheet(margin=(12,15))
    if i==34:a.wallpaper()
    if i==35:a.paper()
    if i==36:a.paper()
    if i==37:
        a.sky([(0,sky),(1,far)]);a.burst(336,220,32);a.moon(336,220,116)
    if i==38:a.paper();return a.render()
    if i==39:a.canvas()
    if i==40:a.form()
    if i==41:a.sky();a.sun(screen=(.27,.2))
    if i==42:a.wall(ground=919)
    if i==43:a.denim()
    if i==44:
        a.box(19,19,w-19,h-19);a.circle(175,193,78);a.expose();return a.render()
    if i==45:a.paper()
    if i==46:a.write(1,1,'MSK  //  CAMERA  07')
    if i==47:a.room();return a.render()
    if i==48:a.field()
    if i==49:a.wall()
    if i==50:return a.image()
    if i==51:a.museum();return a.image()
    if i==52:a.paper()
    if i==53:a.rod(a.path([(36,63),(215,64)]),'steel',4)
    if i==54:a.wall(695)
    if i==55:a.moon(127,166,63);return a.pull()
    if i==56:a.alb[:]=[.43,.31,.38]
    if i==57:a.backdrop(sky);a.cloud(165,112,210);return a.render()
    if i==58:a.paper();a.sun(149,151,62);a.cloud(60,202,182);return a.frame(2)
    if i==59:a.paper()
    if i==60:a.desk()
    if i==61:a.field()
    if i==62:a.desk();a.sheet(20,27,500,906)
    if i==63:a.screen()
    if i==64:a.table()
    if i==65:a.ground()
    if i==66:a.paper()
    if i==67:a.sky()
    if i==68:a.paper();a.backdrop((36,63,505,510),far)
    if i==69:a.dusk_sky(horizon=475)
    if i==70:a.sheet()
    if i==71:a.page()
    if i==72:a.image_card('street',15,27,510,900)
    if i in (73,74,76,78,79,80,81):a.paper()
    if i==75:a.paper();a.sky()
    if i==77:a.ground()
    if i==82:
        a.sky();a.stars(150);a.hill(a.ridge([(-20,283),(92,181),(365,310),(560,248)]))
    if i==83:a.sky()
    return a.composite()

def make(i):
    im=draw(i)
    if not isinstance(im,Image.Image):im=Image.fromarray(np.uint8(np.clip(im,0,1)*255))
    path=ROOT/'grounds'/f'{i:02}.png'
    path.parent.mkdir(exist_ok=True)
    im.convert('RGB').resize((540,960)).save(path)
    print(i,styles[i]['key'],flush=True)
if __name__=='__main__':
    import traceback
    for v in sys.argv[1:]:
        try:make(int(v))
        except Exception:
            print('ERROR',v,flush=True);traceback.print_exc()
