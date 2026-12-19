// Offline texture projection from the original three-view Elise study.
// Run at the repository root with the study PNG as the first argument.
const fs=require('node:fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const {create}=require('../../tests/dress.cjs');
const {surface}=require('../elise.js');
const {abs:abs,exp,sqrt,floor,ceil,round,min,max,hypot}=Math;
const clamp=(v,a,b)=>min(b,max(a,v));
function step(x,a,b){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function mix(a,b,t){return a.map((x,i)=>x+(b[i]-x)*t)}
const G=(x,w)=>exp(-x*x/(w*w));
async function register(file){
 const image=await loadImage(file);
 const W=image.width,H=image.height;
 if(W!==2172||H!==724)throw Error('Expected the original three-camera study');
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
    const tip=G(a,19)*G(y-440,19);
    const lip=G(y-468,14)*step(a,37,24);
    const u=374+2.49*x+3.32*lip+1.16*tip;
    let v=311.7+(y-404)*2.55-.017*x+1.43*tip+1.33*lip;
    // Follow the mucosal edge instead of baking a second eye on the lid.
    const c=(a-30)/15;
    if(a>11&&a<51&&y>385&&y<424){
      const center=405.55-1.64*c, fade=step(a,11,16)*step(a,51,42);
      const up=299+11*c*c-5*c,down=327-6.4*c*c-4.4*c;
      v+=((y<center?min(up,v-4.4*G(y-center+3,6.2)):max(down,v+1.2*G(y-center-4,6)))-v)*fade;
    }
    v+=.285*(30-a)*G(y-387,9);
    const front=sample(u,clamp(v,133,565));
    const turn=step(y,441,497);
    const du=1044+1.86*(z-a);
    const ob=sample(clamp(du,976,1104),clamp(v,194,497));
    const profile=sample(clamp(1750+2.67*z,1833,1945),clamp(v,193,477));
    const side=step(a,44-14*turn,56-16*turn)*step(z,104,61);
    const ear=step(a,58,67)*step(z,28,10)*step(y,370,397)*step(y,460,438);
    const pinna=sample(clamp(1752+z*2.42,1712,1782),clamp(314+2.34*(y-403),282,413));
    let col=mix(front,ob,side);
    col=mix(col,profile,step(z,72,26)*step(a,42,60)*.88);
    col=mix(col,pinna,ear);
    const fade=step(y,328,344)*step(y,513,499)*step(z,7,56);
    const edge=step(a,50,65)*step(y,408,361);
    const coverage=max(ear*.85,fade*(1-.83*edge));
    return mix(start,col.map((k,d)=>k*[1.026,1.04,1.04][d]+[2,3,6][d]),coverage);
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
     iris=iris.map((k,d)=>k*[.68,.94,1.33][d]+glint);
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
 fs.writeFileSync('wardrobe/assets/elise.jpeg',canvas.toBuffer('image/jpeg',98));
}
register(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
