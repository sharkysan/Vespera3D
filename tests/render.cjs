const fs=require('fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
Object.assign(global,require('../src/core.js'));
const render=require('../src/software.js');
(async()=>{
const model=read(Uint8Array.from(fs.readFileSync('cache/study.dat')).buffer);
const tex=atlas(createCanvas(1,1),await loadImage('cache/skin.jpg'));
let i=0;
for(let state of process.argv.slice(2)){
 const [part,deg,sz=800,smile=0,gaze=0,focus=0,light=0,tilt=0,pose=-1]=state.split(':');
 const [span,center,pivot]=({face:[280,1521,54],eyes:[123,1524,110],body:[1840,866,16],chest:[740,1316,28],crown:[430,1499,25],hand:[272,742,46],hero:[525,1440,31]})[part];
 const height=+sz,width=part==='body'?Math.round(height*.43):height;
 const cv=createCanvas(width,height),c=cv.getContext('2d'),out=c.createImageData(width,height);expression(model,...(looks[pose]?looks[pose].sliders.map(v=>v/100):[+smile,+gaze,+focus]),+pose);
 render(model,{width,height,angle:deg*Math.PI/180,tilt:tilt*Math.PI/180,span,center,pivot,light:+light},tex,out.data);
 c.putImageData(out,0,0);c.globalCompositeOperation='destination-over';c.fillStyle='#a5a4a9';c.fillRect(0,0,width,height);
 fs.writeFileSync('/tmp/p'+(i++)+'.jpg',cv.toBuffer('image/jpeg',97))
}
})();
