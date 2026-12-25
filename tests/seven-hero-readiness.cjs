'use strict';
// Disposable campaign only; never read private backups or external services.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),{spawn}=require('node:child_process'),crypto=require('node:crypto');
const PORT=8878,BASE='http://127.0.0.1:'+PORT+'/',RPC='https://tlfijoztmohqtqrmtmub.supabase.co/rest/v1/rpc/shattered_hive_player_sheet';
async function ready(){for(let i=0;i<60;i++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));return}catch{await new Promise(r=>setTimeout(r,150))}}throw Error('Server unavailable')}
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1920,height:1080}});
  const mapScriptRequests=[],spotifyRequests=[];
  await context.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(!r.request().url().startsWith(BASE)){if(url.hostname==='open.spotify.com')spotifyRequests.push(url.href);return r.abort();}
   if(['/assets/scene-staging.js','/assets/guided-dm.js','/assets/sound-studio.js'].includes(url.pathname)){
    mapScriptRequests.push(url.pathname+url.search);
    // Simulate an earlier unversioned cache entry. The new URL must bypass it.
    if(!url.searchParams.get('v'))return r.fulfill({status:200,contentType:'application/javascript',body:'/* stale unversioned cached asset */'});
   }
   return r.continue();
  });
  const page=await context.newPage(),errors=[];let accept=true;page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.type()==='alert'||accept?d.accept():d.dismiss());
  await page.goto(BASE,{waitUntil:'domcontentloaded'});
  assert.deepEqual(mapScriptRequests.sort(),['/assets/guided-dm.js?v=26bfb6f','/assets/scene-staging.js?v=26bfb6f','/assets/sound-studio.js?v=ef65482']);
  assert.equal(await page.evaluate(()=>typeof SHStaging.batchControl==='function'&&typeof SHGuided.page==='function'),true);
  console.log('PASS versioned map, guided DM and sound scripts bypass simulated old unversioned cache');

  await page.evaluate(()=>{
   db.pcs=[['Vismund Cygnus','Spiderkin','Wizard'],['David','Mantisborn','Rogue'],['Snoop Bugg','Spiderkin','Warlock'],['Dr. Newton Sparknic','Firefly Folk','Ranger'],['Mister Potts','Beetlekin','Paladin'],['Jawshua Red Hawk','Antfolk','Fighter']].map(([name,species,cls],i)=>({id:'qa-'+i,name,species,class:cls,status:'Active',level:1,hp:10,maxHp:10,ac:12,notes:'QA original '+i}));
   db.sheets=Object.fromEntries(db.pcs.map(p=>[p.id,{...defaultSheet(p),notes:'QA private sheet '+p.id}]));
   db.evergardenCommerce={version:1,purses:db.pcs.map((p,j)=>({id:p.id,seeds:1000+j,items:[]})),stock:[],relationships:[],log:[]};
   db.npcs=clone(VESPER_STORY_STARTERS.npcs);db.encounters=clone(CHRISTMAS_PREP_ENCOUNTERS);
   // Only synthetic music records; the valid-looking URL is never opened.
   db.music=[...clone(MUSIC_STARTER),...clone(CHRISTMAS_PREP_MUSIC),
    {id:'qa-etheria-spotify',name:'QA Etheria saved playlist',category:'General',target:'Etheria',track:'',artist:'',url:'https://open.spotify.com/playlist/QAETHERIA'},
    {id:'qa-etheria-duplicate',name:'QA duplicate playlist',category:'General',target:'Solo introduction — Etheria',track:'',artist:'',url:'https://open.spotify.com/playlist/QAETHERIA'},
    {id:'qa-forbidden-url',name:'QA unsafe link',category:'General',target:'Etheria',track:'',artist:'',url:'javascript:alert(1)'},
    {id:'qa-unrelated-music',name:'QA unrelated cue',category:'General',target:'Unrelated location',track:'other fantasy music',artist:'',url:''},
    {id:'qa-archived-footprint',name:'QA archived footprint cue',category:'Location',target:'The Giant’s Footprint',track:'archived music',artist:'',url:''}
   ];
   db.storyArchives=[...(db.storyArchives||[]),{id:'qa-music-archive',title:'QA archived location',records:{locations:[{id:'qa-old-footprint',name:'The Giant’s Footprint'}]}}];

   db.combat={name:'QA',active:false,round:1,turn:0,participants:[],history:[]};
   const ms=mapState(),home=mapApprovedHomeHivePreset(),roots=mapTopDownFrostedRootsPreset(),market=mapTopDownMushroomPreset(),tree=mapTopDownChristmasTreePreset(),berry=mapTopDownFrozenBerryPreset(),doors=mapTopDownThreeGlassDoorsPreset(),maze=mapTopDownGiftPileMazePreset(),shrine=mapTopDownStarlightRootShrinePreset();
   ms.scenes=[home,roots,market,tree,berry,doors,maze,shrine];ms.active=home.id;ms.viewMode='dm';ms.fogTool='off';ms.selected=null;
   for(const m of ms.scenes){mapSideExpansion(m);m.tokens=[];m.dmMarkers=[];m.fogWalls=[];m.revealed=[0,1];m.playerShared=true;m.sceneStagingV1=[]}
   const geometry=m=>JSON.stringify([mapCols(m),mapRows(m),m.asset||'',m.theme||'',m.worldRedesignEnabled??null,m.wideSidesV1||null,m.territoryV1||null,m.verticalJourneyV1||null,2166136261]);
   const block=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>[x+i%w,y+Math.floor(i/w)]);
   const assign=[[home,block(18,37,3,2)],[tree,block(17,38,3,2)],[tree,block(33,24,2,3)],[berry,block(25,10,2,3)],[doors,block(19,34,2,3)],[maze,block(12,55,2,3)],[shrine,block(19,53,2,3)],[shrine,block(19,33,2,3)],[tree,block(17,38,3,2)],[shrine,block(19,33,2,3)]];
   db.christmasSceneMaps=Object.fromEntries(assign.map(([m],i)=>[adventureSceneId(i),m.id]));
   const add=(m,scope,cells,applied=false)=>m.sceneStagingV1.push({scope,geometry:geometry(m),applied,entries:cells.map(([x,y],j)=>({id:'qa:'+scope+':'+j,kind:'pc',ref:'qa-'+j,canonicalHero:j,x:x+10,y}))});
   assign.forEach(([m,c],i)=>add(m,adventureSceneId(i),c));
   add(home,'intro:gathering',block(18,37,3,2),true);
   [[roots,6,9],[market,17,28],[tree,32,18],[home,34,23],[home,10,34],[roots,8,55]].forEach(([m,x,y],j)=>m.sceneStagingV1.push({scope:'intro:hero:qa-'+j,geometry:geometry(m),applied:false,entries:[{id:'qa-solo-'+j,kind:'pc',ref:'qa-'+j,canonicalHero:j,x:x+10,y}]}));
   home.tokens=home.sceneStagingV1.find(l=>l.scope==='intro:gathering').entries.map(e=>({id:'existing-'+e.ref,kind:'pc',ref:e.ref,name:db.pcs.find(p=>p.id===e.ref).name,x:e.x,y:e.y,hp:'',condition:'',stagingEntryId:e.id}));
   berry.sceneStagingV1.push({scope:'encounter:map',geometry:geometry(berry),applied:false,entries:[{id:'qa-m1',kind:'monster',canonicalEncounter:'mite-1',name:'Snow-Tuft Mite 1',x:43,y:22},{id:'qa-m2',kind:'monster',canonicalEncounter:'mite-2',name:'Snow-Tuft Mite 2',x:42,y:32}]});
   maze.sceneStagingV1.push({scope:'encounter:map',geometry:geometry(maze),applied:false,entries:[{id:'qa-ribbon',kind:'monster',canonicalEncounter:'ribbon',name:'Ribbon Snare Wisp',x:40,y:28}]});
   shrine.sceneStagingV1.push({scope:'encounter:map',geometry:geometry(shrine),applied:false,entries:[{id:'qa-g',kind:'monster',canonicalEncounter:'guardian',name:'Hollowroot Guardian',x:30,y:45}]});
   // Fixture uses ONLY bundled scripts, never a private backup. The main adventure
   // reads from a saved DM draft, so explicitly seed synthetic copies of the
   // bundled cinematic references; these are not the DM's approved private scripts.
   db.christmasPrologueDraft={scenes:{}};
   for(const item of christmasIntroDescriptors().filter(x=>x.pc))db.christmasPrologueDraft.scenes[item.id]=clone(christmasIntroDefaults(item));
   db.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:{}};
   for(let i=0;i<10;i++)db.adventureScriptDraft.scenes[adventureSceneId(i)]=clone(christmasCinematicReference('adventure',i));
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
   const expected=await page.evaluate(()=>{const item=christmasIntroDescriptors().find(x=>x.id===christmasIntroSelection);return item?christmasIntroDraft(item):adventureRunnerScene(adventurePreviewIndex)});
   assert(expected.readAloud.trim().length>100,'Short narration '+i);
   for(const key of ['readAloud','npcDialogue','checks','choices','clues','encounters','rewards','dmNotes','music']){
    assert.equal(typeof expected[key],'string',i+' '+key);assert(expected[key].trim().length>0,'Empty '+i+' '+key);
    await page.locator('[data-guided-cue="'+key+'"]').click();const part=page.locator('[data-guided-panel="'+key+'"]');assert(await part.isVisible());assert.equal(await part.locator('.guided-script').textContent(),expected[key]);
   }
   assert.equal(await page.locator('[data-sh-scene-sound]').count(),1,'Missing audio cue slot '+i);
   const spotify=page.locator('[data-scene-spotify]');await spotify.waitFor();
   const links=await spotify.locator('a').evaluateAll(nodes=>nodes.map(a=>({href:a.href,text:a.textContent,rel:a.rel,target:a.target,source:a.dataset.sceneSpotifySource})));
   assert(links.length>0,'No Spotify shortcut for scene '+i);
   assert(links.every(l=>new URL(l.href).hostname==='open.spotify.com'&&new URL(l.href).protocol==='https:'&&l.target==='_blank'&&l.rel.includes('noopener')&&l.rel.includes('noreferrer')));
   assert.equal(new Set(links.map(l=>l.href)).size,links.length);
   assert(links.every(l=>!/Dewdrop Hollow|Silent Symphony|Cloverwood|Old Root Tunnel|Maestro Moldric|Queen Aurelia|Mycora|QA archived|QA unrelated|QA unsafe|QA duplicate/.test(l.text)));
   if(i===6){
    assert.deepEqual(links.map(l=>l.href),['https://open.spotify.com/playlist/QAETHERIA']);assert.equal(links[0].source,'saved');
    await page.setViewportSize({width:390,height:844});
    assert(await spotify.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&[...e.querySelectorAll('a')].every(a=>a.scrollWidth<=a.clientWidth+1)),'Spotify links overflow in a narrow Sound panel');
    await page.setViewportSize({width:1920,height:1080});
   }else assert(!links.some(l=>l.href.includes('QAETHERIA')));
   if(i===0)assert(links.some(l=>l.source==='suggestion'&&l.href.includes('/search/')&&l.text.includes('Quiet winter archive')));
   if(i===7)assert(links.some(l=>l.source==='saved'&&l.text.includes('Hearthhollow Starfall Eve')));
   if(i===10)assert(links.some(l=>l.source==='suggestion'&&l.text.includes('Snowy root-trail exploration')));
   if(i===11)assert(links.some(l=>l.source==='saved'&&l.text.includes('Frozen Berry Mischief'))&&links.some(l=>l.text.includes('Optional mite battle')));
   if(i===14)assert(links.some(l=>l.source==='saved'&&l.text.includes('Hollowroot Guardian'))&&links.some(l=>l.text.includes('Optional guardian battle')));

   assert.equal(await page.locator('[data-guided-readiness]').count(),1,'Missing map readiness '+i);
   await page.getByRole('button',{name:'Review placements',exact:true}).click();
   const dialog=page.locator('#runner-staging-dialog');await dialog.waitFor();
   if(i>6){const extra=dialog.locator('[data-layer="etheria"]');assert.equal(await extra.count(),1,'Missing supplement '+i);assert.equal(await extra.locator('input[type=checkbox]').isChecked(),false);assert.match(await extra.innerText(),/Etheria/);}
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   assert.equal(await page.evaluate(()=>JSON.stringify(db)),baseline,'Navigation/readiness changed private data '+i);
   if(i<17){await next.click();await confirm()}
  }
  assert(await next.isDisabled());
  assert(await page.evaluate(()=>musicArchivedCues().some(c=>c.id==='qa-archived-footprint')));
  assert.deepEqual(spotifyRequests,[],'Spotify opened or fetched without the DM clicking a link');
  console.log('PASS all 18 scenes have context-specific Spotify launch/search links; active saved cues, archived/unsafe/unrelated exclusion, dedupe, 390px layout and no automatic external requests');

  // A saved private gathering script remains byte-for-byte unchanged, while the separate cue is visible.
  await page.evaluate(()=>{db.christmasPrologueDraft.scenes.gathering={readAloud:'QA saved six-person text'};render()});
  await selected.selectOption('7');await confirm();
  assert.match(await page.getByRole('region',{name:'Seventh hero gathering cue'}).innerText(),/six lights/);
  await page.locator('[data-guided-cue="readAloud"]').click();
  assert.equal(await page.locator('[data-guided-panel="readAloud"] .guided-script').textContent(),'QA saved six-person text');
  await page.evaluate(()=>{delete db.christmasPrologueDraft.scenes.gathering;save();render()});
  console.log('PASS all 18 scenes, 162 nonempty visible cue fields from bundled-only synthetic scripts, map reviews, sound slots, unchanged six-light canon, preserved stored gathering');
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
  // Live TV from the gathering, after reviewed Etheria placement.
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
  console.log('PASS explicit independent placement, cancel safety, original token/fog preservation, TV 4+3 layout and approved portrait');
  await page.getByRole('button',{name:'← Adventure Runner',exact:true}).click();
  // Rehearse every potential battle, sequentially, on the same synthetic campaign.
  const protectedBefore=await page.evaluate(()=>JSON.stringify({pcs:db.pcs,sheets:db.sheets,story:db.adventureScriptDraft,solo:db.christmasPrologueDraft,commerce:db.evergardenCommerce,quests:db.quests,sessions:db.sessions,decisions:db.decisions,encounters:db.encounters}));
  const battles=[[2,2,6],[3,2,7],[5,1,8],[6,1,36]];
  for(const [index,enemyCount,enemyHP] of battles){
   await selected.selectOption(String(8+index));await confirm();
   await page.getByRole('button',{name:'Prepare optional encounter',exact:true}).click();
   const launch=page.getByRole('dialog',{name:'Prepare encounter'});await launch.waitFor();
   assert.equal(await launch.locator('[data-launch-key]:checked').count(),enemyCount);
   assert.match(await launch.locator('[data-launch-plan]').innerText(),new RegExp('HP '+enemyHP+'/'+enemyHP));
   const before=await page.evaluate(()=>JSON.stringify(db));
   await launch.getByRole('button',{name:'Continue without combat'}).click();assert.equal(await page.evaluate(()=>JSON.stringify(db)),before);
   await page.getByRole('button',{name:/Prepare encounter/}).first().click();await launch.waitFor();
   await launch.locator('[data-launch-reveal]').uncheck();await launch.locator('[data-launch-tv]').check();await launch.locator('[data-launch-confirm]').check();await launch.locator('[data-launch-stage]').click();
   const staged=await page.evaluate(()=>({c:clone(db.combat),m:clone(currentMap()),packet:livePlayerSnapshot()}));assert.equal(staged.c.active,false);assert.equal(staged.c.participants.length,7+enemyCount);assert.equal(staged.c.participants.filter(x=>x.pcId).length,7);assert(staged.c.participants.every(x=>x.init===0));assert.equal(staged.packet.initiative,null);assert.equal(staged.packet.party.length,7);assert(staged.m.tokens.filter(x=>x.kind==='monster'&&staged.c.participants.some(p=>p.id===x.combatantId)).every(x=>x.showToPlayers===false));
   assert.match(await page.locator('#app').innerText(),/review and add the active PCs/);
   await page.evaluate(()=>{db.combat.participants.forEach((p,j)=>p.init=20-j);save();render()});
   await page.getByRole('button',{name:'Roll manually, then start / sort'}).click();assert.equal(await page.evaluate(()=>db.combat.active),true);
   const projection=await page.evaluate(()=>combatInitiativePlayerProjection());assert.equal(projection.order.length,7+enemyCount);assert.equal(projection.order.filter(x=>x.name==='Opponent').length,enemyCount);
   await page.getByRole('button',{name:'Next turn →'}).click();assert.equal(await page.evaluate(()=>db.combat.turn),1);
   await page.evaluate(()=>{const x=db.combat.participants.find(x=>!x.pcId);combatDamage(x.id,1)});assert.equal(await page.evaluate(()=>db.combat.participants.find(x=>!x.pcId).hp),enemyHP-1);
   await page.getByRole('button',{name:'Finish & archive'}).click();assert.equal(await page.evaluate(()=>db.combat.participants.length),0);assert.equal(await page.evaluate(()=>db.combat.active),false);
   await page.getByRole('button',{name:'← Return to Guided DM Play',exact:true}).click();
   assert.equal(await selected.inputValue(),String(8+index));
  }
  const pb=JSON.parse(protectedBefore),pa=await page.evaluate(()=>({pcs:db.pcs,sheets:db.sheets,story:db.adventureScriptDraft,solo:db.christmasPrologueDraft,commerce:db.evergardenCommerce,quests:db.quests,sessions:db.sessions,decisions:db.decisions,encounters:db.encounters}));
  for(const key of Object.keys(pb).filter(x=>x!=='encounters'))assert.deepEqual(pa[key],pb[key],key+' overwritten during combat');
  assert.deepEqual(pa.encounters.slice(0,pb.encounters.length),pb.encounters);assert.equal(pa.encounters.length,pb.encounters.length+4);
  console.log('PASS all four optional battles consecutively; 7 PCs in initiative; exact enemy stats; hidden tokens, TV scrubbed opponents, HP/turn tracking, explicit archive, no PC/story/quest/session/decision changes');
  // Etheria's opening wallet and purchase use the real merchant UI; six wallets stay exact.
  await page.evaluate(id=>SHMerchants.open('provisions',id),id);
  assert.equal(await page.locator('#merchant-start-am').inputValue(),'37');
  await page.getByRole('button',{name:'Confirm opening balance',exact:true}).click();
  assert.equal(await page.evaluate(id=>SHMerchants.model.purse(SHMerchants.model.campaignState(db),id).seeds,id),3700);
  assert.equal(await page.locator('#merchant-buy-item option[value="expedition"]').count(),0,'Restricted level item visible');
  await page.locator('#merchant-buy-item').selectOption('ration');await page.locator('#merchant-buy-qty').fill('1');await page.getByRole('button',{name:'Review & confirm transaction'}).click();
  const wallet=await page.evaluate(id=>clone(SHMerchants.model.purse(SHMerchants.model.campaignState(db),id)),id);assert.equal(wallet.seeds,3650);assert.deepEqual(wallet.items,[{id:'ration',qty:1}]);assert.deepEqual(await page.evaluate(()=>db.evergardenCommerce.purses.slice(0,6)),pb.commerce.purses);
  assert.deepEqual(await page.evaluate(id=>db.sheets[id],id),pb.sheets[id]);
  await page.getByRole('button',{name:'← Return to Guided DM Play',exact:true}).click();
  // Journal is explicit, only QA outcomes, no live session marked played.
  const journal=page.locator('.guided-dm .dm-journal');await journal.evaluate(e=>e.open=true);await page.locator('#dm-journal-kind').selectOption('highlight');await page.locator('#dm-journal-text').fill('QA synthetic event — heroes cooperated to clear a passage.');await page.getByRole('button',{name:'Record Event',exact:true}).click();await journal.evaluate(e=>e.open=true);await page.getByRole('button',{name:'Preview Recap',exact:true}).click();assert.match(await page.getByRole('region',{name:'Recap preview'}).innerText(),/QA synthetic event/);await page.locator('#dm-journal-approve').check();await page.getByRole('button',{name:'Approve Recap',exact:true}).click();assert.deepEqual(await page.evaluate(()=>db.sessions),pb.sessions);
  console.log('PASS 37 AM opening purse, real 50-seed purchase and level visibility, six prior wallets and original sheet preserved; explicit synthetic journal/recap approval, no session advancement');
  // Issue seven unique links through the actual DM dialog using a local mock of
  // confirmed-cloud link endpoints. Phone payload is a synthetic whitelist; real
  // database RLS and cloud recovery are covered by separate existing workflows.
  await page.evaluate(()=>{window.qaShares={confirmed:false,rows:{},calls:[]};SHCloud.companionStatus=()=>({confirmed:qaShares.confirmed,account:'qa-account'});SHCloud.companionLink=async(op,pc,hash)=>{qaShares.calls.push({op,pc,hash});if(op==='status')return qaShares.rows[pc]?[qaShares.rows[pc]]:[];if(op==='create'){qaShares.rows[pc]={expires_at:'2099-01-01T00:00:00Z'};return {expiresAt:qaShares.rows[pc].expires_at}}if(op==='revoke'){delete qaShares.rows[pc];return []}throw Error('Unknown mock operation')}});
  const roster=await page.evaluate(()=>db.pcs.map(p=>({id:p.id,name:p.name}))),links=[];
  await page.evaluate(id=>{selectedSheetPC=id;goto('sheet')},id);await page.getByRole('button',{name:'Manage player link'}).click();await page.getByRole('button',{name:'Create private link'}).waitFor();assert(await page.getByRole('button',{name:'Create private link'}).isDisabled());await page.getByRole('button',{name:'Close',exact:true}).click();await page.evaluate(()=>qaShares.confirmed=true);
  for(const hero of roster){await page.evaluate(id=>{selectedSheetPC=id;goto('sheet')},hero.id);const before=await page.evaluate(()=>JSON.stringify(db));await page.getByRole('button',{name:'Manage player link'}).click();await page.getByRole('button',{name:'Create private link'}).click();const input=page.getByRole('textbox',{name:'Private player link'});await input.waitFor();const href=await input.inputValue(),raw=href.split('=')[1];assert.match(raw,/^[a-f0-9]{64}$/);const call=await page.evaluate(()=>qaShares.calls.filter(c=>c.op==='create').at(-1));assert.equal(call.pc,hero.id);assert.equal(call.hash,crypto.createHash('sha256').update(raw).digest('hex'));assert.equal(await page.evaluate(raw=>Object.values(localStorage).some(s=>s.includes(raw)),raw),false);await page.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await page.evaluate(()=>JSON.stringify(db)),before);links.push({...hero,href,raw})}
  assert.equal(new Set(links.map(x=>x.raw)).size,7);
  const payload=await page.evaluate(()=>Object.fromEntries(db.pcs.map(pc=>{const s=db.sheets[pc.id],w=SHMerchants.model.purse(SHMerchants.model.campaignState(db),pc.id);return [pc.id,{version:1,revision:1,updatedAt:new Date().toISOString(),hero:{name:pc.name,level:pc.level,species:pc.species,class:pc.class,background:pc.background},sheet:{scores:s.scores,saves:s.saves,skills:s.skills,expertise:s.expertise,hp:s.currentHp,maxHp:s.maxHp,ac:s.ac,speed:s.speed,spellAbility:s.spellAbility,spellSlots:s.spellSlots,spellPrepared:s.spellPrepared,attacks:s.attacks,inventory:s.inventory,features:s.features,languages:s.languages},purse:{seeds:w.seeds,items:w.items},combat:null}]})));
  const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await phone.route('**/*',r=>{if(r.request().url().startsWith(BASE))return r.continue();if(r.request().url()!==RPC)return r.abort();const cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,content-type,authorization','access-control-allow-methods':'POST,OPTIONS'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:cors});const record=links.find(x=>x.raw===r.request().postDataJSON().p_token);return r.fulfill({status:200,headers:cors,json:record?payload[record.id]:null})});
  const mobile=await phone.newPage();mobile.on('pageerror',e=>errors.push('phone: '+e.message));
  for(const hero of links){await mobile.goto(hero.href);await mobile.getByRole('heading',{name:hero.name,exact:true}).waitFor();assert.equal(await mobile.evaluate(()=>Object.keys(localStorage).length+Object.keys(sessionStorage).length),0);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);for(const other of links.filter(x=>x.id!==hero.id))assert.equal(await mobile.getByRole('heading',{name:other.name,exact:true}).count(),0);if(hero.id===id){const text=await mobile.locator('#companion-sheet').innerText();assert.match(text,/10 \/ 10/);assert.match(text,/Amber Marks/);assert.match(text,/Trail ration/);assert.match(text,/Healing Word/);assert(!text.includes('QA private'));await mobile.waitForFunction(()=>{const img=document.querySelector('img[src$="etheria_miniature.png"]');return img?.complete&&img.naturalWidth>0})}}
  await phone.close();
  console.log('PASS seven unique hash-only private links, unconfirmed-cloud issuance blocked, seven 390px phone views isolated to one hero, Etheria portrait/spell/HP/purse/item visible; no real cloud credentials or data used');
  const persisted=await page.evaluate(()=>JSON.stringify({pcs:db.pcs,sheets:db.sheets,maps:db.maps,story:db.adventureScriptDraft,solo:db.christmasPrologueDraft,commerce:db.evergardenCommerce,journal:db.sessionJournal,encounters:db.encounters,sessions:db.sessions,quests:db.quests,decisions:db.decisions}));
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.evaluate(()=>JSON.stringify({pcs:db.pcs,sheets:db.sheets,maps:db.maps,story:db.adventureScriptDraft,solo:db.christmasPrologueDraft,commerce:db.evergardenCommerce,journal:db.sessionJournal,encounters:db.encounters,sessions:db.sessions,quests:db.quests,decisions:db.decisions})),persisted);
  assert.deepEqual(errors,[]);console.log('PASS reload preserves the entire synthetic approved preparation, map state, wallets and journal; no unexpected JavaScript errors');
  // Bulk preparation is a pre-session-only, explicit DM review. Reset only the
  // synthetic maps to their original fixture and retain the seventh hero build.
  await page.evaluate(o=>{db.maps=JSON.parse(o).maps;save();goto('runner')},original);
  if(await page.locator('[data-guided-enter]').isVisible())await page.locator('[data-guided-enter]').click();
  const batchOpen=page.getByRole('button',{name:'Prepare Etheria’s maps',exact:true}),batchDialog=page.getByRole('dialog',{name:'Prepare Etheria’s maps'}),batchConfirm=page.getByRole('button',{name:'Confirm Etheria’s map preparation',exact:true});
  const openBatch=async()=>{await batchOpen.click();await batchDialog.waitFor()};
  const imagesReady=async()=>page.waitForFunction(()=>[...document.querySelectorAll('#etheria-batch-dialog [data-batch-map]:checked')].every(el=>{const img=el.closest('[data-etheria-map]').querySelector('.map-custom-image');return img?.complete&&img.naturalWidth===1024&&img.naturalHeight===1536}));
  const closeBatch=async()=>batchDialog.getByRole('button',{name:'Close',exact:true}).click();
  const beforeBatch=await page.evaluate(()=>JSON.stringify(db));
  await openBatch();assert.equal(await batchDialog.locator('[data-batch-map]:checked').count(),6);
  assert.equal(await page.evaluate(()=>JSON.stringify(db)),beforeBatch);await imagesReady();
  await batchConfirm.click();assert.match(await page.locator('#etheria-batch-message').innerText(),/confirm the review/);
  await page.locator('#etheria-batch-reviewed').check();accept=false;await batchConfirm.click();accept=true;assert.equal(await page.evaluate(()=>JSON.stringify(db)),beforeBatch);
  // The snapshot is checked again, including all map and roster data.
  await page.evaluate(()=>{db.pcs[0].notes+=' stale'});await batchConfirm.click();assert.match(await page.locator('#etheria-batch-message').innerText(),/changed/);
  await page.evaluate(o=>{db.pcs=JSON.parse(o).pcs},beforeBatch);await closeBatch();
  // One save for all maps, roll back every change if persistence fails.
  await openBatch();await imagesReady();await page.locator('#etheria-batch-reviewed').check();
  await page.evaluate(()=>{window.qaSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw Error('QA quota');return window.qaSet.call(this,k,v)}});
  await batchConfirm.click();assert.match(await page.locator('#etheria-batch-message').innerText(),/save failed/);assert.equal(await page.evaluate(()=>JSON.stringify(db)),beforeBatch);
  await page.evaluate(()=>Storage.prototype.setItem=window.qaSet);await batchConfirm.click();await batchDialog.waitFor({state:'hidden'});
  const previous=JSON.parse(beforeBatch),after=await page.evaluate(()=>clone(db));
  assert.deepEqual({...after,maps:null},{...previous,maps:null},'Bulk preparation changed non-map data');
  assert.deepEqual({...after.maps,scenes:null},{...previous.maps,scenes:null},'Bulk preparation changed active map or settings');
  let newLayouts=0,newTokens=0;
  for(const m of after.maps.scenes){
   const old=previous.maps.scenes.find(x=>x.id===m.id);
   assert.deepEqual({...m,tokens:null,sceneStagingV1:null},{...old,tokens:null,sceneStagingV1:null});
   assert.deepEqual(m.tokens.slice(0,old.tokens.length),old.tokens);
   assert.deepEqual(m.sceneStagingV1.slice(0,old.sceneStagingV1.length),old.sceneStagingV1);
   const added=m.sceneStagingV1.slice(old.sceneStagingV1.length),pcs=m.tokens.slice(old.tokens.length);
   assert(added.every(l=>l.entries.length===1&&l.entries[0].kind==='pc'&&l.entries[0].ref===id));assert(pcs.every(t=>t.kind==='pc'&&t.ref===id));assert(pcs.length<=1);
   newLayouts+=added.length;newTokens+=pcs.length;
  }
  assert.equal(newLayouts,12);assert.equal(newTokens,6);
  assert.equal(after.maps.scenes.find(m=>m.id==='home-hive-orthographic-v1').tokens.at(-1).x,29);
  // Reopening is safe and idempotent; completed maps have no selectable changes.
  await openBatch();assert.equal(await batchDialog.locator('[data-batch-map]:checked').count(),0);assert(await batchConfirm.isDisabled());await closeBatch();assert.deepEqual(await page.evaluate(()=>clone(db)),after);
  console.log('PASS one reviewed batch adds 12 independent Etheria scene layouts and one token on each of six unique maps; cancellation, stale snapshot, save rollback, repeat, and exact preservation');
  // Fresh fixture with customized geometry, a blocked square, an already-placed
  // token, and a locked/removed prior token. Never silently guess/recreate.
  await page.evaluate(({o,id})=>{
   db.maps=JSON.parse(o).maps;const m=k=>db.maps.scenes.find(s=>s.id===k);
   m('caper-frozen-berry-orthographic-v1').fogWalls=[13*60+35];
   m('caper-glass-doors-orthographic-v1').imageData='data:image/png;base64,custom';
   m('caper-gift-maze-orthographic-v1').tokens.push({id:'existing-etheria',kind:'pc',ref:id,name:'Etheria',x:40,y:50,hp:'',condition:''});
   const shrine=m('caper-starlight-shrine-orthographic-v1');
   shrine.sceneStagingV1.push({scope:'etheria:'+adventureSceneId(6),geometry:shrine.sceneStagingV1.find(x=>x.scope===adventureSceneId(6)).geometry,applied:true,entries:[{id:'old-locked',kind:'pc',ref:id,canonicalHero:6,x:29,y:56}]});
   save();render();
  },{o:original,id});
  const edgeBefore=await page.evaluate(()=>clone(db));await openBatch();await imagesReady();
  assert.match(await batchDialog.innerText(),/fog wall/);assert.match(await batchDialog.innerText(),/customized/);assert.match(await batchDialog.innerText(),/previously placed layout has no matching token/);assert.match(await batchDialog.innerText(),/Existing token stays in place/);
  // Deselect the tree to exercise selective review. Only home and maze remain.
  const treeSelect=batchDialog.locator('[data-etheria-map]').filter({hasText:'Scene 2 —'}).locator('[data-batch-map]');assert.equal(await treeSelect.count(),1);await treeSelect.uncheck();
  await page.locator('#etheria-batch-reviewed').check();await batchConfirm.click();await batchDialog.waitFor({state:'hidden'});
  const edgeAfter=await page.evaluate(()=>clone(db));
  assert.deepEqual({...edgeAfter,maps:null},{...edgeBefore,maps:null});
  for(const m of edgeAfter.maps.scenes){
   const old=edgeBefore.maps.scenes.find(x=>x.id===m.id);
   if(!['home-hive-orthographic-v1','caper-gift-maze-orthographic-v1'].includes(m.id))assert.deepEqual(m,old,m.id+' changed despite skip/deselection');
   if(m.id==='caper-gift-maze-orthographic-v1')assert.deepEqual(m.tokens,old.tokens);
  }
  // Active or prepared combat blocks bulk preparation.
  await page.evaluate(()=>{db.combat.active=true;render()});await batchOpen.click();assert.equal(await batchDialog.count(),0);await page.evaluate(()=>{db.combat.active=false;save();render()});
  assert.deepEqual(errors,[]);console.log('PASS customized map, fog wall, existing hero position, locked/removed token, deselected map, and active-combat guards; no duplicate or unintended placement');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
