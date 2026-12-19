// Dump the untouched topology for the offline Anyone3D pass.
const fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2];
const {create}=require('../../tests/dress.cjs');
const {build}=require('../sienna.js');
fs.mkdirSync(dir,{recursive:true});
create(true).then(({model:m})=>{
 const d=build(m.multiview,m.sienna.mask);
 for(const [file,b] of Object.entries({ev:d.v,ef:d.f,...d.actions})){
   fs.writeFileSync(path.join(dir,file),Buffer.from(b.buffer,b.byteOffset,b.byteLength));
 }
});
