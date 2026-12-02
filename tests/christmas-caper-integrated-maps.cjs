/* Integrated Christmas Caper map readiness audit: disposable browser only.
 * No Supabase login, no live campaign writes, and no merge-time migration.
 */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const {spawn}=require('node:child_process');
const PORT=8850,BASE='http://127.0.0.1:'+PORT+'/';
const definitions=[
 ['tree-base','caper-tree-base-orthographic-v1','enchanted-christmas-tree-approved-top-down.webp','mapTopDownChristmasTreePreset'],
 ['gift-maze','caper-gift-maze-orthographic-v1','great-gift-pile-maze-approved-top-down.webp','mapTopDownGiftPileMazePreset'],
 ['tinsel-bell','caper-tinsel-crossing-orthographic-v1','tinsel-bell-crossing-approved-top-down.webp','mapTopDownTinselBellPreset'],
 ['frozen-berry','caper-frozen-berry-orthographic-v1','frozen-berry-clearing-approved-top-down.webp','mapTopDownFrozenBerryPreset'],
 ['glass-doors','caper-glass-doors-orthographic-v1','three-glass-doors-approved-top-down.webp','mapTopDownThreeGlassDoorsPreset'],
 ['starlight-shrine','caper-starlight-shrine-orthographic-v1','starlight-root-shrine-approved-top-down.webp','mapTopDownStarlightRootShrinePreset']
];
const assertWebp=async(page,path)=>{const resp=await page.request.get(BASE+'assets/maps/'+path);assert.equal(resp.status(),200,'Missing map image: '+path);const b=await resp.body();assert(b.length>100000);assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP')};
(async()=>{
 const server=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  let ready=false;
  for(let i=0;i<60;i++){try{await new Promise((ok,no)=>http.get(BASE,r=>{r.resume();r.statusCode===200?ok():no(Error('HTTP '+r.statusCode))}).on('error',no));ready=true;break}catch{await new Promise(r=>setTimeout(r,150))}}
  assert(ready,'Local server not available');
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1920,height:1080}}),dm=await context.newPage(),errors=[];
  dm.on('pageerror',e=>errors.push('DM: '+e.message));
  await dm.route(/https?:\/\/[^/]+\.supabase\.co\//,route=>route.abort());
  await dm.goto(BASE,{waitUntil:'domcontentloaded'});
  const baseline=await dm.evaluate(()=>JSON.stringify(db));
  // Use pure presets and an entirely synthetic mapState object; no writes to db.
  const result=await dm.evaluate(definitions=>{
   const before={scenes:[{id:'legacy-christmas',tokens:[{id:'historic',x:2,y:3}],revealed:[17]}],archivedScenes:[{id:'archived-original',tokens:[{id:'old',x:4,y:5}],revealed:[4]}],active:'legacy-christmas',viewMode:'dm'};
   const legacy=JSON.stringify(before.scenes),archive=JSON.stringify(before.archivedScenes);
   const presets={
    'tree-base':mapTopDownChristmasTreePreset,
    'gift-maze':mapTopDownGiftPileMazePreset,
    'tinsel-bell':mapTopDownTinselBellPreset,
    'frozen-berry':mapTopDownFrozenBerryPreset,
    'glass-doors':mapTopDownThreeGlassDoorsPreset,
    'starlight-shrine':mapTopDownStarlightRootShrinePreset
   };
   const add={
    'tree-base':mapTopDownChristmasTreeAddPure,
    'gift-maze':mapTopDownGiftPileMazeAddPure,
    'tinsel-bell':mapTopDownTinselBellAddPure,
    'frozen-berry':mapTopDownFrozenBerryAddPure,
    'glass-doors':mapTopDownThreeGlassDoorsAddPure,
    'starlight-shrine':mapTopDownStarlightRootShrineAddPure
   };
   const added=definitions.map(d=>({region:d[0],first:add[d[0]](before),second:add[d[0]](before),scene:presets[d[0]]()}));
   const ovFirst=mapChristmasCaperOverviewAddPure(before),ovSecond=mapChristmasCaperOverviewAddPure(before);
   const linkContainer=document.createElement('div');
   linkContainer.innerHTML=mapChristmasCaperOverviewLinks(before);
   const links=Array.from(linkContainer.querySelectorAll('button'),button=>({
    label:button.textContent.trim(),handler:button.getAttribute('onclick'),disabled:button.disabled
   }));
   return {added,ovFirst,ovSecond,sceneCount:before.scenes.length,legacyUnchanged:legacy===JSON.stringify(before.scenes.slice(0,1)),archiveUnchanged:archive===JSON.stringify(before.archivedScenes),targets:definitions.map(d=>({region:d[0],id:mapChristmasCaperOverviewTarget(before,d[0])?.id})),overview:before.scenes.find(m=>m.id===SH_CAPER_WORLD_OVERVIEW_ID),links,staticMapAssignments:ADVENTURE_ONE_SCENES.map((s,i)=>({scene:i+1,proposed:CHRISTMAS_SCENE_MAP_SUGGESTIONS[i],effective:adventureRunnerMapId(i)}))};
  },definitions);
  assert(result.legacyUnchanged&&result.archiveUnchanged,'Archived or original map modified');
  assert.equal(result.sceneCount,8,'one original + six redesigned + overview');
  assert(result.ovFirst&&!result.ovSecond,'overview duplicate guard failed');
  assert.equal(result.overview.storyLocations.length,6);
  for(const [i,d] of definitions.entries()){
   const x=result.added[i],s=x.scene;
   assert(x.first&&!x.second,'duplicate guard failed for '+d[0]);
   assert.equal(s.id,d[1]);assert.equal(s.cols,40);assert.equal(s.rows,60);
   assert.equal(s.revealed.length,2400);assert.equal(s.playerShared,false);
   assert.equal(s.storyLocations.length,7);
   assert.equal(result.targets[i].id,d[1],'world overview wrong destination '+d[0]);
   const expectedLabels={
    'tree-base':'Enchanted Christmas Tree',
    'gift-maze':'Great Gift Pile Maze',
    'tinsel-bell':'Tinsel & Bell Crossing',
    'frozen-berry':'Frozen Berry Clearing',
    'glass-doors':'Three Glass Doors',
    'starlight-shrine':'Starlight Root Shrine'
   };
   const buttons=result.links.filter(link=>link.label===expectedLabels[d[0]]);
   assert.equal(buttons.length,1,'Expected exactly one overview button for '+d[0]);
   assert.equal(buttons[0].disabled,false,'Overview button disabled for '+d[0]);
   assert.equal(buttons[0].handler,'mapChristmasCaperOverviewOpen("'+d[0]+'")','Wrong overview handler for '+d[0]);
   await assertWebp(dm,d[2]);
  }
  await assertWebp(dm,'christmas-caper-world-overview-approved-top-down.webp');
  assert.equal(await dm.evaluate(()=>JSON.stringify(db)),baseline,'pure map checks changed persisted campaign state');
  console.log('PASS all six map assets and presets, 40x60, seven landmarks, private-by-default, original/archive preservation, overview routes');
  console.log('INFO Adventure Runner default map assignments:',JSON.stringify(result.staticMapAssignments));

  const projection=await dm.evaluate(()=>{
   const prev=db.maps,copy=structuredClone(prev),oldPage=page;
   const defs=[
    mapTopDownChristmasTreePreset,mapTopDownGiftPileMazePreset,mapTopDownTinselBellPreset,
    mapTopDownFrozenBerryPreset,mapTopDownThreeGlassDoorsPreset,mapTopDownStarlightRootShrinePreset
   ];
   const results=[];
   try{
    db.maps=copy;copy.scenes=defs.map(f=>f());
    for(const scene of copy.scenes){
     copy.active=scene.id;copy.viewMode='dm';
     const privatePacket=livePlayerSnapshot();const privateListed=mapPlayerScenes().some(m=>m.id===scene.id);
     scene.playerShared=true;
     const secret={id:'secret',kind:'npc',name:'SYNTHETIC SECRET NPC',x:20,y:25,showToPlayers:false};
     const hero={id:'test-hero',kind:'pc',name:'SYNTHETIC HERO',x:19,y:25};
     scene.tokens=[secret,hero];
     const packet=livePlayerSnapshot();results.push({id:scene.id,privateListed,privatePacketScene:privatePacket.scene,packet});
     scene.playerShared=false;scene.tokens=[];
    }
   }finally{db.maps=prev;}
   return results;
  });
  for(let i=0;i<projection.length;i++){
   const item=projection[i],packet=item.packet;
   assert.equal(item.privateListed,false);
   assert.equal(item.privatePacketScene,null);
   assert.equal(packet.scene.image,'assets/maps/'+definitions[i][2]);
   assert.equal(packet.scene.cols,40);assert.equal(packet.scene.rows,60);
   assert(!JSON.stringify(packet).includes('SYNTHETIC SECRET NPC'),'DM secret leaked for '+item.id);
   assert(packet.scene.tokens.some(t=>t.name==='SYNTHETIC HERO'));
  }
  assert.equal(await dm.evaluate(()=>JSON.stringify(db)),baseline,'player projection mutated campaign');
  const tv=await context.newPage();tv.on('pageerror',e=>errors.push('TV: '+e.message));
  await tv.goto(BASE+'player-display.html',{waitUntil:'domcontentloaded'});
  for(const item of projection){
   await tv.evaluate(p=>playerRender(p),item.packet);
   assert.equal(await tv.locator('#live-board .art img').last().getAttribute('src'),item.packet.scene.image);
   assert.equal(await tv.locator('#live-board .fog div').count(),2400);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS six map player snapshots, DM secrets hidden, 40x60 TV fog, no live campaign mutation');
  await context.close();
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
