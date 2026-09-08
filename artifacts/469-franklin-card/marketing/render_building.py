import bpy
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent;A=R.parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(A/'469-franklin.glb'))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.use_denoising=True;s.render.resolution_x=640;s.render.resolution_y=640;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[1].default_value=.5
for loc,power,size in [((2,-12,20),3000,14),((-14,-3,12),2000,10),((8,10,15),2200,8)]:
 d=bpy.data.lights.new('Softbox','AREA');d.energy=power;d.shape='DISK';d.size=size;o=bpy.data.objects.new('Softbox',d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,3))-o.location).to_track_quat('-Z','Y').to_euler()
d=bpy.data.cameras.new('Camera');d.type='ORTHO';o=bpy.data.objects.new('Camera',d);s.collection.objects.link(o);s.camera=o
for name,loc,target,scale in [('building',(22,-32,22),(1,0,2),31),('column',(-8,-15,6),(-3.25,-8.8,1.6),5.1),('courtyard',(20,22,18),(1,5,2),23)]:
 o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.ortho_scale=scale;s.render.filepath=str(R/(name+'.png'));bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(R/'building-shots.blend'))
