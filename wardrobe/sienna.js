'use strict';
// Sienna uses the topology of the Multiview rig. Fit a new surface in 3D
// so the eyelids, teeth, temples, mask and all expression targets agree.
const Sienna=(()=>{
  const gauss=(d,s)=>Math.exp(-d*d/(s*s));
  function smooth(d,l,h){
    const t=Math.min(1,Math.max(0,(d-l)/(h-l)));
    return t*t*(3-2*t);
  }
  // The profile defines the bridge, nose tip, philtrum and chin projection.
  // The front camera constrains the canthi, cheek width and mouth corners.
  // Apply an identical displacement to both bind surfaces up to the
  // larynx, fading completely before the first high-neck garment ring.
  function throat(x,y,z){
    const front=smooth(z,6,40),blend=gauss(x,34)*smooth(y,535,509)*smooth(y,474,502);
    const tuck=gauss(z-62,16.2)*blend;
    const bridge=gauss(z-45,17)*front*gauss(y-502,18)*gauss(x,29)*smooth(y,532,512);
    return [-4.45*tuck,11.75*bridge+1.8*tuck];
  }
  function fit(x,y,z){
    const a=Math.abs(x),side=Math.sign(x),G=gauss;
    const anterior=smooth(z,19,75),rim=smooth(z,38,67);
    const orbit=G(y-405,17)*smooth(a,6,17)*smooth(a,57,41)*rim;
    const tip=G(a,12)*G(y-436,11)*anterior;
    const wedge=G(a-31,19)*G(y-433,16)*rim;
    const upper=G(a-34,23)*G(y-385,13)*rim;
    const jaw=G(y-473,24)*G(a-45,19)*smooth(z,7,53);
    const lips=G(y-470,15)*smooth(a,35,18)*anterior;
    const chin=G(y-495,18)*G(a,26)*smooth(z,58,92);
    const p=x+side*(.087*(a-30)*orbit+1.14*wedge+1.65*jaw+.85*upper
          +.064*a*lips-.09*a*tip-.42*chin);
    const q=y+(.22-.146*(a-29)-.095*(y-404))*orbit
          -1.14*wedge-.52*upper+1.56*jaw-.93*tip+.32*lips+.85*chin;
    const r=z-2.65*G(a,14)*G(y-401,12)*anterior+.68*tip
      -1.31*G(a,14)*G(y-452,8)*anterior+1.91*wedge-.86*upper
      +1.28*lips+1.12*chin+1.72*jaw-.76*G(y-478,6)*G(a,11)*anterior;
    const [dy,dz]=throat(p,q,r);
    return [p,q+dy,r+dz];
  }
  function surface(source,actions,materials){
    const v=source.slice(), G=gauss;
    const targets=actions?Object.fromEntries(Object.entries(actions).map(([k,d])=>[k,d.slice()])):{};
    for(let i=0;i<v.length/13;i++){
      const k=13*i,x=v[k],y=v[k+1],z=v[k+2];
      if(z<18){
        // Taper the lower rim of the earlobe towards the jaw.
        v[k]-=Math.sign(x)*4.5*G(y-447,12)*G(z,13)*smooth(Math.abs(x),47,65);
        continue;
      }
      const c=fit(x,y,z);
      v.set(c,k);
      // Transport normals by the inverse transpose of the local fit.
      const u=fit(x+.04,y,z),b=fit(x,y+.04,z),w=fit(x,y,z+.04);
      const n=[];
      for(let d=0;d<3;d++){u[d]-=c[d];b[d]-=c[d];w[d]-=c[d]}
      for(let d=0;d<3;d++){
        const j=(d+1)%3,h=(d+2)%3;
        n.push(v[k+3]*(b[j]*w[h]-b[h]*w[j])+v[k+4]*(w[j]*u[h]-w[h]*u[j])+v[k+5]*(u[j]*b[h]-u[h]*b[j]));
      }
      const length=Math.hypot(...n);
      if(length>1e-9)for(let d=0;d<3;d++)v[k+3+d]=n[d]/length;
      if(!actions)continue;
      const j=i*3;
      for(const name in actions){
        const a=actions[name];
        if(!a[j]&&!a[j+1]&&!a[j+2])continue;
        const t=fit(x+a[j]/192,y+a[j+1]/192,z+a[j+2]/192);
        for(let d=0;d<3;d++)targets[name][j+d]=Math.round((t[d]-c[d])*192);
      }
      if(materials[i]===10){
        // Recalibrate the corneal projection after reshaping the eye socket.
        const side=c[0]>0?1:-1;
        v[k+6]=v[k+8]=1284+6*(c[0]-side*30.4);
        v[k+7]=v[k+9]=3329+(side===1?401:132)+6*(c[1]-404.19);
      }
      if(materials[i]===11){
        // Individual, curved upper lashes. Their tips rotate down when closing.
        const t=Math.floor(((i-47819)%12)/2)/5;
        const f=t*(.4+.6*G(Math.abs(x)-36,13)),phase=Math.floor((i-47819)/12);
        const lift=f*(1.46+.54*Math.sin(phase*2.14));
        v[k+1]-=lift;v[k+2]+=f*1.9;
        v[k]+=(i%2?-.053:.053)*(1-t*.83)+Math.sign(x)*f*.54;
        targets.Blink[j+1]+=Math.round(lift*236);
      }
    }
    return {v,actions:targets};
  }
  function build(head,mask){
    const data=surface(head.v,head.actions,head.m);
    const {cap,count,steps}=head.groom,groom=head.groom.v.slice();
    // Sink the first two samples into the swept cap along its curvature.
    for(let n=0;n<count;n++)for(let s=0;s<4;s++)for(let b=0;b<2;b++){
      const k=(cap+2*(n*steps+s)+b)*13;
      const root=smooth(groom[k+2],12,48)*smooth(groom[k+1],418,365)*gauss(s,1.69);
      groom[k+1]-=root*2.1;groom[k+2]-=root*1.7;
    }
    // Follow the slope from the ear to the knot at the nape.
    for(let k=0;k<groom.length;k+=13){
      const x=Math.abs(groom[k]),y=groom[k+1],z=groom[k+2];
      const w=smooth(y,420,476)*smooth(z,-112,-58)*smooth(z,-8,-35);
      groom[k+1]+=w*(7.1+2.4*smooth(x,25,48));
      groom[k+2]+=w*3.4;
    }
    return {...data,groom,f:head.f,m:head.m,mask:surface(mask).v};
  }
  return {surface,build,throat};
})();
if(typeof module!=='undefined')module.exports=Sienna;
