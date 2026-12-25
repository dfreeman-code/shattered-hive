'use strict';
// Disposable campaign only; never read private backups or external services.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),{spawn}=require('node:child_process');
const PORT=8876,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let i=0;i<60;i++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1920,height:1080}});await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];let accept=true;page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.type()==='alert'||accept?d.accept():d.dismiss());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
   db.pcs=[['Vismund Cygnus','Spiderkin','Wizard'],['David','Mantisborn','Rogue'],['Snoop Bugg','Spiderkin','Warlock'],['Dr. Newton Sparknic','Firefly Folk','Ranger'],['Mister Potts','Beetlekin','Paladin'],['Jawshua Red Hawk','Antfolk','Fighter']].map(([name,species,cls],i)=>({id:'qa-'+i,name,species,class:cls,status:'Active',level:1,hp:10,maxHp:10,ac:12,notes:'QA original '+i}));
   db.sheets=Object.fromEntries(db.pcs.map(p=>[p.id,{...defaultSheet(p),notes:'QA private sheet '+p.id}]));
   db.npcs=clone(VESPER_STORY_STARTERS.npcs);db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   const ms=mapState(),home=mapApprovedHomeHivePreset(),tree=mapTopDownChristmasTreePreset(),berry=mapTopDownFrozenBerryPreset(),doors=mapTopDownThreeGlassDoorsPreset(),maze=mapTopDownGiftPileMazePreset(),shrine=mapTopDownStarlightRootShrinePreset();
   ms.scenes=[home,tree,berry,doors,maze,shrine];ms.active=home.id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;
   for(const m of ms.scenes){mapSideExpansion(m);m.tokens=[];m.dmMarkers=[];m.fogWalls=[];m.revealed=[0,1];m.playerShared=true;m.sceneStagingV1=[]}
   const geometry=m=>JSON.stringify([mapCols(m),mapRows(m),m.asset||'',m.theme||'',m.worldRedesignEnabled??null,m.wideSidesV1||null,m.territoryV1||null,m.verticalJourneyV1||null,2166136261]);
   const block=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>[x+i%w,y+Math.floor(i/w)]);
   const assign=[[home,block(18,37,3,2)],[tree,block(17,38,3,2)],[tree,block(33,24,2,3)],[berry,block(25,10,2,3)],[doors,block(19,34,2,3)],[maze,block(12,55,2,3)],[shrine,block(19,53,2,3)],[shrine,block(19,33,2,3)],[tree,block(17,38,3,2)],[shrine,block(19,33,2,3)]];
   db.christmasSceneMaps=Object.fromEntries(assign.map(([m],i)=>[adventureSceneId(i),m.id]));
   const add=(m,scope,cells,applied=false)=>m.sceneStagingV1.push({scope,geometry:geometry(m),applied,entries:cells.map(([x,y],j)=>({id:'qa:'+scope+':'+j,kind:'pc',ref:'qa-'+j,canonicalHero:j,x:x+10,y}))});
   assign.forEach(([m,c],i)=>add(m,adventureSceneId(i),c));
   add(home,'intro:gathering',block(18,37,3,2),true);
   home.tokens=home.sceneStagingV1.find(l=>l.scope==='intro:gathering').entries.map(e=>({id:'existing-'+e.ref,kind:'pc',ref:e.ref,name:db.pcs.find(p=>p.id===e.ref).name,x:e.x,y:e.y,hp:'',condition:'',stagingEntryId:e.id}));
   berry.sceneStagingV1.push({scope:'encounter:map',geometry:geometry(berry),applied:false,entries:[{id:'qa-m1',kind:'monster',canonicalEncounter:'mite-1',name:'Snow-Tuft Mite 1',x:43,y:22},{id:'qa-m2',kind:'monster',canonicalEncounter:'mite-2',name:'Snow-Tuft Mite 2',x:42,y:32}]});
   shrine.sceneStagingV1.push({scope:'encounter:map',geometry:geometry(shrine),applied:false,entries:[{id:'qa-g',kind:'monster',canonicalEncounter:'guardian',name:'Hollowroot Guardian',x:30,y:45}]});
   db.christmasPrologueDraft={scenes:Object.fromEntries(db.pcs.map(p=>['hero:'+p.id,Object.fromEntries(ADVENTURE_FIELDS.map(k=>[k,'QA private solo '+p.id+' '+k]))]))};
   db.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:Object.fromEntries(ADVENTURE_ONE_SCENES.map((_,i)=>[adventureSceneId(i),Object.fromEntries(ADVENTURE_FIELDS.map(k=>[k,'QA private adventure '+i+' '+k]))]))};
   save();goto('pcs');
  });
  const original=await page.evaluate(()=>JSON.stringify({pcs:db.pcs,sheets:db.sheets,solo:db.christmasPrologueDraft,adventure:db.adventureScriptDraft,maps:db.maps,commerce:db.evergardenCommerce}));
  // Real import interface, synthetic profile (not the player's actual file).
  const hero={app:'The Shattered Hive Bug Hero Creator',version:1,hero:{name:'Etheria',bug:'Moth',power:'Healing others',gear:'Magic staff',trait:'QA curious'}};
  await page.locator('#heroImporter').setInputFiles({name:'qa-etheria.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(hero))});
  await page.waitForFunction(()=>db.pcs.length===7);
  const id=await page.evaluate(()=>db.pcs.find(p=>p.name==='Etheria').id);
  assert.equal(await page.evaluate(()=>christmasIntroDescriptors().length),8);
  assert.equal(await page.evaluate(()=>christmasIntroDescriptors().at(-1).title),'The Seven Heroes Gather');
  assert.equal(await page.evaluate(()=>christmasIntroHeroes().at(-1).name),'Etheria');
  await page.evaluate(id=>{selectedSheetPC=id;goto('sheet')},id);
  const details=page.locator('#hero-build-workshop');await details.evaluate(e=>e.open=true);
  const apply=page.locator('[data-etheria-apply]');
  assert(await apply.isEnabled());
  const beforeFail=await page.evaluate(()=>JSON.stringify(db));
  await page.evaluate(()=>{window.qaSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaSet.call(this,k,v)}});
  await apply.click();assert.equal(await page.evaluate(()=>JSON.stringify(db)),beforeFail,'Failed sheet write must roll back');
  await page.evaluate(()=>Storage.prototype.setItem=window.qaSet);
  await apply.click();await page.waitForFunction(id=>db.pcs.find(p=>p.id===id).class==='Cleric',id);
  assert.deepEqual(await page.evaluate(id=>({hp:db.sheets[id].currentHp,ac:db.sheets[id].ac,slots:db.sheets[id].spellSlots,scores:db.sheets[id].scores}),id),{hp:10,ac:14,slots:{1:2},scores:{STR:8,DEX:14,CON:14,INT:12,WIS:17,CHA:10}});
  assert.match(await page.evaluate(id=>db.sheets[id].inventory,id),/Total starting currency: 37 GP/);
  await page.locator('#hero-build-workshop').evaluate(e=>e.open=true);assert(await apply.isDisabled());
  await page.locator('[data-etheria-intro]').click();
  assert.match(await page.evaluate(id=>db.christmasPrologueDraft.scenes['hero:'+id].readAloud,id),/THE LANTERN THAT WOULD NOT FADE/);
  const preserved=await page.evaluate(id=>{
   const sheets={...db.sheets};delete sheets[id];const solo=clone(db.christmasPrologueDraft);delete solo.scenes['hero:'+id];
   return JSON.stringify({pcs:db.pcs.filter(p=>p.id!==id),sheets,solo,adventure:db.adventureScriptDraft,maps:db.maps,commerce:db.evergardenCommerce})
  },id);
  assert.equal(preserved,original,'Import/build/intro altered existing records');
  assert.deepEqual(await page.evaluate(()=>livePartyHud().at(-1).spellSlots),[{level:1,remaining:2}]);
  assert.equal(await page.evaluate(()=>livePartyHud().at(-1).portrait),'assets/hero-tokens/portraits/etheria_miniature.png');
  console.log('PASS real import, guarded blank build, save rollback, currency, new solo, original six records and campaign preparation preserved');
  // 18 scenes through the real guarded UI.
  await page.evaluate(()=>{christmasIntroSelection=christmasIntroDescriptors()[0].id;goto('runner')});
  await page.locator('[data-guided-enter]').click();const baseline=await page.evaluate(()=>JSON.stringify(db));
  const confirm=async()=>{await page.locator('#ar-transition-decisions').check();await page.getByRole('button',{name:'Confirm next scene'}).click()};
  const selected=page.locator('#guided-scene-select'),next=page.getByRole('button',{name:'Next scene →',exact:true});
  assert.equal(await selected.locator('option').count(),18);
  for(let i=0;i<18;i++){
   assert.equal(await selected.inputValue(),String(i));
   if(i===6)assert.match(await page.locator('[data-guided-panel="readAloud"]').innerText(),/LANTERN THAT WOULD NOT FADE/);
   if(i===7){
    const narration=await page.locator('[data-guided-panel="readAloud"]').innerText();
    assert.match(narration,/Seven small figures/);assert.match(narration,/Six distant silver points/);
   }
   if(i>6){await page.getByRole('button',{name:'Review placements',exact:true}).click();
    const dialog=page.locator('#runner-staging-dialog');await dialog.waitFor();
    const extra=dialog.locator('[data-layer="etheria"]');assert.equal(await extra.count(),1,'Missing supplement '+i);
    assert.equal(await extra.locator('input[type=checkbox]').isChecked(),false);
    assert.match(await extra.innerText(),/Etheria/);
    await dialog.getByRole('button',{name:'Close',exact:true}).click();
   }
   assert.equal(await page.evaluate(()=>JSON.stringify(db)),baseline,'Navigation/readiness changed private data '+i);
   if(i<17){await next.click();await confirm()}
  }
  assert(await next.isDisabled());
  // A saved private gathering script remains byte-for-byte unchanged, while the separate cue is visible.
  await page.evaluate(()=>{db.christmasPrologueDraft.scenes.gathering={readAloud:'QA saved six-person text'};render()});
  await selected.selectOption('7');await confirm();
  assert.match(await page.getByRole('region',{name:'Seventh hero gathering cue'}).innerText(),/six lights/);
  assert.equal(await page.locator('[data-guided-panel="readAloud"] .guided-script').textContent(),'QA saved six-person text');
  console.log('PASS 18 guarded scenes, seven introductions/arrivals, unchanged six-light canon, all 11 independent Etheria previews, stored gathering preserved');
  // Explicit independent placement on the expanded map: only the new hero, no existing position changes.
  await page.getByRole('button',{name:'Review placements',exact:true}).click();const dialog=page.locator('#runner-staging-dialog');await dialog.waitFor();
  for(const el of await dialog.locator('[data-layer] .staging-check input[type=checkbox]:checked').all())await el.uncheck();
  await dialog.locator('[data-layer="etheria"] .staging-check input').check();
  await page.waitForFunction(()=>{const img=document.querySelector('#runner-staging-grid .map-custom-image');return img?.complete&&img.naturalWidth===1024});
  const mapPrior=await page.evaluate(()=>JSON.stringify(mapState().scenes.find(m=>m.id==='home-hive-orthographic-v1')));
  await dialog.getByRole('button',{name:'Save selected layouts',exact:true}).click();
  assert.match(await dialog.locator('#runner-staging-message').textContent(),/Selected layouts saved/);
  assert.equal(await page.evaluate(()=>mapState().scenes.find(m=>m.id==='home-hive-orthographic-v1').tokens.length),6);
  accept=false;await dialog.getByRole('button',{name:'Confirm selected placement'}).click();
  assert.equal(await page.evaluate(()=>mapState().scenes.find(m=>m.id==='home-hive-orthographic-v1').tokens.length),6);
  accept=true;await dialog.getByRole('button',{name:'Confirm selected placement'}).click();
  assert.match(await dialog.locator('#runner-staging-message').textContent(),/Placement completed/);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  const mapAfter=await page.evaluate(()=>clone(mapState().scenes.find(m=>m.id==='home-hive-orthographic-v1'))),old=JSON.parse(mapPrior);
  assert.deepEqual(mapAfter.tokens.slice(0,6),old.tokens);assert.deepEqual(mapAfter.revealed,old.revealed);
  assert.equal(mapAfter.tokens.filter(t=>t.ref===id).length,1);
  assert.deepEqual(mapAfter.sceneStagingV1.filter(l=>!l.scope.startsWith('etheria:')),old.sceneStagingV1);
  // Seven-player combat presets, no auto-start, existing hidden creature coordinates unchanged.
  await selected.selectOption('11');await confirm();
  await page.getByRole('button',{name:'Prepare optional encounter'}).click();
  const launch=page.locator('.sh-encounter-launch');await launch.waitFor();
  assert.equal(await launch.locator('[data-launch-key]').count(),2);
  assert.equal(await page.evaluate(()=>db.combat.participants.length),0);
  await launch.locator('[data-launch-close]').click();
  assert.equal(await page.evaluate(()=>christmasCombatPreset('guardian').hp),36);
  await page.getByRole('button',{name:'← Adventure Runner',exact:true}).click();
  await selected.selectOption('7');await confirm();
  await page.getByRole('button',{name:'Open DM map'}).click();
  const snap=await page.evaluate(()=>livePlayerSnapshot());
  assert.equal(snap.party.length,7);assert(!JSON.stringify(snap).includes('QA private'));
  const open=context.waitForEvent('page');await page.getByRole('button',{name:/Open Player Display/}).first().click();const tv=await open;
  tv.on('pageerror',e=>errors.push('TV: '+e.message));await tv.waitForLoadState('load');await tv.waitForFunction(()=>document.querySelector('#status')?.dataset.online==='true',{},{timeout:15000});
  await tv.getByRole('button',{name:'TV Mode'}).click();await tv.locator('.party-card').last().waitFor({state:'visible'});
  assert.equal(await tv.locator('.party-card').count(),7);
  assert.equal(await tv.locator('#party-top .party-card').count(),4);assert.equal(await tv.locator('#party-bottom .party-card').count(),3);
  await tv.locator('img[src$="etheria_miniature.png"]').waitFor();
  assert.equal(await tv.locator('img[src$="etheria_miniature.png"]').evaluate(e=>e.complete&&e.naturalWidth>0),true);
  assert.deepEqual(errors,[]);
  console.log('PASS explicit independent placement, cancel safety, original token/fog preservation, seven-player encounters, TV 4+3 layout and approved portrait');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
