// Rasterise the two registered sources into *one* permanent UV chart at build
// time. Both renderers and the exported mesh sample this same material.
const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs');
const width=2048,height=1536,side=1254;
function sample(img,x,y,k){
 x=Math.min(side-2,Math.max(0,x));y=Math.min(side-2,Math.max(0,y));
 const i=((x|0)+side*(y|0))*4+k,tx=x%1,ty=y%1,j=i+side*4;
 return (1-ty)*((1-tx)*img[i]+tx*img[i+4])+ty*((1-tx)*img[j]+tx*img[j+4]);
}
async function build(){
 const [photo,profile,horn]=await Promise.all(['visage','lateral','profile'].map(n=>loadImage('art/'+n+'.jpg')));
 const [front,back]=[photo,profile].map(im=>{
   if(im.width!==side||im.height!==side)throw Error('Expected 1254px portrait');
   const c=createCanvas(side,side).getContext('2d');c.drawImage(im,0,0);
   return c.getImageData(0,0,side,side).data;
 });
 const cv=createCanvas(width+512,height),ctx=cv.getContext('2d');
 ctx.fillStyle='#c98d69';ctx.fillRect(0,0,width,height);
 const out=ctx.getImageData(0,0,width,height),data=out.data,depth=new Float32Array(width*height);
 const bytes=Uint8Array.from(fs.readFileSync('cache/skin.bin')).buffer;
 const [n,f]=new Uint32Array(bytes,0,2);
 const v=new Float32Array(bytes,8,n*8),faces=new Uint32Array(bytes,8+n*32,f*3);
 for(let t=0;t<f*3;t+=3){
   const a=faces[t]*8,b=faces[t+1]*8,c=faces[t+2]*8;
   const X=v[a],Y=v[a+1],x1=v[b]-X,x2=v[c]-X,y1=v[b+1]-Y,y2=v[c+1]-Y;
   const det=x1*y2-y1*x2;
   if(Math.abs(det)<1e-6)continue;
   const xl=Math.max(0,Math.ceil(X+Math.min(0,x1,x2))),xr=Math.min(width-1,Math.floor(X+Math.max(0,x1,x2)));
   const yt=Math.max(0,Math.ceil(Y+Math.min(0,y1,y2))),yb=Math.min(1343,Math.floor(Y+Math.max(0,y1,y2)));
   for(let y=yt;y<=yb;y++)for(let x=xl;x<=xr;x++){
     const l=((x-X)*y2-(y-Y)*x2)/det,m=((y-Y)*x1-(x-X)*y1)/det,r=1-l-m;
     if(Math.min(l,m,r)<-1e-5)continue;
     const i=x+y*width,at=k=>v[a+k]*r+v[b+k]*l+v[c+k]*m;
     if(at(7)<depth[i])continue;
     depth[i]=at(7);
     const u=at(2),v0=at(3),su=at(4),sv=at(5),w=at(6);
     for(let k=0;k<3;k++)data[i*4+k]=(1-w)*sample(front,u,v0,k)+w*sample(back,su,sv,k);
   }
 }
 ctx.putImageData(out,0,0);
 // Independent, non-overlapping eye island for the animated gaze.
 ctx.drawImage(photo,230,328,820,192,0,1344,820,192);
 // The horn island is taken from the character's original costume study.
 ctx.drawImage(horn,208,0,420,420,2058,4,460,460);
 fs.writeFileSync('cache/skin.jpg',cv.toBuffer('image/jpeg',98));
}
build().catch(e=>{console.error(e);process.exit(1)});
