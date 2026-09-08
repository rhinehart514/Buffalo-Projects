"""Blender-owned reconstruction, materials, lighting and camera animation.
Run: Blender --background --python build_scene.py
"""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent.parent
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'469-franklin-interior.glb'))
scene=bpy.context.scene
# glTF Y-up becomes Blender Z-up; mirror X to match the photographed approach.
root=next(o for o in scene.objects if o.parent is None)
root.scale.x=-1
root.name='469 Franklin | photo reconstruction'
root['accuracy']='Appearance reconstructed from photographs; dimensions and unseen connections unmeasured.'
root['references']='18 AirDrop originals IMG_9303–9321 plus IMG_9309 viewed in self iMessage.'
root['presentation']='Cleared of loose bags, boxes, cables and temporary storage. Pixelated render.'
# All geometry is editable. Material work happens in Blender, not a web renderer.
for mat in bpy.data.materials:
 if not mat.use_nodes: continue
 bs=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
 if bs:
  bs.inputs['Roughness'].default_value=.72
  bs.inputs['Emission Strength'].default_value=0
 for node in mat.node_tree.nodes:
  if node.type=='TEX_IMAGE': node.interpolation='Closest'
# Replace stretched floor texture with dimensioned, procedural timber boards.
def wood_material():
 mat=bpy.data.materials.new('Floor | walnut planks · 140mm');mat.use_nodes=True
 n=mat.node_tree.nodes;l=mat.node_tree.links;n.clear()
 out=n.new('ShaderNodeOutputMaterial');bs=n.new('ShaderNodeBsdfPrincipled');bs.inputs['Roughness'].default_value=.52;l.new(bs.outputs['BSDF'],out.inputs['Surface'])
 coord=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(7.14,1.4,1);l.new(coord.outputs['Object'],mapping.inputs[0])
 brick=n.new('ShaderNodeTexBrick');brick.offset=.5;brick.offset_frequency=2;brick.inputs['Scale'].default_value=1;brick.inputs['Mortar Size'].default_value=.008;brick.inputs['Brick Width'].default_value=1;brick.inputs['Row Height'].default_value=1;brick.inputs['Color1'].default_value=(.12,.064,.026,1);brick.inputs['Color2'].default_value=(.26,.14,.057,1);brick.inputs['Mortar'].default_value=(.025,.015,.008,1);l.new(mapping.outputs['Vector'],brick.inputs['Vector']);l.new(brick.outputs['Color'],bs.inputs['Base Color'])
 noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=95;noise.inputs['Detail'].default_value=2;l.new(mapping.outputs['Vector'],noise.inputs['Vector']);bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.13;bump.inputs['Distance'].default_value=.025;l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],bs.inputs['Normal']);return mat
wood=wood_material()
for obj in scene.objects:
 if obj.type=='MESH':
  if 'Wood plank floor' in obj.name: obj.data.materials.clear();obj.data.materials.append(wood)
  if any(s in obj.name for s in ['architrave','lintel','stile','rail','fascia','newel','Table','cabinet']):
   bevel=obj.modifiers.new('Light-catching edges','BEVEL');bevel.width=.008;bevel.segments=1
# Remove an inferred hall picture placed in the door opening.
for obj in list(scene.objects):
 if obj.parent and obj.parent.name.startswith('Entrance hall') and any(t in obj.name for t in ['Framed print','Picture frame','Print line']):bpy.data.objects.remove(obj,do_unlink=True)
# Remove coincident doorway shells at shared room boundaries.
for obj in list(scene.objects):
 if not obj.parent: continue
 parent=obj.parent.name
 boundary = (parent.startswith('Entrance hall') and abs(obj.location.y+3.5)<.02) or (parent.startswith('Pale blue reading') and abs(obj.location.y-2.45)<.02) or (parent.startswith('Narrow blue-floored') and abs(abs(obj.location.y)-2)<.02)
 if boundary and any(token in obj.name for token in ['Wall beside','Wall above','Door architrave','Door lintel','Door crown']): bpy.data.objects.remove(obj,do_unlink=True)
for obj in scene.objects:
 if obj.parent and obj.parent.name.startswith('Burgundy library') and any(t in obj.name for t in ['Bookcase','Bookshelf','Bound book','Book spine']):obj.location.y=4.5-obj.location.y
# Ambient daylight with room-specific broad area sources.
world=bpy.data.worlds.new('Soft overcast daylight');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.6,.72,.78,1);world.node_tree.nodes['Background'].inputs[1].default_value=.25;scene.world=world
# Convert source coordinates to Blender, including the reference-orientation correction.
def pos(p):return Vector((-p[0],-p[2],p[1]))
def area(name,p,target,power,size,color):
 data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=color;o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=pos(p);o.rotation_euler=(pos(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
for name,p,target,power,size in [
 ('Hall daylight',[-.5,2.4,-3.2],[0,1,2],110,1.5),
 ('Sitting room window',[-2.45,2.4,6.5],[0,1,6.5],180,3),
 ('Reading room window',[-2.45,2.2,11.5],[0,1,11.5],150,3),
 ('Passage daylight',[-.55,2.35,16],[-.55,0,16],35,1),
 ('Studio window',[2.5,3.4,23.4],[-2,1,23],350,3.5),
 ('Studio bounce',[-1,4.9,22],[-1,0,22],120,4),
 ('Kitchen window',[8.5,2.2,7.15],[8,1,4],130,1.5),
 ('Library window',[8,2.2,14.2],[8,1,11],180,2.5),
 ('Hall ceiling',[0,3,0],[0,0,0],45,2),
 ('Sitting bounce',[-.5,3,6.5],[-.5,0,6.5],40,3),
 ('Reading bounce',[-.5,2.7,11.5],[-.5,0,11.5],35,3)]:area(name,p,target,power,size,(1,.9,.75))
shots=[
 ('Entrance',[-.48,1.64,-5.2],[-.5,1.64,.3],[-.45,1.55,2.8],[.15,1.95,3.1]),
 ('Sitting room',[-.5,1.62,4.2],[-.35,1.62,7.8],[-1.2,1.3,7.1],[-.7,1.4,9.1]),
 ('Kitchen',[8.5,1.62,3.4],[8.7,1.62,5.2],[7.7,1.2,6.7],[7.25,1.3,6.7]),
 ('Burgundy library',[8.8,1.62,11],[7.2,1.62,12.2],[8,1.25,13.5],[8,1.4,13.5]),
 ('Reading room',[-.45,1.62,9.65],[-.35,1.62,12.8],[-1.2,1.25,12],[.25,1.6,13.9]),
 ('Passage',[-.55,1.62,14.2],[-.55,1.62,17.8],[-.55,1.5,18.5],[-.55,1.7,21]),
 ('Studio',[-.55,1.62,18.4],[-.35,1.75,22.1],[-.5,2.45,25.8],[.1,3.45,25.7]),
 ('Studio window',[-.35,1.75,22.1],[-1.5,1.8,22.5],[.1,3.45,25.7],[2.6,3.3,23.6])]
scene.render.fps=12;scene.frame_start=1;scene.frame_end=480
for index,(name,start,end,look_start,look_end) in enumerate(shots):
 data=bpy.data.cameras.new(name);data.lens=27;data.clip_start=.035;data.clip_end=100
 cam=bpy.data.objects.new('Camera | '+name,data);scene.collection.objects.link(cam)
 cam.rotation_mode='QUATERNION'
 previous=None
 for offset in range(60):
  u=offset/59; u=u*u*(3-2*u)
  p=Vector(start).lerp(Vector(end),u);t=Vector(look_start).lerp(Vector(look_end),u)
  cam.location=pos(p);q=(pos(t)-cam.location).to_track_quat('-Z','Y')
  if previous and q.dot(previous)<0:q.negate()
  cam.rotation_quaternion=q;previous=q.copy()
  cam.keyframe_insert('location',frame=index*60+offset+1);cam.keyframe_insert('rotation_quaternion',frame=index*60+offset+1)
 marker=scene.timeline_markers.new(name,frame=index*60+1);marker.camera=cam
 if index==0:scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
scene.render.resolution_x=480;scene.render.resolution_y=270;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
scene.render.filepath=str(ROOT/'blender'/'frames')+'/'
# Private source photographs are packed into the native project for modelling reference.
refs=bpy.data.collections.new('REFERENCE PHOTOS | excluded from renders');scene.collection.children.link(refs)
for i,path in enumerate(sorted(Path('/Users/jacobrhinehart/Desktop/469/interior-references-2026-09-07').glob('*.jpg'))):
 image=bpy.data.images.load(str(path));image.pack();o=bpy.data.objects.new(path.stem,None);o.empty_display_type='IMAGE';o.data=image;o.empty_display_size=3;o.location=(20+(i%6)*4,10+(i//6)*4,2);o.rotation_euler=(math.pi/2,0,0);o.hide_render=True;refs.objects.link(o)
notes=bpy.data.texts.new('READ ME — accuracy and rendering');notes.write('469 Franklin. Blender master with editable geometry, materials, lighting, 8 camera shots and 18 packed reference photos.\nPixel style: render 480×270, upscale to 1920×1080 with nearest-neighbour.\nPhoto matching is visual, not a measured survey. Room offsets and missing connections remain estimates. Kitchen and burgundy library are separate camera shots.\nLoose clutter intentionally omitted. Private reference photos are packed in this file; do not publish it without reviewing them.\n')
scene.frame_set(33)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'469-franklin.blend'))
for frame in [33,93,153,213,273,333,393,453]:
 scene.frame_set(frame);scene.render.filepath=str(ROOT/'blender'/f'preview-{frame}.png');bpy.ops.render.render(write_still=True)
