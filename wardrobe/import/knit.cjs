// Build cylindrical charts for the four independent garment and skin grids.
// The frontal and rear photographs are measurements of the same design.
// The hidden side seam is reconstructed by sampling the corresponding rows.
const fs=require('node:fs'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const {sin,cos,PI,abs,max,min,exp,round}=Math;
function smooth(t,a,b){t=max(0,min(1,(t-a)/(b-a)));return t*t*(3-2*t)}
function mix(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t)}
function curve(rows,y){
 let k=0;while(k+2<rows.length&&y>rows[k+1][0])k++;
 return mix(rows[k],rows[k+1],max(0,min(1,(y-rows[k][0])/(rows[k+1][0]-rows[k][0]))));
}
(async()=>{
 const im=await loadImage('wardrobe/import/elise-body.png');
 const cc=createCanvas(im.width,im.height).getContext('2d');cc.drawImage(im,0,0);
 const data=cc.getImageData(0,0,im.width,im.height).data;
 function sample(x,y){
   const i=Math.floor(x),j=Math.floor(y),at=(i,j)=>{let p=(i+j*im.width)*4;return [data[p],data[p+1],data[p+2]]};
   return mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j);
 }
 const W=972,H=1120,c=createCanvas(W,H),g=c.getContext('2d'),dst=g.createImageData(W,H);
 function draw(y0,h,fn){
   for(let j=y0-5;j<=y0+h+5;j++)for(let i=0;i<W;i++){
     const col=fn(2*PI*(max(0,min(1,(i-6)/960))-.5),max(0,min(1,(j-y0)/h)));
     dst.data.set([...col,255],4*(j*W+i));
   }
 }
 draw(8,414,(a,t)=>{
   const u=sin(a),v=cos(a),y=230+t*328;
   const [,r,back]=curve([[230,39,57],[253,43,68],[267,65,90],[278,105,117],[305,130,130],[380,128,118],[426,132,111],[468,122,108],[500,109,107],[553,96,94]],y);
   const front=sample(298+r*u,max(238-9*u*u,y-7*u*u*(1-t)));
   const rear=sample(1260-back*u,max(262,y));
   const q=mix(rear,front,smooth(v,-.29,.32));
   const f=exp(-(((y-419)/66)**2))*max(0,v)*.18;
   return q.map((x,k)=>(x*.84+3.8)*(1-f)*[.99,.99,1.045][k]);
 });
 draw(438,300,(a,t)=>{
   const u=sin(a),v=cos(a);
   const x=302+u*(126+23*sin(1.52*t)),y=697-24*u*u+t*(146+24*u*u);
   const c=sample(x,y);
   const rear=sample(1259-u*(121+30*sin(1.47*t)),654+5*u*u+t*(188-7*u*u));
   return mix(rear,c,smooth(v,-.25,.25)).map((x,d)=>x*[1.02,1.05,1.086][d]);
 });
 draw(764,170,(a,t)=>{
   const u=sin(a),v=cos(a),y=555+139*t;
   const q=sample(305+u*(93+24*smooth(y,573,657)),max(563,min(688-u*u*25,y)));
   const back=sample(1258-u*(90+23*t),max(561,min(638,557+t*101)));
   return mix(back,q,smooth(v,-.4,.5)).map((x,d)=>x*[1.025,1.04,1.053][d]+[4,4,7][d]);
 });
 draw(954,159,(a,t)=>{
   const x=443+sin(a)*(13+14*t)-9*t;
   const y=300+99*t-10*sin(a)*t;
   return sample(x,min(402-12*sin(a),y)).map(v=>v*.87+3);
 });
 g.putImageData(dst,0,0);
 const tights=g.createLinearGradient(210,0,487,0);
 tights.addColorStop(0,'#422f30');tights.addColorStop(.47,'#705051');tights.addColorStop(1,'#382a30');
 g.fillStyle=tights;g.fillRect(0,744,972,14);
 fs.writeFileSync('wardrobe/assets/runway.jpeg',c.toBuffer('image/jpeg',97));
})().catch(err=>{console.error(err);process.exitCode=1});
