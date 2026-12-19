'use strict';
// The long cut has a vented scalp and back curtain. The shorter front layers
// are combed along independent guides and bound to the same dynamic hair rig.
function combSilk(base){
  const verts=[],index=[],fibres=[];
  let seed=241109;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const step=t=>Math.min(1,Math.max(0,t));
  function curve(g,t){
    const u=step(t)*(g.length-1),i=Math.min(g.length-2,Math.floor(u)),s=u-i;
    const a=g[Math.max(i-1,0)],b=g[i],c=g[i+1],d=g[Math.min(i+2,g.length-1)];
    return b.map((v,h)=>v+s*.5*(c[h]-a[h]+s*(2*a[h]-5*v+4*c[h]-d[h]+s*(3*(v-c[h])+d[h]-a[h]))));
  }
  for(const side of [-1,1]){
    const left=side<0;
    // Distinct lengths and bends break a mirror-symmetric outline.
    const guides=[
      [[1,303,82,1],[24,299,89,8],[46,318,91,13],[57,355,88,12],[54,401,85,8],[61,440,87,9],
        [77,478,83,9],[82,513,84,8],[70,552,83,6],[69,583,95,4],[89,618,106,0]],
      [[16,289,70,2],[46,305,80,13],[65,333,80,18],[73,384,73,18],[72,421,67,16],
        [83,470,64,17],[91,516,67,19],[84,566,72,17],[87,598,94,14],[101,632,106,9],[95,666,127,0]],
      [[31,288,54,3],[58,309,69,15],[78,346,57,18],[82,389,43,17],[85,436,40,18],[94,473,38,16],
        [98,515,46,17],[100,557,63,16],[111,593,75,13],[116,632,88,8],[109,670,116,0]],
      [[30,286,43,1],[69,316,42,15],[86,354,26,18],[90,400,17,20],[93,449,13,18],
        [105,501,18,17],[108,552,36,12],[119,581,57,10],[124,615,68,6],[119,649,81,0]],
      [[5,315,89,1],[26,326,98,4],[42,350,98,3.4],[47,384,94,2],[48,410,90,1.5],
        [52,438,92,1.6],[64,463,91,1],[72,486,84,0]]
    ];
    for(const [g,guide] of guides.entries()){
      const thin=g===4;
      for(let layer=0;layer<(thin?41:51);layer++){
        const fine=layer>=(thin?2:7), cols=fine?2:9,rows=fine?41:61;
        const start=base+verts.length/13;
        if(fine)fibres.push([start,rows,cols]);
        const offset=layer===0?0:fine?(rand()-.5)*2.73:(layer-3.5)*.346;
        const width=fine?.044+rand()**2*.122:layer===0?.947:(.12+rand()*.20);
        const phase=rand()*6.28,sep=layer===0?0:fine?rand()*4.9:.9+rand()*2.7;
        const wave=thin?1.2:layer===0?0:fine?5.7*rand():2.3;
        const u0=450+rand()*307, uvSpan=fine?1.2:layer===0?58:13;
        const length=layer===0?1:.83+.23*rand();
        const path=t=>{
          const [x,y,z,w]=curve(guide,t);
          const fall=step((y-370)/150);
          const bend=left?-7*Math.sin((y-360)*.038)-3:3*Math.sin((y-354)*.045);
          const arc=Math.sin(t*Math.PI*.95);
          const fx=x+offset*w*.87+bend*fall+wave*Math.sin(phase+11*t)*arc+(left?3:0);
          const fy=y+(!left?0:(g===0?9:g===1?-15:6))*fall+Math.min(0,(length-1))*170*fall
               +Math.cos(phase)*wave*arc-3*sep*(1-step(t*5));
          const fz=z-offset*w*.44+(sep+wave*Math.cos(phase+10*t))*arc+(left?2:0)+Math.max(0,fy-y)*.42;
          const sweep=step((y-338)/69)*step((567-y)/124);
          return [side*(fx+(left?0:4)*sweep),fy,fz-(left?2:8)*sweep,w];
        };
        for(let row=0;row<rows;row++){
          const t=row/(rows-1), [x,y,z,w]=path(t);
          const a=path(t-.002),b=path(t+.002),T=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
          const twist=side*(.28+.21*g+.25*Math.sin(9*t+g));
          const B=unit(cross(T,[twist,-.52*(1-step(3*t)),1])),N=unit(cross(B,T));
          const radius=fine?width*(1-t**5):Math.max(.018,width*w);
          for(let col=0;col<cols;col++){
            const u=2*col/(cols-1)-1;
            const normal=unit(N.map((n,j)=>n+.76*u*B[j]));
            const p=[x,y,z].map((c,j)=>c+radius*(B[j]*u+N[j]*.38*(1-u*u)));
            const f=512/9/(1+T[1]);
            verts.push(...p,...normal,u0+uvSpan*.5*(u+1),49+526*t,T[0]*f,T[2]*f,0,3,0);
            if(row&&col){
              const h=start+row*cols+col;
              index.push(h-1-cols,h-cols,h,h-1-cols,h,h-1);
            }
          }
        }
      }
    }
  }
  return {v:new Float32Array(verts),f:new Uint32Array(index),fibres};
}
if(typeof module!=='undefined')module.exports=combSilk;
