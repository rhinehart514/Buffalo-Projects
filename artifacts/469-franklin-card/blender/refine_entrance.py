import bpy, math, random
from mathutils import Vector
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
s=bpy.context.scene
col=bpy.data.collections.new('Entrance | photo 9303 details');s.collection.children.link(col)
def mat(name,color,rough=.8):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;return m
green=mat('Portal | muted sage',(.21,.29,.19));stone=mat('Portal | pale painted trim',(.57,.59,.51));iron=mat('Entrance | black iron',(.035,.045,.034));brick=mat('Entrance | brick',(.42,.13,.055));grout=mat('Entrance | lime mortar',(.59,.5,.39));glass=mat('Entrance | window',(.19,.28,.29),.3)
def p(v):return Vector((-v[0],-v[2],v[1]))
def box(name,loc,dim,m):
 v=[(x*dim[0]/2,y*dim[2]/2,z*dim[1]/2) for x,y,z in [(-1,-1,-1),(-1,-1,1),(-1,1,-1),(-1,1,1),(1,-1,-1),(1,-1,1),(1,1,-1),(1,1,1)]]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],[(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3),(0,2,3,1),(4,5,7,6)]);mesh.update();o=bpy.data.objects.new(name,mesh);o.location=p(loc);mesh.materials.append(m);col.objects.link(o);return o
def rod(name,a,b,r,m):
 a=p(a);b=p(b);length=(b-a).length;v=[(math.cos(i*math.tau/8)*r,math.sin(i*math.tau/8)*r,z) for z in [-length/2,length/2] for i in range(8)];faces=[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)];faces.extend([tuple(range(7,-1,-1)),tuple(range(8,16))]);mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);o.location=(a+b)/2;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();mesh.materials.append(m);col.objects.link(o)
# Brick surround with individual courses. Clear actual entrance aperture.
random.seed(469)
for row in range(43):
 for column in range(25):
  x=-3.1+column*.25+(row%2)*.125;y=.07+row*.12
  if -.99<x<.12 and y<2.48:continue
  box('Facade brick', (x,y,-3.64),(.238,.108,.16),brick)
for x in [-1.14,.24]:
 box('Fluted portal pilaster',(x,1.3,-3.79),(.22,2.6,.2),green)
 for i in range(6):rod('Pilaster flute',(x-.085+i*.034,.12,-3.91),(x-.085+i*.034,2.48,-3.91),.008,stone)
 box('Pilaster capital',(x,2.58,-3.79),(.3,.12,.26),green)
box('Portal entablature',(-.45,2.72,-3.8),(1.75,.24,.28),green)
for i in range(11):box('Portal dentil',(-1.2+i*.15,2.64,-3.96),(.075,.1,.055),green)
rod('Pediment left',(-1.4,2.86,-3.83),(-.45,3.18,-3.83),.065,green);rod('Pediment right',(-.45,3.18,-3.83),(.5,2.86,-3.83),.065,green)
rod('Pediment base',(-1.4,2.86,-3.83),(.5,2.86,-3.83),.065,green)
# Left-hand iron approach rail, matching the photograph.
for i in range(22):
 z=-6.5+i*.135;base=-.68+(i/21)*.58
 rod('Approach baluster',(-1.7,base,z),(-1.7,base+.88,z),.014,iron)
rod('Approach handrail',(-1.7,.2,-6.5),(-1.7,.82,-3.67),.032,iron)
# Five-lobed ivy leaves around the right-hand portal, leaving the entrance clear.
verts=[];faces=[]
for i in range(1300):
 x=random.uniform(.55,2.2);y=random.uniform(.15,5.3);z=-3.8-random.random()*.22;size=random.uniform(.035,.095)
 start=len(verts);verts.append(p((x,y,z)))
 for k in range(10):
  ang=k*math.tau/10;r=size*(1 if k%2==0 else .46);verts.append(p((x+math.cos(ang)*r,y+math.sin(ang)*r,z+random.uniform(-.015,.015))))
 for k in range(10):faces.append((start,start+1+k,start+1+(k+1)%10))
mesh=bpy.data.meshes.new('Ivy leaf mesh');mesh.from_pydata(verts,[],faces);mesh.update();ivy=bpy.data.objects.new('Ivy | individual lobed leaves',mesh);col.objects.link(ivy)
for color in [(.11,.2,.055),(.2,.29,.09),(.29,.37,.14)]:mesh.materials.append(mat('Ivy leaf',color))
for face in mesh.polygons:face.material_index=random.randrange(3)
# Give the first camera enough distance to show the door surround and steps.
cam=bpy.data.objects['Camera | Entrance'];cam.animation_data_clear();cam.rotation_mode='QUATERNION'
for f in range(1,61):
 u=(f-1)/59;u=u*u*(3-2*u);cam.location=p(Vector((-.48,1.45,-7)).lerp(Vector((-.5,1.64,.3)),u));target=p(Vector((-.45,1.6,-3.5)).lerp(Vector((.15,1.95,3.1)),u));cam.rotation_quaternion=(target-cam.location).to_track_quat('-Z','Y');cam.keyframe_insert('location',frame=f);cam.keyframe_insert('rotation_quaternion',frame=f)
s.frame_set(393);s.camera=bpy.data.objects['Camera | Studio'];bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'469-franklin.blend'))
s.frame_set(1);s.render.filepath=str(ROOT/'blender'/'entrance.png');bpy.ops.render.render(write_still=True)
