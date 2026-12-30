import * as THREE from '/vendor/three.module.js';

const $=id=>document.getElementById(id);
const socket=io();
const roster=[
 ['wanderer','Lữ Khách','🧥','#647c83'],['owl','Cú Đêm','🦉','#82624e'],['masked','Mặt Nạ','🎭','#77718b'],['raven','Quạ Đen','🐦‍⬛','#45465f'],['traveler','Kẻ Lữ Hành','🎒','#8a6848'],
 ['shadow','Bóng Tối','🌑','#454052'],['hunter','Thợ Săn','🏹','#6b7951'],['ember','Tro Tàn','🔥','#b65b3d'],['mist','Sương Mù','🌫️','#8997a1'],['redmoon','Mắt Đỏ','🌕','#9b4b4b'],
 ['pilgrim','Lữ Đoàn','🧙','#74608b'],['witch','Bà Đồng','🧹','#68516f'],['knight','Hiệp Sĩ','🛡️','#66748d'],['chef','Đầu Bếp','🍲','#b69b80'],['artist','Họa Sĩ','🎨','#b47754'],
 ['punk','Tóc Xù','⚡','#8d5c4f'],['grandma','Bà Ngoại','🧶','#92745f'],['gentleman','Quý Ông','🎩','#4c536c'],['fox','Cáo Nhỏ','🦊','#b86e42'],['ghost','Ma Làng','👻','#a5a3a0']
];
let selected=localStorage.getItem('dt-character')||'wanderer', room=null, myId=null, myRole=null, showNames=true, selectedTarget=null, toastTimer, noticeTimer, lastPhase='', lastRound=0, characterTestActive=false;
const roleNames={wolf:'Ma Sói',seer:'Tiên tri',witch:'Phù thủy',guard:'Bảo vệ',villager:'Dân làng'};
const character=id=>roster.find(x=>x[0]===id)||roster[0];
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600)}
function showNotice(title,sub='Màn đêm buông xuống… hãy cẩn thận.',icon='☾'){ $('noticetitle').textContent=title;$('noticesub').textContent=sub;$('noticeicon').textContent=icon;$('notice').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.remove('show'),3000)}
function makePicker(){ $('characters').innerHTML='';roster.forEach(c=>{const b=document.createElement('button');b.className='character'+(selected===c[0]?' selected':'');b.innerHTML='<span class="portrait">'+c[2]+'</span><span>'+c[1]+'</span>';b.onclick=()=>{selected=c[0];localStorage.setItem('dt-character',selected);makePicker();};$('characters').append(b);});}
makePicker();
socket.on('connect',()=>{$('connection').textContent='● ĐÃ KẾT NỐI';});
socket.on('disconnect',()=>{$('connection').textContent='● MẤT KẾT NỐI';});
socket.on('connect_error',()=>{$('connection').textContent='● ĐANG KẾT NỐI LẠI';});
socket.on('you',d=>{myId=d.id;});
socket.on('errorMsg',toast);
socket.on('private',toast);
socket.on('role',d=>{myRole=d.role;$('myRole').textContent='VAI TRÒ CỦA MÀY: '+(d.roleName||roleNames[d.role]);toast('Vai trò của mày: '+(d.roleName||roleNames[d.role]));});
socket.on('chat',d=>{const n=document.createElement('div');n.className='chatline';const b=document.createElement('b');b.textContent=d.name+': ';n.append(b,document.createTextNode(d.message));$('chatMessages').append(n);$('chatMessages').scrollTop=$('chatMessages').scrollHeight;});
socket.on('room',r=>{const previous=room;room=r;renderRoom();scene.setPlayers(r.players);scene.setPhase(r.phase);if(r.phase==='night'&&previous?.phase!=='night'){showNotice('ĐÊM THỨ '+r.round,'Màn đêm đã buông xuống. Hãy cẩn thận.','☾');}if(r.phase==='day'&&previous?.phase==='night'){showNotice('BÌNH MINH','Một đêm dài đã qua. Hãy tìm kẻ phản bội.','☀');}if(r.phase==='ended'&&previous?.phase!=='ended'){showNotice(r.winner==='Ma Sói'?'MA SÓI CHIẾN THẮNG':'DÂN LÀNG CHIẾN THẮNG','Ngôi làng đã có kết cục.','✦');}});
$('create').onclick=()=>socket.emit('create',{name:$('name').value,character:selected});
$('join').onclick=()=>socket.emit('join',{name:$('name').value,code:$('roomCode').value.toUpperCase(),character:selected});
$('addBots').onclick=()=>socket.emit('addBots',{code:room?.code,total:Number($('total').value)});
$('start').onclick=()=>socket.emit('start',{code:room?.code});
$('endPhase').onclick=()=>socket.emit('endPhase',{code:room?.code});
$('copy').onclick=async()=>{const url=new URL(location.href);url.searchParams.set('room',room.code);try{await navigator.clipboard.writeText(url.href);toast('Đã copy link mời!')}catch{toast(url.href)}};
$('sendChat').onclick=sendChat;$('chatText').addEventListener('keydown',e=>{if(e.key==='Enter')sendChat()});
function sendChat(){const m=$('chatText').value.trim();if(!m||!room)return;socket.emit('chat',{code:room.code,message:m});$('chatText').value='';}
$('nameToggle').onclick=()=>{showNames=!showNames;$('nameToggle').classList.toggle('active',showNames);scene.setNamesVisible(showNames)};
$('rulesToggle').onclick=()=>{$('rulesPanel').classList.toggle('hidden');$('rulesToggle').classList.toggle('active',!$('rulesPanel').classList.contains('hidden'));};
function renderRoom(){
 $('home').classList.add('hidden');$('lobby').classList.toggle('hidden',room.phase!=='lobby');$('game').classList.toggle('hidden',room.phase==='lobby');$('chatPanel').classList.toggle('hidden',room.phase==='lobby');
 $('code').textContent=room.code;$('count').textContent=room.players.length+'/12 người';
 $('players').innerHTML='';room.players.forEach(p=>{const c=character(p.character);const d=document.createElement('div');d.className='person'+(!p.alive?' dead':'');d.innerHTML='<span class="miniavatar">'+c[2]+'</span><span></span>';d.children[1].textContent=p.name+(p.host?' · CHỦ PHÒNG':'')+(p.bot?' · BOT':'');$('players').append(d);});
 $('log').innerHTML='';room.log.slice(-10).forEach(t=>{const d=document.createElement('div');d.textContent=t;$('log').append(d);});$('log').scrollTop=$('log').scrollHeight;
 $('round').textContent='ĐÊM / VÒNG '+String(room.round).padStart(2,'0');$('phase').textContent=room.phase==='day'?'PHIÊN TÒA DÂN LÀNG':room.phase==='night'?'MÀN ĐÊM':'VÁN ĐẤU KẾT THÚC';
 $('instruction').textContent=room.phase==='day'?'Thảo luận và chọn người mà mày nghi là Ma Sói.':room.phase==='night'?'Hoàn thành nhiệm vụ bí mật của vai trò.':'Trận đấu đã kết thúc.';
 $('endPhase').classList.toggle('hidden',room.phase==='ended'||room.host!==myId);
 $('winner').classList.toggle('hidden',room.phase!=='ended');$('winner').textContent=room.phase==='ended'?'CHIẾN THẮNG: '+room.winner:'';
 renderTargets();updateCountdown();
}
function renderTargets(){
 const box=$('targets');box.innerHTML='';$('actionButtons').innerHTML='';if(!room||room.phase==='ended')return;
 const mine=room.players.find(p=>p.id===myId);if(!mine||!mine.alive)return;
 const canAct=room.phase==='day'||(room.phase==='night'&&['wolf','seer','guard','witch'].includes(myRole));
 room.players.filter(p=>p.alive&&p.id!==myId).forEach(p=>{const b=document.createElement('button');b.className='target'+(selectedTarget===p.id?' selected':'');b.textContent=character(p.character)[2]+' '+p.name;b.onclick=()=>{selectedTarget=p.id;renderTargets();};box.append(b);});
 const actions=room.phase==='day'?[['vote','BỎ PHIẾU']]:myRole==='wolf'?[['kill','CHỌN MỤC TIÊU']]:myRole==='seer'?[['see','SOI TIÊN TRI']]:myRole==='guard'?[['guard','BẢO VỆ']]:myRole==='witch'?[['save','DÙNG THUỐC CỨU'],['poison','DÙNG THUỐC ĐỘC']]:[];
 actions.forEach(([a,label])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(a==='save')socket.emit('action',{code:room.code,action:a});else if(selectedTarget)socket.emit(a==='vote'?'vote':'action',a==='vote'?{code:room.code,target:selectedTarget}:{code:room.code,action:a,target:selectedTarget});else toast('Chọn một người trước đã.');};$('actionButtons').append(b);});
}
function updateCountdown(){if(!room?.phaseEndsAt){$('countdown').classList.add('hidden');return;}const tick=()=>{if(!room?.phaseEndsAt)return;const left=Math.max(0,Math.ceil((room.phaseEndsAt-Date.now())/1000));if(room.phase==='day'&&room.round===1){$('countdown').classList.remove('hidden');$('countnum').textContent=left;}else $('countdown').classList.add('hidden');};tick();clearInterval(window.__countTick);window.__countTick=setInterval(tick,200);}
const urlRoom=new URLSearchParams(location.search).get('room');if(urlRoom)$('roomCode').value=urlRoom;

class World{
 constructor(){this.showcase=false;this.canvas=$('world');this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:false});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#111523');this.scene.fog=new THREE.FogExp2('#111523',.025);this.camera=new THREE.PerspectiveCamera(43,1,.1,100);this.camera.position.set(0,9,16);this.camera.lookAt(0,1,0);this.root=new THREE.Group();this.scene.add(this.root);this.people=new Map();this.nameVisible=true;this.phase='day';this.clock=new THREE.Clock();this.build();this.bind();this.resize();this.animate();}
 mat(color,rough=.88){return new THREE.MeshStandardMaterial({color,roughness:rough});}
 addMesh(g,m,x,y,z,parent=this.root){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 build(){
  this.scene.add(new THREE.HemisphereLight('#a8b4d0','#33251f',1.35));
  this.sun=new THREE.DirectionalLight('#ffe1ae',3.0);this.sun.position.set(-6,12,8);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);this.scene.add(this.sun);
  const floor=this.addMesh(new THREE.CircleGeometry(10,80),this.mat('#433b3a'),0,-.12,0);floor.rotation.x=-Math.PI/2;
  const ring=this.addMesh(new THREE.TorusGeometry(5.5,.055,8,100),this.mat('#a96e4a'),0,.02,0);ring.rotation.x=Math.PI/2;
  const stones=this.mat('#48444b'),wood=this.mat('#62432f'),bark=this.mat('#342b31'),dark=this.mat('#17151d'),leaf=this.mat('#182b2b'),roof=this.mat('#302b3b'),wall=this.mat('#55433d');
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=Math.cos(a)*8.5,z=Math.sin(a)*8.5;const trunk=this.addMesh(new THREE.CylinderGeometry(.12,.2,2.1,7),bark,x,1,z);const crown=this.addMesh(new THREE.ConeGeometry(1.1,3,7),leaf,x,3.1,z);crown.rotation.y=a;}
  for(let i=0;i<5;i++){const x=-8+i*3.6,z=-7-(i%2)*1.8;this.addMesh(new THREE.BoxGeometry(2.1,1.6,1.8),wall,x,.8,z);const r=this.addMesh(new THREE.ConeGeometry(1.7,1.5,4),roof,x,2.3,z);r.rotation.y=Math.PI/4;this.addMesh(new THREE.BoxGeometry(.35,.7,.05),this.mat('#ef9d45'),x,.75,z+.93);}
  this.fire=new THREE.Group();this.root.add(this.fire);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;this.addMesh(new THREE.DodecahedronGeometry(.35,0),stones,Math.cos(a)*.82,.1,Math.sin(a)*.82,this.fire);}
  for(let i=0;i<4;i++){const log=this.addMesh(new THREE.CylinderGeometry(.13,.13,1.4,7),wood,0,.35,0,this.fire);log.rotation.z=Math.PI/2;log.rotation.y=i*Math.PI/2;}
  this.flames=[];for(let i=0;i<5;i++){const f=this.addMesh(new THREE.ConeGeometry(.24-i*.025,1.1+i*.08,7),new THREE.MeshStandardMaterial({color:i%2?'#ff9a25':'#ffd05b',emissive:'#e85b0b',emissiveIntensity:2,roughness:.6}),Math.sin(i*2)*.22,.85,Math.cos(i*2)*.22,this.fire);this.flames.push(f);}
  this.fireLight=new THREE.PointLight('#ff7a28',0,10,2);this.fireLight.position.set(0,1.3,0);this.fire.add(this.fireLight);
  this.moon=this.addMesh(new THREE.SphereGeometry(1.1,24,24),new THREE.MeshBasicMaterial({color:'#b84c48'}),-7,9,-9);this.moon.material.transparent=true;
  this.embers=[];for(let i=0;i<35;i++){const e=this.addMesh(new THREE.SphereGeometry(.035,5,5),new THREE.MeshBasicMaterial({color:'#ffb34f'}),0,Math.random()*2,0,this.fire);e.userData={a:Math.random()*6.28,r:Math.random()*.7,spd:.4+Math.random()*.8};this.embers.push(e);}
  // Gothic landmarks, lanterns, cobblestones and moon atmosphere
  const stoneMat=this.mat('#62565a'),warm=new THREE.MeshStandardMaterial({color:'#ffb45d',emissive:'#ff7a24',emissiveIntensity:1.8});
  for(let i=0;i<42;i++){const a=i*.73,r=2.2+(i%7)*.72,x=Math.cos(a)*r,z=Math.sin(a)*r;const s=this.addMesh(new THREE.BoxGeometry(.38+(i%3)*.12,.07,.28+(i%2)*.1),stoneMat,x,-.035,z);s.rotation.y=a*.4;}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,x=Math.cos(a)*7.1,z=Math.sin(a)*7.1;const post=this.addMesh(new THREE.CylinderGeometry(.07,.1,2.25,8),wood,x,1.05,z);this.addMesh(new THREE.BoxGeometry(.55,.48,.48),dark,x,2.12,z);this.addMesh(new THREE.BoxGeometry(.35,.28,.3),warm,x,2.12,z);const glow=new THREE.PointLight('#ffad58',1.3,5,2);glow.position.set(x,2.15,z);this.root.add(glow);}
  // A distant chapel gives the village a strong skyline
  const chapel=this.addMesh(new THREE.BoxGeometry(2.4,3.6,2.1),wall,0,1.8,-10);
  const chapelRoof=this.addMesh(new THREE.ConeGeometry(1.9,2.5,4),roof,0,4.65,-10);chapelRoof.rotation.y=Math.PI/4;
  this.addMesh(new THREE.BoxGeometry(.42,1.2,.08),warm,0,1.5,-8.9);
  const steeple=this.addMesh(new THREE.CylinderGeometry(.12,.2,1.7,8),stones,0,5.4,-10);
  const steepleRoof=this.addMesh(new THREE.ConeGeometry(.42,.9,8),roof,0,6.65,-10);
  // A stone well and a few broken grave markers at the forest edge
  const well=new THREE.Group();well.position.set(-6.1,0,2.5);this.root.add(well);
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;this.addMesh(new THREE.BoxGeometry(.42,.62,.35),stones,Math.cos(a)*.62,.32,Math.sin(a)*.62,well);}
  this.addMesh(new THREE.CylinderGeometry(.12,.12,.16,16),dark,0,.62,0,well);
  for(let i=0;i<5;i++){const x=5.8+i*.45,z=-3.6+(i%2)*.55;const cross=this.addMesh(new THREE.BoxGeometry(.12,.85,.12),wood,x,.43,z);this.addMesh(new THREE.BoxGeometry(.48,.12,.12),wood,x,.72,z);}
  // Soft red moon halo and distant stars
  const halo=new THREE.Mesh(new THREE.SphereGeometry(1.75,24,24),new THREE.MeshBasicMaterial({color:'#b83c4c',transparent:true,opacity:.12}));halo.position.copy(this.moon.position);this.scene.add(halo);
  this.stars=[];for(let i=0;i<90;i++){const star=this.addMesh(new THREE.SphereGeometry(.025,5,5),new THREE.MeshBasicMaterial({color:'#ffe2b0'}),(Math.random()-.5)*24,5+Math.random()*10,(Math.random()-.5)*24);this.stars.push(star);}

 }
 makePerson(p,index,total){
  const g=new THREE.Group(),c=character(p.character),coat=this.mat(c[3]),skin=this.mat('#d79c7d'),dark=this.mat('#211d27'),leather=this.mat('#493027'),gold=this.mat('#d2a45f'),eye=this.mat('#17131a',.35),white=this.mat('#fff0d8',.3);
  const sphere=(r,x,y,z,m,sx=1,sy=1,sz=1)=>{const o=this.addMesh(new THREE.SphereGeometry(r,18,14),m,x,y,z,g);o.scale.set(sx,sy,sz);return o;};
  const limb=(a,b,r1,r2,m)=>{const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const o=this.addMesh(new THREE.CylinderGeometry(r1,r2,v.length(),10),m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,g);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o;};
  // Rounded boots, legs and tailored body silhouette
  sphere(.19,-.2,.24,.12,dark,1.1,.7,1.5);sphere(.19,.2,.24,.12,dark,1.1,.7,1.5);
  limb([-.2,.38,0],[-.22,.92,0],.15,.19,leather);limb([.2,.38,0],[.22,.92,0],.15,.19,leather);
  const body=this.addMesh(new THREE.CapsuleGeometry(.48,.68,7,12),coat,0,1.38,0,g);body.scale.set(1.02,1.08,.78);
  sphere(.49,0,2.25,.015,skin,1,.98,.92);
  // Neck scarf and layered coat
  sphere(.24,0,1.93,.03,gold,1,.5,.8);
  const cape=this.addMesh(new THREE.ConeGeometry(.62,1.18,12),coat,0,1.2,-.22,g);cape.rotation.x=Math.PI;
  limb([-.42,1.7,0],[-.64,1.12,.12],.13,.11,coat);limb([.42,1.7,0],[.64,1.12,.12],.13,.11,coat);
  sphere(.13,-.66,1.08,.14,skin);sphere(.13,.66,1.08,.14,skin);
  // Expressive face, cheeks, nose, brows and mouth
  sphere(.075,-.19,2.31,.405,white);sphere(.075,.19,2.31,.405,white);
  sphere(.042,-.18,2.3,.47,eye);sphere(.042,.2,2.3,.47,eye);
  sphere(.018,-.195,2.325,.505,white);sphere(.018,.185,2.325,.505,white);
  sphere(.075,0,2.16,.46,skin,.9,.8,.8);
  const mouth=this.addMesh(new THREE.TorusGeometry(.095,.018,6,14,Math.PI),dark,0,2.07,.43,g);mouth.rotation.z=Math.PI;
  sphere(.12,-.34,2.17,.27,this.mat('#bd7569'),1,.55,.5);sphere(.12,.34,2.17,.27,this.mat('#bd7569'),1,.55,.5);
  // Hair cap and silhouette vary by character
  const hair=this.mat(['owl','witch','ghost'].includes(c[0])?'#39313a':['knight','gentleman'].includes(c[0])?'#302a2b':'#49302a');
  sphere(.43,0,2.53,-.005,hair,1.03,.56,1);
  if(['owl','witch','ghost'].includes(c[0])){const hat=this.addMesh(new THREE.ConeGeometry(.48,.7,10),dark,0,2.94,0,g);hat.rotation.z=.08;this.addMesh(new THREE.CylinderGeometry(.55,.55,.07,16),gold,0,2.66,0,g);}
  else if(c[0]==='knight'){const helm=this.addMesh(new THREE.SphereGeometry(.48,16,12,0,Math.PI*2,0,Math.PI*.68),this.mat('#778391'),0,2.58,0,g);this.addMesh(new THREE.BoxGeometry(.48,.09,.08),gold,0,2.34,.43,g);}
  else if(c[0]==='chef'){this.addMesh(new THREE.SphereGeometry(.36,14,10),white,0,2.88,0,g);this.addMesh(new THREE.SphereGeometry(.29,14,10),white,0,3.08,0,g);}
  else if(c[0]==='raven'||c[0]==='masked'){this.addMesh(new THREE.BoxGeometry(.62,.19,.09),dark,0,2.29,.42,g);if(c[0]==='masked')this.addMesh(new THREE.BoxGeometry(.54,.13,.08),gold,0,2.28,.49,g);}
  else {sphere(.25,-.28,2.58,.02,hair,.8,1.2,.8);sphere(.25,.28,2.58,.02,hair,.8,1.2,.8);}
  // Signature shoulder mantle and belt buckle
  if(['hunter','traveler','knight','wanderer'].includes(c[0])){const strap=this.addMesh(new THREE.BoxGeometry(.12,.95,.08),leather,.12,1.42,.38,g);strap.rotation.z=-.28;}
  this.addMesh(new THREE.BoxGeometry(.56,.11,.07),gold,0,1.12,.38,g);
  sphere(.075,0,1.12,.44,gold,.8,.8,.45);
  if(c[0]==='hunter'||c[0]==='traveler'){limb([.5,1.1,-.1],[.78,1.9,-.12],.045,.045,leather);this.addMesh(new THREE.TorusGeometry(.23,.035,7,16),gold,.78,1.93,-.12,g);}
  if(c[0]==='witch'||c[0]==='pilgrim'){limb([.6,1.2,.1],[.75,2.65,.1],.045,.045,leather);sphere(.13,.75,2.7,.1,gold);}
  const a=index/Math.max(total,1)*Math.PI*2,radius=this.showcase?7.1:5.15;g.position.set(Math.cos(a)*radius,0,Math.sin(a)*radius);g.rotation.y=Math.atan2(-g.position.x,-g.position.z);this.root.add(g);
  const label=this.label(p.name);label.position.set(0,3.55,0);g.add(label);
  if(!p.alive){g.visible=false;const grave=new THREE.Group();grave.position.copy(g.position);grave.rotation.y=g.rotation.y;this.root.add(grave);this.addMesh(new THREE.SphereGeometry(.8,18,10),this.mat('#514039'),0,.18,0,grave).scale.set(1,.25,.7);this.addMesh(new THREE.BoxGeometry(.14,1.05,.14),leather,0,.83,0,grave);this.addMesh(new THREE.BoxGeometry(.62,.14,.14),leather,0,1.08,0,grave);const stone=this.addMesh(new THREE.BoxGeometry(.9,.12,.55),this.mat('#77716a'),0,.16,.42,grave);stone.rotation.y=.2;const gl=this.label(p.name);gl.position.set(0,1.65,0);grave.add(gl);return {group:g,grave,label};}
  return {group:g,label};
 }
 label(text){const can=document.createElement('canvas');can.width=512;can.height=128;const ctx=can.getContext('2d');ctx.font='bold 52px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=7;ctx.strokeStyle='#17131b';ctx.strokeText(text,256,64);ctx.fillStyle='#fff';ctx.fillText(text,256,64);const tex=new THREE.CanvasTexture(can);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false});const s=new THREE.Sprite(m);s.scale.set(2.65,.66,1);return s;}
 setShowcase(players){this.showcase=!!players;if(this.showcase){this.camera.position.set(0,12,22);this.camera.lookAt(0,1,0);this.setPlayers(players);}else{this.camera.position.set(0,9,16);this.camera.lookAt(0,1,0);this.setPlayers([]);}}\n setPlayers(players){for(const v of this.people.values()){this.root.remove(v.group);if(v.grave)this.root.remove(v.grave);}this.people.clear();players.forEach((p,i)=>this.people.set(p.id,this.makePerson(p,i,players.length)));this.setNamesVisible(this.nameVisible);}
 setNamesVisible(v){this.nameVisible=v;for(const p of this.people.values()){if(p.label)p.label.visible=v;if(p.grave?.children.length)p.grave.children[p.grave.children.length-1].visible=v;}}
 setPhase(p){this.phase=p;const night=p==='night';this.targetFog=night?new THREE.Color('#080a16'):new THREE.Color('#7d7a78');this.targetBg=night?new THREE.Color('#080b18'):new THREE.Color('#a9a1a0');this.targetLight=night ? 0.38 : 2.5;this.targetFire=night?4:0;}
 bind(){let drag=false,lastX=0;this.canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;});window.addEventListener('pointerup',()=>drag=false);window.addEventListener('pointermove',e=>{if(drag){this.root.rotation.y+=(e.clientX-lastX)*.005;lastX=e.clientX;}});this.canvas.addEventListener('wheel',e=>{this.camera.position.z=THREE.MathUtils.clamp(this.camera.position.z+e.deltaY*.008,9,24);},{passive:true});}
 resize(){const w=innerWidth,h=innerHeight;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 animate(){requestAnimationFrame(()=>this.animate());const t=this.clock.getElapsedTime();this.flames.forEach((f,i)=>{f.scale.y=.8+Math.sin(t*5+i*2)*.22;f.rotation.y=t*.4+i;f.visible=this.fireLight.intensity>.15;});this.embers.forEach(e=>{const u=e.userData;e.position.set(Math.cos(u.a+t*u.spd)*u.r,.4+((t*u.spd+u.a)%2.8),Math.sin(u.a+t*u.spd)*u.r);e.visible=this.fireLight.intensity>.15;});if(this.targetLight!==undefined){this.sun.intensity=THREE.MathUtils.lerp(this.sun.intensity,this.targetLight,.018);this.fireLight.intensity=THREE.MathUtils.lerp(this.fireLight.intensity,this.targetFire,.04);this.scene.fog.color.lerp(this.targetFog,.012);this.scene.background.lerp(this.targetBg,.012);}this.renderer.render(this.scene,this.camera);}
}
const scene=new World();scene.setPhase('day');window.addEventListener('resize',()=>scene.resize());
