"""Import a dressed GLB, expose the shape keys, save a packed Blender study."""
import bpy, sys, math, json
from pathlib import Path
from mathutils import Vector
source,destination=[str(Path(s).resolve()) for s in sys.argv[sys.argv.index('--')+1:]]
with open(source,'rb') as model:
 model.seek(12)
 length=int.from_bytes(model.read(4),'little')
 assert model.read(4)==b'JSON'
 scene_info=json.loads(model.read(length))['scenes'][0]['extras']
face=scene_info['face']
version='4.8' if face=='Elise' else '4.6'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
scene=bpy.context.scene
head=next(ob for ob in scene.objects if ob.type=='MESH' and ob.data.shape_keys and 'jawOpen' in ob.data.shape_keys.key_blocks)
assert len(bpy.data.actions)>0
keys=head.data.shape_keys
for act in bpy.data.actions:act.use_fake_user=True
keys.animation_data_clear()
for k in keys.key_blocks:k.value=0
head.name=face+' | Face'
head.active_shape_key_index=keys.key_blocks.find('jawOpen')
for arm in scene.objects:
 if arm.type=='ARMATURE':
  arm.show_in_front=False
  arm.data.display_type='STICK'
  arm.hide_set(True)
scene.frame_start=1
scene.frame_end=192
scene.render.fps=24
scene.frame_set(1)
bpy.context.view_layer.update()
b=bpy.context.evaluated_depsgraph_get()
bounds=[head.matrix_world@Vector(p) for p in head.evaluated_get(b).bound_box]
centre=sum(bounds,Vector())/8
height=max(p.z for p in bounds)-min(p.z for p in bounds)
assert .12<height<.5
def point(o,pos,target):
 o.location=pos
 o.rotation_euler=(target-pos).to_track_quat('-Z','Y').to_euler()
def add(kind,name):
 kind.name=name
 o=bpy.data.objects.new(name,kind)
 scene.collection.objects.link(o)
 return o
for theta in (0,35,90):
 a=math.radians(theta)
 cam=add(bpy.data.cameras.new('Study'),'Portrait | '+str(theta)+' deg')
 target=centre+Vector((0,-.011,-.057))
 point(cam,target+Vector((math.sin(a),-math.cos(a),.01))*1.19,target)
 cam.data.lens=90
 if theta==0:scene.camera=cam
for name,loc,w,power,tint in [('Key',(-.79,-1.1,.61),1.22,24,(1,.91,.83)),('Fill',(.92,-.65,.14),1.15,14,(.79,.87,1)),('Rim',(.58,.6,.48),.59,31,(1,.85,.72))]:
 light=add(bpy.data.lights.new(name,'AREA'),name)
 point(light,centre+Vector(loc),centre)
 light.data.energy=power
 light.data.color=tint
 light.data.shape='DISK'
 light.data.size=w
scene.world=bpy.data.worlds.new('Warm grey')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.29,.25,.23,1)
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.render.resolution_x=960
scene.render.resolution_y=1200
scene.render.resolution_percentage=100
for sel in bpy.context.selected_objects:sel.select_set(False)
head.select_set(True)
bpy.context.view_layer.objects.active=head
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active
   space.overlay.show_overlays=False
   space.shading.type='SOLID'
   space.shading.color_type='TEXTURE'
   space.region_3d.view_perspective='CAMERA'
  elif area.type=='PROPERTIES':area.spaces.active.context='DATA'
doc=bpy.data.texts.new('Vespera • Guide')
doc.write(f'{face} {version}\n\nChoose {face} | Face, then Mesh Data > Shape Keys. Combine Smile and jawOpen. Blink can be mixed independently.\nThe face keys are free to edit. The original expression action is retained in the file. Body motion plays over eight seconds.\nUse the Portrait cameras for 0, 35 or 90 degrees. The WebGL skin and eye lighting belong to the browser edition.\n\n')
for name in ['ANYONE3D-LICENSE.txt','HUMANOIT-LICENSE.txt','ICT-LICENSE.txt']:
 doc.write((Path('wardrobe/assets')/name).read_text()+'\n')
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=destination,compress=True)
bpy.ops.wm.open_mainfile(filepath=destination)
head=bpy.data.objects[face+' | Face']
keys=head.data.shape_keys.key_blocks
assert {'jawOpen','Smile','Blink','Surprise'}.issubset(set(keys.keys()))
assert all(im.packed_file for im in bpy.data.images if im.source=='FILE' and im.users)
jaw=keys['jawOpen']
i=max(range(len(jaw.data)),key=lambda j:(jaw.data[j].co-keys[0].data[j].co).length)
def evaluate():
 bpy.context.view_layer.update()
 return head.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices[i].co.copy()
p=evaluate()
jaw.value=1
delta=(evaluate()-p).length
print('Reopened',list(keys.keys()),'jaw travel',round(delta*1000,2),'mm',len(bpy.data.actions),'actions')
assert delta>.002
