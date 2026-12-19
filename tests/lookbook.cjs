// Render the sample cuts directly from the same meshes as the viewer.
const {create}=require('./dress.cjs');
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs');
const cuts=[
 ['Waves','Raven',0,0,0,null],
 ['Bob','Chestnut',5,1,-.44,'#77432c'],
 ['Asymmetric','Platinum',7,0,.15,'#eee0cb'],
 ['Ponytail','Copper',2,1,1.43,'#a34b28'],
 ['Cascade','Honey blonde',8,0,-.26,'#d59d61'],
 ['Spiral','Amethyst',6,1,.32,'#884175']
];
create().then(({model:m})=>{
 const tile=564,height=670,pad=22,top=134,inc=height+98,W=tile*3+4*pad,H=top+2*inc+pad;
 const c=createCanvas(W,H),g=c.getContext('2d');
 const tex=m.image.getContext('2d').getImageData(0,0,3648,4096).data;
 g.fillStyle='#0b101b';g.fillRect(0,0,W,H);
 g.textBaseline='middle';g.fillStyle='#f9dfb6';g.font='52px DejaVu Serif';g.fillText('V E S P E R A',pad+10,69);
 g.textAlign='right';g.font='24px DejaVu Sans';g.fillStyle='#dbbb8f';g.fillText('04    /    WIG COLLECTION',W-pad-8,70);g.textAlign='left';
 for(const [j,[cut,colour,style,face,angle,rgb]] of cuts.entries()){
   const x=pad+(j%3)*(tile+pad),y=top+Math.floor(j/3)*inc;
   const paper=createCanvas(tile,height),p=paper.getContext('2d'),image=p.createImageData(tile,height);
   const focus=style===6?448:style===0?495:516,scale=style===6?1.04:style===0?1.26:1.25;
   m.setFace(face?'Classic':'Portrait');m.hair=rgb;m.palette.set(dyePalette('#dea482',rgb||'#201b20'));m.setWig(cut);m.wear(style);
   m.express(j%2?'Smile':'Neutral',.32);
   m.raster({angle,tilt:0,x0:tile*.5+Math.sin(angle)*22,y0:height*.5+scale*(1068-focus),scale,wings:.11},tile,height,image.data,tex);
   p.putImageData(image,0,0);const gradient=g.createRadialGradient(x+tile/2,y+260,10,x+tile/2,y+260,490);
   gradient.addColorStop(0,'#a09998');gradient.addColorStop(.82,'#40434e');gradient.addColorStop(1,'#202736');
   g.fillStyle=gradient;g.fillRect(x,y,tile,height);g.drawImage(paper,x,y);
   g.fillStyle='#f6ddb7';g.font='31px DejaVu Serif';g.fillText(cut,x+6,y+height+28);
   g.fillStyle='#c4c6d1';g.font='20px DejaVu Sans';g.fillText([colour,face?'Iris':'Lucia',collections[style]].join('   ·   '),x+7,y+height+65);
 }
 fs.writeFileSync(process.argv[2]||'docs/wigs.jpg',c.toBuffer('image/jpeg',96));
});
