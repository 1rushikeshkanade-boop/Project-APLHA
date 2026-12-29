import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import lib;from lib import *;from icons import lathe
# front view; scene units are the 160 x 190 frame divided by 50, x right, z up
k=sys.argv[1];s=reset(samples=64)
for o in list(s.collection.objects):o.rotation_euler=(V((-.8,-1.25,1.5)) if o.data.energy>1 else V((1.2,-.3,.3))).to_track_quat('Z','Y').to_euler()
P=lambda x,y,d=0:V(((x-80)/50,-d/50,(190-y)/50))
def cam(x0,y0,w,h,px):
    c=bpy.data.cameras.new('c');c.type='ORTHO';o=bpy.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o;c.ortho_scale=max(w,h)/50;o.location=P(x0+w/2,y0+h/2)+V((0,-20,0));o.rotation_euler=(pi/2,0,0);s.render.resolution_x=int(w*px);s.render.resolution_y=int(h*px)
teal=mat('#0a7d86',rough=.35,coat=.5);dark=mat('#1d4650',rough=.4,coat=.3);skin=mat('#ffd98a');red=mat('#e2382f',rough=.3,coat=.7)
def rev(m,L,n=64):return lathe(m,[(r/50,(190-y)/50) for r,y in L],None,n)
if k=='body':
    cam(0,0,160,190,3)
    pa=mat('#ffc53d',rough=.55,sss=.5,coat=.1);n=pa.node_tree;p=n.nodes['Principled BSDF'];p.inputs['Emission Color'].default_value=hexc('#ffb52e');p.inputs['Emission Strength'].default_value=.22
    L=[]
    for i in range(121):
        t=i/120;y=151-107*t;a=(t-.5)*2;r=20+38*(1-abs(a)**2.6)**.62;w=abs(sin(t*pi*6));L.append((r-2.6*(1-w)**2,y))
    rev(pa,L);rev(teal,[(22,155),(26,152),(27,146),(24,143)]);rev(teal,[(27,51),(28,48),(24,39),(19,36.5)]);rev(teal,[(8,37),(8,33),(5,31)])
    tube(dark,[P(80+cos(q)*8.5,19-sin(q)*8.5) for q in [i*2*pi/16-pi/2 for i in range(17)]],.05)
elif k=='legs':
    cam(40,140,80,50,4)
    for x,d in((66,-1),(94,1)):tube(dark,[P(x,146),P(x,162),P(x,176)],.075);ball(red,P(x+d*3,178,5),.19,(1.05,1.25,.62));ball(mat('#ffffff'),P(x+d*3,183,4),.17,(1.12,1.35,.28))
elif k=='arm':
    cam(-20,-10,40,50,5);A=lambda x,y,d=0:P(x,y,d);tube(dark,[A(0,0),A(6.5,12),A(5,25)],.075);ball(skin,A(5,28,2),.165);ball(skin,A(-1,26,6),.07)
elif k=='pouch':
    cam(95,100,70,70,4);b=mat('#a4562c',rough=.7,coat=.1);g=mat('#ffb81f',metal=.3,rough=.3)
    ball(b,P(131,142),.52,(1,.8,.95),noise=.12,seed=3);rev2=[(9,122),(8,119),(13,111),(12,110)]
    o=lathe(b,[(r/50,(190-y)/50) for r,y in rev2]);o.location.x=51/50
    o=lathe(g,[(9.5/50,(190-y)/50) for y in(123.500,118.500)]);o.location.x=51/50
    F=frame(P(131,143,20),(0,-1,.1));lathe(g,[(.17,0),(.2,.03),(.2,.05),(.17,.08)],F)
    for i in range(6):petal(mat('#ffe27a'),F@M.Rotation(i*pi/3,4,'Z')@M.Translation((.01,0,.09)),L=.12,W=.05,lift=.1,bend=.2,thick=.02)
elif k=='bar':
    cam(0,-25,160,50,3);m=mat('#d8dde8',metal=.8,rough=.25);a=mat('#ff4a5a',coat=.5);c=mat('#c81f45',coat=.5);X=M.Rotation(pi/2,4,'Y')
    F=lambda x:M.Translation(P(x,0))@X
    def disc(q,x0,x1,r):lathe(q,[((r-2)/50,(x0-80)/50),(r/50,(x0+2-80)/50),(r/50,(x1-2-80)/50),((r-2)/50,(x1-80)/50)],M.Translation(P(80,0))@X)
    disc(m,2,158,3.500);disc(a,6,17,21);disc(c,18,27,15.500);disc(a,143,154,21);disc(c,133,142,15.500)
render(f'out/g-{k}.png')
