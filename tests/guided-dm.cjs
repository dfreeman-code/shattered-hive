'use strict';
// Disposable browser fixtures, local network only. Never read campaign backups.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8875,BASE='http://127.0.0.1:'+PORT+'/';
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
   ms.active=home.id;
   db.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:{}};
   db.christmasPrologueDraft={scenes:{}};
   for(let i=0;i<10;i++)db.adventureScriptDraft.scenes[adventureSceneId(i)]=Object.fromEntries(ADVENTURE_FIELDS.map(k=>[k,'QA private adventure '+i+' '+k]));
   db.adventureScriptDraft.scenes[adventureSceneId(9)].music='';
   for(const item of christmasIntroDescriptors().filter(x=>x.id!=='gathering'))db.christmasPrologueDraft.scenes[item.id]=Object.fromEntries(ADVENTURE_FIELDS.map(k=>[k,'QA private '+item.id+' '+k]));
   christmasIntroSelection=christmasIntroDescriptors()[0].id;adventurePreviewIndex=0;save();goto('runner');
   return scenes.map(([m,scope])=>[m.id,scope]);
  });

  const snap=()=>page.evaluate(()=>JSON.stringify(db)),guided=page.locator('.guided-dm'),dialog=page.locator('#runner-staging-dialog');
  const next=page.getByRole('button',{name:'Next scene →',exact:true});
  const confirm=async()=>{await page.locator('#ar-transition-decisions').check();await page.getByRole('button',{name:'Confirm next scene'}).click()};
  await page.locator('[data-guided-enter]').click();await guided.waitFor();
  const baseline=await snap();
  // A malformed legacy optional-map layout must never crash the guided reading screen.
  const malformed=await page.evaluate(()=>{
   const m=mapState().scenes[0],old=m.sceneStagingV1;
   m.sceneStagingV1={legacy:'unrecognized'};const before=JSON.stringify(db);
   const r=SHStaging.guidedReview();const unchanged=JSON.stringify(db)===before;
   m.sceneStagingV1=old;return {message:r.message,unchanged};
  });
  assert.deepEqual(malformed,{message:'Saved staging requires review; no data changed',unchanged:true});
  for(let i=0;i<scenes.length;i++){
   assert.equal(Number(await page.locator('#guided-scene-select').inputValue()),i);
   const expected=await page.evaluate(()=>{const item=christmasIntroDescriptors().find(x=>x.id===christmasIntroSelection);return item?christmasIntroDraft(item):adventureRunnerScene(adventurePreviewIndex)});
   for(const key of Object.keys(expected).filter(k=>['readAloud','npcDialogue','checks','choices','clues','encounters','rewards','dmNotes','music'].includes(k))){
    await page.locator('[data-guided-cue="'+key+'"]').click();
    const p=page.locator('[data-guided-panel="'+key+'"]');
    assert(await p.isVisible());assert.equal(await p.locator('.guided-script').textContent(),expected[key]?.trim()?expected[key]:'No approved text in this section.');
   }
   assert.equal(await page.locator('[data-guided-readiness]').count(),1);
   await page.getByRole('button',{name:'Review placements',exact:true}).click();await dialog.waitFor();
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   assert.equal(await snap(),baseline,'Scene reading/review modified campaign: '+i);
   if(i+1<scenes.length){await next.click();await confirm()}
  }
  assert(await next.isDisabled());console.log('PASS 17 guided scenes, all saved/bundled cue text, blank field, placement previews, explicit guarded progression; no campaign writes');
  // Cancel transition and keep unsaved actual-event note when navigation is attempted.
  await page.locator('#guided-scene-select').selectOption('0');
  await page.getByRole('button',{name:'Stay on current scene'}).click();
  assert.equal(await page.locator('#guided-scene-select').inputValue(),'16');
  const journal=page.locator('.guided-dm .dm-journal');
  await journal.evaluate(el=>el.open=true);
  await page.locator('#dm-journal-text').fill('QA unfinished actual note');
  await page.locator('[data-guided-cue="readAloud"]').click();
  assert.equal(await page.locator('#dm-journal-text').inputValue(),'QA unfinished actual note');
  accept=true;
  await page.getByRole('button',{name:'← Previous',exact:true}).click();
  assert.equal(await page.locator('.ar-transition-dialog').count(),0);
  assert.equal(await page.locator('#dm-journal-text').inputValue(),'QA unfinished actual note');
  await page.locator('#dm-journal-text').fill('');
  accept=false;
  await page.locator('#guided-scene-select').selectOption('10');await confirm();
  await page.locator('[data-guided-bookmark]').click();
  assert.equal(await snap(),baseline);
  await page.getByRole('button',{name:'Prepare optional encounter',exact:true}).click();
  await page.locator('.sh-encounter-launch').waitFor();
  await page.locator('[data-launch-close]').click();
  assert.equal(await page.evaluate(()=>db.combat.participants.length),0);
  assert.equal(await page.evaluate(()=>currentMap().tokens.length),0);
  assert.equal(await page.evaluate(()=>currentMap().id),scenes[10][0]);
  assert(!JSON.stringify(await page.evaluate(()=>livePlayerSnapshot())).includes('QA private'));
  await page.getByRole('button',{name:'← Adventure Runner',exact:true}).click();
  assert.equal(await page.locator('#guided-scene-select').inputValue(),'10');
  await page.getByRole('button',{name:'Combat tracker',exact:true}).click();
  await page.getByRole('button',{name:'← Return to Guided DM Play'}).click();
  assert.equal(await page.locator('#guided-scene-select').inputValue(),'10');
  await page.evaluate(()=>{db.combat.active=true;db.combat.participants=[{id:'qa-existing',name:'QA existing',hp:9,initiative:12}];render()});
  const occupied=await snap();
  assert.equal(await page.getByRole('button',{name:'Prepare optional encounter',exact:true}).count(),0);
  await next.click();await page.locator('#ar-transition-decisions').check();await page.locator('#ar-transition-combat').check();
  await page.getByRole('button',{name:'Confirm next scene'}).click();assert.equal(await snap(),occupied);
  // Resume is explicit after reload; bookmark stores only scene and roster/session identity.
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>goto('runner'));
  assert.equal(await guided.count(),0);
  await page.locator('[data-guided-resume]').click();
  if(await page.locator('.ar-transition-dialog').count())await confirm();
  assert.equal(await page.locator('#guided-scene-select').inputValue(),'10');
  await page.locator('[data-guided-exit]').click();assert.equal(await guided.count(),0);
  await page.evaluate(()=>adventureRunnerReadingMode(false));
  const editor=page.locator('#ar-readAloud');await editor.waitFor();
  await editor.fill('QA unsaved retained text');
  await page.evaluate(()=>{window.qaSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA storage failure');return window.qaSet.call(this,k,v)}});
  accept=true;await page.locator('[data-guided-enter]').click();
  assert.equal(await guided.count(),0);assert.equal(await editor.inputValue(),'QA unsaved retained text');
  await page.evaluate(()=>Storage.prototype.setItem=window.qaSet);
  assert.deepEqual(errors,[]);
  console.log('PASS cancellation, note protection, map/encounter review, no auto-combat, player privacy, return links, active combat guard, explicit bookmark resume, draft failure retention');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
