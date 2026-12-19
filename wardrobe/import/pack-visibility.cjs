const fs=require('fs'),z=require('zlib'),path=require('path');
const data=process.argv.slice(2).map(dir=>fs.readFileSync(path.join(dir,'occlusion')));
if(data.length!==2||data[0].length!==data[1].length)throw Error('Expected matching Silk and Chignon bakes');
fs.writeFileSync('wardrobe/assets/visibility.gz',z.gzipSync(Buffer.concat(data),{level:9}));
