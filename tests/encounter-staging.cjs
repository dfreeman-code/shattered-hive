'use strict';
// Actual local artwork, synthetic campaign and combat records only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8867,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let n=0;n<60;n++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[],prompts=[];let accept=true;
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{prompts.push(d.message());return accept?d.accept():d.dismiss()});
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
   db.pcs=[
    ['qa-0','Vismund Cygnus','Spiderkin','Wizard'],['qa-1','David','Mantisborn','Rogue'],['qa-2','Snoop Bugg','Spiderkin','Warlock'],['qa-3','Dr. Newton Sparknic','Firefly Folk','Ranger'],['qa-4','Mister Potts','Beetlekin','Paladin'],['qa-5','Jawshua Red Hawk','Antfolk','Fighter']
   ].map(([id,name,species,c])=>({id,name,species,class:c,status:'Active',level:1}));
   db.npcs=clone(VESPER_STORY_STARTERS.npcs);db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   const ms=mapState();ms.scenes=[mapApprovedHomeHivePreset(),mapTopDownFrostedRootsPreset(),mapTopDownMushroomPreset(),mapTopDownChristmasTreePreset(),mapTopDownFrozenBerryPreset(),mapTopDownThreeGlassDoorsPreset(),mapTopDownGiftPileMazePreset(),mapTopDownStarlightRootShrinePreset(),mapTopDownTinselBellPreset()];
   ms.active=ms.scenes[0].id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;db.christmasSceneMaps={};
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   save();goto('maps');
  });
  const dialog=page.locator('#map-staging-dialog'),scope=dialog.locator('#staging-scope'),clues=dialog.getByRole('button',{name:'Load suggested clues & hazards',exact:true}),enemies=dialog.getByRole('button',{name:/Load suggestions with optional enemies/}),saveLayout=dialog.getByRole('button',{name:'Save layout',exact:true}),place=dialog.getByRole('button',{name:'Confirm placement',exact:true});
  const snapshot=()=>page.evaluate(()=>JSON.stringify(db)),getMap=()=>page.evaluate(()=>clone(currentMap())),nonMaps=()=>page.evaluate(()=>{const d=clone(db);delete d.maps;return d});
  const open=async(mapId,scene)=>{
   await page.evaluate(id=>{mapState().active=id;mapState().selected=null;render()},mapId);
   await page.getByRole('button',{name:'Scene staging',exact:true}).click();
   await scope.selectOption(scene);
  };
  const close=()=>dialog.getByRole('button',{name:'Close',exact:true}).click();
  const waitArt=()=>page.waitForFunction(()=>{const i=document.querySelector('#staging-grid .map-custom-image');return i?.complete&&i.naturalWidth===1024&&i.naturalHeight===1536});
  const load=async(withEnemies=false)=>{await waitArt();await (withEnemies?enemies:clues).click()};
  const HOME='home-hive-orthographic-v1',TREE='caper-tree-base-orthographic-v1',BERRY='caper-frozen-berry-orthographic-v1',DOORS='caper-glass-doors-orthographic-v1',MAZE='caper-gift-maze-orthographic-v1',SHRINE='caper-starlight-shrine-orthographic-v1',TINSEL='caper-tinsel-crossing-orthographic-v1';
  const recipes=[[HOME,1,2,0],[TREE,2,2,0],[TREE,3,2,0],[BERRY,4,4,2],[DOORS,5,4,0],[MAZE,6,4,0],[SHRINE,7,2,1],[SHRINE,8,1,0],[TREE,9,1,0],[SHRINE,10,1,0]];
  for(const [m,s,n,k] of recipes){
   await open(m,'encounter:a1-scene-'+String(s).padStart(2,'0'));const before=await snapshot();
   assert.equal(await enemies.count(),k?1:0);await load();
   assert.equal(await dialog.locator('.staging-row').count(),n);
   assert.equal(await dialog.locator('.staging-dot.ready').count(),n);
   assert.equal(await dialog.getByRole('button',{name:'Add PC to layout'}).count(),0);assert.equal(await dialog.getByRole('button',{name:'Add NPC to layout'}).count(),0);
   const rows=await dialog.locator('.staging-row').evaluateAll(rs=>rs.map(r=>({x:+r.querySelector('input[aria-label^="Column"]').value,y:+r.querySelector('input[aria-label^="Row"]').value,private:r.innerText.includes('Private')})));
   assert(rows.every(r=>r.x>=1&&r.x<=40&&r.y>=1&&r.y<=60&&r.private));assert(await place.isDisabled());assert.equal(await snapshot(),before);await close();
   if(k){await open(m,'encounter:a1-scene-'+String(s).padStart(2,'0'));await load(true);assert.equal(await dialog.locator('.staging-row').count(),n+k);assert.equal(await dialog.locator('.staging-dot.ready').count(),n+k);assert.equal(await snapshot(),before);await close()}
  }
  assert.equal(await page.evaluate(()=>adventureRunnerMapId(0)),'');
  await open(TINSEL,'encounter:map');await load();assert.equal(await dialog.locator('.staging-row').count(),3);await close();
  await open(MAZE,'encounter:map');assert.equal(await clues.count(),0);await load(true);assert.match(await dialog.innerText(),/Ribbon Snare Wisp/);await close();
  await open(HOME,'encounter:intro:gathering');assert.equal(await clues.count(),0);assert.equal(await enemies.count(),0);await close();
  // Manual map overrides and geometry suppress canonical suggestions.
  await page.evaluate(()=>{db.christmasSceneMaps['a1-scene-06']='home-hive-orthographic-v1'});
  await open(HOME,'encounter:a1-scene-06');assert.equal(await clues.count(),0);await close();
  await page.evaluate(()=>{delete db.christmasSceneMaps['a1-scene-06'];mapState().scenes.find(m=>m.id==='caper-glass-doors-orthographic-v1').cols=41});
  await open(DOORS,'encounter:a1-scene-05');assert.equal(await clues.count(),0);assert.match(await dialog.innerText(),/geometry changed/);await close();
  await page.evaluate(()=>{currentMap().cols=40;window.qaPcs=clone(db.pcs);db.pcs=db.pcs.slice(0,3)});
  await open(BERRY,'encounter:a1-scene-04');await load(true);assert.equal(await dialog.locator('.staging-row').count(),5);assert.equal(await dialog.getByText('Snow-Tuft Mite 2',{exact:false}).count(),0);await close();await page.evaluate(()=>{db.pcs=window.qaPcs});
  // A manual legacy alias cannot sneak an extra creature into the same canonical draft.
  await open(BERRY,'encounter:a1-scene-04');await load(true);
  await dialog.locator('#staging-name').fill('Snow-Tuft Mite (draft)');await dialog.getByRole('button',{name:'Add hidden enemy token'}).click();
  assert.match(await dialog.innerText(),/Conflicting planned creature identity/);await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Correct blocked/);await close();
  // Already-applied PC/NPC layouts must remain intact, even with optional monsters.
  await open(BERRY,'a1-scene-04');await waitArt();await dialog.getByRole('button',{name:'Load suggested player positions'}).click();await saveLayout.click();await place.click();assert(await place.isDisabled());
  await dialog.getByRole('button',{name:'Switch to NPC & merchant staging'}).click();await waitArt();await dialog.getByRole('button',{name:'Load suggested NPC positions'}).click();await saveLayout.click();await place.click();assert(await place.isDisabled());
  await dialog.getByRole('button',{name:'Switch to encounter & secret staging'}).click();assert.equal(await scope.inputValue(),'encounter:a1-scene-04');await close();
  // Existing generic tactical mite is ambiguous; no duplicate. Exact named slot is kept.
  await page.evaluate(()=>{const m=currentMap();m.playerShared=true;m.fogVision2=false;m.revealed=Array.from({length:2400},(_,i)=>i);m.fogWalls=[32*40+32];m.tokens.push({id:'qa-mite',kind:'monster',name:'Snow-Tuft Mite (draft)',x:2,y:2,showToPlayers:false,hp:'3',condition:'QA',combatantId:'qa-combatant'});db.combat.participants=[{id:'qa-combatant',name:'Snow-Tuft Mite (draft)',hp:3,initiative:12}];m.dmMarkers=[{id:'qa-old-clue',type:'T',title:'Slippery ice',notes:'QA private edited notes',x:3,y:3}];save()});
  await open(BERRY,'encounter:a1-scene-04');await load(true);assert.match(await dialog.innerText(),/identity is ambiguous/);assert(await place.isDisabled());await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Correct blocked/);await close();
  await page.evaluate(()=>{currentMap().tokens.find(t=>t.id==='qa-mite').name='Snow-Tuft Mite 1';save()});
  await open(BERRY,'encounter:a1-scene-04');const before=await snapshot(),prior=await getMap();await load(true);
  assert.equal(await dialog.getByText('Already on map — keep current position',{exact:false}).count(),2);
  assert.match(await dialog.innerText(),/fog wall/);assert.equal(await snapshot(),before);
  await dialog.getByLabel('Row for entry 6').fill('34');await dialog.getByLabel('Row for entry 6').press('Tab');await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Layout saved/);
  const savedMap=await getMap();assert.deepEqual(savedMap.tokens,prior.tokens);assert.deepEqual(savedMap.dmMarkers,prior.dmMarkers);
  accept=false;await place.click();accept=true;assert.match(prompts.at(-1),/DM-only placement/);assert.deepEqual(await getMap(),savedMap);
  await page.evaluate(()=>{db.combat.active=true;SHStaging.apply()});assert.match(await dialog.locator('#staging-message').innerText(),/active combat/);
  await page.evaluate(()=>{db.combat.active=false});
  const other=await nonMaps();
  await page.evaluate(()=>{window.qaOriginalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw new Error('QA quota');return window.qaOriginalSet.call(this,k,v)}});
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/save failed/i);await page.evaluate(()=>{Storage.prototype.setItem=window.qaOriginalSet});
  assert.deepEqual(await getMap(),savedMap);
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/Placement completed/);
  const placed=await getMap();assert.deepEqual(placed.tokens.slice(0,prior.tokens.length),prior.tokens);assert.equal(placed.tokens.length,prior.tokens.length+1);
  assert.deepEqual(placed.dmMarkers[0],prior.dmMarkers[0]);assert.equal(placed.dmMarkers.length,4);assert(placed.dmMarkers.slice(1).every(m=>m.scriptScene===3&&typeof m.scriptField==='string'));
  assert.deepEqual(placed.sceneStagingV1.filter(s=>s.scope!=='encounter:a1-scene-04'),prior.sceneStagingV1);assert.deepEqual(placed.revealed,prior.revealed);assert.deepEqual(placed.fogWalls,prior.fogWalls);assert.deepEqual(await nonMaps(),other);
  const mite=placed.tokens.at(-1);assert.equal(mite.name,'Snow-Tuft Mite 2');assert.equal(mite.showToPlayers,false);assert.equal(mite.combatantId,undefined);
  const packet=await page.evaluate(()=>livePlayerSnapshot());assert(packet.scene);assert(!JSON.stringify(packet.scene).includes('Snow-Tuft Mite')&&!JSON.stringify(packet).includes('QA private edited notes')&&!JSON.stringify(packet).includes('sceneStagingV1'));assert(await place.isDisabled());await close();
  // Marker opens approved script, not a generated encounter; reveal only by deliberate token visibility.
  await page.evaluate(()=>{dmMarkerSelect(currentMap().dmMarkers[1].id)});
  assert.match(await page.locator('.dm-guide-script').innerText(),/Approved Adventure Runner script/);
  await page.evaluate(()=>{currentMap().tokens.find(t=>t.canonicalEncounter==='mite-2').showToPlayers=true;save();render()});
  assert((await page.evaluate(()=>livePlayerSnapshot())).scene.tokens.some(t=>t.name==='Snow-Tuft Mite 2'));
  await page.evaluate(()=>{currentMap().tokens.find(t=>t.canonicalEncounter==='mite-2').showToPlayers=false;save()});
  // Guardian optional, changed encounter record disables placement even after saved.
  await open(SHRINE,'encounter:a1-scene-07');await load(true);await saveLayout.click();
  await page.evaluate(()=>{db.encounters.find(r=>r.id==='caper-encounter-guardian').status='Completed';SHStaging.apply()});
  assert.match(await dialog.locator('#staging-message').innerText(),/blocked/);assert.equal((await getMap()).tokens.length,0);
  await page.evaluate(()=>{db.encounters.find(r=>r.id==='caper-encounter-guardian').status='Planned'});await place.click();assert.equal((await getMap()).tokens[0].name,'Hollowroot Guardian');assert.equal((await getMap()).tokens[0].showToPlayers,false);await close();
  // Custom saved layout wins over reviewed suggestions, persists across reload.
  await open(DOORS,'encounter:a1-scene-05');await dialog.locator('#staging-name').fill('QA private manual secret');await dialog.locator('#staging-marker-type').selectOption('S');await dialog.getByRole('button',{name:'Add DM-only marker'}).click();await saveLayout.click();await close();
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>goto('maps'));await open(DOORS,'encounter:a1-scene-05');assert.equal(await clues.count(),0);assert.equal(await dialog.locator('.staging-row').count(),1);await close();
  await open(BERRY,'encounter:a1-scene-04');assert(await place.isDisabled());assert.deepEqual((await getMap()).tokens,placed.tokens);await close();
  await page.evaluate(()=>mapSetView('player'));assert.equal(await page.getByRole('button',{name:'Scene staging',exact:true}).count(),0);
  assert.deepEqual(errors,[]);console.log('PASS: ten adventure encounter cue layouts, optional crossing and supplemental Wisp, no-write previews, three/six PC options, protected PC/NPC starts, tactical alias ambiguity, fog walls, explicit confirmation, active combat block, rollback, DM script links, TV privacy and reload');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
