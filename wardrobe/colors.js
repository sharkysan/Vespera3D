// The same pigment lookup runs in the WebGL shader, raster path and GLB baker.
const collections=['Original','Nightfall','Solara','Harley Quinn','Evelynn','Ravena','Moondust','Lagoon','Hibiscus'];
const modulesBySlot=[[1,2,3,17,18,23,24,25,26],[4,5,6,21,22,27,28,29,30,46],[8,9,10,19,20,34,41,31,32,47],[11,12,13,36,37,42,43,33,44]];
function rampRGB(color){return color.slice(1).match(/../g).map(v=>parseInt(v,16))}
function dyePalette(skin,hair){
  const rgb=s=>rampRGB(s).map(c=>c/255);
  return new Float32Array([
    1,1,1,...rampRGB(skin).map((v,i)=>v/[222,164,130][i]),...rgb(hair),
    ...rgb('#8565cb'),...rgb('#ac639f'),...rgb('#cedcee'),...rgb('#ecc37b'),...rgb('#b01842'),...rgb('#643891'),...rgb('#302439')
  ]);
}
function tintPixel(k,r,g,b,palette,out){
  if(k<=1){
    out[0]=r*palette[k*3];out[1]=g*palette[k*3+1];out[2]=b*palette[k*3+2];return;
  }
  const y=(r*.28+g*.55+b*.17)/255;
  const v=k===2?Math.pow(y*5.65,.7):Math.pow(y*1.84,.88);
  for(let i=0;i<3;i++)out[i]=Math.min(255,palette[3*k+i]*255*v);
}
function dyeFigure(fig,parts){
  const masks=fig.ink,base=fig.surface;
  // The swept bun is a light brown source, while the loose cuts use raven.
  // Normalize the colour response once for the viewer and portable exports.
  if(fig.hair){
    const rgb=rampRGB(fig.hair);
    for(let i=0;i<3;i++)fig.palette[i+6]=rgb[i]/255*(fig.wig==='Chignon'?(fig.face==='Sienna'?.84:.61):fig.wig==='Silk'?.84:1);
  }
  let off=0;
  for(let id=0;id<fig.rig.groups;id++){
    const limit=fig.ranges[id*2];
    for(;off<limit;off++){
      const material=base[off];
      let dye=0;
      if(id===50||id===49||id===15||id===35&&material===4||id===38&&material===4)dye=fig.hair?2:fig.wig==='Siren'?3:0;
      else if(id===33&&material!==0)dye=material===2?0:6;
      else if(material===0||(id===4&&material===1&&fig.v[off*13+1]>1140))dye=fig.skin?1:0;
      masks[off]=material+16*dye;
    }
  }
  fig.revision++;
}
function addAtlas(g,portrait){
  // Last 768 rows of the colour atlas. Overskirt silk and metal have a woven grain.
  g.drawImage(portrait,0,3329);
  for(let i=0;i<48;i++){
    const l=12+Math.round(9*(1+Math.cos(.38*i))+6*Math.sin(1.75*i));
    g.fillStyle='rgb('+l+','+(l-2)+','+(l+4)+')';g.fillRect(1453+i,3330,1,171);
  }
  const grad=g.createLinearGradient(1780,0,2000,0);
  grad.addColorStop(0,'#080406');grad.addColorStop(.25,'#321819');grad.addColorStop(1,'#b86e5b');
  g.fillStyle=grad;g.fillRect(1740,3350,280,95);
  g.fillStyle='#d9aa68';g.fillRect(2030,3350,80,90);
  g.fillStyle='#cb8d6b';g.fillRect(2120,3350,80,90);
  g.fillStyle="#dfaa8c";g.fillRect(2201,3350,60,90);
  // Smooth chart across waist and hip. Both sides meet at the same albedo.
  // Work in rest-space units to keep details fixed when changing the fit.
  const chart=g.createImageData(1136,412);
  const fall=(d,r)=>Math.exp(-d*d/(r*r));
  // The root-to-tip coordinates on Silk occupy a previously unused atlas
  // rectangle. Filament colour survives both CPU drawing and GLB baking.
  const strand=g.createImageData(424,578);
  for(let j=0;j<578;j++)for(let i=0;i<424;i++){
    const t=(j-15)/550, u=i+1.5*Math.sin(t*9+i*.067)+2.8*Math.cos(5*t+i*.022);
    const grain=Math.sin(2.94*u)+.8*Math.sin(1.94*u)+.55*Math.cos(.92*u+6*t);
    const value=20.7+3.8*grain+3.1*Math.cos(u*.256)+1.85*Math.sin(.45*u+9*t)
     +3.3*Math.cos(21*t-.036*u)+5*fall(t-.134,.064)+18*fall(t,.012);
    const pigment=value*1.54+4.2+4.6*Math.sin(.071*u+2*t)+2.6*Math.cos(u*.32-4*t);
    strand.data.set([pigment*1.22,pigment*.855,pigment*.76+2,255],(j*424+i)*4);
  }
  g.putImageData(strand,425,20);
  for(let j=0;j<412;j++)for(let i=0;i<1136;i++){
    const back=i>=560, a=(i-(back?838:276))/1.4,x=Math.abs(a),y=(j-8)/.515+460;
    let f=.992, flush=0;
    if(!back){
      const neck=fall(y-548,58);
      f+=neck*(.055*fall(x-15-.29*(575-y),7)-.072*fall(x-21-.29*(573-y),7));
      f-=.145*fall(y-592,9)*fall(x,11);
      const collar=y-607+.18*x;
      f+=fall(x-56,48)*(.076*fall(collar,5)-.098*fall(collar+8,7));
      f-=.068*fall(x-33,26)*fall(y-577,17);
      f+=.062*fall(x-60,42)*fall(y-684,54)-.109*fall(x,13)*fall(y-739,45);
      f-=.112*fall(x-45,46)*fall(y-791,19);
      f+=.047*fall(x-28,22)*fall(y-865,69)-.043*fall(x,9)*fall(y-856,40);
      f-=.059*fall(x-63+.086*(y-884),16)*fall(y-887,48);
      f+=.035*fall(x-48,24)*fall(y-938,41);
      f-=.060*fall(y-998+.64*x,7)*fall(x-88,28);
      const d=y-911;
      f-=.32*fall(a+.32,3.9)*fall(d,6.7)+.21*fall(a,6)*fall(d+3,2.85)+.067*fall(a,11)*fall(d,11);
      f+=.088*fall(a,6)*fall(d-6,3);
      flush+=.7*fall(x,9)*fall(d,9);
    }else{
      f-=.084*fall(a,9)*fall(y-777,145)+.049*fall(x-54,22)*fall(y-732,63);
      f+=.037*fall(x-33,21)*fall(y-750,119);
    }
    f-=.046*fall(y-493,65);
    if(i<84){
      const h=(j-14)*2+585;
      f=.982-.037*fall(h-863,27)-.05*fall(h-1078,17)+.021*fall(h-747,82);
      flush=.54*fall(h-868,28)+.32*fall(h-1094,23)+.81*fall(h-1180,28);
      f+=.041*fall(h-1137,19)-.045*fall(h-1155,6)-.056*fall(h-1180,5)-.068*fall(h-1196,4);
    }
    const p=4*(j*1136+i);
    const pore=(Math.sin(i*36.385+j*22.07)*15324.871)%1;
    const hue=.82*Math.cos(.055*a+.032*y)+1.2*Math.sin(.065*y-.052*a)+.73*Math.cos(.21*x-.193*y);
    const c=[226,171,148];
    for(let k=0;k<3;k++)chart.data[p+k]=c[k]*f+2.9*pore+(1-k)*hue-[1,13,11][k]*flush;
    chart.data[p+3]=255;
  }
  g.putImageData(chart,2512,2904);
  const cheek=g.createLinearGradient(0,3350,0,3439);
  cheek.addColorStop(0,'#dda686');cheek.addColorStop(.56,'#dfa98d');cheek.addColorStop(1,'#ce937b');
  g.fillStyle=cheek;g.fillRect(2120,3350,80,90);
  const jersey=g.createImageData(200,350);
  for(let y=0;y<350;y++)for(let x=0;x<200;x++){
    const i=4*(y*200+x),grain=1.65*Math.sin(2.46*x+.4*Math.sin(y*1.6))+.86*Math.cos(1.6*y);
    const bias=(x-100)/100;
    const folds=4.3*fall(y-276,36)*Math.sin(y*.249+1.27*Math.sin(bias*4))
      +2.6*fall(y-193,36)*Math.sin(y*.186-2.25*bias*bias)
      +1.82*fall(y-38,19)*Math.sin(y*.42+1.7*bias);
    const t=19+grain+folds+2.4*Math.sin(.026*y+.44*Math.sin(.12*x));
    jersey.data.set([t,t-1,t+4,255],i);
  }
  g.putImageData(jersey,1266,2750);
  g.save();g.beginPath();g.rect(1262,3118,1236,193);g.clip();
  g.fillStyle='#93695d';g.fillRect(1262,3118,1236,193);
  // Staggered leopard rosettes with broken rings. Repeatable per session.
  let seed=761;
  function rand(){seed=1664525*seed+1013904223>>>0;return seed/4294967296}
  for(let row=0;row<10;row++)for(let col=0;col<44;col++){
    const x=1259+29*col+(row%2)*14+rand()*10,y=3110+23*row+rand()*8;
    g.save();g.translate(x,y);g.rotate(rand()*3.14);g.scale(1.04,.76+rand()*.23);
    const size=6+rand()*7;
    g.beginPath();
    for(let j=0;j<29;j++){
      const a=j*Math.PI/14,r=size*(1+.16*Math.sin(a*3+row)+.09*Math.cos(a*5+col));
      g.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
    g.closePath();g.fillStyle=rand()>.73?'#271217':'#523532';g.fill();
    g.lineJoin=g.lineCap='round';g.strokeStyle='#c39880';g.lineWidth=6;g.stroke();
    g.strokeStyle='#21161e';g.setLineDash([12+rand()*17,rand()*9]);g.lineWidth=4+rand()*3;g.stroke();
    g.fillStyle='#301b19';g.beginPath();g.arc(13,12,1.5+rand()*2.6,0,2*Math.PI);g.fill();g.restore();
  }
  g.restore();
  const torso=g.createImageData(212,281);
  for(let y=0;y<281;y++)for(let x=0;x<212;x++){
    const i=4*(y*212+x),q=Math.abs(x-106);
    const shadow=.072*Math.exp(-(((y-157)/19)**2)-(((q-44)/34)**2))
        +.146*Math.exp(-(((y-73)/40)**2)-((q/9)**2));
    const light=.089*Math.exp(-(((y-28)/46)**2)-(((q-36)/30)**2));
    const grain=.011*Math.sin(x*1.3+y*2.41);
    for(let k=0;k<3;k++)torso.data[i+k]=[222,166,140][k]*(1-shadow+light+grain-.075*q/106);
    torso.data[i+3]=255;
  }
  g.putImageData(torso,1262,2449);
  const sw=g.createImageData(900,640);
  for(let y=0;y<640;y++)for(let x=0;x<900;x++){
    const i=(y*900+x)*4, k=Math.floor(x/300);
    const tone=[[222,187,125],[25,125,120],[109,46,101]][k];
    const grain=Math.sin(2.1*x+.73*y)*.04+.021*Math.sin(x-y*1.87);
    const damask=Math.sin(.133*x+2.5*Math.sin(y*.067))*Math.sin(.117*y+.62*Math.sin(x*.277));
    for(let j=0;j<3;j++)sw.data[i+j]=tone[j]*(1+grain+.13*damask);
    sw.data[i+3]=255;
  }
  g.putImageData(sw,2280,3332);
  // Jacquard fabric, velvet and ivory piping.
  const extra=g.createImageData(460,695);
  for(let y=0;y<695;y++)for(let x=0;x<460;x++){
    let i=(y*460+x)*4;
    const c=x<270?[224,54,82]:y<318?[36,22,54]:[255,233,203];
    const grain=1+.06*Math.sin(x*.9+y*1.8)+.1*Math.sin(x*.1+Math.sin(.05*y)*2)*Math.cos(.1*y);
    for(let k=0;k<3;k++)extra.data[i+k]=c[k]*grain;
    extra.data[i+3]=255;
  }
  g.putImageData(extra,3184,3341);
  for(let coral=0;coral<2;coral++){
    const strip=g.createImageData(353,580);
    for(let y=0;y<580;y++)for(let x=0;x<353;x++){
      const t=(y-132)/300,i=(y*353+x)*4;
      const skin=[222,166,138],cloth=coral?[224,53,82]:[18,125,125];
      const c=t<0||t>1?skin:(t<.09||t>.944)?(coral?[254,231,207]:[226,180,96]):cloth;
      const noise=c===skin?1+.013*Math.cos(2*x+y):1+.06*Math.sin(x*1.1+y*.52)+.12*Math.cos(x*.21)*Math.sin(y*.111);
      for(let k=0;k<3;k++)strip.data[i+k]=c[k]*noise;
      strip.data[i+3]=255;
    }
    g.putImageData(strip,1500+370*coral,3508);
  }
}
// Make portable, dyed materials without runtime shader extensions.
async function bakeDyes(fig,makeCanvas){
  const snapshot=fig.palette.slice(), jpg={};
  const keys=new Set();
  for(let [lo,hi] of fig.drawRanges)for(let i=lo;i<hi;i++)if(fig.ink[i]>=16)keys.add(fig.ink[i]>>4);
  if(!keys.size)return jpg;
  const surface=makeCanvas(1824,2048),g=surface.getContext('2d',{willReadFrequently:true});
  g.drawImage(fig.image,0,0,1824,2048);
  const sample=g.getImageData(0,0,1824,2048).data;
  const pixels=g.createImageData(1824,2048),out=pixels.data,triplet=[0,0,0];
  for(const id of keys){
    for(let i=0;i<sample.length;i+=4){
      tintPixel(id,sample[i],sample[i+1],sample[i+2],snapshot,triplet);
      out[i]=triplet[0];out[i+1]=triplet[1];out[i+2]=triplet[2];out[i+3]=255;
    }
    g.putImageData(pixels,0,0);
    jpg[id]=surface.toBuffer?surface.toBuffer('image/jpeg',94):
      new Uint8Array(await (await new Promise(ok=>surface.toBlob(ok,'image/jpeg',.94))).arrayBuffer());
  }
  surface.width=1;surface.height=1;
  return jpg;
}
if(typeof module!=='undefined')module.exports={collections,modulesBySlot,rampRGB,dyePalette,tintPixel,dyeFigure,addAtlas,bakeDyes};
