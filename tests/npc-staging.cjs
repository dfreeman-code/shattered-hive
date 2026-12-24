'use strict';
// Real approved artwork + isolated synthetic NPC and commerce records; no external access.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8866,BASE='http://127.0.0.1:'+PORT+'/';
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
   db.npcs=VESPER_STORY_STARTERS.npcs.map(n=>({...n,notes:'QA private notes',secret:'QA SECRET NPC'}));
   for(const s of SHMerchants.model.SHOPS.filter(s=>s.id!=='bakery'))db.npcs.push({id:s.id==='tea'?'qa-preexisting-tea':s.npcId,name:s.keeper,species:s.species,role:'Shopkeeper — '+s.name,location:s.site==='home'?'Hearthhollow':'Mushroom Market',status:'Alive',notes:'QA private notes',secret:'QA SECRET M'});
   db.npcs.reverse();
   db.evergardenCommerce={version:1,purses:[{id:'qa-0',seeds:1234,items:[]}],stock:[{shop:'bakery',item:'honeycake',qty:7,price:13}],relationships:[{shop:'bakery',standing:'Friendly',note:'QA relation'}],log:[]};
   const ms=mapState();ms.scenes=[mapApprovedHomeHivePreset(),mapTopDownFrostedRootsPreset(),mapTopDownMushroomPreset(),mapTopDownChristmasTreePreset(),mapTopDownFrozenBerryPreset(),mapTopDownThreeGlassDoorsPreset(),mapTopDownGiftPileMazePreset(),mapTopDownStarlightRootShrinePreset()];
   ms.active=ms.scenes[0].id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;db.christmasSceneMaps={};
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   save();goto('maps');
  });
  const dialog=page.locator('#map-staging-dialog'),scope=dialog.locator('#staging-scope'),suggest=dialog.getByRole('button',{name:'Load suggested NPC positions'}),saveLayout=dialog.getByRole('button',{name:'Save layout',exact:true}),place=dialog.getByRole('button',{name:'Confirm placement',exact:true});
  const snapshot=()=>page.evaluate(()=>JSON.stringify(db)),getMap=()=>page.evaluate(()=>clone(currentMap())),nonMaps=()=>page.evaluate(()=>{const d=clone(db);delete d.maps;return d});
  const open=async(mapId,scene)=>{
   await page.evaluate(id=>{mapState().active=id;mapState().selected=null;render()},mapId);
   await page.getByRole('button',{name:'Scene staging',exact:true}).click();
   await scope.selectOption(scene);
  };
  const close=()=>dialog.getByRole('button',{name:'Close',exact:true}).click();
  const waitArt=()=>page.waitForFunction(()=>{const i=document.querySelector('#staging-grid .map-custom-image');return i?.complete&&i.naturalWidth===1024&&i.naturalHeight===1536});
  const load=async()=>{await waitArt();await suggest.click()};
  const HOME='home-hive-orthographic-v1',MARKET='mushroom-market-orthographic-v1',TREE='caper-tree-base-orthographic-v1',BERRY='caper-frozen-berry-orthographic-v1',DOORS='caper-glass-doors-orthographic-v1',MAZE='caper-gift-maze-orthographic-v1',SHRINE='caper-starlight-shrine-orthographic-v1',ROOT='frosted-root-tunnels-orthographic-v1';
  const recipes=[
   [HOME,'map',['Bramble Crust','Tink Rootspanner','Mallow Dewstem','Petal Pockets','Odo Grainkeeper','Juniper Glowglass']],
   [MARKET,'map',['Chai Dewwhistle','Flint Clickcarver','Silka Tangleloom','Morel Mossbite']],
   [HOME,'intro:gathering',['Mayor Maribel Dotsworth']],[HOME,'a1-scene-01',['Mayor Maribel Dotsworth','Bramble Crust']],
   [TREE,'a1-scene-02',['Tilly Quickstep']],[TREE,'a1-scene-03',['Luma']],[BERRY,'a1-scene-04',['Luma']],
   [MAZE,'a1-scene-06',['Pip Thistledown']],[TREE,'a1-scene-09',['Mayor Maribel Dotsworth']],[SHRINE,'a1-scene-10',['Mayor Maribel Dotsworth']]
  ];
  for(const [m,scene,names] of recipes){
   await open(m,'npc:'+scene);const before=await snapshot();
   assert.equal(await dialog.locator('.staging-row').count(),0);await load();
   assert.equal(await dialog.locator('.staging-dot.ready').count(),names.length,scene);
   const rows=await dialog.locator('.staging-row').evaluateAll(rs=>rs.map(r=>({name:r.querySelector('b').textContent.replace(/^\d+\. /,''),x:Number(r.querySelector('input[aria-label^="Column"]').value),y:Number(r.querySelector('input[aria-label^="Row"]').value),visible:r.querySelector('input[type="checkbox"]').checked})));
   assert.deepEqual(rows.map(r=>r.name),names);assert(rows.every(r=>r.x>=1&&r.x<=40&&r.y>=1&&r.y<=60&&!r.visible));assert.equal(new Set(rows.map(r=>r.x+','+r.y)).size,names.length);
   assert.equal(await dialog.getByRole('button',{name:'Add PC to layout'}).count(),0);assert(await place.isDisabled());assert.equal(await snapshot(),before);
   await close();
  }
  assert.equal(await page.evaluate(()=>adventureRunnerMapId(0)),'');assert.deepEqual(await page.evaluate(()=>db.christmasSceneMaps),{});
  // Unnamed intro roles, echoes and guardian aren't assigned a new identity; no automatic Vesper.
  for(const [m,s] of [[ROOT,'intro:hero:qa-0'],[DOORS,'a1-scene-05'],[SHRINE,'a1-scene-07'],[SHRINE,'a1-scene-08']]){
   await open(m,'npc:'+s);assert.equal(await suggest.count(),0);assert.match(await dialog.innerText(),/No named NPC/);await close();
  }
  // Respect overrides and changed geometry rather than applying coordinates on unreviewed artwork.
  await page.evaluate(()=>{db.christmasSceneMaps['a1-scene-06']='home-hive-orthographic-v1'});
  await open(HOME,'npc:a1-scene-06');assert.equal(await suggest.count(),0);await close();
  await page.evaluate(()=>{delete db.christmasSceneMaps['a1-scene-06'];mapState().scenes.find(m=>m.id==='mushroom-market-orthographic-v1').cols=41});
  await open(MARKET,'npc:map');assert.equal(await suggest.count(),0);assert.match(await dialog.innerText(),/geometry changed/);await close();
  await page.evaluate(()=>{currentMap().cols=40;window.qaRemoved=db.npcs.find(n=>n.id==='merchant-tools');db.npcs=db.npcs.filter(n=>n.id!=='merchant-tools');db.npcs.push({...db.npcs.find(n=>n.id==='merchant-food'),id:'qa-duplicate-food'})});
  await open(MARKET,'npc:map');const incomplete=await snapshot();
  assert.match(await dialog.innerText(),/Flint Clickcarver — Not registered/);assert.match(await dialog.innerText(),/Morel Mossbite — NPC identity is ambiguous/);
  accept=false;await load();accept=true;assert.equal(await dialog.locator('.staging-row').count(),0);assert.equal(await snapshot(),incomplete);
  await load();assert.equal(await dialog.locator('.staging-row').count(),2);assert.equal(await snapshot(),incomplete);await close();
  await page.evaluate(()=>{db.npcs=db.npcs.filter(n=>n.id!=='qa-duplicate-food');db.npcs.push(window.qaRemoved)});
  // Applied Phase 5B player layout stays locked while an independent NPC layout is available.
  await open(HOME,'intro:gathering');await waitArt();await dialog.getByRole('button',{name:'Load suggested player positions'}).click();await saveLayout.click();await place.click();assert(await place.isDisabled());
  const playerMap=await getMap();
  await dialog.getByRole('button',{name:'Switch to NPC & merchant staging'}).click();assert.equal(await scope.inputValue(),'npc:intro:gathering');
  await load();await saveLayout.click();await place.click();
  const mayorMap=await getMap();assert.deepEqual(mayorMap.tokens.slice(0,6),playerMap.tokens);assert.deepEqual(mayorMap.sceneStagingV1.find(s=>s.scope==='intro:gathering'),playerMap.sceneStagingV1[0]);assert.equal(mayorMap.tokens.find(t=>t.ref==='vesper-maribel').showToPlayers,false);await close();
  // Existing linked and unlinked merchants, a secret and wall; no duplicate or teleport.
  await page.evaluate(()=>{
   const m=currentMap();m.playerShared=true;m.tokens.push({id:'qa-baker',kind:'npc',ref:'vesper-bramble',name:'Bramble Crust',x:2,y:2,hp:'7',condition:'QA',showToPlayers:false},{id:'qa-inn',kind:'npc',name:'Juniper   Glowglass',x:3,y:3,showToPlayers:true},{id:'qa-hidden',kind:'monster',name:'QA SECRET ENEMY',x:4,y:4,showToPlayers:false});
   m.dmMarkers=[{id:'qa-secret',type:'S',title:'QA SECRET MARKER',notes:'private',x:1,y:1}];m.revealed=[28*40+12];m.fogWalls=[24*40+34];m.fogVision2=false;save();
  });
  await open(HOME,'npc:map');const before=await snapshot(),prior=await getMap();await load();
  assert.equal(await dialog.getByText('Already on map — keep current position',{exact:false}).count(),2);
  assert.match(await dialog.innerText(),/fog wall/);await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Correct blocked/);assert.equal(await snapshot(),before);
  await dialog.getByLabel('Column for entry 2').fill('34');await dialog.getByLabel('Column for entry 2').press('Tab');
  await dialog.getByLabel('NPC visibility for entry 4').check();
  await saveLayout.click();assert.match(await dialog.locator('#staging-message').innerText(),/Layout saved/);const savedMap=await getMap();assert.deepEqual(savedMap.tokens,prior.tokens);
  assert.equal(await suggest.count(),0);await page.evaluate(()=>SHStaging.loadNpcSuggested());assert.match(await dialog.locator('#staging-message').innerText(),/protected/);
  accept=false;await place.click();accept=true;assert.deepEqual(await getMap(),savedMap);
  await page.evaluate(()=>{db.combat.active=true;SHStaging.apply()});assert.match(await dialog.locator('#staging-message').innerText(),/active combat/);await page.evaluate(()=>{db.combat.active=false});
  // A failed write leaves the saved layout, tokens, fog and other sections untouched.
  const other=await nonMaps();
  await page.evaluate(()=>{window.qaOriginalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw new Error('QA quota');return window.qaOriginalSet.call(this,k,v)}});
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/save failed/i);await page.evaluate(()=>{Storage.prototype.setItem=window.qaOriginalSet});
  assert.deepEqual(await getMap(),savedMap);
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/Placement completed/);
  const placed=await getMap();assert.equal(placed.tokens.length,prior.tokens.length+4);assert.deepEqual(placed.tokens.slice(0,prior.tokens.length),prior.tokens);
  assert.deepEqual(placed.revealed,prior.revealed);assert.deepEqual(placed.fogWalls,prior.fogWalls);assert.deepEqual(placed.dmMarkers,prior.dmMarkers);assert.deepEqual(await nonMaps(),other);
  const packet=await page.evaluate(()=>livePlayerSnapshot());assert.deepEqual(packet.scene.tokens.map(t=>t.name),['Petal Pockets']);assert(!JSON.stringify(packet).includes('QA SECRET')&&!JSON.stringify(packet).includes('sceneStagingV1'));
  assert(await place.isDisabled());await close();
  // Scene welcome reuses the two already-positioned NPCs; no duplicate or relocation.
  await open(HOME,'npc:a1-scene-01');await load();assert.equal(await dialog.getByText('Already on map — keep current position',{exact:false}).count(),2);await saveLayout.click();await place.click();assert.deepEqual((await getMap()).tokens,placed.tokens);await close();
  // A stale identity/status is rejected even after a layout was saved.
  await open(TREE,'npc:a1-scene-03');await load();await saveLayout.click();await page.evaluate(()=>{db.npcs.find(n=>n.id==='vesper-luma').status='Missing';SHStaging.apply()});assert.match(await dialog.locator('#staging-message').innerText(),/blocked/);assert.equal((await getMap()).tokens.length,0);await close();
  await page.evaluate(()=>{db.npcs.find(n=>n.id==='vesper-luma').status='Alive'});
  // Optional future appearance requires explicit preparation and actual-story confirmation.
  await open(BERRY,'npc:a1-scene-04');accept=false;await load();accept=true;assert.equal(await dialog.locator('.staging-row').count(),0);await load();assert.match(prompts.at(-1),/Place it only when this is true in play/);await saveLayout.click();accept=false;await place.click();accept=true;assert.match(prompts.at(-1),/Only confirm if true in play/);assert.equal((await getMap()).tokens.length,0);await place.click();assert.equal((await getMap()).tokens[0].showToPlayers,false);await close();
  // Pip remains secret in both DM draft and actual TV projection until explicitly shown.
  await page.evaluate(()=>{const m=mapState().scenes.find(m=>m.id==='caper-gift-maze-orthographic-v1');m.playerShared=true;m.revealed=Array.from({length:2400},(_,i)=>i);m.fogVision2=false});
  await open(MAZE,'npc:a1-scene-06');await load();await saveLayout.click();await place.click();assert.equal((await getMap()).tokens[0].ref,'vesper-pip');assert.equal((await getMap()).tokens[0].showToPlayers,false);assert(!JSON.stringify(await page.evaluate(()=>livePlayerSnapshot())).includes('Pip Thistledown'));await close();
  // Place the other four merchants, including a pre-existing exact-match alternate NPC ID.
  await open(MARKET,'npc:map');const marketOther=await nonMaps();await load();await saveLayout.click();await place.click();assert.equal((await getMap()).tokens.length,4);assert((await getMap()).tokens.some(t=>t.ref==='qa-preexisting-tea'));assert.deepEqual(await nonMaps(),marketOther);await close();
  // Save a custom NPC draft in an otherwise empty canonical scope, verify it wins.
  await open(TREE,'npc:a1-scene-09');await dialog.locator('#staging-npc').selectOption('vesper-maribel');await dialog.getByRole('button',{name:'Add NPC to layout'}).click();await saveLayout.click();await close();
  await open(TREE,'npc:a1-scene-09');assert.equal(await suggest.count(),0);assert.equal(await dialog.locator('.staging-row').count(),1);await close();
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>goto('maps'));await open(HOME,'npc:map');assert(await place.isDisabled());assert.deepEqual((await getMap()).tokens,placed.tokens);await close();
  await page.evaluate(()=>mapSetView('player'));assert.equal(await page.getByRole('button',{name:'Scene staging',exact:true}).count(),0);
  assert.deepEqual(errors,[]);console.log('PASS: ten reviewed NPC/merchant layouts, all ten shopkeepers, named story identities, no-write previews, missing/ambiguous NPCs, optional appearance confirmation, independent player lock, legacy/linked token preservation, wall/fog/visibility, save rollback, custom layout and commerce integrity');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
