/* Browser test of the GitHub Pages version (docs/) against a fake GitHub API.
   Run: python -m http.server 5088 --bind 127.0.0.1 --directory docs   then   node tests/e2e/pages_e2e.js
   Needs Node with Playwright; CHROME=/path/to/chrome to use an installed Chrome. Exits 1 on any failed check. */
let pw;try{pw=require('playwright')}catch(e){pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright')}
const { chromium } = pw;
const path=require('path');const FIX=path.join(__dirname,'..','fixtures','AOO_Team_Planner.xlsx');
let failed=0;const check=(ok,what)=>{console.log((ok?'ok    ':'FAIL  ')+what);if(!ok)failed++};
const fs=require('fs');
const V=(p,v)=>p.$eval(`#views [data-v="${v}"]`,e=>e.click());
(async()=>{
 const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--no-sandbox']}:{});
 const errs=[];let remote={content:null,sha:null,n:0};
 async function ctx(w,h,token){const c=await b.newContext({viewport:{width:w,height:h}});
  // fake GitHub API + serve published file from the fake repo
  await c.route('https://api.github.com/**',async route=>{const req=route.request();const auth=req.headers()['authorization']||'';
   if(auth!=='Bearer good-token')return route.fulfill({status:401,body:'{"message":"Bad credentials"}'});
   const u=new URL(req.url());
   if(u.pathname==='/repos/avdonzzz/aoo-planner')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({permissions:{push:true}})});
   if(req.method()==='GET'){if(!remote.content)return route.fulfill({status:404,body:'{}'});return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({sha:remote.sha,content:remote.content})})}
   if(req.method()==='PUT'){const body=JSON.parse(req.postData());if((body.sha||null)!==remote.sha)return route.fulfill({status:409,body:'{"message":"sha mismatch"}'});
    remote.n++;remote.content=body.content;remote.sha='sha'+remote.n;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({content:{sha:remote.sha}})})}
   route.fulfill({status:500})});
  await c.route('http://127.0.0.1:5088/plan.enc.json*',async route=>{if(!remote.content)return route.fulfill({status:404,body:''});route.fulfill({status:200,contentType:'application/json',body:Buffer.from(remote.content,'base64').toString()})});
  const p=await c.newPage();p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push('PAGEERR '+e.message));return p}
 const B='http://127.0.0.1:5088/';
 // member before any plan
 let m=await ctx(390,844);await m.goto(B);await m.waitForSelector('#lock:not([hidden])');
 await m.fill('#mpin','482917');await m.click('#memberGo');await m.waitForTimeout(500);check((await m.textContent('#lockMsg')).includes('No plan has been published'),'member sees: no plan yet');
 // admin first publish
 let a=await ctx(1366,1500);await a.goto(B);await a.waitForSelector('#lock:not([hidden])');
 await a.click('#adminBox summary');await a.fill('#apin','111111');await a.fill('#atok','good-token');await a.click('#adminGo');await a.waitForTimeout(800);
 check((await a.textContent('#lockMsg')).includes('easy pattern'),'weak first PIN refused');
 await a.fill('#apin','482917');await a.click('#adminGo');await a.waitForSelector('#board .card');await a.waitForTimeout(500);
 check((await a.textContent('#saveState')).includes('Not published'),'admin opens with example plan, not published');
 check(await a.evaluate(()=>document.body.dataset.v)==='lanes'&&await a.isVisible('#views [data-v="edit"]'),'admin opens on Lanes and has an Edit screen');
 await a.setInputFiles('#file',FIX);await a.waitForSelector('#dlg[open]');
 check((await a.textContent('#dlgInfo')).includes('3 orders'),'Excel template read in the browser with 3 orders');
 await a.click('#doImp');await a.waitForTimeout(300);
 check(!(await a.isVisible('#lanefix'))&&(await a.$$eval('#board .team[data-team="Right outer"] .card',e=>e.length))===5&&(await a.$$('#board .team[data-team="Life"]')).length===0,'Excel team Life is read as the Right outer lane (Shrine of Life, Iset)');
 check((await a.$$eval('#aoomap #dyn .lanezone',e=>e.length))===4,'map draws the four lanes');
 {const inL=(t,n)=>a.$$eval(`#board .team[data-team="${t}"] .card`,(e,n)=>e.some(x=>x.textContent.includes(n)),n);await a.$eval('#sp-seth',e=>e.click());await a.waitForTimeout(200);
  const seth=await inL('Left outer','pop');await a.$eval('#sp-iset',e=>e.click());await a.waitForTimeout(200);
  check(seth&&await inL('Right outer','pop'),'switching spawn keeps the Shrine of Life team at the Shrine of Life (Right outer to Left outer and back)');}
 // admin moves a player to another lane: press and hold, then the move bar
 {const inLane=async(t,name)=>a.$$eval(`#board .team[data-team="${t}"] .card`,(e,n)=>e.some(x=>x.textContent.includes(n)),name);
  const card=await a.$('#board .card:has-text("Keeche")');await card.scrollIntoViewIfNeeded();const bx=await card.boundingBox();
  await a.mouse.move(bx.x+20,bx.y+15);await a.mouse.down();await a.waitForTimeout(800);await a.mouse.up();await a.waitForTimeout(200);
  check(await a.isVisible('#movebar'),'press and hold shows the move bar');
  await a.click('#movebar button[data-mv="Left inner"]');await a.waitForTimeout(200);
  check(await inLane('Left inner','Keeche')&&!(await a.isVisible('#movebar')),'move bar moves Keeche to the Left inner lane');
  await a.dragAndDrop('#board .card:has-text("Keeche")','#board .team[data-team="Right outer"] h3');await a.waitForTimeout(200);
  check(await inLane('Right outer','Keeche'),'drag and drop moves Keeche back to Right outer');
  await a.click('#board [data-add="Left outer"]');await a.waitForSelector('#pd[open]');await a.fill('#f-name','Newbie');await a.click('#pdSave');await a.waitForTimeout(200);
  check(await inLane('Left outer','Newbie'),'Add player in a lane box puts the new player in that lane');
  const n0=await a.$$eval('#board .card',e=>e.length);await a.click('#board [data-add="Right inner"]');await a.waitForSelector('#pd[open]');await a.click('#pdClose');await a.waitForTimeout(200);
  check(await a.$$eval('#board .card',e=>e.length)===n0,'closing a new player without saving adds nobody');
  const nc=await a.$('#board .card:has-text("Newbie")');await nc.scrollIntoViewIfNeeded();const nb=await nc.boundingBox();
  await a.mouse.move(nb.x+20,nb.y+15);await a.mouse.down();await a.waitForTimeout(800);await a.mouse.up();await a.waitForTimeout(200);
  await a.click('#movebar [data-mv-del]');await a.waitForTimeout(200);
  check(!(await a.$('#board .card:has-text("Newbie")')),'Remove player in the move bar removes the card');}
 await V(a,'edit');check(/no marches set/.test(await a.textContent('#checks')),'Edit screen lists what to fix');
 await V(a,'map');check(await a.isVisible('.mapwrap')&&!(await a.isVisible('#board')),'Map screen shows the map, not the lanes');
 check((await a.$$eval('#tplist li:not(.wave)',e=>e.length))>8&&(await a.$$eval('#tplist li.wave',e=>e.map(x=>x.textContent)))[0].includes('first obelisk'),'teleport order: wave 1 when the first obelisk is captured');
 check((await a.$$eval('#tplist li.wave',e=>e.length))>=2&&(await a.$$eval('#tplist li:not(.wave)',e=>e.slice(8,10).length)),'teleport order has a second wave');
 {await V(a,'lanes');await a.click('#board .card:has-text("AvDon")');await a.waitForSelector('#pd[open]');await a.fill('#f-note','TP 48:50');await a.fill('#f-m0','DA push with Team War, then mid');await a.click('#pdSave');await a.waitForTimeout(200);await V(a,'map');
  const W=await a.$$eval('#tplist li',e=>{const o={};let w='';e.forEach(x=>{if(x.classList.contains('wave'))w=x.textContent;else (o[w]=o[w]||[]).push(x.querySelector('.n').textContent)});return o});const k=Object.keys(W);
  check(k[0].includes('first teleport')&&W[k[0]].includes('Keeche')&&k[1].includes('48:50')&&W[k[1]].join()==='AvDon'&&/slot opens/.test(k[2])&&W[k[2]].includes('BigGiz'),'roster * and TP time set the teleport waves '+JSON.stringify(k));
  await V(a,'me');await a.fill('#me','AvDon');await a.click('#meGo');await a.waitForSelector('#mycard .mine');check((await a.textContent('#mycard .marches li'))?.includes('to A2 Desert Altar'),'march words: the place named first wins (DA before War)');
  await a.fill('#me','');await a.click('#meGo');await V(a,'map');}
 await a.click('#phases [data-ph="1"]');check((await a.$$eval('#aoomap #dyn path[marker-end]',e=>e.length))===4,'phase 1 draws one move per lane');
 await a.click('#phases [data-ph="3"]');check((await a.$$eval('#aoomap #dyn path[marker-end]',e=>e.length))===12&&/defends/.test(await a.$eval('#aoomap',e=>e.textContent)),'phase 3 draws moves to the Ark and an outer-lane defender');
 await a.click('#phases [data-ph="0"]');check((await a.$$eval('#aoomap #dyn path[marker-end]',e=>e.length))===0,'Off hides the moves');
 await a.click('.maptools summary');await a.$eval('.mapwrap',e=>e.scrollIntoView({block:'center'}));
 await a.click('[data-tool=rally]');const box=await (await a.$('#aoomap')).boundingBox();await a.mouse.click(box.x+box.width*0.45,box.y+box.height*0.4);
 await a.click('#publish');await a.waitForTimeout(3000);check(remote.sha==='sha1'&&(await a.textContent('#saveState')).startsWith('Published'),'first publish');
 const fileTxt=Buffer.from(remote.content,'base64').toString();check(!fileTxt.includes('Keeche')&&JSON.parse(fileTxt).data.length>100,'published file is encrypted');
 await a.screenshot({path:(process.env.SHOTS||'/tmp')+'/pages-admin.png'});
 // member unlock
 await m.fill('#mpin','000001');await m.click('#memberGo');await m.waitForTimeout(1500);check((await m.textContent('#lockMsg')).includes('not right'),'wrong PIN refused');
 await m.fill('#mpin','482917');await m.click('#memberGo');await m.waitForSelector('#board .card',{timeout:15000,state:'attached'});await m.waitForTimeout(500);
 check(await m.evaluate(()=>document.body.dataset.v)==='me'&&!(await m.$('#views [data-v="edit"]:not([hidden])')&&await m.isVisible('#views [data-v="edit"]')),'member opens on My plan, no Edit screen');
 check(await m.$$eval('#aoomap .hit',x=>x.length)===1,'member sees the rally flag');check(await m.$$eval('.admin-only',x=>x.filter(e=>e.offsetParent!==null).length)===0,'member sees no admin controls');check(await m.evaluate(()=>document.documentElement.scrollWidth)<=390,'no sideways scroll at 390 px');
 await V(m,'lanes');
 {const vis=()=>m.$$eval('#board .team',e=>e.filter(x=>x.offsetParent!==null).map(x=>x.dataset.team));
  check(await m.isVisible('#lanetabs')&&(await vis()).length===1,'phone shows lane tabs and one lane at a time');
  await m.$eval('#lanetabs [data-tab="Right inner"]',e=>e.click());const v=await vis();check(v.length===1&&v[0]==='Right inner','tapping a lane tab shows that lane');
  await m.$eval('#lanetabs [data-tab="*"]',e=>e.click());check((await vis()).length>=6,'All tab shows every lane');}
 await V(m,'me');await m.fill('#me','DeityMo');await m.click('#meGo');await m.waitForSelector('#mycard .mine');
 {const t=await m.textContent('#mycard');check(t.includes('Join Keeche SA rally')&&t.includes('Right outer lane')&&/Wave \d, slot \d+/.test(t),'My plan shows lane, teleport slot and March 1');}
 await m.screenshot({path:(process.env.SHOTS||'/tmp')+'/pages-member-card.png'});
 await m.click('#myMap');check(await m.evaluate(()=>document.body.dataset.v)==='map'&&/DeityMo's marches/.test(await m.$eval('#aoomap',e=>e.textContent)),'Show my marches opens the map with the marches');
 await m.reload();await m.waitForSelector('#board .card',{timeout:15000,state:'attached'});await m.waitForTimeout(500);await V(m,'me');check((await m.textContent('#mycard')).includes('DeityMo'),'phone remembers who I am after a reload');
 await V(m,'lanes');
 await m.screenshot({path:(process.env.SHOTS||'/tmp')+'/pages-member.png',fullPage:false});
 // a plan published before the lanes (teams Life, Desert, War, Sky) opens as the four lanes for members
 {const keep={content:remote.content,sha:remote.sha};
  const f=await m.evaluate(()=>AOOStore.encrypt({v:2,spawn:'iset',teams:['Life','Desert','War','Sky','Outpost','Substitute'],players:[{id:'x1',name:'Oldie',call:'Oldie',team:'Life',building:'',troop:'',job:'',note:'',power:0,present:true,marches:['','','','','']}],orders:[],marks:[{t:'mark',kind:'rally',x:500,y:500,color:'War',label:''}]},'482917'));
  remote.content=Buffer.from(JSON.stringify(f)).toString('base64');
  const o=await ctx(390,844);await o.goto(B);await o.waitForSelector('#lock:not([hidden])');await o.fill('#mpin','482917');await o.click('#memberGo');await o.waitForSelector('#board .card:has-text("Oldie")',{timeout:15000,state:'attached'});
  check((await o.$$eval('#board .team[data-team="Right outer"] .card',e=>e.length))===1&&(await o.$$('#board .team[data-team="Life"]')).length===0&&(await o.$$eval('#aoomap #dyn .lanezone',e=>e.length))===4,'old published plan shows the four lanes to members');
  remote.content=keep.content;remote.sha=keep.sha}
 // conflict: second admin publishes, first edits and publishes
 let a2=await ctx(1366,1500);await a2.goto(B);await a2.waitForSelector('#lock:not([hidden])');await a2.click('#adminBox summary');await a2.fill('#apin','482917');await a2.fill('#atok','good-token');await a2.click('#adminGo');await a2.waitForSelector('#board .card');
 await a2.click('#addobj');await a2.click('#publish');await a2.waitForTimeout(2500);check(remote.sha==='sha2','second admin publishes');
 await V(a,'edit');await a.click('#allin');await a.click('#publish');await a.waitForTimeout(2500);check(await a.$eval('#conflict',d=>d.open),'stale publish shows the conflict choice');
 await a.click('#cfKeep');await a.waitForTimeout(2500);check(remote.sha==='sha3','keep mine publishes over the newer plan');
 // change pin
 await a.click('#chpin');await a.fill('#np1','730264');await a.fill('#np2','730264');await a.click('#pinSave');await a.waitForTimeout(3000);check((await a.textContent('#saveState')).includes('PIN changed'),'PIN changed and published');
 await m.reload();await m.waitForTimeout(3000);check(await m.$eval('#lock',e=>!e.hidden)&&(await m.textContent('#lockMsg')).includes('PIN has changed'),'member with old PIN is sent back with a message');
 // bad token
 let a3=await ctx(1366,900);await a3.goto(B);await a3.waitForSelector('#lock:not([hidden])');await a3.click('#adminBox summary');await a3.fill('#apin','730264');await a3.fill('#atok','bad');await a3.click('#adminGo');await a3.waitForTimeout(800);check((await a3.textContent('#lockMsg')).includes('not valid'),'bad token refused');
 await a3.screenshot({path:(process.env.SHOTS||'/tmp')+'/pages-lock.png'});
 // Change PIN refused while there are unpublished changes
 await V(a,'edit');await a.click('#allin');await a.click('#chpin');await a.fill('#np1','590417');await a.fill('#np2','590417');await a.click('#pinSave');await a.waitForTimeout(500);
 check((await a.textContent('#pinMsg')).includes('Publish or undo'),'Change PIN refused with unpublished changes');
 // damaged Excel file
 await a.click('#pinCancel');await a.setInputFiles('#file',{name:'bad.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from('PK\x05\x06'+'\0'.repeat(30))});await a.waitForTimeout(500);
 check(/damaged|not an Excel/.test(await a.textContent('#saveState')),'damaged Excel file refused with a message');
 const real=errs.filter(e=>!/status of (404|409|401)/.test(e));check(real.length===0,'no script errors '+JSON.stringify(real));
 await b.close();console.log(failed?failed+' failed':'all passed');process.exit(failed?1:0)})();
