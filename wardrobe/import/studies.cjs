const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs');
(async()=>{
for(const [src,out] of [['face','views'],['body','look']]){
 const im=await loadImage('wardrobe/import/elise-'+src+'.png'),cv=createCanvas(im.width,im.height);
 cv.getContext('2d').drawImage(im,0,0);
 fs.writeFileSync('wardrobe/assets/elise-'+out+'.jpeg',cv.toBuffer('image/jpeg',96));
}
})();
