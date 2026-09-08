import bpy
from mathutils import Vector
from pathlib import Path
s=bpy.context.scene
p=lambda v:Vector((-v[0],-v[2],v[1]))
d=bpy.data.lights.new('Entrance daylight','AREA');d.energy=500;d.shape='DISK';d.size=4;o=bpy.data.objects.new('Entrance daylight',d);s.collection.objects.link(o);o.location=p((2,5,-8));o.rotation_euler=(p((0,1.5,-3.5))-o.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects['Camera | Entrance'];cam.data.lens=24;cam.animation_data_clear();cam.rotation_mode='QUATERNION'
for f in range(1,61):
 u=(f-1)/59;u=u*u*(3-2*u);cam.location=p(Vector((-.48,1.2,-8.5)).lerp(Vector((-.5,1.64,.3)),u));target=p(Vector((-.45,1.4,-3.5)).lerp(Vector((.15,1.95,3.1)),u));cam.rotation_quaternion=(target-cam.location).to_track_quat('-Z','Y');cam.keyframe_insert('location',frame=f);cam.keyframe_insert('rotation_quaternion',frame=f)
s.frame_set(393);s.camera=bpy.data.objects['Camera | Studio'];bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
s.frame_start=1;s.frame_end=60;s.cycles.samples=24;s.render.filepath='/tmp/franklin-blender-final/'
bpy.ops.render.render(animation=True)
