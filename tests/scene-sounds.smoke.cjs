/* Isolated scene sound integration tests — synthetic heroes, actual built-in effects, no external audio. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
const heroes=['Vismund Cygnus','David','Snoop Bugg','Dr. Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
const soloFirst=['underground-cavern','mushroom-market','night-garden','crackling-hearth','winter-wind','flowing-creek'];
const sceneFirst=['crackling-hearth','winter-wind','winter-wind','winter-wind','night-garden','winter-wind','underground-cavern','underground-cavern','crackling-hearth','night-garden'];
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
   await context.addInitScript(()=>{
     const Native=window.AudioContext;
     window.sceneAudioProbe={sources:[],decodes:0};
     window.AudioContext=class extends Native{
       createBufferSource(){const node=super.createBufferSource();sceneAudioProbe.sources.push(node);return node;}
       async decodeAudioData(...args){const result=await super.decodeAudioData(...args);sceneAudioProbe.decodes++;return result;}
     };
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   // Prepared synthetic roster, no live account or save.
   await page.evaluate(names=>{
     db.pcs=names.map((name,i)=>({id:'qa-hero-'+i,name,status:'Active',level:1,species:'Bug Hero',class:'Fighter'}));
     adventureReadMode=true;goto('runner');
   },heroes);
   const controls=page.locator('[data-sh-scene-sound]');
   const panel=page.locator('#sh-sound-studio');
   const snapshot=()=>page.evaluate(()=>({db:JSON.stringify(db),saved:localStorage.getItem('shattered-hive-v1')}));
   const count=()=>controls.locator('[data-scene-sound-count]').textContent();
   const sourceCount=()=>page.evaluate(()=>sceneAudioProbe.sources.length);
   async function ready(){await controls.locator('[data-scene-recommendations] [data-scene-clip]').first().waitFor();}
   async function selectIntro(i){await page.evaluate(i=>christmasIntroGo(christmasIntroDescriptors()[i].id),i);await ready();}
   async function selectScene(i){await page.evaluate(i=>adventureRunnerGo(i),i);await ready();}
   async function waitCount(n){await page.waitForFunction(n=>document.querySelector('[data-scene-sound-count]')?.textContent===n+(n===1?' active sound':' active sounds'),n);}
   await ready();
   for(let i=0;i<6;i++){
     await selectIntro(i);
     assert.match(await controls.locator('h4').innerText(),new RegExp(heroes[i].replace('.','\\.')));
     assert.equal(await controls.locator('[data-scene-recommendations] [data-scene-file]').first().getAttribute('data-scene-file'),soloFirst[i]+'.mp3');
     assert.ok(await controls.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'no horizontal overflow');
   }
   await selectIntro(6);
   assert.match(await controls.locator('h4').innerText(),/The Six Heroes Gather/);
   assert.equal(await sourceCount(),0,'navigation and cue rendering never play audio');
   const gatheringBefore=await snapshot();
   await controls.getByRole('button',{name:'Play Starfall Gathering Bell',exact:true}).click();
   await waitCount(1);
   assert.equal(await page.evaluate(()=>sceneAudioProbe.sources.at(-1).loop),false);
   await controls.getByRole('button',{name:'Play Crackling hearth',exact:true}).click();
   await waitCount(2);
   assert.equal(await page.evaluate(()=>sceneAudioProbe.sources.at(-1).loop),true);
   assert.deepEqual(await snapshot(),gatheringBefore,'one-shot and looping effects do not save campaign data');
   // Command Center reflects actual Runner selection, shares one mixer and active voices.
   await page.evaluate(()=>goto('command'));await ready();
   assert.match(await controls.locator('h4').innerText(),/The Six Heroes Gather/);
   assert.equal(await count(),'2 active sounds');
   await controls.getByRole('button',{name:'Stop Starfall Gathering Bell',exact:true}).click();
   await waitCount(1);
   await controls.getByRole('button',{name:'Open full Sound Studio'}).click();
   await panel.waitFor({state:'visible'});
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'1 active sound');
   await panel.getByRole('slider',{name:'Ambience volume'}).fill('37');
   await panel.getByRole('button',{name:'Close',exact:true}).click();
   assert.equal(await count(),'1 active sound');
   await controls.getByRole('button',{name:'Stop all native sounds'}).click();
   await waitCount(0);
   await page.evaluate(()=>goto('runner'));
   for(let i=0;i<10;i++){
     await selectScene(i);
     assert.equal(await controls.getAttribute('data-sh-scene-sound'),'caper:'+i);
     assert.equal(await controls.locator('[data-scene-recommendations] [data-scene-file]').first().getAttribute('data-scene-file'),sceneFirst[i]+'.mp3');
     assert.ok(await controls.locator('[data-scene-recommendations] [data-scene-clip]').count()>=3);
   }
   assert.equal(await count(),'0 active sounds');
   assert.equal(await sourceCount(),2,'navigating ten scenes does not trigger sounds');
   await selectScene(6);
   await controls.getByText('Combat & spell effects (optional)').click();
   const combatBefore=await snapshot();
   await controls.getByRole('button',{name:'Play Underground cavern',exact:true}).click();await waitCount(1);
   await controls.getByRole('button',{name:'Play Sword strike',exact:true}).click();await waitCount(2);
   await controls.getByRole('button',{name:'Stop Sword strike',exact:true}).click();await waitCount(1);
   await controls.getByRole('button',{name:'Play Spell cast',exact:true}).click();await waitCount(2);
   await controls.getByRole('button',{name:'Stop all native sounds'}).click();await waitCount(0);
   assert.deepEqual(await snapshot(),combatBefore,'combat sounds do not change combat or campaign records');
   // A slow click from a previous scene must not start after navigation.
   await selectScene(3);
   let release;
   const hold=new Promise(resolve=>release=resolve);
   await page.route('**/assets/sounds/frozen-berry-roll.mp3',async route=>{await hold;await route.continue();});
   const beforeSources=await sourceCount(), beforeDecodes=await page.evaluate(()=>sceneAudioProbe.decodes);
   await controls.getByRole('button',{name:'Play Frozen berry roll',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('[data-scene-file="frozen-berry-roll.mp3"] [data-scene-voices]')?.textContent==='Loading…');
   await selectScene(4);
   release();
   await page.waitForFunction(n=>sceneAudioProbe.decodes>n,beforeDecodes);
   assert.equal(await sourceCount(),beforeSources,'late asset must not play in another scene');
   assert.equal(await count(),'0 active sounds');
   // Failed file is visible inline and remains silent.
   await page.route('**/assets/sounds/secret-mechanism.mp3',r=>r.fulfill({status:404,body:''}));
   await controls.getByRole('button',{name:'Play Secret mechanism',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('[data-scene-sound-status]')?.textContent.includes('Playback unavailable'));
   assert.equal(await count(),'0 active sounds');
   assert.ok(!external.some(u=>u.includes('spotify')));
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: six solos, gathering bell, 10 scenes, Command Center shared mixer, combat/spell overlap, no autoplay, late cancellation, missing asset, campaign isolation');
   await context.close();
  }
  const context=await browser.newContext();
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  const page=await context.newPage();
  await page.route('**/assets/sounds/catalog.json',r=>r.fulfill({status:503,body:''}));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>goto('runner'));
  const controls=page.locator('[data-sh-scene-sound]');
  await controls.getByRole('button',{name:'Retry sound catalog'}).waitFor();
  await page.unroute('**/assets/sounds/catalog.json');
  await controls.getByRole('button',{name:'Retry sound catalog'}).click();
  await controls.getByRole('button',{name:'Play Crackling hearth',exact:true}).waitFor();
  console.log('PASS missing catalog recovery: inline retry restores scene controls without starting audio');
  await context.close();
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
