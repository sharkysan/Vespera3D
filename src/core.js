// Vespera portrait study. Shared between the browser and the offline inspection tools.
const PI=Math.PI, W=1792,H=1280, step=(x,a,b)=>{let t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function atlas(cv,photo){
  cv.width=W;cv.height=H;let g=cv.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(photo,0,0);
  let im=g.createImageData(512,1260),d=im.data,seed=7281;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // A continuous limbal ring surrounds a radial iris, with a slightly warm inner ring.
  for(let y=0;y<1260;y++)for(let x=0;x<512;x++){
    let i=(y*512+x)*4,r,g,b;
    if(y<512){
      const u=x-256,v=y-256,R=Math.hypot(u,v)/111,a=Math.atan2(v,u),vein=Math.sin(a*76+R*12+Math.sin(a*21)*3);
      const stria=10*Math.sin(a*156+R*13+2*Math.sin(17*a))+8*Math.sin(a*207+8*R)+vein*13+9*Math.cos(a*30+R*6)+16*(rand()-.5);
      let h=step(R,.39,.49)*(1-step(R,.805,1.014)),amber=step(R,.76,.45),k=step(R,.95,1.046);
      h*=.76+.27*Math.sin(a)+.105*Math.cos(4*a+3);
      const base=11+step(R,.37,.59)*24;
      r=base+(62+amber*61+stria)*h;g=base-2+(91+amber*2+stria)*h;b=base+1+(72-amber*39+stria*.70)*h;
      const redness=step(R,1.14,2.25),white=184-75*redness+rand()*6;
      r+=(white+19*redness-r)*k;g+=(white-9-redness*21-g)*k;b+=(white-11-redness*22-b)*k;
      const corners=step(Math.abs(u),126,235);
      const shadow=(.44+.56*step(y,174,275))*(1-.27*corners);
      g-=9*corners;b-=8*corners;
      const box=(x,y,rx,ry)=>step(Math.pow(x/rx,4)+Math.pow(y/ry,4),1.55,.35);
      const gleam=box(u+29+.24*v,v+33,11.3,12.2)*235+box(u+3+.24*v,v+33,6.8,10.6)*163+
        94*box(u-44,v-33,5.2,5.2)+19*Math.exp(-(((u+3)/68)**2+((v+25)/34)**2));
      r=r*shadow+gleam;g=g*shadow+gleam;b=b*shadow+gleam*1.05;
    }else if(y<1024){
      let t=x+.55*Math.sin(y*.032)+.5*Math.sin(y*.045+x*.07);
      r=g=b=194+36*Math.sin(t*1.38)+17*Math.sin(t*2.79)+24*Math.cos(t*.47)+26*Math.sin(t*.17)+8*rand();
    }else{
      r=g=b=y>1239?255:212+36*(rand()-.5)+7*Math.cos(y*.95+x*1.91);
    }
    d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;
  }
  g.putImageData(im,1270,0);
  return g.getImageData(0,0,W,H).data;
}
function read(buf){
 const [N,I,L]=new Uint32Array(buf,0,3),v=new Int16Array(buf,12,14*N),F=new Int32Array(buf,12+28*N,I);
 const xyz=new Float32Array(N*3),normal=xyz.slice(),rgb=xyz.slice(),uv=xyz.slice(),finish=new Float32Array(N*2);
 for(let i=1;i<I;i++)F[i]+=F[i-1];
 const groups=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,12+28*N+4*I,L)));
 for(let i=0,j=0;i<N;i++,j+=3){
   let k=v[N*9+i],u=v[N*10+i]/30000,w=v[N*11+i]/30000,t=v[N*12+i]/30000;
   finish[2*i]=k;finish[2*i+1]=v[13*N+i]/2000;
   for(let m=0;m<3;m++){
     xyz[j+m]=(v[m*N+i]+(m===1?26000:0))/32;normal[j+m]=v[(3+m)*N+i]/32767;
     rgb[j+m]=v[(6+m)*N+i];
   }
   let U=1510,V=1248;
   if(k===0){U=u*1254;V=w*1254}
   if(k===1){U=1274+504*Math.max(.008,Math.min(.992,u));V=4+504*w;t=1}
   if(k===2){U=1274+504*u;V=516+w*504;t=-.30}
   if(k===4||k===5||k===7){U=1274+504*(.5+.483*Math.sin(xyz[j]*.018+xyz[j+2]*.012));V=1030+186*(.5+.49*Math.cos(xyz[j+1]*.019+xyz[j+2]*.011));t=-.18}
   uv[j]=U;uv[j+1]=V;uv[j+2]=t;
 }
 return {xyz,rest:xyz.slice(),normal,rgb,uv,original:uv.slice(),finish,groups,N,index:new Uint32Array(F.buffer,F.byteOffset,I)};
}
// Rotate the shoulders against the hips, with a soft transition through the
// cervical spine. Each pose is evaluated from the bind coordinates.
const looks=[
 {label:'Soft',sliders:[16,-27,-31],body:-.335,lift:-.035,roll:.058,nod:.026},
 {label:'Playful',sliders:[64,-62,30],body:.33,lift:.065,roll:-.156,nod:.076},
 {label:'Poised',sliders:[-54,8,-18],body:-.52,lift:.038,roll:.003,nod:-.055}
];
function stance(obj,id){
 const pose=looks[id],{xyz,rest,normal}=obj;
 const bindNormal=obj.bindNormal||(obj.bindNormal=normal.slice());
 xyz.set(rest);normal.set(bindNormal);
 if(!pose)return;
 const {body,lift,roll,nod}=pose;
 for(let i=0,j=0;i<obj.N;i++,j+=3){
  const x=rest[j],y=rest[j+1],z=rest[j+2];
  if(y<550)continue;
  const neck=step(y,1320,1445),torso=step(y,550,1240)*(1-neck);
  const arc=roll*neck+lift*torso,turn=body*torso,pitch=nod*neck;
  const c=Math.cos(arc),s=Math.sin(arc),a=Math.cos(turn),b=Math.sin(turn),u=Math.cos(pitch),v=Math.sin(pitch);
  // Head tilt pivots below the ear, with the lower locks settling on the dress.
  const pivot=1260+213*neck;
  const X=a*x+b*(z-31),Y=y-pivot,Z=a*(z-31)-b*x;
  const Y1=s*X+c*Y;
  xyz[j]=c*X-s*Y;
  xyz[j+1]=u*Y1-v*Z+pivot;
  xyz[j+2]=v*Y1+u*Z+31;
  const nx=bindNormal[j],ny=bindNormal[j+1],nz=bindNormal[j+2];
  const tx=a*nx+b*nz,tz=a*nz-b*nx,ty=s*tx+c*ny;
  normal[j]=c*tx-s*ny;
  normal[j+1]=u*ty-v*tz;
  normal[j+2]=v*ty+u*tz;
 }
}

function expression(obj,smile,gaze,focus,pose=-1){
  if(obj.pose!==pose){
    stance(obj,pose);
    obj.pose=pose;
    obj.anchor=obj.xyz.slice();
  }
  const anchor=obj.anchor;

  const {rest,xyz,finish,uv,original}=obj;
  const end=obj.groups.find(g=>g[0]==='Collar')[1];
  for(let i=0,j=0;i<end;i++,j+=3){
    const k=finish[2*i];
    if(k===1){uv[j]=Math.min(1776,Math.max(1276,original[j]-gaze*66));continue}
    const x=rest[j],y=rest[j+1],z=rest[j+2];if(y<1418||z<65)continue;
    const q=Math.abs(x),s=Math.sign(x),fr=step(z,70,121);
    const g=(x,a,w)=>Math.exp(-(((x-a)/w)**2));
    const corner=smile*fr*g(q,27,14)*g(y,1472,13),cheek=smile*g(q,37,20)*g(y,1498,23)*fr;
    const inner=focus*fr*g(q,21,19)*g(y,1551,9),outer=focus*fr*g(q,45,18)*g(y,1556,9);
    xyz[j]=anchor[j]+s*(corner*2.6+cheek*.84-inner*1.75);
    xyz[j+1]=anchor[j+1]+corner*(3.7-.65*s)+cheek*2.65-3.4*inner+1.55*outer;
    xyz[j+2]=anchor[j+2]+cheek*1.68-corner*1.66+.63*inner;
  }
}
function view(cam){
 let {width,height,angle,tilt=0,span,center,pivot=46,offset=0}=cam;
 const c=Math.cos(angle),s=Math.sin(angle),a=Math.cos(tilt),b=Math.sin(tilt);
 return {c,s,a,b,cx:width*.5+offset,cy:height*.5,scale:height/span,center,pivot};
}
if(typeof module!=='undefined')module.exports={looks,read,atlas,expression,view,W,H,step};
