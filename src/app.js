const $=id=>document.getElementById(id),studio=$('studio'),editor=$('panel'),portrait=$('figure');
const mobile=()=>innerWidth<=760, wide=()=>innerWidth>1020&&innerHeight>=640;
let canvas=portrait,model,tex,texture,paint,ctx,rev=0,lastFrame=0,busy=0,spinning=false,angle=.08,tilt=.018,pose=0,zoom=1,pan=0,light=0,mode=1,timeout,still;
const camera=[[312,1519,75,300],[418,1481,57,405],[1970,830,25,612]];
const svg=s=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';
const frames=[
 svg('<path d="M5 8V4h4m6 0h4v4M5 16v4h4m6 0h4v-4"/><ellipse cx="12" cy="12" rx="4.5" ry="6"/>'),
 svg('<circle cx="12" cy="8" r="4.5"/><path d="M4 21v-2c0-6 16-6 16 0v2"/>'),
 svg('<circle cx="12" cy="4" r="2.3"/><path d="m6 15 2-7h8l2 7m-8-4v5l-1 6m5-11v5l1 6"/>')];
const angles=[0,Math.PI/4,Math.PI/2,Math.PI];
function options(id,values,action,icons=[]){
 for(let [i,v] of values.entries()){
  let b=document.createElement('button');b.innerHTML=(icons[i]||'')+'<span>'+v+'</span>';b.setAttribute('aria-label',v);
  b.onclick=()=>action(i);$(id).appendChild(b);
 }
}
function select(id,i){Array.from($(id).children).forEach((b,k)=>b.setAttribute('aria-pressed',k===i?'true':'false'))}
options('frames',['Face','Portrait','Full body'],i=>{mode=i;zoom=1;pan=0;tilt=0;select('frames',mode);request() },frames);
options('lights',['Studio','Amber','Moon'],i=>{light=i;select('lights',i);studio.dataset.light=i;request()},['<i></i>','<i></i>','<i></i>']);
options('angles',['Rotate','Front','¾ view','Side','Back'],i=>{
 if(i===0){spinning=!spinning;lastFrame=0}else{angle=angles[i-1];spinning=false;tilt=0}
 buttons();request();
});
function buttons(){
 select('angles',spinning?0:1+angles.findIndex(a=>Math.cos(angle-a)>.999996));
 const b=$('angles').firstChild;
 if(!spinning&&!angles.some(a=>Math.cos(angle-a)>.999996))b.setAttribute('aria-pressed','false');
 b.innerHTML=svg(spinning?'<path d="M9 5v14m6-14v14" stroke-width="3"/>':'<path d="M5 8a10 5 0 1 1-2 7m0 0 1 4m-1-4 4 1M10 7v10l7-5z"/>')+'<span>'+(spinning?'Pause':'Rotate')+'</span>';
 b.setAttribute('aria-label',spinning?'Pause rotation':'Auto-rotate');
}
for(let [name,id] of [['Smile','smile'],['Brow','brow'],['Gaze','gaze']]){
 $('ranges').insertAdjacentHTML('beforeend','<div class="row"><label for="'+id+'">'+name+'</label><output id="'+id+'Out" for="'+id+'">0</output></div><input type="range" id="'+id+'" min="-100" max="100" value="0">');
}
function apply(){
 for(const id of ['smile','brow','gaze']){
  const v=+$(id).value;$(id).style.setProperty('--pct',((v+100)*.5)+'%');$(id+'Out').textContent=(v>0?'+':'')+v;
 }
 if(!model)return;
 expression(model,$('smile').value/100,$('gaze').value/100,$('brow').value/100,pose);rev++;request(true);
}
$('ranges').oninput=apply;
function setLook(i){
 pose=i;
 const values=looks[i]?.sliders||[0,0,0];
 ['smile','gaze','brow'].forEach((id,j)=>$(id).value=values[j]);
 select('looks',pose);apply();
}
options('looks',looks.map(l=>l.label),setLook);
$('restore').onclick=()=>setLook(-1);
function panel(open){editor.hidden=!open;$('edit').setAttribute('aria-expanded',open);request()}
$('edit').onclick=()=>panel(editor.hidden);
$('horns').onchange=()=>request();
function magnify(d){zoom=Math.max(.63,Math.min(3.8,zoom*d));request(true)}
$('plus').onclick=()=>magnify(1.22);$('minus').onclick=()=>magnify(1/1.22);
$('reset').onclick=()=>{angle=.08;mode=1;spinning=false;tilt=.018;pan=0;zoom=1;buttons();select('frames',mode);request()};
function notice(msg){$('status').textContent=msg;$('status').hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>$('status').hidden=true,2500)}
function fallback(){
 if(!canvas.getContext('2d')){let copy=canvas.cloneNode();canvas.replaceWith(copy);canvas=copy;bind()}
 paint=null;ctx=canvas.getContext('2d');studio.dataset.engine='Software';request();
}
function draw(moving=false){
 if(!model)return;
 const w=studio.clientWidth,h=studio.clientHeight;
 const px=paint?Math.min(2,Math.max(1.35,devicePixelRatio),Math.sqrt(5100000/(w*h))):Math.min(moving?.83:Math.max(2,devicePixelRatio),Math.sqrt(4800000/(w*h)));
 const width=Math.round(w*px),height=Math.round(h*px),[defaultSpan,base,pivot,extent]=camera[mode];
 const phone=mobile()&&h>530,split=wide()&&!editor.hidden;
 const avail=Math.max(w*.48,w-(split?476:phone?12:235));
 const room=phone?Math.max(h*.53,h-236):mode===2?h*.89:h;
 const span=Math.max(defaultSpan*h/room,extent*h/avail)/zoom;
 let center=base+pan;
 if(mode!==2&&span>defaultSpan*1.11&&zoom<=1)center-=(mode===0?.055:.115)*(span-defaultSpan);
 if(mode===2)center-=.026*span;
 if(phone)center+=.01*span;
 const offset=split?-67*px:0;
 const p={width,height,span,angle,tilt,center,pivot,offset,light,horns:$('horns').checked};
 if(paint){try{paint(p,view(p),rev);return}catch(e){console.warn(e);fallback()}}
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 const im=ctx.createImageData(width,height);
 software(model,p,tex,im.data);ctx.putImageData(im,0,0);
}
function request(moving=false){
 if(!model)return;
 if(moving){clearTimeout(still);still=setTimeout(()=>request(),158)}
 if(busy)return;
 busy=requestAnimationFrame(t=>{
  busy=0;
  if(spinning){
   if(lastFrame)angle+=Math.min(t-lastFrame,330)*.00044;
   lastFrame=t;
  }
  draw(moving||spinning);if(spinning)request();
 });
}
const active=new Map();
function bind(){
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);active.set(e.pointerId,[e.clientX,e.clientY]);spinning=false;buttons()};
 canvas.onpointermove=e=>{
  if(!active.has(e.pointerId))return;
  const [x,y]=active.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y;
  if(active.size===2){
   let [a,b]=Array.from(active.entries()).find(([k])=>k!==e.pointerId)[1];
   magnify(Math.hypot(a-e.clientX,b-e.clientY)/Math.max(1,Math.hypot(a-x,b-y)));
  }else{
   angle+=dx*.008;
   if(zoom>1.05||e.shiftKey)pan=Math.min(430,Math.max(-1500,pan+dy*camera[mode][0]/zoom/innerHeight));
   else tilt=Math.max(-.52,Math.min(.52,tilt+dy*.004));
   buttons();request(true);
  }
  active.set(e.pointerId,[e.clientX,e.clientY]);
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>active.delete(e.pointerId);
 canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0012))};
 canvas.ondblclick=()=>$('frames').children[mode===0?1:0].click();
 canvas.onkeydown=e=>{
  if(e.key==='Home')$('reset').click();else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){spinning=false;angle+=e.key==='ArrowLeft'?-.12:.12;buttons();request()}
  else if(e.key==='-'||e.key==='+')magnify(e.key==='-'?.85:1.18);
  else if(e.key===' ')$('angles').firstChild.click();else return;e.preventDefault();
 };
}
function download(file,name){
 const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('snap').onclick=()=>{
 if(!model)return;draw();
 let cv=document.createElement('canvas');cv.width=canvas.width;cv.height=canvas.height;let g=cv.getContext('2d');
 let bg=g.createRadialGradient(cv.width*.5,cv.height*.37,0,cv.width*.5,cv.height*.37,Math.max(cv.width,cv.height)*.75);
 bg.addColorStop(0,['#f7f2ed','#f8e6d2','#e5edf1'][light]);bg.addColorStop(1,['#ada298','#ac7762','#8597aa'][light]);
 g.fillStyle=bg;g.fillRect(0,0,cv.width,cv.height);g.drawImage(canvas,0,0);
 cv.toBlob(file=>download(file,'Vespera-3.2.png'));
};
$('save').setAttribute('aria-label','Export GLB');
$('save').onclick=async()=>{
 if(!model)return;
 $('save').disabled=true;notice('Building 3D model…');
 try{
 const blob=await new Promise(resolve=>texture.toBlob(resolve,'image/jpeg',.97));
 const file=glb(model,new Uint8Array(await blob.arrayBuffer()),$('horns').checked);
 download(file,'Vespera-3.2.glb');notice('GLB ready');
 }catch(e){notice('Unable to export model');console.error(e)}finally{$('save').disabled=false}
};
async function start(){
 select('frames',mode);select('lights',0);buttons();panel(wide());bind();setLook(0);
 const img=new Image();img.src='data:image/jpeg;base64,FACE_BASE64';
 const bytes=Uint8Array.from(atob('MESH_BASE64'),s=>s.charCodeAt(0));
 const [data]=await Promise.all([new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),img.decode()]);
 texture=document.createElement('canvas');tex=atlas(texture,img);model=read(data);apply();
 try{paint=Portrait3D.create(canvas,model,texture)}catch(e){console.warn(e)}
 if(!paint)fallback();else{studio.dataset.engine='Three.js';canvas.addEventListener('webglcontextlost',fallback,{once:true})}
 draw();$('loading').hidden=true;
 let expanded=wide();
 addEventListener('resize',()=>{if(wide()!==expanded){expanded=wide();panel(expanded)}request()});
}
start().catch(e=>{console.error(e);$('loading').textContent='Could not open this portrait. Please reload.'});
