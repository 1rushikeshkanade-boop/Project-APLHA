import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *;from flowers import S,T,at
from mathutils import noise as N
# usage: island.py variant night out
var,night,out=int(sys.argv[1]),sys.argv[2]=='1',sys.argv[3]
random.seed(var*10+3);s=reset(night,samples=40)
W=1140;HH=1130;camera(s,V((0,0,-1.3)),11.4,W,HH)
H=3.72
def rr(h,r,n=10):
    P=[]
    for cx,cy,a0 in((h-r,h-r,0),(-h+r,h-r,pi/2),(-h+r,-h+r,pi),(h-r,-h+r,3*pi/2)):
        for i in range(n+1):a=a0+pi/2*i/n;P.append((cx+cos(a)*r,cy+sin(a)*r))
    # fill the straight sides so the edge can wobble
    Q=[]
    for i,p in enumerate(P):
        q=P[(i+1)%len(P)];d=math.dist(p,q);k=max(1,int(d/.3));Q+=[(p[0]+(q[0]-p[0])*j/k,p[1]+(q[1]-p[1])*j/k) for j in range(k)]
    return Q
def stack(layers,m,us=None):
    vs,fs,u=[],[],[];n=len(layers[0])
    for i,L in enumerate(layers):vs+=L;u+=[i/(len(layers)-1)]*n
    for i in range(len(layers)-1):
        for j in range(n):a=i*n+j;b=i*n+(j+1)%n;fs.append((a,a+n,b+n,b))
    fs.append(tuple(range(n)));return add('s',vs,fs,m,None,u)
base=rr(H,.9);wob=lambda p,z,k:1+k*N.noise(V((p[0]*.7,p[1]*.7,z+var*5)))
G={0:('#5fb03e','#74c24c'),1:('#44a866','#59ba76'),2:('#93b53a','#a6c54b')}[var]
gm=mat(G[0],rough=.8,sss=0,coat=0);gt=mat(G[1],rough=.8,sss=0,coat=0);so=mat('#8a5530',rough=.95,sss=0,coat=0);rk=mat('#8d6b7e' if var!=2 else '#a8785c',rough=.9,sss=0,coat=0);rk2=mat('#b08c97' if var!=2 else '#c99a72',rough=.9,sss=0,coat=0)
def L(sc,z,k=0,dz=0):return [(x*sc*wob((x,y),z,k),y*sc*wob((x,y),z,k),z+dz*N.noise(V((x*1.3,y*1.3,9)))) for x,y in base]
# grass cap with a soft lip that drips over the soil
stack([L(.985,0),L(1.0,-.03),L(1.012,-.1),L(1.012,-.22,0,.16),L(.985,-.32,0,.3),L(.96,-.3,0,.3)],gm)
stack([L(.975,-.15),L(.965,-.5,.03),L(.93,-.72,.05),L(.9,-.75,.05)],so)
# rock below, broken into chunky facets
Z=[(.97,-.6),(.95,-1.15),(.86,-1.8),(.7,-2.5),(.5,-3.2),(.27,-3.8),(.06,-4.2)]
o=stack([[(x*a*(1+.16*N.noise(V((x*1.1,y*1.1,z*1.4+var)))),y*a*(1+.16*N.noise(V((x*1.1+4,y*1.1,z*1.4)))),z+.25*N.noise(V((x*.9,y*.9,z)))) for x,y in base] for a,z in Z],rk)
o.modifiers.new('d','DECIMATE').ratio=.16
for p in o.data.polygons:p.use_smooth=False
for i in range(16):
    t=random.random();a,z=.95-t*.4,-1.0-t*1.9;q=random.uniform(-pi*.75,pi*.25)-pi/4+pi/4
    m=max(abs(cos(q)),abs(sin(q)));p=(cos(q)/m*H*a*.96,sin(q)/m*H*a*.96,z);b=ball(rk2,p,random.uniform(.16,.34),(1,1,.75),seg=8,noise=.6,seed=i)
    for f in b.data.polygons:f.use_smooth=False
# planting beds: a quiet checkerboard so each place can be seen
for r in range(6):
    for c in range(6):
        if (r+c)%2==0:
            x,y=c-2.5,2.5-r;h=.5;vs=[(x+px,y+py,.006) for px,py in [(a*1,b*1) for a,b in rr(h,.09,4)]];add('t',vs,[tuple(range(len(vs)))],gt,smooth=False)
gb=mat(G[0],G[1],rough=.7,sss=0,coat=0)
def tuft(x,y,k=.2):
    for i in range(5):petal(gb,M.Translation((x,y,0))@M.Rotation(i*1.26+x,4,'Z'),L=k*random.uniform(.8,1.3),W=.03,lift=1.25,bend=.6,peak=.35,nu=5,nv=2,thick=.01)
rim=lambda:random.choice([(random.uniform(-3.4,3.4),random.choice([-3.35,3.35])),(random.choice([-3.35,3.35]),random.uniform(-3.4,3.4))])
for i in range(46):x,y=rim();x+=random.uniform(-.12,.12);y+=random.uniform(-.12,.12);tuft(x,y) if max(abs(x),abs(y))<3.6 and not(abs(x)>3.1 and abs(y)>3.1) else 0
st=mat('#b9b4c4',rough=.85,sss=0,coat=0)
for x,y,r in((-3.3,-1.6,.2),(-3.35,-1.25,.13),(1.7,-3.35,.17),(2.05,-3.3,.11),(3.35,1.2,.18)):
    ball(st,(x,y,.05),r,(1,1,.75),seg=14,noise=.4,seed=x)
def tree(x,y,k,cols,trunk='#8a5a3c'):
    t=mat(trunk,rough=.9,sss=0,coat=0);tube(t,[(x,y,0),(x+.03,y,.45*k),(x,y,.95*k)],.13*k,.08*k)
    f=mat(*cols,rough=.7,sss=.1,coat=0)
    for dx,dy,z,r in((0,0,1.35,.52),(-.33,-.2,1.12,.36),(.34,.12,1.15,.38),(.05,-.36,1.05,.34),(-.1,.3,1.2,.36),(0,0,1.72,.33)):ball(f,(x+dx*k,y+dy*k,z*k),r*k,noise=.32,seed=dx+z,seg=28)
def lamp(x,y):
    w=mat('#7a4a2c',rough=.8,sss=0);tube(w,[(x,y,0),(x,y,.55),(x,y,.95)],.045);tube(w,[(x,y,.9),(x+.12,y-.12,1.0),(x+.22,y-.22,.93)],.03)
    p=(x+.22,y-.22,.72);ball(mat('#ffc94a',tip='#ffd873',emit=5 if night else .35),p,.15,(1,1,1.1));t=mat('#0a7d86');ball(t,(p[0],p[1],p[2]+.155),.075,(1,1,.4));ball(t,(p[0],p[1],p[2]-.155),.075,(1,1,.4))
    if night:
        l=bpy.data.lights.new('l','POINT');l.energy=60;l.color=hexc('#ffb04a')[:3];l.shadow_soft_size=.2;o=bpy.data.objects.new('l',l);o.location=(p[0]+.1,p[1]-.1,.75);s.collection.objects.link(o)
def shroom(x,y,k):
    ball(mat('#fff3e2'),(x,y,.09*k),.075*k,(1,1,1.4));c=mat('#d81f3a','#ff5a5f');ball(c,(x,y,.24*k),.17*k,(1,1,.62));w=mat('#ffffff')
    for a in(0,1.3,2.5,3.9,5.2):ball(w,(x+cos(a)*.1*k,y+sin(a)*.1*k,.29*k),.028*k,seg=8)
def fence(ax,ay,bx,by,n):
    w=mat('#f3dcb6',rough=.8,sss=0,coat=0)
    for i in range(n):t=i/(n-1);x=ax+(bx-ax)*t;y=ay+(by-ay)*t;ball(w,(x,y,.2),.055,(1,1,4.2),seg=12)
    for z in(.16,.32):tube(w,[(ax,ay,z),((ax+bx)/2,(ay+by)/2,z),(bx,by,z)],.028)
if var==0:
    tree(-3.22,3.22,1.0,('#2f9e44','#8fe05a'));fence(-2.4,3.42,.6,3.42,8);lamp(3.28,3.28);lamp(-3.25,-3.2);shroom(3.3,-3.2,1.1);shroom(3.05,-3.38,.75);shroom(-3.4,1.9,.8)
elif var==1:
    tree(-3.22,3.22,1.05,('#e5588f','#ffc0d8'),'#6b4238');tree(3.28,3.2,.75,('#e5588f','#ffc0d8'),'#6b4238');lamp(-3.25,-3.2);fence(-3.42,2.3,-3.42,-.6,8);shroom(3.3,-3.2,.9)
    pk=mat('#ffb3d0')
    for i in range(34):x,y=random.uniform(-3.4,3.4),random.uniform(-3.4,3.4);(ball(pk,(x,y,.015),.045,(1.4,1,.25),seg=8) if max(abs(x),abs(y))>3.02 else 0)
else:
    tree(-3.22,3.22,1.0,('#e0670f','#ffc23d'));tree(-3.3,2.3,.6,('#d6401f','#ff9440'));lamp(3.28,3.28);lamp(-3.25,-3.2);fence(-1.6,3.42,1.6,3.42,8);shroom(3.3,-3.2,1.1);shroom(3.35,-2.85,.7)
# a little stream falls from the front edge
wt=mat('#3cc0ea','#c8f4ff',rough=.1,sss=0,coat=1,emit=.25 if night else .12)
fx=1.35 if var!=1 else -3.0
if var!=1:
    pts=[(fx,-3.0),(fx,-3.45),(fx,-3.78)];vs=[];us=[]
    prof=[(-3.12,.02,.34),(-3.4,.025,.3),(-3.68,.02,.28),(-3.84,-.08,.27),(-3.9,-.5,.27),(-3.92,-1.1,.26),(-3.93,-1.7,.23),(-3.93,-2.3,.17),(-3.93,-2.75,.06)]
    for i,(y,z,w) in enumerate(prof):
        for j in range(7):v=j/6*2-1;vs.append((fx+v*w,y-.05*(1-v*v)*(z<0),z+.012*(1-v*v)));us.append(i/8*.8+.2*(j%2))
    add('w',vs,[(i*7+j,i*7+j+1,i*7+j+8,i*7+j+7) for i in range(8) for j in range(6)],wt,None,us,sub=2)
    for d in(-.42,.42):ball(st,(fx+d,-3.42,.04),.15,(1,1,.7),seg=12,noise=.4,seed=d);ball(st,(fx+d*.95,-3.12,.03),.11,(1,1,.7),seg=12,noise=.4,seed=d+1)
render(out)
