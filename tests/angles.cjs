const {create}=require('./dress.cjs');
require('node:fs').mkdirSync('/tmp/human',{recursive:true});
create(true).then(({model:m,render})=>{
 if(process.argv[2])m.setFace(process.argv[2]);
 m.equip([-1,9,9,1],0);
 const set=(label)=>{for(const a of [0,35,90])render(label+a,a*Math.PI/180,420,2.02,450,530)};
 set('bun');
 for(const [i,time] of [0,2.01,2.06,2.11,2.3].entries()){
   m.animateEyes(time);render('blink'+i,0,410,2.46,444,408);
 }
 m.animateEyes(0);
 for(const key of ['Smile','Surprise','Concern','Smirk','Focus']){
   m.express(key,.77);render(key,0,415,2.21,436,471);
 }
 m.express('Neutral');
 m.setWig('Silk');set('dark');
 m.wear(1);render('mask',-.5);
 m.setFace('Portrait');m.equip([-1,9,9,1],0);set('old');
});
