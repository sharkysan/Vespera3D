// Render the wardrobe with the app's own software renderer.
const {create}=require('./dress.cjs'),{createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs');
create().then(({model:m})=>{
 const tex=m.image.getContext('2d').getImageData(0,0,3648,4096).data;
 const W=1950,H=2510,canvas=createCanvas(W,H),g=canvas.getContext('2d');
 g.fillStyle='#10121b';g.fillRect(0,0,W,H);
 g.fillStyle='#ffdfaf';g.font='60px DejaVu Serif';g.fillText('Vespera',48,92);
 g.textAlign='right';g.font='26px DejaVu Sans';g.fillStyle='#d1c2b1';g.fillText('DOLL STUDIO     /     COLLECTION  4.3',W-48,84);g.textAlign='left';
 function frame(x,y,w,h,focus,scale,angle){
   const cv=createCanvas(w,h),p=cv.getContext('2d'),im=p.createImageData(w,h);
   m.raster({angle,tilt:0,x0:w/2+Math.sin(angle)*24,y0:h/2+(1068-focus)*scale,scale,wings:.11},w,h,im.data,tex);
   p.putImageData(im,0,0);
   const light=g.createRadialGradient(x+w*.5,y+h*.44,1,x+w*.5,y+h*.45,h*.7);
   light.addColorStop(0,'#96909d');light.addColorStop(.8,'#424552');light.addColorStop(1,'#292b39');
   g.fillStyle=light;g.fillRect(x,y,w,h);g.drawImage(cv,x,y);
 }
 for(const [idx,id] of [0,1,2,3,4,5,6,7,8].entries()){
   const x=48+idx%3*621,y=141+Math.floor(idx/3)*789;
   m.wear(id);m.unzip(id===1?1:0);
   m.setFace([1,3,6].includes(id)?'Classic':'Portrait');m.express('Smile',idx%3===0?.4:.16);
   if(id===1)m.setWig('Spiral');if(id===2)m.setWig('Waves');
   frame(x,y,609,700,1033,.389,-.13);
   g.fillStyle='#d5a66e';g.font='23px DejaVu Sans';g.fillText('0'+(id+1),x+4,y+746);
   g.fillStyle='#ffebd1';g.font='33px DejaVu Serif';g.fillText(collections[id],x+58,y+747);
 }
 fs.writeFileSync(process.argv[2],canvas.toBuffer('image/jpeg',95));
});
