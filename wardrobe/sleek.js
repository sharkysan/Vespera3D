'use strict';
// A centre part, two continuous scalp-to-back panels, and finer flyaways.
// Hair UV2 uses the same stereographic tangent encoding as Silk.
function Sleek(m,ix){
 const r=m.ranges,v=m.v;
 let j=r[96],h=r[97],seed=7182;
 const {cos,sin,PI,hypot,min,max}=Math;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const unit=a=>{const f=hypot(...a)||1;return a.map(x=>x/f)};
 const sub=(a,b)=>a.map((x,k)=>x-b[k]);
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 const mix=(a,b,t)=>a+(b-a)*t;
 function curve(g,t){
   const f=min(1,max(0,t))*(g.length-1),i=min(g.length-2,Math.floor(f)),s=f-i;
   const a=g[max(i-1,0)],b=g[i],c=g[i+1],d=g[min(i+2,g.length-1)];
   return b.map((q,k)=>q+.5*s*(c[k]-a[k]+s*(2*a[k]-5*q+4*c[k]-d[k]+s*(3*(q-c[k])+d[k]-a[k]))));
 }
 const rows=[
 [[0,334,84],[0,302,71],[0,288,32],[0,284,-11],[0,297,-61],[0,332,-97]],
 [[23,336,87],[29,304,71],[31,294,33],[32,290,-12],[25,304,-63],[0,355,-106]],
 [[46,350,81],[55,325,66],[58,312,31],[58,309,-17],[43,325,-72],[0,383,-111]],
 [[61,375,61],[72,353,49],[75,342,19],[73,340,-27],[54,353,-82],[0,417,-112]],
 [[62,407,23],[76,385,19],[83,376,-3],[82,379,-42],[59,391,-91],[0,463,-113]],
 [[53,425,-13],[76,420,-26],[87,421,-35],[82,426,-67],[59,433,-102],[0,508,-116]],
 [[52,476,-8],[78,473,-24],[90,475,-49],[85,481,-82],[55,485,-108],[0,559,-119]],
 [[48,540,-23],[76,542,-51],[89,544,-75],[84,549,-103],[55,552,-117],[0,619,-124]],
 [[53,606,-70],[77,610,-84],[91,613,-97],[83,617,-113],[54,620,-122],[0,682,-129]],
 [[52,672,-86],[78,678,-94],[90,683,-106],[81,691,-121],[54,695,-128],[0,752,-128]],
 [[52,736,-94],[77,751,-99],[87,761,-109],[77,771,-121],[55,784,-128],[0,802,-126]]
 ];
 v.fill(0,13*j,13*r[98]);
 for(const side of [-1,1]){
   function guide(u){
     return rows.map((row,i)=>{
       let [x,y,z]=curve(row,u);
       const n=sin(u*34+i*.4+side)*.9+sin(60*u-i*.21)*.58;
       const part=Math.exp(-u*u*10);
       const lift=i===1?-2.2:i===2?-2:0;
       const shift=i===0?.33*Math.sin(u*65)+side*.06*part+2.65*part:0;
       return [shift+side*(x+(i>0?min(1,x/7)*n:0)),y+.48*side+cos(u*9+side)*.73+lift*part,z+n*.64];
     });
   }
   function strip(u0,u1,cols,count,offset,taper,loose,root=0){
     let start=j;
     const phase=rand()*2*PI,tex=435+rand()*(389-377*(u1-u0));
     const paths=Array.from({length:cols},(_,c)=>guide(mix(u0,u1,c/(cols-1))));
     const ends=paths.map((_,c)=>.009*sin(43*mix(u0,u1,c/(cols-1)))+.008*cos(87*mix(u0,u1,c/(cols-1))));
     const A=guide(u0-.002),B=guide(u1+.002);
     for(let i=0;i<count;i++){
       const t=i/(count-1),fade=sin(PI*t);
       const ta=root+t*(taper-root);
       const tangent=unit(sub(curve(paths[0],ta+.002),curve(paths[0],ta-.002)));
       const across=unit(sub(curve(B,ta),curve(A,ta)));
       const n=unit(cross(across,tangent)).map(x=>x*side);
       for(let k=0;k<cols;k++){
         const u=mix(u0,u1,k/(cols-1)),s=ta+ends[k]*ta**7;
         const P=curve(paths[k],s);
         const T=cols>2?unit(sub(curve(paths[k],s+.002),curve(paths[k],s-.002))):tangent;
         let N=n;
         if(cols>2){
           const l=curve(paths[max(0,k-1)],s),b=curve(paths[min(k+1,cols-1)],s);
           N=unit(cross(sub(b,l),T)).map(x=>x*side);
         }
         const f=56.88889/max(.01,1+T[1]);
         for(let d=0;d<3;d++){
           if(root && d===1)P[d]+=(2.8+sin(phase)*1.9)*(1-t)**3;
           if(root && d===2)P[d]+=(1.6+Math.sin(phase))*(1-t)**4;
           if(d===1 && u<.05)P[d]+=1.56*Math.exp(-((t/.052)**2))*(1-u/.05);
           if(d===0 && !root && cols===2)P[d]+=.64*sin(phase+15*t)*(1-t)**16;
           if(d===1)P[d]+=Math.max(0,1-u*10)*(.65*sin(t*35+side)+1.25*sin(t*16));
           P[d]+=N[d]*(offset*(.54+.46*fade)+.58*sin(phase+12*t)*fade*loose);
           if(cols===2 && d===1)P[d]+=Math.max(0,1-u*21)*(1.6+1.1*sin(phase+18*t))*sin(t*PI*3);
           if(cols===2)P[d]+=across[d]*(loose*sin(phase+t*8)*fade*2.3-(k-.5)*(u1-u0)*202*t**6);
         }
         v.set([...P,...N,tex+377*(u-u0),38+529*t,T[0]*f,T[2]*f,0,3,0],j*13);
         if(k&&i){
           const a=j-cols-1;
           if(side===1)ix.set([a,a+1,j,a,j,j-1],h);
           else ix.set([a,j,a+1,a,j-1,j],h);
           h+=6;
         }
         j++;
       }
     }
   }
   // Lift the fine front layers off the part. The ends tuck behind the
   // helix. A few shorter fibres sit lower along the temple and forehead.
   function temple(i){
     const strand=i/196,short=i<32,fly=i%11===0;
     const u=short?rand()*.05:strand*.238;
     const t0=short?.048+rand()*.263:rand()*.015;
     const t1=short?.362+rand()*.053:.389+rand()*.22;
     const seed=rand()*6.283,delta=rand()*.32;
     const path=guide(u),other=guide(u+.003);
     const width=short?.17:fly?.129:.28+rand()*.43;
     const base=442+rand()*370;
     const arch=(fly?4.9:.45)+.56*sin(21*u)+.53*cos(91*u)+3.37*rand();
     function node(t){
       const phase=t0+(t1-t0)*t;
       const B=curve(path,phase);
       const ease=Math.sin(PI*t)**.68;
       const rise=(short?.56:1)*arch*ease;
       const front=Math.exp(-(((phase-.24)/.21)**2));
       const q=1-Math.exp(-t*14);
       B[0]+=side*(rise*(.41+.44*sin(phase*5))+.77*sin(phase*34+seed)*ease+delta*q);
       B[1]+=short?(3+randFixed)*Math.sin(t*PI):(-rise*1.11*front+.88*sin(phase*27+seed)*ease)-2;
       B[2]+=(short?2.4:rise*.63)*front+1.12*ease*Math.cos(phase*8+seed);
       return B;
     }
     const randFixed=rand()*4;
     for(let a=0;a<52;a++){
       const t=a/51,phase=t0+(t1-t0)*t;
       const P=node(t);
       const T=unit(sub(node(min(1,t+.003)),node(max(0,t-.003))));
       const across=unit(sub(curve(other,phase),curve(path,phase)));
       const N=unit(cross(across,T)).map(x=>x*side);
       const U=unit(cross(T,N));
       const f=56.88889/max(.01,1+T[1]);
       for(let k=0;k<2;k++){
         const q=(k-.5)*width*min(1,7*t+.16,5-5*t);
         v.set([P[0]+q*U[0],P[1]+q*U[1],P[2]+q*U[2],...N,base+k*2,39+444*phase,T[0]*f,T[2]*f,0,3,0],j*13);
         if(k&&a){
           const b=j-3;
           ix.set([b,b+1,j,b,j,j-1],h);h+=6;
         }
         j++;
       }
     }
   }
   strip(0,1,94,86,0,.958,0);
   // Stagger the fine roots along the hairline and the temples.
   for(let i=0;i<88;i++){
     const u=.012*rand(),r=.003+rand()*.316;
     strip(u,u+.00075+rand()*.0016,2,28,1.3,.43+.06*rand(),.68,r);
   }
   for(let b=0;b<358;b++){
     const fine=b>252,u=(b>328?.014:.997)*rand();
     strip(u,min(1,u+(fine?.0014+.0016*rand():.004+rand()*.009)),2,54,(fine?1.31+rand()*2.34:rand()*2),.88+rand()*.117,fine?1.32:.47);
   }
   for(let i=0;i<196;i++)temple(i);
 }
 if(j>r[98]||h>r[99])throw Error('Sleek geometry exceeds allocated hair region');
 return h;
}
if(typeof module!=='undefined')module.exports=Sleek;
