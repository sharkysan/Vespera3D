"""Extract the CC0 multiresolution surface. Called from Blender, see build.py."""
import bpy, numpy as np, sys
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'cache'
out.mkdir(exist_ok=True)
o=bpy.data.objects['GEO-body_female_realistic']
mod=o.modifiers[0]
print("SUBDIV",mod.levels,mod.total_levels)
# Isolate the production sculpt before evaluating its multiresolution modifier.
scene=bpy.data.scenes.new('Study')
scene.collection.objects.link(o)
bpy.context.window.scene=scene
eyes=[]
for ch in sorted(o.children,key=lambda q:q.name):
 if ch.type=='MESH':
  pos=o.matrix_world.inverted()@ch.matrix_world
  print('EYE',list(pos.translation),list(ch.location))
  eyes.append(list(pos.translation))
for level in [min(2,mod.total_levels)]:
 mod.levels=level
 o.hide_set(False)
 bpy.context.view_layer.update()
 obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
 m=obj.to_mesh()
 m.calc_loop_triangles()
 f=np.empty(len(m.loop_triangles)*3,np.int32)
 m.loop_triangles.foreach_get("vertices",f)
 p=np.empty(len(m.vertices)*3,np.float32)
 m.vertices.foreach_get("co",p)
 def align(a):return np.round(np.asarray(a).reshape(-1,3)[:,[0,2,1]]*[1000,1000,-1000],4)
 v=align(p)
 print('mesh',len(v),v.min(0),v.max(0),align(eyes))
 np.savez_compressed(out/'sculpt.npz',p=v,f=f.reshape(-1,3),eyes=align(eyes))
