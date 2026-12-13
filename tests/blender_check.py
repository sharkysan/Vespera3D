"""Run with blender -b models/Vespera.blend --python-exit-code 1 -P tests/blender_check.py."""
import bpy
from mathutils import Vector
s=bpy.context.scene
rig=bpy.data.objects['Vespera Rig']
assert len(rig.data.bones)==158
print('ACTION',rig.animation_data.action.name,rig.animation_data.action.frame_range)
assert len([o for o in s.objects if o.type=='MESH'])==17
assert any(i.packed_file for i in bpy.data.images)
for o in s.objects:
    if o.type=='MESH':
        assert o.parent==rig and o.modifiers['Armature'].object==rig
        o.hide_set(False)
face=bpy.data.objects['Face']
keys=face.data.shape_keys.key_blocks
for name in ('Smile','Smirk','Focus','Concern','Surprise'):
    key=keys[name]
    assert max((k.co-v.co).length for k,v in zip(key.data,keys[0].data))>.003
    key.value=1.
    bpy.context.view_layer.update()
    assert key.value==1.
    key.value=0.
assert len([m for m in bpy.data.materials if m.name.startswith('Vespera ·')])>=8
assert len(bpy.data.objects['Bronze armour'].data.materials)>=4
print('Verified material slots and five face shape keys.')
z=bpy.data.objects['Nightfall jacket'].data.shape_keys.key_blocks['Zip down']
for opening in (1,0.5,0):
    z.value=opening
    for size in (0,83,100,50):
        s['Bust size']=float(size)
        s.update_tag()
        bpy.context.view_layer.update()
        for o in list(bpy.data.collections['03   Tops and arms'].objects)+[bpy.data.objects['Torso']]:
            assert abs(o.data.shape_keys.key_blocks['Bust size'].value-(size-50)/50)<.0001
        assert abs(bpy.data.objects['Nightfall jacket'].data.shape_keys.key_blocks['Collar correction'].value-opening*(size-50)/50)<.0001
def sample(frame):
    s.frame_set(frame);g=bpy.context.evaluated_depsgraph_get()
    out={}
    for obj in [o for o in s.objects if o.type=='MESH']:
        o=obj.evaluated_get(g)
        out[o.name]=[o.matrix_world@o.data.vertices[k].co for k in range(0,len(o.data.vertices),101)]
    return out
start,mid,end=map(sample,[0,47,192])
for k in start:
    displacement=lambda points:max((a-b).length for a,b in zip(start[k],points[k]))
    print(k,round(displacement(mid),5),'metres', 'loop',round(displacement(end),5))
    if k in ('Hair','Face','Cape','Pleated skirt','Torso','Nightfall jacket'):assert displacement(mid)>.001
    assert displacement(end)<.0001
print('Verified armature, 17 meshes, shape drivers and animation closure.')
