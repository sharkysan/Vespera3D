"""Draw the studio's own GLSL on Mesa, including the skinning matrices, material map and pigment lookup."""
from shaders import check,gl,ct,bind,num,ptr,chars
from pathlib import Path
from PIL import Image
import numpy as np,math,sys
D=Path(sys.argv[1])
def draw(pr):
    gl.glUseProgram(pr)
    def obj(t):
        h=num();getattr(gl,'glGen'+t)(1,ct.byref(h));return h.value
    def loc(key):return gl.glGetUniformLocation(pr,key.encode())
    def f(v):return ct.c_float(v)
    B=0x8892;T=0xde1;FLOAT=0x1406;BYTE=0x1401
    blobs=[]
    def buf(name,target=B):
        a=(D/name).read_bytes()
        b=obj('Buffers');gl.glBindBuffer(target,b)
        gl.glBufferData(target,len(a),a,0x88e4);return b
    def attribute(key,n,ty=FLOAT,stride=0,off=0):
        k=gl.glGetAttribLocation(pr,key.encode())
        gl.glEnableVertexAttribArray(k);gl.glVertexAttribPointer(k,n,ty,0,stride,ptr(off))
    vbo=buf('v')
    for key,n,off in [('position',3,0),('normal',3,12),('atlasUV',4,24),('params',3,40)]:attribute(key,n,FLOAT,52,off)
    buf('weights');attribute('influence',4)
    buf('joints');attribute('joints',4,BYTE)
    buf('ink');attribute('finish',1,BYTE)
    if (D/'occlusion').exists():
        buf('occlusion');attribute('ambient',1,BYTE)
    buf('idx',B+1);count=(D/'idx').stat().st_size//4
    gl.glUniform3fv(loc('pigments'),10,(D/'pal').read_bytes())
    gl.glUniform1f(loc('spread'),f(.11));gl.glUniform1f(loc('lightMode'),f(0))
    fb=obj('Framebuffers');gl.glBindFramebuffer(0x8d40,fb)
    color=obj('Renderbuffers');depth=obj('Renderbuffers')
    def size(w,h):
        for b,slot,fmt in ((color,0x8ce0,0x8058),(depth,0x8d00,0x81a6)):
            gl.glBindRenderbuffer(0x8d41,b);gl.glRenderbufferStorage(0x8d41,fmt,w,h)
            gl.glFramebufferRenderbuffer(0x8d40,slot,0x8d41,b)
        assert gl.glCheckFramebufferStatus(0x8d40)==0x8cd5
        gl.glEnable(0xb71);gl.glViewport(0,0,w,h)
    def tex(i,key,im,w,h,raw=False):
        gl.glActiveTexture(0x84c0+i)
        gl.glBindTexture(T,obj('Textures'))
        gl.glTexImage2D(T,0,0x8814 if raw else 0x8058,w,h,0,0x1908,FLOAT if raw else BYTE,im)
        gl.glTexParameteri(T,0x2801,0x2600 if raw else 0x2703)
        gl.glTexParameteri(T,0x2800,0x2600 if raw else 0x2601)
        if not raw: gl.glGenerateMipmap(T)
        gl.glUniform1i(loc(key),i)
    gl.glUniform1f(loc('optics'),f(0 if 'standard' in sys.argv else 1))
    tex(3,'skinDiffusion',(D/'diffusion').read_bytes(),129,65)
    tex(0,'imageMap',(D/'atlas').read_bytes(),3648,4096)
    im=Image.open('wardrobe/assets/micro.png').convert('RGBA')
    tex(1,'grain',im.tobytes(),*im.size)
    bones=(D/'bones').read_bytes()
    tex(2,'bones',bones,4,len(bones)//64,True)
    def render(name,angle,focus,scale,w,h,aa=2):
        w*=aa;h*=aa;scale*=aa;size(w,h)
        a=math.radians(angle)
        gl.glUniform4f(loc('rotation'),f(math.cos(a)),f(math.sin(a)),f(1),f(0))
        gl.glUniform4f(loc('viewport'),f(2*scale/w),f(-2*scale/h),f(-2*math.sin(a)*(26 if focus<600 else 4)*scale/w),f(-2*scale*(1068-focus)/h))
        gl.glClear(0x4100);gl.glDrawElements(4,count,0x1405,ptr())
        b=ct.create_string_buffer(w*h*4)
        gl.glReadPixels(0,0,w,h,0x1908,BYTE,b)
        assert gl.glGetError()==0
        img=Image.frombytes('RGBA',(w,h),b.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        if aa!=1: img=img.resize((w//aa,h//aa),Image.Resampling.LANCZOS)
        img.save(D/(name+'.png'))
    if len(sys.argv)>2 and sys.argv[2]=='motion':
        for i in range(int(sys.argv[3])):
            b=(D/('face'+str(i))).read_bytes()
            gl.glBindBuffer(B,vbo);gl.glBufferSubData(B,0,len(b),b)
            gl.glTexSubImage2D(T,0,0,0,4,len(bones)//64,0x1908,FLOAT,(D/('bones'+str(i))).read_bytes())
            a=-42+49*math.cos(2*math.pi*i/192)
            render('frame%03d'%i,a,719,1.04,690,1040,2)
    else:
        for i,a in enumerate([0,-40,-90]):
            render('head'+str(i),a,453,1.78,560,690)
            render('body'+str(i),a,738,.966,596,982)
        render('full',0,1068,.7,650,1200)
check(True,draw)
