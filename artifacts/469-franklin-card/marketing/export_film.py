import bpy
from pathlib import Path
s=bpy.context.scene
s.frame_start=1;s.frame_end=912
s.render.image_settings.file_format='FFMPEG';s.render.ffmpeg.format='MPEG4';s.render.ffmpeg.codec='H264';s.render.ffmpeg.constant_rate_factor='HIGH';s.render.ffmpeg.ffmpeg_preset='GOOD';s.render.ffmpeg.audio_codec='AAC';s.render.ffmpeg.audio_bitrate=192
for st in s.sequence_editor.strips:
 if st.type=='SOUND':st.volume=1.8
s.render.filepath=str(Path(__file__).resolve().parent/'spaces-launch.mp4')
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
bpy.ops.render.render(animation=True)
