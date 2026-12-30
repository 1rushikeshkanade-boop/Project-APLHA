import sys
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

def box(m,p,size,F=None,bevel=.05):
    x,y,z=[q/2 for q in size];vs=[(p[0]+a*x,p[1]+b*y,p[2]+c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    return add('x',vs,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,F,None,smooth=False,bevel=bevel)
FR=lambda t=-.3,u=.12:frame((0,0,0),look+S*t+UP*u)
W_='#ffffff'
def house():
    F=M.Translation((0,0,-.5))@M.Rotation(-.0,4,'Z');w=mat('#fff1d6');r=mat('#ff5a5f',coat=.4);d=mat('#0a8f99');y=mat('#ffc93a',emit=.3);t=mat('#8a4b2a')
    box(w,(0,0,.3),(.8,.8,.62),F,.06)
    vs=[(-.58,-.56,.58),(.58,-.56,.58),(.58,.56,.58),(-.58,.56,.58),(-.58,0,1.12),(.58,0,1.12)]
    add('r',vs,[(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4),(0,3,2,1)],r,F,None,smooth=False,bevel=.07)
    box(d,(0,-.41,.2),(.26,.06,.42),F,.03);ball(y,(.07,-.46,.2),.03,F=F);box(y,(.41,0,.32),(.06,.28,.26),F,.03);box(t,(.28,.22,1.0),(.16,.16,.4),F,.03)
def books():
    F=M.Translation((0,0,-.45));pg=mat('#fff6df',rough=.8)
    for i,(c,h,w,x,t) in enumerate((('#ff5a5f',.95,.26,-.36,0),('#ffb81f',1.08,.24,-.09,0),('#0a9aa5',.9,.28,.3,.2))):
        G=F@M.Rotation(-pi/4+pi/4,4,'Z')@M.Translation(S*x)@M.Rotation(pi/4,4,'Z')@M.Rotation(t,4,'Y')
        m=mat(c,coat=.4);box(m,(0,0,h/2),(w,.72,h),G,.05);box(pg,(0,.02,h/2+.03),(w-.09,.66,h),G,.01);g=mat('#fff3c4')
        for z in(.2,.75):box(g,(0,-.362,h*z),(w-.02,.02,.05),G,.005)
def calendar():
    F=FR();w=mat('#fffaf0');r=mat('#ff5a5f',coat=.4);k=mat('#5b4a8a');g=mat('#2fbf4a',coat=.4)
    box(w,(0,-.05,0),(1.05,1.05,.18),F,.09);box(r,(0,.38,.02),(1.09,.3,.2),F,.08)
    for x in(-.28,.28):tube(k,[F@V((x,.42,.1)),F@V((x,.6,.16)),F@V((x,.62,-.02))],.045)
    tube(g,[F@V((-.27,-.14,.16)),F@V((-.06,-.36,.16)),F@V((.32,.08,.16))],.085)
def bloom():
    F=FR(-.1);a=mat('#e84a8f','#ff8dbd',coat=.3);b=mat('#ff77ae','#ffc0da',coat=.3);y=mat('#ffa800','#ffe04a')
    ring(a,F,7,L=.62,W=.24,lift=.15,bend=.35,peak=.68,tip=.5,thick=.05);ring(b,F,7,.45,z0=.06,L=.42,W=.18,lift=.5,bend=.6,peak=.68,tip=.5,thick=.04);ball(y,(0,0,.14),.17,(1,1,.65),F)
def gear():
    F=FR();m=mat('#8f9bb3',metal=.45,rough=.3,coat=.4,sss=0);c=mat('#5d6a85',metal=.45,rough=.3,sss=0)
    for i in range(8):box(m,(.52,0,0),(.24,.24,.24),F@M.Rotation(i*pi/4,4,'Z'),.05)
    lathe(m,[(.46,-.12),(.52,-.07),(.52,.07),(.46,.12)],F);lathe(c,[(.3,.1),(.3,.14),(.26,.16)],F);ball(mat('#ffc93a',coat=.5),(0,0,.14),.17,(1,1,.6),F)
def palette():
    F=FR();m=mat('#c98a52',coat=.4);vs=[];n=40
    P=[(cos(2*pi*i/n)*(.66+.05*sin(4*pi*i/n)),sin(2*pi*i/n)*.56) for i in range(n)]
    add('p',[(x,y,-.07) for x,y in P]+[(x,y,.07) for x,y in P],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m,F,None,smooth=False,bevel=.04)
    for (x,y),c in zip(((-.36,.12),(-.12,.32),(.2,.3),(.42,.06)),('#ff4a5a','#ffc21a','#2fbf4a','#2f8fff')):ball(mat(c,coat=.8,rough=.2),(x,y,.09),.135,(1,1,.55),F)
    ball(mat('#6e4220'),(.05,-.2,.075),.12,(1.2,1,.2),F)
def text3(ch,m,F,size,depth=.09):
    c=bpy.data.curves.new('f','FONT');c.body=ch;c.size=size;c.extrude=depth;c.bevel_depth=.03;c.bevel_resolution=4;c.align_x='CENTER';c.align_y='CENTER'
    c.font=bpy.data.fonts.load(FONT);o=bpy.data.objects.new('f',c);bpy.context.scene.collection.objects.link(o);o.matrix_world=F;c.materials.append(m)
FONT='out/baloo.ttf' # see README
def letter():
    F=FR();text3('A',mat('#7a5cff',coat=.5),F@M.Translation((-.16,.02,0)),1.25);text3('a',mat('#ff9a1f',coat=.5),F@M.Translation((.44,-.09,.06)),.85)
def layout():
    F=FR();w=mat('#fffaf0');box(w,(0,0,0),(.95,1.2,.14),F,.08);k=mat('#0a9aa5')
    for y,l in((.38,.66),(.16,.66),(-.06,.66),(-.28,.4)):box(k if y<.3 else mat('#ff7a59'),(-.33+l/2,y,.08),(l,.1,.08),F,.03)
def spark():
    F=FR(0);y=mat('#ffb81f','#ffe37a',emit=.25,coat=.4);v=mat('#8f6bff','#c9b6ff',emit=.15,coat=.4)
    for x,yy,s,m in((-.1,-.05,.62,y),(.44,.42,.28,v),(.42,-.44,.2,v)):
        for i in range(4):petal(m,F@M.Translation((x,yy,0))@M.Rotation(i*pi/2,4,'Z'),L=s,W=s*.3,lift=0,bend=0,peak=.12,thick=.16,tip=1.2)
def phone():
    F=FR();b=mat('#3a3f63',coat=.6);sc=mat('#5fc8ff','#5fc8ff',emit=.12);box(b,(0,0,0),(.74,1.3,.16),F,.08);box(sc,(0,.03,.07),(.62,1.06,.05),F,.02)
    for i in range(5):petal(mat('#ffffff'),F@M.Translation((0,.06,.11))@M.Rotation(i*2*pi/5+.3,4,'Z'),L=.2,W=.08,lift=.1,bend=.1,thick=.03)
    ball(mat('#ffc93a'),(0,.06,.13),.055,F=F)
def hourglass():
    F=M.Translation((0,0,-.62))@M.Rotation(.0,4,'Z');w=mat('#c97a3a',coat=.5);g=mat('#dff4ff',rough=.05,sss=0,coat=1,alpha=.3);s_=mat('#ffb81f')
    for z in(0,1.18):lathe(w,[(.42,z),(.47,z+.03),(.47,z+.1),(.42,z+.13)],F)
    lathe(g,[(.36,.12),(.38,.3),(.09,.63),(.38,.98),(.36,1.18)],F);lathe(s_,[(.34,.13),(.33,.24),(.05,.46)],F);lathe(s_,[(.05,.68),(.25,.9),(.27,.92)],F)
    for i in range(3):q=i*2*pi/3+.5;tube(w,[F@V((cos(q)*.4,sin(q)*.4,.08)),F@V((cos(q)*.4,sin(q)*.4,1.22))],.035)
def book():
    F=frame((0,0,-.05),look+UP*.5);c=mat('#0a8f99',coat=.4);p=mat('#fff8e6','#ffffff',rough=.8)
    for s in(-1,1):
        n=10;vs=[];vc=[]
        for i in range(n+1):
            x=i/n*.68;z=.16*sin(pi*min(1,i/n*1.15))*(1-.35*i/n)
            for y in(-.46,.46):vs.append((s*x,y,z+.05))
            for y in(-.52,.52):vc.append((s*x*1.07,y,z*.6-.05))
        f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)];add('p',vs,f,p,F,[.7]*len(vs),solid=.09);add('c',vc,f,c,F,None,solid=.05)
        for y in(.26,.1,-.06,-.22):tube(mat('#c9b99a'),[F@V((s*.14,y,.2)),F@V((s*.35,y,.235)),F@V((s*.56,y,.165))],.013)
    box(mat('#ff5a5f'),(.1,-.4,.15),(.1,.4,.03),F,.01)
def lens():
    F=FR(0);r=mat('#ffb81f',metal=.3,rough=.25,coat=.5);g=mat('#bfeaff',rough=.05,alpha=.45,sss=0,coat=1)
    tube(r,[F@V((-.12+cos(q)*.42,.14+sin(q)*.42,0)) for q in [i*2*pi/24 for i in range(25)]],.085);lathe(g,[(.36,-.02),(.38,0),(.36,.02)],F@M.Translation((-.12,.14,0)));tube(mat('#7a5cff',coat=.5),[F@V((.2,-.18,0)),F@V((.4,-.38,0)),F@V((.56,-.54,0))],.11)
if __name__=='__main__':
    for k in sys.argv[1:]:
        random.seed(3);s=reset(samples=48);camera(s,V((0,0,0)),1.6,256,256);globals()[k]();render(f'out/i-{k}.png')
