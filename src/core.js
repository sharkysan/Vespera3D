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
      const u=x-256,v=y-256,R=Math.hypot(u,v)/109,a=Math.atan2(v,u),vein=Math.sin(a*76+R*12+Math.sin(a*21)*3);
      const stria=10*Math.sin(a*156+R*13+2*Math.sin(17*a))+8*Math.sin(a*207+8*R)+vein*13+9*Math.cos(a*30+R*6)+16*(rand()-.5);
      let h=step(R,.445,.502)*(1-step(R,.78,1.01)),amber=step(R,.92,.46),k=step(R,.92,1.05);
      h*=.58+.225*Math.sin(a)+.16*Math.cos(4*a+3);
      const base=8+step(R,.38,.53)*22;
      r=base+(65+amber*51+stria)*h;g=base-2+(78+amber*8+stria)*h;b=base+1+(44-amber*16+stria*.64)*h;
      const redness=step(R,1.35,2.25),white=162-47*redness+rand()*8;
      r+=(white+18*redness-r)*k;g+=(white-6-redness*18-g)*k;b+=(white-9-redness*19-b)*k;
      const shadow=.35+.65*step(y,141,280);
      r*=shadow;g*=shadow;b*=shadow;
    }else if(y<1024){
      let t=x+.55*Math.sin(y*.032)+.5*Math.sin(y*.045+x*.07);
      r=g=b=188+23*Math.sin(t*1.38)+11*Math.sin(t*2.79)+17*Math.cos(t*.47)+6*rand();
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
   if(k===1){U=1274+504*u;V=4+504*w;t=1}
   if(k===2){U=1274+504*u;V=516+w*504;t=-.30}
   if(k===4||k===5||k===7){U=1274+504*(.5+.483*Math.sin(xyz[j]*.018+xyz[j+2]*.012));V=1030+186*(.5+.49*Math.cos(xyz[j+1]*.019+xyz[j+2]*.011));t=-.18}
   uv[j]=U;uv[j+1]=V;uv[j+2]=t;
 }
 return {xyz,rest:xyz.slice(),normal,rgb,uv,original:uv.slice(),finish,groups,N,index:new Uint32Array(F.buffer,F.byteOffset,I)};
}
function expression(obj,smile,gaze,focus){
  const {rest,xyz,finish,uv,original}=obj;
  const end=obj.groups.find(g=>g[0]==='Collar')[1];
  for(let i=0,j=0;i<end;i++,j+=3){
    const k=finish[2*i];
    if(k===1){uv[j]=original[j]-gaze*64;continue}
    const x=rest[j],y=rest[j+1],z=rest[j+2];if(y<1418||z<65)continue;
    const q=Math.abs(x),s=Math.sign(x),fr=step(z,70,121);
    const g=(x,a,w)=>Math.exp(-(((x-a)/w)**2));
    const corner=smile*fr*g(q,27,14)*g(y,1471,14),cheek=smile*g(q,37,20)*g(y,1498,23)*fr;
    const inner=focus*fr*g(q,21,19)*g(y,1551,9),outer=focus*fr*g(q,45,18)*g(y,1556,9);
    xyz[j]=x+s*(corner*2.6+cheek*.84-inner*1.75);
    xyz[j+1]=y+corner*4.2+cheek*2.9-3.4*inner+1.65*outer;
    xyz[j+2]=z+cheek*1.68-corner*1.66+.63*inner;
  }
}
function view(cam){
 let {width,height,angle,tilt=0,span,center,pivot=46,offset=0}=cam;
 const c=Math.cos(angle),s=Math.sin(angle),a=Math.cos(tilt),b=Math.sin(tilt);
 return {c,s,a,b,cx:width*.5+offset,cy:height*.5,scale:height/span,center,pivot};
}
if(typeof module!=='undefined')module.exports={read,atlas,expression,view,W,H,step};
