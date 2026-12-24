/* Read-only music archive regression: disposable browser data, no Spotify requests. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try {
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:850}});
   const external=[],errors=[];
   await context.route('**/*',route=>{
    if(new URL(route.request().url()).origin===new URL(base).origin)return route.continue();
    external.push(route.request().url());return route.abort();
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   const music=()=>page.evaluate(()=>goto('music'));
   const snapshot=()=>page.evaluate(()=>({db:JSON.stringify(db),saved:localStorage.getItem('shattered-hive-v1')}));
   const names=()=>page.locator('#musicCards h3').allTextContents();
   const scope=page.locator('#musicScope');
   const launch=page.locator('#sh-sound-launch');
   const panel=page.locator('#sh-sound-studio');
   const shortcuts=()=>panel.locator('#sh-sound-spotify-links a').allTextContents();
   const starter=await page.evaluate(()=>MUSIC_STARTER.map(c=>c.name));
   const caper=await page.evaluate(()=>CHRISTMAS_PREP_MUSIC.map(c=>c.name));
   await music();
   const initial=await snapshot();
   assert.equal(await scope.inputValue(),'active');
   assert.deepEqual(await names(),caper);
   await scope.selectOption('archived');
   assert.deepEqual(await names(),starter);
   await page.locator('#musicSearch').fill('Mycora');
   assert.deepEqual(await names(),['Mycora — Finale']);
   await page.locator('#musicSearch').fill('');
   await page.getByLabel('Filter cue type').selectOption('Location');
   assert.deepEqual(await names(),starter.filter(n=>/Dewdrop|Cloverwood|Old Root Tunnel/.test(n)));
   await launch.click();
   assert.deepEqual(await shortcuts(),caper,'Sound Studio ignores archive view and category/search filters');
   await panel.getByRole('button',{name:'Close',exact:true}).click();
   assert.deepEqual(await snapshot(),initial,'reading, filtering and opening Sound Studio never changes campaign data');
   // Synthetic changes in memory only. A legacy ID repurposed for a real active target,
   // an unlinked custom cue, an archived-only target, and a name shared with an active record.
   await page.evaluate(()=>{
    const old=db.music.find(c=>c.id==='m1');
    Object.assign(old,{name:'Custom Hearthhollow tune',target:'Hearthhollow',category:'Location',track:'my authorized playlist'});
    db.music.find(c=>c.id==='m2').url='https://open.spotify.com/playlist/QAexample';
    db.music.push(
      {id:'qa-custom-active',name:'Custom active playlist',category:'General',target:'',track:'my playlist'},
      {id:'qa-custom-archived',name:'Custom archive cue',category:'NPC',target:'  QUEEN AURELIA  ',track:'my playlist'},
      {id:'qa-custom-unmatched',name:'Custom future location',category:'Location',target:'Unknown future village',track:'my playlist'},
      {id:'qa-custom-shared',name:'Custom reused location',category:'Location',target:'Cloverwood',track:'my playlist'}
    );
    db.locations.push({id:'qa-current-shared',name:'Cloverwood'});
   });
   await scope.selectOption('active');
   const synthetic=await snapshot();
   const active=await names();
   assert.ok(active.includes('Custom Hearthhollow tune'));
   assert.ok(active.includes('Custom active playlist'));
   assert.ok(active.includes('Custom future location'));
   assert.ok(active.includes('Custom reused location'));
   assert.ok(!active.includes('Custom archive cue'));
   assert.ok(!active.includes('The Silent Symphony — Investigation'),'legacy cue with customized URL stays archived, not deleted');
   assert.ok(caper.every(n=>active.includes(n)));
   assert.deepEqual(await page.evaluate(()=>musicFindTarget('NPC','Queen Aurelia').map(c=>c.name)),[]);
   assert.deepEqual(await page.evaluate(()=>musicFindTarget('Location','Hearthhollow').map(c=>c.name)),['Custom Hearthhollow tune']);
   await scope.selectOption('archived');
   const archived=await names();
   assert.ok(archived.includes('Custom archive cue'));
   assert.ok(archived.includes('The Silent Symphony — Investigation'));
   assert.ok(!archived.includes('Custom Hearthhollow tune'));
   const editedLink=page.locator('#musicCards .card').filter({hasText:'The Silent Symphony — Investigation'}).locator('a');
   assert.equal(await editedLink.getAttribute('href'),'https://open.spotify.com/playlist/QAexample');
   await launch.click();
   assert.deepEqual(await shortcuts(),active);
   await panel.getByRole('button',{name:'Close',exact:true}).click();
   assert.deepEqual(await snapshot(),synthetic,'archive filters and shortcut reads preserve edited records and all campaign storage');
   await page.evaluate(()=>goto('command'));
   await music();
   assert.equal(await scope.inputValue(),'active');
   await page.reload({waitUntil:'domcontentloaded'});
   await music();
   assert.deepEqual(await names(),caper,'fresh navigation defaults to canonical active cues');
   await scope.selectOption('archived');
   assert.deepEqual(await names(),starter,'all original starter records remain recoverable after reload');
   assert.ok(!external.some(u=>u.includes('spotify')),'no Spotify requests were made');
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: active and archived views, 11 intact starter cues, 3 Caper cues, custom/repurposed records, linked cues, read-only storage, Spotify isolation and reload');
   await context.close();
  }
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
