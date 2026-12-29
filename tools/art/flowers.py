import sys
from lib import *
R3=lambda a,z=0,r=1:V((cos(a)*r,sin(a)*r,z))
S=V((1,1,0)).normalized() # screen right
T=V((1,-1,0)).normalized() # toward the viewer
def at(x,z,y=0):return S*x+T*y+V((0,0,z)) # x right on screen, z up, y toward viewer
def face(x=0,up=.75):return (T+V((0,0,up))+S*x)
def greens():return mat('#2f8f3e','#7fd45a',sss=.1),mat('#3f9e45')
def leaf(g,p,az,L=.45,W=.13,lift=.9,bend=1.3,**k):petal(g,M.Translation(p)@M.Rotation(az,4,'Z'),L=L,W=W,lift=lift,bend=bend,cup=.35,peak=.5,thick=.018,**k)
def bush(g,n=7,L=.42,W=.13,z=.02,lift=.8,bend=1.2,turn=.3):
    for i in range(n):leaf(g,(0,0,z),turn+2*pi*i/n,L=L*random.uniform(.85,1.1),W=W,lift=lift+random.uniform(-.15,.2),bend=bend)
def stalk(st,x,z,y=0,r=.028,b=.0):p=at(x,z,y);tube(st,[at(x*.1,0,y*.1),at(x*.45+b,z*.55,y*.4),p],r*1.15,r);return p
def cornflower():
    g,st=greens();bush(g,8,.5,.07,lift=1.1,bend=1.1);a=mat('#2443d6','#5f9bff');b=mat('#5a2fc4','#8d6bff');c=mat('#3b1f8f')
    for x,z,y,s in((0,.98,0,1),(-.34,.62,.12,.8),(.36,.7,.05,.82)):
        F=frame(stalk(st,x,z,y),face(x*.8))@M.Scale(s,4)
        ring(a,F,10,L=.36,W=.12,lift=.45,bend=.7,peak=.8,tip=.5,ruffle=.5,cup=.5);ring(b,F,8,.2,z0=.03,L=.2,W=.06,lift=1.0,bend=.4,peak=.75,tip=.6)
        ball(c,(0,0,.06),.07,F=F)
def pompom(F,c1,c2,c3,s=1):
    F=F@M.Scale(s,4);a,b,c=mat(*c1),mat(*c2),mat(*c3)
    ring(a,F,13,L=.36,W=.115,lift=.12,bend=.5,peak=.75,tip=.5,ruffle=.35);ring(b,F,12,.2,z0=.05,L=.31,W=.105,lift=.5,bend=.75,peak=.75,tip=.5,ruffle=.35);ring(b,F,10,.4,z0=.08,L=.25,W=.09,lift=.9,bend=.9,peak=.75,tip=.5,ruffle=.35);ring(c,F,8,.1,z0=.1,r0=.02,L=.19,W=.075,lift=1.25,bend=.9,peak=.75,tip=.5);ring(c,F,5,0,z0=.12,r0=.01,L=.13,W=.06,lift=1.5,bend=.9,peak=.7,tip=.5)
def marigold():
    g,st=greens();bush(g,8,.46,.1)
    for x,z,y,s in((-.02,.86,.05,1.12),(-.4,.42,.2,.62),(.42,.5,.12,.7)):pompom(frame(stalk(st,x,z,y),face(x*.7)),('#e0560a','#ff8a14'),('#f57a0c','#ffa726'),('#ff9a1f','#ffcf4a'),s)
def golden():
    st=mat('#d99a1b',metal=.7,rough=.3);g=mat('#c98512','#ffd968',metal=.75,rough=.28,sss=0);bush(g,8,.46,.1)
    F=frame(stalk(st,0,.9,.05,r=.035),face(0));F=F@M.Scale(1.3,4)
    a=mat('#e08a00','#ffd23d',metal=.55,rough=.25,sss=0);b=mat('#ffb300','#fff0a0',metal=.45,rough=.25,sss=0)
    ring(a,F,10,L=.42,W=.15,lift=.15,bend=.35,peak=.65);ring(b,F,10,.31,z0=.04,L=.33,W=.12,lift=.5,bend=.5,peak=.65);ring(a,F,7,.1,z0=.07,L=.22,W=.09,lift=.95,bend=.6,peak=.65);ball(mat('#fff3b0',emit=1.2),(0,0,.12),.09,F=F)
def daisy():
    g,st=greens();bush(g,8,.42,.1);w=mat('#e9ecff','#ffffff',sss=.25);y=mat('#f59a00','#ffd52e')
    for x,z,yy,s in((.06,.94,0,1.05),(-.38,.56,.14,.85),(.42,.44,.2,.74)):
        F=frame(stalk(st,x,z,yy),face(x*.8))@M.Scale(s,4);ring(w,F,13,L=.36,W=.075,lift=.12,bend=.3,peak=.7,tip=.45);ring(w,F,13,.24,z0=.025,L=.32,W=.07,lift=.3,bend=.4,peak=.7,tip=.45);ball(y,(0,0,.045),.125,(1,1,.62),F)
def moonflower():
    g,st=greens();g=mat('#1f6f5a','#5cc79a');bush(g,8,.46,.17,lift=.7);a=mat('#8f6bf0','#e6dcff',sss=.3);star=mat('#fff9d9',emit=.7)
    for x,z,y,s in((0,.9,0,1.15),(-.4,.46,.18,.74),(.42,.55,.1,.78)):
        F=frame(stalk(st,x,z,y),face(x*.8))@M.Scale(s,4);ring(a,F,5,L=.4,W=.27,lift=.75,bend=1.05,peak=.72,tip=.55,cup=-.12,ruffle=.12);ring(star,F,5,z0=.03,L=.34,W=.035,lift=.8,bend=.95,peak=.4);ball(star,(0,0,.08),.055,F=F)
def zinnia():
    g,st=greens();bush(g,8,.44,.13)
    for x,z,y,s in((0,.9,0,1.12),(.42,.48,.15,.68),(-.38,.44,.2,.62)):
        F=frame(stalk(st,x,z,y),face(x*.8));pompom(F,('#b5125f','#f0368a'),('#e0287b','#ff62a8'),('#f5569a','#ffa3cb'),s);y1=mat('#ff9d00','#ffe04a')
        for i in range(8):ball(y1,(cos(i*pi/4)*.075,sin(i*pi/4)*.075,.21),.028,F=F@M.Scale(s,4))
def poppy():
    g,st=greens();bush(g,9,.42,.075,lift=1);a=mat('#b80f12','#ff4a33',sss=.25);k=mat('#24182e');gr=mat('#9ac45a')
    for x,z,y,s in((-.12,.98,0,1.12),(.38,.6,.12,.86)):
        F=frame(stalk(st,x,z,y),face(x*.7))@M.Scale(s,4);ring(a,F,3,L=.42,W=.31,lift=.55,bend=.75,peak=.68,tip=.5,cup=.25,ruffle=.22);ring(a,F,3,pi/3,z0=.02,L=.37,W=.28,lift=.85,bend=.85,peak=.68,tip=.5,cup=.25,ruffle=.22)
        ball(gr,(0,0,.1),.065,F=F)
        for i in range(12):ball(k,(cos(i*pi/6)*.12,sin(i*pi/6)*.12,.12),.026,F=F)
    tube(st,[at(0,0),at(-.3,.35,.1),at(-.42,.5,.2),at(-.5,.4,.25)],.022);ball(mat('#4c9a3c','#93cc5a'),at(-.51,.36,.25),.075,(1,1,1.3))
def cup(F,m1,m2,s=1):
    F=F@M.Scale(s,4);ring(m1,F,3,L=.5,W=.2,lift=1.15,bend=-.35,peak=.45,cup=.55,r0=.05,thick=.03);ring(m2,F,3,pi/3,L=.48,W=.19,lift=1.3,bend=-.2,peak=.45,cup=.5,r0=.035,thick=.03);ball(m1,(0,0,.04),.085,F=F)
def tulip():
    g,st=greens()
    for i in range(6):leaf(g,(0,0,0),i*pi/3+.4,L=.72,W=.11,lift=1.35,bend=.75)
    a=mat('#d40a52','#ff4f86',sss=.1);b=mat('#f02268','#ff86a8',sss=.1)
    for x,z,y,s in((0,.8,0,1.25),(-.36,.5,.1,1.05),(.38,.56,.05,1.08)):cup(frame(stalk(st,x,z,y),V((0,0,1))+S*x*.7+T*.18,.5),a,b,s)
def lavender():
    g,st=greens();g=mat('#5a9a6a','#a5d9a0');bush(g,10,.42,.045,lift=1.15,bend=.8);a=mat('#6a3fd6','#a47bff');b=mat('#8c5cf0','#cdb0ff')
    for i,(x,z,y) in enumerate(((0,1.2,0),(-.22,1.05,.1),(.24,1.08,.05),(-.42,.8,.12),(.45,.84,.1),(-.08,.86,.3),(.18,.76,.32))):
        p=at(x,z,y);b0=at(x*.15,0,y*.15);tube(st,[b0,at(x*.6,z*.5,y*.6),p],.016)
        d=(p-at(x*.6,z*.5,y*.6)).normalized();F=frame(p-d*.42,d)
        for k in range(7):
            for j in range(5):q=j*2*pi/5+k*.6;rr=.075*(1-k*.09);ball(a if (j+k)%2 else b,(cos(q)*rr,sin(q)*rr,k*.07),.046*(1-k*.05),(1,1,1.15),F,seg=10)
        ball(b,(0,0,.5),.035,(1,1,1.5),F,seg=10)
def hibiscus():
    g,st=greens();bush(g,9,.5,.17,lift=.75);bush(g,6,.4,.15,z=.25,lift=.9,turn=.8);a=mat('#a80f3c','#ff4d6a',sss=.25);y=mat('#ffd9a0','#ffb340');yy=mat('#ffd21f')
    for x,z,y0,s in((0,.92,.05,1.18),(-.42,.5,.22,.78),(.44,.56,.15,.8)):
        F=frame(stalk(st,x,z,y0),face(x*.8))@M.Scale(s,4);ring(a,F,5,.3,L=.45,W=.24,lift=.55,bend=.85,peak=.7,tip=.55,cup=.12,ruffle=.3)
        tube(y,[F@V((0,0,0)),F@V((.05,.04,.2)),F@V((.14,.08,.36))],.026*s,.02*s)
        for i in range(9):t=.5+.5*i/9;c=F@V((.14*t,.08*t,.36*t+.02));ball(yy,c+V((random.uniform(-.05,.05),random.uniform(-.05,.05),random.uniform(-.04,.05)))*s,.024*s,seg=10)
def sunflower():
    g,st=greens();bush(g,6,.44,.18,lift=.6)
    leaf(g,at(0,.45),pi/4,L=.42,W=.15,lift=.5);leaf(g,at(0,.6),pi*5/4,L=.42,W=.15,lift=.5)
    F=frame(stalk(st,0,1.15,.0,r=.05),face(-.12,.6))@M.Scale(1.25,4);a=mat('#f08a00','#ffc814');b=mat('#ffa800','#ffe14a');k=mat('#4a2408','#8a4d18');k2=mat('#b8701e')
    ring(a,F,16,L=.44,W=.085,lift=.08,bend=.3,r0=.1,peak=.5);ring(b,F,16,pi/16,z0=.03,L=.38,W=.08,lift=.32,bend=.45,r0=.1,peak=.5);ball(k,(0,0,.03),.2,(1,1,.4),F)
    for i in range(60):
        q=i*2.39996;r=.185*math.sqrt(i/60);ball(k if i>22 else k2,(cos(q)*r,sin(q)*r,.06+.055*(1-(r/.2)**2)),.02,F=F,seg=8)
def roseh(F,s=1):
    F=F@M.Scale(s,4);a=mat('#8f0426','#e01440',sss=.2);b=mat('#b8082f','#ff3b5c',sss=.2)
    ring(a,F,5,0,L=.4,W=.24,lift=.35,bend=.95,peak=.68,tip=.5,cup=.3,thick=.025);ring(a,F,5,.6,z0=.05,L=.35,W=.22,lift=.8,bend=1.0,peak=.68,tip=.5,cup=.45,thick=.025);ring(b,F,4,.3,z0=.08,L=.31,W=.19,lift=1.2,bend=.8,peak=.66,tip=.5,cup=.7,thick=.025)
    ring(b,F,3,.9,z0=.1,r0=.045,L=.29,W=.13,lift=1.5,bend=.45,peak=.6,tip=.5,cup=.9,thick=.025);ring(a,F,3,0,z0=.12,r0=.02,L=.27,W=.08,lift=1.6,bend=.2,peak=.6,tip=.5,cup=1,thick=.02)
def rose():
    g,st=greens();g=mat('#1f7438','#5fb84e');bush(g,9,.5,.16,lift=.75);bush(g,7,.42,.14,z=.3,lift=.8,turn=.7)
    for x,z,y,s in((0,.92,.05,1.18),(-.42,.52,.24,.82),(.44,.6,.16,.86)):roseh(frame(stalk(st,x,z,y),face(x*.8,1.0)),s)
def lily():
    g,st=greens()
    for i in range(9):leaf(g,at(0,.1+i*.06),i*2.4,L=.42,W=.07,lift=.7,bend=.9)
    a=mat('#ff6aa5','#fff1f7',sss=.3);an=mat('#c2410c');y=mat('#a7d65a')
    for x,z,y0,s in((0,1.02,0,1.15),(-.4,.62,.16,.84),(.42,.7,.1,.86)):
        F=frame(stalk(st,x,z,y0),face(x*.8,.7))@M.Scale(s,4);ring(a,F,3,L=.5,W=.13,lift=.95,bend=1.35,peak=.55,r0=.02);ring(a,F,3,pi/3,z0=.015,L=.48,W=.15,lift=1.0,bend=1.3,peak=.55,r0=.02)
        for i in range(6):q=i*pi/3+.2;tube(y,[F@V((0,0,.05)),F@V((cos(q)*.05,sin(q)*.05,.2)),F@V((cos(q)*.13,sin(q)*.13,.3))],.008*s);ball(an,(cos(q)*.13,sin(q)*.13,.3),.026,(1.5,1,.8),F,seg=10)
def strelitzia():
    g,st=greens();g=mat('#1c7a55','#4fc27d')
    for a,L in((.1,.95),(1.3,.8),(2.3,.95),(3.6,.9),(4.6,.7),(5.4,.8)):leaf(g,(0,0,0),a,L=L,W=.14,lift=1.4,bend=.75)
    o=mat('#f25c05','#ffb01f');bl=mat('#1f36c9','#4f7dff');be=mat('#d9325e','#2f9e6e')
    for x,z,s,m in((-.05,.98,1.15,-1),(.34,.66,.85,1)):
        p=stalk(st,x,z,.1,r=.04);F=M.Translation(p)@M((tuple(S*m)+(0,),tuple(T)+(0,),(0,0,1,0),(0,0,0,1))).transposed()@M.Scale(s,4)
        petal(be,F@M.Translation((-.18,0,-.04)),L=.72,W=.09,lift=.12,bend=.2,peak=.35,cup=.9,thick=.03)
        for t,L in((1.95,.5),(1.5,.62),(1.1,.6),(.75,.5)):petal(o,F@M.Rotation(-t,4,'Y')@M.Rotation(pi/2,4,'X'),L=L,W=.085,lift=0,bend=.12,peak=.45,cup=.3,thick=.025)
        petal(bl,F@M.Rotation(-.5,4,'Y')@M.Rotation(pi/2,4,'X'),L=.5,W=.05,lift=0,bend=.1,peak=.6,cup=.3,thick=.025)
def lotus():
    w=mat('#1c9fc9',rough=.08,sss=0,coat=1);pad=mat('#1f8a4c','#4cc46c');rim=mat('#b9a58d',rough=.8)
    ball(w,(0,0,.0),.6,(1,1,.07))
    for i in range(16):q=i*pi/8;ball(rim,(cos(q)*.62,sin(q)*.62,.02),.11,(1,1,.7),seg=12,noise=.5,seed=i)
    for x,y,r in((-.36,.2,.2),(.36,.24,.18),(.3,-.25,.16)):
        c=at(x,.06,y);vs=[tuple(c)]+[tuple(c+V((cos(a)*r,sin(a)*r,.015))) for a in [(.3+5.7*k/24) for k in range(25)]];add('pad',vs,[(0,k,k+1) for k in range(1,25)],pad,None,[.2]+[.8]*25,solid=.02)
    F=M.Translation((0,0,.1))@frame((0,0,0),V((0,0,1))+T*.28)@M.Scale(1.25,4);a=mat('#ff4f9a','#ffd0e4',sss=.35);b=mat('#ff8dbd','#fff0f7',sss=.35)
    ring(a,F,9,L=.46,W=.13,lift=.45,bend=-.15,peak=.5,cup=.55);ring(a,F,8,.3,z0=.02,L=.45,W=.13,lift=.85,bend=-.05,peak=.5,cup=.55);ring(b,F,7,.1,z0=.03,L=.41,W=.12,lift=1.2,bend=.0,peak=.5,cup=.6);ball(mat('#ffd12e',emit=.9),(0,0,.14),.1,F=F)
def paperflower():
    g,st=greens();g=mat('#0a7d86','#4fc6b8');bush(g,8,.46,.12);a=mat('#fff3d6','#ffffff',rough=.7,coat=0);b=mat('#ffe3a8','#fffaf0',rough=.7,coat=0);r=mat('#0a8f99','#5fd6d0');y=mat('#ff5a5f')
    for x,z,yy,s in((0,.94,0,1.18),(-.42,.5,.18,.74),(.43,.56,.12,.76)):
        F=frame(stalk(st,x,z,yy),face(x*.8))@M.Scale(s,4)
        ring(r,F,7,L=.43,W=.17,lift=.05,bend=.15,peak=.72,tip=.32,notch=.35,thick=.018);ring(a,F,7,.45,z0=.03,L=.39,W=.165,lift=.3,bend=.35,peak=.74,tip=.3,thick=.02);ring(b,F,6,.1,z0=.06,L=.29,W=.13,lift=.7,bend=.5,peak=.74,tip=.3,thick=.02);ring(a,F,5,.5,z0=.08,L=.19,W=.09,lift=1.1,bend=.4,peak=.74,tip=.3,thick=.02);ball(y,(0,0,.11),.06,F=F)
def soil(h=.14):
    s=mat('#6b3f22','#9c6236',rough=.95,sss=0,coat=0);ball(s,(0,0,0),.36,(1,1,h/.36),noise=.25,seg=32)
    for i in range(9):q=i*2.4;r=.18+.022*i;ball(s,(cos(q)*r,sin(q)*r,h*.65*(1-(r/.45)**2)),.045,seg=10,noise=.6,seed=i)
def zinniacut():zinnia()
def seed():soil();g,st=greens();tube(st,[(0,0,.08),(0,0,.2)],.022);[leaf(g,(0,0,.18),pi/4+i*pi,L=.2,W=.08,lift=.8,bend=.9) for i in(0,1)]
def sprout():
    soil();g,st=greens();tube(st,[(0,0,.08),at(.03,.3),at(0,.48)],.03,.022)
    for i,(z,L) in enumerate(((.2,.32),(.24,.32),(.4,.24),(.44,.22))):leaf(g,(0,0,z),pi/4+i*pi+(i>1)*.7,L=L,W=.11,lift=.75,bend=.95)
def bud():
    soil();g,st=greens();p=stalk(st,.02,.82,r=.034)
    for i,(z,L) in enumerate(((.15,.42),(.2,.42),(.38,.36),(.44,.34))):leaf(g,(0,0,z),pi/4+i*pi+(i>1)*.7,L=L,W=.13,lift=.75,bend=.95)
    F=frame(p,V((0,0,1))+T*.15);m=mat('#ff9f1a','#fff0b0',sss=.3);ball(m,(0,0,.14),.14,(1,1,1.35),F);ring(g,F,5,L=.27,W=.1,lift=1.25,bend=-.45,peak=.45,cup=.5,r0=.06)
ALL=['paperflower','cornflower','marigold','daisy','moonflower','zinnia','poppy','golden','tulip','lavender','hibiscus','sunflower','rose','lily','strelitzia','lotus','seed','sprout','bud']
def one(k,out,w=320,h=400,samples=48):
    random.seed(7);s=reset(samples=samples)
    camera(s,V((0,0,0))+V((0,0,1)).cross(V((0,0,0)))+V((0,0,.72)),2.0,w,h)
    pl=add('g',[(-3,-3,0),(3,-3,0),(3,3,0),(-3,3,0)],[(0,1,2,3)],mat('#7ac74f'),smooth=False);pl.is_shadow_catcher=True;pl.hide_render=k=='zinniacut'
    if k not in('lotus','seed','sprout','bud','zinniacut'):soil(.07)
    globals()[k]();render(out)
if __name__=='__main__':
    import os;ks=sys.argv[1:] or ALL;os.makedirs('out',exist_ok=True)
    for k in ks:one(k,f'out/{k}.png')
