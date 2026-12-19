"""Build a self-contained Vespera Portrait viewer from the CC0 Blender sculpture."""
import os
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request
import zipfile
ROOT=Path(__file__).resolve().parent
cache=ROOT/'cache'
cache.mkdir(exist_ok=True)
version='human-base-meshes-bundle-v1.4.1'
url='https://download.blender.org/demo/asset-bundles/human-base-meshes/'+version+'.zip'
expected='811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515'
def run(*args):
    subprocess.run(args,cwd=ROOT,check=True)
def extract(path):
    archive=path or cache/(version+'.zip')
    if path is None and not archive.exists():
        with urllib.request.urlopen(url,timeout=120) as src,archive.with_suffix('.part').open('wb') as out:
            shutil.copyfileobj(src,out)
        archive.with_suffix('.part').replace(archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=expected:
        raise SystemExit('Base archive checksum mismatch. Supply the unmodified 1.4.1 ZIP with --archive.')
    blend=cache/'base.blend'
    with zipfile.ZipFile(archive) as z,z.open(version+'/human_base_meshes_bundle.blend') as src,blend.open('wb') as out:
        shutil.copyfileobj(src,out)
    run('blender','--background','--disable-autoexec',str(blend),'--python-exit-code','1','--python','tools/extract.py')
def build():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive',type=Path,help='Use an existing Blender Human Base Meshes 1.4.1 ZIP.')
    parser.add_argument('--test',action='store_true',help='Test the offline viewer and save a sample GLB and contact sheet.')
    parser.add_argument('--viewer-only',action='store_true',help='Repack the app using the previously generated geometry.')
    args=parser.parse_args()
    if not args.viewer_only:
        if args.archive or not (cache/'sculpt.npz').exists():extract(args.archive)
        run(sys.executable,'tools/make.py','hair','horns','final')
    run('node','tools/skin.cjs')
    run(sys.executable,'tools/pack.py')
    if os.getenv('ICT_MODEL'):
        run(sys.executable,'wardrobe/prepare.py')
    run('node','wardrobe/swatches.cjs')
    run(sys.executable,'wardrobe/pack.py')
    if args.test:
        run('node','tests/check.cjs')
        run('node','tests/wardrobe-check.cjs')
if __name__=='__main__':build()
