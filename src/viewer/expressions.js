'use strict';
// Facial actions are defined in neutral space, before the head bone turns.
// All chart edges, lashes, eyes and jewellery follow the same displacement.
class Expressions {
  constructor(figure){
    const n=figure.ranges[0];
    this.rest=figure.v.slice(0,13*n);
    this.shapes={};
    for(const key of ['Smile','Smirk','Focus','Concern','Surprise']){
      this.shapes[key]={position:new Float32Array(3*n),normal:new Float32Array(3*n)};
    }
    const G=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
    const ramp=(v,l,h)=>{const t=Math.max(0,Math.min(1,(v-l)/(h-l)));return t*t*(3-2*t)};
    for(let i=0;i<n;i++){
      const x=this.rest[i*13],y=this.rest[i*13+1],z=this.rest[i*13+2];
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
      const lift=6.35*corner+3.8*cheek+2.9*smileLine+1.76*lower+1.32*outerEye+.7*nostril;
      const depth=2.57*cheek-2.9*corner-1.45*mouth-.62*smileLine;
      put('Smile',sign*widen, -lift+.74*upper-.95*outerBrow+.86*lip+.45*chin, depth);
      const one=ramp(x,-17,16);
      put('Smirk',sign*(one*widen-(1-one)*corner)+.72*mouth,
        -one*(lift+.77*upper)+(1-one)*(1.8*corner-5.7*outerBrow-2.8*innerBrow)+1.05*one*innerBrow,
        one*depth+1.44*mouth);
      put('Focus',-sign*(2.2*innerBrow+.88*corner+1.1*outerBrow),
        5.05*innerBrow-1.12*outerBrow+1.74*upper-1.81*lower+3.21*corner-1.46*lip-.78*chin,
        1.42*innerBrow+1.16*cheek-.92*mouth-.5*corner);
      put('Concern',-sign*(1.7*innerBrow+1.5*corner+1.15*outerEye),
        -7.07*innerBrow+1.84*outerBrow-.86*upper-.7*lower+6.64*corner-2.16*lip-1.66*chin,
        1.45*lip-.78*cheek+.78*corner+1.2*chin);
      put('Surprise',sign*(1.45*outerBrow-4.82*corner-.93*cheek),
        -7.72*innerBrow-8.14*outerBrow-2.21*upper+1.55*lower+3.34*corner+3.14*lip+4.54*chin,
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
    const initial=normals(null);
    for(const shape of Object.values(this.shapes)){
      const end=normals(shape.position);
      for(let j=0;j<end.length;j++)shape.normal[j]=end[j]-initial[j];
    }
  }
  apply(vertices,key,value){
    const r=this.rest,d=this.shapes[key];
    if(!d||value===0){vertices.set(r);return}
    for(let i=0,k=0;i<r.length;i+=13,k+=3){
      for(let j=0;j<3;j++)vertices[i+j]=r[i+j]+d.position[k+j]*value;
      const x=r[i+3]+d.normal[k]*value,y=r[i+4]+d.normal[k+1]*value,z=r[i+5]+d.normal[k+2]*value;
      const l=Math.sqrt(x*x+y*y+z*z)||1;
      vertices[i+3]=x/l;vertices[i+4]=y/l;vertices[i+5]=z/l;
    }
  }
}
if(typeof module!=='undefined')module.exports=Expressions;
