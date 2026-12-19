
'use strict';
const TAU=Math.PI*2;
function randomSource(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const lerp=(a,b,t)=>a+(b-a)*t;
const rnd=randomSource(9023), lattice=Float32Array.from({length:65536},rnd);
function noise(x,y){
  let ix=Math.floor(x),iy=Math.floor(y),a=ix&255,b=(ix+1)&255,c=(iy&255)<<8,d=((iy+1)&255)<<8;
  let f=x-ix,g=y-iy;f*=f*(3-2*f);g*=g*(3-2*g);
  return lerp(lerp(lattice[a+c],lattice[b+c],f),lerp(lattice[a+d],lattice[b+d],f),g);
}
function fog(x,y,n=7){
  let a=.53,v=0;
  for(let i=0;i<n;i++){
    v+=a*noise(x,y);a*=.51;
    [x,y]=[1.67*x-1.21*y+37.2,1.21*x+1.67*y-9.7]
  }
  return v;
}
function disc(ctx,x,y,r,c,aspect=1){
  ctx.beginPath();ctx.ellipse(x,y,r,r*aspect,0,0,TAU);ctx.fillStyle=c;ctx.fill();
}
function stroke(ctx,x,y,r,c,l=1,aspect=1,start=0,end=TAU){
  ctx.beginPath();ctx.ellipse(x,y,r,r*aspect,0,start,end);ctx.strokeStyle=c;ctx.lineWidth=l;ctx.stroke();
}
function halo(ctx,x,y,r,center,aspect=1){
  ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);
  let g=ctx.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,center);g.addColorStop(1,'transparent');
  disc(ctx,0,0,r,g);ctx.restore();
}
function diamond(ctx,x,y,w,h,color,hollow=false){
  ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x+w,y);ctx.lineTo(x,y+h);ctx.lineTo(x-w,y);ctx.closePath();
  if(hollow){ctx.lineWidth=.9;ctx.strokeStyle=color;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}
}
function landscape(ctx,W,H,X,Y,R) {
  const roll=randomSource(737);
  // Fine turbulent mist and a cratered lunar surface, evaluated only on resize.
  const temp=document.createElement('canvas'),m=Math.min(1,1550/W,1100/H);
  const w=temp.width=Math.round(W*m),h=temp.height=Math.round(H*m);
  const buf=temp.getContext('2d'),im=buf.createImageData(w,h);
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const x=(i/m-X)/R,y=(j/m-Y)/R,d=Math.sqrt(x*x+y*y),t=j/h;
    const cloud=fog(33.1+x*1.7,29+y*2.25,7);
    const n2=fog(55+x*.78,75+y*1.74+cloud*.8,4);
    const a=Math.exp(-.76*d*d), rim=Math.exp(-Math.abs(d-1)*5.2);
    const mist=smooth((t-.2)*2.4)*smooth((.87-t)*6);
    const ambiance=(cloud*.75+n2*.62-.43)*(.43+a*.52+mist*.69);
    const glare=clamp(a*.43+rim*.18+ambiance*.68+mist*.23);
    let r=7+glare*90,g=12+glare*126,b=23+glare*147;
    const vignette=clamp(1.04-.52*(i/w*2-1)**2-.4*(1-t)**4-.89*smooth((t-.69)*4));
    r*=vignette;g*=vignette;b*=vignette;
    if(d<1){
      const grain=fog(50+x*6+cloud,15+y*6+n2);
      const land=smooth((cloud*.55+grain*.34+.3*n2-.505)*6);
      const craters=(grain-.46)*.59+land*.28+.22*cloud;
      const veil=clamp(1.-smooth((y+.25)*.85)*(.46+1.14*n2),.07,1);
      const moon=clamp(.97-craters*.62+.16*Math.pow(d,9)+.09*y+.01*x);
      let k=veil*smooth((1-d)*R*m)*.91;
      r=lerp(r,203*moon,k);g=lerp(g,227*moon,k);b=lerp(b,235*moon,k);
    }
    const grain=(roll()-.5)*5;
    im.data[k]=r+grain;im.data[k+1]=g+grain;im.data[k+2]=b+grain;im.data[k+3]=255;
  }
  buf.putImageData(im,0,0);
  ctx.drawImage(temp,0,0,W,H);
  for(let i=0;i<1550;i++){
    const x=roll()*W,y=roll()*H*.78,d=Math.hypot(x-X,y-Y)/R;
    if(d<1)continue;
    let s=(roll()**6*1.4+.3)*H/1050;
    ctx.globalAlpha=(roll()*.72+.08)*clamp(d-.8);
    disc(ctx,x,y,s,i%4?'#e3edf3':'#ffc577');
    if(s>1.12){halo(ctx,x,y,6*s,'#a9d7ff99');diamond(ctx,x,y,.6*s,2*s,'#d2e5ff')}
  }
  ctx.globalAlpha=1;
  // Receding, uneven ridges
  for(let layer=0;layer<5;layer++){
    let seed=42+layer*7;
    const ridge=xx=>{
      const dx=Math.abs(xx-X)/H;
      const p=xx/H;
      let rough=0;
      for(let k=0;k<9;k++){
        const n=2**k;
        rough+=(1-Math.abs(2*noise(p*6*n,seed+k)-1))*Math.pow(.57,k);
      }
      return H*(.70+layer*.06-.16*clamp(dx*1.6)-(rough-.76)*(.153-layer*.019));
    };
    const gradient=ctx.createLinearGradient(0,H*(.34+layer*.07),0,H*.92);
    gradient.addColorStop(0,['#3f5669','#243d50','#192b3d','#122032','#080f1c'][layer]);
    gradient.addColorStop(1,['#617182','#556b80','#374d62','#172739','#09131e'][layer]);
    ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(0,H);
    for(let x=0;x<=W;x++)ctx.lineTo(x,ridge(x));
    ctx.lineTo(W,H);ctx.fill();
    if(layer>1) {
      for(let i=0;i<W*.68;i++){
        let x=roll()*W,y=ridge(x),h=H*(.003+.009*roll()**3)*(layer-1),w=h*(.09+roll()*.08);
        ctx.beginPath();ctx.moveTo(x,y-h);
        for(let j=1;j<=5;j++){
          ctx.lineTo(x+w*j*.24,y-h+j*.217*h);
          ctx.lineTo(x+w*j*.1,y-h+j*.18*h);
        }
        ctx.lineTo(x,y+h*.38);
        for(let j=5;j>0;j--){
          ctx.lineTo(x-w*j*.24,y-h+j*.217*h);
          ctx.lineTo(x-w*j*.1,y-h+j*.18*h);
        }
        ctx.fill();
      }
    }
    const haze=ctx.createLinearGradient(0,H*(.47+layer*.065),0,H*(.79+layer*.044));
    haze.addColorStop(0,'#7799ab00');haze.addColorStop(.72,layer<3?'#90a8b735':'#5367810c');haze.addColorStop(1,'#39506500');
    ctx.fillStyle=haze;ctx.fillRect(0,0,W,H);
  }
  const dark=ctx.createLinearGradient(0,H*.47,0,H);
  dark.addColorStop(0,'#05081000');dark.addColorStop(.7,'#080c16a3');dark.addColorStop(1,'#05060b');
  ctx.fillStyle=dark;ctx.fillRect(0,0,W,H);
  const edge=ctx.createRadialGradient(X,H*.41,H*.17,X,H*.45,Math.max(H*.79,W*.56));
  edge.addColorStop(0,'#080a1100');edge.addColorStop(1,'#03040be6');
  ctx.fillStyle=edge;ctx.fillRect(0,0,W,H);
  // A fine brass orrery against the sky
  ctx.save();ctx.translate(X,Y);ctx.scale(R/240,R/240);
  let gold='#f6cf91',bronze='#e3be868f';
  stroke(ctx,0,0,254,bronze,.75);
  stroke(ctx,0,0,262,'#ffdf9e63',.75);
  for(let i=0;i<120;i++){
    ctx.save();ctx.rotate(i*TAU/120);
    if(i%15===0){
      stroke(ctx,0,-258,5,gold,.85);
      diamond(ctx,0,-258,7,14,gold,true);
      diamond(ctx,0,-258,2.5,6,'#ffe1a7');
      halo(ctx,0,-258,17,'#ffd58350');
      ctx.fillStyle=bronze;ctx.fillRect(-.56,-287,1.12,12);
      disc(ctx,0,-290,1.6,gold);
    }else if(i%5===0){
      diamond(ctx,0,-258,1.9,4,bronze);
    }else{
      ctx.fillStyle=bronze;ctx.fillRect(-.45,-261,.9,2.8);
    }
    ctx.restore();
  }
  ctx.restore();
  // Candle-coloured dust suspended in the foreground
  for(let i=0;i<440;i++){
    const x=roll()*W,y=H*(.19+.8*Math.sqrt(roll()));
    const r=(.45+roll()**5*2.3)*H/1090;
    if(Math.abs(x-X)<H*.135)continue;
    ctx.globalAlpha=roll()*.82;
    if(r>.74)halo(ctx,x,y,7*r,'#ff8c3260');
    disc(ctx,x,y,r,'#ffc580',1.18);
    if(r>1.7)disc(ctx,x,y,.5*r,'#ffe7b1');
  }
  ctx.globalAlpha=1;
}
function stage(ctx,p,W,H,pixel){
  ctx.clearRect(0,0,W,H);
  const R=p.scale*404;
  const x=p.x0,y=p.y0+Math.cos(p.tilt)*p.scale*830;
  if(y>H+R*.28||y<-R*.35)return;
  let h=clamp(.123+p.tilt*.56,.045,.31);
  ctx.save();ctx.translate(x,y);ctx.scale(R/300,R/300);
  halo(ctx,0,20,430,'#02030aff',.18);
  const grad=(...c)=>{
    const g=ctx.createLinearGradient(-300,0,300,0);
    c.forEach((col,i)=>g.addColorStop(i/(c.length-1),col));return g
  }
  const edge=grad('#523323','#dcb381','#75502c','#f3d5a1','#936b44','#79512e','#ebcc92','#553819');
  const stone=grad('#10101a','#32303a','#191a21','#1f2128','#0a0c13','#232331','#0d0d15');
  // A stepped, turned plinth with a polished brass edge
  for(let [r,d,c] of [[300,31,'#050509'],[300,28,edge],[300,26,stone],[296,19,'#07090e'],[291,16,edge],[290,15,stone],[293,9,'#0a0b11'],[300,7,edge],[300,4,stone],[300,1,edge]]){
    ctx.fillStyle=c;ctx.fillRect(-r,0,r*2,d);disc(ctx,0,d,r,c,h)
  }
  ctx.save();ctx.scale(1,h);
  let top=ctx.createRadialGradient(0,-180,0,0,0,315);
  top.addColorStop(0,'#77848f');top.addColorStop(.52,'#373942');top.addColorStop(1,'#17181e');
  disc(ctx,0,0,300,top);
  for(let r of [224,230,268,279,296])stroke(ctx,0,0,r,'#caa36d',1.4);
  for(let i=0;i<64;i++){
    ctx.save();ctx.rotate(i*TAU/64);
    diamond(ctx,0,250,7.6,16,'#b5976e98',true);
    if(i%4===0)diamond(ctx,0,250,4.2,9,'#dfc38c');
    ctx.restore();
  }
  halo(ctx,0,25,251,'#040409f9',.95);
  for(let s of [-1,1]){
    const a=p.angle;
    const xx=78*s*Math.cos(a)+25*Math.sin(a),zz=25*Math.cos(a)-78*s*Math.sin(a);
    halo(ctx,xx,zz,78,'#000006fa',1.48)
  }
  ctx.restore();ctx.restore();
}

// A diffuse portrait backdrop for looking at skins and materials in isolation.
function softboxBackdrop(ctx,W,H,X=W/2){
  const r=Math.max(H*.85,W*.57);
  const wash=ctx.createRadialGradient(X-.04*H,H*.32,0,X,H*.38,r);
  for(const [t,c] of [[0,'#937e73'],[.32,'#705f5f'],[.69,'#403b49'],[1,'#211f2c']])wash.addColorStop(t,c);
  ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
}
function atelierBackdrop(ctx,W,H,X,Y,R,mode){
  if(mode===3){softboxBackdrop(ctx,W,H,X);return}
  if(mode===1){landscape(ctx,W,H,X,Y,R);return}
  const warm=mode===2;
  const radiant=ctx.createRadialGradient(X,Y,0,X,Y,Math.max(R*2.6,W*.52));
  const palette=warm?['#aa7453','#714438','#321d25','#0e0c16']:['#879499','#4b5763','#1c2532','#080d16'];
  [.0,.25,.62,1].forEach((k,i)=>radiant.addColorStop(k,palette[i]));
  ctx.fillStyle=radiant;ctx.fillRect(0,0,W,H);
  const g=ctx.createLinearGradient(0,H*.6,0,H);
  g.addColorStop(0,'#15162200');g.addColorStop(.51,'#0c111933');g.addColorStop(.77,'#080a1290');g.addColorStop(1,'#060a11ed');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate(X,Y);ctx.scale(R/270,R/270);
  ctx.strokeStyle=warm?'#ffca913e':'#f3d5a64a';ctx.lineWidth=.9;
  for(let rad of [232,242]){ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.stroke()}
  for(let i=0;i<72;i++){
    ctx.rotate(TAU/72);ctx.beginPath();
    if(!(i%9)){
      ctx.moveTo(0,226);ctx.lineTo(4.4,237);ctx.lineTo(0,249);ctx.lineTo(-4.4,237);ctx.closePath();
    }else{ctx.moveTo(0,233);ctx.lineTo(0,i%3?236:240)}
    ctx.stroke();
  }
  ctx.restore();
}

