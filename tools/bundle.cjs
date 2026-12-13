const fs=require('node:fs');
require('esbuild').buildSync({entryPoints:['src/viewer/gpu.js'],bundle:true,minify:true,globalName:'Atelier3D',
  outfile:'src/viewer/three.js',legalComments:'inline',
  banner:{js:'/*! '+fs.readFileSync('node_modules/three/LICENSE','utf8')+' */'}});
