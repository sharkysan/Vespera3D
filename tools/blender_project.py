"""Create a Blender wardrobe from the glTF examples. Run inside Blender 4.3+."""
import bpy
from pathlib import Path
from mathutils import Vector
from math import radians

ROOT=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='Vespera Atelier 2.0'
scene['Bust size']=50.0
scene.id_properties_ui('Bust size').update(min=0.0,max=100.0,soft_min=0.0,soft_max=100.0,default=50.0,description='Shared fit for all tops. 50 is the default.')
def size_driver(key,expression,zipper=None):
    key.slider_min=-1;key.slider_max=1
    driver=key.driver_add('value').driver
    var=driver.variables.new();var.name='size';var.type='SINGLE_PROP'
    var.targets[0].id_type='SCENE';var.targets[0].id=scene
    var.targets[0].data_path='["Bust size"]'
    if zipper:
        var=driver.variables.new();var.name='opening';var.type='SINGLE_PROP'
        var.targets[0].id_type='KEY';var.targets[0].id=zipper
        var.targets[0].data_path='key_blocks["Zip down"].value'
    driver.expression=expression
categories=['01   Body and hair','02   Headpieces','03   Tops and arms','04   Bottoms','05   Boots','06   Wings','07   Cape','08   Skeleton']
collections=[]
for title in categories:
    layer=bpy.data.collections.new(title)
    scene.collection.children.link(layer)
    collections.append(layer)
master=None
surfaces={}
rig=None
scene.render.fps=24
for kit,file in enumerate(['Vespera','Nightfall','Solara','Midnight']):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'models'/(file+'.glb')),merge_vertices=False)
    imported=next(o for o in bpy.context.selected_objects if o.type=='ARMATURE')
    objects=[o for o in bpy.context.scene.objects if o.parent==imported and o.type=='MESH']
    assert len(objects)==7+2*(kit==0)
    if kit==0:
        rig=imported
        for col in list(rig.users_collection):col.objects.unlink(rig)
        collections[7].objects.link(rig)
        rig.show_in_front=True
        rig.data.display_type='STICK'
        rig.animation_data.action.name='Breeze • simulated loop'
        rig.animation_data.action.use_fake_user=True
        rig.animation_data.action=None
        scene.frame_set(0)
        for b in rig.pose.bones:
            b.matrix_basis.identity()
        for label,prefixes in [('Body',()),('Fingers',('Pinky','Ring','Middle','Index','Thumb')),('Hair',('Lock.',)),('Skirt',('Pleat.',)),('Cape',('Mantle.',))]:
            layer=rig.data.collections.new(label)
            for b in rig.data.bones:
                if (prefixes and b.name.startswith(prefixes)) or (not prefixes and not b.name.startswith(('Pinky','Ring','Middle','Index','Thumb','Lock.','Pleat.','Mantle.'))):
                    layer.assign(b)
        for b in rig.pose.bones:
            b.location=(0,0,0);b.rotation_quaternion=(1,0,0,0);b.scale=(1,1,1)
            b.custom_shape=None
        rig.hide_render=True
        rig.hide_set(True)
    else:
        assert set(imported.data.bones.keys())==set(rig.data.bones.keys())
    for obj in objects:
        name=obj.name.split('.')[0]
        slot=next(i for i,keywords in enumerate([
         ['Face','Hair','Torso'],['Ram horns','Cat ears and mask','Sun diadem'],
         ['Bronze armour','Nightfall jacket','Sun breastplate'],
         ['Scale belt','Nightfall trousers','Pleated skirt'],
         ['Armoured boots','Black boots','Crimson boots'],['Wings'],['Cape']]) if name in keywords)
        if (kit and not slot) or (kit==3 and slot!=2):
            bpy.data.objects.remove(obj,do_unlink=True)
            continue
        if kit==3:
            jacket=bpy.data.objects['Nightfall jacket']
            a,b=jacket.data,obj.data
            if len(a.vertices)==len(b.vertices):
                # Use a corrective shape so the same size control fits the open jacket.
                key=jacket.shape_key_add(name='Zip down',from_mix=False)
                key.value=0
                fit_closed=a.shape_keys.key_blocks['Bust size']
                fit_open=b.shape_keys.key_blocks['Bust size']
                adjust=jacket.shape_key_add(name='Collar correction',from_mix=False)
                for i,v in enumerate(b.vertices):
                    key.data[i].co=v.co
                    adjust.data[i].co=fit_open.data[i].co-v.co+2*a.vertices[i].co-fit_closed.data[i].co
                size_driver(adjust,'((size-50)/50)*opening',a.shape_keys)
                bpy.data.objects.remove(obj,do_unlink=True)
                continue
            obj.name='Nightfall jacket · open'
        # Each outfit's skin shares the same bone names, bind matrices and origin.
        obj.parent=rig
        obj.modifiers['Armature'].object=rig
        if slot==2 or name=="Torso":
            size_driver(obj.data.shape_keys.key_blocks['Bust size'],'(size-50)/50')
        for i,m in enumerate(list(obj.data.materials)):
            key=m.name.split('.')[0]
            if key not in surfaces:
                surfaces[key]=m
                m.name=key
                for node in m.node_tree.nodes:
                    if node.type=='TEX_IMAGE':
                        if master is None:
                            master=node.image
                            master.name='Vespera Wardrobe Atlas'
                            if not master.packed_file:master.pack()
                        node.image=master
                        m.node_tree.nodes.active=node
            obj.data.materials[i]=surfaces[key]
        obj.data.name=obj.name
        for col in list(obj.users_collection):col.objects.unlink(obj)
        collections[slot].objects.link(obj)
        obj.hide_set(kit>0 or slot==6)
        obj.hide_render=kit>0 or slot==6
    if imported!=rig:bpy.data.objects.remove(imported,do_unlink=True)
# A Blender action holds the physically simulated loop and can be unlinked
# in the Action Editor to give the artist complete control of the rig.
rig.animation_data.action=bpy.data.actions['Breeze • simulated loop']
scene.frame_start=0;scene.frame_end=191
scene.frame_set(0)
for obj in list(scene.objects):
    if obj.name.startswith('Icosphere') and obj.parent is None:bpy.data.objects.remove(obj,do_unlink=True)
assert len(rig.data.bones)==158
assert all(o.parent==rig and o.modifiers['Armature'].object==rig for o in scene.objects if o.type=='MESH')
assert len([o for o in scene.objects if o.type=='MESH'])==17
for col in list(bpy.data.collections):
    if not col.objects and not col.children:bpy.data.collections.remove(col)
bpy.ops.outliner.orphans_purge(do_recursive=True)
studio=bpy.data.collections.new('09   Photo studio')
scene.collection.children.link(studio)
def look_at(obj,tgt=(0,0,.92)):
    obj.rotation_euler=(Vector(tgt)-obj.location).to_track_quat('-Z','Y').to_euler()
c=bpy.data.cameras.new('Portrait');camera=bpy.data.objects.new('Portrait',c)
studio.objects.link(camera)
camera.location=(0,-5,1.08);look_at(camera,(0,0,.887));c.type='ORTHO';c.ortho_scale=2.02;scene.camera=camera
camera.hide_set(True)
for name,loc,power,size,color in [('Key',(-2.1,-3.4,3.1),230,3.5,(1,.9,.8)),('Fill',(2.5,-2,1.7),130,3,(.7,.84,1)),('Rim',(1,1,2.9),190,1.8,(1,.76,.53))]:
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);studio.objects.link(o);o.location=loc;look_at(o);o.hide_set(True)
scene.world=bpy.data.worlds.new('Midnight')
scene.world.color=(.085,.104,.15)
scene.view_settings.view_transform='Standard'
scene.render.engine='CYCLES';scene.cycles.samples=36;scene.cycles.use_denoising=False
scene.render.resolution_x=1080;scene.render.resolution_y=1440;scene.render.resolution_percentage=100
scene.render.filepath='//Vespera.png'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        s=area.spaces.active
        s.region_3d.view_distance=2.53
        s.region_3d.view_location=(0,0,.9)
        s.region_3d.view_rotation=(.70710678,.70710678,0,0)
        s.region_3d.view_perspective='ORTHO'
        s.overlay.show_overlays=False
        s.shading.type='SOLID';s.shading.color_type='TEXTURE';s.shading.light='STUDIO'
    if area.type=='OUTLINER':
        area.spaces.active.show_restrict_column_render=True
        area.spaces.active.show_restrict_column_hide=True
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=bpy.data.objects['Face']
readme=bpy.data.texts.new('Start here')
readme.write('''VESPERA  |  Modular wardrobe

Select one item in each numbered wardrobe collection with the eye icon. Match the camera icon for final renders.
Keep Face, Torso and Hair visible in the first collection. Headpieces and wings are optional.
Set Scene Properties > Custom Properties > Bust size from 0 to 100 for all three outfits. Default 50.
Select Face and use Object Data Properties > Shape Keys for Smile, Smirk, Focus, Concern or Surprise.
Use values from 0 to 1. Set all five to 0 for a neutral portrait.
Select Nightfall jacket, then Object Data Properties > Shape Keys > Zip down to open the neckline.
The browser viewer animates the slider along its track. Here the shape key blends between the endpoints.
Use Numpad 0 for the camera and F12 to render.

Press Space to play the 8-second Breeze action. It includes the simulated locks, skirt and cape.
The cape is optional and starts hidden. Enable its eye and camera icons in collection 07.
To make a new pose, show Vespera Rig in collection 08 and select it. In the Action Editor,
unlink Breeze with the X. Enter Pose Mode, select all bones and use Alt-G and Alt-R to clear.
Finger, hair, skirt and cape controls have separate bone collections. The texture is packed.
Head geometry adapted from Dan Ulrich, Blender Studio Human Base Meshes v1.4.1, CC0, via Headmap.
''')
print('SHAPES',[(o.name,len(o.data.vertices)) for o in scene.objects if o.type=='MESH'])
jacket=bpy.data.objects['Nightfall jacket']
zkey=jacket.data.shape_keys.key_blocks['Zip down']
for size in (0,100,50):
    scene['Bust size']=float(size)
    zkey.value=1 if size!=50 else 0
    scene.update_tag()
    bpy.context.view_layer.update()
    for top in list(collections[2].objects)+[bpy.data.objects['Torso']]:
        assert abs(top.data.shape_keys.key_blocks['Bust size'].value-(size-50)/50)<1.e-5
    assert abs(jacket.data.shape_keys.key_blocks['Collar correction'].value-(size-50)/50)<1.e-5
print('Shared bust and zipper drivers verified')
assert any(i.packed_file for i in bpy.data.images)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models'/'Vespera.blend'),compress=True)
