from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
import subprocess, math, json
P=Path(__file__).resolve().parent
A=P/'assets'
W=H=1080
FPS=30
DURATION=24
BG='#ffffff'; INK='#202624'; MUTED='#626b67'; BLUE='#64b5f6'; PANEL='#ecf6fe'
for weight in (400,600):
    f=TTFont(A/f'inter-latin-{weight}-normal.woff2'); f.flavor=None; f.save(A/f'inter-{weight}.ttf')
fonts={}
def font(size,weight=400):
    key=(size,weight)
    if key not in fonts: fonts[key]=ImageFont.truetype(str(A/f'inter-{weight}.ttf'),size)
    return fonts[key]
def ease(x): return 1-(1-max(0,min(1,x)))**3
def lerp(a,b,t): return a+(b-a)*t
sheet=Image.open(A/'buffalo-sketches.png').convert('RGBA')
company=Image.open(A/'company-sketches.png').convert('RGBA')
def crop(img,box):
    x,y,w,h=box
    return img.crop((x,y,x+w,y+h))
art={'flag':crop(sheet,(50,470,280,330)), 'candy':crop(sheet,(330,470,280,330)), 'cereal':crop(sheet,(630,470,280,330)), 'wing':crop(sheet,(50,830,280,330)), 'weck':crop(sheet,(330,830,280,330)), 'door':crop(sheet,(930,830,280,330)), 'rocket':crop(company,(700,670,470,375)), 'project':Image.open(A/'bring-your-project.png').convert('RGBA')}
resized={}
def sticker(canvas,name,center,width,angle=0,opacity=1):
    key=(name,int(width))
    if key not in resized:
        im=art[name]; resized[key]=im.resize((int(width),round(im.height*width/im.width)),Image.Resampling.LANCZOS)
    im=resized[key]
    if angle: im=im.rotate(angle,resample=Image.Resampling.BICUBIC,expand=True)
    if opacity<1:
        im=im.copy(); im.putalpha(im.getchannel('A').point(lambda a:round(a*max(0,opacity))))
    canvas.alpha_composite(im,(round(center[0]-im.width/2),round(center[1]-im.height/2)))
def text(canvas,xy,s,size=30,weight=400,fill=INK): ImageDraw.Draw(canvas).text(xy,s,font=font(size,weight),fill=fill,stroke_width=0)
scenes=[
 (0,4,'After the event.','You met. You talked. You left with an idea.','What happens next?'),
 (4,9,'Introducing Cohorts.','Small groups. In person.','Working alongside each other over time.'),
 (9,14,'Introducing Spaces.','Places to meet and keep building.','469 Franklin is the first.'),
 (14,19,'Start with what you care about.','Start a cohort. Bring your work.','Build it from the ground up.'),
 (19,24,'A reason. And a place.','To come back. To keep working together.','Cohorts + Spaces / Buffalo Projects')]
def scene(i,u):
    canvas=Image.new('RGBA',(W,H),BG); d=ImageDraw.Draw(canvas)
    text(canvas,(72,42),'Buffalo Projects',24,600)
    text(canvas,(805,43),'What’s new',24,400,MUTED)
    # Same illustration-first, pale-blue panel used by MapIntroduction.
    d.rounded_rectangle((64,108,1016,734),radius=40,fill=PANEL)
    panel=Image.new('RGBA',(952,626),PANEL); q=ImageDraw.Draw(panel)
    if i==0:
        sticker(panel,'flag',(476,260-20*(1-ease(u/1.2))),240,angle=-5*(1-ease(u/1.2)))
        text(panel,(174,452),'The event becomes the past.',36,600)
        q.line((174,512,174+round(602*ease((u-.5)/1)),512),fill=BLUE,width=5)
    elif i==1:
        q.ellipse((126,405,826,970),fill='white',outline=INK,width=3)
        q.ellipse((239,515,327,541),outline=INK,width=2);q.arc((612,461,692,500),0,310,fill=INK,width=2)
        for name,xy,w,angle,delay in [('wing',(115,305),145,22,0),('weck',(836,320),150,-12,.12),('cereal',(270,105),145,12,.2),('candy',(692,105),145,-17,.3),('flag',(680,436),122,-9,.1)]:
            e=ease((u-delay)/1.6); sticker(panel,name,(xy[0],xy[1]-35*(1-e)),w,angle, e)
        e=ease(u/3.1); x=lerp(-80,476,e); y=lerp(80,354,e)-160*math.sin(math.pi*e)
        q.ellipse((428,458,522,474),fill=(32,38,36,round(30*e)))
        if e<.98:
            for dx in (-12,0,12):q.line((x+dx,y+95,x+dx*1.6,y+120+25*(1-e)),fill=BLUE,width=4)
        sticker(panel,'rocket',(x,y),258,angle=lerp(-60,0,e))
    elif i==2:
        e=ease(u/1.2)
        # Original 469 door sketch from the What’s New asset sheet.
        sticker(panel,'door',(476,300+50*(1-e)),360,opacity=e)
        text(panel,(323,520),'469 Franklin',42,600)
    elif i==3:
        e=ease(u/1.4)
        sticker(panel,'project',(476,315+40*(1-e)),570,opacity=e)
    else:
        e=ease(u/1.2)
        sticker(panel,'rocket',(285,275-30*(1-e)),265,opacity=e)
        sticker(panel,'door',(660,280+30*(1-e)),270,opacity=e)
        text(panel,(440,260),'+',52,400,MUTED)
        text(panel,(320,490),'Keep building.',44,600)
    canvas.alpha_composite(panel,(64,108))
    # Clip the panel's contents to its original rounded geometry.
    mask=Image.new('L',(W,H),0); md=ImageDraw.Draw(mask);md.rounded_rectangle((64,108,1016,734),radius=40,fill=255)
    pure=Image.new('RGBA',(W,H),BG);pure.alpha_composite(canvas)
    # Repaint outside corner pixels only.
    for x,y in [(64,108),(976,108),(64,694),(976,694)]:
        patch=Image.new('RGBA',(40,40),BG)
        patch=Image.composite(canvas.crop((x,y,x+40,y+40)),patch,mask.crop((x,y,x+40,y+40)))
        canvas.paste(patch,(x,y))
    _,_,title,l1,l2=scenes[i]
    offset=round(12*(1-ease(u/.55)))
    size=48 if i==3 else 58
    text(canvas,(80,777+offset),title,size,600)
    text(canvas,(80,861+offset),l1,30,400,MUTED)
    text(canvas,(80,907+offset),l2,30,400,MUTED)
    for j in range(5):
        x=80+j*24; d.ellipse((x,1005,x+7,1012),fill=INK if j==i else '#cad1ce')
    text(canvas,(863,993),f'{i+1:02d} / 05',20,400,MUTED)
    return canvas.convert('RGB')
def frame(t):
    i=next((i for i,(a,b,*_) in enumerate(scenes) if a<=t<b),4)
    a=scenes[i][0];im=scene(i,t-a)
    if i and t-a<.32: im=Image.blend(scene(i-1,scenes[i-1][1]-scenes[i-1][0]),im,ease((t-a)/.32))
    return im
for i,(a,b,*_) in enumerate(scenes):frame(a+(b-a)*.75).save(P/f'scene-{i+1}.jpg',quality=94)
frame(7.8).save(P/'poster.jpg',quality=95)
cmd=['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(P/'buffalo-projects-whats-new.mp4')]
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for n in range(FPS*DURATION):
    proc.stdin.write(frame(n/FPS).tobytes())
    if n%150==0:print(f'{n/FPS:.0f}s rendered',flush=True)
proc.stdin.close();code=proc.wait()
if code:raise SystemExit(code)
(P/'script.json').write_text(json.dumps([dict(start=a,end=b,title=title,lines=[l1,l2]) for a,b,title,l1,l2 in scenes],indent=2))
print('Export complete',flush=True)
