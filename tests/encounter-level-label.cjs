'use strict';
// Regression for a text-based encounter level label becoming NaN/null.
// All data is synthetic; remote requests are blocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8874,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let n=0;n<60;n++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:900}});await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];let accept=false;page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.type()==='alert'||accept?d.accept():d.dismiss());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
   db.pcs=Array.from({length:6},(_,i)=>({id:'qa-pc-'+i,name:'QA Hero '+i,species:'Beetlekin',class:'Fighter',status:'Active',level:1,hp:9,ac:13}));
   db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   for(const old of CHRISTMAS_LEGACY_ENCOUNTERS){
    const i=db.encounters.findIndex(e=>e.id===old.id);
    if(i>=0)db.encounters[i]={...clone(old),level:null};
   }
   db.encounters.find(e=>e.id==='caper-encounter-guardian').notes+=' QA customized note';
   db.encounters.push({id:'qa-encounter',name:'QA label test',status:'Planned',level:'1–2 (optional)',location:'QA',enemies:'QA',notes:'QA'});
   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   const ms=mapState(),m=mapTopDownFrozenBerryPreset();mapSideExpansion(m);m.tokens=[];m.dmMarkers=[];m.fogWalls=[];m.revealed=[0,1];
   const g=JSON.stringify([mapCols(m),mapRows(m),m.asset||'',m.theme||'',m.worldRedesignEnabled??null,m.wideSidesV1||null,m.territoryV1||null,m.verticalJourneyV1||null,2166136261]);
   m.sceneStagingV1=[{scope:'encounter:a1-scene-04',geometry:g,applied:false,entries:[{id:'qa-cue',kind:'marker',type:'E',name:'QA cue',x:20,y:20}]},{scope:'encounter:map',geometry:g,applied:false,entries:[{id:'qa-mite-1',kind:'monster',canonicalEncounter:'mite-1',name:'Snow-Tuft Mite 1',x:43,y:22},{id:'qa-mite-2',kind:'monster',canonicalEncounter:'mite-2',name:'Snow-Tuft Mite 2',x:42,y:32}]}];
   ms.scenes=[m];ms.active=m.id;ms.viewMode='dm';ms.fogTool='off';db.christmasSceneMaps={'a1-scene-04':m.id};christmasIntroSelection=null;adventurePreviewIndex=3;
   save();goto('encounters');
  });
  const snapshot=()=>page.evaluate(()=>JSON.stringify(db)),before=await snapshot();
  const data=await page.evaluate(()=>{
   const old=db.encounters.find(e=>e.id==='caper-encounter-mites'),custom=db.encounters.find(e=>e.id==='caper-encounter-guardian'),ref=christmasEncounterReference(old);
   const other={...old,notes:old.notes+' deliberate edit'},missing={...old};delete missing.level;
   return {oldMatches:christmasLegacyEncounter(old),customMatches:christmasLegacyEncounter(custom),changedMatches:christmasLegacyEncounter(other),missingMatches:christmasLegacyEncounter(missing),blankMatches:christmasLegacyEncounter({...old,level:''}),location:ref.location,level:ref.level,positions:SHStaging.launchEnemyPlan(currentMap(),3,['mite-1','mite-2']).map(e=>[e.x,e.y])};
  });
  assert.deepEqual(data,{oldMatches:true,customMatches:false,changedMatches:false,missingMatches:false,blankMatches:false,location:'Frozen Berry Clearing',level:'1 (six PCs; optional)',positions:[[43,22],[42,32]]});
  assert.equal(await snapshot(),before,'Preview must not change campaign records');
  const refresh=page.getByRole('button',{name:'Update unchanged Christmas encounter defaults'});
  assert.equal(await refresh.count(),1);
  await refresh.click();assert.equal(await snapshot(),before,'Cancellation changed campaign records');
  accept=true;
  await page.evaluate(()=>{window.qaSave=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaSave.call(this,k,v)}});
  await refresh.click();await page.evaluate(()=>Storage.prototype.setItem=window.qaSave);
  assert.equal(await snapshot(),before,'Failed reconciliation must restore data');
  await refresh.click();
  const after=JSON.parse(await snapshot()),original=JSON.parse(before);
  assert.equal(after.encounters.find(e=>e.id==='caper-encounter-mites').location,'Frozen Berry Clearing');
  assert.equal(after.encounters.find(e=>e.id==='caper-encounter-mites').level,'1 (six PCs; optional)');
  const oldCustom=original.encounters.find(e=>e.id==='caper-encounter-guardian');
  assert.deepEqual(after.encounters.find(e=>e.id===oldCustom.id),oldCustom);
  for(const k of Object.keys(original).filter(k=>k!=='encounters'))assert.deepEqual(after[k],original[k],k+' changed by reconciliation');
  console.log('PASS exact null-label legacy recovery, both widened saved mite positions, customized/blank/missing fields protected, cancel and save rollback, explicit reconciliation');
  // Real generic editor: Save the unchanged text label, then change it to a
  // different range. Neither should be coerced or saved as null.
  const saveRecord=page.locator('#editForm').getByRole('button',{name:'Save record'});
  await page.evaluate(()=>edit('encounters','qa-encounter'));
  assert.equal(await page.locator('#editForm [name="level"]').inputValue(),'1–2 (optional)');
  await saveRecord.click();
  assert.equal(await page.evaluate(()=>db.encounters.find(e=>e.id==='qa-encounter').level),'1–2 (optional)');
  await page.evaluate(()=>edit('encounters','qa-encounter'));
  await page.locator('#editForm [name="level"]').fill('3–5 (optional)');
  await saveRecord.click();
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.evaluate(()=>db.encounters.find(e=>e.id==='qa-encounter').level),'3–5 (optional)');
  await page.evaluate(()=>{goto('pcs');edit('pcs','qa-pc-0')});
  await page.locator('#editForm [name="level"]').fill('2');await saveRecord.click();
  assert.equal(await page.evaluate(()=>db.pcs.find(e=>e.id==='qa-pc-0').level),2);
  assert.deepEqual(errors,[]);
  console.log('PASS encounter level labels persist unchanged through actual edit/save/reload; PC levels remain numeric');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
