// Adapted from Humanoit src/portrait/{iris-fibres,surface}.js for a CPU atlas bake.
// Copyright (c) 2026 Avetis Zakharyan and Humanoit contributors.
// MIT license, see ../assets/HUMANOIT-LICENSE.txt.
const {PI,sin,cos,sqrt,abs,pow,max,min,exp}=Math
const TAU=2*PI
const sat=x=>min(1,max(0,x))
const lerp=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const sq=x=>x*x
const bell=x=>exp(-x*x)
const spot=(x,y,cx,cy,w,h)=>exp(-sq((x-cx)/w)-sq((y-cy)/h))
function random(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}


// Seed, angular bundles, collar radius, cleft depth, furrows, curl, contrast.
// Keep these in the same order as the nine saved iris choices.
const patterns=[
  [803,  73,.53,.98,.62,.54,1.00],
  [491,  98,.44,.76,.39,.81,1.10],
  [207,  95,.56,.85,.84,.38, .89],
  [749, 133,.51,.54,.91,.32,1.14],
  [983,  48,.54,.91,.58,.98,1.05],
  [567, 111,.48,.94,.31,.21,1.20],
  [193,  87,.52,.88,.75,.71, .95],
  [351,  27,.43,.26,.12,.17, .87],
  [637, 158,.47,.72,.88,.62, .92]
]
function tissue(pattern){
  const spec=patterns[pattern-1]
  if(!spec)throw Error('Invalid iris pattern.')
  const [seed,bundles,collar,depth,furrows,curl,contrast]=spec
  const next=random(seed),table=Float32Array.from({length:32768},()=>2*next()-1)

  // Wrap the azimuth before interpolation. The radial coordinates need
  // independent phases, otherwise long stripes meet at the same radius.
  function noise(a,n,y){
    const x=(a+2)*n,ix=Math.floor(x),iy=Math.floor(y)
    const t=x-ix,r=y-iy,u=t*t*(3-2*t),v=r*r*(3-2*r)
    const row=iy*641,left=ix%n,right=left+1===n?0:left+1
    return lerp(lerp(table[(row+left)&32767],table[(row+right)&32767],u),
                lerp(table[(row+641+left)&32767],table[(row+641+right)&32767],u),v)
  }
  return (a,r,out,k)=>{
    // Radial muscle fans split underneath the collarette, then converge
    // towards the sphincter. Independent phases keep the rim irregular.
    const drift=noise(a,18,4*r)
    const phase=a+curl*(.009*drift+.003*noise(a,43,7*r)+.0011*noise(a,135,11*r))
    const ridge=collar+.067*noise(phase,17,9)+.044*noise(phase,57,8)+.022*noise(phase,122,9)
    const d=r-ridge-.016*noise(phase,210,4*r)
    const beam=noise(phase,bundles,5*r+11)
    const stretch=r+.089*beam
    const thread=noise(phase,233,8*r+20)+.55*noise(phase,376,r*11+33)
    const grain=noise(a,479,r*75+18)
    const opening=noise(phase,45,r*7+21)+.28*beam+.1*thread
    const pit=smooth(.06,.78,opening)*bell((d-.052)/.173)
    const lip=bell((d+.016*beam+.007*thread)/.022)
    const gate=bell((stretch-.64)/.42)
    const rim=smooth(.78,1,r)
    const fold=58*r+1.7*noise(a,13,29)+.5*beam
    const groove=smooth(.54,.73,r)*bell((Math.cos(fold)-1)/.26)*furrows
    const pigment=noise(phase,23,r*2+18)
    const border=smooth(-.058,.105,d+.043*thread+.026*beam)
    const weave=noise(phase+.008*r,143,15*r+17)
    const twist=noise(phase-.022*r,197,12*r+6)
    const lace=bell((d+.046*beam+.018*weave)/.022)
    const filament=beam*.103+(thread*.17+grain*.105+weave*.113+twist*.105)*(.41+.59*gate)*depth
    const body=filament+(.25*lip+.18*lace-.28*pit)*depth-.098*groove+.075*gate-.14
    // RGB carries structure, occlusion and radial color blend. A is
    // layer height. The latter also supplies the corneal normal field.
    out[k]=sat(.461+contrast*(.74*body+.054*pigment)-.076*rim+.055*border)
    out[k+1]=sat(.690+body*1.08-.32*rim+.062*border-.15*bell((r-.25)/.065))
    out[k+2]=sat(smooth(.20,1.03,r)+.065*pigment+.085*body)
    out[k+3]=sat(.5+body*1.42-.1*rim)
  }
}


module.exports=function iris(side){
  const evaluate=tissue(side===1?1:2),fields=new Float32Array(4);
  return function(x,y){
    let sum=[0,0,0];
    for(const dx of [-.047,0,.047])for(const dy of [-.047,0,.047]){
      const u=x+dx,v=y+dy,r=Math.hypot(u,v)/6.0,angle=Math.atan2(v,u)/TAU;
      evaluate(angle,.25+.75*sat((r-.395)/.605),fields,0);
      const [structure,transmission,outer]=fields;
      const colour=[lerp(128,76,outer),lerp(95,89,outer),lerp(53,69,outer)];
      const tone=.58+.66*structure+.29*(transmission-.44);
      for(let k=0;k<3;k++){
        const rim=lerp(tone*colour[k],[31,33,32][k],smooth(.82,.98,r));
        const tissue=lerp([12,10,9][k],rim,smooth(.377,.421,r));
        sum[k]+=tissue/9;
      }
    }
    return sum;
  };
};
