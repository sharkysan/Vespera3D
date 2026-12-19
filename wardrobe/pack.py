"""Repack the static app without retrieving external assets."""
from pathlib import Path
import base64,sys,html
w=Path(__file__).resolve().parent
dist=w.parent/'dist'
def load(name):return (w/name).read_text()
def data(name):return base64.b64encode((w/'assets'/name).read_bytes()).decode('ascii')
js=load('viewer.js').replace('{{rig}}',load('assets/studio.json')).replace('{{classic}}',data('classic.gz')).replace('{{mesh}}',data('studio.gz'))
for a in (w/'assets').glob('*'):
 if a.suffix in ['.jpeg','.png']:js=js.replace('{{'+a.name+'}}',data(a.name))
scripts=[load(k+'.js') for k in ('colors','humanoit','articulation','sienna','elise','runway','sleek','multiview','motion','expressions','salon','render','scene','export','style-controls')]
scripts.extend([load('three.min.js')+load('gpu.js'),js])
s=load('index.html').replace('{{style}}',load('style.css')).replace('{{scripts}}','\n'.join('<script>'+j+'</script>' for j in scripts))
extra='window.vesperaJaw="'+data('jaw.gz')+'";window.vesperaMultiview="'+data('multiview.gz')+'";window.vesperaVisibility="'+data('visibility.gz')+'";'
extra+='window.eliseLight="'+data('elise-ao.gz')+'";window.vesperaSheets=["'+data('elise-views.jpeg')+'","'+data('elise-look.jpeg')+'"];'
(dist/'sculpt-44.js').write_text(extra)
tag='<script src="./sculpt-44.js"></script>'
s=s.replace('<script>',tag+'<script>',1)
assert '{{mesh}}' not in s and len(s)<24*1024**2
# Keep the static distribution below per-file upload limits. The standalone
# option below still embeds the entire compressed mesh for local use.
mesh="'"+data('studio.gz')+"'"
assert s.count(mesh)==1
external='<script src="./studio-mesh.js"></script>'
hosted=s.replace(mesh,'window.vesperaMesh').replace(tag,external+tag,1)
(dist/'studio-mesh.js').write_text('window.vesperaMesh='+mesh+';')
(dist/'index.html').write_text(hosted)
print(len(hosted),'bytes')
if '--offline' in sys.argv:
 s=s.replace(tag,'<script>'+extra+'</script>')
 p=html.escape((dist/'portrait.html').read_text(),quote=False)
 block='<template id="offlinePortrait"><textarea>'+p+'</textarea></template>'
 Path(sys.argv[sys.argv.index('--offline')+1]).write_text(s.replace('</main>','</main>'+block))
