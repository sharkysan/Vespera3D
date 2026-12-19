import base64,subprocess
from pathlib import Path
root=Path(__file__).resolve().parent.parent
subprocess.run(['node','tools/bundle.cjs'],cwd=root,check=True)
def inline(f):return base64.b64encode((root/f).read_bytes()).decode()
def read(f):return (root/f).read_text()
js='\n'.join(read('src/'+f+'.js') for f in ['core','software','export','app'])
js=js.replace("FACE_BASE64",inline("cache/skin.jpg")).replace("MESH_BASE64",inline("cache/study.gz"))
out=read('src/index.html').replace('/*STYLE*/',read('src/style.css')).replace('/*THREE*/',read('cache/three.js')).replace('/*APP*/',js)
assert out.count('</script>')==2 and len(out)<24*1024*1024
(root/'dist').mkdir(exist_ok=True)
(root/'dist/portrait.html').write_text(out)
print('Offline viewer ready',len(out))
