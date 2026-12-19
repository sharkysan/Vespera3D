'use strict';
// Use the original rig's split lip boundaries. Blend deltas are generated
// by the Anyone3D adaptation in import/anyone.py. No remote service at runtime.
function articulate(head,packed){
  const n=41499*3;
  if(packed.length!==n*6)throw Error('Jaw data size');
  const v=new Float32Array(49287*13),m=new Uint8Array(49287),f=head.f.slice();
  v.set(head.v);m.set(head.m);
  let id=head.m.length,offset=0;
  const free=[];
  // Repurpose collapsed pole triangles on the rigid eyeballs. Every
  // nonzero-area triangle, original UV and skinning index stays intact.
  function same(a,b){return v[13*a]===v[13*b]&&v[13*a+1]===v[13*b+1]&&v[13*a+2]===v[13*b+2]}
  for(let i=0;i<f.length;i+=3){
    const a=f[i],b=f[i+1],c=f[i+2];
    if(Math.min(a,b,c)>=41499&&(same(a,b)||same(a,c)||same(b,c)))free.push(i);
  }
  const vertex=(x,y,z,u,w)=>{
    v.set([x,y,z,x*.035,0,1,u,w,u,w,0,0,0],id*13);m[id]=12;return id++;
  };
  function grid(cols,rows,sample){
    const start=id;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=sample(i/cols,j/rows),k0=k-cols-2;
      if(!i||!j)continue;
      if(offset+2>free.length)throw Error('Oral geometry capacity');
      f.set([k0,k0+1,k],free[offset++]);f.set([k,k-1,k0],free[offset++]);
    }
  }
  // Recessed oral cavity, then a separate curved arch of upper incisors.
  grid(12,1,(s,t)=>{
    const x=(s-.5)*47;
    return vertex(x,456+23*t,93.1-.019*x*x+4.6*Math.exp(-(((Math.abs(x)-20.7)/4.7)**2)),1352+48*s,4000+54*t);
  });
  for(let sign of [-1,1])for(let [a,b,drop] of [[0,7.8,0],[7.8,14,-.79],[14,19,-.94]]){
    grid(3,2,(s,t)=>{
      const tooth=sign>0?s:1-s,X=a+.055+(b-a-.11)*tooth;
      const x=sign*X,round=Math.pow(2*tooth-1,2);
      return vertex(x,460+(9.18+drop-.52*round)*t-.004*x*x,96-.021*x*x-.61*round+.45*Math.sin(t*3),1334+77*tooth,3867+84*t);
    });
  }
  head.v=v;head.f=f;head.m=m;
  head.jaw=packed;
}
if(typeof module!=='undefined')module.exports=articulate;
