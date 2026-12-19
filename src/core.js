// Vespera portrait study. Shared between the browser and the offline inspection tools.
const PI=Math.PI, W=2560,H=1536, step=(x,a,b)=>{let t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function atlas(cv,photo){
  cv.width=W;cv.height=H;let g=cv.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(photo,0,0);
  let im=g.createImageData(512,1260),d=im.data,seed=7281;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // The eye UVs reference the portrait on the two independently fitted
  // corneas. Keep just the other material swatches in the secondary strip.
  for(let y=512;y<1260;y++)for(let x=0;x<512;x++){
    let i=(y*512+x)*4,r,g,b;
    if(y<1024){
      let t=x+1.41*Math.sin(y*.019+x*.019)+.67*Math.sin(y*.042+x*.065);
      r=g=b=182+52*Math.sin(t*1.38)+28*Math.sin(t*2.79)+32*Math.cos(t*.47)+34*Math.sin(t*.17)+10*rand();
    }else{
      r=g=b=y>1239?255:212+36*(rand()-.5)+7*Math.cos(y*.95+x*1.91);
    }
    d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;
  }
  g.putImageData(im,2056,0,0,512,512,748);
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
   let U=2278,V=1248;
   if(k===0){U=u*2048;V=w*1344}
   if(k===1){U=u*1254-230;V=w*1254+1016;t=1}
   if(k===2){U=2060+504*u;V=516+w*504;t=-.30}
   if(k===7){U=2058+460*u;V=4+460*w;t=.77}
   if(k===4||k===5){U=2060+504*(.5+.483*Math.sin(xyz[j]*.018+xyz[j+2]*.012));V=1030+186*(.5+.49*Math.cos(xyz[j+1]*.019+xyz[j+2]*.011));t=-.18}
   uv[j]=U;uv[j+1]=V;uv[j+2]=t;
 }
 return {xyz,rest:xyz.slice(),normal,rgb,uv,original:uv.slice(),finish,groups,N,index:new Uint32Array(F.buffer,F.byteOffset,I)};
}
// Rotate the shoulders against the hips, with a soft transition through the
// cervical spine. Each pose is evaluated from the bind coordinates.
// Slider order matches expression() -- smile, gaze, brow.
const looks=[
 {label:'Soft',sliders:[0,0,0],body:-.36,lift:-.037,roll:.023,nod:0},
 {label:'Playful',sliders:[50,-43,31],body:.33,lift:.065,roll:-.156,nod:.076},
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
    if(k===1){
      const u=original[j],v=original[j+1];
      const weight=step(Math.abs(u-(rest[j]<0?172:648)),107,50)*step(Math.abs(v-1441),35,24);
      uv[j]=u-gaze*22*weight;
      continue;
    }
    const x=rest[j],y=rest[j+1],z=rest[j+2];if(y<1418||z<65)continue;
    const q=Math.abs(x),s=Math.sign(x),fr=step(z,70,121);
    const g=(x,a,w)=>Math.exp(-(((x-a)/w)**2));
    const corner=smile*fr*g(q,27,15)*g(y,1469,13),cheek=smile*g(q,37,20)*g(y,1498,23)*fr;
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
