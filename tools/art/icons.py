import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *;from flowers import S,T,at,frame
def lathe(m,prof,F=None,n=40):
    vs=[(cos(2*pi*j/n)*r,sin(2*pi*j/n)*r,z) for r,z in prof for j in range(n)];k=len(prof)
    fs=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]
    fs+=[tuple(range(n))[::-1],tuple(range((k-1)*n,k*n))];return add('l',vs,fs,m,F,[z for r,z in prof for j in range(n)])
UP=V((0,0,1));look=CAM
def coin():
    F=frame((0,0,.0),look+S*-.35+UP*.15);g=mat('#ffb411',metal=.35,rough=.28,sss=0,coat=.6);d=mat('#f08c00',metal=.35,rough=.3,sss=0);l=mat('#ffd84d',metal=.3,rough=.25,sss=0,coat=.6)
    lathe(d,[(.62,-.1),(.68,-.06),(.68,.06),(.62,.1)],F);lathe(g,[(.6,.08),(.63,.12),(.56,.14),(.52,.1),(.5,.09)],F)
    for i in range(6):petal(l,F@M.Rotation(i*pi/3+.3,4,'Z')@M.Translation((.04,0,.12)),L=.36,W=.13,lift=.15,bend=.3,peak=.65,tip=.55,thick=.05)
    ball(d,(0,0,.15),.1,(1,1,.6),F)
def glass():
    F=M.Translation((0,0,-.62))@M.Rotation(.0,4,'Z');w=mat('#0b84e0','#4cc3ff',rough=.1,sss=0,coat=1);gl=mat('#eaf8ff',rough=.05,sss=0,coat=1,alpha=.18);top=mat('#7fd8ff',rough=.1,sss=0,coat=1)
    lathe(w,[(.3,.08),(.36,.1),(.45,.86)],F);lathe(top,[(.45,.86),(.44,.88)],F)
    o=lathe(gl,[(.34,0),(.38,.03),(.52,1.2),(.5,1.22)],F);o.data.polygons[-1].use_smooth=False
    import bmesh;b=bmesh.new();b.from_mesh(o.data);b.faces.ensure_lookup_table();b.faces.remove(b.faces[-1]);b.to_mesh(o.data)
    tube(mat('#ffffff',rough=.1),[F@V((cos(i*pi/12)*.515,sin(i*pi/12)*.515,1.215)) for i in range(25)],.022)
    ball(mat('#ffffff',rough=.1),tuple(V((0,0,.2))+T*.42-S*.24),.04,(1,1,3.2))
def dumbbell():
    F=frame((0,0,0),S+UP*.45+T*.1);b=mat('#d8dde8',metal=.8,rough=.25,sss=0);p=mat('#ff4a5a',rough=.35,coat=.5);q=mat('#c81f45',rough=.35,coat=.5)
    lathe(b,[(.09,-.82),(.1,-.8),(.1,.8),(.09,.82)],F)
    for s in(-1,1):
        def pl(m,a,h,r):
            z=sorted((s*a,s*(a+h)));lathe(m,[(r-.07,z[0]),(r,z[0]+.05),(r,z[1]-.05),(r-.07,z[1])],F)
        pl(q,.3,.18,.46);pl(p,.49,.16,.36)
def sun():
    F=frame((0,0,0),look);y=mat('#ffb300','#ffe04a',emit=.15);r=mat('#ff9500','#ffc02e')
    for i in range(10):petal(r,F@M.Rotation(i*pi/5,4,'Z')@M.Translation((.42,0,0)),L=.36,W=.13,lift=.05,bend=.1,peak=.35,thick=.12)
    ball(y,(0,0,.05),.46,(1,1,.7),F);c=mat('#ff7a6b');k=mat('#4a2a1a',rough=.2)
    for d in(-1,1):ball(k,(d*.15,.04,.36),.05,(1,1.25,.6),F);ball(c,(d*.27,-.08,.31),.06,(1.2,.8,.5),F)
    tube(k,[F@V((-.09,-.07,.375)),F@V((0,-.13,.375)),F@V((.09,-.07,.375))],.018)
def moon():
    F=frame(S*.16,look,.0)@M.Rotation(-.35,4,'Z');m=mat('#8f7bff','#d9ccff',emit=.12);vs=[];n=30
    pts=[]
    R=.62
    for i in range(n+1):a=-pi*.62+pi*1.24*i/n;w=.27*max(.02,cos((i/n-.5)*pi))**.6;pts.append((V((-cos(a)*(R-w*.55),sin(a)*(R-w*.1),0)),w))
    c=bpy.data.curves.new('m','CURVE');c.dimensions='3D';c.bevel_depth=1;c.bevel_resolution=8;c.use_fill_caps=True;sp=c.splines.new('POLY');sp.points.add(n)
    for q,(p,w) in zip(sp.points,pts):q.co=(*(F@p),1);q.radius=w
    o=bpy.data.objects.new('m',c);bpy.context.scene.collection.objects.link(o);c.materials.append(mat('#a994ff',emit=.12))
    for x,y,r in((.22,.2,.16),(.42,-.22,.1)):
        st=mat('#ffc21a','#ffe37a',emit=.3)
        for i in range(5):petal(st,F@M.Translation((x,y,.1))@M.Rotation(i*2*pi/5+.3,4,'Z'),L=r*1.3,W=r*.62,lift=0,bend=0,peak=.3,thick=.1)
def check():
    F=frame((0,0,0),look);g=mat('#2fbf4a','#5fe06a',coat=.5);lathe(g,[(.5,-.1),(.62,-.04),(.62,.06),(.5,.13)],F);tube(mat('#ffffff'),[F@V((-.27,0,.16)),F@V((-.07,-.2,.16)),F@V((.3,.22,.16))],.075)
def lock():
    F=frame((0,0,-.1),look+S*-.2);F=F;b=mat('#ffbe2e',rough=.35,coat=.5);m=mat('#c9cfdb',metal=.7,rough=.25,sss=0);k=mat('#7a4310')
    ball(b,(0,-.12,0),.46,(1,.84,.5),F);tube(m,[F@V((-.26,.15,0)),F@V((-.25,.45,0)),F@V((0,.68,0)),F@V((.25,.45,0)),F@V((.26,.15,0))],.075);ball(k,(0,-.06,.2),.09,(1,1,.6),F);ball(k,(0,-.2,.2),.05,(1,2,.6),F)
if __name__=='__main__':
    for k in sys.argv[1:]:
        random.seed(3);s=reset(samples=48);camera(s,V((0,0,0)),1.6,256,256);globals()[k]();render(f'out/i-{k}.png')
