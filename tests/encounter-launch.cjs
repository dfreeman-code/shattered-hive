'use strict';
// All campaign state is disposable and every non-local network request blocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),http=require('node:http');
const PORT=8869,BASE='http://127.0.0.1:'+PORT+'/';
async function ready(){for(let n=0;n<60;n++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:900}});await context.route('**/*',r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  const setup=async(i=3,count=6)=>page.evaluate(({i,count})=>{
   db.pcs=Array.from({length:count},(_,j)=>({id:'qa-pc-'+j,name:'QA Hero '+j,status:'Active',level:1,hp:9,ac:13}));
   db.sheets={};db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   db.combat={name:'QA ready',active:false,round:1,turn:0,participants:[],history:[]};
   const ms=mapState(),berry=mapTopDownFrozenBerryPreset(),shrine=mapTopDownStarlightRootShrinePreset();
   ms.scenes=[berry,shrine];const m=i===3?berry:shrine;ms.active=m.id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;
   m.playerShared=true;m.fogVision2=false;m.fogWalls=[];m.revealed=Array.from({length:2400},(_,j)=>j).filter(j=>j!==32*40+32);
   m.tokens=db.pcs.map((p,j)=>({id:'qa-hero-'+j,ref:p.id,kind:'pc',name:p.name,x:j+1,y:54,condition:'',hp:''}));
   m.dmMarkers=[{id:'qa-encounter-marker',type:'E',title:'QA cue',scriptScene:i,scriptField:'encounters',x:10,y:20,notes:'QA private notes'}];
   if(i===3)m.tokens.push({id:'qa-existing-mite',kind:'monster',canonicalEncounter:'mite-1',name:'Snow-Tuft Mite 1',x:12,y:25,hp:5,condition:'QA note',showToPlayers:false,combatantId:'old-link'});
   m.tokens.push({id:'qa-other',kind:'monster',name:'Unrelated creature',x:2,y:2,hp:4,showToPlayers:false});
   db.christmasSceneMaps={'a1-scene-04':berry.id,'a1-scene-07':shrine.id};christmasIntroSelection=null;adventurePreviewIndex=i;
   combatInitiativeTvVisible=false;save();goto('maps');
  },{i,count});
  const snap=()=>page.evaluate(()=>JSON.stringify(db)),modal=page.getByRole('dialog',{name:'Prepare encounter'}),launch=page.getByRole('button',{name:/Prepare encounter/}).first();
  const confirm=()=>modal.locator('[data-launch-confirm]').check(),stage=()=>modal.locator('[data-launch-stage]').click();
  const open=()=>launch.click();
  await setup();const before=JSON.parse(await snap());
  // Hover action leads to a read-only preview; walking over a marker does not start anything.
  await page.locator('[data-token="qa-existing-mite"]').hover();const pop=page.locator('#sh-map-interaction-popup');
  assert.match(await pop.innerText(),/When it happens/);await pop.getByRole('button',{name:'Prepare encounter',exact:true}).click();
  assert.equal(await modal.count(),1);assert.equal(await modal.locator('[data-launch-stage]').isDisabled(),true);
  assert.match(await modal.innerText(),/reuse existing token/);assert.match(await modal.innerText(),/add at reviewed position/);
  assert.equal(await snap(),JSON.stringify(before));await modal.getByRole('button',{name:'Continue without combat'}).click();assert.equal(await snap(),JSON.stringify(before));
  // Marker action and main map button use the same guard; stale modal cannot commit.
  await page.locator('[data-dm-marker="qa-encounter-marker"]').hover();await pop.getByRole('button',{name:'Prepare encounter',exact:true}).click();
  await confirm();await page.evaluate(()=>{currentMap().tokens.find(t=>t.id==='qa-other').x=3;save()});const stale=await snap();await stage();
  assert.match(await modal.locator('[data-launch-message]').innerText(),/changed/);assert.equal(await snap(),stale);await modal.getByRole('button',{name:'Close',exact:true}).click();
  await setup();await open();await confirm();
  // Failed local save restores both map and tracker.
  const rollback=await snap();await page.evaluate(()=>{window.qaSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaSet.call(this,k,v)}});
  await stage();assert.match(await modal.locator('[data-launch-message]').innerText(),/restored/);assert.equal(await snap(),rollback);
  await page.evaluate(()=>{Storage.prototype.setItem=window.qaSet});
  await modal.locator('[data-launch-tv]').check();await stage();
  assert.equal(await page.evaluate(()=>page),'combat');
  const staged=await page.evaluate(()=>({c:clone(db.combat),m:clone(currentMap()),packet:livePlayerSnapshot(),tv:combatInitiativeTvVisible}));
  assert.equal(staged.c.active,false);assert.equal(staged.c.participants.length,8);assert(staged.c.participants.every(p=>p.init===0));assert.equal(staged.packet.initiative,null);assert.equal(staged.tv,true);
  const mite1=staged.m.tokens.find(t=>t.id==='qa-existing-mite'),mite2=staged.m.tokens.find(t=>t.canonicalEncounter==='mite-2');
  assert.equal(mite1.hp,5);assert.equal(mite1.condition,'QA note');assert.deepEqual([mite1.x,mite1.y],[12,25]);
  assert(mite1.showToPlayers&&mite2.showToPlayers);assert.equal(mite2.x,32);assert.equal(mite2.y,32);
  assert.equal(staged.c.participants.find(p=>p.id===mite1.combatantId).hp,5);assert(staged.c.participants.some(p=>p.id===mite2.combatantId));
  assert.deepEqual(staged.m.revealed,before.maps.scenes[0].revealed);assert.deepEqual(staged.m.fogWalls,before.maps.scenes[0].fogWalls);
  assert.deepEqual(staged.m.tokens.find(t=>t.id==='qa-other'),before.maps.scenes[0].tokens.find(t=>t.id==='qa-other'));
  assert(staged.packet.scene.tokens.some(t=>t.id===mite1.id));assert(!staged.packet.scene.tokens.some(t=>t.id===mite2.id));assert(!JSON.stringify(staged.packet).includes('QA private notes'));
  const now=JSON.parse(await snap());for(const key of Object.keys(before))if(!['maps','combat'].includes(key))assert.deepEqual(now[key],before[key],key+' changed');
  assert.equal(await page.getByText('The Crumb-Track Scramble · attacks, rules & sound cues',{exact:true}).count(),1);
  await page.evaluate(()=>{db.combat.participants.forEach((p,j)=>p.init=20-j);save();render()});
  await page.getByRole('button',{name:'Roll manually, then start / sort'}).click();
  const active=await page.evaluate(()=>({c:clone(db.combat),projection:combatInitiativePlayerProjection()}));assert(active.c.active);assert.equal(active.projection.order.length,8);assert.equal(active.projection.order.filter(p=>p.name==='Opponent').length,2);
  assert(!JSON.stringify(active.projection).includes('Snow-Tuft'));
  await page.getByRole('button',{name:'Return to battle map'}).click();assert.equal(await page.evaluate(()=>page),'maps');assert.equal(await page.getByRole('button',{name:'Manage encounter'}).count(),1);
  const busy=await snap();await page.evaluate(()=>SHEncounterLaunch.open());assert.match(await modal.locator('[data-launch-message]').innerText(),/occupied/);assert.equal(await modal.locator('[data-launch-stage]').isDisabled(),true);await modal.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await snap(),busy);
  // Guardian, scaled party, hidden option, TV remains off.
  await setup(6,3);await open();assert.match(await modal.innerText(),/HP 18\/18/);await modal.locator('[data-launch-reveal]').uncheck();await confirm();await stage();
  const guardian=await page.evaluate(()=>({c:clone(db.combat),m:clone(currentMap()),tv:combatInitiativeTvVisible}));assert.equal(guardian.c.participants.length,4);assert.equal(guardian.c.participants.at(-1).hp,18);assert.equal(guardian.m.tokens.find(t=>t.canonicalEncounter==='guardian').showToPlayers,false);assert.equal(guardian.tv,false);
  await page.reload({waitUntil:'domcontentloaded'});assert.equal(await page.evaluate(()=>db.combat.participants.length),4);assert.equal(await page.evaluate(()=>combatInitiativeTvVisible),false);
  // Unreviewed or ambiguous positions fail closed, no custom creature invention.
  await setup();await page.evaluate(()=>{currentMap().tokens.push({id:'qa-dup',kind:'monster',name:'Snow-Tuft Mite 1',x:1,y:1});save();render()});
  await open();assert.match(await modal.locator('[data-launch-message]').innerText(),/Multiple existing tokens/);assert.equal(await modal.locator('[data-launch-stage]').isDisabled(),true);await modal.getByRole('button',{name:'Close',exact:true}).click();
  await setup();await page.evaluate(()=>{currentMap().fogWalls=[32*40+32];save();render()});await open();assert.match(await modal.locator('[data-launch-message]').innerText(),/fog wall/);await modal.getByRole('button',{name:'Close',exact:true}).click();
  await setup(3,3);await open();assert.equal(await modal.locator('[data-launch-key]').count(),1);await modal.getByRole('button',{name:'Close',exact:true}).click();
  await page.evaluate(()=>{mapState().viewMode='player';render()});assert.equal(await launch.count(),0);assert.equal(await page.locator('.sh-encounter-launch').count(),0);
  await page.evaluate(()=>{mapState().viewMode='dm';adventurePreviewIndex=4;render()});assert.equal(await launch.count(),0,'Puzzle must not trigger combat');
  await setup();await page.evaluate(()=>{db.encounters.find(r=>r.id==='caper-encounter-mites').enemies='QA edited enemy stats';save();render()});
  await open();assert.match(await modal.locator('[data-launch-message]').innerText(),/differs/);assert.equal(await modal.locator('[data-launch-stage]').isDisabled(),true);
  assert.deepEqual(errors,[]);console.log('PASS: map monster/marker launch, peaceful cancel, read-only preview, stale data and save rollback, exact token reuse, reviewed placement, fog privacy, six/three heroes, initiative/TV, guardian hidden, occupied/ambiguous/edited encounter guards, reload and player view');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
