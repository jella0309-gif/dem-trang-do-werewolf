import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: true }, pingInterval: 25000, pingTimeout: 20000 });
app.use(express.static(path.join(__dirname, 'public')));
app.get('/vendor/three.module.js', (_req, res) => res.sendFile(path.join(__dirname, 'node_modules/three/build/three.module.js')));
app.get('/healthz', (_req, res) => res.json({ ok: true, game: 'Dem Trang Do', version: 2 }));

const rooms = new Map();
const makeCode = () => crypto.randomBytes(3).toString('hex').toUpperCase();
const alive = r => r.players.filter(p => p.alive);
const find = (r, id) => r?.players.find(p => p.id === id);
const roleNames = { wolf:'Ma Sói', seer:'Tiên tri', witch:'Phù thủy', guard:'Bảo vệ', villager:'Dân làng' };
const botNames = ['Cú Đêm','Mặt Nạ','Quạ Đen','Kẻ Lữ Hành','Bóng Tối','Thợ Săn','Tro Tàn','Sương Mù','Mắt Đỏ','Lữ Khách','Không Tên'];
const pick = a => a.length ? a[Math.floor(Math.random() * a.length)] : null;
const safeName = s => String(s || 'Người chơi').trim().slice(0, 18) || 'Người chơi';

function publicRoom(r) {
  return {
    code:r.code, host:r.host, phase:r.phase, round:r.round, phaseEndsAt:r.phaseEndsAt || null,
    winner:r.winner, log:r.log.slice(-24),
    players:r.players.map(p => ({ id:p.id, name:p.name, character:p.character || 'wanderer', bot:p.bot, alive:p.alive, host:p.id===r.host, role:r.phase==='ended'?p.role:undefined })),
    votes:Object.keys(r.votes).length, totalVotes:alive(r).length
  };
}
function log(r, message) { r.log.push(message); if (r.log.length > 80) r.log.shift(); }
function broadcast(r) { io.to(r.code).emit('room', publicRoom(r)); }
function privateRole(p) { if (!p.bot) io.to(p.id).emit('role', { role:p.role, roleName:roleNames[p.role] }); }
function winCheck(r) {
  const a=alive(r), wolves=a.filter(p=>p.role==='wolf').length;
  if (!wolves) { r.phase='ended'; r.winner='Dân làng'; r.phaseEndsAt=null; log(r,'DÂN LÀNG CHIẾN THẮNG!'); return true; }
  if (wolves >= a.length-wolves) { r.phase='ended'; r.winner='Ma Sói'; r.phaseEndsAt=null; log(r,'MA SÓI CHIẾN THẮNG!'); return true; }
  return false;
}
function assignRoles(n) {
  const roles=Array(n).fill('villager');
  const wolves=n>=10?3:n>=6?2:1;
  for(let i=0;i<wolves;i++) roles[i]='wolf';
  let i=wolves;
  if(n>=5) roles[i++]='seer';
  if(n>=6) roles[i++]='witch';
  if(n>=8) roles[i++]='guard';
  for(let j=roles.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[roles[j],roles[k]]=[roles[k],roles[j]];}
  return roles;
}
function setPhase(r, phase, duration) {
  r.phase=phase;
  r.phaseEndsAt=Date.now()+duration;
  broadcast(r);
  const expected=r.phaseEndsAt;
  setTimeout(()=>{ if(r.phase===phase && r.phaseEndsAt===expected) phase==='day' ? finishDay(r) : phase==='night' ? finishNight(r) : null; },duration);
}
function startNight(r) {
  r.night={wolfVotes:{},guard:null,save:false,poison:null};
  log(r, 'Đêm thứ '+r.round+' bắt đầu. Hãy giữ im lặng và hoàn thành nhiệm vụ.');
  setPhase(r,'night',30000);
  runBotNight(r);
}
function startDay(r, first=false) {
  r.votes={};
  log(r, first ? 'Bình minh đầu tiên đã đến. Dân làng có 30 giây chuẩn bị trước khi đêm xuống.' : 'Trời sáng. Hãy thảo luận và tìm Ma Sói.');
  setPhase(r,'day',first?30000:60000);
}
function runBotNight(r) {
  const a=alive(r);
  for(const b of a.filter(p=>p.bot)) {
    if(b.role==='wolf'){const t=pick(a.filter(p=>p.role!=='wolf'));if(t)r.night.wolfVotes[b.id]=t.id;}
    if(b.role==='guard'){const t=pick(a.filter(p=>p.id!==b.id&&p.id!==b.lastGuard));if(t){r.night.guard=t.id;b.lastGuard=t.id;}}
    if(b.role==='seer'){const t=pick(a.filter(p=>p.id!==b.id));if(t)b.suspicion[t.id]=t.role==='wolf'?4:-1;}
  }
}
function botVote(r) {
  const a=alive(r);
  for(const b of a.filter(p=>p.bot)) {
    const opts=a.filter(p=>p.id!==b.id&&(b.role!=='wolf'||p.role!=='wolf'));
    const t=b.role==='wolf'?pick(opts):pick(opts);
    if(t)r.votes[b.id]=t.id;
  }
}
function finishNight(r) {
  if(r.phase!=='night') return;
  const votes=Object.values(r.night.wolfVotes), counts={};
  votes.forEach(id=>counts[id]=(counts[id]||0)+1);
  const victim=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
  if(victim && victim!==r.night.guard && !r.night.save) {
    const p=find(r,victim); if(p?.alive){p.alive=false;log(r,p.name+' đã bị sát hại trong đêm.');}
  } else log(r,'Đêm qua không có ai bị loại.');
  if(r.night.poison){const p=find(r,r.night.poison);if(p?.alive){p.alive=false;log(r,p.name+' đã trúng độc.');}}
  if(winCheck(r)){broadcast(r);return;}
  startDay(r,false);
}
function finishDay(r) {
  if(r.phase!=='day') return;
  botVote(r);
  const counts={}; Object.values(r.votes).forEach(id=>counts[id]=(counts[id]||0)+1);
  const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  if(sorted[0] && (!sorted[1] || sorted[0][1]>sorted[1][1])) {
    const p=find(r,sorted[0][0]); if(p?.alive){p.alive=false;log(r,p.name+' đã bị dân làng bỏ phiếu loại.');}
  } else log(r,'Phiếu bầu hòa. Không ai bị loại.');
  if(winCheck(r)){broadcast(r);return;}
  r.round++;
  startNight(r);
}
function startGame(r) {
  if(r.players.length<4 || r.phase!=='lobby') return;
  const roles=r.testMode&&r.customRoles?r.customRoles:assignRoles(r.players.length);
  r.players.forEach((p,i)=>{Object.assign(p,{role:roles[i],alive:true,usedSave:false,usedPoison:false,lastGuard:null});privateRole(p);});
  r.round=1; r.winner=null; r.night={wolfVotes:{},guard:null,save:false,poison:null};
  startDay(r,true);
}

io.on('connection', socket => {
  socket.on('createTest', data => {
    const total=Math.min(12,Math.max(6,Number(data?.total)||8));
    const requested=['wolf','seer','witch','guard','villager'].includes(data?.role)?data.role:'wolf';
    const roles=Array(total).fill('villager');
    const wolfCount=total>=10?3:2;
    for(let i=0;i<wolfCount;i++)roles[i]='wolf';
    let cursor=wolfCount;
    roles[cursor++]='seer';roles[cursor++]='witch';roles[cursor++]='guard';
    // Keep the selected role on the human tester; shuffle the remaining roles among bots.
    if(requested==='wolf')roles[0]='wolf';
    else {const idx=roles.indexOf(requested);if(idx<0)roles[cursor++]=requested;[roles[0],roles[idx]]=[roles[idx],roles[0]];}
    const code=makeCode(),host=socket.id;
    const players=[{id:host,name:safeName(data?.name||'Người kiểm thử'),character:String(data?.character||'wanderer'),bot:false,alive:true}];
    for(let i=1;i<total;i++)players.push({id:'bot-'+makeCode(),name:botNames[(i-1)%botNames.length],character:['owl','masked','raven','traveler','shadow','hunter','ember','mist','redmoon','pilgrim','ghost'][i%11],bot:true,alive:true});
    const r={code,host,players,phase:'lobby',round:0,phaseEndsAt:null,winner:null,log:['PHÒNG KIỂM THỬ: vai trò được sắp xếp trước.','Có '+total+' người chơi, gồm '+wolfCount+' Ma Sói.'],votes:{},night:{},testMode:true,customRoles:roles};
    rooms.set(code,r);socket.join(code);socket.emit('you',{id:host,code});startGame(r);
  });
  socket.on('create', data => {
    const code=makeCode();
    const r={code,host:socket.id,players:[{id:socket.id,name:safeName(data?.name),character:String(data?.character||'wanderer'),bot:false,alive:true}],phase:'lobby',round:0,phaseEndsAt:null,winner:null,log:['Chào mừng đến Đêm Trăng Đỏ.'],votes:{},night:{}};
    rooms.set(code,r); socket.join(code); socket.emit('you',{id:socket.id,code}); broadcast(r);
  });
  socket.on('join', data => {
    const r=rooms.get(String(data?.code||'').toUpperCase());
    if(!r) return socket.emit('errorMsg','Không tìm thấy phòng.');
    if(r.phase!=='lobby'||r.players.length>=12) return socket.emit('errorMsg','Phòng đã bắt đầu hoặc đã đủ 12 người.');
    const name=safeName(data?.name);
    if(r.players.some(p=>!p.bot&&p.name.toLowerCase()===name.toLowerCase())) return socket.emit('errorMsg','Tên này đã có trong phòng.');
    r.players.push({id:socket.id,name,character:String(data?.character||'wanderer'),bot:false,alive:true});
    socket.join(r.code);socket.emit('you',{id:socket.id,code:r.code});broadcast(r);
  });
  socket.on('addBots', data => {
    const r=rooms.get(String(data?.code||''));if(!r||r.host!==socket.id||r.phase!=='lobby')return;
    const total=Math.min(12,Math.max(4,Number(data?.total)||8));
    while(r.players.length<total){const n=botNames[(r.players.length-1)%botNames.length];r.players.push({id:'bot-'+makeCode(),name:n,character:['owl','masked','raven','traveler','shadow','hunter','ember','mist','redmoon','pilgrim','ghost'][r.players.length%11],bot:true,alive:true});}
    broadcast(r);
  });
  socket.on('start', data => {const r=rooms.get(String(data?.code||''));if(r?.host===socket.id)startGame(r);});
  socket.on('action', data => {
    const r=rooms.get(String(data?.code||'')),p=find(r,socket.id),t=find(r,String(data?.target||''));
    if(!r||!p?.alive||r.phase!=='night')return;
    if(data.action==='save'&&p.role==='witch'&&!p.usedSave){r.night.save=true;p.usedSave=true;broadcast(r);return;}
    if(!t?.alive||t.id===p.id)return;
    if(data.action==='kill'&&p.role==='wolf'&&t.role!=='wolf')r.night.wolfVotes[p.id]=t.id;
    if(data.action==='guard'&&p.role==='guard'&&t.id!==p.lastGuard){r.night.guard=t.id;p.lastGuard=t.id;}
    if(data.action==='see'&&p.role==='seer')socket.emit('private',t.name+': '+(t.role==='wolf'?'LÀ MA SÓI':'KHÔNG PHẢI MA SÓI'));
    if(data.action==='poison'&&p.role==='witch'&&!p.usedPoison){r.night.poison=t.id;p.usedPoison=true;}
    broadcast(r);
  });
  socket.on('vote', data => {
    const r=rooms.get(String(data?.code||'')),p=find(r,socket.id),t=find(r,String(data?.target||''));
    if(!r||r.phase!=='day'||!p?.alive||!t?.alive||p.id===t.id)return;
    r.votes[p.id]=t.id;log(r,p.name+' đã bỏ phiếu.');
    if(alive(r).every(x=>x.bot||r.votes[x.id]))finishDay(r);else broadcast(r);
  });
  socket.on('endPhase', data => {const r=rooms.get(String(data?.code||''));if(!r||r.host!==socket.id)return;if(r.phase==='night')finishNight(r);else if(r.phase==='day')finishDay(r);});
  socket.on('chat', data => {
    const r=rooms.get(String(data?.code||'')),p=find(r,socket.id),message=String(data?.message||'').trim().slice(0,240);
    if(!r||!p||!message)return;
    if(!p.alive)return socket.emit('private','Người đã bị loại không thể trò chuyện.');
    if(r.phase!=='day')return socket.emit('private','Đêm xuống rồi. Dân làng phải giữ im lặng.');
    io.to(r.code).emit('chat',{name:p.name,message});
  });
  socket.on('disconnect',()=>{for(const r of rooms.values()){const p=find(r,socket.id);if(!p)continue;if(r.phase==='lobby'){r.players=r.players.filter(x=>x.id!==socket.id);if(r.host===socket.id)r.host=r.players.find(x=>!x.bot)?.id;}else if(p.alive){p.alive=false;log(r,p.name+' mất kết nối và bị loại.');winCheck(r);}broadcast(r);}});
});

const port=process.env.PORT||3000;
httpServer.listen(port,'0.0.0.0',()=>console.log('Dem Trang Do v2 listening on '+port));
