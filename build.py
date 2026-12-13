"""Rebuild the standalone viewer, with optional portable models and Blender project."""
from pathlib import Path
from subprocess import run
import argparse,shutil,sys
from tempfile import TemporaryDirectory
here=Path(__file__).resolve().parent
def call(*args):
    run(args,cwd=here,check=True)
def need(app):
    exe=shutil.which(app)
    if not exe:raise SystemExit(f'Please install {app} to use this option.')
    return exe
args=argparse.ArgumentParser(description=__doc__)
args.add_argument('--test',action='store_true',help='Run the runtime and offline bundle tests with Node.js.')
args.add_argument('--glb',action='store_true',help='Export four sample GLBs using ImageMagick 7 and Node.js.')
args.add_argument('--blend',action='store_true',help='Also build the Blender project from the GLBs.')
opts=args.parse_args()
(here/'dist').mkdir(exist_ok=True)
call(need('node'), 'tools/bundle.cjs')
call(sys.executable,'src/materials.py')
call(sys.executable,'src/figure.py')
call(sys.executable,'src/offline.py','dist/index.html')
if opts.test:call(need('node'),'tests/check.cjs')
if opts.glb or opts.blend:
    with TemporaryDirectory() as d:
        f=Path(d)/'atlas.jpg'
        parts=['-size','3648x3328','xc:black']
        for k,x,y in [('atelier',0,0),('visage',0,2048),('profile',1536,0),('night',2560,0),('solar',2560,1448),('brocade',1480,2090)]:
            parts.extend([f'src/viewer/{k}.jpg','-geometry',f'+{x}+{y}','-composite'])
        call(need('magick'),*parts,'-quality','96',str(f))
        call(need('node'),'tools/export.cjs',str(f))
if opts.blend:
    call(need('blender'),'--background','--factory-startup','--python-exit-code','1','--python','tools/blender_project.py')
print('Ready. Open dist/index.html.')
