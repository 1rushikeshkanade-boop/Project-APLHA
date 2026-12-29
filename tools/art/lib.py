import bpy,math,random,sys
from math import sin,cos,pi,radians
from mathutils import Vector as V,Matrix as M
ELEV=radians(35.264)
CAM=V((cos(ELEV)*sin(pi/4),-cos(ELEV)*cos(pi/4),sin(ELEV)))  # from scene to camera
def hexc(h,a=1):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(a,)
def reset(night=False,samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
    s.render.engine='CYCLES';c=s.cycles;c.samples=samples;c.use_denoising=True;c.use_adaptive_sampling=True;c.max_bounces=6
    s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Khronos PBR Neutral';s.render.threads_mode='FIXED';s.render.threads=4
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background']
    b.inputs[0].default_value=hexc('#cfe6ff' if not night else '#5a62c8');b.inputs[1].default_value=.85 if not night else .85
    def sun(e,col,d,ang):
        L=bpy.data.lights.new('s','SUN');L.energy=e;L.color=hexc(col)[:3];L.angle=radians(ang);o=bpy.data.objects.new('s',L);s.collection.objects.link(o);o.rotation_euler=V(d).to_track_quat('Z','Y').to_euler()
    # screen left = (-1,-1,0); keep the key light from the upper left, a little toward the viewer
    if night: sun(2.1,'#b4c0ff',(-.9,-.75,1.5),14)
    else: sun(3.3,'#fff0d2',(-.75,-1.0,1.55),12);sun(.7,'#ffd9e8',(1,.2,.5),40)
    return s
def camera(s,center,width,rx,ry):
    c=bpy.data.cameras.new('c');c.type='ORTHO';o=bpy.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o
    c.ortho_scale=width if rx>=ry else width*ry/rx;o.location=V(center)+CAM*30;o.rotation_euler=CAM.to_track_quat('Z','Y').to_euler();c.clip_end=100
    s.render.resolution_x=rx;s.render.resolution_y=ry
_m={}
def mat(col,tip=None,rough=.45,sss=.15,emit=0,metal=0,name=None,coat=.15,alpha=1,trans=0):
    m=bpy.data.materials.new('m');m.use_nodes=True;n=m.node_tree;p=n.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=hexc(col);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    p.inputs['Subsurface Weight'].default_value=sss;p.inputs['Subsurface Radius'].default_value=(.12,.08,.06);p.inputs['Subsurface Scale'].default_value=.5
    p.inputs['Coat Weight'].default_value=coat;p.inputs['Transmission Weight'].default_value=trans;p.inputs['Alpha'].default_value=alpha
    if emit:p.inputs['Emission Color'].default_value=hexc(tip or col);p.inputs['Emission Strength'].default_value=emit
    if tip:
        a=n.nodes.new('ShaderNodeVertexColor');a.layer_name='u';r=n.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=hexc(col);r.color_ramp.elements[1].color=hexc(tip);r.color_ramp.elements[0].position=.1;r.color_ramp.elements[1].position=.8
        n.links.new(a.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],p.inputs['Base Color'])
    return m
def add(name,verts,faces,m,mtx=None,us=None,smooth=True,sub=0,solid=0,bevel=0):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple((mtx@V(v)) if mtx else v) for v in verts],[],faces);me.update()
    if us:
        a=me.color_attributes.new('u','FLOAT_COLOR','POINT')
        for i,u in enumerate(us):a.data[i].color=(u,u,u,1)
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.materials.append(m)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    if solid:x=o.modifiers.new('t','SOLIDIFY');x.thickness=solid;x.offset=0
    if bevel:x=o.modifiers.new('b','BEVEL');x.width=bevel;x.segments=4
    if sub:x=o.modifiers.new('s','SUBSURF');x.levels=x.render_levels=sub
    return o
def petal(m,mtx,L=.4,W=.16,lift=.2,bend=.6,cup=.3,peak=.6,tip=1.0,thick=.02,nu=9,nv=6,ruffle=0,notch=0,seed=0):
    """lift: starting angle above the flower's plane. bend: how much it curls down by the tip. peak: where it is widest."""
    vs,fs,us=[],[],[];x=z=0;prev=0
    for i in range(nu+1):
        u=i/nu;a=lift-bend*u;ds=L/nu if i else 0;x+=cos(a)*ds;z+=sin(a)*ds
        k=math.log(.5)/math.log(peak);w=W*max(.0,sin(pi*min(1,u**k)))**(.75*tip)
        w=max(w,W*.22*(1-u)+.004)
        for j in range(nv+1):
            v=j/nv*2-1;r=ruffle*sin(v*7+seed+u*3)*u*u
            nx=x-(notch*W*(1-abs(v))**1.5*(u>.99))
            vs.append((nx-sin(a)*cup*w*v*v,w*v,z+cos(a)*cup*w*v*v*1.2+r*W));us.append(u)
    for i in range(nu):
        for j in range(nv):
            a=i*(nv+1)+j;fs.append((a,a+1,a+nv+2,a+nv+1))
    return add('p',vs,fs,m,mtx,us,sub=1,solid=thick)
def ring(m,F,n,turn=0,r0=.03,z0=0,jitter=.0,**k):
    for i in range(n):
        a=2*pi*i/n+turn+random.uniform(-jitter,jitter)
        petal(m,F@M.Rotation(a,4,'Z')@M.Translation((r0,0,z0)),seed=i,**k)
def ball(m,p,r,scale=(1,1,1),F=None,seg=24,noise=0,seed=0):
    me=[];n=seg;k=seg//2;vs=[(0,0,1)];
    for i in range(1,k):
        for j in range(n):t=pi*i/k;f=2*pi*j/n;vs.append((sin(t)*cos(f),sin(t)*sin(f),cos(t)))
    vs.append((0,0,-1));fs=[(0,1+j,1+(j+1)%n) for j in range(n)]
    for i in range(k-2):
        for j in range(n):a=1+i*n+j;b=1+i*n+(j+1)%n;fs.append((a,a+n,b+n,b))
    e=len(vs)-1;fs+=[(e,1+(k-2)*n+(j+1)%n,1+(k-2)*n+j) for j in range(n)]
    from mathutils import noise as N
    out=[]
    for v in vs:
        q=V(v);d=1+(noise*N.noise(q*1.8+V((seed,seed*2,0))) if noise else 0);out.append(V((q.x*scale[0],q.y*scale[1],q.z*scale[2]))*r*d+V(p))
    return add('b',out,fs,m,F,[max(0,min(1,v[2]*.5+.5)) for v in vs])
def tube(m,pts,r,r2=None):
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=1;c.bevel_resolution=4;c.use_fill_caps=True;s=c.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
    for i,(b,p) in enumerate(zip(s.bezier_points,pts)):b.co=p;b.handle_left_type=b.handle_right_type='AUTO';b.radius=r+(((r2 if r2 is not None else r)-r)*i/(len(pts)-1))
    o=bpy.data.objects.new('t',c);bpy.context.scene.collection.objects.link(o);c.materials.append(m);return o
def frame(p,n,spin=0):return M.Translation(p)@V(n).to_track_quat('Z','Y').to_matrix().to_4x4()@M.Rotation(spin,4,'Z')
def render(path):bpy.context.scene.render.filepath=path;bpy.ops.render.render(write_still=True)
