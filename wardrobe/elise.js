'use strict';
// Elise keeps the shared expression cage. Fit a new surface in 3D
// so the eyelids, teeth, temples, mask and all expression targets agree.
const Elise=(()=>{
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
    // Fit the three-view portrait in bind space. Shape the sides of the
    // jaw behind the chin separately from the front plane of the lips.
    const G=gauss,a=Math.abs(x),s=Math.sign(x),rim=smooth(z,12,67);
    const eye=G(y-405,17)*smooth(a,6,17)*smooth(a,57,41)*smooth(z,38,67);
    const lip=G(y-468,13)*smooth(a,39,20)*rim;
    const tip=G(a,12)*G(y-437,11)*rim;
    const ridge=G(a,15)*G(y-409,19)*rim;
    const cheek=G(a-41,21)*G(y-433,19)*rim;
    const j=G(a-45,20)*G(y-471,26)*smooth(z,14,57);
    const chin=G(a,23)*G(y-494,13)*smooth(z,60,88);
    const temple=G(y-391,45)*G(a-58,17)*smooth(z,0,53);
    const p=x+s*(.132*(a-30)*eye+1.32*cheek+2.15*temple+1.05*j-1.19*tip+.054*a*lip-1.33*chin);
    const q=y+(.04-.117*(a-29)-.106*(y-405))*eye-1.97*cheek+.87*tip+1.13*j
       +.40*lip-.6*chin+1.81*G(y-488,15)*smooth(a,20,43)*rim;
    const r=z-2.19*ridge-2.2*tip+1.06*G(a,16)*G(y-383,19)*rim
       +2.38*cheek+2.54*j+1.35*lip+3.02*chin-.8*G(a,11)*G(y-481,5)*rim;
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
        v[k+6]=v[k+8]=1284+6*(c[0]-side*30.1);
        v[k+7]=v[k+9]=3329+(side===1?401:132)+6*(c[1]-404.97);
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
    return {...surface(head.v,head.actions,head.m),mask:surface(mask).v,m:head.m,f:head.f};
  }
  return {surface,build};
})();
if(typeof module!=='undefined')module.exports=Elise;
