import bpy
from pathlib import Path
scene=bpy.context.scene
scene.render.filepath='/tmp/franklin-blender-final/'
Path(scene.render.filepath).mkdir(exist_ok=True)
scene.cycles.samples=24
bpy.ops.render.render(animation=True)
