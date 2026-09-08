import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Photo-derived appearance; room dimensions and offsets are approximate metres.
export function createInterior() {
 const root=new THREE.Group();root.name='469 Franklin — furnished interior';
 let seed=469;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 function texture(kind){const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');
  if(kind==='wood'){
   x.fillStyle='#684733';x.fillRect(0,0,1024,1024);
   for(let row=0;row<16;row++){const y=row*64;x.fillStyle=`hsl(26 29% ${25+random()*14}%)`;x.fillRect(0,y,1024,62);
    for(let j=0;j<190;j++){x.strokeStyle=`rgba(${random()>.5?'210,163,111':'40,22,13'},${.03+random()*.12})`;x.beginPath();let yy=y+random()*61;x.moveTo(0,yy);x.bezierCurveTo(300,yy+random()*5,680,yy-5,1024,yy+2);x.stroke();}
    const seam=random()*1024;x.fillStyle='#33271f';x.fillRect(seam,y,2,62);
   }
  }else if(kind==='brick'){
   x.fillStyle='#afa08b';x.fillRect(0,0,1024,1024);
   for(let row=0;row<16;row++)for(let col=-1;col<5;col++){x.fillStyle=`hsl(${17+random()*10} ${30+random()*18}% ${30+random()*15}%)`;x.fillRect(col*256+(row%2)*128+3,row*64+3,249,57);}
   for(let i=0;i<55000;i++){x.fillStyle=random()>.5?'#ffffff0c':'#00000016';x.fillRect(random()*1024,random()*1024,random()*5,2);}
  }else{
   x.fillStyle='#d9d3c4';x.fillRect(0,0,1024,1024);for(let i=0;i<85000;i++){x.fillStyle=random()>.5?'#ffffff18':'#00000009';x.fillRect(random()*1024,random()*1024,2,2);}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;
 }
 const woodMap=texture('wood'),brickMap=texture('brick'),plaster=texture('plaster');
 const mat=(color,roughness=.75,extra={})=>new THREE.MeshStandardMaterial({color,roughness,...extra});
 const m={white:mat('#e9e6da'),cream:mat('#eee9d9',.95,{map:plaster}),blue:mat('#769498'),navy:mat('#314e61'),red:mat('#823c3c'),wood:mat('#ffffff',.5,{map:woodMap}),dark:mat('#342e28',.55),iron:mat('#353c3a',.42,{metalness:.65}),brass:mat('#a48c55',.3,{metalness:.7}),brick:mat('#ffffff',.95,{map:brickMap}),glass:mat('#d6e7df',.18,{emissive:'#b9d2ce',emissiveIntensity:.45}),fabric:mat('#c0b99e',.98),teal:mat('#547b79'),gray:mat('#767a74'),stone:mat('#c1b9a8'),black:mat('#22282a'),paper:mat('#e2d4b4')};
 function box(g,name,x,y,z,w,h,d,material,r=0){const mesh=new THREE.Mesh(r?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d),material);mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;}
 function rod(g,name,a,b,r,material){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),v=bv.clone().sub(av);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,v.length(),8),material);mesh.position.copy(av.add(bv).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());mesh.name=name;mesh.castShadow=true;g.add(mesh);return mesh;}
 function group(name,x=0,z=0,rot=0){const g=new THREE.Group();g.name=name;g.position.set(x,0,z);g.rotation.y=rot;root.add(g);return g;}
 function trim(g,x,z,w,h=2.45){box(g,'Door architrave',x-w/2-.055,h/2,z,.12,h,.16,m.white);box(g,'Door architrave',x+w/2+.055,h/2,z,.12,h,.16,m.white);box(g,'Door lintel',x,h+.06,z,w+.24,.15,.18,m.white);box(g,'Door crown',x,h+.16,z,w+.32,.06,.2,m.white);}
 function wall(g,z,w,h,material,opening=null){if(!opening){box(g,'Plaster wall',0,h/2,z,w,h,.16,material);box(g,'Skirting board',0,.11,z-.1,w,.22,.06,m.white);return;}
  const [cx,ow,oh]=opening;const left=cx-ow/2+w/2,right=w/2-cx-ow/2;
  if(left>0)box(g,'Wall beside opening',-w/2+left/2,h/2,z,left,h,.16,material);
  if(right>0)box(g,'Wall beside opening',w/2-right/2,h/2,z,right,h,.16,material);
  box(g,'Wall above opening',cx,(h+oh)/2,z,ow,h-oh,.16,material);trim(g,cx,z,ow,oh);
 }
 function window(g,x,z,w,h,bottom=0.55,curtain=false){
  box(g,'Daylit window',x,bottom+h/2,z,w,h,.09,m.glass);
  for(const xx of [x-w/2,x,x+w/2])box(g,'Window mullion',xx,bottom+h/2,z-.07,.065,h+.12,.11,m.white);
  for(const y of [bottom,bottom+h*.5,bottom+h])box(g,'Window rail',x,y,z-.08,w+.13,.07,.12,m.white);
  box(g,'Deep window sill',x,bottom-.035,z-.14,w+.25,.09,.32,m.white);
  for(const xx of [x-w/2-.08,x+w/2+.08])box(g,'Window casing',xx,bottom+h/2,z-.04,.1,h+.28,.16,m.white);
  if(curtain)for(let i=0;i<Math.floor(w/.038);i++)box(g,'Pleated half-height curtain',x-w/2+i*.038,bottom+h*.31,z-.17,.025,h*.59,.03,m.teal);
 }
 function room(name,x,z,w,d,h,color){const g=group(name,x,z);box(g,'Wood plank floor',0,-.07,0,w,.14,d,m.wood);box(g,'Ceiling',0,h+.05,0,w,.1,d,m.white);for(const side of [-1,1]){box(g,'Side wall',side*w/2,h/2,0,.16,h,d,color);box(g,'Skirting',side*(w/2-.1),.12,0,.07,.24,d,m.white);box(g,'Cornice',side*(w/2-.1),h-.08,0,.1,.14,d,m.white);}return g;}
 function chair(g,x,z,rot=0,color=m.teal){const a=new THREE.Group();a.position.set(x,0,z);a.rotation.y=rot;g.add(a);box(a,'Upholstered seat',0,.46,0,.48,.09,.47,color,.035);box(a,'Chair back',0,.79,.21,.46,.52,.06,color,.025);for(const xx of [-.19,.19])for(const zz of [-.18,.18])rod(a,'Chair leg',[xx,.43,zz],[xx*1.15,.03,zz*1.15],.019,m.iron);}
 function table(g,x,z,w=1.5,d=.8,material=m.dark){box(g,'Clear table top',x,.76,z,w,.055,d,material,.02);for(const dx of [-w/2+.08,w/2-.08])for(const dz of [-d/2+.08,d/2-.08])box(g,'Table leg',x+dx,.37,z+dz,.045,.74,.045,m.iron);}
 function shelf(g,x,z,w=1.1,h=2.2){box(g,'Bookcase back',x,h/2,z,w,h,.06,m.dark);for(const xx of [x-w/2,x+w/2])box(g,'Bookcase stile',xx,h/2,z-.15,.06,h,.34,m.dark);
  for(let level=0;level<6;level++){let y=.1+level*(h-.2)/5;box(g,'Bookshelf',x,y,z-.15,w,.045,.34,m.dark);if(level===5)continue;
   let bx=x-w/2+.055;while(bx<x+w/2-.1){const bw=.035+random()*.04,bh=.2+random()*.12;const color=mat(['#603e35','#344e50','#a18b63','#433e39','#8f6648','#c2b68d'][Math.floor(random()*6)]);box(g,'Bound book',bx+bw/2,y+bh/2+.026,z-.13,bw,bh,.22,color);box(g,'Book spine gilt',bx+bw/2,y+bh*.8,z-.245,bw*.75,.009,.003,m.brass);bx+=bw+.006;}
  }
 }
 function sofa(g,x,z,rot=0){const s=new THREE.Group();s.position.set(x,0,z);s.rotation.y=rot;g.add(s);box(s,'Sofa base',0,.28,0,2,.35,.8,m.fabric,.09);box(s,'Sofa back',0,.68,.31,2,.7,.23,m.fabric,.07);for(const xx of [-.94,.94])box(s,'Sofa arm',xx,.5,0,.18,.5,.85,m.fabric,.06);for(const xx of [-.44,.44]){box(s,'Seat cushion',xx,.49,-.06,.84,.17,.62,m.fabric,.07);box(s,'Back cushion',xx,.77,.16,.83,.5,.15,m.fabric,.06);}}
 function frame(g,x,y,z,w=.6,h=.8){box(g,'Framed print',x,y,z,w,h,.035,m.paper);for(const dx of [-w/2,w/2])box(g,'Picture frame',x+dx,y,z-.025,.035,h+.04,.03,m.brass);for(const dy of [-h/2,h/2])box(g,'Picture frame',x,y+dy,z-.025,w,.035,.03,m.brass);for(let i=0;i<15;i++)box(g,'Print line',x+(random()-.5)*w*.5,y+(random()-.5)*h*.65,z-.025,.1+random()*w*.3,.005,.003,m.gray);}
 // Entrance hall, photos 9303–9306. The route stays on the ground floor.
 const hall=room('Entrance hall',0,0,2.65,7,3.3,m.cream);box(hall,'Exposed brick hall wall',1.31,1.65,0,.15,3.3,7,m.brick);
 wall(hall,-3.5,2.65,3.3,m.cream,[-.45,1.1,2.45]);wall(hall,3.5,2.65,3.3,m.cream,[-.55,1.1,2.45]);
 for(let i=0;i<14;i++){box(hall,'Upper-floor stair tread',.76,.105+i*.21,1.35+i*.155,.87,.21,.32,m.dark);box(hall,'Stair nosing',.76,.217+i*.21,1.22+i*.155,.9,.035,.05,m.white);}
 rod(hall,'Stair handrail',[.24,.95,1.2],[.24,3.45,3.2],.035,m.white);for(let i=0;i<11;i++)rod(hall,'Stair baluster',[.24,.2+i*.235,1.3+i*.18],[.24,1+i*.235,1.3+i*.18],.018,m.white);
 frame(hall,-.5,1.65,3.39,.75,.7);
 // A clean exterior threshold and an open red entry door.
 const entry=group('Front threshold',0,-4.8);box(entry,'Entry landing',0,-.18,0,2.7,.36,2.6,m.stone);
 for(let i=0;i<4;i++)box(entry,'Stone entrance step',0,-.25-i*.16,-1.4-i*.32,2,.18,.34,m.stone);
 const door=group('Red entrance door',-.99,-3.5,-1.28);box(door,'Painted red door',.52,1.18,0,1.04,2.36,.065,m.red);for(const y of [.4,1.03,1.72])box(door,'Recessed red door panel',.52,y,-.038,.8,.48,.025,m.red);rod(door,'Brass pull',[.89,1.02,-.08],[.89,1.22,-.08],.025,m.brass);
 // Sitting room and reading room. Photo 9313 establishes their aligned doorway.
 const sitting=room('Blue sitting room',-.55,6.3,4.5,5.6,3.25,m.navy);wall(sitting,-2.8,4.5,3.25,m.navy,[0,1.1,2.45]);wall(sitting,2.8,4.5,3.25,m.navy,[0,1.15,2.45]);
 // Window and furniture are oriented along the outside wall.
 const sw=new THREE.Group();sw.position.set(-2.16,0,0);sw.rotation.y=Math.PI/2;sitting.add(sw);window(sw,0,0,3.8,2.25,.58,true);
 sofa(sitting,-1.6,-.55,Math.PI/2);table(sitting,.94,.45,1.3,.76);chair(sitting,1,.98);chair(sitting,1,-.1,Math.PI);shelf(sitting,1.43,2.62,.95,2);frame(sitting,1.3,1.85,-2.69);
 for(let i=0;i<3;i++)box(sitting,'Coffered ceiling beam',0,3.11,-1.8+i*1.8,4.5,.19,.15,m.white);box(sitting,'Ceiling cross beam',0,3.11,0,.15,.19,5.6,m.white);
 const library=room('Pale blue reading room',-.55,11.55,4.5,4.9,2.95,m.blue);wall(library,-2.45,4.5,2.95,m.blue,[0,1.15,2.45]);wall(library,2.45,4.5,2.95,m.blue,[0,1.05,2.4]);
 const lw=new THREE.Group();lw.position.set(-2.15,0,0);lw.rotation.y=Math.PI/2;library.add(lw);window(lw,-1.05,0,1.5,2,.55,true);window(lw,1.05,0,1.5,2,.55,true);
 table(library,-1.08,-.52,1.45,.7,m.white);chair(library,-1.12,-1.2,Math.PI,m.fabric);table(library,.85,.65,1.1,1);chair(library,.85,1.38);chair(library,.85,-.08,Math.PI);shelf(library,1.55,2.3,1,2.35);shelf(library,-1.35,2.3,.95,2.3);frame(library,1.5,1.9,-2.33,.6,.78);
 const passage=room('Narrow blue-floored passage',-.55,16,1.45,4,2.6,m.cream);box(passage,'Painted blue floor',0,.006,0,1.45,.025,4,m.navy);wall(passage,-2,1.45,2.6,m.cream,[0,1.05,2.4]);wall(passage,2,1.45,2.6,m.cream,[0,1.05,2.4]);
 // Studio, low red alcove opening into the double-height space.
 const studio=room('Double-height studio',-.55,22.25,6.7,8.5,5.25,m.cream);wall(studio,-4.25,6.7,5.25,m.cream,[0,1.05,2.4]);wall(studio,4.25,6.7,5.25,m.cream);
 box(studio,'Red alcove wall',-2.9,1.3,-2.75,.1,2.6,3,m.red);box(studio,'Low alcove ceiling',0,2.65,-3.1,6.7,.18,2.3,m.white);
 // Irregular individually modelled flagstone, with pale grout visible between pieces.
 box(studio,'Stone floor grout',0,.012,0,6.7,.03,8.5,m.stone);
 for(let row=0;row<14;row++)for(let col=0;col<11;col++){const x=-3.32+col*.605,z=-4.22+row*.605;const shape=new THREE.Shape();const pts=[[.025,.04],[.45+random()*.1,.025],[.58,.19],[.54,.56],[.13,.575],[.025,.36]];pts.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));shape.closePath();const stone=new THREE.Mesh(new THREE.ShapeGeometry(shape),mat(['#6c6e65','#8a8170','#9a9481','#6c5447','#aca99b'][Math.floor(random()*5)],.9));stone.rotation.x=-Math.PI/2;stone.position.set(x,.034,z+.6);stone.receiveShadow=true;stone.name='Individual irregular flagstone';studio.add(stone);}
 const win=new THREE.Group();win.position.set(3.24,0,1.2);win.rotation.y=-Math.PI/2;studio.add(win);window(win,0,0,4.2,2.7,1.65);
 for(let i=0;i<23;i++){const x=-2+i*.18;rod(win,'Window iron spear',[x,1.7,-.15],[x,4.5,-.15],.012,m.iron);const tip=new THREE.Mesh(new THREE.ConeGeometry(.038,.15,4),m.iron);tip.position.set(x,4.5,-.15);win.add(tip);}for(const y of [1.85,3.9])rod(win,'Iron cross rail',[-2.1,y,-.15],[2.1,y,-.15],.022,m.iron);
 // Loft on far wall, ladder to its right when viewed from the main room.
 box(studio,'Mezzanine floor',0,2.76,3.35,6.4,.24,1.65,m.dark);box(studio,'Loft fascia',0,2.74,2.49,6.5,.32,.14,m.dark);
 for(const y of [2.98,3.68])box(studio,'Mezzanine horizontal rail',0,y,2.45,6.5,.13,.14,m.dark);
 for(let i=0;i<28;i++)box(studio,'Mezzanine square baluster',-3.1+i*.23,3.34,2.45,.055,.66,.07,m.dark);
 for(const x of [-3.15,0,3.15]){box(studio,'Mezzanine newel',x,3.35,2.45,.17,1.12,.18,m.dark);box(studio,'Newel cap',x,3.93,2.45,.24,.08,.24,m.dark);}
 for(const x of [-2.45,2.45])box(studio,'Loft support',x,1.38,3.1,.14,2.76,.16,m.dark);
 for(const x of [2.3,2.93])rod(studio,'Steep loft stair stringer',[x,.08,1.25],[x,2.86,2.98],.038,m.dark);
 for(let i=0;i<10;i++)box(studio,'Loft stair tread',2.615,.2+i*.285,1.34+i*.175,.7,.07,.25,m.dark);
 const doors=group('Studio glazed double doors',-.55,26.38);for(const x of [-.47,.47]){box(doors,'Door glass',x,1.14,0,.86,2.2,.04,m.glass);for(const xx of [x-.44,x+.44])box(doors,'Door stile',xx,1.15,-.04,.07,2.3,.1,m.dark);for(const y of [.06,.8,1.5,2.3])box(doors,'Door rail',x,y,-.05,.94,.055,.1,m.dark);for(let j=0;j<4;j++){rod(doors,'Diamond ironwork',[x-.38,.35+j*.42,-.11],[x+.38,.78+j*.42,-.11],.009,m.iron);rod(doors,'Diamond ironwork',[x+.38,.35+j*.42,-.11],[x-.38,.78+j*.42,-.11],.009,m.iron);}}trim(doors,0,-.08,1.95,2.4);
 for(let i=0;i<57;i++)box(studio,'Ribbed ceiling',-3.3+i*.118,5.2,0,.033,.07,8.5,m.white);box(studio,'Exposed ceiling beam',0,5.05,0,6.7,.3,.24,m.dark);
 table(studio,-1.25,.3,2.1,1,m.gray);chair(studio,-1.3,1.12);chair(studio,-1.3,-.55,Math.PI);table(studio,2.6,.05,.8,1.6,m.white);
 for(const z of [-1,1]){box(studio,'Suspended studio light',-1.3,3.35,z,2.3,.06,.09,m.white);for(const x of [-2.2,-.4])rod(studio,'Light suspension',[x,3.35,z],[x,5.13,z],.008,m.iron);}
 // Auxiliary rooms are separately viewable: unobserved connecting walls are not traversed.
 const kitchen=room('Kitchen',8,5,3.4,4.8,3,m.navy);wall(kitchen,-2.4,3.4,3,m.navy,[0,1.1,2.4]);wall(kitchen,2.4,3.4,3,m.navy);window(kitchen,.65,2.29,1.25,1.4,1.35);box(kitchen,'Brick chimney breast',-1.05,1.5,1.94,1.3,3,.8,m.brick);box(kitchen,'Fireplace opening',-1.05,.53,1.5,.83,1.05,.05,m.black);trim(kitchen,-1.05,1.45,.86,1.06);
 box(kitchen,'White gas range',.55,.46,1.79,.75,.92,.72,m.white,.015);box(kitchen,'Oven glass',.55,.48,1.41,.59,.48,.02,m.black);rod(kitchen,'Oven handle',[.27,.78,1.37],[.83,.78,1.37],.022,m.iron);for(const x of [.35,.75])for(const z of [1.6,1.97]){const burn=new THREE.Mesh(new THREE.TorusGeometry(.1,.013,5,20),m.iron);burn.rotation.x=Math.PI/2;burn.position.set(x,.935,z);kitchen.add(burn);}box(kitchen,'Range backsplash',.55,1.03,2.11,.75,.3,.07,m.white);
 box(kitchen,'Oak base cabinet',-1.2,.44,-.8,.9,.88,2,m.wood);box(kitchen,'Countertop',-1.2,.91,-.8,.98,.06,2.05,m.stone);box(kitchen,'Inset stainless sink',-1.2,.946,-.6,.64,.014,.7,m.iron);rod(kitchen,'Sink tap',[-1.5,.94,-.58],[-1.5,1.23,-.58],.022,m.iron);rod(kitchen,'Sink spout',[-1.5,1.23,-.58],[-1.25,1.23,-.58],.022,m.iron);
 const books=room('Burgundy library',8,12,4.2,4.8,3,m.red);wall(books,-2.4,4.2,3,m.red,[0,1.1,2.4]);wall(books,2.4,4.2,3,m.red);window(books,0,2.28,2.5,2.1,.58,true);for(const x of [-1.42,0,1.42])shelf(books,x,-2.25,1.25,2.4);sofa(books,0,1.4);table(books,0,-.2,1.4,.9);chair(books,1.25,-.2,-Math.PI/2,m.fabric);
 root.userData={reference:'IMG_9303–IMG_9321; IMG_9309 inspected in self-message thread',measurementStatus:'Photo-derived proportions; unmeasured spatial reconstruction',cleanup:'Loose storage, rubbish, cables and temporary ladders omitted'};
 return root;
}
