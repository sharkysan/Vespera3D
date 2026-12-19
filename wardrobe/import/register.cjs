// Offline texture projection from the original three-view Sienna study.
// Run at the repository root with the study PNG as the first argument.
const fs=require('node:fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const {create}=require('../../tests/dress.cjs');
const {surface}=require('../sienna.js');
const {abs:abs,exp,sqrt,floor,ceil,round,min,max,hypot}=Math;
const clamp=(v,a,b)=>min(b,max(a,v));
function step(x,a,b){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function mix(a,b,t){return a.map((x,i)=>x+(b[i]-x)*t)}
const G=(x,w)=>exp(-x*x/(w*w));
async function register(file){
 const image=await loadImage(file);
 const W=image.width,H=image.height;
 if(W!==1957||H!==804)throw Error('Expected the original three-camera study');
 const src=createCanvas(W,H).getContext('2d');
 src.drawImage(image,0,0);
 const data=src.getImageData(0,0,W,H).data;
 function sample(u,v){
   const x=clamp(u-.5,0,W-2),y=clamp(v-.5,0,H-2),i=floor(x),j=floor(y),d=x-i,e=y-j;
   const o=4*(i+j*W),p=o+4*W;
   return [0,1,2].map(k=>((1-d)*data[o+k]+d*data[o+4+k])*(1-e)+((1-d)*data[p+k]+d*data[p+4+k])*e);
 }
 // Rasterize triangles in the UV domain, resolving overlaps by radial depth.
 const {model}=await create(true);
 const {v:orig,m,f,actions}=model.multiview;
 const {v}=surface(orig,actions,m);
 const w=1440,h=762,canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
 const tile=model.image.getContext('2d').getImageData(0,3329,w,h);
 const dst=tile.data,depth=new Float32Array(w*h).fill(-1);
 const point=(i)=>[v[i*13+6]-.5,v[i*13+7]-3329.5];
 for(let n=0;n<81736*3;n+=3){
   const a=f[n],b=f[n+1],c=f[n+2];
   if(m[a]!==0)continue;
   const [x,y]=point(a),[u,t]=point(b),[s,q]=point(c);
   const det=(u-x)*(q-y)-(s-x)*(t-y);
   if(abs(det)<.001||max(x,u,s)-min(x,u,s)>150)continue;
   for(let j=ceil(min(y,t,q));j<=floor(max(y,t,q));j++)for(let i=ceil(min(x,u,s));i<=floor(max(x,u,s));i++){
    const l=((i-x)*(q-y)-(j-y)*(s-x))/det,r=((j-y)*(u-x)-(i-x)*(t-y))/det,o=1-l-r;
    if(min(o,l,r)<-.0001)continue;
    const attr=k=>v[13*a+k]*o+v[13*b+k]*l+v[13*c+k]*r;
    const X=attr(0),Y=attr(1),Z=attr(2),ax=abs(X);
    const z=hypot(X,Z-12),p=j*w+i;
    if(depth[p]>z)continue;
    depth[p]=z;
    const start=Array.from(dst.slice(p*4,p*4+3));
    const col=project(X,Y,Z,ax,start);
    dst.set(col,4*p);
   }
 }
 function project(x,y,z,a,start){
    // Calibrated projection for the central features. Corrections for lens
    // foreshortening are expressed in pixels of the original source.
    const eye=G(a-30,23)*G(y-405,12),outer=step(a,31,46);
    const jaw=G(y-473,30),nose=G(x,16)*G(y-441,16);
    const u=330.3+2.47*x+3.9*jaw+2.3*nose-.025*x*eye;
    let v=322+2.504*(y-404)+.87*jaw-.016*x;
    v+=eye*(.5+.65*outer)-.8*nose;
    // Render the lash line on the lid boundary, excluding iris and sclera
    // from the skin island even at full closure.
    const canthus=(a-29)/14;
    const center=405.55-1.83*canthus;
    if(y>389&&y<420&&a>12&&a<49){
      const fade=step(a,12,18)*step(a,49,42);
      const line=309.75+10.5*canthus*canthus-3*canthus-(x>0?1:0);
      const low=336.6-7.9*canthus*canthus-2*canthus-(x>0?1:0);
      if(y<center)v+=(min(line,v-7.7*G(y-center+3,7.1))-v)*fade;
      else v+=(max(low,v+1.5*G(y-center-4,6))-v)*fade;
    }
    v-=8.8*G(y-344,14)*G(a,47);
    const f=sample(u,v);
    // Off-axis colour replaces the stretched frontal cheek and jaw.
    const du=991.6+1.888*a-1.622*z, dv=321+2.498*(y-404);
    const ob=sample(clamp(du,937,1083),clamp(dv,174,507));
    const profile=sample(clamp(1678-2.50*z,1490,1661),clamp(dv,235,469));
    const corner=step(y,443,488);
    const side=step(a,41-17*corner,62-23*corner)*step(z,100,58);
    const tilt=step(z,66,29)*step(a,41,60);
    let col=mix(f,ob,side);
    col=mix(col,profile,tilt*.78);
    const ear=step(a,58,67)*step(z,32,11)*step(y,379,400)*step(y,467,441);
    const pinna=sample(clamp(1697-z*2.59,1659,1730),clamp(318+2.12*(y-404),302,429));
    col=mix(col,pinna,ear);
    // The oblique camera sees the far jaw projected against the neck.
    // Feather to the side cheek before the silhouette crosses that edge.
    const lower=step(y,443,478)*step(a,22,49)*step(z,87,42);
    const cheek=sample(clamp(du,969,1021),clamp(dv-11,402,466));
    col=mix(col,cheek,lower*.87);
    const shadow=step(y,443,471)*step(a,23,37)*step(y,510,490)*step(z,84,47);
    col=mix(col,[194,137,110],shadow*.65);
    const fade=step(y,326,347)*step(y,511,493)*step(z,7,53);
    const coverage=max(ear*.76,fade*(1-step(a,51,65)*step(y,406,358)));
    // Keep the material consistent with the body's natural pigment.
    const base=col.map((k,d)=>k*[1.016,1.043,1.062][d]+[1,3,5][d]);
    return mix(start,base,coverage);
 }
 // Retain physically separate corneas. Project the iris alone into a larger
 // chart island so it can slide under the upper and lower lids in motion.
 for(const [cx,cy] of [[1284,132],[1284,401]]){
   const fibre=require('./iris.cjs')(cy===132?-1:1);
   for(let dy=-98;dy<=98;dy++)for(let dx=-103;dx<=103;dx++){
     let x=dx/6,y=dy/6,r=hypot(x,y);
     const i=4*(cx+dx+w*(cy+dy));
     // Humanoit's procedural iris field removes the camera reflections
     // present in the reference. Leave one small catchlight for GLB viewers.
     let iris=r<6.15?fibre(x,y):[0,0,0];
     const glint=G(x+1.54,.51)*G(y+1.53,.39)*118;
     iris=iris.map(k=>k+glint);
     let sclera=[182,164,158].map((c,d)=>(c-(d===0?4:25)*step(abs(x),7,15))*(.96-.086*step(abs(y),3,8)-.275*step(abs(x),6,14)));
     dst.set(mix(iris,sclera,step(r,5.72,6.13)),i);
   }
 }
 // Neutral enamel and recessed mouth cavity occupy two unused atlas patches.
 for(let j=528;j<744;j++)for(let i=1325;i<1424;i++){
   const u=clamp((i-1334)/77,0,1),v=clamp((j-538)/84,0,1);
   const enamel=clamp(.61+.36*v-.30*(2*u-1)**4-.14*G(v-.97,.10),.33,.96);
   const col=j<648?[207*enamel,191*enamel,177*enamel]:[58,24,23];
   dst.set([...col,255],4*(i+j*w));
 }
 ctx.putImageData(tile,0,0);
 fs.writeFileSync('wardrobe/assets/sienna.jpeg',canvas.toBuffer('image/jpeg',98));
}
register(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
