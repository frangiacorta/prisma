"""Prisma Legion. Headless Fluoddity compute and rendering on one GPU thread."""
import os,sys,pathlib,math,time,io,json,contextlib,traceback,asyncio
from collections import OrderedDict
from functools import lru_cache
root=pathlib.Path(os.environ.get('PRISMA_RUNTIME',sys.prefix)).resolve()
src=root/'fluoddity-src'
os.environ.update(CUPY_CACHE_DIR=str(root/'cache'),OPTIX_PATH=str(root/'optix-dev'),
                  CUDA_PATH=str(pathlib.Path(sys.prefix)/'Lib/site-packages/nvidia/cu13'))
sys.path.insert(0,str(src))
os.chdir(src)
import glfw,moderngl as gl,numpy as np
from PIL import Image
from aiohttp import web
import ui
from sim import Sim
from state import SimState
from services.config_saver import ConfigSaver,PhysicsConfig
from optix_pathtracer.renderer import PathTracerRenderer,_camera_basis_from_vectors
from volrender.renderer import VolumeRenderer
from volrender.params import GridParams,MediumParams,SunParams,SkyParams,RenderParams

def num(x,a,b):
    v=float(x)
    if not math.isfinite(v): raise ValueError('Valore non finito')
    return min(b,max(a,v))

def init():
    global ctx,window,pack,quad,bend,guide,points
    if not glfw.init(): raise RuntimeError("GLFW")
    glfw.window_hint(glfw.VISIBLE,0)
    window=glfw.create_window(64,64,'Prisma GPU',None,None)
    glfw.make_context_current(window)
    ctx=gl.create_context(require=450)
    ctx.gc_mode='auto'
    print(ctx.info['GL_RENDERER'],flush=True)
    if 'GL_NV_shader_atomic_fp16_vector' not in ctx.extensions: raise RuntimeError("Serve NVIDIA con atomiche fp16")
    pack=ctx.program(vertex_shader="""#version 450
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}""",fragment_shader="""#version 450
in vec2 uv;out vec4 col;uniform sampler2D img;uniform float gain;uniform bool flip;
void main(){vec3 c=max(texture(img,vec2(uv.x,flip?1.-uv.y:uv.y)).rgb*gain,vec3(0));
float v=max(.00001,length(c));c*=asinh(v)/v;col=vec4(pow(c/(1.+.45*c),vec3(.4545)),1.);}""")
    quad=ctx.vertex_array(pack,[])
    guide=ctx.compute_shader("""#version 450
layout(local_size_x=128) in;
layout(std430,binding=0) buffer E {vec4 e[];};
layout(std430,binding=3) readonly buffer A {vec4 a[];};
uniform float strength,turn,wind,back;uniform uint n;uniform vec3 magnet;
uniform bool spawn;
layout(std430,binding=4) readonly buffer Start {vec4 initp[];};
void main(){uint i=gl_GlobalInvocationID.x;if(i>=n)return;vec4 p=e[2*i],v=e[2*i+1];
vec3 old=p.xyz;vec3 vel=vec3(p.w,v.xy);
vec3 target=a[i%uint(a.length())].xyz;
float t=turn*target.y;target.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*target.xz;
if(spawn)p.xyz=mix(p.xyz,target,strength);
else{
vec3 d=magnet.xyz-p.xyz;vel+=d*wind*.0004/(.05+dot(d,d));
p.xyz=mix(p.xyz,target,strength*.025)+vel*.02;
}
if(back>0.){p.xyz=mix(p.xyz,initp[2*i].xyz,back);vel=mix(vel,vec3(initp[2*i].w,initp[2*i+1].xy),back);v.zw=mix(v.zw,initp[2*i+1].zw,back);}
e[2*i]=vec4(p.xyz,vel.x);e[2*i+1]=vec4(vel.yz,v.zw);}""")
    points=ctx.program(vertex_shader="""#version 450
in vec3 pos;in vec2 hs;uniform mat4 vp;uniform float size;out vec3 rgb;
void main(){gl_Position=vp*vec4(pos,1);gl_PointSize=clamp(size*hs.y/gl_Position.w,.8,64.);
rgb=(.56+.44*cos(6.283*(hs.x+vec3(0.,.66,.33))))*step(1e-8,hs.y);}""",fragment_shader="""#version 450
in vec3 rgb;out vec4 color;
void main(){float r=dot(gl_PointCoord-.5,gl_PointCoord-.5);color=vec4(rgb*exp(-16.*r),1);}""")

class Fibres(PathTracerRenderer):
    # A primary miss sees the black stage. Environment light and specular
    # reflections still sample the original sky after the first intersection.
    @staticmethod
    @lru_cache(maxsize=1)
    def _load_ptx():
        from optix_pathtracer.renderer import PATHTRACER_CUDA_SRC,compile_ptx
        src=PATHTRACER_CUDA_SRC.replace('radiance = radiance + throughput * sky;', 'if(depth>0) radiance = radiance + throughput * sky;')
        src=src.replace('float hue = entity_hue(prim);','''float hue = entity_hue(prim);
            if(hue >= 0.0f && params.emission_intensity>0.0f)
                radiance = radiance + throughput * hsv2rgb(hue,params.albedo_saturation,params.albedo_brightness) * params.emission_intensity;''')
        return compile_ptx(src)
    # Consecutive OptiX segments share an endpoint. Particle colour and width
    # are looked up with the same flattened primitive index as the BVH.
    def _compute_curve_data(self,ptr,radius_scale=1.,curve_length=1.,curve_r0=1.,curve_r1=.5):
        super()._compute_curve_data(ptr,radius_scale,curve_length,curve_r0,curve_r1)
        if self.segments==1:return
        import cupy as cp
        n=self.segments
        vert=self._d_curve_vertices.reshape(-1,n,2,3)
        p0=vert[:,0,0].copy();p1=vert[:,0,1].copy()
        delta=p1-p0
        axis=cp.cross(delta,cp.array([.31,.93,.21],dtype='f'))
        axis2=cp.cross(delta,cp.array([.72,-.3,.62],dtype='f'))
        u=cp.linspace(0,1,n+1,dtype='f')[None,:,None]
        wave=cp.sin(u*math.pi)*self.bend
        curve=p0[:,None]+delta[:,None]*u+wave*(axis[:,None]*cp.cos(5*u)+axis2[:,None]*cp.sin(5*u))
        vert[:,:,0]=curve[:,:-1];vert[:,:,1]=curve[:,1:]
        widths=self._d_curve_widths.reshape(-1,n,2)
        taper=widths[:,0,0:1].copy()*(1-u[:,:,0]*(1-curve_r1))
        widths[:,:,0]=taper[:,:-1];widths[:,:,1]=taper[:,1:]
        cp.cuda.Device().synchronize()

class Scene:
    def __init__(self,n,res):
        self.n,self.res=n,res
        self.sim=Sim(ctx,n,res)
        self.rt=self.volume=self.rgb=self.target=self.extra=self.anchors=self.snapshot=None
        self.vao=ctx.vertex_array(points,[(self.sim.entities,'3f 12x 2f','pos','hs')])
        self.copy=ctx.compute_shader("""#version 450
layout(local_size_x=128) in;
layout(std430,binding=0) readonly buffer E {vec4 e[];};
layout(std430,binding=1) writeonly buffer C {vec4 c[];};
uniform uint parts;void main(){uint i=gl_GlobalInvocationID.x;if(i<uint(c.length())) c[i]=e[(i/2/parts)*2+(i%2)];}""")
        self.last=-1;self.last_view=None;self.distance=2.8;self.center=np.zeros(3)
    def close(self):
        for r in (self.rt,self.volume):
            if r:r.cleanup()
        for v in (self.vao,self.copy,self.extra,self.anchors,self.snapshot,self.rgb,self.target,getattr(self,'fb',None)):
            if v:v.release()
        self.sim=None;ctx.gc()
    def bind(self):
        s=self.sim
        s.entities.bind_to_storage_buffer(0);s.rule_buffer.bind_to_storage_buffer(2)
    def step(self,opts,tick,offline):
        s=self.sim;self.bind()
        base=opts['config']
        cfg=PhysicsConfig.from_dict(base)
        st=SimState()
        rule=ConfigSaver().apply_config(cfg,st)
        if not np.isfinite(rule).all() or rule.size!=120:raise ValueError('Regola non valida')
        st.num_cohorts=int(num(st.num_cohorts,1,16384))
        st.TRAIL_PERSISTENCE=num(st.TRAIL_PERSISTENCE,.001,.99999)
        st.TRAIL_DIFFUSION=num(st.TRAIL_DIFFUSION,.0001,2)
        st.boundary_conditions=int(num(st.boundary_conditions,0,2))
        st.initial_conditions=int(num(st.initial_conditions,0,3))
        s.apply_state(st);s.apply_rule(rule.reshape(10,12))
        s.collider_enabled=bool(opts.get('dish'))
        if 'anchors' in opts:
            a=np.asarray(opts['anchors'],np.float32).reshape(-1,4)
            if not 0<len(a)<=8192 or not np.isfinite(a).all():raise ValueError('Punti non validi')
            if self.anchors:self.anchors.release()
            self.anchors=ctx.buffer(a.clip(-2,2).tobytes())
        if self.anchors is None:self.anchors=ctx.buffer(bytes(16))
        if self.snapshot is None:self.snapshot=ctx.buffer(reserve=self.n*32)
        identity=(opts['seed'],hash(rule.tobytes()),opts.get('warm',5))
        reset=self.last<0 or identity!=self.seed or (tick<self.last and (offline or opts.get('loop')!='live'))
        self.blur=None
        if reset:
            s.reset();self.last_view=None;self.last=0;self.seed=identity
        strength=num(opts.get('bind',0),0,1)
        wind=num(opts.get('wind',0),-8,8)
        self.anchors.bind_to_storage_buffer(3);self.snapshot.bind_to_storage_buffer(4)
        def affect(spawn=False):
            back=0 if spawn or self.last==0 else num(opts.get('back',0),0,1)
            if not (strength or wind or back):return
            for key,val in dict(strength=strength,n=self.n,turn=num(opts.get('turn',0),-12,12),spawn=spawn,
                    back=0 if spawn else back,wind=wind,magnet=tuple(num(x,-2,2) for x in opts.get('magnet',[0,0,0]))).items():guide[key].value=val
            guide.run((self.n+127)//128);ctx.memory_barrier()
        if reset:
            s.update(ctx);affect(True)
            for _ in range(int(num(opts.get('warm',5),0,120))):s.update(ctx);affect()
            ctx.copy_buffer(self.snapshot,s.entities)
        count=max(0,tick-self.last)
        if not offline and opts.get('freeze') is None:count=min(count,12)
        if not offline and tick<self.last:count=1
        if count>36000:raise ValueError('Posizione fuori intervallo')
        self.last=tick
        if opts.get('pick') is not None:
            if not hasattr(self,'vp'):raise ValueError('Attendi il primo fotogramma')
            x,y=opts['pick']
            ids=np.frombuffer(s.entities.read(),np.float32).reshape(-1,8)
            xy=ids[:,:3]@self.vp[:2,:3].T+self.vp[:2,3]
            depth=ids[:,:3]@self.vp[3,:3]+self.vp[3,3]
            dist=np.sum((xy/np.maximum(depth[:,None],.0001)-[x,y])**2,axis=1)
            dist[(depth<=0)|(ids[:,7]<=0)]=np.inf
            idx=int(dist.argmin());group=int(st.num_cohorts*idx/self.n)
            s.request_rule_buffer_update(idx);s.update(ctx);ctx.finish();s.consume_pending_rule_readback();self.last_view=None
            return np.frombuffer(s.rule_buffer.read(480,group*480),np.float32).tolist()
        for j in range(count):
            s.update(ctx);affect()
            if offline and opts.get('shutter',0)>0 and count-1-j in (1,2,3) and opts.get('stereo')=='off':
                self.last_view=None
                sub=self.draw(opts,int(opts['w']),int(opts['h']),True)
                if self.blur is None:self.blur=sub
                else:self.blur=Image.blend(self.blur,sub,1/(1+j-max(0,count-4)))
        if reset or count:self.last_view=None
        if reset:
            self.center=np.zeros(3);self.distance=2.8
            if opts.get('fit') and not strength:
                sample=np.frombuffer(s.entities.read(size=min(self.n,32768)*32),np.float32).reshape(-1,8)
                sample=sample[(sample[:,7]>0)&np.isfinite(sample).all(axis=1)]
                if len(sample):
                    lo,hi=np.percentile(sample[:,:3],[1,99],axis=0)
                    self.center=(lo+hi)*.5
                    self.distance=max(.68,np.linalg.norm(hi-lo)*1.26)
    def draw(self,d,w,h,offline):
        s=self.sim;self.bind()
        mode=d['mode'];curves=mode=='curves'
        seg=4 if curves and d['bend'] and self.n<=1000000 else 1
        if self.n>1000000:seg=1
        dist=num(d['dist'],.02,16)
        if d.get('fit'):dist*=self.distance/2.8
        yaw,pitch=np.radians([d['yaw'],d['pitch']])
        z=np.array([math.cos(pitch)*math.sin(yaw),math.sin(pitch),math.cos(pitch)*math.cos(yaw)])
        right=np.array([math.cos(yaw),0,-math.sin(yaw)])
        up=np.cross(z,right)
        eye=dist*z+np.array([d['x'],d['y'],d.get('z',0)])
        if d.get('fit'):eye+=self.center
        fov=42;size=num(d['radius'],.01,100)
        light=np.array(d['light'],float);light=light/max(1e-5,np.linalg.norm(light))
        vp=np.eye(4);vp[:3,:3]=np.stack([right,up,z]);vp[:3,3]=-vp[:3,:3]@eye
        a=1/math.tan(math.radians(fov/2));self.vp=(np.array([[a*h/w,0,0,0],[0,a,0,0],[0,0,-1.0001,-.002],[0,0,-1,0]])@vp).astype('f')
        if self.rgb is None or self.rgb.size!=(w,h):
            if self.rgb:self.fb.release();self.rgb.release();self.target.release()
            self.rgb=ctx.texture((w,h),3);self.fb=ctx.framebuffer([self.rgb])
            self.target=ctx.texture((w,h),4,dtype='f2')
            self.last_view=None
        samples=int(num(d['samples'],1,32 if offline else 2))
        if mode=='points':
            f=ctx.framebuffer([self.target]);f.use();f.clear()
            ctx.enable_only(gl.BLEND|gl.PROGRAM_POINT_SIZE);ctx.blend_func=gl.ONE,gl.ONE
            points['vp'].write(self.vp.T.copy());points['size'].value=size*h*a
            self.vao.render(gl.POINTS);ctx.disable(gl.BLEND);f.release()
            tex=self.target
        elif mode=='volume':
            if not self.volume:self.volume=VolumeRenderer(ctx,GridParams((-1,-1,-1),(1,1,1),(self.res,)*3))
            self.volume.splat(s.entities,self.n)
            self.volume.set_dof(d['aperture'],dist*d['focus']/2.8)
            self.volume.render_to_completion(self.vp,self.target,MediumParams(density_scale=d['density'],hg_g=d['scatter'],emission_strength=d['emit']),
                SunParams(tuple(light),tuple(d['color']),d['power']),SkyParams((.14,.18,.26),(.012,.012,.02),d['sky']),
                RenderParams(num_samples=samples,max_bounces=int(d['bounces'])),bool(d.get('dish')))
            tex=self.target
        else:
            if self.rt and self.rt.segments!=seg:
                self.rt.cleanup();self.rt=None
                if self.extra:self.extra.release();self.extra=None
            if seg>1:
                if not self.extra:self.extra=ctx.buffer(reserve=32*self.n*seg)
                self.extra.bind_to_storage_buffer(1);self.copy['parts'].value=seg
                self.copy.run((self.n*seg*2+127)//128);ctx.memory_barrier()
            if not self.rt:
                self.rt=Fibres(ctx,self.extra or s.entities,self.n*seg)
                self.rt.segments=seg
            r=self.rt;r.bend=d['bend']
            key=(w,h,mode,tuple(self.vp.flatten()),d['power'],tuple(d['light']),size,d['length'],d['bend'],d['tip'],d['material'],d['emit'],d['aperture'],d['focus'],d['sky'],d['fast'],d['bounces'],tuple(d['color']),d.get('sat'),d.get('value'),d.get('ior'),d.get('jitter'),d.get('sunExp'))
            geo=dict(radius_scale=size,use_curves=curves,curve_length=d['length'],curve_r1=d['tip'])
            if self.last_view!=key:
                r.reset_accumulation();r.build_accel(**geo);self.last_view=key
            args=_camera_basis_from_vectors(eye,-z,up,fov,w/h)
            for j in range(samples):
                tex=r.render(w,h,*args,**geo,sun_direction=tuple(light),sun_color=tuple(d['color']),sun_intensity=d['power'],
                    max_bounces=int(d['bounces']),global_material=int(d['material']),rasterize=d['fast'],ao_enabled=d['fast'],
                    sky_color_top=tuple(i*d['sky'] for i in (.14,.18,.26)),sky_color_bottom=(.002,)*3,
                    emission_intensity=d['emit'],aperture=d['aperture'],focal_plane_depth=dist*d['focus']/2.8,
                    glossy_ior=num(d.get('ior',1.5),1,3),albedo_saturation=num(d.get('sat',.8),0,1),
                    albedo_brightness=num(d.get('value',1),.01,2),sphere_size_jitter=num(d.get('jitter',0),0,1),
                    sun_exp=num(d.get('sunExp',15),0,100),firefly_clamp=True,env_sky_nee=True,cam_right=right,cam_up=up,
                    denoise_enabled=bool(d['denoise'] and j==samples-1),flip_y=False)
        self.fb.use();ctx.enable_only(0);tex.use(0);pack['gain'].value=d['gain'];pack['flip'].value=True
        quad.render(gl.TRIANGLES,vertices=3)
        img=Image.frombytes('RGB',(w,h),self.fb.read(components=3,alignment=1))
        return img


scenes=OrderedDict()
origins={'https://frangiacorta.github.io','https://prisma-regia.francesco-gioia.chatgpt.site',
         'http://127.0.0.1:8242','http://127.0.0.1:8749'}
defaults=dict(n=65536,res=128,mode='spheres',seed=1,dist=2.8,yaw=0,pitch=0,x=0,y=0,
    light=[-1,2,1],color=[1,.94,.85],fast=False,denoise=True,dish=False)
ranges=dict(radius=(1,.01,100),length=(2,.01,100),bend=(0,-2,2),tip=(.3,.001,4),material=(0,0,2),
    sky=(1,0,12),emit=(0,0,32),aperture=(0,0,.4),focus=(2.8,.01,16),samples=(1,1,32),
    bounces=(2,1,12),power=(3,0,40),density=(2,.001,2000),scatter=(.1,-.99,.99),gain=(1,.01,30))
def frame(data):
    d={**defaults,**data}
    for k,(v,lo,hi) in ranges.items():d[k]=num(d.get(k,v),lo,hi)
    n,res=d['n'],d['res']
    for k in ('n','res','seed'):
        if type(d[k]) is not int:raise ValueError(k)
    for k in ('yaw','pitch','x','y','z'):d[k]=num(d.get(k,0),-36000,36000)
    if n not in (65536,250000,500000,1000000,2000000,4000000) or res not in (128,256):raise ValueError('Dimensione')
    if d['mode'] not in ('points','curves','spheres','volume'):raise ValueError('Modo')
    for k in ('color','light'):
        if len(d[k])!=3:raise ValueError(k)
        d[k]=[num(i,-20,20) for i in d[k]]
    key=str(d['session'])[:96]
    offline=bool(d.get('offline'))
    w,h=int(num(d['w'],2,4096)),int(num(d['h'],2,4096))
    d.update(w=w,h=h)
    if w*h>9000000:raise ValueError('Massimo 9 megapixel')
    sc=scenes.get(key)
    if sc and (sc.n!=n or sc.res!=res):
        scenes.pop(key).close();sc=None
    if not sc:
        while scenes and (len(scenes)>=4 or sum(i.n for i in scenes.values())+n>6000000):
            scenes.popitem(last=False)[1].close()
        scenes[key]=sc=Scene(n,res)
    scenes.move_to_end(key)
    rule=sc.step(d,int(num(d.get('tick',0),0,10000000)),offline)
    if rule is not None:return web.json_response(rule)
    stereo=d.get('stereo')
    if stereo in ('parallel','cross'):
        ofs=.03 if stereo=='parallel' else -.03
        left=sc.draw({**d,'x':d['x']-ofs},w//2,h,offline)
        right=sc.draw({**d,'x':d['x']+ofs},w-w//2,h,offline)
        img=Image.new('RGB',(w,h));img.paste(left);img.paste(right,(w//2,0))
    else:img=sc.draw(d,w,h,offline)
    if sc.blur is not None:img=Image.blend(img,sc.blur,num(d.get('shutter'),0,1)*.7)
    b=io.BytesIO()
    if offline:img.save(b,'PNG',compress_level=1)
    else:img.save(b,'JPEG',quality=94,subsampling=0)
    return web.Response(body=b.getvalue(),content_type='image/png' if offline else 'image/jpeg')
async def route(req):
    origin=req.headers.get('Origin')
    if req.host!='127.0.0.1:8247' or origin not in origins:raise web.HTTPForbidden()
    try:
        if req.method=='OPTIONS':r=web.Response(status=204)
        elif req.path=='/health' and req.method=='GET':r=web.json_response(dict(gpu=ctx.info['GL_RENDERER'],version=1))
        elif req.path=='/frame' and req.method=='POST' and req.content_type=='application/json':
            d=await req.json()
            with open(os.devnull,'w') as f,contextlib.redirect_stdout(f):r=frame(d)
        else:r=web.Response(status=400)
    except Exception as e:
        traceback.print_exc()
        r=web.Response(status=422,text=str(e)[:200])
    r.headers.update({'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Content-Type',
          'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Private-Network':'true','Cache-Control':'no-store'})
    return r
if __name__=='__main__':
    init()
    app=web.Application(client_max_size=1024**2)
    app.router.add_route('*','/health',route)
    app.router.add_route('*','/frame',route)
    web.run_app(app,host='127.0.0.1',port=8247,access_log=None)
