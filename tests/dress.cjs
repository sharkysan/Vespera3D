const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict');
const path='./wardrobe/assets/';
Object.assign(global,require('../wardrobe/colors.js'));
const Figure=require('../wardrobe/render.js'),glb=require('../wardrobe/export.js');
function decode(file,classic=false){
 const b=Uint8Array.from(z.gunzipSync(fs.readFileSync(path+file+'.gz'))).buffer;
 const [n,t]=new Uint32Array(b,0,2),src=new Int16Array(b,8,n*12).slice(),dst=new Int16Array(b,8,n*12);
 for(let j=0;j<12;j++){let v=0; for(let i=0;i<n;i++)dst[classic?j*n+i:i*12+j]=v+=src[j*n+i]}
 const tri=new Uint32Array(b,8+24*n,classic?t:(b.byteLength-8-24*n)/4);
 for(let i=1;i<tri.length;i++)tri[i]+=tri[i-1];
 return b;
}
async function create(multiview=false){
 const images=await Promise.all(['img','faceImg','profile','night','solar','leather','portrait'].map(n=>loadImage(path+n+'.jpeg')));
 const c=createCanvas(3648,4096),g=c.getContext('2d');
 [[0,0],[0,2048],[1536,0],[2560,0],[2560,1448],[1480,2090]].forEach(([x,y],i)=>g.drawImage(images[i],x,y));
 addAtlas(g,images[6]);g.drawImage(await loadImage(path+'costume.jpeg'),1440,1100);
 const {decodeMultiview,installMultiview}=require('../wardrobe/multiview.js');
 const head=multiview?decodeMultiview(Uint8Array.from(z.gunzipSync(fs.readFileSync(path+'multiview.gz'))).buffer):null;
 const model=new Figure(decode('studio'),c,JSON.parse(fs.readFileSync(path+'studio.json')),head?.groom);
 model.installClassic(decode('classic',true));
 let tex;
 if(head){
  if(fs.existsSync(path+'visibility.gz'))model.installLight(z.gunzipSync(fs.readFileSync(path+'visibility.gz')),fs.existsSync(path+'elise-ao.gz')?z.gunzipSync(fs.readFileSync(path+'elise-ao.gz')):null);
  g.drawImage(await loadImage(path+'chignon.jpeg'),2184,8);
  installMultiview(model,head,await loadImage(path+'multiview.jpeg'),fs.existsSync(path+'sienna.jpeg')?await loadImage(path+'sienna.jpeg'):null,await loadImage(path+'elise.jpeg'));
  if(fs.existsSync(path+'jaw.gz'))require('../wardrobe/articulation.js')(model.sienna,new Int16Array(Uint8Array.from(z.gunzipSync(fs.readFileSync(path+'jaw.gz'))).buffer));
  require('../wardrobe/runway.js')(model,await loadImage(path+'runway.jpeg'));
  require('../wardrobe/articulation.js')(model.elise,model.sienna.jaw);
  model.setFace('Multiview');model.setWig('Chignon');
  model.onAtlasChange=()=>{tex=null};
 }

 function render(name,angle=0,focus=430,sz=1.75,width=540,height=630){
  const cv=createCanvas(width,height),cx=cv.getContext('2d'),im=cx.createImageData(width,height);
  tex??=g.getImageData(0,0,3648,4096).data;
  model.raster({angle,tilt:0,x0:width*.5-Math.sin(angle)*(focus<600?35:0)*sz,y0:height*.5+sz*(1068-focus),scale:sz,wings:.11},width,height,im.data,tex);
  cx.putImageData(im,0,0);cx.globalCompositeOperation='destination-over';cx.fillStyle='#a19690';cx.fillRect(0,0,width,height);
  fs.writeFileSync('/tmp/human/'+name+'.jpg',cv.toBuffer('image/jpeg',95));console.log(name);
 }
 return {model,render};
}
module.exports={create,decode};
if(require.main===module)create().then(({model:m,render})=>{
 for(let arg of process.argv.slice(2)){
  let [name,style,angle=0,face='Portrait',hair='',skin='',pose='Rest',part='head']=arg.split(',');
  m.setFace(face);m.hair=hair;m.skin=skin;m.palette.set(dyePalette(skin||'#dea482',hair||'#231321'));
  m.skeleton.settings={...m.skeleton.constructor.poses[pose]};m.skeleton.reset();
  m.wear(+style); render(name,angle*Math.PI/180,...(part==='body'?[1068,.58,510,990]:part==='top'?[558,1.27,750,750]:[]));
 }
});
