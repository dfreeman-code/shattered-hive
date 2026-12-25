/* Browser-only test; silence fixture, disposable profiles, all external requests blocked. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BASE_URL||'http://127.0.0.1:8765/';
function silentWav(){
  const rate=8000, n=rate*3, b=Buffer.alloc(44+n*2);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(rate,24); b.writeUInt32LE(rate*2,28); b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(n*2,40);
  return b; // Deliberately silent PCM, not music or sound effects.
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try {
  for(const width of [1440,390]){
   const context=await browser.newContext({viewport:{width,height:850}});
   const errors=[], external=[];
   await context.route('**/*',route=>{
     if(new URL(route.request().url()).origin===new URL(base).origin)return route.continue();
     external.push(route.request().url()); return route.abort();
   });
   await context.addInitScript(()=>{
     const Native=window.AudioContext;
     window.audioProbe={sources:[],gains:[]};
     // Observe actual Web Audio nodes, while using a silent PCM fixture.
     window.AudioContext=class extends Native {
       createGain(){const node=super.createGain();audioProbe.gains.push(node);return node;}
       createBufferSource(){const node=super.createBufferSource();audioProbe.sources.push(node);return node;}
     };
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:/Adventure Runner/}).first().click();
   const snapshot=()=>page.evaluate(()=>JSON.stringify(db));
   const saved=()=>page.evaluate(()=>localStorage.getItem('shattered-hive-v1'));
   const before=await snapshot(), beforeSaved=await saved();
   const launch=page.locator('#sh-sound-launch'), panel=page.locator('#sh-sound-studio');
   await launch.click();
   await panel.waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>audioProbe.sources.length),0);
   assert.ok(await panel.evaluate(e=>e.getBoundingClientRect().width<=innerWidth));
   const status=panel.locator('#sh-sound-status');
   const form=panel.locator('#sh-sound-import');
   assert.equal(await form.isVisible(),false,'Audio import starts collapsed; mixer stays primary');
   await panel.getByText('Add audio files',{exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-storage').textContent.includes('library loaded'));
   async function add(name,channel,buffer=silentWav()){
     // Reloading defaults the optional importer to closed; open it through the user-visible summary.
     if(!(await form.isVisible()))await panel.getByText('Add audio files',{exact:true}).click();
     await form.locator('[name=audioFiles]').setInputFiles({name,mimeType:'audio/wav',buffer});
     await form.locator('[name=category]').selectOption(channel);
     await form.locator('[name=permission]').fill('Synthetic silent QA fixture');
     await form.locator('[name=authorized]').check();
     await form.getByRole('button',{name:'Add to soundboard'}).click();
     await page.waitForFunction(()=>!document.querySelector('#sh-sound-import button').disabled);
   }
   await form.locator('[name=audioFiles]').setInputFiles({name:'unconfirmed.wav',mimeType:'audio/wav',buffer:silentWav()});
   await form.locator('[name=permission]').fill('Synthetic');
   await form.getByRole('button',{name:'Add to soundboard'}).click();
   assert.equal(await panel.locator('#sh-sound-clips [data-clip]').count(),0,'authorization required');
   await add('quiet-ambience.wav','ambience');
   await add('quiet-effect.wav','effects');
   await add('quiet-music.wav','music');
   assert.equal(await panel.locator('#sh-sound-clips [data-clip]').count(),3);
   await add('broken.wav','effects',Buffer.from('not audio'));
   assert.match(await status.innerText(),/Not added: broken.wav/);
   assert.equal(await panel.locator('#sh-sound-clips [data-clip]').count(),3);
   assert.equal(await panel.getByRole('checkbox',{name:'Loop quiet-ambience.wav'}).isChecked(),true);
   assert.equal(await panel.getByRole('checkbox',{name:'Loop quiet-effect.wav'}).isChecked(),false);
   await panel.getByRole('button',{name:'Play quiet-ambience.wav'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
   await panel.getByRole('button',{name:'Play quiet-music.wav'}).click();
   await panel.getByRole('button',{name:'Play quiet-effect.wav'}).click();
   await panel.getByRole('button',{name:'Play quiet-effect.wav'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='4 active sounds');
   assert.deepEqual(await page.evaluate(()=>audioProbe.sources.map(s=>s.loop)),[true,true,false,false]);
   await panel.getByRole('slider',{name:'Effects volume'}).fill('23');
   const gains=await page.evaluate(()=>audioProbe.gains.map(g=>g.gain.value));
   assert.ok(Math.abs(gains[0]-.4)<.001&&Math.abs(gains[1]-.5)<.001&&Math.abs(gains[2]-.23)<.001);
   await panel.getByRole('button',{name:'Stop quiet-effect.wav'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='2 active sounds');
   await panel.getByRole('button',{name:'Close',exact:true}).click();
   assert.equal(await panel.isVisible(),false);
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'2 active sounds');
   assert.equal(await snapshot(),before,'opening and using the soundboard cannot alter campaign data');
   assert.equal(await saved(),beforeSaved,'soundboard cannot write campaign storage');
   await page.getByRole('button',{name:/Session Command Center/}).first().click();
   await launch.click();
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'2 active sounds');
   await panel.getByRole('button',{name:'Stop all native sounds'}).click();
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   await panel.getByRole('button',{name:'Play quiet-ambience.wav'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
   await panel.getByRole('button',{name:'Remove quiet-ambience.wav'}).click();
   await page.waitForFunction(()=>document.querySelectorAll('#sh-sound-clips [data-clip]').length===2);
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   const custom=panel.locator('#sh-sound-clips');
   const effect=custom.locator('li').filter({hasText:'quiet-effect.wav'});
   await effect.getByText('Edit name / channel').click();
   await effect.getByLabel('Sound name').fill('My renamed effect');
   await effect.getByLabel('Channel').selectOption('ambience');
   await effect.getByRole('button',{name:'Save sound details'}).click();
   await custom.getByRole('button',{name:'Play My renamed effect'}).waitFor();
   await custom.getByRole('button',{name:'Favorite My renamed effect'}).click();
   await page.waitForFunction(()=>document.querySelector('[aria-label="Favorite My renamed effect"]').getAttribute('aria-pressed')==='true');
   await custom.getByRole('checkbox',{name:'Loop My renamed effect'}).click();
   await page.waitForFunction(()=>{const x=document.querySelector('[aria-label="Loop My renamed effect"]');return x.checked&&!x.disabled;});
   await panel.locator('#sh-sound-custom-favorites').check();
   assert.equal(await custom.locator('li').count(),1);
   await panel.locator('#sh-sound-custom-favorites').uncheck();
   const links=await panel.locator('#sh-sound-spotify-links a').evaluateAll(nodes=>nodes.map(a=>({href:a.href,target:a.target,rel:a.rel})));
   assert.ok(links.length>0);
   assert.ok(links.every(l=>new URL(l.href).hostname==='open.spotify.com'&&l.target==='_blank'&&l.rel.includes('noopener')));
   assert.ok(!external.some(u=>u.includes('spotify')),'no Spotify auto requests');
   // Built-in catalog is fetched on demand; no audio plays automatically.
   const library=panel.locator('#sh-sound-library');
   await page.waitForFunction(()=>document.querySelectorAll('#sh-sound-library [data-clip]').length===51);
   await panel.locator('#sh-sound-library-category').selectOption('christmas');
   assert.equal(await library.locator('[data-clip]').count(),7);
   await panel.locator('#sh-sound-library-search').fill('gathering bell');
   assert.equal(await library.locator('[data-clip]').count(),1);
   assert.equal(await library.getByRole('checkbox',{name:'Loop Starfall Gathering Bell'}).isChecked(),false);
   await library.getByRole('button',{name:'Play Starfall Gathering Bell'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
   assert.equal(await page.evaluate(()=>audioProbe.sources.at(-1).loop),false);
   await library.getByRole('button',{name:'Favorite Starfall Gathering Bell'}).click();
   await library.getByRole('checkbox',{name:'Loop Starfall Gathering Bell'}).check();
   await panel.locator('#sh-sound-library-favorites').check();
   assert.equal(await library.locator('li').count(),1);
   await panel.locator('#sh-sound-library-favorites').uncheck();
   await panel.getByRole('button',{name:'Stop all native sounds'}).click();
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   await panel.locator('#sh-sound-library-search').fill('starlight');
   assert.equal(await library.locator('[data-clip]').count(),1);
   await panel.locator('#sh-sound-library-search').fill('');
   await library.getByRole('button',{name:'Play Distant sleigh bells'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
   await panel.getByRole('button',{name:'Stop all native sounds'}).click();
   await panel.locator('#sh-sound-library-category').selectOption('environment');
   assert.equal(await library.locator('[data-clip]').count(),10);
   await library.getByRole('button',{name:'Play Forest floor'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
   assert.equal(await page.evaluate(()=>audioProbe.sources.at(-1).loop),true);
   await panel.locator('#sh-sound-library-category').selectOption('combat');
   await library.getByRole('button',{name:'Play Sword strike'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='2 active sounds');
   await panel.getByRole('button',{name:'Stop all native sounds'}).click();
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   // Stop-all during an in-flight asset fetch must not allow delayed playback.
   let releaseFetch;
   const hold=new Promise(resolve=>releaseFetch=resolve);
   await page.route('**/assets/sounds/shield-block.mp3',async route=>{await hold;await route.continue();});
   await library.getByRole('button',{name:'Play Shield block'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-library').textContent.includes('Loading…'));
   await panel.getByRole('button',{name:'Stop all native sounds'}).click();
   releaseFetch();
   await page.waitForFunction(()=>!document.querySelector('#sh-sound-library').textContent.includes('Loading…'));
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   // Missing asset must fail gracefully.
   await page.route('**/assets/sounds/arrow-flight.mp3',route=>route.fulfill({status:404,body:''}));
   await library.getByRole('button',{name:'Play Arrow flight'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-status').textContent.includes('Playback unavailable'));
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   console.log('PASS '+width+'px: 51 built-in catalog entries, search/filter, MP3 decoding, loop and overlap, cancelled pending playback and missing asset handling');
   await panel.getByRole('button',{name:'Close',exact:true}).click();
   await page.reload({waitUntil:'domcontentloaded'});
   const reloadBefore=await snapshot(), reloadSaved=await saved();
   await launch.click();
   await page.waitForFunction(()=>document.querySelectorAll('#sh-sound-clips [data-clip]').length===2);
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   assert.equal(await page.evaluate(()=>audioProbe.sources.length),0,'restoration never starts audio');
   assert.equal(await panel.getByRole('slider',{name:'Effects volume'}).inputValue(),'23');
   assert.equal(await custom.getByRole('checkbox',{name:'Loop My renamed effect'}).isChecked(),true);
   assert.equal(await custom.getByRole('button',{name:'Favorite My renamed effect'}).getAttribute('aria-pressed'),'true');
   assert.match(await custom.locator('li').filter({hasText:'My renamed effect'}).innerText(),/Ambience.*Synthetic silent QA fixture.*Saved on device/);
   await page.waitForFunction(()=>document.querySelectorAll('#sh-sound-library [data-clip]').length===51);
   assert.equal(await library.getByRole('button',{name:'Favorite Starfall Gathering Bell'}).getAttribute('aria-pressed'),'true');
   assert.equal(await library.getByRole('checkbox',{name:'Loop Starfall Gathering Bell'}).isChecked(),true);
   await custom.getByRole('button',{name:'Play My renamed effect'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
   assert.equal(await page.evaluate(()=>audioProbe.sources.at(-1).loop),true);
   await panel.getByRole('button',{name:'Stop all native sounds'}).click();
   assert.equal(await snapshot(),reloadBefore,'persisted audio cannot alter campaign data');
   assert.equal(await saved(),reloadSaved,'persisted audio cannot alter campaign storage');
   // Failure to write or delete a saved record must retain the prior record.
   await page.evaluate(()=>{
     const native=IDBDatabase.prototype.transaction;
     IDBDatabase.prototype.transaction=function(store,mode,...rest){
       if(this.name==='shattered-hive-sound-studio-v1'&&mode==='readwrite')throw new Error('Synthetic quota failure');
       return native.call(this,store,mode,...rest);
     };
   });
   await custom.getByRole('button',{name:'Remove My renamed effect'}).click();
   await page.waitForFunction(()=>document.querySelector('#sh-sound-status').textContent.includes('Could not remove'));
   assert.equal(await custom.locator('li').count(),2);
   await add('session-only.wav','effects');
   assert.match(await status.innerText(),/session-only/);
   assert.match(await custom.locator('li').filter({hasText:'session-only.wav'}).innerText(),/Session only/);
   await page.reload({waitUntil:'domcontentloaded'});
   await launch.click();
   await page.waitForFunction(()=>document.querySelectorAll('#sh-sound-clips [data-clip]').length===2);
   assert.equal(await custom.getByRole('button',{name:'Play My renamed effect'}).count(),1);
   assert.equal(await custom.getByRole('button',{name:'Play session-only.wav'}).count(),0);
   assert.equal(await panel.locator('#sh-sound-count').textContent(),'0 active sounds');
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: persistent audio and metadata, favorites, mixer, no autoplay, deletion, write failure fallback and campaign isolation');
   console.log('PASS '+width+'px: native playback, loops, overlap, independent gain, stop/remove, permissions, invalid file, external links, command/runner and campaign isolation');
   await context.close();
  }
  const blocked=await browser.newContext();
  await blocked.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await blocked.addInitScript(()=>{
    const native=IDBFactory.prototype.open;
    IDBFactory.prototype.open=function(name,...args){
      if(name==='shattered-hive-sound-studio-v1')throw new Error('Synthetic blocked storage');
      return native.call(this,name,...args);
    };
  });
  const page=await blocked.newPage();
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#sh-sound-launch').click();
  await page.waitForFunction(()=>document.querySelector('#sh-sound-storage').textContent.includes('storage unavailable'));
  const form=page.locator('#sh-sound-import');
  await page.locator('#sh-sound-studio').getByText('Add audio files',{exact:true}).click();
  await form.locator('[name=audioFiles]').setInputFiles({name:'fallback.wav',mimeType:'audio/wav',buffer:silentWav()});
  await form.locator('[name=permission]').fill('Synthetic');
  await form.locator('[name=authorized]').check();
  await form.getByRole('button',{name:'Add to soundboard'}).click();
  await page.waitForFunction(()=>document.querySelector('#sh-sound-clips').textContent.includes('Session only'));
  await page.getByRole('button',{name:'Play fallback.wav'}).click();
  await page.waitForFunction(()=>document.querySelector('#sh-sound-count').textContent==='1 active sound');
  await page.getByRole('button',{name:'Stop all native sounds'}).click();
  console.log('PASS blocked IndexedDB: session-only import and playback remain available');
  await blocked.close();
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
