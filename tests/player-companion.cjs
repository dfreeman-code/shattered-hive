'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http'),crypto=require('node:crypto');
const PORT=8876,BASE='http://127.0.0.1:'+PORT+'/',RPC='https://tlfijoztmohqtqrmtmub.supabase.co/rest/v1/rpc/shattered_hive_player_sheet';
const A='a'.repeat(64),B='b'.repeat(64);
const fixture=(name,hp,seeds,revision=1)=>({version:1,updatedAt:'2026-12-24T22:00:00Z',revision,hero:{name,level:1,species:'Spiderkin',class:'Wizard',background:'Sage'},sheet:{scores:{STR:8,DEX:12,CON:14,INT:17,WIS:10,CHA:10},saves:['INT','WIS'],skills:['Arcana'],expertise:['Arcana'],hp,maxHp:8,ac:11,speed:30,tempHp:0,initiativeBonus:0,passiveBonus:0,hitDiceUsed:0,deathSuccess:0,deathFailure:0,inspiration:false,spellAbility:'INT',spellSlots:{1:2},spellPrepared:'Mage Hand <img src=x onerror=alert(1)>',attacks:'Staff',inventory:'Robe and staff',features:'Arcane Recovery',languages:'Garden Tongue'},purse:{seeds,items:[{id:'potion',qty:2}]},combat:{hp:3,maxHp:8,ac:12}});
async function ready(){for(let i=0;i<60;i++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const player=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const requests=[],errors=[];let records={[A]:fixture('QA Hero One',8,132),[B]:fixture('QA Hero Two',7,999)},offline=false;
  await player.route('**/*',async r=>{
    const req=r.request();if(req.url().startsWith(BASE))return r.continue();
    assert.equal(req.url(),RPC,'Phone attempted unrelated network request');
    const cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,content-type,authorization','access-control-allow-methods':'POST,OPTIONS'};
    if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
    assert.equal(req.method(),'POST');const body=req.postDataJSON();assert.deepEqual(Object.keys(body),['p_token']);requests.push(body.p_token);
    if(offline)return r.fulfill({status:503,headers:cors,body:'unavailable'});
    return r.fulfill({status:200,headers:cors,json:records[body.p_token]??null});
  });
  const p=await player.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(BASE+'player-companion.html#share='+A);
  await p.getByRole('heading',{name:'QA Hero One'}).waitFor();
  assert.match(await p.locator('#companion-sheet').innerText(),/8 \/ 8/);
  assert.match(await p.locator('#companion-sheet').innerText(),/3 \/ 8/);
  assert.match(await p.locator('#companion-sheet').innerText(),/Amber Marks/);
  assert.match(await p.locator('#companion-sheet').innerText(),/Healing potion/);
  assert.match(await p.locator('#companion-sheet').innerText(),/Mage Hand <img src=x onerror=alert\(1\)>/);
  assert.equal(await p.locator('img[src=x]').count(),0);
  assert.equal(await p.getByRole('heading',{name:'QA Hero Two'}).count(),0);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Phone has horizontal overflow');
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).length+Object.keys(sessionStorage).length),0);
  assert.equal(await p.locator('input,textarea,select').count(),0);
  assert.equal(await p.locator('script[src*="cloud-sync"],script[src*="merchant-shop"],script[src*="map-interactions"]').count(),0);
  records[A]=fixture('QA Hero One',6,201,2);
  await p.getByRole('button',{name:'Refresh'}).click();
  await p.getByText('6 / 8',{exact:true}).waitFor();
  // Automatic refresh picks up another confirmation, without re-generating the link.
  records[A]=fixture('QA Hero One',5,202,3);
  await p.getByText('5 / 8',{exact:true}).waitFor({timeout:25000});
  offline=true;await p.getByRole('button',{name:'Refresh'}).click();
  await p.getByText(/Unable to verify your character/).waitFor();assert.equal(await p.locator('#companion-sheet').isVisible(),false);
  offline=false;delete records[A];await p.getByRole('button',{name:'Refresh'}).click();await p.getByText(/invalid, expired, revoked/).waitFor();assert.equal(await p.getByRole('heading',{name:'QA Hero One'}).count(),0);
  await p.goto(BASE+'player-companion.html#share='+B);await p.getByRole('heading',{name:'QA Hero Two'}).waitFor();assert.equal(await p.getByRole('heading',{name:'QA Hero One'}).count(),0);
  const count=requests.length;await p.goto(BASE+'player-companion.html#share=bad');await p.getByText(/Open the private character link/).waitFor();assert.equal(requests.length,count);
  assert.deepEqual(errors,[]);await player.close();
  console.log('PASS mobile view, no local campaign/credential storage, safe text, own wallet & combat, auto-refresh, invalid/revoked/offline link handling, no unrelated network requests');
  const dm=await browser.newContext({viewport:{width:1200,height:900}});
  await dm.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const d=await dm.newPage(),dmErrors=[];d.on('pageerror',e=>dmErrors.push(e.message));d.on('dialog',e=>e.accept());
  await d.goto(BASE,{waitUntil:'domcontentloaded'});
  await d.evaluate(()=>{
   const pc={id:'qa-hero',name:'QA Companion Hero',species:'Spiderkin',class:'Wizard',level:1,status:'Active',background:'Sage',hp:8,maxHp:8,ac:11};
   db.pcs=[pc];db.sheets={[pc.id]:defaultSheet(pc)};selectedSheetPC=pc.id;goto('sheet');
   window.qaShare={confirmed:true,account:'qa-account',row:null,calls:[]};
   SHCloud.companionStatus=()=>({confirmed:qaShare.confirmed,account:qaShare.account});
   SHCloud.companionLink=async(op,id,hash)=>{qaShare.calls.push({op,id,hash});if(op==='status')return qaShare.row?[qaShare.row]:[];
    if(op==='create'){qaShare.row={expires_at:'2099-01-01T00:00:00Z'};return {expiresAt:qaShare.row.expires_at}}
    if(op==='revoke'){qaShare.row=null;return []}throw Error('Unknown operation')};
  });
  const before=await d.evaluate(()=>JSON.stringify(db));
  await d.getByRole('button',{name:'Manage player link'}).click();
  await d.getByText('No link has been created for this character.').waitFor();
  await d.getByRole('button',{name:'Create private link'}).click();
  const input=d.getByRole('textbox',{name:'Private player link'});await input.waitFor();const first=await input.inputValue();
  assert.match(first,/player-companion\.html#share=[0-9a-f]{64}$/);
  const raw=first.split('=')[1],call=await d.evaluate(()=>qaShare.calls.find(x=>x.op==='create'));
  assert.equal(call.id,'qa-hero');assert.equal(call.hash,crypto.createHash('sha256').update(raw).digest('hex'));
  assert(!JSON.stringify(call).includes(raw));
  assert.equal(await d.evaluate(raw=>Object.values(localStorage).some(v=>v.includes(raw)),raw),false);
  await d.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await input.count(),0);
  await d.getByRole('button',{name:'Manage player link'}).click();
  await d.getByRole('button',{name:'Replace link'}).waitFor();
  await d.getByRole('button',{name:'Replace link'}).click();
  await input.waitFor();assert.notEqual(await input.inputValue(),first);
  await d.getByRole('button',{name:'Revoke link'}).click();await d.getByText('Link revoked and verified.').waitFor();
  assert.equal(await input.count(),0);
  await d.getByRole('button',{name:'Close',exact:true}).click();
  await d.evaluate(()=>{qaShare.confirmed=false});
  await d.getByRole('button',{name:'Manage player link'}).click();await d.getByRole('button',{name:'Create private link'}).waitFor();
  assert.equal(await d.getByRole('button',{name:'Create private link'}).isDisabled(),true);
  assert.equal(await d.evaluate(()=>JSON.stringify(db)),before,'Share operations changed campaign');
  assert.deepEqual(dmErrors,[]);
  console.log('PASS DM creation, hash-only issuance, close/reopen, rotation/revocation, unsynced protection, unchanged synthetic campaign');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
