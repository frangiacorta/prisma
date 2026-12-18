"""Prisma Legion. Optional OptiX light transport. No simulation or final image."""
import os,sys,pathlib,math,json,traceback

from functools import lru_cache
root=pathlib.Path(os.environ.get('PRISMA_RUNTIME',sys.prefix)).resolve()
src=root/'fluoddity-src'
os.environ.update(CUPY_CACHE_DIR=str(root/'cache'),OPTIX_PATH=str(root/'optix-dev'),
                  CUDA_PATH=str(pathlib.Path(sys.prefix)/'Lib/site-packages/nvidia/cu13'))
sys.path.insert(0,str(src))
os.chdir(src)
import glfw,moderngl as gl,numpy as np

from aiohttp import web
from optix_pathtracer.renderer import PathTracerRenderer,_camera_basis_from_vectors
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

    pack=ctx.program(vertex_shader="""#version 450
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}""",fragment_shader="""#version 450
in vec2 uv;out vec4 col;uniform sampler2D img;uniform float gain;uniform bool flip;
void main(){vec3 c=max(texture(img,vec2(uv.x,flip?1.-uv.y:uv.y)).rgb*gain,vec3(0));
float v=max(.00001,length(c));c*=asinh(v)/v;col=vec4(pow(c/(1.+.45*c),vec3(.4545)),1.);}""")
    quad=ctx.vertex_array(pack,[])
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


class Lighting:
    """Fixed-size light probe. Input is Prisma's geometry, in scene coordinates."""
    def __init__(self,n,mode):
        self.n=n
        self.mode=mode
        self.buffer=ctx.buffer(reserve=32*n)
        self.rt=Fibres(ctx,self.buffer,n)
        self.rt.segments=1
        self.rgb=ctx.texture((640,640),3)
        self.fb=ctx.framebuffer([self.rgb])
    def close(self):
        import gc,cupy as cp
        self.rt.cleanup()
        self.rt=None
        self.fb.release()
        self.rgb.release()
        self.buffer.release()
        gc.collect()
        ctx.gc()
        cp.get_default_memory_pool().free_all_blocks()
        cp.get_default_pinned_memory_pool().free_all_blocks()
    def trace(self,data,d):
        self.buffer.write(data)
        w=h=640
        r=self.rt
        size=d['radius']
        curves=self.mode=='curves'
        z=np.array([0.,0.,1.])
        dist=8.
        fov=math.degrees(math.atan(2.5/dist)*2)
        eye=dist*z
        up=np.array([0.,1.,0.])
        right=np.array([1.,0.,0.])
        light=np.array(d['light'],float)
        light/=max(1e-5,np.linalg.norm(light))
        samples=int(d['samples'])
        r.bend=0
        geo=dict(radius_scale=size,use_curves=curves,curve_length=d['length'],curve_r1=d['tip'])
        r.reset_accumulation()
        r.build_accel(**geo)
        args=_camera_basis_from_vectors(eye,-z,up,fov,w/h)
        # Each light gets at least one path. Weight uneven sample counts so
        # that direct energy adds while the environment is integrated just once.
        lamps=d.get('lamps') or [d]
        samples=max(samples,len(lamps))
        for j in range(samples):
            i=j%len(lamps)
            lamp=lamps[i]
            direction=np.array(lamp['light'],float)
            direction/=max(1e-5,np.linalg.norm(direction))
            repetitions=1+(samples-1-i)//len(lamps)
            tex=r.render(w,h,*args,**geo,sun_direction=tuple(direction),sun_color=tuple(lamp['color']),sun_intensity=lamp['power']*samples/repetitions,
                max_bounces=int(d['bounces']),global_material=int(d['material']),rasterize=bool(d['fast']),ao_enabled=bool(d['fast']),
                sky_color_top=tuple(i*d['sky'] for i in (.14,.18,.26)),sky_color_bottom=(.002,)*3,
                emission_intensity=d['emit'],aperture=d['aperture'],focal_plane_depth=dist*d['focus']/2.8,
                glossy_ior=num(d.get('ior',1.5),1,3),albedo_saturation=num(d.get('sat',.8),0,1),
                albedo_brightness=num(d.get('value',1),.01,2),sphere_size_jitter=num(d.get('jitter',0),0,1),
                sun_exp=num(d.get('sunExp',15),0,100),firefly_clamp=True,env_sky_nee=True,cam_right=right,cam_up=up,
                denoise_enabled=bool(d['denoise'] and j==samples-1),flip_y=False)
        self.fb.use();ctx.enable_only(0);tex.use(0)
        pack['gain'].value=d['gain'];pack['flip'].value=True
        quad.render(gl.TRIANGLES,vertices=3)
        return self.fb.read(components=3,alignment=1)

probe=None
origins={'https://frangiacorta.github.io','https://prisma-regia.francesco-gioia.chatgpt.site',
         'http://127.0.0.1:8242','http://127.0.0.1:8749'}
defaults=dict(n=65536,res=128,mode='spheres',seed=1,dist=2.8,yaw=0,pitch=0,x=0,y=0,
    light=[-1,2,1],color=[1,.94,.85],fast=False,denoise=True,dish=False)
ranges=dict(radius=(1,.01,100),length=(2,.01,100),bend=(0,-2,2),tip=(.3,.001,4),material=(0,0,2),
    sky=(1,0,12),emit=(0,0,32),aperture=(0,0,.4),focus=(2.8,.01,16),samples=(1,1,32),
    bounces=(2,1,12),power=(3,0,40),density=(2,.001,2000),scatter=(.1,-.99,.99),gain=(1,.01,30))

def trace(raw):
    global probe
    if len(raw)<8:raise ValueError('Input')
    h=int.from_bytes(raw[:4],'little')
    if h>4096 or (len(raw)-h-4)%32:raise ValueError('Dimensione')
    d={**defaults,**json.loads(raw[4:h+4])}
    n=(len(raw)-h-4)//32
    if not 0<n<=4000000 or d['mode'] not in ('curves','spheres'):raise ValueError('Geometria')
    for k,(v,lo,hi) in ranges.items():d[k]=num(d.get(k,v),lo,hi)
    for k in ('color','light'):
        if len(d[k])!=3:raise ValueError(k)
        d[k]=[num(i,-20,20) for i in d[k]]
    lamps=d.get('lamps') or []
    if not isinstance(lamps,list) or len(lamps)>8:raise ValueError('Luci')
    for lamp in lamps:
        lamp['power']=num(lamp['power'],0,40)
        for k in ('color','light'):
            if len(lamp[k])!=3:raise ValueError(k)
            lamp[k]=[num(i,-20,20) for i in lamp[k]]
    data=np.frombuffer(raw,offset=h+4,dtype='<f4').reshape(n,8)
    if not np.isfinite(data).all() or np.max(np.abs(data))>10000:raise ValueError('Vertice invalido')
    cap=262144 if n<=262144 else 1048576 if n<=1048576 else 4000000
    if probe and (probe.n!=cap or probe.mode!=d['mode']):
        probe.close()
        probe=None
    if not probe:probe=Lighting(cap,d['mode'])
    buf=np.zeros((cap,8),dtype='f')
    buf[:n]=data
    buf[n:,0]=12.
    buf[n:,7]=.000001
    # Match the orthographic coordinate mapping used by the Prisma material.
    buf[:n,:2]*=np.clip(1.-buf[:n,2:3]/8.,.01,2.)
    return web.Response(body=probe.trace(buf,d),content_type='application/octet-stream')
async def route(req):
    origin=req.headers.get('Origin')
    if req.host!='127.0.0.1:8247' or origin not in origins:raise web.HTTPForbidden()
    try:
        if req.method=='OPTIONS':r=web.Response(status=204)
        elif req.path=='/health' and req.method=='GET':r=web.json_response(dict(gpu=ctx.info['GL_RENDERER'],version=2))
        elif req.path=='/light' and req.method=='POST' and req.content_type=='application/octet-stream':
            r=trace(await req.read())
        else:r=web.Response(status=400)
    except Exception as e:
        traceback.print_exc()
        r=web.Response(status=422,text=str(e)[:200])
    r.headers.update({'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Content-Type',
          'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Private-Network':'true','Cache-Control':'no-store'})
    return r
if __name__=='__main__':
    init()
    app=web.Application(client_max_size=128010000)
    app.router.add_route('*','/health',route)
    app.router.add_route('*','/light',route)
    web.run_app(app,host='127.0.0.1',port=8247,access_log=None)
