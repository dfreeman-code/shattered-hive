'use strict';
// Full Runner staging rehearsal with synthetic campaign only. All web traffic local.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8868,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let i=0;i<60;i++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:900}});await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[],prompts=[];let accept=true;page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{prompts.push(d.message());return accept?d.accept():d.dismiss()});
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  // Current-story presentation must never resurrect archived starter lore.
  const canonBefore=await page.evaluate(()=>clone(db));
  for(const [route,required,forbidden] of [
   ['dashboard','Story continuity',/Queen Aurelia|Mycora|Dewdrop Hollow|Accord of the Six Wings/i],
   ['leveling','The Great Christmas Caper',/missing crickets|Old Root Tunnel|Heartseed|Mycora/i],
   ['village','Hearthhollow Village Builder',/Dewdrop Hollow|Professor Chirpwick|Dewdrop Stream/i],
   ['rivals','Rival-party draft',/confirmed Gilded Mandibles roster/i],
   ['decisions','Current story canon',/Queen Aurelia|Mycora/i]
  ]){
   await page.evaluate(route=>goto(route),route);
   const visible=await page.locator('#app').innerText();
   assert(visible.includes(required),route+' missing current-story label');
   assert(!forbidden.test(visible),route+' contains archived story prompt');
   if(route==='rivals')assert.match(visible,/not confirmed current-story NPCs/);
  }
  assert.deepEqual(await page.evaluate(()=>clone(db)),canonBefore,'Read-only story views changed data');
  await page.evaluate(async()=>{
   const testHero={app:'The Shattered Hive Bug Hero Creator',version:1,hero:{name:'QA continuity hero',bug:'Beetle'}};
   await importBugHero({target:{files:[new File([JSON.stringify(testHero)],'qa-hero.json',{type:'application/json'})],value:''}});
  });
  assert.equal(await page.evaluate(()=>db.pcs.find(p=>p.name==='QA continuity hero')?.location),'Hearthhollow');
  assert.deepEqual(await page.evaluate(()=>clone(db.storyArchives)),canonBefore.storyArchives,'Hero import changed the story archive');
  await page.evaluate(before=>{db=clone(before);save();goto('dashboard')},canonBefore);
  console.log('PASS current-story dashboard, leveling, village, optional rival draft, decisions and new hero location; story archive unchanged');
  // Interaction overlays are deliberately local read-only DM UI, using synthetic data.
  const beforeInteraction=await page.evaluate(()=>clone(db));
  await page.evaluate(()=>{
   db.npcs=clone(VESPER_STORY_STARTERS.npcs);db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   db.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:{
    'a1-scene-01':{checks:'PINE-NEEDLE TOSS: three DC 10 Dexterity checks; two successes earn a medal.\nFIREFLY LANTERN DANCE: DC 10 Animal Handling or Performance.',dmNotes:'Honeycake tasting is roleplay only.',npcDialogue:'QA festival dialogue'},
    'a1-scene-04':{encounters:'QA current encounter guidance'}
   }};
   const ms=mapState(),home=mapApprovedHomeHivePreset(),berry=mapTopDownFrozenBerryPreset();mapSideExpansion(home);
   home.tokens=[{id:'qa-baker',kind:'npc',ref:'vesper-bramble',name:'Bramble Crust',x:22,y:28,showToPlayers:false}];
   berry.tokens=[{id:'qa-mite',kind:'monster',canonicalEncounter:'mite-1',name:'Snow-Tuft Mite 1',x:20,y:28,showToPlayers:false}];
   berry.dmMarkers=[{id:'qa-cue',type:'E',title:'QA encounter cue',x:16,y:28,scriptScene:3,scriptField:'encounters',notes:'QA DM marker instructions'}];
   ms.scenes=[home,berry];ms.active=home.id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;
   db.christmasSceneMaps={'a1-scene-01':home.id,'a1-scene-04':berry.id};christmasIntroSelection=null;adventurePreviewIndex=0;goto('maps');
  });
  const interactionState=await page.evaluate(()=>JSON.stringify(db));
  const activity=page.locator('#map-board [data-map-activity="needle"]'),pop=page.locator('#sh-map-interaction-popup');
  assert.equal(await page.locator('.sh-map-activity').count(),3);
  assert(Math.abs(parseFloat(await activity.evaluate(e=>e.style.left))-26)<.01,'widened artwork offset');
  await activity.hover();
  await pop.waitFor({state:'visible'});
  assert.match(await pop.innerText(),/three DC 10 Dexterity checks/);
  assert.match(await pop.innerText(),/specific game host not named/);
  assert.equal(await pop.getByRole('button',{name:/Open NPC: Mayor Maribel/}).count(),1);
  assert.equal(await page.evaluate(()=>JSON.stringify(db)),interactionState,'Hover wrote campaign data');
  await pop.getByRole('button',{name:/Open Scene 1/}).click();
  assert.equal(await page.evaluate(()=>page),'runner');
  assert.equal(await page.evaluate(()=>adventureSpotlight),'checks');
  assert.equal(await page.evaluate(()=>JSON.stringify(db)),interactionState,'Reference navigation wrote campaign data');
  await page.evaluate(()=>goto('maps'));
  await page.locator('[data-token="qa-baker"]').hover();
  assert.match(await pop.innerText(),/Bramble Crust/);
  assert.equal(await pop.getByRole('button',{name:/Open NPC: Bramble Crust/}).count(),1);
  assert.equal(await pop.getByRole('button',{name:/Visit shop/}).count(),1);
  await page.evaluate(()=>{const ms=mapState();ms.active='caper-frozen-berry-orthographic-v1';adventurePreviewIndex=3;render()});
  await page.locator('[data-token="qa-mite"]').hover();
  assert.match(await pop.innerText(),/AC 12/);
  assert.match(await pop.innerText(),/Offering crumbs succeeds without a roll/);
  assert.equal(await pop.getByRole('button',{name:/Open encounter:/}).count(),1);
  await page.locator('[data-dm-marker="qa-cue"]').hover();
  assert.match(await pop.innerText(),/QA current encounter guidance/);
  await page.evaluate(()=>{const ms=mapState();ms.active='home-hive-orthographic-v1';adventurePreviewIndex=0;ms.viewMode='player';render()});
  assert.equal(await page.locator('.sh-map-activity').count(),0);
  assert.equal(await pop.count(),0);
  assert.equal(await page.evaluate(()=>JSON.stringify(livePlayerSnapshot()).includes('PINE-NEEDLE TOSS')),false);
  await page.evaluate(()=>{mapState().viewMode='dm';db.adventureScriptDraft.scenes['a1-scene-01'].checks='FIREFLY LANTERN DANCE: changed DC 13';render()});
  assert.equal(await activity.count(),0,'Removed game should not be recreated from archived rules');
  await page.locator('#map-board [data-map-activity="dance"]').hover();
  assert.match(await pop.innerText(),/changed DC 13/);
  await page.evaluate(before=>{db=clone(before);save();goto('dashboard')},beforeInteraction);
  console.log('PASS festival pins, saved rules, widened geometry, NPC/shop/encounter/script links, read-only navigation and player privacy');


  await page.evaluate(()=>{
   db.pcs=[
    ['qa-0','Vismund Cygnus','Spiderkin','Wizard'],['qa-1','David','Mantisborn','Rogue'],['qa-2','Snoop Bugg','Spiderkin','Warlock'],['qa-3','Dr. Newton Sparknic','Firefly Folk','Ranger'],['qa-4','Mister Potts','Beetlekin','Paladin'],['qa-5','Jawshua Red Hawk','Antfolk','Fighter']
   ].map(([id,name,species,c])=>({id,name,species,class:c,status:'Active',level:1}));
   db.npcs=clone(VESPER_STORY_STARTERS.npcs);
   for(const s of SHMerchants.model.SHOPS.filter(s=>s.id!=='bakery'))db.npcs.push({id:s.npcId,name:s.keeper,species:s.species,role:'Shopkeeper — '+s.name,status:'Alive',notes:'QA secret merchant'});
   db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   db.sessions=[{id:'qa-session',name:'QA synthetic Session 1',status:'Planned'}];db.sessionCommandSessionId='qa-session';
   db.evergardenCommerce={version:1,purses:[{id:'qa-0',seeds:1234,items:[]}],stock:[{shop:'bakery',item:'honeycake',qty:7,price:13}],relationships:[],log:[]};
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   const ms=mapState();ms.scenes=[mapApprovedHomeHivePreset(),mapTopDownFrostedRootsPreset(),mapTopDownMushroomPreset(),mapTopDownChristmasTreePreset(),mapTopDownFrozenBerryPreset(),mapTopDownThreeGlassDoorsPreset(),mapTopDownGiftPileMazePreset(),mapTopDownStarlightRootShrinePreset(),mapTopDownTinselBellPreset()];
   ms.active=ms.scenes[8].id;ms.viewMode='player';ms.selected=null;ms.fogTool='off';db.christmasSceneMaps={};
   db.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:{'a1-scene-01':{readAloud:'QA approved welcome',clues:'QA private clue'}}};
   db.christmasPrologueDraft={scenes:{'hero:qa-0':{readAloud:'QA approved introduction'}}};
   save();goto('runner');adventureReadMode=true;christmasIntroSelection='hero:qa-0';render();
  });
  const dialog=page.locator('#runner-staging-dialog'),legacy=page.locator('#map-staging-dialog'),
   saveLayout=dialog.getByRole('button',{name:'Save selected layouts',exact:true}),place=dialog.getByRole('button',{name:'Confirm selected placement',exact:true}),
   mapSelect=dialog.locator('#runner-staging-map'),counts=dialog.locator('#runner-staging-counts'),msg=dialog.locator('#runner-staging-message');
  const snapshot=()=>page.evaluate(()=>JSON.stringify(db));
  const nonMap=()=>page.evaluate(()=>{const d=clone(db);delete d.maps;return d});
  const state=()=>page.evaluate(()=>{const m=clone(db.maps);delete m.scenes;return m});
  const getMap=id=>page.evaluate(id=>clone(db.maps.scenes.find(m=>m.id===id)),id);
  const open=async(scene)=>{
   await page.evaluate(s=>{christmasIntroSelection=s.startsWith('intro:')?s.slice(6):null;if(!christmasIntroSelection)adventurePreviewIndex=Number(s.slice(-2))-1;render()},scene);
   await page.getByRole('button',{name:'Review scene staging',exact:true}).click();await dialog.waitFor();
  };
  const close=()=>dialog.getByRole('button',{name:'Close',exact:true}).click();
  const choose=async(id)=>{assert.equal(await mapSelect.inputValue(),'');assert.match(await dialog.innerText(),/narrative-first/);await mapSelect.selectOption(id)};
  const waitArt=()=>page.waitForFunction(()=>{const i=document.querySelector('#runner-staging-grid .map-custom-image');return i?.complete&&i.naturalWidth===1024&&i.naturalHeight===1536});
  const layer=k=>dialog.locator('[data-layer="'+k+'"]');
  const HOME='home-hive-orthographic-v1',ROOT='frosted-root-tunnels-orthographic-v1',MARKET='mushroom-market-orthographic-v1',TREE='caper-tree-base-orthographic-v1',BERRY='caper-frozen-berry-orthographic-v1',DOORS='caper-glass-doors-orthographic-v1',MAZE='caper-gift-maze-orthographic-v1',SHRINE='caper-starlight-shrine-orthographic-v1',TINSEL='caper-tinsel-crossing-orthographic-v1';
  const scenes=[
   [ROOT,'intro:hero:qa-0',1],[MARKET,'intro:hero:qa-1',1],[TREE,'intro:hero:qa-2',1],[HOME,'intro:hero:qa-3',1],[HOME,'intro:hero:qa-4',1],[ROOT,'intro:hero:qa-5',1],
   [HOME,'intro:gathering',7],...[HOME,TREE,TREE,BERRY,DOORS,MAZE,SHRINE,SHRINE,TREE,SHRINE].map((id,i)=>[id,'a1-scene-'+String(i+1).padStart(2,'0'),[10,9,9,10,10,11,8,7,8,7][i]])
  ];
  const original=await snapshot(),otherOriginal=await nonMap(),mapStateOriginal=await state();
  for(const [id,scene,n] of scenes){
   await open(scene);if(await mapSelect.count())await choose(id);await waitArt();
   assert.match(await counts.innerText(),new RegExp('^'+n+' to add · 0 existing preserved · 0 blocked$'),scene);
   assert.equal(await dialog.locator('.staging-dot.ready').count(),n,scene);
   assert(await place.isDisabled(),scene);assert.equal(await snapshot(),original,'Preview changed campaign: '+scene);
   if(scene==='a1-scene-04'||scene==='a1-scene-07'){await layer('encounters').getByRole('checkbox',{name:'Include optional enemies'}).check();assert.equal(await dialog.locator('.staging-dot.ready').count(),n+(scene.endsWith('04')?2:1));assert.equal(await snapshot(),original)}
   if(scene==='a1-scene-06'){const supplemental=layer('mapEncounter');assert.match(await supplemental.innerText(),/Manual supplemental option only/);await supplemental.getByRole('checkbox',{name:'Include optional enemies'}).check();assert.equal(await supplemental.getByRole('checkbox',{name:'Select Optional map-default encounter aids'}).isChecked(),false);assert.equal(await dialog.locator('.staging-dot.ready').count(),n);await supplemental.getByRole('checkbox',{name:'Select Optional map-default encounter aids'}).check();assert.equal(await dialog.locator('.staging-dot.ready').count(),n+1);assert.equal(await snapshot(),original);await supplemental.getByRole('checkbox',{name:'Include optional enemies'}).uncheck();assert.equal(await supplemental.getByRole('checkbox',{name:'Select Optional map-default encounter aids'}).isChecked(),false)}
   if(scene==='a1-scene-04'||scene==='a1-scene-10'){assert.equal(await layer('npcs').getByRole('checkbox').isChecked(),false);assert.match(await layer('npcs').innerText(),/Only|only if true in play/)}
   await close();
  }
  assert.deepEqual(await state(),mapStateOriginal);assert.deepEqual(await nonMap(),otherOriginal);
  // The existing Prepare Scene checklist still serves its map/encounter/music references.
  await page.evaluate(()=>{christmasIntroSelection=null;adventurePreviewIndex=1;render()});
  await page.getByRole('button',{name:'Prepare Scene',exact:true}).click();const preflight=page.getByRole('dialog',{name:'Scene preparation checklist'});await preflight.getByRole('button',{name:'Review map staging'}).click();await waitArt();await close();await preflight.getByRole('button',{name:'Return to scene'}).click();assert.equal(await snapshot(),original);
  // No automatic map choice, no fallback after an explicit no-map override, no suggestion on a different manual map.
  await page.evaluate(()=>{db.christmasSceneMaps['a1-scene-01']=''});await open('a1-scene-01');assert.equal(await mapSelect.count(),0);assert.match(await dialog.innerText(),/No map assigned/);await close();
  await page.evaluate(id=>{delete db.christmasSceneMaps['a1-scene-01'];db.christmasSceneMaps['a1-scene-02']=id},HOME);
  await open('a1-scene-02');assert.match(await dialog.innerText(),/Manual assignment preserved/);assert(await saveLayout.isDisabled());assert(await place.isDisabled());await close();
  await page.evaluate(()=>{delete db.christmasSceneMaps['a1-scene-02'];db.christmasSceneMaps['a1-scene-02']='missing-qa-map'});await open('a1-scene-02');assert.match(await dialog.innerText(),/Assigned map unavailable/);await close();await page.evaluate(()=>delete db.christmasSceneMaps['a1-scene-02']);
  // A blocked suggested PC can be corrected in the original editor directly from Runner.
  await page.evaluate(id=>{const m=db.maps.scenes.find(m=>m.id===id);m.fogWalls=[9*40+6]},ROOT);
  await open('intro:hero:qa-0');await choose(ROOT);assert.match(await counts.innerText(),/1 blocked/);assert(await saveLayout.isDisabled());
  await layer('players').getByRole('button',{name:'Edit players & manual entries'}).click();await legacy.waitFor();
  await page.waitForFunction(()=>{const i=document.querySelector('#staging-grid .map-custom-image');return i?.complete&&i.naturalWidth===1024&&i.naturalHeight===1536});
  await legacy.getByRole('button',{name:'Load suggested player positions'}).click();await legacy.getByLabel('Column for entry 1').fill('8');await legacy.getByLabel('Column for entry 1').press('Tab');await legacy.getByRole('button',{name:'Save layout',exact:true}).click();
  assert.match(await legacy.locator('#staging-message').innerText(),/Layout saved/);await legacy.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await mapSelect.inputValue(),ROOT);assert.match(await layer('players').innerText(),/Saved · not placed/);assert(await saveLayout.isDisabled());assert(!(await place.isDisabled()));assert.deepEqual(await state(),mapStateOriginal);await close();
  // Batch conflict across saved layers is blocked; stale map and roster changes fail closed.
  await open('a1-scene-02');await waitArt();const beforeStale=await snapshot();await page.evaluate(()=>{window.qaOldNpcs=clone(db.npcs);db.npcs.find(n=>n.id==='vesper-tilly').status='Missing';SHStaging.runnerSave()});
  assert.match(await msg.innerText(),/Readiness changed/);await page.evaluate(()=>db.npcs=window.qaOldNpcs);assert.equal(await snapshot(),beforeStale);await close();
  await open('a1-scene-02');await page.evaluate(()=>{db.maps.scenes.find(m=>m.id==='caper-tree-base-orthographic-v1').revealed=[0];SHStaging.runnerSave()});assert.match(await msg.innerText(),/map or its saved data changed/i);await close();
  await page.evaluate(()=>{db.maps.scenes.find(m=>m.id==='caper-tree-base-orthographic-v1').revealed=Array.from({length:2400},(_,i)=>i)});
  // Two different layouts targeting the same square fail as a combined plan.
  await page.evaluate(id=>{const m=db.maps.scenes.find(m=>m.id===id);window.qaTree=clone(m);m.sceneStagingV1=[{scope:'a1-scene-02',geometry:JSON.stringify([40,60,m.asset,m.theme,m.worldRedesignEnabled??null,null,null,null,2166136261]),applied:false,entries:[{id:'qa-custom',kind:'pc',ref:'qa-0',x:21,y:39}]}]},TREE);
  await open('a1-scene-02');assert.match(await counts.innerText(),/1 blocked/);assert(await saveLayout.isDisabled());assert(await place.isDisabled());await layer('npcs').getByRole('checkbox').uncheck();assert.match(await counts.innerText(),/0 blocked/);await close();
  await page.evaluate(id=>{const i=db.maps.scenes.findIndex(m=>m.id===id);db.maps.scenes[i]=window.qaTree},TREE);
  // Complete all 17 scene reviews and explicit placements in the actual story order.
  for(const [id,scene] of scenes){
   await open(scene);if(await mapSelect.count())await choose(id);await waitArt();
   if(scene==='a1-scene-01')await layer('merchants').getByRole('checkbox').check();
   if(scene==='a1-scene-04'||scene==='a1-scene-07')await layer('encounters').getByRole('checkbox',{name:'Include optional enemies'}).check();
   if(scene==='a1-scene-04'||scene==='a1-scene-10')await layer('npcs').getByRole('checkbox').check();
   const before=await getMap(id),outside=await nonMap();assert.match(await counts.innerText(),/0 blocked$/,scene+' '+await counts.innerText());
   if(scene==='a1-scene-01'){
    // Same bakery appears in both scene NPCs and map-default shops, but is counted only once.
    assert.match(await counts.innerText(),/^8 to add · 7 existing preserved · 0 blocked$/);
    const all=await snapshot();await page.evaluate(()=>{window.qaStorage=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaStorage.call(this,k,v)}});
    await saveLayout.click();assert.match(await msg.innerText(),/save failed/i);await page.evaluate(()=>Storage.prototype.setItem=window.qaStorage);assert.equal(await snapshot(),all);
   }
   if(!(await saveLayout.isDisabled())){await saveLayout.click();assert.match(await msg.innerText(),/Selected layouts saved/)}
   const saved=await getMap(id);assert.deepEqual(saved.tokens,before.tokens);assert.deepEqual(saved.dmMarkers,before.dmMarkers);
   assert(!(await place.isDisabled()),scene);
   if(scene==='a1-scene-04'){
    accept=false;await place.click();accept=true;assert.match(prompts.at(-1),/Only confirm if true in play/);assert.deepEqual(await getMap(id),saved);
    await page.evaluate(()=>{window.qaStorage=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaStorage.call(this,k,v)}});
    await place.click();assert.match(await msg.innerText(),/save failed/i);await page.evaluate(()=>Storage.prototype.setItem=window.qaStorage);assert.deepEqual(await getMap(id),saved);
   }
   await place.click();assert.match(await msg.innerText(),/Placement completed/,scene);
   const after=await getMap(id);assert.deepEqual(after.tokens.slice(0,before.tokens.length),before.tokens,scene);assert.deepEqual(after.dmMarkers.slice(0,before.dmMarkers.length),before.dmMarkers,scene);assert.deepEqual(after.revealed,before.revealed);assert.deepEqual(after.fogWalls,before.fogWalls);
   assert.deepEqual(await nonMap(),outside);assert.deepEqual(await state(),mapStateOriginal);assert(await place.isDisabled());await close();
   if(scene==='a1-scene-02'){
    // Move a PC manually in the synthetic fixture. Scene 3 must retain their progress.
    await page.evaluate(id=>{const t=db.maps.scenes.find(m=>m.id===id).tokens.find(t=>t.ref==='qa-0');t.x=2;t.y=2;save()},TREE);
   }
  }
  const home=await getMap(HOME),berry=await getMap(BERRY),shrine=await getMap(SHRINE),maze=await getMap(MAZE),tree=await getMap(TREE);
  assert.equal(home.tokens.filter(t=>t.name==='Bramble Crust').length,1);assert.equal(home.tokens.filter(t=>t.kind==='pc').length,6);
  assert.equal(berry.tokens.filter(t=>t.kind==='monster').length,2);assert.equal(shrine.tokens.filter(t=>t.kind==='monster').length,1);assert(!maze.tokens.some(t=>t.kind==='monster'));assert.equal(tree.tokens.find(t=>t.ref==='qa-0').x,2);assert.equal(tree.tokens.find(t=>t.ref==='qa-0').y,2);
  assert(berry.tokens.filter(t=>t.kind==='monster').every(t=>t.showToPlayers===false&&!t.combatantId));assert(berry.dmMarkers.every(t=>typeof t.scriptScene==='number'));
  // Cross-system rehearsal: trade with a staged merchant, stage combatants,
  // link them to the already placed hidden creatures, and verify the TV projection.
  const protectedPrep=await page.evaluate(()=>JSON.stringify([db.pcs,db.npcs,db.adventureScriptDraft,db.christmasPrologueDraft,db.encounters,db.sessions]));
  await page.evaluate(()=>SHMerchants.open('bakery','qa-0'));
  await page.locator('#merchant-buy-item').selectOption('honeycake');
  await page.locator('#merchant-buy-qty').fill('2');
  const commerceBefore=await page.evaluate(()=>JSON.stringify(db.evergardenCommerce));
  accept=false;await page.evaluate(()=>SHMerchants.checkout());accept=true;
  assert.equal(await page.evaluate(()=>JSON.stringify(db.evergardenCommerce)),commerceBefore);
  await page.evaluate(()=>SHMerchants.checkout());
  const bought=await page.evaluate(()=>{const s=SHMerchants.model.campaignState(db);return {p:SHMerchants.model.purse(s,'qa-0'),stock:SHMerchants.model.stock(s,'bakery','honeycake')}});
  assert.equal(bought.p.seeds,1208);assert.equal(bought.stock.qty,5);
  await page.locator('#merchant-sell-item').selectOption('honeycake');
  await page.locator('#merchant-sell-qty').fill('1');
  await page.evaluate(()=>SHMerchants.checkout());
  const sold=await page.evaluate(()=>{const s=SHMerchants.model.campaignState(db);return {p:SHMerchants.model.purse(s,'qa-0'),stock:SHMerchants.model.stock(s,'bakery','honeycake')}});
  assert.equal(sold.p.seeds,1214);assert.equal(sold.stock.qty,6);
  // The entire transaction must roll back if local persistence fails.
  const tradeSaved=await page.evaluate(()=>JSON.stringify(db.evergardenCommerce));
  await page.locator('#merchant-buy-item').selectOption('honeycake');await page.locator('#merchant-buy-qty').fill('1');
  await page.evaluate(()=>{window.qaStorage=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaStorage.call(this,k,v)}});
  await page.evaluate(()=>SHMerchants.checkout());await page.evaluate(()=>Storage.prototype.setItem=window.qaStorage);
  assert.equal(await page.evaluate(()=>JSON.stringify(db.evergardenCommerce)),tradeSaved);
  console.log('PASS: staged bakery, cancelled/confirmed purchase, sale, purse/stock arithmetic and atomic failed trade');
  await page.evaluate(()=>{goto('runner');christmasIntroSelection=null;adventurePreviewIndex=3;adventureReadMode=true;render()});
  await page.getByRole('button',{name:'Assisted Combat',exact:true}).click();
  await page.locator('#ar-combat-enemy-count').selectOption('2');
  await page.locator('#ar-combat-include-party').check();await page.locator('#ar-combat-confirm').check();
  await page.getByRole('button',{name:'Stage selected combatants',exact:true}).click();
  const stagedCombat=await page.evaluate(()=>clone(db.combat));
  assert.equal(stagedCombat.active,false);assert.equal(stagedCombat.participants.length,8);
  const mites=stagedCombat.participants.filter(p=>!p.pcId);
  await page.evaluate(id=>{const ms=mapState();ms.active=id;ms.viewMode='dm';ms.fogTool='off';goto('maps')},BERRY);
  await page.locator('.map-tactical-toggle').first().click();
  const tactics=page.getByRole('region',{name:'Tactical combat tools'});
  const miteTokens=berry.tokens.filter(t=>t.kind==='monster').sort((a,b)=>a.name.localeCompare(b.name));
  await page.evaluate(id=>mapSelect(id),miteTokens[1].id);
  await tactics.getByLabel('Unplaced combatant').selectOption(mites[0].id);
  assert(await tactics.getByRole('button',{name:'Place on map',exact:true}).isDisabled());
  assert(await tactics.getByRole('button',{name:'Link selected token',exact:true}).isDisabled());
  const preLink=await getMap(BERRY);
  await page.evaluate(id=>{mapTacticalPlace(db.combat.participants.find(p=>p.id===id),1,1);mapTacticalLink()},mites[0].id);
  assert.deepEqual(await getMap(BERRY),preLink);
  for(let i=0;i<2;i++){
   await page.evaluate(id=>mapSelect(id),miteTokens[i].id);
   await tactics.getByLabel('Unplaced combatant').selectOption(mites[i].id);
   assert(await tactics.getByRole('button',{name:'Place on map',exact:true}).isDisabled());
   if(i===0){accept=false;await tactics.getByRole('button',{name:'Link selected token',exact:true}).click();accept=true;assert.deepEqual(await getMap(BERRY),preLink)}
   await tactics.getByRole('button',{name:'Link selected token',exact:true}).click();
  }
  const linked=await getMap(BERRY);
  assert.equal(linked.tokens.length,preLink.tokens.length);
  assert.deepEqual(linked.tokens,preLink.tokens.map(t=>t.id===miteTokens[0].id?{...t,combatantId:mites[0].id}:t.id===miteTokens[1].id?{...t,combatantId:mites[1].id}:t));
  assert.deepEqual(await page.evaluate(()=>db.combat),stagedCombat);
  // A real move followed by the tactical Undo restores position, fog and history.
  const pcBefore=await page.evaluate(()=>{const m=currentMap();return {map:clone(m),history:clone(mapState().history)}});
  await page.evaluate(()=>{const t=currentMap().tokens.find(t=>t.kind==='pc');mapMove(t,t.x===1?2:1,1)});
  await tactics.getByRole('button',{name:'Undo last move',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>({map:clone(currentMap()),history:clone(mapState().history)})),pcBefore);
  await page.evaluate(id=>{goto('combat');combatUpdate(id,'hp',-4)},mites[0].id);
  assert.equal(await page.evaluate(id=>db.combat.participants.find(p=>p.id===id).hp,mites[0].id),0);
  await page.evaluate(id=>{combatUpdate(id,'hp',999);combatUpdate(id,'maxHp',3)},mites[0].id);
  assert.deepEqual(await page.evaluate(id=>{const p=db.combat.participants.find(p=>p.id===id);return [p.hp,p.maxHp]},mites[0].id),[3,3]);
  await page.evaluate(()=>{combatSort();combatNext();combatInitiativeSetTvVisible(true);const m=currentMap();m.fogVision2=false;m.revealed=Array.from({length:2400},(_,i)=>i);m.playerShared=true;save()});
  const projection=await page.evaluate(()=>livePlayerSnapshot());assert.equal(projection.initiative.order.length,8);assert.equal(projection.initiative.order.filter(p=>p.name==='Opponent').length,2);
  assert(!JSON.stringify(projection).includes('Snow-Tuft Mite'));assert(!projection.scene.tokens.some(t=>miteTokens.some(q=>q.id===t.id)));
  assert.equal(await page.evaluate(()=>JSON.stringify([db.pcs,db.npcs,db.adventureScriptDraft,db.christmasPrologueDraft,db.encounters,db.sessions])),protectedPrep);
  await page.evaluate(()=>{goto('runner');christmasIntroSelection=null;adventurePreviewIndex=3;adventureReadMode=true;render()});
  if(!(await page.locator('.dm-journal').getAttribute('open')!==null))await page.locator('.dm-journal summary').click();
  await page.locator('#dm-journal-kind').selectOption('choice');
  await page.locator('#dm-journal-text').fill('QA synthetic choice: the party negotiated a safe crossing.');
  await page.getByRole('button',{name:'Record Event',exact:true}).click();
  if(!(await page.locator('.dm-journal').getAttribute('open')!==null))await page.locator('.dm-journal summary').click();
  await page.getByRole('button',{name:'Preview Recap',exact:true}).click();
  await page.getByRole('button',{name:'Approve Recap',exact:true}).click();
  assert.equal(await page.evaluate(()=>dmJournalData('qa-session').approved),null);
  await page.locator('#dm-journal-approve').check();
  await page.getByRole('button',{name:'Approve Recap',exact:true}).click();
  const recap=await page.evaluate(()=>dmJournalData('qa-session').approved.text);
  assert.match(recap,/QA synthetic choice/);assert(!recap.includes('QA approved welcome'));
  assert(!JSON.stringify(await page.evaluate(()=>livePlayerSnapshot())).includes('QA synthetic choice'));
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.evaluate(()=>dmJournalData('qa-session').approved.text),recap);
  assert.equal(await page.evaluate(()=>db.sessions.find(s=>s.id==='qa-session').status),'Planned');
  assert.equal(await page.evaluate(()=>JSON.stringify(db.evergardenCommerce)),tradeSaved);
  assert.equal(await page.evaluate(()=>db.combat.active),true);
  assert.equal(await page.evaluate(()=>livePlayerSnapshot().initiative),null);
  assert.equal((await getMap(BERRY)).tokens.filter(t=>t.kind==='monster'&&t.combatantId&&!t.showToPlayers).length,2);
  console.log('PASS: assisted combat linked existing staged enemies without duplication, cancelled and wrong links blocked, move undo, bounded HP, initiative and hidden enemy privacy, synthetic reload');
  // Restore only the synthetic rehearsal baseline for the independent lock tests below.
  await page.evaluate(({id,combat,before})=>{db.combat={...combat,participants:[],history:[]};db.maps.scenes[db.maps.scenes.findIndex(m=>m.id===id)]=before;goto('runner');adventureReadMode=true;save()},{id:BERRY,combat:{name:'QA',active:false,round:1,turn:0},before:berry});
  // Locked scene remains locked after a deliberately removed token; no recreation.
  await page.evaluate(id=>{const m=db.maps.scenes.find(m=>m.id===id);m.tokens=m.tokens.filter(t=>t.name!=='Snow-Tuft Mite 2');save()},BERRY);await open('a1-scene-04');assert.match(await layer('encounters').innerText(),/Placed · locked · 1 not verified/);assert(await place.isDisabled());await close();
  assert.equal((await getMap(BERRY)).tokens.filter(t=>t.kind==='monster').length,1);
  // Active combat blocks a new saved layer; no initiative or other changes.
  await page.evaluate(id=>{db.christmasSceneMaps['a1-scene-02']=id;db.combat.active=true},TINSEL);await open('a1-scene-02');assert(await place.isDisabled());assert.match(await msg.innerText(),/Active combat/);await close();await page.evaluate(()=>{delete db.christmasSceneMaps['a1-scene-02'];db.combat.active=false});
  // Hidden staged enemies, markers and layouts never flow to the TV even when fully revealed.
  await page.evaluate(id=>{const m=db.maps.scenes.find(m=>m.id===id);m.playerShared=true;m.fogVision2=false;m.revealed=Array.from({length:2400},(_,i)=>i);db.maps.active=id;save()},BERRY);
  const tv=await page.evaluate(()=>livePlayerSnapshot());assert(tv.scene);assert(!JSON.stringify(tv).includes('Snow-Tuft Mite')&&!JSON.stringify(tv).includes('Slippery ice')&&!JSON.stringify(tv).includes('sceneStagingV1'));
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>{goto('runner');adventureReadMode=true});await open('a1-scene-04');assert.match(await layer('encounters').innerText(),/Placed · locked/);assert(await place.isDisabled());await close();
  // Narrow screen: modal fits viewport, review still usable.
  await page.setViewportSize({width:390,height:844});await open('a1-scene-04');const bounds=await dialog.boundingBox();assert(bounds.width<=390&&bounds.x>=0);await close();
  assert.deepEqual(errors,[]);console.log('PASS: all 17 Runner scenes previewed and explicitly staged, narrative choice, preflight, custom layer editor, cross-layer bakery coalescing, optional presence/enemies, stale and active-combat guards, atomic save/placement rollback, existing positions, campaign data, TV privacy, reload and mobile');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
