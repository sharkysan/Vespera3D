'use strict';
// A separate studio silhouette, fitted to the three-view figure. The joint
// hierarchy and interface rings of the existing wardrobe stay intact.
function installRunway(m,fabric){
 const {sin,cos,PI,hypot,abs,exp,max,min,pow}=Math;
 const step=(t,a=0,b=1)=>{t=min(1,max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
 const bell=(d,r)=>exp(-d*d/(r*r));
 const mix=(a,b,t)=>a+t*(b-a);
 function spline(rows){
   return y=>{
     let j=0;while(j+2<rows.length&&rows[j+1][0]<y)j++;
     let a=rows[j],b=rows[j+1],c=rows[max(0,j-1)],d=rows[min(rows.length-1,j+2)];
     const h=b[0]-a[0],t=min(1,max(0,(y-a[0])/h));
     return a.slice(1).map((x,i)=>{
       const k=i+1;
       return mix(x,b[k],step(t))+h*t*(1-t)*((b[k]-c[k])/(b[0]-c[0])*(1-t)-(d[k]-x)/(d[0]-a[0])*t);
     });
   };
 }
 const shirt=spline([[521,45,-47,55],[542,46,-48,53],[553,53,-54,55],[565,83,-71,62],[579,135,-84,71],[592,149,-87,76],[614,144,-90,85],[650,128,-92,101],[678,128,-91,119],[712,134,-90,144],[731,133,-89,148],[749,128,-88,141],[768,116,-88,120],[788,109,-89,107],[819,102,-87,100]]);
 const waist=spline([[545,38,-38,43],[670,90,-62,70],[785,96,-75,86],[817,97,-78,91],[844,94,-78,90],[880,105,-87,94],[913,119,-101,100],[952,132,-111,95],[980,138,-113,97]]);
 const skirt=spline([[929,128,-113,106],[962,138,-123,110],[991,152,-145,124],[1036,165,-154,126],[1078,173,-152,125],[1145,167,-128,116]]);
 const v=m.v,r=m.ranges,ctx=m.image.getContext('2d');
 const old=ctx.getImageData(0,830,972,1120);
 const ranges=[7,46,47,48].map(id=>[r[id*2-2],r[id*2]]);
 const backup=ranges.map(([a,b],i)=>i===0?m.rest.slice(13*(a-m.upperStart),13*(b-m.upperStart)):v.slice(a*13,b*13));
 const skin=m.surface.slice(r[92],r[94]);
 function patch(first,n,rows,at,flip=false){
   for(let row=0;row<rows;row++)for(let col=0;col<n;col++){
     const u=col/(n-1),t=row/(rows-1);
     const [x,y,z,s,h]=at(u,t);
     v.set([x,y,z,0,0,0,s,h,s,h,0,0,0],13*(first+row*n+col));
   }
   for(let row=0;row<rows;row++)for(let col=0;col<n;col++){
     const i=13*(first+row*n+col);
     const a=i+(col===n-1?2-n:1)*13,b=i+(col===0?n-2:-1)*13;
     const c=i+(row===rows-1?0:n)*13,d=i-(row===0?0:n)*13;
     const ax=v[a]-v[b],ay=v[a+1]-v[b+1],az=v[a+2]-v[b+2];
     const bx=v[c]-v[d],by=v[c+1]-v[d+1],bz=v[c+2]-v[d+2];
     const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
     const scale=(flip?-1:1)/(hypot(x,y,z)||1);
     v.set([x*scale,y*scale,z*scale],i+3);
   }
 }
 function torso(){
   // Keep the throat, then continue the abdominal surface below the skirt
   // line. Both halves of the inherited chart are sampled independently.
   const start=r[12];
   for(let k=start;k<r[14];k++){
     const j=k*13,x=v[j],y=v[j+1],z=v[j+2];
     if(y<550)continue;
     const h=y+55*step(y,780,920);
     const q=Math.atan2(x/105,(z-5)/90),s=sin(q),c=cos(q);
     const [rad,b,f]=waist(h);
     const front=step(c,0,.9),gain=step(y,550,601),dx=rad*s;
     const navel=bell(dx-2,4.2)*bell(h-888,7);
     v[j]=mix(x,dx,gain);
     v[j+1]=h;
     v[j+2]=mix(z,(b+f+(f-b)*c)*.5+front*(1.2*bell(abs(dx)-33,21)*bell(h-872,48)-4.7*navel),gain);
     const [rad1,b1,f1]=waist(h+.2);
     const slope=5*((rad1-rad)*s*s+c*.5*(b1-b+f1-f+c*(f1-f-b1+b)));
     const ny=-slope-.16*(h-888)*navel,nx=s-.39*(dx-2)*navel*front,nz=c*1.15;
     const len=hypot(nx,ny,nz);
     v[j+3]=nx/len;v[j+4]=ny/len;v[j+5]=nz/len;
     const hu=486+480*q/PI;
     v[j+6]=v[j+8]=hu;
     v[j+7]=v[j+9]=1594+170*min(1,max(0,(h-812)/140));
     v[j+10]=v[j+11]=0;
   }
 }
 function garments(){
   patch(r[90],149,111,(u,t)=>{
     const a=2*PI*(u-.5),s=sin(a),c=cos(a);
     const h=521+296*t+3.7*c*(1-t)**9+1.9*sin(3*a-.72)*t**7;
     let [rx,b,f]=shirt(h);
     const underarm=step(abs(s),.44,.97)*bell(h-691,46);
     const fold=1.16*sin(.32*h+2.39*sin(2*a))*bell(h-540,14)
         +.89*sin(.23*h-7*abs(a)+.64*sin(2*a))*underarm
         +1.32*bell(h-792,21)*sin(.27*h-4.6*sin(2*a)+sin(3*a))
         +.9*bell(h-812,1.9)+.65*bell(h-523,1.6);
     const x=(rx+fold)*s;
     const front=c>0?pow(c,.79):c;
     const centre=(b+f)*.5-11.8*bell(h-727,57);
     const fall=bell(h-729,42)*step(c,.13,.75);
     const z=centre+(c>0?f-centre:centre-b)*front+fold*c+
       fall*(8.7*bell(abs(x)-58,35)-3.8*bell(x,29));
     return [x,h,z,6+960*u,838+t*414];
   });
   let first=r[90]+149*111;
   for(const side of [-1,1]){
     patch(first,65,36,(u,t)=>{
       const a=2*PI*(u-.5),s=sin(a),c=cos(a);
       const shape=pow(max(.004,sin(min(1,t*1.54)*PI*.5)),.63);
       const h=581+t*111-9*t*s;
       const fine=.95*bell(t-.89,.19)*sin(37*t+4*a)+1.48*bell(t-.96,.014);
       return [side*(136+24*t+(43-1*t+fine)*shape*s),h,-34+(55-4*t+fine)*shape*c,6+960*u,1784+159*t];
     },side<0);
     first+=65*36;
   }
   patch(r[92],147,66,(u,t)=>{
     const a=2*PI*(u-.5),c=cos(a),s=sin(a);
     const h=933+20*c-4*s+192*t-18*c*t+5.3*sin(2*a-.6)*t;
     const [rad,b,f]=skirt(h);
     const ruching=2.53*sin(32*t+2.1*sin(a+.04)+4.3*s*s)*bell(t-.37,.35)
        +1.62*sin(43*t-2.1*c+4.65*s)*bell(t-.61,.3)
        +1.6*bell(t-.041,.012)+1.21*bell(t-.974,.016);
     return [(rad+ruching)*s,h,(b+f+(f-b)*c)/2+ruching*c,6+960*u,1268+300*t];
   });
   // Tights meet the interchangeable tall black boots at the original seam.
   for(let k=r[92]+147*66;k<r[94];k++){
     const j=k*13,y=v[j+1],x=v[j],z=v[j+2];
     if(y<984){
       const t=step(y,984,920);
       v[j]*=1-.29*t;v[j+2]*=1-.31*t;v[j+1]+=49*t;
     }
     if(y>1070){
       if(y<1150 && abs(x)<34)v[j+1]=min(y,1110+abs(x));
       m.surface[k]=7;
       v[j+6]=v[j+8]=220+abs(x)*1.5;
       v[j+7]=v[j+9]=1581;
       v[j+10]=v[j+11]=0;
     }
   }
 }
 function arms(){
   for(let i=r[94];i<r[96];i++){
     const j=13*i,x=v[j],side=Math.sign(x),y=v[j+1];
     const trim=step(y,745,680),cap=step(y,696,654);
     const h=step(y,990,663),q=step(y,1025,943);
     const axis=160+.082*max(0,y-760);
     v[j]=side*(axis+(abs(x)-axis)*(1-.136*q-.13*trim-.34*cap)+2.1*h-10*cap+4.6*bell(y-763,54));
     v[j+2]-=(.129*q+.066*trim+.35*cap)*(v[j+2]+34);
   }
 }
 m.changeBody=active=>{
   if(!!m.runwayActive===active)return;
   m.runwayActive=active;
   const a=13*(r[12]-m.upperStart);
   if(active){
     ctx.drawImage(fabric,0,830);
     v.set(m.rest.subarray(a,a+backup[0].length),13*r[12]);
     v.set(backup[1],13*r[90]);
     torso();garments();arms();
   }else{
     ctx.putImageData(old,0,830);
     ranges.forEach(([first,last],i)=>{
       // The face manager owns the upper throat.
       if(i===0){
         for(let k=first;k<last;k++)if(backup[0][13*(k-first)+1]>=550)
           v.set(backup[0].subarray(13*(k-first),13*(k-first+1)),k*13);
       }else v.set(backup[i],first*13);
     });
     m.surface.set(skin,r[92]);
   }
   m.rest.set(v.subarray(r[12]*13,r[14]*13),a);
   m.knit.rest.set(v.subarray(r[90]*13,r[92]*13));
   m.prepareFit(r[12],r[14]);m.knit.prepareFit(r[90],r[92]);
   m.knit.bust=m.bust;m.knit.shape=m.shape;
   m.knit.applyFit(r[90],r[92],r[91],r[93]);
   m.applyFit(r[12],r[14],r[13],r[15]);
   m.skeleton.bind(m);m.fitRevision++;m.atlasRevision++;m.onAtlasChange?.(ctx);
 };
}
if(typeof module!=='undefined')module.exports=installRunway;
