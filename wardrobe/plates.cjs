// Pack two independently calibrated projection charts into the studio texture.
const {createCanvas,loadImage}=require('@napi-rs/canvas'), fs=require('node:fs');
(async()=>{
 const [a,b]=await Promise.all(process.argv.slice(2).map(f=>loadImage(f)));
 const c=createCanvas(1736,762),g=c.getContext('2d');
 g.drawImage(a,48*1.536,64*1.536,700,762,4,0,700,762);
 g.drawImage(b,27*b.width/550,25*b.width/550,512*b.width/550,525*b.width/550,716,0,512*1.44,525*1.44);
 fs.writeFileSync('assets/portrait.jpeg',c.toBuffer('image/jpeg',99));
})();
