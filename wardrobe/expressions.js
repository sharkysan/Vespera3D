
'use strict';
// Facial actions are defined in neutral space, before the head bone turns.
// All chart edges, lashes, eyes and jewellery follow the same displacement.
class Expressions {
  // A small, slow change in expression strength between blinks. Both paths
  // evaluate identical weights over the eight-second loop.
  static performance(key,strength,time){
    const t=time*Math.PI/4, f=Math.sin(t)**2;
    if(key==='Neutral')return ['Smile',.252*f*(1+.64*Math.sin(t))*(.83+.17*Math.cos(t*3-.65))];
    return [key,strength*(1-f*(.145+.062*Math.sin(t)))];
  }
  static lids(time){
    const t=time%8;
    return Math.max(...[2.06,5.70,6.08].map(c=>{
      const v=(t-c)/(t<c?.097:c===6.08?.125:.177);
      return Math.abs(v)>=1?0:(c===6.08?.74:1)*Math.cos(v*Math.PI*.5)**2;
    }));
  }
  constructor(figure,actions=null){
    const n=figure.ranges[0];
    this.rest=figure.v.slice(0,13*n);
    this.shapes={};
    this.jaw=0;
    for(const key of ['Smile','Smirk','Focus','Concern','Surprise']){
      this.shapes[key]={position:new Float32Array(3*n),normal:new Float32Array(3*n)};
    }
    const G=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
    const ramp=(v,l,h)=>{const t=Math.max(0,Math.min(1,(v-l)/(h-l)));return t*t*(3-2*t)};
    if(!actions)for(let i=0;i<n;i++){
      // Evaluate action units in the casting coordinates, independent of fitting.
      const x=this.rest[i*13]/.968,y=421+(this.rest[i*13+1]-406)/.956,z=3+(this.rest[i*13+2]-3)/.97;
      const q=Math.abs(x),sign=x/Math.sqrt(49+x*x),front=ramp(z,34,82);
      if(!front)continue;
      const innerBrow=G(q,17,14)*G(y,402,12),outerBrow=G(q,40,17)*G(y,400,12);
      const upper=G(q,31,14)*G(y,414,6),lower=G(q,32,16)*G(y,428,7);
      const corner=G(q,28,15)*G(y,487,14),mouth=G(x,0,22)*G(y,492,11);
      const cheek=G(q,40,21)*G(y,451,21),smileLine=G(q,33,11)*G(y,471,17);
      const lip=G(x,0,16)*G(y,496,5.5),chin=G(x,0,42)*G(y,516,17);
      const nostril=G(q,12,8)*G(y,462,7),outerEye=G(q,49,10)*G(y,418,11);
      const put=(name,dx,dy,dz)=>{
        const d=this.shapes[name].position;
        d[3*i]=front*dx;d[3*i+1]=front*dy;d[3*i+2]=front*dz;
      };
      const widen=4.35*corner+1.18*cheek+1.32*smileLine+.58*nostril;
      const lift=6.15*corner+4.08*cheek+2.75*smileLine+2.29*lower+1.32*outerEye+.7*nostril;
      const depth=2.57*cheek-2.9*corner-1.45*mouth-.62*smileLine;
      put('Smile',sign*widen*.57, -(.74+.039*sign)*lift+1.06*upper-.95*outerBrow+.86*lip+.45*chin, depth);
      const one=ramp(x,-17,16);
      put('Smirk',sign*(one*.74*widen-(1-one)*corner)+.72*mouth,
        -one*(.74*lift+.77*upper)+(1-one)*(1.8*corner-5.7*outerBrow-2.8*innerBrow)+1.05*one*innerBrow,
        one*depth+1.44*mouth);
      put('Focus',-sign*(2.2*innerBrow+.88*corner+1.1*outerBrow),
        4.15*innerBrow-1.12*outerBrow+1.74*upper-1.81*lower+3.21*corner-1.46*lip-.78*chin,
        1.42*innerBrow+1.16*cheek-.92*mouth-.5*corner);
      put('Concern',-sign*(1.7*innerBrow+1.5*corner+1.15*outerEye),
        -5.17*innerBrow+1.84*outerBrow-.86*upper-.7*lower+4.84*corner-2.16*lip-1.66*chin,
        1.45*lip-.78*cheek+.78*corner+1.2*chin);
      put('Surprise',sign*(1.45*outerBrow-4.82*corner-.93*cheek),
        -5.92*innerBrow-6.44*outerBrow-2.21*upper+1.55*lower+3.34*corner+3.14*lip+4.54*chin,
        3.87*mouth+2.09*corner-1.51*chin-.8*cheek);
    }
    // Restore the original normal at zero strength. Add the change in smooth
    // area normals at full strength, including the surface around the lips.
    const faces=figure.faces;
    const normals=delta=>{
      const a=new Float32Array(n*3),p=new Float32Array(n*3);
      for(let i=0;i<n;i++)for(let j=0;j<3;j++)p[3*i+j]=this.rest[13*i+j]+(delta?delta[3*i+j]:0);
      for(let h=0;h<figure.ranges[1];h+=3){
        const i=3*faces[h],j=3*faces[h+1],k=3*faces[h+2];
        const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
        const u=p[k]-p[i],v=p[k+1]-p[i+1],w=p[k+2]-p[i+2];
        const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
        for(let t=h;t<h+3;t++){
          const l=3*faces[t];a[l]+=nx;a[l+1]+=ny;a[l+2]+=nz;
        }
      }
      for(let k=0;k<a.length;k+=3){
        const m=Math.hypot(a[k],a[k+1],a[k+2])||1;
        a[k]/=m;a[k+1]/=m;a[k+2]/=m;
      }
      return a;
    };
    this.lidIDs=[];this.eyes=[];
    const delta=figure.rig.lids[Number(figure.face==='Classic')];
    const blink=this.shapes.Blink={position:new Float32Array(n*3),normal:new Float32Array(n*3)};
    for(let i=0;i<delta.length;i+=4){
      const k=delta[i];this.lidIDs.push(k);
      for(let j=0;j<3;j++)blink.position[k*3+j]=delta[i+1+j]/40;
    }
    if(actions){
      // Carry the measured Blender offsets through to animation and GLB.
      this.lidIDs=[];
      for(const [key,data] of Object.entries(actions)){
        const dst=this.shapes[key].position;
        dst.fill(0);
        for(let k=0;k<data.length;k++)dst[k]=data[k]/192;
      }
      for(let k=0;k<n;k++){
        const a=3*k,p=blink.position;
        if(p[a]||p[a+1]||p[a+2])this.lidIDs.push(k);
      }
    }
    for(let i=0;i<n;i++)if(figure.surface[i]===10)this.eyes.push(i);
    if((figure.face==='Sienna'||figure.face==='Elise')&&figure.sienna.jaw){
      const source=figure.sienna.jaw,n3=41499*3;
      const shape=this.shapes.jawOpen={position:new Float32Array(n*3),normal:new Float32Array(n*3)};
      for(let k=0;k<n3;k++)shape.position[k]=source[k]/1536;
      ['Smile','Surprise','Smirk','Focus','Concern'].forEach((name,i)=>{
        const a=this.shapes[name].position;
        for(let k=0;k<n3;k++)a[k]+=source[(i+1)*n3+k]/8192;
      });
    }
    if(figure.face==='Elise'){
      // Lift the cheek pads and soften the lower lids with the smile.
      // Keep this in the morph so a GLB gets the same expression in Blender.
      const smile=this.shapes.Smile.position;
      for(let k=0;k<41499;k++){
        const j=k*13,x=this.rest[j],a=Math.abs(x),y=this.rest[j+1],z=this.rest[j+2];
        const front=ramp(z,37,74);
        const cheek=G(a,40,17)*G(y,431,16)*front;
        const lower=G(a,31,13)*G(y,413,5.8)*front*ramp(y,405,410);
        const crease=G(a,28,11)*G(y,463,10)*front;
        const lift=1-.083*Math.sign(x);
        smile[k*3]+=.74*cheek*Math.sign(x);
        smile[k*3+1]-=lift*(1.71*cheek+.87*lower+.87*crease);
        smile[k*3+2]+=1.46*cheek+.28*lower-.47*crease;
      }
    }
    const initial=normals(null);
    for(const shape of Object.values(this.shapes)){
      const end=normals(shape.position);
      for(let j=0;j<end.length;j++)shape.normal[j]=end[j]-initial[j];
    }
  }
  apply(vertices,key,value){
    const r=this.rest,d=this.shapes[key];
    const jaw=this.shapes.jawOpen,g=this.jaw;
    if((!d||value===0)&&!g){vertices.set(r);return}
    for(let i=0,k=0;i<r.length;i+=13,k+=3){
      for(let j=0;j<3;j++)vertices[i+j]=r[i+j]+(d?d.position[k+j]*value:0)+(g?jaw.position[k+j]*g:0);
      const x=r[i+3]+(d?d.normal[k]*value:0)+(g?jaw.normal[k]*g:0);
      const y=r[i+4]+(d?d.normal[k+1]*value:0)+(g?jaw.normal[k+1]*g:0);
      const z=r[i+5]+(d?d.normal[k+2]*value:0)+(g?jaw.normal[k+2]*g:0);
      const l=Math.sqrt(x*x+y*y+z*z)||1;
      vertices[i+3]=x/l;vertices[i+4]=y/l;vertices[i+5]=z/l;
    }
  }
}
if(typeof module!=='undefined')module.exports=Expressions;

