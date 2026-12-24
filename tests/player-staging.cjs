'use strict';
// Real approved artwork and application code, entirely synthetic party/maps in a fresh context.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8865,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let n=0;n<60;n++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];let accept=true;
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>accept?d.accept():d.dismiss());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
   db.pcs=[
    ['qa-5','Jawshua Red Hawk','Antfolk','Fighter'],['qa-0','Vismund Cygnus','Spiderkin','Wizard'],
    ['qa-3','Dr. Newton Sparknic','Firefly Folk','Ranger'],['qa-2','Snoop Bugg','Spiderkin','Warlock'],
    ['qa-1','David','Mantisborn','Rogue'],['qa-4','Mister Potts','Beetlekin','Paladin']
   ].map(([id,name,species,c])=>({id,name,species,class:c,status:'Active',level:1}));
   const ms=mapState();ms.scenes=[mapApprovedHomeHivePreset(),mapTopDownFrostedRootsPreset(),mapTopDownMushroomPreset(),mapTopDownChristmasTreePreset(),mapTopDownFrozenBerryPreset(),mapTopDownThreeGlassDoorsPreset(),mapTopDownGiftPileMazePreset(),mapTopDownStarlightRootShrinePreset()];
   ms.active=ms.scenes[0].id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;db.christmasSceneMaps={};
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   save();goto('maps');
  });
  const dialog=page.locator('#map-staging-dialog'),scope=dialog.locator('#staging-scope'),suggest=dialog.getByRole('button',{name:'Load suggested player positions'}),save=dialog.getByRole('button',{name:'Save layout',exact:true}),place=dialog.getByRole('button',{name:'Confirm placement',exact:true});
  const snapshot=()=>page.evaluate(()=>JSON.stringify(db)),getMap=()=>page.evaluate(()=>clone(currentMap()));
  const open=async(mapId,scene)=>{
   await page.evaluate(id=>{mapState().active=id;mapState().selected=null;render()},mapId);
   await page.getByRole('button',{name:'Scene staging',exact:true}).click();
   await scope.selectOption(scene);
  };
  const close=()=>dialog.getByRole('button',{name:'Close',exact:true}).click();
  const load=async()=>{await page.waitForFunction(()=>{const i=document.querySelector('#staging-grid .map-custom-image');return i?.complete&&i.naturalWidth===1024&&i.naturalHeight===1536});await suggest.click()};
  const HOME='home-hive-orthographic-v1',ROOT='frosted-root-tunnels-orthographic-v1',MARKET='mushroom-market-orthographic-v1',TREE='caper-tree-base-orthographic-v1',BERRY='caper-frozen-berry-orthographic-v1',DOORS='caper-glass-doors-orthographic-v1',MAZE='caper-gift-maze-orthographic-v1',SHRINE='caper-starlight-shrine-orthographic-v1';
  const scenes=[
   [ROOT,'intro:hero:qa-0',1,'Vismund Cygnus'],[MARKET,'intro:hero:qa-1',1,'David'],[TREE,'intro:hero:qa-2',1,'Snoop Bugg'],[HOME,'intro:hero:qa-3',1,'Dr. Newton Sparknic'],[HOME,'intro:hero:qa-4',1,'Mister Potts'],[ROOT,'intro:hero:qa-5',1,'Jawshua Red Hawk'],
   [HOME,'intro:gathering',6],...[HOME,TREE,TREE,BERRY,DOORS,MAZE,SHRINE,SHRINE,TREE,SHRINE].map((m,i)=>[m,'a1-scene-'+String(i+1).padStart(2,'0'),6])
  ];
  // All 17 scopes, independently previewed. None automatically assigns or writes a map/template.
  for(const [m,s,count,name] of scenes){
   await open(m,s);const before=await snapshot();
   assert.equal(await dialog.locator('.staging-row').count(),0);await load();
   assert.equal(await dialog.locator('.staging-row').count(),count,s);
   assert.equal(await dialog.locator('.staging-dot.ready').count(),count,s);
   const rows=await dialog.locator('.staging-row').evaluateAll(rr=>rr.map(r=>({name:r.querySelector('b').textContent,x:Number(r.querySelector('input[aria-label^="Column"]').value),y:Number(r.querySelector('input[aria-label^="Row"]').value)})));
   assert(rows.every(r=>r.x>=1&&r.x<=40&&r.y>=1&&r.y<=60));assert.equal(new Set(rows.map(r=>r.x+','+r.y)).size,count);
   if(name)assert(rows[0].name.endsWith(name));else assert.deepEqual(rows.map(r=>r.name.replace(/^\d+\. /,'')),['Vismund Cygnus','David','Snoop Bugg','Dr. Newton Sparknic','Mister Potts','Jawshua Red Hawk']);
   assert.equal(await snapshot(),before,'Preview changed campaign: '+s);assert(await place.isDisabled());
   await close();
  }
  assert.equal(await page.evaluate(()=>adventureRunnerMapId(0)),'');assert.deepEqual(await page.evaluate(()=>db.christmasSceneMaps),{});
  // Legacy/unreviewed geometry and manual map choices are protected, not auto-scaled.
  await page.evaluate(()=>{db.christmasSceneMaps['a1-scene-02']='home-hive-orthographic-v1'});
  await open(HOME,'a1-scene-02');assert.equal(await suggest.count(),0);await close();
  await page.evaluate(()=>{delete db.christmasSceneMaps['a1-scene-02'];db.christmasSceneMaps['a1-scene-01']=''});
  await open(HOME,'map');assert.equal(await scope.locator('option[value="a1-scene-01"]').count(),0);await close();
  await page.evaluate(()=>{delete db.christmasSceneMaps['a1-scene-01'];mapState().scenes.find(m=>m.id==='caper-tree-base-orthographic-v1').cols=41});
  await open(TREE,'a1-scene-02');assert.equal(await suggest.count(),0);assert.match(await dialog.innerText(),/geometry changed/);await close();
  await page.evaluate(()=>{currentMap().cols=40;db.pcs.push({...db.pcs.find(p=>p.id==='qa-0'),id:'duplicate'})});
  await open(TREE,'a1-scene-02');assert.equal(await suggest.count(),0);assert.match(await dialog.innerText(),/ambiguous/);await close();
  await page.evaluate(()=>{db.pcs=db.pcs.filter(p=>p.id!=='duplicate');db.pcs.find(p=>p.id==='qa-0').status='Away'});
  await open(TREE,'a1-scene-02');assert.equal(await suggest.count(),0);await close();
  // Existing moved linked PC, formatted legacy PC without ref, DM wall, hidden enemy/marker, fog.
  await page.evaluate(()=>{
   db.pcs.find(p=>p.id==='qa-0').status='Active';const m=currentMap();
   m.playerShared=true;m.tokens=[{id:'old',kind:'pc',ref:'qa-0',name:'Vismund',x:2,y:2,hp:'2',condition:'Marked'},{id:'legacy',kind:'pc',name:'Dr.Newton Sparknic',x:3,y:3},{id:'hidden',kind:'monster',name:'QA SECRET ENEMY',x:4,y:4,showToPlayers:false}];
   m.dmMarkers=[{id:'secret',type:'S',title:'QA SECRET MARKER',notes:'private',x:1,y:1}];m.revealed=[82];m.fogWalls=[38*40+18];m.fogVision2=false;save();
  });
  await open(TREE,'a1-scene-02');const before=await snapshot(),prior=await getMap();await load();
  assert.equal(await dialog.getByText('Already on map — keep current position',{exact:false}).count(),2);
  assert.match(await dialog.innerText(),/fog wall/);assert.match(await dialog.innerText(),/hidden by current fog/);assert.equal(await snapshot(),before);
  await save.click();assert.match(await dialog.locator('#staging-message').innerText(),/Correct blocked/);assert.equal(await snapshot(),before);
  // Move David's draft square off wall onto clear unoccupied pathway.
  await dialog.getByLabel('Row for entry 2').fill('40');await dialog.getByLabel('Row for entry 2').press('Tab');
  // row 40 col 19 already Mister Potts; choose a distinct dry square on path.
  await dialog.getByLabel('Column for entry 2').fill('21');await dialog.getByLabel('Column for entry 2').press('Tab');
  await save.click();assert.match(await dialog.locator('#staging-message').innerText(),/Layout saved/);
  const savedMap=await getMap();assert.deepEqual(savedMap.tokens,prior.tokens);assert.deepEqual(savedMap.revealed,prior.revealed);
  assert.equal(await suggest.count(),0);await page.evaluate(()=>SHStaging.loadSuggested());assert.match(await dialog.locator('#staging-message').innerText(),/protected/);
  accept=false;await place.click();accept=true;assert.deepEqual(await getMap(),savedMap);
  await page.evaluate(()=>{db.combat.active=true;SHStaging.apply()});assert.match(await dialog.locator('#staging-message').innerText(),/active combat/);await page.evaluate(()=>{db.combat.active=false});
  const otherBefore=await page.evaluate(()=>{const d=clone(db);delete d.maps;return d});
  await place.click();assert.match(await dialog.locator('#staging-message').innerText(),/Placement completed/);
  const applied=await getMap();assert.deepEqual(applied.tokens.slice(0,3),prior.tokens);assert.equal(applied.tokens.filter(t=>t.kind==='pc').length,6);
  assert.deepEqual(applied.revealed,prior.revealed);assert.deepEqual(applied.fogWalls,prior.fogWalls);assert.deepEqual(applied.dmMarkers,prior.dmMarkers);
  assert.deepEqual(await page.evaluate(()=>{const d=clone(db);delete d.maps;return d}),otherBefore);
  const packet=await page.evaluate(()=>livePlayerSnapshot());assert.equal(packet.scene.tokens.length,1);assert(!JSON.stringify(packet).includes('QA SECRET')&&!JSON.stringify(packet).includes('sceneStagingV1'));
  assert(await place.isDisabled());await close();
  // A later scene on same map does not reposition any hero.
  await open(TREE,'a1-scene-03');await load();assert.equal(await dialog.getByText('Already on map — keep current position',{exact:false}).count(),6);await save.click();await place.click();assert.deepEqual((await getMap()).tokens,applied.tokens);await close();
  // A previously saved custom layout wins, even if empty.
  await open(TREE,'a1-scene-09');await dialog.locator('#staging-pc').selectOption('qa-0');await dialog.getByRole('button',{name:'Add PC to layout'}).click();await save.click();await close();
  await open(TREE,'a1-scene-09');assert.equal(await suggest.count(),0);assert.equal(await dialog.locator('.staging-row').count(),1);await close();
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>goto('maps'));await open(TREE,'a1-scene-02');assert(await place.isDisabled());assert.deepEqual((await getMap()).tokens,applied.tokens);await close();
  await page.evaluate(()=>mapSetView('player'));assert.equal(await page.getByRole('button',{name:'Scene staging',exact:true}).count(),0);
  assert.deepEqual(errors,[]);console.log('PASS: all 17 player staging scopes, artwork/grid geometry, canonical identity, narrative optionality, manual override, fog/wall/hidden-data safety, existing positions, explicit confirmation, custom layout and reload protection');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
