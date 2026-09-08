import bpy, math
from pathlib import Path
R=Path(__file__).resolve().parent;A=R.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.sequence_editor_create();seq=s.sequence_editor.strips
s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100;s.render.fps=24;s.frame_start=1;s.frame_end=912
s.view_settings.view_transform='Standard';s.view_settings.look='None';s.sequencer_colorspace_settings.name='sRGB'
font=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Arial.ttf')
F=lambda t:round(t*24)+1
bg=seq.new_effect('Warm white canvas','COLOR',channel=1,frame_start=1,frame_end=913);bg.color=(.955,.95,.925)
def fade(st,start,end,seconds=.3):
 for frame,value in [(F(start),0),(F(start+seconds),1),(F(end-seconds),1),(F(end)-1,1 if end==38 else 0)]:st.blend_alpha=value;st.keyframe_insert('blend_alpha',frame=frame)
def text(name,copy,start,end,size,x,y,center=False,color=(.035,.043,.037,1),animate=True):
 st=seq.new_effect(name,'TEXT',channel=8+len([a for a in seq if a.type=='TEXT'])%40,frame_start=F(start),frame_end=F(end));st.text=copy;st.font=font;st.font_size=size;st.color=color;st.location=(x,y);st.anchor_x='CENTER' if center else 'LEFT';st.anchor_y='CENTER';st.alignment_x='CENTER' if center else 'LEFT';st.use_shadow=False;st.blend_type='ALPHA_OVER'
 if animate:fade(st,start,end)
 return st
def image(name,file,start,end,x=0,y=0,scale=1,zoom=.025,channel=3):
 st=seq.new_image(name,str(file),channel=channel,frame_start=F(start));st.frame_final_end=F(end);st.blend_type='ALPHA_OVER';st.transform.offset_x=x;st.transform.offset_y=y;st.transform.filter='NEAREST'
 for frame,k in [(F(start),scale),(F(end)-1,scale*(1+zoom))]:st.transform.scale_x=k;st.transform.scale_y=k;st.transform.keyframe_insert('scale_x',frame=frame);st.transform.keyframe_insert('scale_y',frame=frame)
 fade(st,start,end);return st
def movie(name,start,end,source,x=0,y=0,scale=1,channel=3):
 st=seq.new_movie(name,str(R/'interior-24.mp4'),channel=channel,frame_start=F(start)-round(source*24));st.frame_offset_start=round(source*24);st.frame_final_end=F(end);st.blend_type='ALPHA_OVER';st.transform.offset_x=x;st.transform.offset_y=y;st.transform.scale_x=st.transform.scale_y=scale;st.transform.filter='NEAREST';fade(st,start,end);return st
text('Company','Buffalo Projects',0,3.5,60,.5,.56,True)
text('Introducing','Introducing',.45,3.5,28,.5,.44,True)
text('Spaces title','SPACES',3.5,6.5,180,.5,.55,True)
text('Purpose','Places to build, together.',3.9,6.5,32,.5,.36,True)
image('The whole building',R/'building.png',6.5,11,465,15,1.46)
text('First location','OUR FIRST LOCATION',6.5,11,26,.07,.72)
text('Address','469\nFranklin.',6.7,11,92,.07,.53)
text('Neighborhood','Allentown · Buffalo, NY',7,11,28,.07,.29)
movie('Sisti studio today',11,16.5,30,395,0,.45)
text('Artist','ARTIST · GALLERIST',11,16.5,24,.07,.72)
text('Sisti','Tony Sisti’s\nstudio.',11.2,16.5,76,.07,.55)
text('Sisti history','He made 469 Franklin his\nstudio and apartments.',11.4,16.5,28,.07,.33)
image('Salvaged column',R/'column.png',16.5,22,390,0,1.25)
text('History marker','PRESERVED AT 469',16.5,22,24,.07,.72)
text('Stone history','A piece of\nBuffalo history.',16.7,22,68,.07,.55)
text('Bank connection','Column remnants from\nthe former M&T bank.',17,22,29,.07,.33)
movie('Into the studio',22,27,30,0,0,1)
text('Studio location','469 FRANKLIN',22.3,27,26,.065,.9,color=(1,1,1,1))
text('Studio invitation','Room for your project.',22.6,27,65,.065,.15,color=(1,1,1,1))
# A restrained three-panel sequence using the actual rooms, not invented product UI.
movie('Reading room panel',27,32,20,-624,35,.29,3)
movie('Studio panel',27,32,32,0,35,.29,4)
image('Courtyard panel',R/'courtyard.png',27,32,624,35,.67,channel=5)
text('Reading label','The reading room',27.25,32,26,.175,.28,True)
text('Studio label','The studio',27.4,32,26,.5,.28,True)
text('Courtyard label','The courtyard',27.55,32,26,.825,.28,True)
text('Closing brand','Buffalo Projects',32,38,32,.5,.78,True)
text('Closing spaces','SPACES',32.3,38,132,.5,.59,True)
text('Closing statement','Our first location.',32.65,38,34,.5,.42,True)
text('Closing address','469 Franklin · Buffalo',33,38,44,.5,.31,True)
if (R/'sound.wav').exists():seq.new_sound('Original soft tones',str(R/'sound.wav'),channel=60,frame_start=1)
notes=bpy.data.texts.new('Film notes and evidence');notes.write('Local marketing draft requested by Jacob: Buffalo Projects introduces its first SPACES location at 469 Franklin. No opening date, hours, booking availability or ownership claims.\nHistory: https://burchfieldpenney.org/art-and-artists/people/profile:anthony-j-sisti/ and https://buffaloah.com/a/mt/hs/index.html\nAll footage uses the 469 Franklin model from localhost:4690. 3D reconstruction is approximate. No OpenAI branding or affiliation.\n')
s.render.image_settings.file_format='PNG';s.render.filepath=str(R/'frames')+'/'
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':area.type='SEQUENCE_EDITOR';area.spaces.active.view_type='PREVIEW'
s.frame_set(180);bpy.ops.wm.save_as_mainfile(filepath=str(R/'spaces-launch.blend'))
for frame in [36,120,192,324,456,588,708,852]:
 s.frame_set(frame);s.render.filepath=str(R/f'preview-{frame}.png');bpy.ops.render.render(write_still=True)
