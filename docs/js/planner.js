{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=p=>!p?'':p>=1e6?(p/1e6).toFixed(p>=1e8?0:1)+'M':p>=1e3?Math.round(p/1e3)+'K':String(p);
const num=v=>{if(typeof v==='number')return v;let s=String(v??'').trim().toLowerCase().replace(/[, _]/g,'');let m=1;if(/b$/.test(s))m=1e9;else if(/m$/.test(s))m=1e6;else if(/k$/.test(s))m=1e3;const n=parseFloat(s);return isNaN(n)?0:Math.round(n*m)};
let uid=1;const nid=()=>'p'+Date.now().toString(36)+(uid++);
const LANES=['Left outer','Left inner','Right inner','Right outer'];const OLD4=['Life','Desert','War','Sky'];
/* each lane is the area of one of our four buildings; which building depends on our spawn (owner, 15 Dec 2026).
   Iset's four run along the diagonal from the west Sky Altar to the north Shrine of Life; Seth's are the mirror image. */
const LANEB={iset:{'Left outer':'sky','Left inner':'war','Right inner':'desert','Right outer':'life'},seth:{'Left outer':'life','Left inner':'desert','Right inner':'war','Right outer':'sky'}};
const TOLANE={Life:'life',Desert:'desert',War:'war',Sky:'sky'};
/* the old teams were named after the building they held, so they become the lane of that building */
const lane=(t,sp)=>{const b=TOLANE[t];if(!b)return t;const m=LANEB[sp==='seth'?'seth':'iset'];return Object.keys(m).find(k=>m[k]===b)};
const TEAMCOL={'Left outer':'#3d8fe0','Left inner':'#2e9f6c','Right inner':'#e08a2c','Right outer':'#d2412a',Life:'#2e9f6c',Desert:'#e08a2c',War:'#d2412a',Sky:'#3d8fe0',Outpost:'#8a6a40',Substitute:'#7c7f8f'};
const tcol=t=>TEAMCOL[t]||'#6b6f86';
const BUILD=['SA','DA','SoL','SoW','Obelisk','Enemy Obelisk','Outpost','Enemy Outpost','Ark'];
const TROOP=['Infantry','Cavalry','Archer','Mixed'];
const JOBS=['Rally','Garrison','GC','Join Rally','Offensive','Defensive','Ark carrier','Gather'];

/* the example plan from this alliance, shown until a roster is imported or a shared plan loads */
const P=(name,call,team,building,troop,job,note='',marches=[])=>({id:nid(),name,call,team,building,troop,job,note,power:0,present:true,marches:[0,1,2,3,4].map(i=>marches[i]||'')});
const SAMPLE=()=>({v:2,spawn:'iset',teams:[...LANES,'Outpost','Substitute'],
 players:[
  P('ᴬˣ Keeche ˢ*','Keeche','Right outer','SA','Infantry','Rally'),P('ᴬˣlขยoy (pop)*','pop','Right outer','SoL','Infantry','Garrison'),
  P('ᴬˣ DeityMo*','DeityMo','Right outer','SA','Infantry','GC','INF GC join rally Keeche',['Join rally Keeche (Infantry)']),
  P('KAIWHAN (gasoline)*','GASOLINE','Right outer','Obelisk','Cavalry','GC','',['Cavalry garrison, join Alist rally']),P('ᴬˣ BigGiz ˢ','BigGiz','Right outer','','',''),
  P('ᴬˣ神SOMMHAI*','SOMMHAI','Right inner','DA','Infantry','Garrison'),P('ᴬˣ Nuunoi ˢ*','Nuunoi','Right inner','DA','Archer','Rally'),
  P('ᴬˣ Alɨst ˢ*','Alist','Right inner','','',''),P('ᴬˣ NàNá なな*','NANA','Right inner','','',''),P('ᴬˣ man ˢ','man','Right inner','','',''),
  P('ᴬˣKen魔*','Kenny','Left inner','DA','Cavalry','Rally'),P('ᴬˣWendyBB*','WendyBB','Left inner','SoW','Infantry','Garrison'),P('ᴬˣ3ugPooh*','3ugPooh','Left inner','DA','Cavalry','GC'),
  P('ᴬˣ肥肥*','肥肥','Left inner','','',''),P('ᴬˣメXøløメ','Xolo','Left inner','','',''),
  P('ᴬˣ神秘Myst*','Myst','Left outer','SA','Cavalry','Garrison'),P('ᴬˣsomeass*','someass','Left outer','','',''),P('ᴬˣBuldogMiao*','BuldogMiao','Left outer','','',''),
  P('ᴬˣWreck*','Wreck','Left outer','','',''),P('ᴬˣAvDon','AvDon','Left outer','Obelisk','','Garrison'),
  P('ᴬˣ vi','vi','Outpost','Enemy Outpost','','Offensive'),P('ᴷˢメSAITAMA ツ','SAITAMA','Outpost','Outpost','','Defensive')],
 orders:[
  {title:'Full T1 Obelisk fast grab',lines:['Right lanes - Keeche','Left lanes - Myst']},
  {title:'Own Obelisk Rally',lines:['Right outer - Alist (Cavalry) ᴬˣGASOLINE Cavalry Garrison Join Rally','Left outer - AvDon (Infantry) ᴬˣsomeass Infantry Garrison Join Rally']},
  {title:'Enemy Obelisk Rally',lines:['Right inner - NANA (Infantry; break at Desert Altar; carry GC)','Left inner - Kenny (Cavalry; hit obelisk)']}],
 marks:[]});

const ROLE=AOO.role;
let S=SAMPLE(),version=0,published=false,dirty=false,saving=false,saveT=null,hist=[],sel=null,meId=null;
const canEdit=()=>ROLE==='admin';
const MEKEY='aoo-my-name';

/* ---------- the same limits as the server's clean_plan: a damaged or oversized plan never reaches the page ---------- */
function cleanPlan(d){if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('The plan is not valid.');
 const str=(v,n)=>typeof v==='string'?v.replace(/\0/g,'').trim().slice(0,n):typeof v==='number'&&isFinite(v)?String(v).slice(0,n):'';
 const num=(v,lo,hi)=>{if(typeof v!=='number'||!isFinite(v)||v<lo||v>hi)throw new Error('A map drawing is out of range.');return Math.round(v*10)/10};
 const arr=(v,max,what)=>{if(v==null)return[];if(!Array.isArray(v)||v.length>max)throw new Error('The plan has too many '+what+'.');return v};
 let teams=[...new Set((Array.isArray(d.teams)?d.teams:[]).slice(0,20).map(t=>str(t,40)).filter(Boolean))];
 if(!teams.length)teams=[...LANES,'Outpost','Substitute'];
 const players=arr(d.players,200,'players').map((p,i)=>{if(!p||typeof p!=='object')throw new Error('A player is not valid.');const ms=Array.isArray(p.marches)?p.marches:[];
  return {id:typeof p.id==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(p.id)?p.id:'p'+i,name:str(p.name,80)||'Unnamed',call:str(p.call,40),team:str(p.team,40),building:str(p.building,40),troop:str(p.troop,30),job:str(p.job,40),note:str(p.note,200),
   power:typeof p.power==='number'&&isFinite(p.power)?Math.max(0,Math.min(Math.round(p.power),1e12)):0,present:p.present!==false,marches:[0,1,2,3,4].map(j=>str(ms[j],120))}});
 const orders=arr(d.orders,50,'orders').map(o=>({title:str(o&&o.title,80)||'Order',lines:(Array.isArray(o&&o.lines)?o.lines:[]).slice(0,40).map(l=>str(l,200)).filter(Boolean)}));
 const K=['rally','garrison','teleport','target','text'],C=6000;
 const marks=arr(d.marks,400,'map drawings').map(m=>{if(!m||typeof m!=='object')throw new Error('A map drawing is not valid.');const base={color:str(m.color,20),label:str(m.label,60)};
  if(m.t==='mark'&&K.includes(m.kind))return {t:'mark',kind:m.kind,x:num(m.x,-C,C),y:num(m.y,-C,C),...base};
  if(m.t==='arrow'||m.t==='route'){if(!Array.isArray(m.pts)||m.pts.length<2||m.pts.length>60)throw new Error('An arrow or route is not valid.');
   return {t:m.t,pts:m.pts.map(q=>{if(!Array.isArray(q)||q.length!==2)throw new Error('A route point is not valid.');return [num(q[0],-C,C),num(q[1],-C,C)]}),...base}}
  throw new Error('A map drawing has an unknown type.')});
 /* the old team names Life, Desert, War and Sky are now the four lanes */
 if(teams.some(t=>TOLANE[t])){teams=[...new Set([...LANES,...teams.map(t=>lane(t,d.spawn))])];players.forEach(p=>{p.team=lane(p.team,d.spawn)});marks.forEach(m=>{m.color=lane(m.color,d.spawn)})}
 return {v:2,spawn:d.spawn==='seth'?'seth':'iset',teams,players,orders,marks}}

/* ---------- saving: admins edit on their device, then Publish writes one encrypted file to GitHub ---------- */
const DRAFT='aoo-admin-draft';
let conflict=false,lastData=null;
function changed(){if(!canEdit())return;dirty=true;try{localStorage.setItem(DRAFT,JSON.stringify({sha:AOO.sha,plan:S}))}catch(e){}
 $('#publish').hidden=false;$('#saveState').textContent='Not published yet: press Publish when you are done.'}
async function push(force){if(saving||(conflict&&!force))return;
 saving=true;let sent;try{S=cleanPlan(S);sent=JSON.stringify(S)}catch(e){saving=false;$('#saveState').textContent='Not published: '+e.message;return}$('#publish').disabled=true;$('#saveState').textContent='Publishing…';
 try{const file=await AOOStore.encrypt(JSON.parse(sent),AOO.pin);
  const r=await AOOStore.publish(AOO.token,file,force?AOO.liveSha:AOO.sha,'Update AOO plan');
  if(r.conflict){conflict=true;const live=await AOOStore.readAdmin(AOO.token);AOO.liveSha=live.sha;$('#saveState').textContent='Not published: another admin published a newer plan.';$('#conflict').showModal();return}
  AOO.sha=r.sha;published=true;lastData=file.data;
  if(JSON.stringify(S)===sent){dirty=false;try{localStorage.removeItem(DRAFT)}catch(e){}$('#publish').hidden=true}
  else try{localStorage.setItem(DRAFT,JSON.stringify({sha:AOO.sha,plan:S}))}catch(e){}
  $('#saveState').textContent='Published. Members see it within a few minutes.'}
 catch(e){$('#saveState').textContent='Not published: '+(e.message||'no connection')+' Your changes are kept on this device; press Publish again.'}
 finally{saving=false;$('#publish').disabled=false}}
function edit(fn){if(!canEdit())return;hist.push(JSON.stringify(S));if(hist.length>60)hist.shift();$('#undo').disabled=false;fn();changed();render()}
$('#undo').onclick=()=>{if(!hist.length)return;S=JSON.parse(hist.pop());$('#undo').disabled=!hist.length;changed();render()};
$('#publish').onclick=()=>push();
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
$('#cfKeep').onclick=async()=>{try{const live=await AOOStore.readAdmin(AOO.token);
  if(live.file&&!(await AOOStore.decrypt(live.file,AOO.pin))){$('#conflict').close();$('#saveState').textContent='Not published: another admin changed the PIN. Copy your changes, then Lock and open again with the new PIN.';return}
  AOO.liveSha=live.sha}catch(e){$('#saveState').textContent='Could not reach GitHub: '+(e.message||'')+' Try again.';return}
 $('#conflict').close();conflict=false;push(true)};
$('#conflict').addEventListener('cancel',e=>e.preventDefault());   /* Esc must not hide the choice */
$('#cfReload').onclick=async()=>{$('#conflict').close();conflict=false;dirty=false;try{localStorage.removeItem(DRAFT)}catch(e){}hist=[];$('#undo').disabled=true;await load(true)};

async function load(force){
 try{
  if(canEdit()){const r=await AOOStore.readAdmin(AOO.token);AOO.sha=r.sha;
   if(r.file){const p=await AOOStore.decrypt(r.file,AOO.pin);if(!p)throw new Error('The PIN does not open the published plan.');lastData=r.file.data;published=true;if(force||!dirty)S=cleanPlan(p)}
   else published=false}
  else{const f=await AOOStore.fetchPublished();
   if(f){if(f.data!==lastData){const p=await AOOStore.decrypt(f,AOO.pin);if(p){S=cleanPlan(p);lastData=f.data;published=true}else{AOO.lock('The alliance PIN has changed. Enter the new PIN.');return}}}
   else published=false}
  showState();render()}
 catch(e){$('#saveState').textContent='Could not load the plan: '+(e.message||'no connection')+' Reload to try again.'}}
function showState(){
 const none=!published&&!canEdit();
 $('#emptyPlan').hidden=!none;$('#planBody').hidden=none;
 if(!dirty)$('#publish').hidden=published||!canEdit();
 if(!published&&canEdit()&&!dirty)$('#saveState').textContent='Not published: members see nothing yet. This is the example plan; import your roster or press Publish.'}
/* Change PIN: refused while there are unpublished changes; the new PIN counts only once GitHub has the file */
AOO.changePin=async pin=>{
 if(dirty||conflict||saving)return 'Publish or undo your changes first, then change the PIN.';
 try{const file=await AOOStore.encrypt(cleanPlan(S),pin);
  const r=await AOOStore.publish(AOO.token,file,AOO.sha,'Change alliance PIN');
  if(r.conflict)return 'Another admin published a newer plan. Lock, open again, then change the PIN.';
  AOO.sha=r.sha;AOO.pin=pin;lastData=file.data;published=true;showState();
  $('#saveState').textContent='PIN changed and published. Share the new PIN; members need it within a few minutes.';return ''}
 catch(e){return 'The PIN was not changed: '+(e.message||'no connection')}};
/* members check for a newer plan every minute */
setInterval(()=>{if(!document.hidden&&!canEdit())load(false)},60000);
/* an admin's unpublished draft on this device survives a reload */
if(canEdit()){try{const d=JSON.parse(localStorage.getItem(DRAFT)||'null');if(d&&d.plan){d.plan=cleanPlan(d.plan);AOO.draft=d}}catch(e){try{localStorage.removeItem(DRAFT)}catch(x){}}}
function applyVars(root){root.querySelectorAll('[data-tc]').forEach(el=>el.style.setProperty('--tc',el.dataset.tc));root.querySelectorAll('[data-bg]').forEach(el=>{el.style.background=el.dataset.bg})}

/* ---------- derived ---------- */
const combat=()=>S.teams.filter(t=>t!=='Outpost'&&t!=='Substitute');
const roleOf=p=>[p.building,p.troop,p.job].filter(Boolean).join(' ');
const isLead=p=>/rally/i.test(p.job)&&!/join/i.test(p.job);
const isGar=p=>/garrison/i.test(p.job);
function teamWarn(t){const ps=S.players.filter(p=>p.team===t);const pr=ps.filter(p=>p.present);const w=[];if(!canEdit())return w;
 if(!combat().includes(t))return w;
 if(!pr.some(isLead))w.push(ps.some(isLead)?'Rally leader absent':'No rally leader');
 if(!pr.some(isGar))w.push(ps.some(isGar)?'Garrison lead absent':'No garrison lead');
 const ab=ps.length-pr.length;if(ab)w.push(ab+' absent');return w}

/* ---------- board ---------- */
function card(p){const ms=p.marches.some(Boolean)?p.marches.map((m,i)=>`<span class="${m?'':'e'}" title="March ${i+1}: ${esc(m||'not set')}"><b>${i+1}</b> ${esc(m||'not set')}</span>`).join(''):'<span class="none">Marches not set yet</span>';
 return `<button class="card${p.present?'':' abs'}${sel===p.id?' sel':''}${meId===p.id?' me':''}" data-id="${esc(p.id)}"${canEdit()?' draggable="true"':''}><div class="r1"><span class="n">${esc(p.name)}</span>${p.present?'':'<span class="tag">absent</span>'}<span class="p">${esc(fmt(p.power))}</span></div><div class="ro">${esc(roleOf(p)||'No role yet')}${p.note?' · '+esc(p.note):''}</div><div class="ms">${ms}</div></button>`}
function renderBoard(){
 const old=canEdit()&&S.players.some(p=>OLD4.includes(p.team));$('#lanefix').hidden=!old;
 const extra=[...new Set(S.players.map(p=>p.team).filter(t=>t&&!S.teams.includes(t)))];
 const teams=[...S.teams,...extra,''];
 /* phone: one lane at a time, picked in the tab bar (hidden on wider screens by CSS) */
 const shown=teams.filter(t=>t||S.players.some(p=>!p.team));if(tab!=='*'&&!shown.includes(tab))tab=shown[0]??'*';
 $('#lanetabs').innerHTML=shown.map(t=>{const n=S.players.filter(p=>p.present&&(p.team||'')===t).length;return `<button role="tab" data-tab="${esc(t)}" data-tc="${tcol(t)}" aria-selected="${t===tab}">${t?esc(t):'No team'} <b>${n}</b></button>`}).join('')+`<button role="tab" data-tab="*" aria-selected="${tab==='*'}">All</button>`;
 $('#board').innerHTML=teams.map(t=>{const ps=S.players.filter(p=>(p.team||'')===t);if(t===''&&!ps.length&&!sel)return '';
  const pr=ps.filter(p=>p.present).length;const w=teamWarn(t);
  return `<div class="team${sel?' tgt':''}${tab!=='*'&&t!==tab?' ph-hide':''}" data-team="${esc(t)}" data-tc="${tcol(t)}"><h3>${t?(LANES.includes(t)?esc(t)+' lane':(combat().includes(t)?'Team ':'')+esc(t)):'No team yet'}<small>${pr}${ps.length!==pr?' of '+ps.length:''} players</small></h3>${w.map(x=>`<div class="warn">${esc(x)}</div>`).join('')}${ps.map(card).join('')||'<div class="empty">Nobody here yet</div>'}${canEdit()?`<button class="addp" data-add="${esc(t)}">Add player${t?' to '+esc(t)+(LANES.includes(t)?' lane':''):''}</button>`:''}</div>`}).join('');
 applyVars($('#board'));applyVars($('#lanetabs'));renderMove();$('#boardhint').textContent=sel?'Pick a lane in the bar at the bottom, or tap a lane box, to move '+(S.players.find(p=>p.id===sel)?.call||'them')+'.':canEdit()?'Tap a player to edit their role and marches. Press and hold a player to move or remove them (or drag them on a computer). Add player at the bottom of each lane.':'Tap a player to see their five marches.';
}
function renderStats(){const pr=S.players.filter(p=>p.present);const tp=pr.reduce((a,p)=>a+(p.power||0),0);
 $('#stats').innerHTML=[[pr.length,pr.length>30?'joining (over 30)':'joining'],[S.players.length-pr.length,'absent'],[combat().length,'teams']].concat(tp?[[fmt(tp),'power joining']]:[]).map(([b,s])=>`<div class="stat"><b>${esc(b)}</b><span>${s}</span></div>`).join('');
 $('#names').innerHTML=S.players.map(p=>`<option value="${esc(p.call||p.name)}">`).join('')}
function renderOrders(){
 $('#obj').innerHTML=S.orders.map((o,i)=>canEdit()?`<div class="objc"><input data-o="${i}" data-f="title" value="${esc(o.title)}" aria-label="Order title" class="otitle"><textarea data-o="${i}" data-f="lines" aria-label="Order lines, one per line" class="olines">${esc(o.lines.join('\n'))}</textarea><button data-del="${i}" class="spaced">Remove</button></div>`:`<div class="objc"><h3>${esc(o.title)}</h3><ul>${o.lines.filter(Boolean).map(l=>`<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')||'<p class="note">No orders yet.</p>'}
const opts=(arr,v)=>`<option value=""></option>`+arr.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('')+(v&&!arr.includes(v)?`<option selected>${esc(v)}</option>`:'');
function renderRoster(){if(!canEdit())return;const q=$('#q').value.trim().toLowerCase();
 $('#roster tbody').innerHTML=S.players.filter(p=>!q||(p.name+' '+p.call).toLowerCase().includes(q)).map(p=>`<tr data-id="${esc(p.id)}"><td class="ck"><input type="checkbox" data-f="present"${p.present?' checked':''} aria-label="Joining"></td><td><input data-f="name" value="${esc(p.name)}" aria-label="Name"></td><td><input data-f="call" value="${esc(p.call)}" aria-label="Call name"></td><td><select data-f="team" aria-label="Team">${opts(S.teams,p.team)}</select></td><td><input data-f="building" list="dl-b" value="${esc(p.building)}" aria-label="Building"></td><td><input data-f="troop" list="dl-t" value="${esc(p.troop)}" aria-label="Troop"></td><td><input data-f="job" list="dl-j" value="${esc(p.job)}" aria-label="Job"></td><td><input data-f="note" value="${esc(p.note)}" aria-label="Note"></td><td><input data-f="power" inputmode="decimal" value="${esc(fmt(p.power))}" aria-label="Power"></td>${p.marches.map((m,i)=>`<td><input data-m="${i}" value="${esc(m)}" aria-label="March ${i+1}"></td>`).join('')}<td><button data-act="del" aria-label="Remove ${esc(p.name)}">Remove</button></td></tr>`).join('');
 $('#rosterN').textContent=S.players.length+' players, '+S.players.filter(p=>p.present).length+' joining'}
$('#dl-b').innerHTML=BUILD.map(x=>`<option value="${x}">`).join('');$('#dl-t').innerHTML=TROOP.map(x=>`<option value="${x}">`).join('');$('#dl-j').innerHTML=JOBS.map(x=>`<option value="${x}">`).join('');

function render(){renderStats();renderBoard();renderOrders();renderRoster();renderTp();renderMy();renderChecks();drawMap()}

let tab=LANES[0];
$('#lanetabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;renderBoard();$('#lanetabs').scrollIntoView({block:'start'})});
/* move bar: after a press and hold, one button per lane */
function renderMove(){const mb=$('#movebar');const p=sel&&S.players.find(x=>x.id===sel);mb.hidden=!p;if(!p)return;
 const ts=[...S.teams,''].filter(t=>t!==(p.team||''));
 mb.innerHTML=`<p>Move <b>${esc(p.call||p.name)}</b> to:</p><div>${ts.map(t=>`<button data-mv="${esc(t)}" data-tc="${tcol(t)}">${t?esc(t)+(LANES.includes(t)?' lane':''):'No team'}</button>`).join('')}<button data-mv-cancel="1">Cancel</button><button class="danger" data-mv-del="1">Remove player</button></div>`;applyVars(mb);
 const first=mb.querySelector('button');if(first)first.focus({preventScroll:true})}
$('#movebar').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!sel)return;
 if(b.dataset.mvCancel){sel=null;render();return}
 if(b.dataset.mvDel){const id=sel,nm=S.players.find(x=>x.id===id)?.name||'Player';sel=null;edit(()=>{S.players=S.players.filter(x=>x.id!==id)});$('#saveState').textContent=nm+' removed. Press Undo to bring them back, or Publish when ready.';return}const id=sel,t=b.dataset.mv;sel=null;edit(()=>{S.players.find(x=>x.id===id).team=t});
 $('#saveState').textContent='Moved to '+(t?t+(LANES.includes(t)?' lane':''):'no team')+'. Press Publish when the plan is ready.'});
/* drag and drop with a mouse */
let dragId=null;
$('#board').addEventListener('dragstart',e=>{const c=e.target.closest('.card');if(!c||!canEdit())return;clearTimeout(pressT);dragId=c.dataset.id;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',dragId)}catch(x){}});
$('#board').addEventListener('dragover',e=>{if(!dragId)return;const t=e.target.closest('.team');if(t){e.preventDefault();$('#board').querySelectorAll('.team.drop').forEach(x=>{if(x!==t)x.classList.remove('drop')});t.classList.add('drop')}});
$('#board').addEventListener('drop',e=>{const t=e.target.closest('.team');if(!dragId||!t)return;e.preventDefault();const id=dragId;dragId=null;const p=S.players.find(x=>x.id===id);if(p&&p.team!==t.dataset.team)edit(()=>{p.team=t.dataset.team});else render()});
$('#board').addEventListener('dragend',()=>{dragId=null;$('#board').querySelectorAll('.team.drop').forEach(x=>x.classList.remove('drop'))});
/* board: tap opens a player; press and hold picks them up to move to another team */
let held=false,pressT=null;
$('#board').addEventListener('pointerdown',e=>{const c=e.target.closest('.card');held=false;if(!c||!canEdit())return;pressT=setTimeout(()=>{sel=c.dataset.id;held=true;render()},550)});
['pointerup','pointercancel','pointerleave'].forEach(ev=>$('#board').addEventListener(ev,()=>clearTimeout(pressT)));
$('#board').addEventListener('click',e=>{if(held){held=false;return}
 const ad=e.target.closest('[data-add]');if(ad&&canEdit()){sel=null;const np=P('New player','',ad.dataset.add,'','','');newId=np.id;edit(()=>S.players.push(np));openPlayer(np.id);$('#f-name').select();return}
const c=e.target.closest('.card');
 if(sel){const t=e.target.closest('.team');if(c&&c.dataset.id===sel){sel=null;render();return}
  if(t){const id=sel;sel=null;edit(()=>{S.players.find(x=>x.id===id).team=t.dataset.team});return}}
 if(c)openPlayer(c.dataset.id)});
$('#board').addEventListener('contextmenu',e=>{if(e.target.closest('.card')&&canEdit())e.preventDefault()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sel){sel=null;render()}});

/* player dialog */
let pdId=null;
function openPlayer(id){const p=S.players.find(x=>x.id===id);if(!p)return;pdId=id;
 $('#pdT').textContent=p.name;$('#pdSub').textContent=(p.team?'Team '+p.team:'No team')+(roleOf(p)?' · '+roleOf(p):'')+(p.present?'':' · absent');
 if(canEdit()){
  $('#pdBody').innerHTML=`<div class="fgrid"><label>Name<input id="f-name" value="${esc(p.name)}"></label><label>Call name<input id="f-call" value="${esc(p.call)}"></label><label>Lane or team<select id="f-team">${opts(S.teams,p.team)}</select></label><label>Power<input id="f-power" inputmode="decimal" value="${esc(fmt(p.power))}"></label><label>Building<input id="f-building" list="dl-b" value="${esc(p.building)}"></label><label>Troop<input id="f-troop" list="dl-t" value="${esc(p.troop)}"></label><label>Job<input id="f-job" list="dl-j" value="${esc(p.job)}"></label><label>Joining<select id="f-present"><option value="1"${p.present?' selected':''}>Yes</option><option value="0"${p.present?'':' selected'}>No, absent</option></select></label><label class="full">Note<input id="f-note" value="${esc(p.note)}"></label>${p.marches.map((m,i)=>`<label class="full">March ${i+1}<input id="f-m${i}" value="${esc(m)}" placeholder="e.g. Cavalry rally on Sky Altar"></label>`).join('')}</div>`;
 }else{
  $('#pdBody').innerHTML=`<div class="marchview">${p.marches.map((m,i)=>`<div><b>${i+1}</b><span>${esc(m||'Not set yet')}</span></div>`).join('')}</div>${p.note?`<p>${esc(p.note)}</p>`:''}`;
 }
 $('#pd').showModal()}
$('#pdClose').onclick=()=>$('#pd').close();
/* a player added from a lane box and closed without saving is taken away again */
let newId=null;$('#pd').addEventListener('close',()=>{if(newId){const id=newId;newId=null;S.players=S.players.filter(x=>x.id!==id);if(hist.length)hist.pop();$('#undo').disabled=!hist.length;changed();render()}});
$('#pdSave').onclick=()=>{const id=pdId;newId=null;edit(()=>{const p=S.players.find(x=>x.id===id);['name','call','team','building','troop','job','note'].forEach(k=>p[k]=$('#f-'+k).value.trim());p.power=num($('#f-power').value);p.present=$('#f-present').value==='1';p.marches=[0,1,2,3,4].map(i=>$('#f-m'+i).value.trim())});$('#pd').close()};
$('#pdDel').onclick=()=>{const id=pdId;newId=null;edit(()=>{S.players=S.players.filter(x=>x.id!==id)});$('#pd').close()};

/* find me: a member types their name and gets their card; the name is remembered on this device */
function findMe(open){const v=$('#me').value.trim().toLowerCase();if(!v){meId=null;try{localStorage.removeItem(MEKEY)}catch(e){}render();return}
 const p=S.players.find(x=>(x.call||'').toLowerCase()===v||x.name.toLowerCase()===v)||S.players.find(x=>x.name.toLowerCase().includes(v)||(x.call||'').toLowerCase().includes(v));
 meId=p?p.id:null;render();
 if(p){try{localStorage.setItem(MEKEY,$('#me').value.trim())}catch(e){}if(open)setView('me')}
 else $('#saveState').textContent='No player matches that name. Try your call name.'}
$('#me').addEventListener('change',()=>findMe(true));
$('#meGo').onclick=()=>findMe(true);
try{const n=localStorage.getItem(MEKEY);if(n)$('#me').value=n}catch(e){}

/* roster edits */
$('#roster').addEventListener('change',e=>{const tr=e.target.closest('tr');if(!tr)return;const id=tr.dataset.id,f=e.target.dataset.f,m=e.target.dataset.m,val=e.target.type==='checkbox'?e.target.checked:e.target.value;
 edit(()=>{const p=S.players.find(x=>x.id===id);if(m!==undefined)p.marches[+m]=val.trim();else if(f==='power')p.power=num(val);else if(f==='present')p.present=val;else p[f]=String(val).trim()})});
$('#roster').addEventListener('click',e=>{const b=e.target.closest('[data-act=del]');if(!b)return;const id=b.closest('tr').dataset.id;edit(()=>{S.players=S.players.filter(x=>x.id!==id)})});
$('#q').oninput=renderRoster;
$('#add').onclick=()=>{edit(()=>S.players.unshift(P('New player','','','','','')));$('#roster tbody input[data-f=name]')?.select()};
$('#allin').onclick=()=>edit(()=>S.players.forEach(p=>p.present=true));

/* orders edits */
$('#obj').addEventListener('change',e=>{const i=e.target.dataset.o;if(i===undefined)return;const f=e.target.dataset.f,v=e.target.value;edit(()=>{S.orders[+i][f]=f==='lines'?v.split('\n').map(s=>s.trim()).filter(Boolean):v.trim()})});
$('#obj').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(b)edit(()=>S.orders.splice(+b.dataset.del,1))});
$('#addobj').onclick=()=>edit(()=>S.orders.push({title:'New order',lines:[]}));

$('#tolanes').onclick=()=>edit(()=>{const L=t=>lane(t,S.spawn);S.teams=[...new Set([...LANES,...S.teams.map(L)])];S.players.forEach(p=>{p.team=L(p.team)});S.marks.forEach(k=>{k.color=L(k.color)})});
/* fill gaps: with players absent, move joining substitutes and players without a team into the thinnest teams */
$('#autofill').onclick=()=>{let moved=0;edit(()=>{const C=combat();const pool=S.players.filter(p=>p.present&&(!p.team||p.team==='Substitute')).sort((a,b)=>(b.power||0)-(a.power||0));
 const total=S.players.filter(p=>p.present&&(C.includes(p.team)||!p.team||p.team==='Substitute')).length;const target=Math.min(10,Math.ceil(total/C.length));
 const count=t=>S.players.filter(p=>p.present&&p.team===t).length;
 while(pool.length){const t=C.slice().sort((a,b)=>count(a)-count(b))[0];if(pool[0].team==='Substitute'&&count(t)>=target)break;pool.shift().team=t;moved++}});
 $('#saveState').textContent=moved?`Moved ${moved} player${moved>1?'s':''} into teams.`:'No gaps to fill: every team is at its share of joining players.'};

/* ---------- map ---------- */
const COL={obel:'#d9a93b',post:'#a77a4a',war:'#d2412a',life:'#2e9f6c',desert:'#e08a2c',sky:'#3d8fe0',ark:'#e6b84a',iset:'#3a63d8',seth:'#d2412a',plat:'#cdbb93'};
const BLD=[[1060,215,'obel',''],[218,640,'obel',''],[1705,690,'obel',''],[826,1205,'obel',''],
 [687,255,'post','i'],[355,430,'post','i'],[668,470,'post','i'],[1237,898,'post','s'],[1572,896,'post','s'],[1242,1127,'post','s'],
 [548,742,'war','i'],[1355,643,'war','s'],[488,1162,'life','s'],[1354,255,'life','i'],
 [822,932,'desert','s'],[1080,463,'desert','i'],[245,922,'sky','i'],[1630,432,'sky','s'],[945,700,'ark','']];
const RINGS=[[262,172,232,138,'iset','i'],[1712,1262,262,208,'seth','s']];
const RIDGES=[[[682,680],[972,866]],[[952,574],[1232,738]]];
const SHORT={obel:'Obelisk',post:'Outpost',war:'War',life:'Life',desert:'Desert',sky:'Sky',ark:'Ark'};
const NAME={obel:'Obelisk',post:'Outpost',war:'Shrine of War',life:'Shrine of Life',desert:'Desert Altar',sky:'Sky Altar',ark:'Ark of Osiris'};
const CODE={war:'A1',desert:'A2',sky:'A3',life:'A4'};const ABBR={war:'SoW',desert:'DA',sky:'SA',life:'SoL'};
const bLabel=k=>CODE[k]+' '+NAME[k]+' ('+ABBR[k]+')';const HOLD={war:'War',desert:'Desert',sky:'Sky',life:'Life'};
$('#key').innerHTML=[['obel','Obelisk (teleport)'],['post','Outpost'],['war','Shrine of War'],['life','Shrine of Life'],['desert','Desert Altar'],['sky','Sky Altar'],['ark','Ark of Osiris']].map(([k,n])=>`<span><i data-bg="${COL[k]}"></i>${n}</span>`).join('')+'<span><i class="ring ours"></i>Blue outline: our side</span><span><i class="ring enemy"></i>Red outline: enemy side</span>';
applyVars($('#key'));
const shade=(h,f)=>{const n=parseInt(h.slice(1),16);return '#'+[n>>16,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0')).join('')};
const pts=a=>a.map(p=>p.map(n=>(+n).toFixed(1)).join(',')).join(' ');
function prism(px,py,w,h,col){const t=py-h;return `<polygon points="${pts([[px-w,t],[px,t+w/2],[px,py+w/2],[px-w,py]])}" fill="${shade(col,.8)}"/><polygon points="${pts([[px,t+w/2],[px+w,t],[px+w,py],[px,py+w/2]])}" fill="${shade(col,.6)}"/><polygon points="${pts([[px,t-w/2],[px+w,t],[px,t+w/2],[px-w,t]])}" fill="${shade(col,1.06)}"/><polyline points="${pts([[px-w,t],[px,t+w/2],[px+w,t]])}" fill="none" stroke="${shade(col,1.3)}" stroke-width=".6"/>`}
function roof(px,py,w,h,r,col){const t=py-h;return `<polygon points="${pts([[px-w,t],[px,t+w/2],[px,t-r]])}" fill="${shade(col,.9)}"/><polygon points="${pts([[px,t+w/2],[px+w,t],[px,t-r]])}" fill="${shade(col,.65)}"/>`}
function building(k,px,py){
 if(k==='obel')return prism(px,py,13,4,COL.plat)+prism(px,py-4,6,38,COL.obel)+roof(px,py-4,6,38,10,COL.obel);
 if(k==='post')return prism(px,py,13,4,COL.plat)+prism(px,py-4,10,9,COL.post)+roof(px,py-4,10,9,9,shade(COL.post,.85));
 if(k==='war')return prism(px,py,16,4,COL.plat)+prism(px,py-4,11,16,COL.war)+roof(px,py-4,11,16,12,shade(COL.war,.85));
 if(k==='life')return prism(px,py,16,4,COL.plat)+prism(px,py-4,11,12,COL.life)+`<ellipse cx="${px}" cy="${py-16}" rx="10" ry="6" fill="${shade(COL.life,1.2)}"/><ellipse cx="${px}" cy="${py-19}" rx="6" ry="5" fill="${shade(COL.life,1.4)}"/>`;
 if(k==='desert'||k==='sky')return prism(px,py,16,4,COL.plat)+prism(px,py-4,12,6,COL[k])+prism(px,py-10,6,8,shade(COL[k],1.15));
 return prism(px,py,30,5,COL.plat)+prism(px,py-5,22,4,shade(COL.plat,.9))+prism(px,py-9,12,11,COL.ark)+prism(px,py-20,13,3,shade(COL.ark,1.12))}
/* the ground never changes, so it is built once */
function ground(){let o=`<defs>
<marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
<rect x="-1200" y="-1000" width="4400" height="3300" fill="#dcbb88"/>`;
 let g='';for(let c=-3000;c<=5000;c+=110){g+=`M${c} -1000L${c-3300/0.62} 2300M${c} -1000L${c+3300/0.62} 2300`}
 o+=`<path d="${g}" stroke="#c39b67" stroke-width="2" opacity=".42" fill="none"/>`;
 [[420,560,260,60],[1500,980,300,70],[1180,1180,220,48],[700,1060,180,40],[1480,180,240,52]].forEach(([x,y,rx,ry])=>o+=`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#ecd3a4" opacity=".55"/><ellipse cx="${x+20}" cy="${y+ry*.6}" rx="${rx*.9}" ry="${ry*.4}" fill="#c49c66" opacity=".25"/>`);
 RIDGES.forEach(([a,b])=>{const n=[-(b[1]-a[1]),b[0]-a[0]],l=Math.hypot(...n),w=24,ox=n[0]/l*w,oy=n[1]/l*w;const top=[[a[0]+ox,a[1]+oy-20],[b[0]+ox,b[1]+oy-20],[b[0]-ox,b[1]-oy-20],[a[0]-ox,a[1]-oy-20]];const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  o+=`<ellipse cx="${mx+10}" cy="${my+26}" rx="${l/2+20}" ry="34" transform="rotate(${ang} ${mx+10} ${my+26})" fill="#000" opacity=".1"/><polygon points="${pts(top.map(p=>[p[0],p[1]+32]))}" fill="#93714a"/><polygon points="${pts([top[2],top[3],[top[3][0],top[3][1]+32],[top[2][0],top[2][1]+32]])}" fill="#a98657"/><polygon points="${pts(top)}" fill="#c99e66" stroke="#e7c896" stroke-width="2"/>`;
  for(let i=1;i<6;i++){const t=i/6,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t-20;o+=prism(x+((i%2)?8:-8),y+4,9,10+(i*7%9),'#b8915e')}});
 RINGS.forEach(([cx,cy,rx,ry,k])=>{o+=`<ellipse cx="${cx}" cy="${cy+14}" rx="${rx}" ry="${ry}" fill="none" stroke="#7f6038" stroke-width="32"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${COL[k]}" fill-opacity=".13" stroke="#c39566" stroke-width="32"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#e2bd8a" stroke-width="3" stroke-dasharray="18 14"/><ellipse cx="${cx}" cy="${cy}" rx="${rx-24}" ry="${ry-24}" fill="none" stroke="${COL[k]}" stroke-width="7"/>`;
  for(let a=0;a<12;a++){const t=a/12*Math.PI*2;o+=prism(cx+Math.cos(t)*rx,cy+Math.sin(t)*ry+8,12,18,'#b48857')}});
 return o}
const GROUND=ground();
const FULL={x:0,y:0,w:2000,h:1530};let view={...FULL};
if(innerWidth<700)view={x:0,y:-235,w:2000,h:2000};
let tool='move',tcolor='Left outer',draft=null,drag=null,showL=true,showP=true;
const MARKS={rally:c=>`<path d="M-2 -46V8" stroke="#3b2a14" stroke-width="5"/><path d="M0 -46L36 -34L0 -22Z" fill="${c}" stroke="#fff" stroke-width="2.5"/>`,
 garrison:c=>`<path d="M0 -44L28 -36V-14C28 2 14 12 0 18C-14 12 -28 2 -28 -14V-36Z" fill="${c}" stroke="#fff" stroke-width="3"/><path d="M0 -30V4M-12 -14H12" stroke="#fff" stroke-width="4"/>`,
 teleport:c=>`<ellipse rx="34" ry="18" fill="none" stroke="${c}" stroke-width="5"/><ellipse rx="20" ry="10" fill="none" stroke="#fff" stroke-width="4"/><ellipse rx="8" ry="4" fill="${c}"/>`,
 target:c=>`<circle r="24" fill="none" stroke="${c}" stroke-width="6"/><path d="M-34 0H34M0 -34V34" stroke="${c}" stroke-width="5"/><circle r="7" fill="#fff" stroke="${c}" stroke-width="3"/>`,
 text:()=>''};
const HINT={move:'Drag a marker, arrow or route to move it, or drag the ground to pan.',rally:'Tap the map to place a rally flag.',garrison:'Tap the map to place a garrison shield.',teleport:'Tap the map to mark a teleport spot.',target:'Tap the map to mark a target.',text:'Type the text in Label, then tap the map.',arrow:'Press and drag from start to end to draw an arrow.',route:'Tap each turn of the route, then tap Finish route.',erase:'Tap a marker, arrow or route to delete it.'};
function drawMap(){
 const our=S.spawn==='seth'?'s':'i';
 $('#sp-iset').setAttribute('aria-pressed',our==='i');$('#sp-seth').setAttribute('aria-pressed',our==='s');
 $('#sp-iset').disabled=$('#sp-seth').disabled=!canEdit();
 let o='';const labels=[];const px=svgEl.getBoundingClientRect().width||1000;const upx=view.w/px;
 const fs=Math.max(28,Math.min(80,upx*12.5));const short=upx>2.6;
 const lanes=LANES.filter(t=>S.teams.includes(t));
 const sp=S.spawn==='seth'?'seth':'iset';const home=RINGS.find(q=>q[5]===our);
 /* a lane is the area around one of our buildings, reached from our spawn */
 lanes.forEach(t=>{const b=BLD.find(q=>q[2]===LANEB[sp][t]&&q[3]===our);if(!b)return;const c=tcol(t);
  o+=(phase||focusId?'':`<path d="M${home[0]} ${home[1]}L${b[0]} ${b[1]}" fill="none" stroke="${c}" stroke-width="40" stroke-opacity=".28" stroke-linecap="round"/><path d="M${home[0]} ${home[1]}L${b[0]} ${b[1]}" fill="none" stroke="${shade(c,.8)}" stroke-width="6" stroke-dasharray="22 16" stroke-opacity=".8"/>`)+`<ellipse class="lanezone" cx="${b[0]}" cy="${b[1]+10}" rx="170" ry="100" fill="${c}" fill-opacity=".3" stroke="${shade(c,.75)}" stroke-width="7" stroke-dasharray="26 14"/>`});
 RINGS.forEach(([cx,cy,rx,ry,k,sd])=>labels.push({x:cx,y:cy-20,nm:(k==='iset'?'Iset':'Seth')+(short?'':' spawn')+(sd===our?' (us)':' (enemy)'),ring:COL[k],big:true}));
 BLD.map(([x,y,k,sd])=>({x,y,k,sd})).sort((a,b)=>a.y-b.y).forEach(b=>{const ours=b.sd===our;
  const full=b.k==='post'?(b.sd==='i'?'Outpost of Iset':'Outpost of Seth'):NAME[b.k];const nm=short?(CODE[b.k]&&ours?CODE[b.k]+' ':'')+SHORT[b.k]:(CODE[b.k]&&ours?bLabel(b.k):full);
  o+=`<g transform="translate(${b.x} ${b.y}) scale(2.8) translate(${-b.x} ${-b.y})"><title>${esc(nm)}</title><ellipse cx="${b.x+4}" cy="${b.y+6}" rx="26" ry="11" fill="#5a3e1b" opacity=".18"/>${building(b.k,b.x,b.y)}</g>`;
  const team=lanes.length?(ours?lanes.find(t=>LANEB[sp][t]===b.k)||null:null):ours&&HOLD[b.k]&&S.teams.includes(HOLD[b.k])?HOLD[b.k]:null;
  labels.push({x:b.x,y:b.y+26+(b.k==='ark'?50:0),nm,ring:!b.sd?(b.k==='ark'?COL.ark:'#8a6a40'):ours?'#3a63d8':'#d2412a',big:b.k==='ark',team})});
 if(showL)labels.forEach(l=>{const w=l.nm.length*fs*0.58+fs,h=fs*1.5;
  o+=`<g pointer-events="none"><rect x="${l.x-w/2}" y="${l.y}" width="${w}" height="${h}" rx="${fs*.4}" fill="#fffdf7" stroke="${l.ring}" stroke-width="${(l.big?.22:.16)*fs}"/><text x="${l.x}" y="${l.y+h/2+fs*.36}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#14110b">${esc(l.nm)}</text>`;
  if(l.team){const n=S.players.filter(p=>p.present&&p.team===l.team).length;const t=(short||LANES.includes(l.team)?'':'Team ')+l.team+(LANES.includes(l.team)&&!short?' lane':'')+' · '+n;const bf=fs*.86,tw=t.length*bf*0.6+bf;o+=`<rect x="${l.x-tw/2}" y="${l.y+h+fs*.2}" width="${tw}" height="${bf*1.45}" rx="${bf*.72}" fill="${shade(tcol(l.team),.78)}" stroke="#fff" stroke-width="${bf*.1}"/><text x="${l.x}" y="${l.y+h+fs*.2+bf*1.03}" text-anchor="middle" font-size="${bf}" font-weight="700" fill="#fff">${esc(t)}</text>`}
  o+='</g>'});
 if(phase)o+=phaseSvg(our);
 if(focusId)o+=marchSvg(focusId,our);
 if(showP)S.marks.forEach((m,i)=>o+=markSvg(m,i));
 if(draft)o+=markSvg(draft,-1);
 const svg=$('#aoomap');if(!svg.querySelector('#dyn'))svg.innerHTML=GROUND+'<g id="dyn"></g>';svg.querySelector('#dyn').innerHTML=o;svg.setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.h}`);
 $('#maphint').textContent=canEdit()?HINT[tool]:'Drag to pan, use + and − to zoom.';
}
/* ---------- screens: My plan, Map, Lanes, Edit (admins) ---------- */
const VKEY='aoo-view';
function setView(v){if(v==='edit'&&!canEdit())v='lanes';document.body.dataset.v=v;try{sessionStorage.setItem(VKEY,v)}catch(e){}
 $('#views').querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));if(v==='map')drawMap();scrollTo(0,0)}
$('#views').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)setView(b.dataset.v)});
/* where a lane's people go: its building for our spawn */
function laneHome(t){const our=S.spawn==='seth'?'s':'i';const k=LANES.includes(t)?LANEB[S.spawn==='seth'?'seth':'iset'][t]:null;return k?{k,label:bLabel(k)}:null}
/* teleport order. When the roster says it (a * in the name = first teleport, "TP 48:50" in the note or job = teleport at that battle-clock time; owner's lineup, 27 Dec 2026):
   wave 1 = every starred player, then one wave per TP time, latest clock first, then the rest when a slot opens.
   Otherwise: wave 1 = 8 slots when the first obelisk falls (rally leaders, then garrison leads, lane by lane), then 2 every 5 minutes (owner, 15 Dec 2026). */
const tpTime=p=>{const m=/\btp\s*(\d{1,2}):(\d{2})\b/i.exec((p.note||'')+' '+(p.job||''));return m?{t:m[1].padStart(2,'0')+':'+m[2],s:+m[1]*60+ +m[2]}:null};
const tpFirst=p=>/\*/.test(p.name||'');
function tpRank(pr){const lanes=LANES.filter(t=>S.teams.includes(t));const used=new Set(),out=[];
 const take=p=>{if(p&&!used.has(p.id)){used.add(p.id);out.push(p)}};
 lanes.forEach(t=>take(pr.find(p=>p.team===t&&isLead(p))));lanes.forEach(t=>take(pr.find(p=>p.team===t&&isGar(p))));
 let more=true;while(more){more=false;lanes.forEach(t=>{const p=pr.find(q=>q.team===t&&!used.has(q.id)&&(isGar(q)||/\bgc\b/i.test(q.job)));if(p){take(p);more=true}})}
 pr.filter(p=>!used.has(p.id)).sort((a,b)=>(b.power||0)-(a.power||0)).forEach(take);return out}
function tpOrder(){const pr=S.players.filter(p=>p.present&&p.team!=='Substitute');
 if(pr.some(p=>tpFirst(p)||tpTime(p))){const first=tpRank(pr.filter(tpFirst));const timed=pr.filter(p=>!tpFirst(p)&&tpTime(p));const rest=tpRank(pr.filter(p=>!tpFirst(p)&&!tpTime(p)));
  const times=[...new Set(timed.map(p=>tpTime(p).s))].sort((a,b)=>b-a);const out=[];
  first.forEach(p=>out.push({p,wave:1,when:'first teleport, when the first obelisk is captured'}));
  times.forEach((t,i)=>tpRank(timed.filter(p=>tpTime(p).s===t)).forEach(p=>out.push({p,wave:(first.length?2:1)+i,when:'at '+tpTime(p).t+' on the battle clock'})));
  const w=(first.length?1:0)+times.length+1;rest.forEach(p=>out.push({p,wave:w,when:'when a teleport slot opens'}));
  return out.map((x,i)=>({...x,slot:i+1}))}
 return tpRank(pr).map((p,i)=>{const w=i<8?1:2+Math.floor((i-8)/2);return {p,slot:i+1,wave:w,when:w===1?'when the first obelisk is captured':`${(w-1)*5} minutes after that`}})}
const tpWhere=p=>{const h=laneHome(p.team);return h?h.label:p.team==='Outpost'?'your outpost (see orders)':'ask your admin'};
function renderTp(){const L=tpOrder();let last=0;
 $('#tplist').innerHTML=L.length?L.map(x=>{const head=x.wave!==last?`<li class="wave"><b>Wave ${x.wave}</b> <span>${x.when}</span></li>`:'';last=x.wave;
  return head+`<li class="${x.p.id===meId?'me':''}" data-tc="${tcol(x.p.team)}"><b>${x.slot}</b><span class="n">${esc(x.p.call||x.p.name)}</span><span class="t">${esc(x.p.team||'No team')}</span><span class="d">to ${esc(tpWhere(x.p))}</span></li>`}).join(''):'<li class="empty">Nobody is joining yet.</li>';applyVars($('#tplist'))}
function renderMy(){const box=$('#mycard');const p=meId&&S.players.find(x=>x.id===meId);
 if(!p){box.innerHTML='<p class="note">Type your name above and press This is me. This phone remembers it.</p>';return}
 const h=laneHome(p.team);const tp=tpOrder().find(x=>x.p.id===p.id);const def=!!h&&/outer/i.test(p.team)&&defender(p.team)===p;const our=S.spawn==='seth'?'s':'i';
 const place=m=>{const t=marchTarget(m,p,our,0);if(!t)return '';const k=t[2];return k==='ark'?'Ark of Osiris':k==='obel'?'Obelisk':k==='post'?'Outpost':(t[3]===our&&CODE[k]?bLabel(k):'enemy '+NAME[k])};
 box.innerHTML=`<div class="mine" data-tc="${tcol(p.team)}"><div class="mh"><span class="n">${esc(p.name)}</span><span class="lane">${p.team?esc(p.team)+(LANES.includes(p.team)?' lane':''):'No team yet'}</span></div>
  <dl><dt>Your building</dt><dd>${h?esc(h.label):'None'}</dd><dt>Role</dt><dd>${esc(roleOf(p)||'Not set yet')}</dd>
  <dt>Teleport</dt><dd>${tp?`Wave ${tp.wave}, slot ${tp.slot}, ${tp.when}, to ${esc(tpWhere(p))}`:p.present?'Not in the teleport order':'You are marked absent'}</dd>
  <dt>Phase 3</dt><dd>${def?'Stay and defend '+esc(h.label):'Go to the Ark of Osiris'}</dd></dl>
  <ol class="marches">${p.marches.map((m,i)=>`<li class="${m?'':'e'}"><b>${i+1}</b><span>${esc(m||'Not set yet')}</span>${m&&place(m)?`<em>to ${esc(place(m))}</em>`:''}</li>`).join('')}</ol>
  <div class="row"><button class="pri" id="myMap">Show my marches on the map</button><button id="notMe">Not me</button></div></div>`;
 applyVars(box);$('#myMap').onclick=()=>{focusId=p.id;phase=0;$('#phases').querySelectorAll('[data-ph]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.ph==='0'));setView('map')};
 $('#notMe').onclick=()=>{$('#me').value='';findMe(false);$('#me').focus()}}
function renderChecks(){if(!canEdit())return;const c=[];
 LANES.filter(t=>S.teams.includes(t)).forEach(t=>{const w=teamWarn(t);if(w.length)c.push(`<b>${esc(t)} lane</b>: ${w.map(esc).join(', ')}`)});
 const none=S.players.filter(p=>p.present&&!p.team).length;if(none)c.push(`${none} joining player${none>1?'s have':' has'} no lane`);
 const nm=S.players.filter(p=>p.present&&!p.marches.some(Boolean)).length;if(nm)c.push(`${nm} joining player${nm>1?'s have':' has'} no marches set`);
 $('#checks').innerHTML=c.length?c.map(x=>`<li>${x}</li>`).join(''):'<li class="ok">Every lane has a rally leader and a garrison lead.</li>'}
/* ---------- automatic moves ---------- */
/* by phase: 1 each lane takes the obelisk or outpost nearest its building, 2 the lane's building, 3 every lane goes to the Ark, outer lanes leave one defender */
let phase=0,focusId=null;
const ourB=(k,our)=>BLD.find(q=>q[2]===k&&q[3]===our);
const near=(x,y,f)=>BLD.filter(f).sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y))[0];
const P1=new Map();
function laneSteps(t,our){const sp=our==='s'?'seth':'iset';const home=RINGS.find(q=>q[5]===our);const b=ourB(LANEB[sp][t],our);if(!b)return null;
 if(!P1.has(our+t)){/* outer lanes pick first; no two lanes share a first target */const taken=[];['Left outer','Right outer','Left inner','Right inner'].forEach(l=>{const lb=ourB(LANEB[sp][l],our);if(!lb)return;const f=near(lb[0],lb[1],q=>(q[2]==='obel'||(q[2]==='post'&&q[3]===our))&&!taken.includes(q));taken.push(f);P1.set(our+l,f)})}
 const first=P1.get(our+t);if(!first)return null;
 const ark=BLD.find(q=>q[2]==='ark');
 return [[home[0],home[1]],[first[0],first[1]],[b[0],b[1]],[ark[0],ark[1]]]}
/* phase 3: outer lanes leave one player to defend their building (owner, 15 Dec 2026): the garrison lead, else the lowest power */
function defender(t){const ps=S.players.filter(p=>p.present&&p.team===t);return ps.find(isGar)||ps.slice().sort((a,b)=>(a.power||0)-(b.power||0))[0]||null}
function arrow(a,b,c,n,faint){if(a[0]===b[0]&&a[1]===b[1])return `<circle cx="${b[0]}" cy="${b[1]+8}" r="58" fill="none" stroke="${c}" stroke-width="10" stroke-dasharray="18 12" opacity="${faint?.35:1}"/>`;
 const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,s=[a[0]+ux*40,a[1]+uy*40],e=[b[0]-ux*55,b[1]-uy*55];const mx=(s[0]+e[0])/2-uy*40,my=(s[1]+e[1])/2+ux*40;
 const d=`M${s[0].toFixed(0)} ${s[1].toFixed(0)}Q${mx.toFixed(0)} ${my.toFixed(0)} ${e[0].toFixed(0)} ${e[1].toFixed(0)}`;
 return `<g opacity="${faint?.35:1}" pointer-events="none"><path d="${d}" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round" marker-end="url(#ah)"/>${n?`<circle cx="${mx.toFixed(0)}" cy="${my.toFixed(0)}" r="30" fill="${c}" stroke="#fff" stroke-width="5"/><text x="${mx.toFixed(0)}" y="${(my+11).toFixed(0)}" text-anchor="middle" font-size="32" font-weight="700" fill="#fff">${n}</text>`:''}</g>`}
function phaseSvg(our){let o='';LANES.filter(t=>S.teams.includes(t)).forEach(t=>{const st=laneSteps(t,our);if(!st)return;const c=shade(tcol(t),.85);
 for(let i=1;i<=3;i++){if(phase!==4&&i>phase)break;o+=arrow(st[i-1],st[i],c,i,phase!==4&&i<phase)}
 if(phase===2||phase===4){const [x,y]=st[2];o+=`<g pointer-events="none" transform="translate(${x-80} ${y+70})">${MARKS.teleport(c)}<text y="-26" text-anchor="middle" font-size="24" font-weight="700" fill="#14110b">TP</text></g>`}
 if((phase===3||phase===4)&&/outer/i.test(t)){const d=defender(t);const [x,y]=st[2];const lab=d?esc(d.call||d.name)+' defends':'1 defends';const w=lab.length*15+60;
  o+=`<g pointer-events="none" transform="translate(${x+70} ${y-60})">${MARKS.garrison(c)}<rect x="34" y="-34" width="${w}" height="44" rx="12" fill="#fffdf7" stroke="${c}" stroke-width="5"/><text x="${34+w/2}" y="-4" text-anchor="middle" font-size="26" font-weight="700" fill="#14110b">${lab}</text></g>`}});return o}
/* a player's five marches: words in each march (SA, DA, SoW, SoL, Ark, Obelisk, Outpost, enemy, join rally <name>) point at a place */
const KW=[[/\bark\b|\bmid\b/i,'ark'],[/\bsa\b|sky/i,'sky'],[/\bda\b|desert/i,'desert'],[/\bsow\b|shrine of war|\bwar\b/i,'war'],[/\bsol\b|shrine of life|\blife\b/i,'life'],[/obel/i,'obel'],[/outpost/i,'post']];
function marchTarget(txt,p,our,depth){if(!txt)return null;const sp=our==='s'?'seth':'iset';
 const j=txt.match(/join\s+(?:rally\s+)?([^\s(]+)/i);if(j&&depth<2){const q=S.players.find(x=>x!==p&&(x.call||'').toLowerCase()===j[1].toLowerCase()||x!==p&&x.name.toLowerCase().includes(j[1].toLowerCase()));if(q){const t=marchTarget(q.marches.find(Boolean)||q.building,q,our,depth+1)||marchTarget(q.building,q,our,depth+1);if(t)return t}}
 const enemy=/enemy/i.test(txt);const side=enemy?(our==='i'?'s':'i'):our;const lb=LANES.includes(p.team)?ourB(LANEB[sp][p.team],our):null;const ref=lb||RINGS.find(q=>q[5]===our);
 const hits=KW.map(([re,k])=>{const m=re.exec(txt);return m?[m.index,k]:null}).filter(Boolean).sort((a,b)=>a[0]-b[0]);/* the place named first wins */
 for(const [,k] of hits){if(k==='ark')return BLD.find(q=>q[2]==='ark');
  if(k==='obel')return near(ref[0],ref[1],q=>q[2]==='obel'&&(!enemy||Math.hypot(q[0]-ref[0],q[1]-ref[1])>400));
  if(k==='post')return near(ref[0],ref[1],q=>q[2]==='post'&&q[3]===side);
  return BLD.find(q=>q[2]===k&&q[3]===side)}
 return null}
function marchSvg(id,our){const p=S.players.find(x=>x.id===id);if(!p)return '';const home=RINGS.find(q=>q[5]===our);const c='#7a2bd6';let o='';const seen={};
 p.marches.forEach((m,i)=>{const t=marchTarget(m,p,our,0)||(i===0?marchTarget(p.building,p,our,0):null);if(!t)return;const k=t[0]+','+t[1];const off=(seen[k]=(seen[k]||0)+1)-1;
  o+=arrow([home[0]+off*70,home[1]+off*40],[t[0]+off*70,t[1]-off*10],c,i+1,false)});
 const nm=esc(p.call||p.name);o+=`<g pointer-events="none"><rect x="${home[0]-170}" y="${home[1]+60}" width="340" height="56" rx="14" fill="${c}"/><text x="${home[0]}" y="${home[1]+98}" text-anchor="middle" font-size="32" font-weight="700" fill="#fff">${nm}'s marches</text></g>`;return o}
$('#phases').addEventListener('click',e=>{const b=e.target.closest('[data-ph]');if(!b)return;phase=+b.dataset.ph;focusId=null;$('#phases').querySelectorAll('[data-ph]').forEach(x=>x.setAttribute('aria-pressed',x===b));drawMap()});
$('#pdMap').onclick=()=>{focusId=pdId;$('#pd').close();setView('map');drawMap();$('.mapwrap').scrollIntoView({block:'center'})};
function markSvg(m,i){const c=tcol(m.color);const hit=i>=0?` class="hit" data-mi="${i}"`:'';const lab=m.label?esc(m.label):'';const lw=(m.label||'').length*24*0.58+22;
 if(m.t==='mark'){const tx=m.kind==='text';return `<g${hit} transform="translate(${m.x.toFixed(0)} ${m.y.toFixed(0)})"><ellipse cy="6" rx="30" ry="10" fill="#000" opacity="${tx?0:.18}"/>${MARKS[m.kind](c)}${lab?`<rect x="${-lw/2}" y="${tx?-20:24}" width="${lw}" height="36" rx="8" fill="${tx?c:'#fffaf0'}" stroke="${c}" stroke-width="3"/><text y="${tx?6:50}" text-anchor="middle" font-size="24" fill="${tx?'#fff':'#1d1a14'}">${lab}</text>`:''}<rect x="-40" y="-50" width="80" height="80" fill="transparent"/></g>`}
 const d=m.pts.map((p,j)=>(j?'L':'M')+p[0].toFixed(0)+' '+p[1].toFixed(0)).join('');const L=m.pts[m.pts.length-1],F=m.pts[0];
 const dash=m.t==='route'?' stroke-dasharray="26 16"':'';const mx=(F[0]+L[0])/2,my=(F[1]+L[1])/2;
 return `<g${hit}><path d="${d}" fill="none" stroke="#fff" stroke-width="20" stroke-linejoin="round" stroke-linecap="round" opacity=".7"/><path d="${d}" fill="none" stroke="${c}" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"${dash} marker-end="url(#ah)"/>${m.t==='route'?m.pts.slice(0,-1).map(p=>`<circle cx="${p[0].toFixed(0)}" cy="${p[1].toFixed(0)}" r="9" fill="#fff" stroke="${c}" stroke-width="4"/>`).join(''):''}<path d="${d}" fill="none" stroke="transparent" stroke-width="44"/>${lab?`<rect x="${mx-lw/2}" y="${my-46}" width="${lw}" height="36" rx="8" fill="${c}"/><text x="${mx}" y="${my-20}" text-anchor="middle" font-size="24" fill="#fff">${lab}</text>`:''}</g>`}
const SWT=[...LANES,'Outpost'];
$('#swatches').innerHTML=SWT.map(t=>`<button class="sw" data-c="${t}" data-tc="${tcol(t)}" aria-label="Team ${t} colour" aria-pressed="${t===tcolor}"></button>`).join('');
applyVars($('#swatches'));
$('#swatches').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;tcolor=b.dataset.c;$('#swatches').querySelectorAll('button').forEach(x=>{x.setAttribute('aria-pressed',x===b)})};
function finishRoute(){const d=draft;draft=null;$('[data-tool=route]').textContent='Route';$('#mlabel').value='';if(d&&d.pts.length>1)edit(()=>S.marks.push(d));else drawMap()}
$('#drawtools').addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(!b)return;
 if(draft&&draft.t==='route'){finishRoute();if(b.dataset.tool==='route'){tool='move';$('#drawtools').querySelectorAll('[data-tool]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.tool==='move'));drawMap();return}}
 tool=b.dataset.tool;$('#drawtools').querySelectorAll('[data-tool]').forEach(x=>x.setAttribute('aria-pressed',x===b));drawMap()});
$('#clearmap').onclick=()=>{if(S.marks.length)edit(()=>S.marks=[])};
$('#lbl').onclick=()=>{showL=!showL;$('#lbl').setAttribute('aria-pressed',showL);drawMap()};
$('#plan').onclick=()=>{showP=!showP;$('#plan').setAttribute('aria-pressed',showP);drawMap()};
/* switching spawn keeps each lane's players at the same building (a lane is the area of one of our buildings; owner, 15 Dec): Left and Right swap */
function setSpawn(sp){if(S.spawn===sp)return;edit(()=>{const from=LANEB[S.spawn==='seth'?'seth':'iset'],to=LANEB[sp];
 const move=t=>{if(!LANES.includes(t))return t;const k=from[t];return LANES.find(l=>to[l]===k)||t};S.players.forEach(p=>{p.team=move(p.team)});S.spawn=sp})}
$('#sp-iset').onclick=()=>setSpawn('iset');$('#sp-seth').onclick=()=>setSpawn('seth');
const svgEl=$('#aoomap');
function zoom(f,cx,cy){cx??=view.x+view.w/2;cy??=view.y+view.h/2;const w=Math.max(400,Math.min(2600,view.w*f)),h=w*view.h/view.w;view={x:cx-(cx-view.x)*(w/view.w),y:cy-(cy-view.y)*(h/view.h),w,h};drawMap()}
$('#zin').onclick=()=>zoom(1/1.35);$('#zout').onclick=()=>zoom(1.35);$('#zre').onclick=()=>{view=innerWidth<700?{x:0,y:-235,w:2000,h:2000}:{...FULL};drawMap()};
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(drawMap,150)});
const pt=e=>{const p=svgEl.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svgEl.getScreenCTM().inverse());return [q.x,q.y]};
svgEl.addEventListener('pointerdown',e=>{const p=pt(e);const hitEl=e.target.closest('.hit');const ed=canEdit();
 if(ed&&tool==='erase'){if(hitEl){const i=+hitEl.dataset.mi;edit(()=>S.marks.splice(i,1))}return}
 if(ed&&MARKS[tool]){if(tool==='text'&&!$('#mlabel').value.trim()){$('#mlabel').focus();$('#maphint').textContent='Type the text in Label first, then tap the map.';return}
  const lab=$('#mlabel').value.trim();edit(()=>S.marks.push({t:'mark',kind:tool,x:p[0],y:p[1],color:tcolor,label:lab}));$('#mlabel').value='';return}
 if(ed&&tool==='arrow'){draft={t:'arrow',pts:[p,p],color:tcolor,label:$('#mlabel').value.trim()};svgEl.setPointerCapture(e.pointerId);drag={k:'arrow'};return}
 if(ed&&tool==='route'){if(!draft){draft={t:'route',pts:[p],color:tcolor,label:$('#mlabel').value.trim()};$('[data-tool=route]').textContent='Finish route'}else draft.pts.push(p);drawMap();return}
 if(ed&&tool==='move'&&hitEl){hist.push(JSON.stringify(S));$('#undo').disabled=false;drag={k:'mark',i:+hitEl.dataset.mi,last:p};svgEl.setPointerCapture(e.pointerId);return}
 drag={k:'pan',sx:e.clientX,sy:e.clientY,v:{...view}};svgEl.setPointerCapture(e.pointerId)});
svgEl.addEventListener('pointermove',e=>{if(!drag)return;
 if(drag.k==='pan'){const r=svgEl.getBoundingClientRect();const s=view.w/r.width;view.x=drag.v.x-(e.clientX-drag.sx)*s;view.y=drag.v.y-(e.clientY-drag.sy)*s;svgEl.setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.h}`);return}
 const p=pt(e);
 if(drag.k==='arrow'){draft.pts[1]=p;drawMap();return}
 if(drag.k==='mark'){const m=S.marks[drag.i];const dx=p[0]-drag.last[0],dy=p[1]-drag.last[1];drag.last=p;if(m.t==='mark'){m.x+=dx;m.y+=dy}else m.pts=m.pts.map(q=>[q[0]+dx,q[1]+dy]);drawMap()}});
const endDrag=()=>{if(!drag)return;const k=drag.k;drag=null;
 if(k==='arrow'){const d=draft;draft=null;$('#mlabel').value='';if(Math.hypot(d.pts[1][0]-d.pts[0][0],d.pts[1][1]-d.pts[0][1])>30)edit(()=>S.marks.push(d));else drawMap()}
 if(k==='mark'){changed();render()}};
svgEl.addEventListener('pointerup',endDrag);svgEl.addEventListener('pointercancel',endDrag);
svgEl.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(e.deltaY>0?1.15:1/1.15,...pt(e))},{passive:false});

/* ---------- Excel import ---------- */
const FIELDS=[{k:'name',n:'Name',re:/^name|governor|player|member/},{k:'call',n:'Call name',re:/call|short|nick/},{k:'team',n:'Team',re:/^team/},{k:'building',n:'Building',re:/build|position|target/},{k:'troop',n:'Troop',re:/troop|unit/},{k:'job',n:'Job',re:/^job|^role$|duty/},{k:'note',n:'Note',re:/note|remark|comment/},{k:'power',n:'Power',re:/power/},{k:'present',n:'Joining',re:/present|attend|avail|joining|confirm|here/}];
for(let i=1;i<=5;i++)FIELDS.push({k:'m'+i,n:'March '+i,re:new RegExp('march\\s*'+i+'|^m'+i+'$')});
let wbRows=[],heads=[],orders=[];
$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 $('#saveState').textContent='Reading '+f.name+'…';
 try{if(f.size>2*1024*1024){$('#saveState').textContent='That file is over 2 MB. The AOO template is about 30 KB.';return}
  let d;try{d=await XlsxLite.roster(await f.arrayBuffer())}catch(err){$('#saveState').textContent=err.message||'Could not read that file.';return}
  const r={data:d};
  heads=r.data.heads;wbRows=r.data.rows;orders=r.data.orders||[];const sn=r.data.sheet;
  $('#dlgInfo').textContent=`${wbRows.length} rows on "${sn}"${orders.length?`, plus ${orders.length} orders from the Objectives sheet`:''}. Check each field points at the right column.`;
  const used=new Set();
  $('#maps').innerHTML=FIELDS.map(fd=>{const g=heads.findIndex((x,i)=>!used.has(i)&&fd.re.test(x.toLowerCase())&&!/auto/i.test(x));if(g>=0)used.add(g);return `<div class="map2"><label for="m-${fd.k}">${fd.n}</label><select id="m-${fd.k}"><option value="-1">Not in file</option>${heads.map((x,i)=>`<option value="${i}"${i===g?' selected':''}>${esc(x)}</option>`).join('')}</select></div>`}).join('');
  $('#saveState').textContent='';$('#dlg').showModal()}
 catch(err){$('#saveState').textContent='Could not read that file.'}};
const yes=v=>{const s=String(v).trim().toLowerCase();return !(s&&/^(n|no|0|false|absent|x|off)$/.test(s))};
$('#noImp').onclick=()=>$('#dlg').close();
$('#doImp').onclick=()=>{const m={};FIELDS.forEach(f=>m[f.k]=+$('#m-'+f.k).value);if(m.name<0){$('#dlgInfo').textContent='Pick the column that holds player names.';return}
 const g=(r,k)=>m[k]>=0?String(r[m[k]]??'').trim():'';
 const got=wbRows.map(r=>({id:nid(),name:g(r,'name'),call:g(r,'call')||g(r,'name'),team:lane(g(r,'team'),S.spawn),building:g(r,'building'),troop:g(r,'troop'),job:g(r,'job'),note:g(r,'note'),power:m.power>=0?num(r[m.power]):0,present:m.present>=0?yes(r[m.present]):true,marches:[1,2,3,4,5].map(i=>g(r,'m'+i))})).filter(p=>p.name);
 const rep=$('#replace').checked;
 edit(()=>{S.players=rep?got:[...S.players,...got];if(orders.length)S.orders=rep?orders:[...S.orders,...orders];
  got.forEach(p=>{if(p.team&&!S.teams.includes(p.team))S.teams.splice(Math.max(0,S.teams.indexOf('Outpost')),0,p.team)})});
 $('#dlg').close();$('#saveState').textContent=`Imported ${got.length} players${orders.length?' and '+orders.length+' orders':''}. Press Publish when the plan is ready.`};

/* ---------- plan text ---------- */
function planText(withM){const L=[];
 S.teams.forEach(t=>{const ps=S.players.filter(p=>p.team===t&&p.present);if(!ps.length)return;
  L.push(LANES.includes(t)?`${t} lane (${ps.length})`:combat().includes(t)?`Team ${t} (${ps.length})`:t);
  ps.forEach(p=>{const r=roleOf(p);L.push(p.name+(r?` (${r})`:'')+(p.note?' '+p.note:''));if(withM)p.marches.forEach((m,i)=>{if(m)L.push(`   M${i+1}: ${m}`)})});L.push('')});
 S.orders.forEach(o=>{if(o.lines.length)L.push(o.title,...o.lines,'')});
 return L.join('\n').trim()}
const showOut=()=>{$('#outTxt').value=planText($('#withM').checked)};
$('#copy').onclick=()=>{$('#outMsg').textContent='Paste into in-game mail or Discord.';showOut();$('#out').showModal()};
$('#withM').onchange=showOut;
$('#outCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('#outTxt').value);$('#outMsg').textContent='Copied.'}catch(e){$('#outTxt').select();$('#outMsg').textContent='Select all and copy.'}};
$('#outClose').onclick=()=>$('#out').close();

{let v=null;try{v=sessionStorage.getItem(VKEY)}catch(e){}setView(v||(canEdit()?'lanes':'me'))}
render();
load(false).then(()=>{
 if(AOO.draft){S=AOO.draft.plan;dirty=true;$('#publish').hidden=false;
  if(AOO.draft.sha!==AOO.sha){AOO.sha=AOO.draft.sha;$('#saveState').textContent='Your unpublished changes are back. Another admin published since; Publish will ask which plan to keep.'}
  else $('#saveState').textContent='Your unpublished changes from last time are back. Press Publish when ready.';render()}
 if($('#me').value)findMe(false)});
}
