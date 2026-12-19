// Pack garment surface details from the two supplied costume references.
// Usage from the repo root: node wardrobe/costume-atlas.cjs harley.png evelynn.png
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs');
(async()=>{
 const [h,e]=await Promise.all(process.argv.slice(2,4).map(p=>loadImage(p)));
 const c=createCanvas(1080,900),g=c.getContext('2d');
 const im=g.createImageData(c.width,c.height);
 let seed=451;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const palette=[[183,20,38],[20,48,85],[234,226,213],[25,20,31],[205,166,93],[167,178,218],[52,26,95],[111,13,42],[22,148,147],[239,68,89],[220,161,131]];
 const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*Math.max(0,Math.min(1,t)));
 for(let y=0;y<900;y++)for(let x=0;x<1080;x++){
    const i=(y*1080+x)*4;
    let rgb,scale=1+(rand()-.5)*.083+.016*Math.sin(.89*x+1.6*y);
    if(y<450&&x<490){
      rgb=blend(palette[0],palette[2],(y-101+rand()*12+3*Math.sin(x*.03))/26);
      scale+=.022*Math.sin(.175*y+.5*Math.cos(x*.042))+.035*Math.cos(.04*x+.076*y);
    }else if(y<450&&x<865){
      const t=(y-52)/332,x0=x-675;
      rgb=blend(palette[0],palette[1],(x0+3)/6);
      const edge=Math.min(t,1-t);
      if(edge<0)rgb=palette[10];
      else if(edge<.037||Math.abs(x0)<3)scale*=.55;
      else if(edge<.044)scale*=1.55;
      if(edge>0)scale+=.11*Math.cos(.24*y+.02*x)+.24*Math.cos(.029*x);
    }else if(y<450){
      const side=x<973?0:1,phase=x+3*Math.sin(y*.023);
      const root=[239,205,154],ends=side===0?[214,46,87]:[25,115,162];
      rgb=blend(root,ends,(y-105+21*Math.sin(.14*x))/197);
      scale*=.87+.09*Math.cos(.2*phase)+.07*Math.sin(phase*1.7)+.066*Math.cos(phase*2.9)+.065*Math.sin(y*.056);
    }else if(y<651){
      const id=Math.min(10,Math.floor(x/98));rgb=palette[id];
      scale+=.11*Math.cos(.06*x+Math.sin(.062*y))+.05*Math.sin(.19*y+.035*x);
      if(id===5)scale+=.17*Math.cos(x*y*.009)+.31*(rand()-.5);
      if(id===6||id===7)scale+=.12*Math.sin(.21*x)*Math.cos(.26*y);
    }else if(x<528){
      const s=x<264?0:1;
      rgb=blend([54,35,113],s?[236,45,146]:[58,84,201],.23+.68*(y-650)/250);
      const a=(y-650)/13,o=x/13+.5*(Math.floor(a)%2),d=Math.hypot((o%1)-.5,(a%1)*.79);
      if(d>.6)scale*=.29;else if(d>.50)scale*=1.32;
      scale+=.14*Math.sin(.6*x+.12*y);
    }else rgb=palette[3];
    for(let j=0;j<3;j++)im.data[i+j]=rgb[j]*scale;
    im.data[i+3]=255;
 }
 g.putImageData(im,0,0);
 // Map the supplied print to the continuous front panel. Fade the white
 // background into the shirt knit at the edges of the print.
 const ink=createCanvas(394,173),b=ink.getContext('2d');
 b.drawImage(h,95,282,180,79,0,0,394,173);
 const a=b.getImageData(0,0,394,173);
 for(let j=0;j<a.data.length;j+=4){
    const xx=j/4%394,yy=Math.floor(j/1576),light=a.data[j]+a.data[j+1]+a.data[j+2];
    const keep=Math.min(1,(428-light)/214,xx/7,(394-xx)/7,yy/6,(173-yy)/6);
    if(xx<37&&yy>81&&light>146)a.data[j+3]=0;else a.data[j+3]=255*Math.max(0,keep)*(xx<32&&yy<83?0:1)*(xx>330&&yy<51?0:1);
 }
 b.putImageData(a,0,0);g.drawImage(ink,48,128);
 g.drawImage(e,253,330,104,107,533,658,242,234);
 g.drawImage(e,239,177,25,72,787,658,102,234);
 g.drawImage(e,283,212,72,35,899,658,171,116);
 g.drawImage(h,189,211,52,20,899,786,171,67);
 fs.writeFileSync('wardrobe/assets/costume.jpeg',c.toBuffer('image/jpeg',98));
})();
