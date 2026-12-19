const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs');
require('../tests/dress.cjs').create().then(({model:m})=>{
 const size=176;
 const c=createCanvas(size*10,size*6),g=c.getContext('2d'),img=g.createImageData(size,size);
 const tex=m.image.getContext('2d').getImageData(0,0,3648,4096).data;
 for(let id=0;id<9;id++){
   m.wear(id);
   for(let [i,[focus,span,x]] of [[id===3||id===4?497:434,id===3||id===4?228:368,0],[704,367,0],[1080,430,0],[1436,457,-86],[602,940,0]].entries()){
     img.data.fill(0);const sc=size/span;
     m.raster({angle:.11,tilt:0,x0:size/2-x*sc,y0:size/2+sc*(1068-focus),scale:sc,wings:.11},size,size,img.data,tex);
     g.putImageData(img,id*size,i*size);
   }
 }
 m.equip([-1,2,2,2],0);
 for(let [i,cut] of ['Waves','Bob','Asymmetric','Ponytail','Cascade','Spiral','Pigtails','Siren','Silk'].entries()){
    m.setWig(cut);img.data.fill(0);
    const sc=size/459;
    m.raster({angle:i===3?1.52:.19,tilt:0,x0:size*.5,y0:size*.5+sc*(1068-479),scale:sc,wings:.11},size,size,img.data,tex);
    g.putImageData(img,i*size,5*size);
 }
 m.setWig('Waves');m.equip([-1,9,9,1],0);
 for(const [row,focus] of [[1,693],[2,1049]]){
    img.data.fill(0);const sc=size/433;
    m.raster({angle:.11,tilt:0,x0:size/2,y0:size/2+sc*(1068-focus),scale:sc,wings:0},size,size,img.data,tex);
    g.putImageData(img,9*size,row*size);
 }
 g.globalCompositeOperation='destination-over';g.fillStyle='#625963';g.fillRect(0,0,c.width,c.height);
 fs.writeFileSync('wardrobe/assets/swatches.jpeg',c.toBuffer('image/jpeg',93));
});
