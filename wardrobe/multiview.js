'use strict';
// Vespera 4.4. Browser cage and action offsets from the Multiview Blender file.
// There is one fixed texture chart, including separate UV islands for the eyes.
function decodeMultiview(buffer){
  const [n,t,nm,cap,count,steps,indices,version]=new Uint32Array(buffer,0,8);
  if(version!==1||n>49287||t!==284892||nm!==2962)throw Error('Incompatible portrait');
  const view=new DataView(buffer);
  let pos=32;
  function read(rows,cols,wide=false){
    const data=wide?new Uint32Array(rows*cols):new Int16Array(rows*cols);
    for(let k=0;k<cols;k++){
      let val=0;
      for(let i=0;i<rows;i++){
        val+=wide?view.getInt32(pos,true):view.getInt16(pos,true);
        data[cols*i+k]=val;
        pos+=wide?4:2;
      }
    }
    return data;
  }
  function surface(size,kind){
    const raw=read(size,8),v=new Float32Array(13*size);
    for(let i=0;i<size;i++){
      const k=i*13;
      for(let j=0;j<6;j++)v[k+j]=raw[i*8+j]/(j<3?48:32767);
      v[k+6]=v[k+8]=raw[i*8+6]/8;
      v[k+7]=v[k+9]=raw[i*8+7]/8;
      v[k+11]=kind;
    }
    return v;
  }
  const v=surface(n,0),f=read(t,1,true),m=new Uint8Array(buffer,pos,n).slice();pos+=n;
  const mask=read(nm,6),actions={};
  for(const key of ['Smile','Smirk','Focus','Concern','Surprise','Blink'])actions[key]=read(n,3);
  const groom={v:surface(cap+count*steps*2,3),f:read(indices,1,true),cap,count,steps};
  if(pos!==buffer.byteLength||!f.every(i=>i<n)||!groom.f.every(i=>13*i<groom.v.length))throw Error('Damaged multiview data');
  return {v,f,m,mask,actions,groom};
}
// Repose is part of the mesh. Keep the endpoint of every measured action,
// including full lid closure, when biasing the neutral cage.
function settlePortrait(head){
  const {v,m,actions}=head, G=(x,r)=>Math.exp(-x*x/(r*r));
  for(let i=0;i<m.length;i++){
    if(m[i]===10)continue;
    const k=13*i,x=v[k],a=Math.abs(x),y=v[k+1],z=v[k+2];
    const front=Math.max(0,Math.min(1,(z-38)/37));
    const lower=front*G(y-468,32), brow=G(y-390,8)*G(a-38,15)*front;
    const cheek=G(y-440,19)*G(a-39,16)*front;
    const lift=G(y-468,11)*G(a-24,11)*front;
    const smile=lower*(.475+.08*Math.sign(x))+.19*cheek;
    const blink=.245+.015*Math.sign(x);
    for(let d=0;d<3;d++){
      const j=i*3+d;
      let shift=(actions.Smile[j]*smile+actions.Blink[j]*blink)/192;
      if(m[i]===11){
        const t=Math.floor(((i-47819)%12)/2)/5;
        const curl=t*t*(.48+.52*G(a-37,10))*(1+.18*Math.sin(Math.floor((i-47819)/12)*1.63));
        shift+=d===0?1.04*curl*Math.sign(x)+(i%2?-.058:.058):d===1?-1.62*curl:2.13*curl;
      }
      if(d===0)shift+=Math.sign(x)*(.5*cheek-.77*front*G(y-484,20)*G(a-38,16));
      if(d===1)shift-=.76*lift+(.52+.51*Math.sign(x))*brow+.34*cheek;
      if(d===2)shift+=.59*cheek+.52*G(y-473,6)*G(a,13)*front;
      // Ease the underside of the chin back into the front of the neck.
      if(d===1)shift+=4.1*G(z-51,17)*G(y-504,8)*G(x,29);
      // The scan ends in a wider ring than the athletic body's throat.
      // Taper that ring *inside* the collar surface before it terminates.
      if(d===0&&y>478){
        let w=Math.min(1,(y-478)/29);
        v[k]*=1-.196*w*w*(3-2*w)*Math.max(0,Math.min(1,(66-z)/29));
      }
      v[k+d]+=shift;
      for(const name in actions){
        const keep=y>497?0:name==='Blink'?1: name==='Smile'?.55:name==='Smirk'?.80:1;
        actions[name][j]-=Math.round(shift*192*keep);
      }
    }
  }
}
// Work in the portrait's cylindrical chart. These are surface pigments,
// independent of orbit, dynamic illumination, gaze and skin tint.
function portraitPigment(chart){
  const data=chart.data,G=(x,r)=>Math.exp(-x*x/(r*r));
  let seed=5701;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let v=72;v<710;v++)for(let u=229;u<892;u++){
    const p=(v*1440+u)*4,y=(v-318)/3.19+400,x=(u-560)/3.19,a=Math.abs(x);
    const cheek=G(a-43,22)*G(y-437,18), nose=G(x,13)*G(y-439,10);
    const hollow=G(a-48,13)*G(y-459,13),bridge=G(x,5.5)*G(y-418,14);
    const socket=G(a-35,19)*G(y-399,7.5),crease=G(a-41,13)*G(y-398,6);
    const brow=G(a-36,21)*G(y-388+.038*(a-30),4.8);
    const shadows=G(a-32,14)*G(y-412,4.4), eye=G(a-29,14)*G(y-406,6.5);
    const red=Math.max(0,Math.min(1,(data[p]-data[p+1]-40)/36));
    const lip=G(x,22)*G(y-470,9)*red, lower=G(y-476,2)*G(x-2,11)*red;
    const hairline=G(y-341-.006*a*a,12);
    const noise=(random()+random()-1)*4.5+1.2*Math.sin(.16*u+.09*v)*Math.sin(v*.26);
    const tone=1-.10*socket-.13*crease-.111*brow-.047*hollow-.074*hairline+.044*shadows+.029*bridge;
    data[p]=data[p]*tone+noise+5*cheek+3*nose+5*lip+6*lower+3*eye;
    data[p+1]=data[p+1]*tone+noise-6*cheek-3*nose-16*lip-6*socket+9*lower;
    data[p+2]=data[p+2]*tone+noise-2*cheek-4*nose-6*lip+10*lower+2*socket;
  }
  // Fine, irregular sun spots across the cheeks and bridge.
  for(let i=0;i<290;i++){
    const x=(random()-.5)*340,y=405-12*G(x,50)+43*(random()+random()-1);
    const size=.65+1.8*random()**3,opacity=.037+.126*random()**3;
    for(let j=-5;j<=5;j++)for(let k=-5;k<=5;k++){
      const p=(Math.floor(y+j)*1440+Math.floor(560+x+k))*4,w=opacity*G(j,size)*G(k,size);
      data[p]*=1-w*.62;data[p+1]*=1-w;data[p+2]*=1-w;
    }
  }
  for(const cy of [132,401])for(let j=-95;j<=95;j++)for(let i=-96;i<=96;i++){
    const p=((cy+j)*1440+1284+i)*4, x=i/6,y=j/6-.24,r=Math.hypot(x,y);
    const theta=Math.atan2(y,x)+.013*Math.sin(6*r);
    const fibres=8*Math.sin(77*theta+.85*r)+6*Math.cos(115*theta-.5*r)+5*Math.cos(38*theta+1.5*r)+5*Math.sin(23*theta);
    const pool=G(r-3.9,1.62), amber=G(r-2.96,.69);
    const iris=1/(1+Math.exp(9*(r-6.18))), pupil=1/(1+Math.exp(12*(r-2.81)));
    const depth=(.83+.19*Math.tanh(y*.6))*(1-.39*G(r-5.85,.44));
    const glint=G(x+1.63,.58)*G(y+1.77,.65)*141+G(x-2.82,.43)*G(y-.94,.40)*71;
    for(let d=0;d<3;d++){
      const fresh=([42,45,47][d]+pool*([58,59,45][d]+fibres)+amber*[43,17,-5][d])*depth;
      const tint=fresh*(1-pupil)+[16,15,18][d]*pupil;
      const white=data[p+d]*.9+[34,31,32][d];
      data[p+d]=(1-iris)*white+iris*tint+glint;
    }
  }
  return chart;
}
function installMultiview(model,head,map,reference=null,alternate=null){
  settlePortrait(head);
  // Reserve the portrait tile only once. Classic and Lucia share the old tile.
  const ctx=model.image.getContext('2d');
  const standard=ctx.getImageData(0,3329,1440,762);
  ctx.drawImage(map,0,3329);
  const painted=portraitPigment(ctx.getImageData(0,3329,1440,762));
  ctx.putImageData(standard,0,3329);
  const start=model.ranges[88]*13,end=model.ranges[90]*13;
  const original=model.v.slice(start,end),mask=original.slice();
  for(let k=0;k<head.mask.length;k++)mask[Math.floor(k/6)*13+k%6]=head.mask[k]/(k%6<3?48:32767);
  const bunStart=model.ranges[98]*13,legacyCrown=head.groom.v.slice();
  // The older heads have a higher crown than the Multiview skull.
  for(let i=0;i<legacyCrown.length;i+=13){
    const y=legacyCrown[i+1],z=legacyCrown[i+2];
    const w=Math.min(1,Math.max(0,(375-y)/72));
    const top=w*w*(3-2*w);
    legacyCrown[i+1]-=16.2*top*Math.min(1,Math.max(0,(94-z)/54));
    legacyCrown[i]*=1+.042*top;
    legacyCrown[i+2]+=top*(z-13)*.069;
  }
  model.multiview=head;
  const hazel=ctx.getImageData(2184,8,368,600),espresso=ctx.getImageData(2184,8,368,600);
  const rgb=espresso.data;
  for(let k=0;k<rgb.length;k+=4){
    const p=33*((.27*rgb[k]+.59*rgb[k+1]+.14*rgb[k+2])/80)**1.42;
    rgb[k]=p*1.16;rgb[k+1]=p*.79;rgb[k+2]=p*.66+3;
  }
  let photo;
  if(reference){
    const cast=typeof Sienna!=='undefined'?Sienna:require('./sienna.js');
    model.sienna=cast.build(head,mask);
    const throat=[];
    for(let i=model.ranges[12];i<model.ranges[14];i++){
      const j=i*13,r=j-model.upperStart*13;
      const x=model.rest[r],y=model.rest[r+1],z=model.rest[r+2];
      if(y<459||y>=532||z<5)continue;
      const [dy,dz]=cast.throat(x,y,z);
      throat.push([j,r,y,z,dy,dz]);
    }
    model.sienna.throat=throat;
    ctx.drawImage(reference,0,3329);
    photo=ctx.getImageData(0,3329,1440,762);
    ctx.putImageData(standard,0,3329);
  }
  let alternateChart,baseHair;
  if(alternate){
    const fit=typeof Elise!=='undefined'?Elise:require('./elise.js');
    model.elise=fit.build(head,mask);
    ctx.drawImage(alternate,0,3329);
    alternateChart=ctx.getImageData(0,3329,1440,762);
    ctx.putImageData(standard,0,3329);
  }
  model.refreshPortrait=label=>{
    const elise=label==='Elise',sienna=label==='Sienna'||elise;
    const active=sienna||label==='Multiview';
    for(const [j,r,y,z,dy,dz] of model.sienna?.throat||[]){
      model.v[j+1]=model.rest[r+1]=sienna?y+dy:y;
      model.v[j+2]=model.rest[r+2]=sienna?z+dz:z;
    }
    if(active)ctx.putImageData(elise?alternateChart:sienna?photo:painted,0,3329);
    else ctx.putImageData(standard,0,3329);
    model.v.set(elise?model.elise.mask:sienna?model.sienna.mask:active?mask:original,start);
    ctx.putImageData(sienna?espresso:hazel,2184,8);
    model.v.set(sienna?model.sienna.groom:active?head.groom.v:legacyCrown,bunStart);
    // Keep the pre-existing long locks clear of the new ears.
    if(!model.silkRest)model.silkRest=model.v.slice(13*model.ranges[96],13*model.ranges[98]);
    const silk=13*model.ranges[96];
    model.v.set(model.silkRest,silk);
    const ramp=(v,a,b)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
    if(active)for(let j=silk;j<13*model.ranges[98];j+=13){
      const x=model.v[j],y=model.v[j+1],z=model.v[j+2];
      // Offset the part and lay the right front layers behind the ear.
      // A single continuous warp keeps the scalp and flyaways together.
      const cap=ramp(y,420,298);
      const side=x>0?1:-1,ax=Math.abs(x);
      const temple=ramp(ax,23,58)*ramp(z,-43,32);
      const comb=temple*ramp(y,338,409)*ramp(y,614,454);
      const tuck=(side>0?1:.36)*ramp(y,318,421)*ramp(y,624,487)*ramp(z,-59,34)*ramp(ax,24,51);
      model.v[j]-=cap*(x*.114+9.4*ramp(ax,78,6));
      model.v[j]+=side*(comb*5.8+tuck*6.7-4.8*ramp(ax,75,118)*ramp(y,667,522));
      model.v[j+1]+=cap*(12.1-6.2*ramp(z,36,92))+4.2*ramp(y,395,340)*ramp(z,59,91);
      model.v[j+2]-=cap*5.6*ramp(z,47,101)+comb*19+tuck*37;
      model.v[j+1]+=2.1*Math.sin(x*.097)*ramp(y,312,353)*ramp(y,382,354)*ramp(z,44,93);
      // Soften the long forelock at the cheek. The ear must remain behind
      // the front ribbon when the camera is looking down the centreline.
      if(sienna){
        const fringe=ramp(z,24,63)*ramp(ax,34,53)*Math.exp(-(((y-438)/47)**2));
        model.v[j]-=side*(7.4*fringe+3.5*ramp(z,7,32)*ramp(ax,40,59)*Math.exp(-(((y-451)/16)**2)));
        model.v[j+2]+=9.3*fringe;
      }
      const r=((y-418)/31)**2+((z+1)/20)**2;
      if(r<3&&Math.abs(x)<80)model.v[j]-=Math.sign(x)*14*Math.exp(-r)*Math.min(1,(80-Math.abs(x))*.108);
    }
    if(elise||model.sleekEnd){
      const first=model.ranges[97],end=model.ranges[99],ix=model.all||model.faces;
      baseHair??=ix.slice(first,end);
      if(elise){
        const comb=typeof Sleek!=='undefined'?Sleek:require('./sleek.js');
        model.sleekEnd=comb(model,ix);
      }else{
        model.sleekEnd=null;ix.set(baseHair,first);
      }
      model.skeleton.bind(model);
    }
    model.atlasRevision++;
    model.onAtlasChange?.(ctx);
  };
}
if(typeof module!=='undefined')module.exports={decodeMultiview,installMultiview};
