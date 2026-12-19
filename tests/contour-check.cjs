// Compare the actual common thigh vertices, including their normals, after
// skinning. Extra trim vertices are allowed, but no position may be missing.
const assert=require('node:assert/strict');
const {create}=require('./dress.cjs');
(async()=>{
 const {model:m}=await create(true);
 const ring=g=>{
   const rows=new Map();
   for(let i=m.ranges[g*2-2];i<m.ranges[g*2];i++){
     const j=i*13,v=m.v;
     if(v[j+1]===1224 && Math.abs(v[j])<180) rows.set([v[j],v[j+2]].join(','),i);
   }
   return rows;
 };
 const pairs=[];
 for(const [base,groups] of [[8,[11]],[9,[10,19,20,31,32,34,41,47,12,13,33,36,37,42,43,44]]]){
    const ref=ring(base);
    assert(ref.size>=68);
    assert(Math.max(...Array.from(ref.values(),i=>m.v[13*i+2]))>101,'Groove returned');
    for(const g of groups){
      const target=ring(g);
      for(const [key,i] of ref){
        assert(target.has(key),'Missing thigh vertex in group '+g);
        pairs.push([i,target.get(key)]);
      }
    }
 }
 const r=m.skeleton;
 const at=i=>{
   const p=new Float32Array(6);
   r.transform(i,...m.v.subarray(i*13,i*13+6),p);
   return p;
 };
 for(const pose of Object.values(r.constructor.poses)){
   r.settings={...pose};r.reset();
   for(const [a,b] of pairs) assert.deepEqual(at(a),at(b));
 }
 console.log(pairs.length,'paired vertices matched in',Object.keys(r.constructor.poses).length,'poses.');
})().catch(e=>{console.error(e);process.exitCode=1});
