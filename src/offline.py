"""Package the viewer in a single HTML document without external resources."""
from pathlib import Path
from base64 import b64encode
import sys,zlib,gzip,re
dist=Path(__file__).resolve().parent/'viewer'
src=(dist/'index.html').read_text()
src=src.replace('<link rel="stylesheet" href="style.css">','<style>\n'+(dist/'style.css').read_text()+'\n</style>')
for script in ('motion','expressions','render','theatre','export','three','viewer'):
    code=(dist/(script+'.js')).read_text()
    if script=='viewer':
        for image in ['atelier','visage','profile','night','solar','brocade']:
            code=code.replace("'"+image+".jpg'","'data:image/jpeg;base64,"+b64encode((dist/(image+'.jpg')).read_bytes()).decode()+"'")
        code=code.replace("""fetch('vespera.bin').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})""","""embeddedMesh()""")
        code=code.replace("await fetch('rig.json').then(r=>r.json())",(dist/'rig.json').read_text())
        code=code.replace("'micro.png'","'data:image/png;base64,"+b64encode((dist/'micro.png').read_bytes()).decode()+"'")
        # Delta encoding puts adjacent, similar vertices next to one another.
        import numpy as np,struct
        raw=(dist/'vespera.bin').read_bytes()
        n,t=struct.unpack_from('<II',raw)
        vs=np.frombuffer(raw,dtype='<i2',count=n*12,offset=8).reshape(n,12)
        fs=np.frombuffer(raw,dtype='<u4',offset=8+24*n)
        linear=raw[:8]+np.diff(vs,axis=0,prepend=np.zeros_like(vs[:1])).T.tobytes()+np.diff(fs,prepend=np.zeros_like(fs[:1])).tobytes()
        packed=gzip.compress(linear,compresslevel=9,mtime=0)
        code+="""
async function embeddedMesh(){
  const bytes=Uint8Array.from(atob('"""+b64encode(packed).decode()+"""'),c=>c.charCodeAt(0));
  const binary=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [n,t]=new Uint32Array(binary,0,2);
  const src=new Int16Array(binary,8,12*n).slice(),dest=new Int16Array(binary,8,12*n);
  for(let j=0;j<12;j++){
    let v=0;
    for(let i=0;i<n;i++)dest[i*12+j]=v+=src[j*n+i];
  }
  const tris=new Uint32Array(binary,8+24*n);
  for(let i=1;i<tris.length;i++)tris[i]+=tris[i-1];
  return binary;
}
"""
    assert '</script' not in code
    src=src.replace('<script src="'+script+'.js"></script>','<script>\n'+code+'\n</script>')
assert "fetch('vespera" not in src and not re.search('(?:src|href)="(?:https?:|/)',src)
Path(sys.argv[1]).write_text(src)
