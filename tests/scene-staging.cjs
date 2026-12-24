'use strict';
// Local isolated browser fixture. No external requests, authenticated data, or real campaign writes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');
const PORT=8864,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let n=0;n<60;n++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Local server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
  const context=await browser.newContext({viewport:{width:1440,height:900}});await context.route('**/*',route=>route.request().url().startsWith(BASE)?route.continue():route.abort());
  const page=await context.newPage(),errors=[];let accept=true;
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>accept?d.accept():d.dismiss());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
   const ms=mapState();ms.scenes.push({id:'qa-staging',name:'Synthetic Staging Map',theme:'blank',cols:12,rows:10,tokens:[{id:'existing-pc',kind:'pc',ref:'qa-pc-0',name:'QA Hero 0',x:8,y:7,hp:3,condition:'Marked'},{id:'existing-large',kind:'monster',name:'Existing large',x:5,y:5,footprint:2,showToPlayers:false}],revealed:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18],playerShared:true,dmMarkers:[{id:'existing-marker',type:'S',title:'Original secret',x:9,y:9,notes:'Original'}]});
   ms.active='qa-staging';ms.viewMode='dm';ms.fogTool='off';ms.selected='existing-pc';ms.history=[{map:'qa-staging',text:'Protected movement'}];
   db.pcs=Array.from({length:6},(_,i)=>({id:'qa-pc-'+i,name:'QA Hero '+i,species:'Beetlekin',class:'Fighter',level:1,status:'Active'}));
   db.npcs.push({id:'qa-shopkeeper',name:'QA Shopkeeper',role:'Merchant',status:'Alive'});
   db.christmasSceneMaps={...db.christmasSceneMaps,'a1-scene-02':'qa-staging','a1-scene-03':'qa-staging'};
   db.combat={name:'QA combat',active:false,round:1,turn:0,participants:[],history:[]};
   save();goto('maps');
  });
  const getCampaign=()=>page.evaluate(()=>JSON.stringify(db));
  const getMap=()=>page.evaluate(()=>JSON.parse(JSON.stringify(currentMap())));
  const base=await getCampaign(),mapBefore=await getMap();
  const open=()=>page.getByRole('button',{name:'Scene staging',exact:true}).click();
  const dialog=page.locator('#map-staging-dialog'),scope=dialog.locator('#staging-scope'),saveLayout=dialog.getByRole('button',{name:'Save layout',exact:true}),place=dialog.getByRole('button',{name:'Confirm placement',exact:true});
  const close=()=>dialog.getByRole('button',{name:'Close',exact:true}).click();
  async function coords(x,y){await dialog.locator('#staging-column').fill(String(x));await dialog.locator('#staging-row').fill(String(y))}
  async function pc(id,x,y){await coords(x,y);await dialog.locator('#staging-pc').selectOption(id);await dialog.getByRole('button',{name:'Add PC to layout'}).click()}
  async function enemy(name,x,y){await coords(x,y);await dialog.locator('#staging-name').fill(name);await dialog.getByRole('button',{name:'Add hidden enemy token'}).click()}
  await open();await scope.selectOption('a1-scene-02');
  // Preview never mutates campaign or moves the selected token with arrow keys.
  await dialog.getByRole('button',{name:'Close',exact:true}).focus();await page.keyboard.press('ArrowLeft');
  assert.equal(await getCampaign(),base,'Opening/switching staging or arrow key moved live data');
  await pc('qa-pc-0',1,1); // existing stable ref is skipped, even though it moved elsewhere
  for(let i=1;i<6;i++)await pc('qa-pc-'+i,i+1,1);
  await pc('qa-pc-1',1,2);
  assert.match(await dialog.innerText(),/Duplicate planned identity/);assert(await saveLayout.isEnabled());
  await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Correct blocked/);assert.equal(await getCampaign(),base);
  await dialog.getByRole('button',{name:'Remove entry 7',exact:true}).click();
  // Check larger existing creature footprint collision and invalid planned coordinate.
  await enemy('QA hidden enemy',7,7);
  assert.match(await dialog.innerText(),/Square overlaps/);assert(await place.isDisabled());
  await dialog.getByLabel('Column for entry 7').fill('9');await dialog.getByLabel('Column for entry 7').press('Tab');
  await dialog.getByLabel('Row for entry 7').fill('2');await dialog.getByLabel('Row for entry 7').press('Tab');
  await coords(7,1);await dialog.locator('#staging-npc').selectOption('qa-shopkeeper');await dialog.locator('#staging-npc-visible').check();await dialog.getByRole('button',{name:'Add NPC to layout'}).click();
  await coords(8,1);await dialog.locator('#staging-name').fill('QA SECRET CLUE');await dialog.locator('#staging-marker-type').selectOption('S');await dialog.locator('#staging-notes').fill('QA PRIVATE NOTES');await dialog.getByRole('button',{name:'Add DM-only marker'}).click();
  assert.equal(await getCampaign(),base,'Draft editing mutated live campaign');
  assert.equal(await dialog.locator('.staging-dot').count(),8); // one existing PC skipped
  // Save failure rolls back optional layout, tokens and markers.
  await page.evaluate(()=>{window.qaSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaSet.call(this,k,v)}});
  await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/save failed/i);assert.equal(await getCampaign(),base);
  await page.evaluate(()=>{Storage.prototype.setItem=window.qaSet});
  await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Layout saved/);
  const saved=await getMap();assert.deepEqual(saved.tokens,mapBefore.tokens);assert.deepEqual(saved.dmMarkers,mapBefore.dmMarkers);assert.equal(saved.sceneStagingV1[0].scope,'a1-scene-02');
  assert.equal(await dialog.locator('.staging-dot').count(),8);
  // Other scene on same map has an independent layout.
  await scope.selectOption('a1-scene-03');assert.equal(await dialog.locator('.staging-row').count(),0);
  await scope.selectOption('a1-scene-02');assert.equal(await dialog.locator('.staging-row').count(),9);
  accept=false;await place.click();accept=true;assert.deepEqual(await getMap(),saved,'Cancel placed tokens');
  // Active combat block at model boundary even if the dialog was opened beforehand.
  await page.evaluate(()=>{db.combat.active=true;SHStaging.apply()});
  assert.match(await dialog.locator('#staging-message').innerText(),/active combat/);
  await page.evaluate(()=>{db.combat.active=false});
  // Confirm placement with a failed write must preserve the exact map and layout lock.
  await page.evaluate(()=>{Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaSet.call(this,k,v)}});
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/save failed/i);assert.deepEqual(await getMap(),saved);
  await page.evaluate(()=>{Storage.prototype.setItem=window.qaSet});
  const beforeApply=await page.evaluate(()=>{const d=clone(db);delete d.maps;return d});
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/Placement completed/);assert(await place.isDisabled());
  const applied=await getMap();
  assert.deepEqual(applied.tokens.slice(0,2),mapBefore.tokens,'Existing tokens altered');
  assert.deepEqual(applied.revealed,mapBefore.revealed,'Fog altered');
  assert.deepEqual(applied.dmMarkers.slice(0,1),mapBefore.dmMarkers);
  assert.equal(applied.tokens.filter(t=>t.kind==='pc').length,6);
  assert.equal(applied.tokens.find(t=>t.name==='QA hidden enemy').showToPlayers,false);
  assert.equal(applied.tokens.find(t=>t.ref==='qa-shopkeeper').showToPlayers,true);
  assert.equal(applied.sceneStagingV1[0].applied,true);
  assert.deepEqual(await page.evaluate(()=>{const d=clone(db);delete d.maps;return d}),beforeApply,'Unrelated campaign sections changed');
  assert.deepEqual(await page.evaluate(()=>mapState().history),[{map:'qa-staging',text:'Protected movement'}]);
  const packet=await page.evaluate(()=>livePlayerSnapshot());
  assert(!JSON.stringify(packet).includes('QA SECRET CLUE')&&!JSON.stringify(packet).includes('QA PRIVATE NOTES')&&!JSON.stringify(packet).includes('QA hidden enemy')&&!JSON.stringify(packet).includes('sceneStagingV1'));
  assert(packet.scene.tokens.some(t=>t.name==='QA Shopkeeper'));
  await close();
  // Movement then reopen/reload: no snap-back and no second placement.
  await page.evaluate(()=>{const t=currentMap().tokens.find(t=>t.ref==='qa-pc-1');mapMove(t,3,3)});
  const moved=await getMap();
  await open();await scope.selectOption('a1-scene-02');assert(await place.isDisabled());await close();
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>goto('maps'));
  assert.deepEqual(await getMap(),moved,'Reload changed starting token positions');
  await open();await scope.selectOption('a1-scene-02');assert(await place.isDisabled());await close();
  // Different map geometry invalidates saved coordinates, including explicit manual override.
  await open();await scope.selectOption('a1-scene-03');await enemy('QA second scene',12,10);await saveLayout.click();await close();
  await page.evaluate(()=>{currentMap().cols=14;save();render()});
  await open();await scope.selectOption('a1-scene-03');assert.match(await dialog.innerText(),/Map geometry changed/);assert(await place.isDisabled());await close();
  // Stale map state prevents apply, even when another operation changes the same map.
  await open();await scope.selectOption('map');await enemy('QA stale',1,5);await page.evaluate(()=>{currentMap().name='Changed map';save();SHStaging.saveLayout()});
  assert.match(await dialog.locator('#staging-message').innerText(),/changed. Close and reopen/);await close();
  await page.evaluate(()=>mapSetView('player'));assert.equal(await page.getByRole('button',{name:'Scene staging',exact:true}).count(),0);
  await page.evaluate(()=>SHStaging.open());assert.equal(await dialog.count(),0);
  assert.deepEqual(errors,[]);console.log('PASS staging: isolated scene layouts, no-write preview, six linked PCs, NPC and private marker/enemy, occupied/duplicate guards, cancel, save/placement rollback, active combat, lock across reload, stale geometry, player privacy and unrelated-section integrity');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
