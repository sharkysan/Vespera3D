const fs=require('node:fs');
require('esbuild').buildSync({entryPoints:['src/gl.js'],bundle:true,minify:true,globalName:'Portrait3D',
  outfile:'cache/three.js',legalComments:'inline',
  banner:{js:'/*! '+fs.readFileSync('node_modules/three/LICENSE','utf8')+' */'}});
