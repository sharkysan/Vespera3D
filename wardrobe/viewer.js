
'use strict';
const $=id=>document.getElementById(id);
const sky=$('sky'), base=$('plinth'), notice=$('notice');
let doll=$('doll'), model,drawGPU,ctx,cpuTexture,frame;
let W,H,dpr,scale,center,axisX,zoomAxis,zoomMax=4.75;
let state={angle:0,tilt:.026,zoom:1,focus:1068,wings:.11};
let target={...state},spinning=false,portrait=false,spread=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const pointers=new Map();
let selection=[0,0,0,0],wingMode=1,zipDown=false,zipPosition=0;
const sets=collections;
const categories=['Headpiece','Top','Bottoms','Boots'];
const pieces=[['Ram horns','Cat ears','Tiara','Gold choker','Crystal collar','Rose comb','Witch hat','Ocean crown','Hibiscus','None'],['Scale armour','Catsuit','Sun corset','Monster tee','Stage jacket','Lace corset','Moon bodice','Cross halter','Frill bikini','Black knit'],['Scale belt','Black suit','Blue skirt','Split shorts','Vinyl & tails','Velvet skirt','Amethyst kilt','Lagoon briefs','Coral wrap','Leopard skirt'],['Greaves','Black boots','Red boots','Lace-ups','Stage boots','Onyx boots','Violet boots','Gold cuffs','Coral wraps']];

let light=0;
let posing=false,playing=false,hasCape=false,poseName="Rest";
let tLast,scheduled=false,idleTimer,msgTimer;
function toast(text){
  clearTimeout(msgTimer);
  notice.hidden=false;notice.textContent=text;notice.classList.add('toast');
  msgTimer=setTimeout(()=>notice.hidden=true,1900)
}
function fit(c,w,h){if(c.width!==w)c.width=w;if(c.height!==h)c.height=h}
const bustControl=$('bust');
function showCut(){
  const name=model.face==='Elise'?'Sleek':'Silk';
  const slot=$('wigs').querySelector('[data-long]');
  slot.title=name;slot.setAttribute('aria-label',name+' hairstyle');
  $('cutName').textContent=model.wig==='Silk'?name:model.wig;
}
function setSize(value){
  bustControl.value=String(value);
  const amount=bustControl.valueAsNumber;
  $('sizeValue').value=String(amount);
  bustControl.style.setProperty('--progress',amount+'%');
  requestDraw();
}
bustControl.oninput=()=>setSize(bustControl.valueAsNumber);
$('restoreFit').onclick=()=>setSize(50);
function layout(){
  W=innerWidth;H=innerHeight;
  dpr=Math.min(2,Math.max(1.12,devicePixelRatio),2600/Math.max(W,H));
  let mobile=W<=520,short=H<520;
  const editing=!$('parts').hidden;
  const panel=posing&&W<=850&&H>540;
  const sheet=(editing&&W<=700&&H>540)||panel;
  const upper=sheet?70:mobile?90:short?12:Math.max(26,H*.053);
  const smallUI=W<=760||H<=560;
  const lower=sheet?Math.min(H*.62,426):short?68:smallUI?Math.max(148,H*.16):Math.max(123,H*.159);
  const left=editing&&!sheet&&W<1120?Math.min(394,W*.56):0;
  const right=posing&&!sheet?Math.min(322,W*.46):0;
  axisX=(W+left-right+(posing&&!sheet&&W>850?120:0))/2;
  zoomAxis=sheet?(H+upper-lower)/2:H*.48;
  scale=Math.max(.04,Math.min((H-upper-lower)/1675,(W-left-right)/(W<530?910:1020)));
  center=(upper+H-lower)/2;
  const w=Math.round(W*dpr),h=Math.round(H*dpr);
  fit(sky,w,h);fit(base,w,h);
  let radius=Math.min(.389*W,scale*495);
  atelierBackdrop(sky.getContext('2d'),w,h,axisX*dpr,(center-275*scale)*dpr,radius*dpr,light);
  requestDraw();
}
function params(px){
  const scaleNow=scale*state.zoom*px;
  return {...state,scale:scaleNow,x0:axisX*px,y0:lerp(center,zoomAxis,smooth((state.zoom-1)*1.6))*px+scaleNow*Math.cos(state.tilt)*(1068-state.focus)};
}
function draw(moving=false){
  if(!model)return;
  model.unzip(Number(zipPosition));
  model.setBust(bustControl.valueAsNumber,$('silhouette').value);
  // Downsample stationary software frames for the fine groom. Cap memory
  // on small devices and keep drag, pose playback and zipper moves light.
  const still=Math.min(2.25,Math.sqrt(5100000/(W*H)),3820/Math.max(W,H));
  const px=drawGPU?dpr:moving?Math.min(dpr,.91):still;
  const p=params(px);
  fit(doll,Math.round(W*px),Math.round(H*px));
  if(drawGPU)drawGPU(p);
  else{
    const w=doll.width,h=doll.height;
    const half=Math.ceil(Math.min(w*.5,Math.abs(axisX-W*.5)*px+scale*state.zoom*px*(state.wings>.16?775:505)));
    const offset=Math.max(0,Math.floor(w*.5)-half);
    const sw=w-2*offset;
    ctx.clearRect(0,0,w,h);
    if(!frame||frame.width!==sw||frame.height!==h)frame=ctx.createImageData(sw,h);
    else frame.data.fill(0);
    model.raster({...p,x0:p.x0-offset},sw,h,frame.data,cpuTexture);
    ctx.putImageData(frame,offset,0);
  }
  stage(base.getContext('2d'),params(dpr),base.width,base.height,dpr)
}
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const views=[...document.querySelectorAll('[data-angle]')];
const wardrobe=[...document.querySelectorAll('[data-costume]')];
const wingButtons=[...document.querySelectorAll('[data-mode]')];
const partButtons=[];
function makeSwatches(tiles){
  categories.forEach((name,i)=>{
    const row=document.createElement('div');
    row.className='row';
    row.setAttribute('role','group');row.setAttribute('aria-label',name);
    const label=document.createElement('div');
    label.append(name,document.createElement('small'));row.append(label);
    pieces[i].forEach((title,k)=>{
      const btn=document.createElement('button');
      btn.type='button';btn.title=title;btn.setAttribute('aria-label',title);
      if(i===0&&k===sets.length){
        btn.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M6 18 18 6"/></svg>';
      }else{
        const c=document.createElement('canvas');c.width=c.height=128;
        const ctx=c.getContext('2d');
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(tiles,k*176,i*176,176,176,0,0,128,128);
        btn.append(c);
      }
      btn.onclick=()=>{selection[i]=i===0&&k===sets.length?-1:k;dress();requestDraw()};
      row.append(btn);partButtons.push({btn,i,k});
    });
    $('pieces').append(row);
  });
}
function dress(){
  if(model){model.cape=hasCape;model.equip(selection,wingMode)}
  const names=selection.map((v,i)=>pieces[i][v<0?sets.length:v]);
  doll.setAttribute('aria-label','Vespera. '+names.join(', ')+'. Drag to rotate or use the arrow keys. Scroll to zoom. Home resets the view.');
  wardrobe.forEach((el,i)=>mark(el,selection.every(v=>v===i)));
  wingButtons.forEach((el,i)=>mark(el,wingMode===i));
  partButtons.forEach(({btn,i,k})=>mark(btn,selection[i]===(i===0&&k===sets.length?-1:k)));
  document.querySelectorAll('#pieces small').forEach((el,i)=>el.textContent=names[i]);
  for(const id of ['zip','zipParts'])$(id).hidden=selection[1]!==1;
  $('zip').querySelector('b').textContent=$('zipParts').textContent=zipDown===1?'Zip up':'Zip down';
  $('mask').hidden=selection[0]!==1;
  $('mask').textContent=model?.mask?'Remove mask':'Wear mask';
  $('zipRange').hidden=selection[1]!==1;
  $('depth').value=Math.round(zipDown*100);
  spread=wingMode===2;
  $('wings').setAttribute('aria-label',spread?(selection[0]===0?'Fold wings':'Hide wings'):'Spread wings');
  target.wings=spread?.45:.11;
}
let previousHair=null;
function selectCostume(i){
  selection.fill(i);wingMode=i===0?1:0;
  if(model){
    if(i===3||i===4){
      previousHair??=[model.hair,$('hairLabel').textContent];
      applyTone('hair',null,i===3?'Pink & blue':'Violet');
    }else if(previousHair){
      applyTone('hair',...previousHair);previousHair=null;
    }
    model.wear(i);
    showCut();
    for(const button of $('wigs').children)mark(button,button.dataset.cut===model.wig);
  }
  zipDown=false;zipPosition=0;dress();requestDraw();
  if(portrait||target.zoom>1.6){
    portrait=false;target.tilt=.026;target.focus=1068;target.zoom=1;
  }
  wardrobe[i].scrollIntoView({block:'nearest'});
  if(W<=760)toast(sets[i]);
}
$('studioLook').onclick=()=>{
  if(!model)return;
  selection=[-1,9,9,1];wingMode=0;lightButtons[3].click();
  if(previousHair){applyTone('hair',...previousHair);previousHair=null}
  if(model.priorCut){model.setWig(model.priorCut);model.priorCut=null}
  showCut();
  for(const button of $('wigs').children)mark(button,button.dataset.cut===model.wig);
  zipDown=false;zipPosition=0;dress();mix(false);
  stop();portrait=false;target.tilt=0;
  target.angle=state.angle+wrap(-state.angle);
  target.focus=738;target.zoom=Math.min(H*.89/(scale*1015),W/(scale*636));requestDraw();
};
function studyView(i){
  const img=$('studyPhoto');
  img.src='data:image/jpeg;base64,'+window.vesperaSheets[i];
  img.alt=i?'Elise in the black knit and leopard skirt, front, side and back':'Elise in front, three-quarter and profile views';
  mark($('studyFace'),!i);mark($('studyBody'),!!i);
}
$('study').onclick=()=>{studyView(0);$('studyModal').showModal()};
$('studyFace').onclick=()=>studyView(0);
$('studyBody').onclick=()=>studyView(1);
$('dismissStudy').onclick=$('toModel').onclick=()=>$('studyModal').close();
$('runway').onclick=()=>{
  if(!model)return;
  document.querySelector('[data-face="Elise"]').click();
  setPose('Rest');
  $('wigs').querySelector('[data-long]').click();
  $('studioLook').click();$('resetLook').click();
};
function mix(open){
  if(open&&posing)motionPanel(false);
  const fit=$('fit');
  if(open)$('parts').insertBefore(fit,$('pieces'));
  else $('costumes').insertBefore(fit,$('mix'));
  $('parts').hidden=!open;
  $('costumes').hidden=open;
  $('mix').setAttribute('aria-expanded',String(open));
  $('viewer').classList.toggle('mixing',open);
  layout();
  (open?$('closeParts'):$('mix')).focus({preventScroll:true});
}
$('mix').onclick=()=>mix(true);
$('closeParts').onclick=()=>mix(false);
$('zip').onclick=$('zipParts').onclick=()=>{
  zipDown=zipDown===1?0:1;dress();requestDraw();
};
$('mask').onclick=()=>{model.mask=!model.mask;dress();requestDraw()};
$('depth').oninput=()=>{
  zipPosition=zipDown=$('depth').valueAsNumber/100;
  dress();requestDraw();
};
wardrobe.forEach((el,i)=>el.onclick=()=>selectCostume(i));
wingButtons.forEach((el,i)=>el.onclick=()=>setWings(i));
function mark(el,on){
  const v=String(on);
  if(el.getAttribute('aria-pressed')!==v)el.setAttribute('aria-pressed',v);
}
const poseButtons=[...document.querySelectorAll('[data-pose]')];
const jointControls=[...document.querySelectorAll('#motion input[type=range]:not(#strength):not(#jaw)')];
const expressions=[...document.querySelectorAll('[data-expression]')];
const strength=$('strength');
let expression='Neutral';
function changeExpression(name){
  expression=name;
  const neutral=name==='Neutral';
  if(!neutral&&strength.valueAsNumber===0&&strength.disabled)strength.value='80';
  strength.disabled=neutral;
  const value=neutral?0:strength.valueAsNumber;
  strength.style.setProperty('--progress',value+'%');
  strength.nextElementSibling.textContent=neutral?'—':value+'%';
  strength.setAttribute('aria-valuetext',value+' percent');
  expressions.forEach(button=>mark(button,button.dataset.expression===name));
  model?.express(name,value/100);
  requestDraw();
}
expressions.forEach(button=>button.onclick=()=>changeExpression(button.dataset.expression));
strength.oninput=()=>changeExpression(expression);
$('jaw').oninput=()=>{
  const value=$('jaw').valueAsNumber;
  $('jaw').style.setProperty('--progress',value+'%');
  $('jaw').nextElementSibling.textContent=value+'%';
  if(model){model.setJaw(value/100);requestDraw()}
};
$('detail').onclick=()=>{
  if(portrait&&target.focus===427){reset();return}
  stop();portrait=true;
  target.angle=state.angle+wrap(-state.angle);
  target.zoom=Math.min(zoomMax,W/(scale*338));target.focus=427;target.tilt=0;
  requestDraw();
};
$('joints').open=innerHeight>934&&innerWidth>=1180;
$('joints').ontoggle=()=>{
  if($('joints').open&&!$('motion').hidden)$('joints').scrollIntoView({block:'nearest'});
};
let beautyOpen=false;
function motionPanel(open,beauty=false){
  beautyOpen=open&&beauty;
  $('beauty').setAttribute('aria-expanded',String(beautyOpen));
  $('movement').hidden=$('motionFooter').hidden=beautyOpen;
  $('appearance').hidden=!beautyOpen;
  $('detail').hidden=beautyOpen;
  mark($('looksTab'),beautyOpen);mark($('poseTab'),!beautyOpen);
  $('motion').scrollTop=0;
  if(open&&!$('parts').hidden)mix(false);
  posing=open;
  $('motion').hidden=!open;
  $('viewer').classList.toggle('posing',open);
  $('pose').setAttribute('aria-expanded',String(open&&!beautyOpen));
  layout();
}
function motionUI(){
  const rig=model?.skeleton;
  if(!rig)return;
  mark($('cape'),hasCape);
  mark($('playMotion'),playing);
  mark($('liveFace'),playing);
  $('liveFace').querySelector('span').textContent=playing?'Pause':'Play';
  $('playMotion').querySelector('span').textContent=playing?'Pause motion':'Play motion';
  $('modeLabel').textContent=playing?'8 s loop':rig.time>0?'Paused':'Still pose';
  $('saveModel').dataset.tip=playing?'Download animated GLB':'Download posed GLB';
  $('pose').classList.toggle('running',playing);
  poseButtons.forEach(el=>mark(el,el.dataset.pose===poseName));
  for(const el of jointControls){
    const wind=el.id==='wind',val=wind?rig.wind:rig.settings[el.id];
    el.value=val;el.nextElementSibling.textContent=val+(wind?'%':'°');
    el.style.setProperty('--progress',100*(val-el.min)/(el.max-el.min)+'%');
    el.setAttribute('aria-valuetext',val+(wind?' percent':' degrees'));
  }
}
function setPose(name){
  if(!model)return;
  poseName=name;
  if(target.zoom>1.55)reset();
  if(name==='Kneel'||name==='Curtsy'){target.focus=1090;target.zoom=1.18}
  else if(target.focus===1090)reset();
  model.skeleton.settings={...MotionRig.poses[name]};
  if(!playing)model.skeleton.reset();
  motionUI();requestDraw();
}
$('optics').onclick=()=>{
  if(!model)return;
  model.optics=!model.optics;
  mark($('optics'),model.optics);
  $('opticsState').textContent=model.optics?'On':'Off';
  requestDraw();
};
const lightButtons=[...document.querySelectorAll('[data-light]')];
lightButtons.forEach((button,index)=>button.onclick=()=>{
  light=index;if(model)model.light=index===3?0:index;
  lightButtons.forEach((b,i)=>mark(b,i===index));layout();
});
function setPlaying(on){
  if(!model)return;
  playing=on;model.playing=on;if(!playing)model.animateEyes(0);
  tLast=0;motionUI();requestDraw();
}
$('pose').onclick=()=>motionPanel(!posing||beautyOpen);
$('beauty').onclick=()=>motionPanel(!beautyOpen,true);
$('poseTab').onclick=()=>motionPanel(true);
$('looksTab').onclick=()=>motionPanel(true,true);
$('inspect').onclick=()=>$('detail').click();
$('closeMotion').onclick=()=>{const el=beautyOpen?'beauty':'pose';motionPanel(false);$(el).focus()};
$('liveFace').onclick=$('playMotion').onclick=()=>setPlaying(!playing);
$('cape').onclick=()=>{hasCape=!hasCape;dress();motionUI();requestDraw()};
$('resetPose').onclick=()=>{
  if(!model)return;
  strength.value='80';changeExpression('Neutral');
  setPlaying(false);model.skeleton.wind=42;setPose('Rest');
};
poseButtons.forEach(el=>el.onclick=()=>setPose(el.dataset.pose));
jointControls.forEach(el=>el.oninput=()=>{
  if(!model)return;
  const rig=model.skeleton;
  if(el.id==='wind'){
    rig.wind=el.valueAsNumber;
    if(!playing&&!reduced.matches)setPlaying(true);
  }else{
    rig.settings[el.id]=el.valueAsNumber;
    if(el.id==='bend')rig.settings.gesture=0;
    poseName='Custom';
    if(!playing)rig.reset();
  }
  motionUI();requestDraw();
});
function indicators(){
  views.forEach(el=>mark(el,!spinning&&Math.abs(wrap(target.angle-Math.PI*Number(el.dataset.angle)/180))<.035));
  const close=portrait&&target.focus===427;
  $('portrait').dataset.tip=portrait?'Full view':'Portrait view';
  $('portrait').setAttribute('aria-label',$('portrait').dataset.tip);
  $('inspect').textContent=close?'Full view':'Close-up';
  if($('detail').getAttribute('aria-pressed')!==String(close)){
    mark($('detail'),close);
    $('detail').querySelector('span').textContent=close?'Full view':'Close-up';
  }
  mark($('armorView'),target.focus===756);
  mark($('auto'),spinning);mark($('portrait'),portrait);mark($('wings'),spread);
  $('minus').disabled=target.zoom<=.75;
  $('plus').disabled=target.zoom>=zoomMax;
}
function requestDraw(){
  indicators();
  if(!scheduled){scheduled=true;requestAnimationFrame(tick)}
}
function tick(now){
  scheduled=false;
  let dt=Math.min(100,Math.max(1,now-(tLast||now-16)));tLast=now;
  let moving=false;
  if(spinning)target.angle+=dt*.00037;
  const finish=Number(zipDown);
  if(zipPosition!==finish){
    zipPosition=reduced.matches?finish:zipPosition+Math.sign(finish-zipPosition)*Math.min(Math.abs(finish-zipPosition),dt/710);
    moving=true;
  }
  const follow=reduced.matches||pointers.size?1:1-Math.exp(-dt/94);
  for(let k in target){
    let d=target[k]-state[k];
    if(Math.abs(d)<(k==='focus'?.12:.00045))state[k]=target[k];
    else {state[k]+=follow*d;moving=true}
  }
  if(playing&&model){model.skeleton.advance(dt/1000,true);model.animateEyes(model.skeleton.time)}
  draw(playing||moving||spinning||pointers.size>0);
  if(moving||spinning||playing)requestDraw();
  else tLast=0;
}
function stop(){
  if(spinning){spinning=false;target.angle=state.angle}
}
function preset(angle){
  stop();target.angle=state.angle+wrap(angle-state.angle);
  target.tilt=portrait?0:.026;
  requestDraw();
}
function bounds(){
  const z=target.zoom;
  let range=Math.max(0,1-1/z);
  target.focus=clamp(target.focus,1068-965*range,1068+945*range);
}
function zoomBy(factor,at){
  portrait=false;
  const prev=target.zoom,z=clamp(prev*factor,.75,zoomMax);
  if(at!=null){
    let previousCenter=lerp(center,zoomAxis,smooth((prev-1)*1.6)),newCenter=lerp(center,zoomAxis,smooth((z-1)*1.6));
    target.focus+=((at-previousCenter)/prev-(at-newCenter)/z)/scale;
  }else if(z>prev)target.focus+=(Math.min(0,720-target.focus))*(1-prev/z);
  target.zoom=z;bounds();requestDraw();
}
function reset(){
  spinning=portrait=false;
  target={angle:state.angle+wrap(-state.angle),tilt:.026,zoom:1,focus:1068,wings:spread?.45:.11};
  requestDraw();
}
function setPortrait(){
  portrait=!portrait;
  target.focus=portrait?532:1068;
  target.zoom=portrait?Math.min(2.97,W/(scale*469)):1;
  target.tilt=portrait?0:.026;
  requestDraw()
}
views.forEach(el=>el.onclick=()=>preset(Number(el.dataset.angle)*Math.PI/180));
$('auto').onclick=()=>{spinning=!spinning;target.angle=state.angle;requestDraw()};
$('wings').onclick=()=>setWings(spread?(selection[0]===0?1:0):2);
function setWings(mode){
  wingMode=mode;dress();
  if(spread&&W/scale<1390&&target.zoom<1.3){target.zoom=clamp(W/(scale*1390),.75,1);target.focus=1068}
  if(!spread&&target.zoom<1)target.zoom=1;
  requestDraw()
};
$('plus').onclick=()=>zoomBy(1.3);
$('minus').onclick=()=>zoomBy(1/1.3);
$('portrait').onclick=setPortrait;
$('armorView').onclick=()=>{
  if(target.focus===756){reset();return}
  stop();portrait=false;target.tilt=.012;
  target.zoom=Math.min(3.83,W/(scale*540));target.focus=756;requestDraw();
};
$('reset').onclick=reset;
$('photo').onclick=()=>{
  if(!model)return;
  draw(false);
  const out=document.createElement('canvas');out.width=sky.width;out.height=sky.height;
  const c=out.getContext('2d');
  for(let el of [sky,base,doll])c.drawImage(el,0,0,out.width,out.height);
  out.toBlob(blob=>{
    if(!blob){toast('Snapshot unavailable');return}
    const a=document.createElement('a'),url=URL.createObjectURL(blob);
    a.href=url;a.download='Vespera-'+(sets.find((_,i)=>selection.every(v=>v===i))||'Custom')+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    toast('Snapshot ready');
  });
};
function fullUI(){
  const active=!!document.fullscreenElement||!!document.webkitFullscreenElement;
  const el=$('full');mark(el,active);
  el.dataset.tip=active?'Exit full screen':'Full screen';el.setAttribute('aria-label',el.dataset.tip);
}
if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled)$('full').style.display='none';
$('full').onclick=async()=>{
  const root=document.documentElement;
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
  }catch(e){toast('Full screen is unavailable here')}
};
document.addEventListener('fullscreenchange',fullUI);
document.addEventListener('webkitfullscreenchange',fullUI);
function bind(){
  doll.oncontextmenu=e=>e.preventDefault();
  doll.onpointerdown=e=>{
    doll.setPointerCapture(e.pointerId);stop();
    target.angle=state.angle;target.tilt=state.tilt;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);requestDraw();
  };
  doll.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    let [x,y]=pointers.get(e.pointerId),dx=e.clientX-x,dy=e.clientY-y;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size>1){
      const [xx,yy]=[...pointers].find(([id])=>id!==e.pointerId)[1];
      const dist=Math.max(8,Math.hypot(x-xx,y-yy));
      zoomBy(Math.hypot(e.clientX-xx,e.clientY-yy)/dist,(e.clientY+yy)*.5);
    }else{
      target.angle+=dx*TAU/Math.max(412,Math.min(920,H*1.06));
      if(target.zoom>1.09&&!e.shiftKey){target.focus-=dy/(target.zoom*scale);bounds()}
      else target.tilt=clamp(target.tilt+dy*.0028,-.22,.33);
      requestDraw();
    }
  };
  doll.onlostpointercapture=doll.onpointerup=doll.onpointercancel=e=>{pointers.delete(e.pointerId);requestDraw()};
  doll.ondblclick=setPortrait;
  doll.addEventListener('wheel',e=>{
    e.preventDefault();
    zoomBy(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1)*.0015,-.38,.38)),e.clientY);
  },{passive:false});
}
document.addEventListener('keydown',e=>{
  if(e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey||e.altKey||(e.target.type==='range'&&e.key!=='Escape'))return;
  if(!$('oldStudio').hidden){if(e.key==='Escape')$('backStudio').click();return}
  const k=e.key;
  if(k==='Escape'&&posing)motionPanel(false);
  else if(k==='Escape'&&!$('parts').hidden)mix(false);
  else if(/^[1-9]$/.test(k))selectCostume(Number(k)-1);
  else if(k==='Home'||k.toLowerCase()==='r')reset();
  else if(k==='ArrowLeft'||k==='ArrowRight'){stop();target.angle+=(k==='ArrowRight'?1:-1)*Math.PI/12}
  else if(k==='ArrowDown'||k==='ArrowUp'){
    let d=k==='ArrowDown'?1:-1;
    if(target.zoom>1.1){target.focus+=d*60;bounds()}
    else target.tilt=clamp(target.tilt+d*.04,-.22,.33);
  }else if(k==='+'||k==='=')zoomBy(1.25);
  else if(k==='-')zoomBy(.8);
  else if(k===' '&&e.target.tagName!=='BUTTON')$('auto').click();
  else return;
  e.preventDefault();requestDraw();
});
function useCpu(){
  if(!doll.getContext('2d')){
    const copy=doll.cloneNode();doll.replaceWith(copy);doll=copy;bind();
  }
  drawGPU=null;$('viewer').dataset.engine='Software';
  ctx=doll.getContext('2d');
  const c=model.image.getContext('2d');
  cpuTexture=c.getImageData(0,0,3648,4096).data;
  requestDraw();
}
async function load(){
  try{
    const img=new Image();img.src='data:image/jpeg;base64,{{img.jpeg}}';
    const faceImg=new Image();faceImg.src='data:image/jpeg;base64,{{faceImg.jpeg}}';
    const profile=new Image();profile.src='data:image/jpeg;base64,{{profile.jpeg}}';
    const night=new Image();night.src='data:image/jpeg;base64,{{night.jpeg}}';
    const solar=new Image();solar.src='data:image/jpeg;base64,{{solar.jpeg}}';
    const leather=new Image();leather.src='data:image/jpeg;base64,{{leather.jpeg}}';
    const micro=new Image();micro.src='data:image/png;base64,{{micro.png}}';
    const costume=new Image();costume.src='data:image/jpeg;base64,{{costume.jpeg}}';
    const portraitMap=new Image();portraitMap.src='data:image/jpeg;base64,{{portrait.jpeg}}';
    const tiles=new Image();tiles.src='data:image/jpeg;base64,{{swatches.jpeg}}';
    const map=new Image(),bun=new Image(),swatch=new Image();
    const alternate=new Image(),fabric=new Image();alternate.src='data:image/jpeg;base64,{{elise.jpeg}}';fabric.src='data:image/jpeg;base64,{{runway.jpeg}}';
    const reference=new Image();reference.src='data:image/jpeg;base64,{{sienna.jpeg}}';
    map.src='data:image/jpeg;base64,{{multiview.jpeg}}';
    bun.src='data:image/jpeg;base64,{{chignon.jpeg}}';
    swatch.src='data:image/jpeg;base64,{{chignon-thumb.jpeg}}';
    const [bin,classic,head,visibility,jaw,eliseLight]=await Promise.all([embeddedMesh(),embeddedMesh(true),loadMultiview(),loadVisibility(),loadJaw(),loadVisibility("eliseLight"),map.decode(),reference.decode(),bun.decode(),swatch.decode(),portraitMap.decode(),costume.decode(),tiles.decode(),img.decode(),faceImg.decode(),profile.decode(),night.decode(),solar.decode(),leather.decode(),micro.decode(),alternate.decode(),fabric.decode()]);
    const atlas=document.createElement('canvas');
    atlas.width=3648;atlas.height=4096;
    const paint=atlas.getContext('2d');
    paint.drawImage(img,0,0);paint.drawImage(faceImg,0,2048);paint.drawImage(profile,1536,0);
    paint.drawImage(night,2560,0);paint.drawImage(solar,2560,1448);
    paint.drawImage(leather,1480,2090);
    addAtlas(paint,portraitMap);paint.drawImage(costume,1440,1100);
    paint.drawImage(bun,2184,8);
    wardrobe.forEach((button,i)=>{
      const c=wardrobe[i].querySelector('canvas').getContext('2d');
      c.imageSmoothingQuality='high';
      c.drawImage(tiles,i*176,704,176,176,0,0,144,144);
    });
    makeSwatches(tiles);
    const cuts=['Waves','Bob','Asymmetric','Ponytail','Cascade','Spiral','Pigtails','Siren','Silk','Chignon'];
    cuts.forEach((cut,i)=>{
      const btn=document.createElement('button'),cv=document.createElement('canvas');
      cv.width=cv.height=124;
      if(cut==='Chignon')cv.getContext('2d').drawImage(swatch,0,0,124,124);
      else cv.getContext('2d').drawImage(tiles,i*176,880,176,176,0,0,124,124);
      btn.dataset.cut=cut;if(cut==='Silk')btn.dataset.long='true';
      btn.title=cut;btn.setAttribute('aria-label',cut+' hairstyle');mark(btn,cut==='Silk');btn.append(cv);
      btn.onclick=()=>{
        if(!model)return;
        model.setWig(cut);
        if(!model.hair)applyTone('hair',null,cut==='Pigtails'?'Pink & blue':cut==='Siren'?'Violet':cut==='Chignon'?(model.face==='Sienna'?'Espresso':'Hazel'):cut==='Silk'?'Espresso':'Raven');
        showCut();
        for(const button of $('wigs').children)mark(button,button===btn);
        if(target.zoom<1.5)setPortrait();
        requestDraw();
      };
      $('wigs').append(btn);
    });
    $('silhouette').onchange=()=>{if(target.zoom<1.5||target.focus<600)$('armorView').click();requestDraw()};
    const rig={{rig}};
    model=new Figure(bin,atlas,rig,head.groom);model.installClassic(classic);
    model.installLight(visibility,eliseLight);
    installMultiview(model,head,map,reference,alternate);
    installRunway(model,fabric);
    articulate(model.elise,jaw);
    articulate(model.sienna,jaw);
    model.onAtlasChange=ctx=>{
      atlasJPEG=null;
      if(cpuTexture){
        const body=ctx.getImageData(0,830,972,1120).data;
        for(let y=0;y<1120;y++)cpuTexture.set(body.subarray(y*3888,(y+1)*3888),(830+y)*14592);
        const hair=ctx.getImageData(2184,8,368,600).data;
        for(let y=0;y<600;y++)cpuTexture.set(hair.subarray(y*1472,(y+1)*1472),(8+y)*14592+2184*4);
        const pixels=ctx.getImageData(0,3329,1440,762).data;
        for(let y=0;y<762;y++)cpuTexture.set(pixels.subarray(y*5760,(y+1)*5760),(3329+y)*14592);
      }
    };
    model.setFace('Elise');model.setWig('Silk');showCut();
    applyTone('hair',null,'Espresso');
    selection=[-1,9,9,1];wingMode=0;
    lightButtons[3].click();
    setSize(bustControl.valueAsNumber);
    dress();motionUI();changeExpression(expression);
    if(innerWidth>=1080&&innerHeight>=640)motionPanel(true,true);
    portrait=false;target.focus=738;target.zoom=Math.min(H*.92/(scale*1060),W/(scale*650));target.tilt=0;
    if(location.hash==="#studio"){setPose('Cover');$('studioLook').click()}
    Object.assign(state,target);
    try{drawGPU=Atelier3D.create(doll,model,micro)}catch(e){console.warn(e)}
    if(!drawGPU)useCpu();
    else doll.addEventListener('webglcontextlost',useCpu,{once:true});
    try{draw()}catch(e){if(!drawGPU)throw e;console.warn(e);useCpu();draw()}
    $('viewer').dataset.engine=drawGPU?'Three.js':'Software';
    notice.hidden=true;
  }catch(e){
    console.warn(e);notice.hidden=false;notice.textContent='Unable to load the doll.';
    const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>location.reload();notice.append(retry);
  }
}
bind();initStyle();load();layout();
window.addEventListener('resize',()=>{clearTimeout(idleTimer);idleTimer=setTimeout(layout,100)});
let atlasJPEG;
$('saveModel').onclick=async()=>{
  if(!model)return;
  $('saveModel').disabled=true;
  try{
    toast('Preparing the 3D model…');
    if(!atlasJPEG){
      const stamp=model.atlasRevision;
      const blob=await new Promise(resolve=>model.image.toBlob(resolve,'image/jpeg',.96));
      const data=new Uint8Array(await blob.arrayBuffer());
      if(stamp!==model.atlasRevision){toast('Face changed. Save again.');return}
      atlasJPEG=data;
    }
    model.setBust(bustControl.valueAsNumber,$('silhouette').value);
    const revision=model.revision;
    const baked=await bakeDyes(model,(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}));
    if(revision!==model.revision){toast('Look changed. Save again.');return}
    model.unzip(Number(zipDown));
    const bytes=glb(model,atlasJPEG,[...selection],target.wings,false,baked);
    requestDraw();
    const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
    const a=document.createElement('a');a.href=url;a.download='Vespera-4.8.glb';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),45000);
    toast(playing?'Animated GLB ready':'Posed GLB ready');
  }catch(e){console.warn(e);toast('Could not save the model')}
  finally{$('saveModel').disabled=false}
};

async function loadJaw(){
  const bytes=Uint8Array.from(atob(window.vesperaJaw),c=>c.charCodeAt(0));
  delete window.vesperaJaw;
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Int16Array(await new Response(stream).arrayBuffer());
}
async function loadVisibility(key="vesperaVisibility"){
  const bytes=Uint8Array.from(atob(window[key]),c=>c.charCodeAt(0));
  delete window[key];
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function loadMultiview(){
  const bytes=Uint8Array.from(atob(window.vesperaMultiview),c=>c.charCodeAt(0));
  delete window.vesperaMultiview;
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return decodeMultiview(await new Response(stream).arrayBuffer());
}
async function embeddedMesh(classic=false){
  const bytes=Uint8Array.from(atob(classic?'{{classic}}':'{{mesh}}'),c=>c.charCodeAt(0));
  const binary=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [n,t]=new Uint32Array(binary,0,2);
  const src=new Int16Array(binary,8,12*n).slice(),dest=new Int16Array(binary,8,12*n);
  for(let j=0;j<12;j++){
    let v=0;
    for(let i=0;i<n;i++)dest[classic?j*n+i:i*12+j]=v+=src[j*n+i];
  }
  const tris=new Uint32Array(binary,8+24*n,classic?t:(binary.byteLength-8-24*n)/4);
  for(let i=1;i<tris.length;i++)tris[i]+=tris[i-1];
  return binary;
}

