let applyTone;
function initStyle(){
  const options={
    skin:[['Natural','#dea482'],['Rose','#f6c9b9'],['Honey','#ce8d5e'],['Bronze','#b57450'],['Umber','#8d5036'],['Espresso','#643b2d']],
    hair:[['Raven','#201b20'],['Chestnut','#7d432c'],['Copper','#c0562e'],['Honey blonde','#dfb278'],['Platinum','#e1dada'],['Amethyst','#844d91']]
  };
  function apply(kind,value,name){
    if(!model)return;
    model[kind]=value;
    $(kind+'Label').textContent=name;
    const group=$(kind),input=group.querySelector('input');
    input.value=value||(name==='Hazel'?'#916b50':name==='Espresso'?'#34221e':options[kind][0][1]);
    const custom=name==='Custom';
    input.parentElement.classList.toggle('chosen',custom);
    for(const b of group.querySelectorAll('button'))mark(b,!custom&&name===b.title);
    model.palette.set(dyePalette(model.skin||'#dea482',model.hair||'#201b20'));
    // Keep the current expression, gear and camera when changing pigment.
    dyeFigure(model,selection);
    requestDraw();
  }
  applyTone=apply;
  for(const [kind,colors] of Object.entries(options)){
    const group=$(kind);
    colors.forEach(([name,col],idx)=>{
      const b=document.createElement('button');
      b.title=name;b.setAttribute('aria-label',name+' '+(kind==='skin'?'complexion':'hair'));
      b.style.setProperty('--swatch',col);mark(b,idx===0);
      b.onclick=()=>apply(kind,idx||kind==='hair'?col:null,name);
      group.append(b);
    });
    const custom=document.createElement('label'),input=document.createElement('input');
    input.type='color';input.value=colors[0][1];
    custom.title='Custom '+(kind==='skin'?'complexion':'hair colour');
    input.setAttribute('aria-label',custom.title);
    input.oninput=()=>apply(kind,input.value,'Custom');
    custom.append(input);group.append(custom);
  }
  $('resetLook').onclick=()=>{
    apply('skin',null,'Natural');
    apply('hair',null,model.wig==='Pigtails'?'Pink & blue':model.wig==='Siren'?'Violet':model.wig==='Chignon'?(model.face==='Sienna'?'Espresso':'Hazel'):model.wig==='Silk'?'Espresso':'Raven');
  };
  const faces=[...document.querySelectorAll('[data-face]')];
  for(const b of faces)b.onclick=()=>{
    if(!model)return;
    model.setFace(b.dataset.face);
    showCut();
    $('jawControl').hidden=model.face!=='Sienna'&&model.face!=='Elise';
    if(!model.hair&&model.wig==='Chignon')apply('hair',null,model.face==='Sienna'?'Espresso':'Hazel');
    if(target.zoom<1.5)setPortrait();
    faces.forEach(el=>mark(el,b===el));dress();requestDraw();
  };
  // Preserve the wardrobe session while the independent evening gown viewer is in use.
  const panel=$('oldStudio');
  let playBefore=false;
  $('studioLink').onclick=()=>{
    if(!panel.hidden)return;
    playBefore=playing;stop();setPlaying(false);
    const frame=document.createElement('iframe');
    frame.title='Vespera 3.3 portrait and evening gown';frame.allow='fullscreen';
    const source=$('offlinePortrait');
    if(source)frame.srcdoc=source.content.querySelector('textarea').value;
    else frame.src='./portrait.html';
    for(const child of $('viewer').children)if(child!==panel)child.inert=true;
    panel.append(frame);panel.hidden=false;$('backStudio').focus();
  };
  $('backStudio').onclick=()=>{
    panel.hidden=true;panel.querySelector('iframe')?.remove();
    for(const child of $('viewer').children)child.inert=false;
    $('studioLink').focus();setPlaying(playBefore);
  };
}
