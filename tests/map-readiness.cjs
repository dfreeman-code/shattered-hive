'use strict';
// Disposable browser fixtures, local network only. Never read campaign backups.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8873,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let n=0;n<60;n++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:900}});await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];let accept=false;page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>accept?d.accept():d.dismiss());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  const scenes=await page.evaluate(()=>{
   db.pcs=[
    ['qa-0','Vismund Cygnus','Spiderkin','Wizard'],['qa-1','David','Mantisborn','Rogue'],['qa-2','Snoop Bugg','Spiderkin','Warlock'],['qa-3','Dr. Newton Sparknic','Firefly Folk','Ranger'],['qa-4','Mister Potts','Beetlekin','Paladin'],['qa-5','Jawshua Red Hawk','Antfolk','Fighter']
   ].map(([id,name,species,c])=>({id,name,species,class:c,status:'Active',level:1}));
   db.npcs=clone(VESPER_STORY_STARTERS.npcs);db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   const ms=mapState(),home=mapApprovedHomeHivePreset(),root=mapTopDownFrostedRootsPreset(),market=mapTopDownMushroomPreset(),tree=mapTopDownChristmasTreePreset(),berry=mapTopDownFrozenBerryPreset(),doors=mapTopDownThreeGlassDoorsPreset(),maze=mapTopDownGiftPileMazePreset(),shrine=mapTopDownStarlightRootShrinePreset();
   ms.scenes=[home,root,market,tree,berry,doors,maze,shrine];ms.viewMode='dm';ms.fogTool='off';ms.selected=null;
   for(const m of ms.scenes){mapSideExpansion(m);m.tokens=[];m.dmMarkers=[];m.fogWalls=[];m.revealed=[0,1];m.playerShared=true;m.sceneStagingV1=[];}
   const geometry=m=>JSON.stringify([mapCols(m),mapRows(m),m.asset||'',m.theme||'',m.worldRedesignEnabled??null,m.wideSidesV1||null,m.territoryV1||null,m.verticalJourneyV1||null,2166136261]);
   const add=(m,scope,entries)=>m.sceneStagingV1.push({scope,entries,geometry:geometry(m),applied:false});
   const assignment=[home,tree,tree,berry,doors,maze,shrine,shrine,tree,shrine];
   db.christmasSceneMaps=Object.fromEntries(assignment.map((m,i)=>[adventureSceneId(i),m.id]));
   const scenes=[...[root,market,tree,home,home,root].map((m,i)=>[m,'intro:hero:qa-'+i]),[home,'intro:gathering'],...assignment.map((m,i)=>[m,adventureSceneId(i)])];
   for(const [m,scope] of scenes){
    const n=scope.startsWith('intro:hero:')?+scope.slice(-1):0;
    add(m,scope,[{id:'qa-start:'+scope,kind:'pc',ref:'qa-'+n,x:7,y:51}]);
    if(scope.startsWith('a1-scene-'))add(m,'encounter:'+scope,[{id:'qa-marker:'+scope,kind:'marker',name:'QA marker '+scope,type:'E',notes:'QA private cue',scriptScene:Number(scope.slice(-2))-1,scriptField:'encounters',canonicalEncounter:'qa-cue:'+scope,x:11,y:38}]);
   }
   add(berry,'encounter:map',[{id:'qa-mite-1',kind:'monster',canonicalEncounter:'mite-1',name:'Snow-Tuft Mite 1',x:43,y:22},{id:'qa-mite-2',kind:'monster',canonicalEncounter:'mite-2',name:'Snow-Tuft Mite 2',x:42,y:32}]);
   add(shrine,'encounter:map',[{id:'qa-guardian',kind:'monster',canonicalEncounter:'guardian',name:'Hollowroot Guardian',x:30,y:45}]);
   add(maze,'encounter:map',[{id:'qa-ribbon',kind:'monster',canonicalEncounter:'ribbon',name:'Ribbon Snare Wisp',x:40,y:28}]);
   ms.active=home.id;christmasIntroSelection=null;adventurePreviewIndex=0;save();goto('maps');
   return scenes.map(([m,scope])=>[m.id,scope]);
  });
  const snap=()=>page.evaluate(()=>JSON.stringify(db)),pins=page.locator('[data-map-prepared]'),review=page.locator('[data-map-readiness]'),dialog=page.locator('#runner-staging-dialog'),pop=page.locator('#sh-map-interaction-popup');
  const select=async([id,scope])=>page.evaluate(({id,scope})=>{const ms=mapState();ms.active=id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;christmasIntroSelection=scope.startsWith('intro:')?scope.slice(6):null;adventurePreviewIndex=christmasIntroSelection?0:Number(scope.slice(-2))-1;goto('maps')},{id,scope});
  for(const scene of scenes){
   await select(scene);const before=await snap(),scope=scene[1];
   assert.equal(await review.count(),1,scope);
   assert.equal(await pins.count(),scope.startsWith('intro:')?1:scope==='a1-scene-04'?4:scope==='a1-scene-07'?3:2,scope);
   await review.click();await dialog.waitFor();assert.match(await dialog.innerText(),/Scene staging review/);
   await dialog.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await snap(),before,scope+' preview changed data');
  }
  console.log('PASS all 17 current-scene readiness previews; no writes; no other scene or supplemental enemy pins');
  await select(scenes[10]); // scene 4
  const before=await snap(),enemy=page.locator('[data-map-prepared="mapEncounter:qa-mite-1"]');
  assert.deepEqual(await page.evaluate(()=>SHStaging.launchEnemyPlan(currentMap(),3,['mite-1','mite-2']).map(e=>[e.x,e.y])),[[43,22],[42,32]]);
  await enemy.hover();await pop.waitFor();assert.match(await pop.innerText(),/Prepared position only/);assert.match(await pop.innerText(),/AC 12/);
  await pop.getByRole('button',{name:'Review & place scene'}).click();await dialog.waitFor();assert(await dialog.locator('[data-layer="mapEncounter"] input').isChecked());
  await dialog.getByRole('button',{name:'Confirm selected placement'}).click();assert.equal(await snap(),before,'Cancelled placement wrote data');
  accept=true;await dialog.getByRole('button',{name:'Confirm selected placement'}).click();assert.match(await dialog.locator('#runner-staging-message').innerText(),/Placement completed/);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  const after=await page.evaluate(()=>({tokens:currentMap().tokens,markers:currentMap().dmMarkers,fog:currentMap().revealed,combat:db.combat}));
  assert.equal(after.tokens.filter(t=>t.kind==='monster'&&!t.showToPlayers).length,2);assert.equal(after.markers.length,1);assert.deepEqual(after.fog,[0,1]);assert.equal(after.combat.active,false);assert.equal(after.combat.participants.length,0);assert.equal(await pins.count(),0);
  assert.equal(await page.evaluate(()=>SHStaging.launchEnemyPlan(currentMap(),3,['mite-1','mite-2']).every(e=>!!e.tokenId)),true);
  await page.evaluate(()=>{const ms=mapState();ms.viewMode='player';render()});assert.equal(await pins.count(),0);assert.equal(await review.count(),0);
  assert(!JSON.stringify(await page.evaluate(()=>livePlayerSnapshot())).includes('qa-mite'));
  await select(scenes[10]);await page.evaluate(()=>{mapState().fogTool='reveal';render()});assert.equal(await pins.count(),0);
  await select(scenes[10]);await page.evaluate(()=>{currentMap().tokens=currentMap().tokens.filter(t=>t.canonicalEncounter!=='mite-2');render()});
  assert.equal(await pins.count(),0);assert.match(await review.innerText(),/review/);
  assert.match(await page.evaluate(()=>{try{SHStaging.launchEnemyPlan(currentMap(),3,['mite-1','mite-2']);return ''}catch(e){return e.message}}),/placed or needs review/);
  await select(scenes[13]); // scene 7
  assert.deepEqual(await page.evaluate(()=>SHStaging.launchEnemyPlan(currentMap(),6,['guardian']).map(e=>[e.x,e.y])),[[30,45]]);
  await select(scenes[14]);assert.equal(await page.locator('[data-map-prepared="mapEncounter:qa-guardian"]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS widened coordinates, hover references, explicit confirmation, cancel, hidden placement, existing identity reuse, lock/no respawn, player/TV privacy and shared-map isolation');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
