// Generate rigged GLB examples with the exact browser geometry. Requires Node 20+.
const fs=require('node:fs'),path=require('node:path');
const Figure=require('../src/viewer/render.js'),glb=require('../src/viewer/export.js');
const root=path.resolve(__dirname,'..'),loader=p=>fs.readFileSync(path.join(root,'src/viewer',p));
const model=new Figure(Uint8Array.from(loader('vespera.bin')).buffer,null,JSON.parse(loader('rig.json')));
const jpeg=fs.readFileSync(process.argv[2]),dir=path.resolve(process.argv[3]||'models');
fs.mkdirSync(dir,{recursive:true});
for(const [name,pieces,mode,zip] of [['Vespera',[0,0,0,0],1,0],['Nightfall',[1,1,1,1],0,0],['Solara',[2,2,2,2],0,0],['Midnight',[2,1,2,1],0,1]]){
  model.cape=name==="Vespera";
  model.equip(pieces,mode);model.unzip(zip);
  const bytes=glb(model,jpeg,pieces,.11,true);
  fs.writeFileSync(path.join(dir,name+'.glb'),bytes);
  console.log(name,bytes.length);
}
