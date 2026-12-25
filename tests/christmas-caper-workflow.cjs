const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');
async function ready(url){
 for(let i=0;i<50;i++){
  try{await new Promise((resolve,reject)=>http.get(url,res=>{res.resume();res.statusCode===200?resolve():reject(new Error(String(res.statusCode))) }).on('error',reject));return;}
  catch{await new Promise(r=>setTimeout(r,200));}
 }
 throw Error('Local server failed');
}

async function guardedClick(p,locator){
 await locator.click();
 const modal=p.locator('.ar-transition-dialog');
 if(await modal.count()){
  await p.locator('#ar-transition-decisions').check();
  if(await p.locator('#ar-transition-combat').count())await p.locator('#ar-transition-combat').check();
  await p.getByRole('button',{name:'Confirm next scene'}).click();
 }
}

(async()=>{
 const server=spawn('python3',['-m','http.server','8767','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  await ready('http://127.0.0.1:8767/index.html');
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:900}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await page.goto('http://127.0.0.1:8767/index.html');
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const initial=await read();
  assert.equal(initial.campaign.session,0);
  assert.equal(initial.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(initial.quests.find(x=>x.id==='vesper-adventure-1').status,'Available');
  assert.ok(initial.decisions.every(x=>x.status==='Not decided'));
  assert.equal(initial.christmasEncounterPrepVersion,1,'Christmas prep should initialize safely');
  assert.equal(initial.encounters.filter(x=>x.id.startsWith('caper-encounter-')).length,4);
  assert.equal(initial.music.filter(x=>x.id.startsWith('caper-music-')).length,3);
  // A complete six-PC party is preserved without requiring access to real user characters.
  await page.evaluate(()=>{
    const key='shattered-hive-v1',data=JSON.parse(localStorage.getItem(key));
    data.pcs=Array.from({length:6},(_,i)=>({id:'test-hero-'+i,name:'Test Hero '+(i+1),class:'Fighter',species:'Beetlekin',level:1,status:'Active'}));
    localStorage.setItem(key,JSON.stringify(data));
  });
  await page.reload();
  const sixBefore=(await read()).pcs.map(p=>({...p}));
  await page.getByRole('button',{name:/Adventure Runner/}).click();
  assert.match(await page.locator('#app').innerText(),/Party:\s*6 character records/);
  await guardedClick(page,page.getByRole('button',{name:'Open Hero Introductions'}));
  assert.match(await page.locator('#app').innerText(),/Six heroes, six beginnings/);
  assert.equal(await page.locator('.ar-scene').count(),7,'six solo scenes plus gathering');
  assert.match(await page.locator('#app').innerText(),/Test Hero 1/);
  for(let i=0;i<6;i++){
    await guardedClick(page,page.locator('.ar-scene').nth(i));
    const text=await page.locator('#ar-readAloud').inputValue();
    assert.match(text,new RegExp('Test Hero '+(i+1)));
    assert.notEqual(text,'','Each hero must have individualized opening narration');
    assert.equal(await page.locator('.ar-field textarea').count(),9);
  }
  await guardedClick(page,page.locator('.ar-scene').first());
  await page.locator('#ar-readAloud').fill('Custom introduction for Test Hero 1');
  await guardedClick(page,page.locator('.ar-scene').nth(1));
  await guardedClick(page,page.locator('.ar-scene').first());
  assert.equal(await page.locator('#ar-readAloud').inputValue(),'Custom introduction for Test Hero 1');
  await page.getByRole('button',{name:'Tabletop View'}).click();
  assert.match(await page.locator('.ar-reading-text').first().innerText(),/Custom introduction/);
  await guardedClick(page,page.locator('.ar-scene').last());
  assert.match(await page.locator('.ar-reading-text').first().innerText(),/BEAT 1 — HEARTHHOLLOW AT STARFALL EVE|six separate trails converge/i);
  await guardedClick(page,page.getByRole('button',{name:'Continue to original Scene 1'}).first());
  assert.equal(await page.locator('.ar-scene').count(),10,'Original 10-scene structure must remain');
  await page.reload();
  await page.getByRole('button',{name:/Adventure Runner/}).click();
  await guardedClick(page,page.getByRole('button',{name:'Open Hero Introductions'}));
  await guardedClick(page,page.locator('.ar-scene').first());
  assert.equal(await page.locator('#ar-readAloud').inputValue(),'Custom introduction for Test Hero 1');
  assert.deepEqual((await read()).pcs,sixBefore,'Prologue preparation must not change PCs');
  assert.equal((await read()).sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.ok((await read()).decisions.every(x=>x.status==='Not decided'));
  await guardedClick(page,page.getByRole('button',{name:'Continue to original Scene 1'}).first());

  await guardedClick(page,page.locator('.ar-scene').nth(3));
  assert.match(await page.locator('#app').innerText(),/Frozen Berry Crossing/);
  await guardedClick(page,page.locator('.ar-scene').nth(6));
  assert.match(await page.locator('#app').innerText(),/Hollowroot Guardian/);
  await page.getByRole('button',{name:'Open Encounter Library'}).click();
  assert.match(await page.locator('#app').innerText(),/Hungry Snow-Tuft Mites/);
  await page.getByRole('button',{name:/Adventure Runner/}).click();
  await page.getByRole('button',{name:'Open Music Cues'}).click();
  assert.match(await page.locator('#app').innerText(),/Session 1: The Great Christmas Caper/);
  await page.getByRole('button',{name:/Combat Tracker/}).first().click();
  assert.equal(await page.locator('#combatPcSelect option').count(),7);
  assert.match(await page.locator('#combatPresetSelect').innerText(),/Snow-Tuft Mite/);
  assert.match(await page.locator('#combatPresetSelect').innerText(),/Hollowroot Guardian/);
  assert.deepEqual((await read()).pcs,sixBefore,'No test party member may be altered by prep UI');
  await page.getByRole('button',{name:/Adventure Runner/}).click();


  await page.getByRole('button',{name:/Adventure Runner/}).click();
  assert.match(await page.locator('#app').innerText(),/PRE-CAMPAIGN DRAFT/);
  assert.equal(await page.locator('.ar-scene').count(),10);
  assert.equal(await page.locator('.ar-field textarea').count(),9);
  for(let i=0;i<10;i++){
   await guardedClick(page,page.locator('.ar-scene').nth(i));
   assert.equal(await page.locator('.ar-scene[aria-current="step"]').count(),1);
   assert.equal(await page.locator('.ar-field textarea').count(),9);
  }
  await guardedClick(page,page.locator('.ar-scene').first());
  await page.locator('#ar-readAloud').fill('TEST ONLY: Snow falls on Hearthhollow.');
  await page.locator('#ar-dmNotes').fill('TEST ONLY: This must never count as a played scene.');
  await page.getByRole('button',{name:'Save scene draft'}).click();
  assert.equal((await read()).adventureScriptDraft.scenes['a1-scene-01'].readAloud,'TEST ONLY: Snow falls on Hearthhollow.');
  await page.reload();
  await page.getByRole('button',{name:/Adventure Runner/}).click();
  assert.equal(await page.locator('#ar-readAloud').inputValue(),'TEST ONLY: Snow falls on Hearthhollow.');

  const sample=await page.evaluate(()=>{
   return {adventureId:'vesper-adventure-1',version:1,scenes:ADVENTURE_ONE_SCENES.map((title,index)=>{
    const s={id:adventureSceneId(index),title};
    ADVENTURE_FIELDS.forEach(field=>s[field]='TEST ONLY scene '+(index+1)+' '+field);
    return s;
   })};
  });
  await page.locator('#ar-import').setInputFiles({name:'approved-test-script.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
  await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('shattered-hive-v1')||'{}').adventureScriptDraft?.scenes||{}).length===10,null,{timeout:10000});
  let state=await read();
  assert.equal(Object.keys(state.adventureScriptDraft.scenes).length,10);
  assert.equal(state.adventureScriptDraft.scenes['a1-scene-10'].rewards,'TEST ONLY scene 10 rewards');
  await guardedClick(page,page.locator('.ar-scene').last());
  assert.equal(await page.locator('#ar-rewards').inputValue(),'TEST ONLY scene 10 rewards');
  // Rejected import must leave existing draft unchanged.
  const before=JSON.stringify(state.adventureScriptDraft);
  const malformed=structuredClone(sample);malformed.scenes[0].title='Wrong Scene';
  await page.locator('#ar-import').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(malformed))});
  assert.equal(JSON.stringify((await read()).adventureScriptDraft),before);
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export script JSON'}).click()]);
  const exported=JSON.parse(require('node:fs').readFileSync(await download.path(),'utf8'));
  assert.equal(exported.scenes.length,10);
  assert.equal(exported.scenes[9].rewards,'TEST ONLY scene 10 rewards');

  await page.locator('#nav button').filter({hasText:'Session Command Center'}).click();
  assert.match(await page.locator('#app').innerText(),/Session Command Center/);
  assert.match(await page.locator('#app').innerText(),/Session 1 — The Great Christmas Caper/);
  await page.locator('#cc-notes').fill('TEST ONLY: prep notebook');
  await page.locator('#cc-notes').blur();
  assert.equal((await read()).sessionCommandNotes,'TEST ONLY: prep notebook');
  await page.reload();
  await page.locator('#nav button').filter({hasText:'Session Command Center'}).click();
  assert.equal(await page.locator('#cc-notes').inputValue(),'TEST ONLY: prep notebook');
  await page.getByRole('button',{name:'Player-safe board'}).click();
  assert.equal(await page.locator('#cc-player-board').count(),1);
  assert.ok(!(await page.locator('#cc-player-board').innerText()).includes('TEST ONLY: prep notebook'));
  assert.ok(!(await page.locator('#cc-player-board').innerText()).includes('The Hollow King'));
  await page.getByRole('button',{name:'Close player board'}).click();
  assert.equal(await page.locator('#cc-player-board').count(),0);

  await page.getByRole('button',{name:'Open Battle Map'}).click();
  assert.match(await page.locator('#app').innerText(),/Map|Battle/i);
  await page.getByRole('group',{name:'DM session shortcuts'}).getByRole('button',{name:'Session Command Center',exact:true}).click();
  await page.getByRole('button',{name:'Full Combat Tracker'}).click();
  assert.ok((await page.locator('#app').innerText()).length>100);
  // Build Workshop: isolated six synthetic Bug Hero submissions, never live PCs.
  const review=await browser.newContext({viewport:{width:1280,height:820}});
  const wp=await review.newPage();
  wp.on('dialog',d=>{void d.accept().catch(()=>{});});
  await wp.goto('http://127.0.0.1:8767/index.html');
  const inputPowers=['Magic spells','Sneaking and climbing','Super strength','Archery and exploring','Protecting friends','Super strength'];
  const extras=['','','A Martial Warlock','','',''];
  const expected=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
  await wp.evaluate(({inputPowers,extras})=>{
   const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
   data.pcs=Array.from({length:6},(_,i)=>({id:'workshop-'+i,name:'Workshop Hero '+i,level:1,class:'Unassigned',background:'',species:'Spiderkin',status:'Active',
    notes:'Player-chosen notes must remain intact',bugHero:{power:inputPowers[i],extra:extras[i],dream:'My own dream',fear:'My own fear'}}));
   localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  },{inputPowers,extras});
  await wp.reload();
  await wp.evaluate(()=>goto('sheet'));
  for(let i=0;i<6;i++){
   await wp.locator('.card.section select').first().selectOption('workshop-'+i);
   const workshop=wp.locator('#hero-build-workshop');
   assert.ok(await workshop.count(),'Workshop appears for all six hero archetypes');
   await workshop.locator('summary').click();
   assert.match(await workshop.innerText(),new RegExp('Recommended class\\s*'+expected[i]));
   assert.match(await workshop.innerText(),/My own fear/);
   assert.match(await workshop.innerText(),/My own dream/);
   if(i===0){
    const before=JSON.parse(await wp.evaluate(()=>localStorage.getItem('shattered-hive-v1')));
    assert.equal(before.pcs[0].class,'Unassigned','Review alone cannot assign class');
    await workshop.getByRole('button',{name:/Apply approved class and background/}).click();
    const updated=JSON.parse(await wp.evaluate(()=>localStorage.getItem('shattered-hive-v1')));
    assert.equal(updated.pcs[0].class,'Wizard');
    assert.equal(updated.pcs[0].background,'Sage');
    assert.equal(updated.pcs[0].notes,'Player-chosen notes must remain intact');
    assert.equal(updated.campaign.session,0);
    assert.ok(updated.decisions.every(d=>d.status==='Not decided'));
   }
  }
  await review.close();

  // Wizard workshop runs against disposable fictional PCs only; never the real cloud account.
  const wizardContext=await browser.newContext({viewport:{width:1280,height:800}});
  const wiz=await wizardContext.newPage();
  wiz.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await wiz.goto('http://127.0.0.1:8767/index.html');
  await wiz.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    data.pcs=[
      {id:'test-wizard',name:'Test Silk Scholar',class:'Unassigned',background:'',level:1,species:'Spiderkin',status:'Active',
       hp:'',ac:'',maxHp:'',notes:'Never overwrite my original player notes',bugHero:{power:'Magic spells',gear:'Magic staff',dream:'Learn forgotten spells',fear:'Lady spiders'}},
      {id:'test-custom',name:'Custom Spell Scholar',class:'Wizard',background:'Sage',level:1,species:'Spiderkin',status:'Active',
       hp:9,ac:15,maxHp:9,notes:'An existing build',bugHero:{power:'Magic spells',gear:'Staff'}}];
    localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  });
  await wiz.reload();
  await wiz.evaluate(()=>goto('sheet'));
  await wiz.locator('.card.section select').first().selectOption('test-wizard');
  const summary=wiz.locator('#hero-build-workshop summary');
  await summary.click();
  assert.match(await wiz.locator('#hero-build-workshop').innerText(),/The Forbidden Thread/);
  assert.match(await wiz.locator('#hero-build-workshop').innerText(),/INT 17/);
  const getWizardState=()=>wiz.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  let w=await getWizardState();
  assert.equal(w.pcs[0].class,'Unassigned','Preview cannot apply a class automatically');
  assert.ok(!w.christmasPrologueDraft?.scenes?.['hero:test-wizard'],'Preview cannot automatically write prologue');
  await wiz.getByRole('button',{name:'Apply approved level-1 Wizard sheet'}).click();
  w=await getWizardState();
  assert.equal(w.pcs[0].class,'Wizard');
  assert.equal(w.pcs[0].background,'Sage');
  assert.equal(w.pcs[0].hp,8);
  assert.equal(w.pcs[0].ac,12);
  assert.equal(w.pcs[0].notes,'Never overwrite my original player notes');
  assert.deepEqual(w.sheets['test-wizard'].scores,{STR:8,DEX:14,CON:14,INT:17,WIS:12,CHA:10});
  assert.deepEqual(w.sheets['test-wizard'].saves,['INT','WIS']);
  assert.equal(w.sheets['test-wizard'].spellSlots['1'],2);
  assert.equal(w.sheets['test-wizard'].spellAbility,'INT');
  assert.match(w.sheets['test-wizard'].spellPrepared,/Find Familiar/);
  assert.match(w.sheets['test-wizard'].spellPrepared,/Magic Initiate/);
  assert.equal(w.sheets['test-wizard'].maxHp,8);
  assert.equal(w.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.ok(w.decisions.every(x=>x.status==='Not decided'));
  await wiz.locator('#hero-build-workshop summary').click();
  await wiz.getByRole('button',{name:'Save suggested solo introduction draft'}).click();
  w=await getWizardState();
  assert.match(w.christmasPrologueDraft.scenes['hero:test-wizard'].readAloud,/frozen roots/);
  assert.match(w.christmasPrologueDraft.scenes['hero:test-wizard'].dmNotes,/Learn forgotten spells/);
  assert.ok(!w.adventureScriptDraft?.scenes?.['a1-scene-01']?.readAloud?.includes('frozen roots'),
   'Original ten-scene script must not be replaced by the prologue');
  await wiz.reload();
  await wiz.evaluate(()=>goto('sheet'));
  await wiz.locator('.card.section select').first().selectOption('test-custom');
  await wiz.locator('#hero-build-workshop summary').click();
  assert.equal(await wiz.getByRole('button',{name:'Apply approved level-1 Wizard sheet'}).isDisabled(),true,
   'Existing player-created sheet must be protected from overwrite');
  w=await getWizardState();
  assert.equal(w.pcs[1].hp,9);
  assert.equal(w.pcs[1].notes,'An existing build');
  await wizardContext.close();


  // Rogue workshop uses disposable, local-only David fixtures (including an already customized David record); no production saves touched.
  const rogueContext=await browser.newContext({viewport:{width:1280,height:800}});
  const roguePage=await rogueContext.newPage();
  roguePage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await roguePage.goto('http://127.0.0.1:8767/index.html');
  await roguePage.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=[
     {id:'test-rogue',name:'David',class:'Unassigned',background:'',level:1,species:'Mantisborn',status:'Active',hp:'',maxHp:'',ac:'',
       notes:'Original player history remains exactly as written',bugHero:{power:'Sneaking and climbing',gear:'Spear',dream:'Taste caramel popcorn',fear:'Deep Water',extra:'Strange Yellow markings'}},
     {id:'test-rogue-existing',name:'David',class:'Rogue',background:'Wayfarer',level:1,species:'Mantisborn',status:'Active',hp:12,maxHp:12,ac:15,
       notes:'Keep my existing numbers',bugHero:{power:'Sneaking and climbing',gear:'Spear'}}
    ];
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await roguePage.reload();
  await roguePage.evaluate(()=>goto('sheet'));
  await roguePage.locator('.card.section select').first().selectOption('test-rogue');
  await roguePage.locator('#hero-build-workshop summary').click();
  assert.match(await roguePage.locator('#hero-build-workshop').innerText(),/The Caramel Trail/);
  assert.match(await roguePage.locator('#hero-build-workshop').innerText(),/DEX 17/);
  const rogueState=()=>roguePage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  let rs=await rogueState();
  assert.equal(rs.pcs[0].class,'Unassigned','Preview must not assign class');
  assert.ok(!rs.christmasPrologueDraft?.scenes?.['hero:test-rogue'],'Preview must not store decisions');
  await roguePage.getByRole('button',{name:'Apply approved level-1 Rogue sheet'}).click();
  rs=await rogueState();
  assert.equal(rs.pcs[0].class,'Rogue');
  assert.equal(rs.pcs[0].background,'Wayfarer');
  assert.equal(rs.pcs[0].hp,10);
  assert.equal(rs.pcs[0].ac,14);
  assert.equal(rs.pcs[0].notes,'Original player history remains exactly as written');
  assert.deepEqual(rs.sheets['test-rogue'].scores,{STR:12,DEX:17,CON:14,INT:10,WIS:13,CHA:8});
  assert.deepEqual(rs.sheets['test-rogue'].saves,['DEX','INT']);
  assert.deepEqual(rs.sheets['test-rogue'].expertise,['Stealth','Investigation']);
  assert.match(rs.sheets['test-rogue'].features,/not a Finesse weapon/);
  assert.equal(rs.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(rs.campaign.session,0);
  assert.ok(rs.decisions.every(x=>x.status==='Not decided'));
  await roguePage.locator('#hero-build-workshop summary').click();
  await roguePage.getByRole('button',{name:'Save suggested solo introduction draft'}).click();
  rs=await rogueState();
  assert.match(rs.christmasPrologueDraft.scenes['hero:test-rogue'].readAloud,/caramel popcorn/);
  assert.match(rs.christmasPrologueDraft.scenes['hero:test-rogue'].dmNotes,/Strange Yellow markings|yellow markings/i);
  await roguePage.reload();
  await roguePage.evaluate(()=>goto('sheet'));
  await roguePage.locator('.card.section select').first().selectOption('test-rogue-existing');
  await roguePage.locator('#hero-build-workshop summary').click();
  assert.equal(await roguePage.getByRole('button',{name:'Apply approved level-1 Rogue sheet'}).isDisabled(),true);
  rs=await rogueState();
  assert.equal(rs.pcs[1].hp,12);
  assert.equal(rs.pcs[1].ac,15);
  assert.equal(rs.pcs[1].notes,'Keep my existing numbers');
  await rogueContext.close();


  // Warlock review uses disposable browser-local Snoop Bugg fixtures; one starts blank and one has protected existing data.
  const warlockContext=await browser.newContext({viewport:{width:1280,height:800}});
  const warlockPage=await warlockContext.newPage();
  warlockPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await warlockPage.goto('http://127.0.0.1:8767/index.html');
  await warlockPage.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    data.pcs=[
      {id:'warlock-test',name:'Snoop Bugg',class:'Unassigned',background:'',level:1,species:'Spiderkin',status:'Active',
       hp:'',maxHp:'',ac:'',notes:'Never change my submitted history',bugHero:{power:'Super strength',gear:'Two little daggers',extra:'A Martial Warlock',
        dream:'To be my patron favorite',fear:'Being afraid',trait:'Mischievous'}},
      {id:'warlock-existing',name:'Snoop Bugg',class:'Warlock',background:'Charlatan',level:1,species:'Spiderkin',status:'Active',
       hp:11,maxHp:11,ac:16,notes:'My original equipment stays',bugHero:{power:'Super strength',extra:'A Martial Warlock'}}
    ];
    localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  });
  await warlockPage.reload();
  await warlockPage.evaluate(()=>goto('sheet'));
  await warlockPage.locator('.card.section select').first().selectOption('warlock-test');
  await warlockPage.locator('#hero-build-workshop summary').click();
  assert.match(await warlockPage.locator('#hero-build-workshop').innerText(),/The Patron’s Favorite/);
  assert.match(await warlockPage.locator('#hero-build-workshop').innerText(),/CHA 17/);
  assert.match(await warlockPage.locator('#hero-build-workshop').innerText(),/30 GP/);
  const warlockState=()=>warlockPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  let ws=await warlockState();
  assert.equal(ws.pcs[0].class,'Unassigned','Opening build view must not assign class');
  assert.ok(!ws.christmasPrologueDraft?.scenes?.['hero:warlock-test'],'Preview must not store a patron agreement');
  await warlockPage.getByRole('button',{name:'Apply approved level-1 Warlock sheet'}).click();
  ws=await warlockState();
  assert.equal(ws.pcs[0].class,'Warlock');
  assert.equal(ws.pcs[0].background,'Charlatan');
  assert.equal(ws.pcs[0].hp,10);
  assert.equal(ws.pcs[0].ac,13);
  assert.equal(ws.pcs[0].notes,'Never change my submitted history');
  assert.deepEqual(ws.sheets['warlock-test'].scores,{STR:10,DEX:14,CON:14,INT:8,WIS:12,CHA:17});
  assert.deepEqual(ws.sheets['warlock-test'].saves,['WIS','CHA']);
  assert.equal(ws.sheets['warlock-test'].spellSlots['1'],1);
  assert.equal(ws.sheets['warlock-test'].spellAbility,'CHA');
  assert.match(ws.sheets['warlock-test'].features,/Pact of the Blade/);
  assert.match(ws.sheets['warlock-test'].inventory,/30 GP/);
  assert.match(ws.sheets['warlock-test'].features,/Spiderkin \(approved campaign homebrew\)/);
  assert.match(ws.sheets['warlock-test'].proficiencies,/Does not automatically grant shield training/);
  assert.equal(ws.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(ws.campaign.session,0);
  assert.ok(ws.decisions.every(x=>x.status==='Not decided'));
  await warlockPage.locator('#hero-build-workshop summary').click();
  await warlockPage.getByRole('button',{name:'Save suggested solo introduction draft'}).click();
  ws=await warlockState();
  assert.match(ws.christmasPrologueDraft.scenes['hero:warlock-test'].readAloud,/voice arrives/);
  assert.match(ws.christmasPrologueDraft.scenes['hero:warlock-test'].dmNotes,/patron/);
  assert.deepEqual(ws.pcs[0].bugHero.extra,'A Martial Warlock');
  await warlockPage.reload();
  await warlockPage.evaluate(()=>goto('sheet'));
  await warlockPage.locator('.card.section select').first().selectOption('warlock-existing');
  await warlockPage.locator('#hero-build-workshop summary').click();
  assert.equal(await warlockPage.getByRole('button',{name:'Apply approved level-1 Warlock sheet'}).isDisabled(),true);
  ws=await warlockState();
  assert.equal(ws.pcs[1].hp,11);
  assert.equal(ws.pcs[1].ac,16);
  assert.equal(ws.pcs[1].notes,'My original equipment stays');
  await warlockContext.close();


  // Ranger preview uses disposable local-only Dr. Newton Sparknic fixtures, including a protected customized record.
  const rangerContext=await browser.newContext({viewport:{width:1280,height:800}});
  const rangerPage=await rangerContext.newPage();
  rangerPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await rangerPage.goto('http://127.0.0.1:8767/index.html');
  await rangerPage.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    data.pcs=[
      {id:'ranger-test',name:'Dr.Newton Sparknic',class:'Unassigned',background:'',level:1,species:'Firefly Folk',status:'Active',hp:'',maxHp:'',ac:'',
        notes:'Original family inventor story must remain',bugHero:{power:'Archery and exploring',gear:'Tools and gadgets',fear:'Spiders',
        dream:'Greatest inventor and tamer',trait:'Curious',extra:'Pet Scarlet Dwarf Dragonfly, Photuris Mysticalampas Firefly'}},
      {id:'ranger-custom',name:'Dr.Newton Sparknic',class:'Ranger',background:'Guide',level:1,species:'Firefly Folk',status:'Active',hp:13,maxHp:13,ac:16,
        notes:'Hand-selected armor',bugHero:{power:'Archery and exploring',gear:'Tools and gadgets'}}
    ];
    localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  });
  await rangerPage.reload();
  await rangerPage.evaluate(()=>goto('sheet'));
  await rangerPage.locator('.card.section select').first().selectOption('ranger-test');
  await rangerPage.locator('#hero-build-workshop summary').click();
  assert.match(await rangerPage.locator('#hero-build-workshop').innerText(),/Sixfold Silver Thread/);
  assert.match(await rangerPage.locator('#hero-build-workshop').innerText(),/Hunter’s Mark/);
  assert.match(await rangerPage.locator('#hero-build-workshop').innerText(),/AC 15/);
  assert.match(await rangerPage.locator('#hero-build-workshop').innerText(),/10 GP/);
  const rangerState=()=>rangerPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  let rangerBefore=await rangerState();
  assert.equal(rangerBefore.pcs[0].class,'Unassigned');
  assert.ok(!rangerBefore.christmasPrologueDraft?.scenes?.['hero:ranger-test']);
  await rangerPage.getByRole('button',{name:'Apply approved level-1 Ranger sheet'}).click();
  let rangerAfter=await rangerState();
  assert.equal(rangerAfter.pcs[0].class,'Ranger');
  assert.equal(rangerAfter.pcs[0].background,'Guide');
  assert.equal(rangerAfter.pcs[0].hp,12);
  assert.equal(rangerAfter.pcs[0].ac,15);
  assert.equal(rangerAfter.pcs[0].notes,'Original family inventor story must remain');
  assert.deepEqual(rangerAfter.sheets['ranger-test'].scores,{STR:8,DEX:17,CON:14,INT:12,WIS:14,CHA:10});
  assert.deepEqual(rangerAfter.sheets['ranger-test'].saves,['STR','DEX']);
  assert.equal(rangerAfter.sheets['ranger-test'].spellAbility,'WIS');
  assert.equal(rangerAfter.sheets['ranger-test'].spellSlots['1'],2);
  assert.match(rangerAfter.sheets['ranger-test'].spellPrepared,/Hunter’s Mark always prepared/);
  assert.match(rangerAfter.sheets['ranger-test'].features,/story companions only/);
  assert.match(rangerAfter.sheets['ranger-test'].features,/Weapon Mastery/);
  assert.match(rangerAfter.sheets['ranger-test'].inventory,/Studded Leather Armor/);
  assert.match(rangerAfter.sheets['ranger-test'].inventory,/40 Arrows, two Quivers, and 10 GP/);
  assert.equal(rangerAfter.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(rangerAfter.campaign.session,0);
  assert.ok(rangerAfter.decisions.every(d=>d.status==='Not decided'));
  await rangerPage.locator('#hero-build-workshop summary').click();
  await rangerPage.getByRole('button',{name:'Save suggested solo introduction draft'}).click();
  rangerAfter=await rangerState();
  assert.match(rangerAfter.christmasPrologueDraft.scenes['hero:ranger-test'].readAloud,/scarlet dragonfly/);
  assert.match(rangerAfter.christmasPrologueDraft.scenes['hero:ranger-test'].dmNotes,/fear of spiders/);
  assert.equal(rangerAfter.pcs[0].bugHero.extra,'Pet Scarlet Dwarf Dragonfly, Photuris Mysticalampas Firefly');
  await rangerPage.reload();
  await rangerPage.evaluate(()=>goto('sheet'));
  await rangerPage.locator('.card.section select').first().selectOption('ranger-custom');
  await rangerPage.locator('#hero-build-workshop summary').click();
  assert.equal(await rangerPage.getByRole('button',{name:'Apply approved level-1 Ranger sheet'}).isDisabled(),true,
    'Customized Ranger must not be overwritten');
  rangerAfter=await rangerState();
  assert.equal(rangerAfter.pcs[1].hp,13);
  assert.equal(rangerAfter.pcs[1].ac,16);
  assert.equal(rangerAfter.pcs[1].notes,'Hand-selected armor');
  await rangerContext.close();


  // Paladin checks use two disposable browser-local Mister Potts records; one has existing custom values that must be protected.
  const paladinContext=await browser.newContext({viewport:{width:1280,height:800}});
  const paladinPage=await paladinContext.newPage();
  paladinPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await paladinPage.goto('http://127.0.0.1:8767/index.html');
  await paladinPage.evaluate(()=>{
   const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
   d.pcs=[
    {id:'test-paladin',name:'Mister Potts',class:'Unassigned',background:'',level:1,species:'Beetlekin',status:'Active',
     hp:'',maxHp:'',ac:'',notes:'Keep the original player story intact',
     bugHero:{power:'Protecting friends',gear:'Sword and shield',trait:'Brave',fear:'Dry Grass',dream:'Guard all insects',extra:'Orange mohawk'}},
    {id:'custom-paladin',name:'Mister Potts',class:'Paladin',background:'Guard',level:1,species:'Beetlekin',status:'Active',
     hp:14,maxHp:14,ac:16,notes:'Manual build must remain',bugHero:{power:'Protecting friends',gear:'Sword and shield'}}
   ];
   localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await paladinPage.reload();
  await paladinPage.evaluate(()=>goto('sheet'));
  await paladinPage.locator('.card.section select').first().selectOption('test-paladin');
  await paladinPage.locator('#hero-build-workshop summary').click();
  assert.match(await paladinPage.locator('#hero-build-workshop').innerText(),/Guardian and the Dry Grass/);
  assert.match(await paladinPage.locator('#hero-build-workshop').innerText(),/WIS 13/);
  assert.match(await paladinPage.locator('#hero-build-workshop').innerText(),/21 GP/);
  const paladinState=()=>paladinPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  let ps=await paladinState();
  assert.equal(ps.pcs[0].class,'Unassigned');
  assert.ok(!ps.christmasPrologueDraft?.scenes?.['hero:test-paladin']);
  await paladinPage.getByRole('button',{name:'Apply approved level-1 Paladin sheet'}).click();
  ps=await paladinState();
  assert.equal(ps.pcs[0].class,'Paladin');
  assert.equal(ps.pcs[0].background,'Guard');
  assert.equal(ps.pcs[0].hp,11);
  assert.equal(ps.pcs[0].ac,18);
  assert.equal(ps.pcs[0].notes,'Keep the original player story intact');
  assert.deepEqual(ps.sheets['test-paladin'].scores,{STR:17,DEX:8,CON:13,INT:10,WIS:13,CHA:14});
  assert.deepEqual(ps.sheets['test-paladin'].saves,['WIS','CHA']);
  assert.equal(ps.sheets['test-paladin'].spellSlots['1'],2);
  assert.equal(ps.sheets['test-paladin'].spellAbility,'CHA');
  assert.equal(ps.sheets['test-paladin'].initiativeBonus,2);
  assert.match(ps.sheets['test-paladin'].features,/Lay on Hands/);
  assert.match(ps.sheets['test-paladin'].features,/Sacred Oath|oath/i);
  assert.match(ps.sheets['test-paladin'].features,/do not stack/);
  assert.match(ps.sheets['test-paladin'].inventory,/21 GP/);
  assert.match(ps.sheets['test-paladin'].inventory,/Red Ant Sword uses ordinary longsword mechanics/);
  assert.match(ps.sheets['test-paladin'].features,/Beetlekin \(approved campaign homebrew\)/);
  assert.equal(ps.campaign.session,0);
  assert.equal(ps.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.ok(ps.decisions.every(d=>d.status==='Not decided'));
  await paladinPage.locator('#hero-build-workshop summary').click();
  await paladinPage.getByRole('button',{name:'Save suggested solo introduction draft'}).click();
  ps=await paladinState();
  assert.match(ps.christmasPrologueDraft.scenes['hero:test-paladin'].readAloud,/dry grass/);
  assert.match(ps.christmasPrologueDraft.scenes['hero:test-paladin'].dmNotes,/orange mohawk/);
  assert.equal(ps.pcs[0].bugHero.dream,'Guard all insects');
  await paladinPage.reload();
  await paladinPage.evaluate(()=>goto('sheet'));
  await paladinPage.locator('.card.section select').first().selectOption('custom-paladin');
  await paladinPage.locator('#hero-build-workshop summary').click();
  assert.equal(await paladinPage.getByRole('button',{name:'Apply approved level-1 Paladin sheet'}).isDisabled(),true);
  ps=await paladinState();
  assert.equal(ps.pcs[1].hp,14);
  assert.equal(ps.pcs[1].ac,16);
  assert.equal(ps.pcs[1].notes,'Manual build must remain');
  await paladinContext.close();


  // Fighter final-hero workshop: disposable browser-only Jawshua Red Hawk fixtures, including one customized record; no cloud campaign access.
  const fighterContext=await browser.newContext({viewport:{width:1280,height:800}});
  const fighterPage=await fighterContext.newPage();
  fighterPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await fighterPage.goto('http://127.0.0.1:8767/index.html');
  await fighterPage.evaluate(()=>{
   const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
   d.pcs=[
    {id:'test-fighter',name:'Jawshua Red Hawk',class:'Unassigned',background:'',level:1,species:'Antfolk',status:'Active',
     hp:'',maxHp:'',ac:'',notes:'Do not overwrite the original family character notes',
     bugHero:{power:'Super strength',gear:'Sword and shield',trait:'Funny',fear:'Water',dream:'Wish I were taller',
      extra:'Trap Jaw Ant, natural scent defenses',outfit:'Armor, great sword and platform shoes'}},
    {id:'test-fighter-custom',name:'Jawshua Red Hawk',class:'Fighter',background:'Soldier',level:1,species:'Antfolk',status:'Active',
     hp:15,maxHp:15,ac:18,notes:'My manually chosen armor stays',
     bugHero:{power:'Super strength',gear:'Greatsword'}}
   ];
   localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await fighterPage.reload();
  await fighterPage.evaluate(()=>goto('sheet'));
  await fighterPage.locator('.card.section select').first().selectOption('test-fighter');
  await fighterPage.locator('#hero-build-workshop summary').click();
  assert.match(await fighterPage.locator('#hero-build-workshop').innerText(),/Crossing of Little Giants/);
  assert.match(await fighterPage.locator('#hero-build-workshop').innerText(),/CON 15/);
  assert.match(await fighterPage.locator('#hero-build-workshop').innerText(),/18 GP/);
  const fighterState=()=>fighterPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  let fs=await fighterState();
  assert.equal(fs.pcs[0].class,'Unassigned','Preview cannot automatically change the class');
  assert.ok(!fs.christmasPrologueDraft?.scenes?.['hero:test-fighter'],'Preview cannot choose a story outcome');
  await fighterPage.getByRole('button',{name:'Apply approved level-1 Fighter sheet'}).click();
  fs=await fighterState();
  assert.equal(fs.pcs[0].class,'Fighter');
  assert.equal(fs.pcs[0].background,'Soldier');
  assert.equal(fs.pcs[0].hp,12);
  assert.equal(fs.pcs[0].ac,17);
  assert.equal(fs.pcs[0].notes,'Do not overwrite the original family character notes');
  assert.deepEqual(fs.sheets['test-fighter'].scores,{STR:17,DEX:13,CON:15,INT:8,WIS:12,CHA:10});
  assert.deepEqual(fs.sheets['test-fighter'].saves,['STR','CON']);
  assert.equal(fs.sheets['test-fighter'].spellAbility,'');
  assert.match(fs.sheets['test-fighter'].features,/Second Wind/);
  assert.match(fs.sheets['test-fighter'].features,/Savage Attacker/);
  assert.match(fs.sheets['test-fighter'].inventory,/18 GP/);
  assert.match(fs.sheets['test-fighter'].features,/Antfolk \(approved campaign homebrew\)/);
  assert.match(fs.sheets['test-fighter'].attacks,/Greatsword: \+5 to hit, 2d6\+3/);
  assert.match(fs.sheets['test-fighter'].features,/no automatic extra|NO automatic extra/i);
  assert.equal(fs.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(fs.campaign.session,0);
  assert.ok(fs.decisions.every(x=>x.status==='Not decided'));
  await fighterPage.locator('#hero-build-workshop summary').click();
  await fighterPage.getByRole('button',{name:'Save suggested solo introduction draft'}).click();
  fs=await fighterState();
  assert.match(fs.christmasPrologueDraft.scenes['hero:test-fighter'].readAloud,/platform shoes/);
  assert.match(fs.christmasPrologueDraft.scenes['hero:test-fighter'].dmNotes,/water/);
  assert.equal(fs.pcs[0].bugHero.dream,'Wish I were taller');
  await fighterPage.reload();
  await fighterPage.evaluate(()=>goto('sheet'));
  await fighterPage.locator('.card.section select').first().selectOption('test-fighter-custom');
  await fighterPage.locator('#hero-build-workshop summary').click();
  assert.equal(await fighterPage.getByRole('button',{name:'Apply approved level-1 Fighter sheet'}).isDisabled(),true);
  fs=await fighterState();
  assert.equal(fs.pcs[1].hp,15);
  assert.equal(fs.pcs[1].ac,18);
  assert.equal(fs.pcs[1].notes,'My manually chosen armor stays');
  await fighterContext.close();


  // Six-hero review and gathering: isolated browser; no cloud account or real family data.
  const readinessContext=await browser.newContext({viewport:{width:1280,height:800}});
  const prepPage=await readinessContext.newPage();
  prepPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await prepPage.goto('http://127.0.0.1:8767/index.html');
  await prepPage.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    const powers=['Magic spells','Sneaking and climbing','Super strength','Archery and exploring','Protecting friends','Super strength'];
    const species=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
    const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
    data.pcs=Array.from({length:6},(_,i)=>({
      id:'party-review-'+i,name:'Review Hero '+(i+1),class:classes[i],background:'',level:1,species:species[i],status:'Active',
      notes:'Original notes '+i,bugHero:{power:powers[i],extra:i===2?'A Martial Warlock':'',dream:'Unique dream '+i,fear:'Unique fear '+i}
    }));
    data.christmasPrologueDraft={scenes:{}};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  });
  await prepPage.reload();
  await prepPage.evaluate(()=>goto('sheet'));
  await prepPage.locator('details[data-gameplay-disclosure="sheet-review"] > summary').click();
  assert.equal(await prepPage.locator('.hero-ready-card').count(),6,'All six PC reviews appear');
  assert.match(await prepPage.locator('#hero-party-readiness').innerText(),/0\/6 reviewed/);
  const prepState=()=>prepPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const prepBefore=await prepState();
  await prepPage.locator('.hero-ready-card').first().locator('summary').click();
  await prepPage.locator('.hero-ready-card').first().locator('input[type=checkbox]').first().check();
  let prepAfter=await prepState();
  assert.equal(prepAfter.heroReadiness['party-review-0'].build,true);
  assert.equal(prepAfter.heroReadiness['party-review-0'].scene,undefined);
  assert.deepEqual(prepAfter.pcs,prepBefore.pcs,'Review status must not change any character');
  assert.equal(prepAfter.campaign.session,0,'Review status cannot start campaign');
  assert.ok(prepAfter.decisions.every(x=>x.status==='Not decided'),'Review status cannot decide story');
  await prepPage.reload();
  await prepPage.evaluate(()=>goto('sheet'));
  await prepPage.locator('details[data-gameplay-disclosure="sheet-review"] > summary').click();
  await prepPage.locator('.hero-ready-card').first().locator('summary').click();
  assert.equal(await prepPage.locator('.hero-ready-card').first().locator('input[type=checkbox]').first().isChecked(),true,
    'Review acknowledgment should survive reload');
  await prepPage.evaluate(()=>goto('runner'));
  await guardedClick(prepPage,prepPage.getByRole('button',{name:'Open Hero Introductions'}));
  await guardedClick(prepPage,prepPage.locator('.ar-scene').last());
  const gatherButton=prepPage.getByRole('button',{name:'Prepare personalized gathering draft'});
  assert.equal(await gatherButton.isEnabled(),true);
  await gatherButton.click();
  prepAfter=await prepState();
  assert.match(prepAfter.christmasPrologueDraft.scenes.gathering.readAloud,/BEAT 2 — SIX ENTRANCES|six small figures/);
  assert.match(prepAfter.christmasPrologueDraft.scenes.gathering.dmNotes,/Review Hero 1/);
  assert.match(prepAfter.christmasPrologueDraft.scenes.gathering.dmNotes,/Review Hero 6/);
  assert.match(prepAfter.christmasPrologueDraft.scenes.gathering.dmNotes,/Unique dream 3/);
  assert.equal(prepAfter.campaign.session,0);
  assert.ok(prepAfter.decisions.every(x=>x.status==='Not decided'));
  assert.equal(await prepPage.getByRole('button',{name:'Prepare personalized gathering draft'}).isDisabled(),true,
    'Saved gathering must not be overwritten');
  await prepPage.reload();
  await prepPage.evaluate(()=>goto('runner'));
  await guardedClick(prepPage,prepPage.getByRole('button',{name:'Open Hero Introductions'}));
  await guardedClick(prepPage,prepPage.locator('.ar-scene').last());
  assert.match(await prepPage.locator('#ar-readAloud').inputValue(),/BEAT 2 — SIX ENTRANCES|six small figures/);
  await guardedClick(prepPage,prepPage.getByRole('button',{name:'Continue to original Scene 1'}).first());
  assert.equal(await prepPage.locator('.ar-scene').count(),10);
  prepAfter=await prepState();
  assert.equal(prepAfter.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.deepEqual(prepAfter.pcs,prepBefore.pcs);
  await readinessContext.close();

  // Phase 2: complete six-hero gathering is a non-mutating template until the DM explicitly saves.
  const gatheringContext=await browser.newContext({viewport:{width:1280,height:800}});
  const gatheringPage=await gatheringContext.newPage();
  gatheringPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await gatheringPage.goto('http://127.0.0.1:8767/index.html');
  await gatheringPage.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    const names=['Vismund Cygnus','David','Snoop Bugg','Dr.Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
    const species=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
    const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
    d.pcs=names.map((name,i)=>({id:'gather-hero-'+i,name,class:classes[i],level:1,species:species[i],
      status:'Active',hp:12,maxHp:12,ac:15,notes:'Do not change character '+i,bugHero:{dream:'Personal dream '+i,fear:'Private fear '+i}}));
    d.christmasPrologueDraft={scenes:Object.fromEntries(names.map((name,i)=>[
      'hero:gather-hero-'+i,{
        readAloud:i===0?'Protected Vismund solo draft':'Protected intro '+i,
        clues:'PRIVATE UNIQUE SAVED CLUE '+i+' for '+name,
        choices:'OPTIONAL UNRESOLVED CHOICE '+i+' — the player may decline the clue'
      }
    ]))};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await gatheringPage.reload();
  const gatheringState=()=>gatheringPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const gatheringBefore=await gatheringState();
  await gatheringPage.evaluate(()=>goto('runner'));
  await guardedClick(gatheringPage,gatheringPage.getByRole('button',{name:'Open Hero Introductions'}));
  await guardedClick(gatheringPage,gatheringPage.locator('.ar-scene').last());
  const gathered=await gatheringPage.locator('#ar-readAloud').inputValue();
  assert.match(gathered,/BEAT 1 — HEARTHHOLLOW AT STARFALL EVE/);
  assert.match(gathered,/BEAT 2 — SIX ENTRANCES/);
  assert.match(gathered,/BEAT 3 — MAYOR MARIBEL WELCOMES YOU/);
  assert.match(gathered,/BEAT 4 — OPEN INVITATION/);
  assert.match(gathered,/TRANSITION/);
  let guidance=await gatheringPage.locator('#ar-dmNotes').inputValue();
  for(const name of ['Vismund Cygnus','David','Snoop Bugg','Dr.Newton Sparknic','Mister Potts','Jawshua Red Hawk'])
    assert.ok(guidance.includes(name),'DM entrance cue for '+name);
  assert.match(await gatheringPage.locator('#ar-npcDialogue').inputValue(),/MAYOR MARIBEL/);
  assert.match(await gatheringPage.locator('#ar-checks').inputValue(),/FAILED CHECK/);
  assert.match(await gatheringPage.locator('#ar-choices').inputValue(),/IF NO ONE HELPS/);
  assert.match(await gatheringPage.locator('#ar-clues').inputValue(),/PRIVATE, OPTIONAL/);

  const continuityPanel=gatheringPage.locator('.ar-gathering-continuity');
  assert.equal(await continuityPanel.count(),1,'DM-only continuity panel should appear on gathering page');
  assert.match(await continuityPanel.locator('summary').innerText(),/6\/6 solo introductions saved/);
  await continuityPanel.locator('summary').click();
  assert.equal(await continuityPanel.locator('.ar-gathering-solo').count(),6,'All six saved scripts must be listed');
  for(let i=0;i<6;i++){
    assert.match(await continuityPanel.innerText(),new RegExp('PRIVATE UNIQUE SAVED CLUE '+i));
    assert.match(guidance,new RegExp('PRIVATE UNIQUE SAVED CLUE '+i));
    assert.match(guidance,new RegExp('OPTIONAL UNRESOLVED CHOICE '+i));
    assert.doesNotMatch(gathered,new RegExp('PRIVATE UNIQUE SAVED CLUE '+i),
      'Private clue must not appear in spoken narration');
  }

  assert.match(await gatheringPage.locator('#ar-music').inputValue(),/CUE C/);
  const gatheringPreview=await gatheringState();
  assert.deepEqual(gatheringPreview,gatheringBefore,'Viewing proposed gathering must not save anything');
  await gatheringPage.getByRole('button',{name:'Prepare personalized gathering draft'}).click();
  const gatheringSaved=await gatheringState();
  assert.match(gatheringSaved.christmasPrologueDraft.scenes.gathering.readAloud,/BEAT 4 — OPEN INVITATION/);
  assert.equal(await gatheringPage.getByRole('button',{name:'Prepare personalized gathering draft'}).isDisabled(),true);
  assert.match(gatheringSaved.christmasPrologueDraft.scenes.gathering.dmNotes,/PRIVATE UNIQUE SAVED CLUE 5/);
  assert.deepEqual(gatheringSaved.pcs,gatheringBefore.pcs);
  assert.deepEqual(gatheringSaved.sheets,gatheringBefore.sheets);
  assert.deepEqual(gatheringSaved.christmasPrologueDraft.scenes['hero:gather-hero-0'],
    gatheringBefore.christmasPrologueDraft.scenes['hero:gather-hero-0']);
  assert.deepEqual(gatheringSaved.adventureScriptDraft,gatheringBefore.adventureScriptDraft);
  assert.deepEqual(gatheringSaved.decisions,gatheringBefore.decisions);
  assert.equal(gatheringSaved.campaign.session,gatheringBefore.campaign.session);
  await gatheringPage.reload();
  await gatheringPage.evaluate(()=>goto('runner'));
  await guardedClick(gatheringPage,gatheringPage.getByRole('button',{name:'Open Hero Introductions'}));
  await guardedClick(gatheringPage,gatheringPage.locator('.ar-scene').last());
  assert.match(await gatheringPage.locator('#ar-readAloud').inputValue(),/BEAT 4 — OPEN INVITATION/);
  const comparison=gatheringPage.locator('.ar-final-script-preview');
  assert.equal(await comparison.count(),1,'Saved gathering has read-only final comparison');
  await comparison.locator('summary').click();
  assert.match(await comparison.innerText(),/BEAT 3 — MAYOR MARIBEL WELCOMES YOU/);
  await guardedClick(gatheringPage,gatheringPage.getByRole('button',{name:'Continue to original Scene 1'}).first());
  assert.equal(await gatheringPage.locator('.ar-scene').count(),10);
  const gatheringAfter=await gatheringState();
  assert.deepEqual(gatheringAfter.pcs,gatheringBefore.pcs);
  assert.equal(gatheringAfter.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.ok(gatheringAfter.decisions.every(x=>x.status==='Not decided'));
  await gatheringContext.close();

  // Finalized six-hero DM scripts are view-only fallback templates.
  // Existing saved introduction drafts, PC sheets, story decisions and original 10 scenes stay unchanged.
  const solosContext=await browser.newContext({viewport:{width:1280,height:800}});
  const solosPage=await solosContext.newPage();
  solosPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await solosPage.goto('http://127.0.0.1:8767/index.html');
  await solosPage.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    const names=['Vismund Cygnus','David','Snoop Bugg','Dr.Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
    const species=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
    const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
    data.pcs=names.map((name,i)=>({id:'solo-'+i,name,class:classes[i],level:1,species:species[i],
      status:'Active',hp:10,maxHp:10,ac:15,notes:'Preserve player history '+i,bugHero:{dream:'Personal dream '+i,fear:'Personal fear '+i}}));
    data.christmasPrologueDraft={scenes:{'hero:solo-0':{readAloud:'Saved original Vismund script takes priority',dmNotes:'Keep custom notes'}}};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  });
  await solosPage.reload();
  const soloBefore=await solosPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  await solosPage.evaluate(()=>goto('runner'));
  await guardedClick(solosPage,solosPage.getByRole('button',{name:'Open Hero Introductions'}));
  assert.equal(await solosPage.locator('.ar-scene').count(),7);
  const names=['The Forbidden Thread','The Caramel Trail','The Patron’s Favorite','The Sixfold Silver Thread','The Guardian and the Dry Grass','The Crossing of Little Giants'];
  const clues=['six tiny lights','caramel popcorn','scimitar-shaped shadow','silver thread','lantern-bug','seed-courier'];
  for(let i=0;i<6;i++){
    await guardedClick(solosPage,solosPage.locator('.ar-scene').nth(i));
    const aloud=await solosPage.locator('#ar-readAloud').inputValue();
    const checks=await solosPage.locator('#ar-checks').inputValue();
    const notes=await solosPage.locator('#ar-dmNotes').inputValue();
    if(i===0){
      assert.match(aloud,/Saved original Vismund script takes priority/);
      assert.equal(notes,'Keep custom notes');
      const comparison=solosPage.locator('.ar-final-script-preview');
      assert.equal(await comparison.count(),1,'Existing saved intro has a read-only finalized script comparison');
      await comparison.locator('summary').click();
      assert.match(await comparison.innerText(),/SCENE 2 — THE SIXFOLD CLUE/);
    }else{
      assert.match(aloud,/SCENE 1 — DISCOVERY/);
      assert.match(aloud,/SCENE 2 — THE SIXFOLD CLUE/);
      assert.match(aloud,/SCENE 3 — THE INVITATION/);
      assert.match(aloud,new RegExp(clues[i],'i'));
      assert.match(notes,/DM SCRIPT:/);
      assert.ok(notes.includes(names[i]),'DM notes include named scene: '+names[i]);
      assert.match(checks,/Failure changes the texture/);
      assert.match(await solosPage.locator('#ar-choices').inputValue(),/DM FOLLOW-UP/);
    }
  }
  const soloAfter=await solosPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  assert.deepEqual(soloAfter.pcs,soloBefore.pcs,'Read-only prologues cannot change character records');
  assert.deepEqual(soloAfter.sheets,soloBefore.sheets,'Read-only prologues cannot change completed sheets');
  assert.deepEqual(soloAfter.christmasPrologueDraft,soloBefore.christmasPrologueDraft,
    'Existing saved prologue text and unpersisted defaults cannot be overwritten');
  assert.deepEqual(soloAfter.adventureScriptDraft,soloBefore.adventureScriptDraft,
    'Finalized prologues cannot alter original ten-scene draft');
  assert.deepEqual(soloAfter.decisions,soloBefore.decisions,'No gameplay choices recorded');
  assert.equal(soloAfter.campaign.session,soloBefore.campaign.session,'Campaign not started');
  await solosContext.close();


  // Phase 2: independent synthetic-browser audit of 10 DM scene staging links.
  const stageContext=await browser.newContext({viewport:{width:1300,height:850}});
  const stagePage=await stageContext.newPage();
  stagePage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await stagePage.goto('http://127.0.0.1:8767/index.html');
  await stagePage.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=Array.from({length:6},(_,i)=>({id:'stage-fake-'+i,name:'Synthetic Hero '+i,class:'Fighter',species:'Antfolk',level:1,status:'Active'}));
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await stagePage.reload();
  const stageState=()=>stagePage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const stageBefore=await stageState();
  await stagePage.evaluate(()=>goto('runner'));
  const stageNames=['Hearthhollow welcome','The caper begins','Following the giant','Frozen berry crossing',
    'The three glass doors','The misunderstood thief','Hollowroot Guardian','The first memory',
    'Saving the celebration','The last Christmas light'];
  for(let i=0;i<10;i++){
    await stagePage.evaluate(i=>adventureRunnerGo(i),i);
    const panel=stagePage.locator('.ar-scene-staging');
    assert.equal(await panel.count(),1,'DM staging should appear on scene '+(i+1));
    assert.match(await panel.innerText(),new RegExp(stageNames[i],'i'));
    assert.match(await panel.innerText(),/Opening cue:/);
    assert.match(await panel.innerText(),/Exit cue:/);
    assert.match(await panel.innerText(),/Nothing here reveals a map to players/);
  }
  await stagePage.evaluate(()=>adventureRunnerGo(0));
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/No battle map suggested/);
  await stagePage.evaluate(()=>adventureRunnerGo(3));
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/Frozen Berry Clearing/);
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/Frozen Berry Mischief/);
  await stagePage.evaluate(()=>adventureRunnerGo(6));
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/Hollowroot Guardian/);
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/guardian/i);
  assert.deepEqual(await stageState(),stageBefore,'Viewing ten staging guides must not alter campaign data');
  // A previously chosen map override must win; changing the map during testing
  // must not happen unless the DM uses the normal selector.
  await stagePage.evaluate(()=>{
    db.christmasSceneMaps ||= {};
    db.christmasSceneMaps['a1-scene-04']='intentionally-unregistered-map';
    save();render();
  });
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/guardian/i);
  await stagePage.evaluate(()=>adventureRunnerGo(3));
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/Map not found: intentionally-unregistered-map/);
  assert.equal((await stageState()).christmasSceneMaps['a1-scene-04'],'intentionally-unregistered-map',
    'Read-only staging must not repair or replace custom mappings');
  await stagePage.reload();
  await stagePage.evaluate(()=>goto('runner'));
  await stagePage.evaluate(()=>adventureRunnerGo(3));
  assert.match(await stagePage.locator('.ar-scene-staging').innerText(),/Map not found: intentionally-unregistered-map/);
  const stageAfter=await stageState();
  assert.equal(stageAfter.campaign.session,0);
  assert.ok(stageAfter.decisions.every(d=>d.status==='Not decided'));
  assert.equal(stageAfter.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  await stageContext.close();


  // Phase 3 isolated dress rehearsal: six fictional PCs across Adventure Runner,
  // DM tabletop, fog movement, same-browser HDMI display and combat tracker.
  const p3ctx=await browser.newContext({viewport:{width:1920,height:1080}});
  await p3ctx.route(/https?:\/\/[^/]+\.supabase\.co\//,route=>route.abort());
  const p3dm=await p3ctx.newPage(),p3errors=[];
  p3dm.on('pageerror',e=>p3errors.push(e.message));
  p3dm.on('dialog',d=>{void d.accept().catch(()=>{});});
  await p3dm.goto('http://127.0.0.1:8767/index.html');
  await p3dm.evaluate(()=>{
   const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
   const names=['Vismund Cygnus','David','Snoop Bugg','Dr.Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
   const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
   const species=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
   d.pcs=names.map((name,i)=>({id:'test-p3-'+i,name,class:classes[i],species:species[i],background:'Test',
     level:1,status:'Active',hp:10+i,maxHp:10+i,ac:12+i,notes:'PRIVATE PC NOTE '+i}));
   d.sheets=Object.fromEntries(d.pcs.map((p,i)=>[p.id,{scores:{DEX:14},currentHp:p.hp,
     maxHp:p.maxHp,ac:p.ac,spellSlots:i===0?{'1':2}:i===2?{'1':1}:{},conditions:'',notes:'PRIVATE SHEET '+i}]));
   d.christmasPrologueDraft={scenes:Object.fromEntries(d.pcs.map((p,i)=>['hero:'+p.id,{
     readAloud:'Synthetic scene for '+p.name,dmNotes:'PRIVATE INTRO '+i,clues:'Secret only',
     checks:'Optional',choices:'Player decides',encounters:'No forced combat',npcDialogue:'Welcome',
     music:'Bells',rewards:'None'}]))};
   localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await p3dm.reload();
  const p3read=()=>p3dm.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const p3initial=await p3read();
  await p3dm.evaluate(()=>goto('runner'));
  await guardedClick(p3dm,p3dm.getByRole('button',{name:'Open Hero Introductions'}));
  assert.equal(await p3dm.locator('.ar-scene').count(),7);
  for(let i=0;i<6;i++){
   await guardedClick(p3dm,p3dm.locator('.ar-scene').nth(i));
   assert.match(await p3dm.locator('#ar-readAloud').inputValue(),/Synthetic scene for/);
  }
  await guardedClick(p3dm,p3dm.locator('.ar-scene').last());
  assert.match(await p3dm.locator('#ar-readAloud').inputValue(),/BEAT 4 — OPEN INVITATION/);
  await guardedClick(p3dm,p3dm.getByRole('button',{name:'Continue to original Scene 1'}).first());
  await p3dm.evaluate(()=>{
   const ms=mapState();
   [mapTopDownChristmasTreeAddPure,mapTopDownGiftPileMazeAddPure,mapTopDownTinselBellAddPure,mapTopDownFrozenBerryAddPure,mapTopDownThreeGlassDoorsAddPure,mapTopDownStarlightRootShrineAddPure,mapChristmasCaperOverviewAddPure].forEach(add=>add(ms));
   save();render();
  });
  const expectedMaps=['','caper-tree-base-orthographic-v1','caper-tree-base-orthographic-v1','caper-frozen-berry-orthographic-v1','caper-glass-doors-orthographic-v1','caper-gift-maze-orthographic-v1','caper-starlight-shrine-orthographic-v1','caper-starlight-shrine-orthographic-v1','caper-tree-base-orthographic-v1','caper-starlight-shrine-orthographic-v1'];
  for(let i=0;i<10;i++){
   await p3dm.evaluate(i=>adventureRunnerGo(i),i);
   assert.match(await p3dm.locator('.ar-scene-staging').innerText(),/Opening cue:.*Exit cue:/s);
   assert.equal(await p3dm.evaluate(i=>adventureRunnerMapId(i),i),expectedMaps[i]);
   if(!expectedMaps[i]){
    assert.ok(await p3dm.getByRole('button',{name:'Open battle map'}).isDisabled());
    continue;
   }
   await p3dm.getByRole('button',{name:'Open battle map'}).click();
   assert.equal(await p3dm.evaluate(()=>mapState().active),expectedMaps[i]);
   assert.equal(await p3dm.evaluate(()=>currentMap().playerShared),false);
   assert.equal(await p3dm.evaluate(()=>livePlayerSnapshot().scene),null);
   await p3dm.getByRole('group',{name:'DM session shortcuts'}).getByRole('button',{name:'← Adventure Runner'}).click();
   assert.equal(await p3dm.evaluate(()=>adventurePreviewIndex),i);
  }
  await p3dm.evaluate(()=>{
   const ms=mapState(),m=ms.scenes.find(x=>x.id==='caper-tree-base-orthographic-v1');
   if(!m)throw Error('Redesigned Christmas Tree is required for this rehearsal');
   ms.active=m.id;ms.viewMode='dm';ms.fogTool='off';
   m.playerShared=false;m.fogVision2=false;m.autoRevealOnPcMove=true;m.revealed=[];
   m.dmMarkers=[{id:'secret-marker',x:14,y:14,label:'PRIVATE DM MARKER'}];
   m.tokens=db.pcs.map((p,i)=>({id:'p3-token-'+i,kind:'pc',ref:p.id,name:p.name,x:2+i,y:2}));
   m.tokens.push({id:'p3-enemy',kind:'monster',name:'PRIVATE MONSTER',x:14,y:14});
   save();goto('maps');
  });
  assert.equal((await p3dm.evaluate(()=>livePlayerSnapshot())).scene,null);
  await p3dm.evaluate(()=>{
   currentMap().playerShared=true;
   mapMove(currentMap().tokens[0],5,2);
  });
  const p3fog=await p3dm.evaluate(()=>{
   const m=currentMap(),s=livePlayerSnapshot();
   return {revealed:m.revealed.length,hasGoal:m.revealed.includes(mapIndex(m,5,2)),
     hiddenMonster:s.scene.tokens.some(t=>t.id==='p3-enemy'),
     sixHud:s.party.filter(Boolean).length,slots:s.party[0].spellSlots,
     projection:JSON.stringify(s)};
  });
  assert.ok(p3fog.revealed>0&&p3fog.hasGoal,'Travel should reveal fog');
  assert.equal(p3fog.hiddenMonster,false);
  assert.equal(p3fog.sixHud,6);
  assert.deepEqual(p3fog.slots,[{level:1,remaining:2}]);
  assert.doesNotMatch(p3fog.projection,/PRIVATE PC NOTE|PRIVATE SHEET|PRIVATE DM MARKER|PRIVATE MONSTER|PRIVATE INTRO/);
  const p3session=await p3dm.evaluate(()=>liveSessionId());
  const p3tv=await p3ctx.newPage();
  p3tv.on('pageerror',e=>p3errors.push(e.message));
  await p3tv.goto('http://127.0.0.1:8767/player-display.html#session='+p3session);
  await p3dm.evaluate(()=>window.SHLive.publish());
  await p3tv.waitForFunction(()=>document.querySelector('#status')?.dataset.online==='true');
  await p3tv.waitForFunction(()=>document.querySelectorAll('.party-card').length===6);
  assert.equal(await p3tv.locator('.party-card').count(),6);
  // Check 1920x1080 HDMI TV-safe geometry without requiring physical HDMI hardware.
  await p3tv.evaluate(()=>{document.body.classList.add('tv-mode','party-hud-on');});
  const tvGeometry=await p3tv.evaluate(()=>{
    const cards=[...document.querySelectorAll('.party-card')];
    return {
      width:innerWidth,height:innerHeight,
      cardRects:cards.map(c=>{const r=c.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}}),
      cameraControlsHidden:getComputedStyle(document.getElementById('tv-camera-controls')).display==='none'
    };
  });
  assert.equal(tvGeometry.width,1920);
  assert.equal(tvGeometry.height,1080);
  assert.equal(tvGeometry.cameraControlsHidden,true,'The camera controls should not cover the party HUD by default');
  assert.ok(tvGeometry.cardRects.every(r=>r.left>=0&&r.top>=0&&r.right<=1920&&r.bottom<=1080),
    'All six HUD cards must stay inside the 1920x1080 TV viewport');
  assert.doesNotMatch(await p3tv.locator('body').innerText(),/PRIVATE PC NOTE|PRIVATE DM MARKER|PRIVATE MONSTER/);
  await p3dm.evaluate(()=>{tabletopMode=true;render()});
  assert.equal(await p3dm.locator('.tabletop-shell').count(),1);
  await p3dm.evaluate(()=>{tabletopMode=false;goto('combat')});
  await p3dm.evaluate(()=>{
    for(const p of db.pcs)combatAddPC(p.id);
    combatAddPreset('mite');
    const c=combatState();
    c.participants.forEach((x,i)=>x.init=20-i);
    combatSort();
    combatToggleCondition(c.participants[0].id,'Poisoned');
    combatDamage(c.participants[0].id,2);
    combatNext();
  });
  const p3combat=await p3dm.evaluate(()=>{
   const c=combatState();return {count:c.participants.length,round:c.round,turn:c.turn,
     active:c.active,poisoned:c.participants[0].conditions.includes('Poisoned'),
     damaged:c.participants[0].hp<c.participants[0].maxHp};
  });
  assert.deepEqual(p3combat,{count:7,round:1,turn:1,active:true,poisoned:true,damaged:true});
  const p3after=await p3read();
  assert.deepEqual(p3after.pcs,p3initial.pcs);
  assert.deepEqual(p3after.sheets,p3initial.sheets);
  assert.deepEqual(p3after.christmasPrologueDraft,p3initial.christmasPrologueDraft);
  assert.deepEqual(p3after.decisions,p3initial.decisions);
  assert.equal(p3after.campaign.session,0);
  assert.equal(p3after.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.deepEqual(p3errors,[],'Phase 3 browser JS errors');
  await p3ctx.close();

  // Cinematic module is an optional, read-only overlay for 6 heroes, gathering, and all 10 scenes.
  // Use synthetic data: never request Supabase or touch a real family's saved drafts.
  const cinContext=await browser.newContext({viewport:{width:1440,height:900}});
  await cinContext.route(/https?:\/\/[^/]+\.supabase\.co\//,route=>route.abort());
  const cinPage=await cinContext.newPage(),cinErrors=[];
  cinPage.on('pageerror',e=>cinErrors.push(e.message));
  cinPage.on('dialog',d=>{void d.accept().catch(()=>{});});
  await cinPage.goto('http://127.0.0.1:8767/index.html');
  await cinPage.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    const names=['Vismund Cygnus','David','Snoop Bugg','Dr.Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
    const species=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
    const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
    data.pcs=names.map((name,i)=>({id:'cin-'+i,name,species:species[i],class:classes[i],level:1,status:'Active',
      hp:12,maxHp:12,ac:15,notes:'Protected personal notes '+i,bugHero:{dream:'Private dream '+i,fear:'Private fear '+i}}));
    data.christmasPrologueDraft={scenes:{
      'hero:cin-0':{readAloud:'EXACT PRIVATE SOLO TEXT',dmNotes:'Custom private DM notes',clues:'Secret private clue'},
      gathering:{readAloud:'EXACT PRIVATE GATHERING TEXT',npcDialogue:'Approved Mayor Maribel speech'}
    }};
    data.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:{
      'a1-scene-01':{readAloud:'EXACT PRIVATE ADVENTURE SCENE 1',npcDialogue:'Approved character dialogue'}
    }};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(data));
  });
  await cinPage.reload();
  const cinState=()=>cinPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const cinBefore=await cinState();
  await cinPage.evaluate(()=>goto('runner'));
  await guardedClick(cinPage,cinPage.getByRole('button',{name:'Open Hero Introductions'}));
  assert.equal(await cinPage.locator('.ar-scene').count(),7);
  for(let i=0;i<7;i++){
    await guardedClick(cinPage,cinPage.locator('.ar-scene').nth(i));
    const panel=cinPage.locator('.ar-cinematic-script');
    assert.equal(await panel.count(),1,'All prologues offer a cinematic reference');
    await panel.locator('summary').click();
    const content=await panel.innerText();
    assert.match(content,/BEAT 1 — ENTER THE MOMENT/);
    assert.match(content,/BEAT 2 — THE WORLD RESPONDS/);
    assert.match(content,/BEAT 3 — PASS THE SPOTLIGHT/);
    assert.match(content,/NPC dialogue and reactions/);
    assert.match(content,/Checks and consequences/);
    assert.match(content,/Player choices and alternate branches/);
    assert.match(content,/Music and sound cues/);
    assert.match(content,/OPTIONAL EXTENDED NPC RESPONSES/,'Expanded dialogue must be present');
    assert.match(content,/PERFORMANCE & DELIVERY:/,'Read-only performance guidance must be present');
    assert.match(content,/AT-THE-TABLE SEQUENCE:/,'Read-only map and transition guidance must be present');
    assert.match(content,/PLAYER RESPONSE OPTIONS:/,'Player agency guidance must be present');
    assert.equal(await panel.locator('.ar-cinematic-section').count(),9,'All nine references shown');
    assert.equal(await panel.locator('textarea,input,button').count(),0,'Reference is non-editable');
    if(i===0)assert.equal(await cinPage.locator('#ar-readAloud').inputValue(),'EXACT PRIVATE SOLO TEXT');
    if(i===6)assert.equal(await cinPage.locator('#ar-readAloud').inputValue(),'EXACT PRIVATE GATHERING TEXT');
  }
  await guardedClick(cinPage,cinPage.getByRole('button',{name:'Continue to original Scene 1'}).first());
  for(let i=0;i<10;i++){
    await cinPage.evaluate(i=>adventureRunnerGo(i),i);
    const panel=cinPage.locator('.ar-cinematic-script');
    assert.equal(await panel.count(),1,'Every canonical adventure scene has a cinematic reference');
    await panel.locator('summary').click();
    const content=await panel.innerText();
    assert.match(content,/BEAT 1 — ENTER THE MOMENT/);
    assert.match(content,/BEAT 2 — THE WORLD RESPONDS/);
    assert.match(content,/BEAT 3 — PASS THE SPOTLIGHT/);
    assert.equal(await panel.locator('.ar-cinematic-section').count(),9);
    assert.match(content,/OPTIONAL EXTENDED NPC RESPONSES/);
    assert.match(content,/PERFORMANCE & DELIVERY:/);
    assert.match(content,/AT-THE-TABLE SEQUENCE:/);
    assert.match(content,/PLAYER RESPONSE OPTIONS:/);
    assert.equal(await panel.locator('textarea,input,button').count(),0);
    if(i===5)assert.match(content,/IF CALLED A LIAR/,'Thief responds to player doubt');
    if(i===6)assert.match(content,/IF OFFERED LIGHT/,'Guardian has peaceful response');
    if(i===4)assert.match(content,/IF THEY OPEN THE WRONG DOOR/,'Puzzle fails forward');
    if(i===0)assert.equal(await cinPage.locator('#ar-readAloud').inputValue(),'EXACT PRIVATE ADVENTURE SCENE 1');
  }
  const cinAfter=await cinState();
  assert.deepEqual(cinAfter.pcs,cinBefore.pcs,'Cinematic references never mutate characters');
  assert.deepEqual(cinAfter.sheets,cinBefore.sheets,'Cinematic references never mutate sheets');
  assert.deepEqual(cinAfter.christmasPrologueDraft,cinBefore.christmasPrologueDraft,'Approved intro drafts remain exact');
  assert.deepEqual(cinAfter.adventureScriptDraft,cinBefore.adventureScriptDraft,'Approved adventure draft remains exact');
  assert.deepEqual(cinAfter.christmasSceneMaps,cinBefore.christmasSceneMaps,'Manual map choices remain exact');
  assert.deepEqual(cinAfter.decisions,cinBefore.decisions,'Player choices remain undecided');
  assert.equal(cinAfter.campaign.session,cinBefore.campaign.session,'No campaign advancement');
  assert.equal(cinAfter.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.deepEqual(cinErrors,[],'No cinematic browser JS exceptions');
  await cinContext.close();

  // Initiative display is opt-in, uses existing combat turns and never alters live campaign data.
  const initCtx=await browser.newContext({viewport:{width:1440,height:900}});
  await initCtx.route(/https?:\/\/[^/]+\.supabase\.co\//,route=>route.abort());
  const initPage=await initCtx.newPage(),initErrors=[];
  initPage.on('pageerror',e=>initErrors.push(e.message));
  initPage.on('dialog',d=>{void d.accept().catch(()=>{});});
  await initPage.goto('http://127.0.0.1:8767/index.html');
  await initPage.evaluate(()=>{
    const key='shattered-hive-v1',data=JSON.parse(localStorage.getItem(key));
    data.pcs=[
      {id:'init-vismund',name:'Vismund Cygnus',class:'Wizard',species:'Spiderkin',level:1,status:'Active',hp:8,maxHp:8,ac:12},
      {id:'init-david',name:'David',class:'Rogue',species:'Mantisborn',level:1,status:'Active',hp:10,maxHp:10,ac:14}
    ];
    data.combat={name:'Synthetic Christmas encounter',round:1,turn:0,active:false,participants:[],history:[]};
    localStorage.setItem(key,JSON.stringify(data));
  });
  await initPage.reload();
  const initBefore=await initPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  await initPage.evaluate(()=>goto('combat'));
  assert.equal(await initPage.locator('#combat-share-tv').isChecked(),false,'TV sharing must be off by default');
  await initPage.evaluate(()=>{
    combatAddPC('init-vismund');
    combatAddPC('init-david');
    combatAddCustom;
    const c=combatState();
    c.participants.push({id:'synthetic-mite',name:'Hidden Secret Mite',kind:'Enemy',init:13,hp:6,maxHp:6,ac:12,conditions:[],notes:'DM secret'});
    c.participants.find(x=>x.pcId==='init-vismund').init=11;
    c.participants.find(x=>x.pcId==='init-david').init=19;
    save();render();
  });
  const initNames=await initPage.locator('.combat-initiative-card strong').allInnerTexts();
  assert.deepEqual(initNames,['Vismund Cygnus','David','Hidden Secret Mite'],'Preview follows existing unsorted combat state');
  await initPage.getByRole('button',{name:'Roll manually, then start / sort'}).click();
  assert.deepEqual(await initPage.locator('.combat-initiative-card strong').allInnerTexts(),
   ['David','Hidden Secret Mite','Vismund Cygnus'],'Existing combatSort owns initiative order');
  assert.match(await initPage.locator('.combat-initiative-current').innerText(),/David/);
  assert.equal(await initPage.evaluate(()=>combatInitiativePlayerProjection()),null,'DM does not share initiative by default');
  await initPage.locator('#combat-share-tv').check();
  const safe=await initPage.evaluate(()=>combatInitiativePlayerProjection());
  assert.deepEqual(safe.order.map(x=>x.name),['David','Opponent','Vismund Cygnus']);
  assert.equal(safe.round,1);
  assert.equal(safe.turn,0);
  assert.doesNotMatch(JSON.stringify(safe),/Hidden Secret Mite|DM secret|hp|ac|notes|init/);
  await initPage.getByRole('button',{name:'Next turn →'}).click();
  assert.match(await initPage.locator('.combat-initiative-current').innerText(),/Hidden Secret Mite/);
  assert.equal((await initPage.evaluate(()=>combatInitiativePlayerProjection())).turn,1);
  await initPage.evaluate(()=>{combatNext();combatNext();});
  const round2=await initPage.evaluate(()=>combatInitiativePlayerProjection());
  assert.equal(round2.round,2);
  assert.equal(round2.turn,0);
  await initPage.getByRole('button',{name:'← Previous'}).click();
  assert.equal((await initPage.evaluate(()=>combatInitiativePlayerProjection())).round,1);
  assert.equal((await initPage.evaluate(()=>combatInitiativePlayerProjection())).turn,2);
  const initAfter=await initPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  assert.deepEqual(initAfter.pcs,initBefore.pcs);
  assert.deepEqual(initAfter.sheets,initBefore.sheets);
  assert.deepEqual(initAfter.christmasPrologueDraft,initBefore.christmasPrologueDraft);
  assert.deepEqual(initAfter.adventureScriptDraft,initBefore.adventureScriptDraft);
  assert.deepEqual(initAfter.christmasSceneMaps,initBefore.christmasSceneMaps);
  assert.deepEqual(initAfter.decisions,initBefore.decisions);
  assert.equal(initAfter.campaign.session,0);
  assert.equal(Object.prototype.hasOwnProperty.call(initAfter,'combatInitiativeTvVisible'),false);
  await initPage.reload();
  await initPage.evaluate(()=>goto('combat'));
  assert.equal(await initPage.locator('#combat-share-tv').isChecked(),false,'Visibility reverts to OFF on reload');
  assert.equal(await initPage.evaluate(()=>combatInitiativePlayerProjection()),null);
  const viewer=await initCtx.newPage();
  viewer.on('pageerror',e=>initErrors.push(e.message));
  await viewer.goto('http://127.0.0.1:8767/player-display.html');
  await viewer.evaluate(strip=>renderInitiative(strip),round2);
  assert.equal(await viewer.locator('#tv-initiative .tv-initiative-turn').count(),3);
  assert.deepEqual(await viewer.locator('.tv-initiative-name').allInnerTexts(),['David','Opponent','Vismund Cygnus']);
  assert.equal(await viewer.locator('.tv-initiative-active').count(),1);
  assert.equal(await viewer.locator('#tv-initiative').getAttribute('hidden'),null);
  await viewer.evaluate(()=>renderInitiative(null));
  assert.notEqual(await viewer.locator('#tv-initiative').getAttribute('hidden'),null);
  assert.deepEqual(initErrors,[],'No initiative browser errors');
  await initCtx.close();


  // Five optional encounter run cards remain independent of all approved campaign records.
  const encounterCtx=await browser.newContext({viewport:{width:1440,height:900}});
  await encounterCtx.route(/https?:\/\/[^/]+\.supabase\.co\//,r=>r.abort());
  const encounterPage=await encounterCtx.newPage(),encounterErrors=[];
  encounterPage.on('pageerror',e=>encounterErrors.push(e.message));
  encounterPage.on('dialog',d=>{void d.accept().catch(()=>{});});
  await encounterPage.goto('http://127.0.0.1:8767/index.html');
  const encounterBefore=await encounterPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  await encounterPage.evaluate(()=>goto('runner'));
  const expectedCards={0:0,1:0,2:0,3:2,4:1,5:0,6:1,7:0,8:0,9:0};
  for(let i=0;i<10;i++){
    await encounterPage.evaluate(i=>adventureRunnerGo(i),i);
    const panel=encounterPage.locator('.ar-combat-run-cards');
    assert.equal(await panel.count(),expectedCards[i]?1:0,'Run cards only for canonical encounter scenes');
    if(expectedCards[i]){
      assert.equal(await panel.locator('.ar-combat-run-card').count(),expectedCards[i]);
      for(const summary of await panel.locator('summary').all())await summary.click();
      const all=await panel.innerText();
      for(const label of ['Read aloud','When to roll initiative','Stat block or checks','Behavior / turn beats','Battlefield and terrain','Noncombat solutions','Level 1 safety and scaling','Outcomes and continuity','Map','Music and effects']){
       assert.ok(all.includes(label),'Encounter card includes '+label);
      }
      assert.equal(await panel.locator('button,input,textarea').count(),0,'Encounter cards must be read-only');
      if(i===3){
        assert.match(all,/The Crumb-Track Scramble/);
        assert.match(all,/AC 12 · HP 7 · Speed 25 ft/);
        assert.match(all,/Snow Scuttle/);
        assert.match(all,/1d4\+1 piercing/);
        assert.match(all,/3 HP or fewer/);
      }
      if(i===6){
        assert.match(all,/AC 12 · HP 26 base \(32 for six PCs; 18 for three PCs\)/);
        assert.match(all,/Root Snare \(Recharge 5–6\)/);
        assert.match(all,/reach 10 ft/);
        assert.match(all,/Three meaningful successes/);
      }
    }
  }
  const encounterAfter=await encounterPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  for(const key of ['pcs','sheets','christmasPrologueDraft','adventureScriptDraft','christmasSceneMaps','decisions','encounters','music','combat','maps','campaign','sessions','quests']){
   assert.deepEqual(encounterAfter[key],encounterBefore[key],'Reading encounter cards must preserve '+key);
  }
  // An existing version-1 preparation is not migrated on load or when viewing a scene.
  // Only exact original records are eligible for an explicit DM-approved refresh.
  await encounterPage.evaluate(()=>{
    const previous=CHRISTMAS_LEGACY_ENCOUNTERS.map(clone);
    db.encounters=db.encounters.map(e=>previous.find(x=>x.id===e.id)||e);
    db.encounters.find(e=>e.id==='caper-encounter-guardian').notes+=' CUSTOM DM NOTE';
    save();goto('encounters');
  });
  await encounterPage.reload();
  await encounterPage.evaluate(()=>goto('encounters'));
  const readPrep=()=>encounterPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const legacyBefore=await readPrep();
  assert.equal(legacyBefore.encounters.find(e=>e.id==='caper-encounter-mites').location,'Tree Base / Gift Maze');
  await encounterPage.evaluate(()=>{goto('runner');adventureRunnerGo(3);});
  assert.match(await encounterPage.getByRole('region',{name:'Christmas encounter preparation',exact:true}).innerText(),/HP 7/,'Read-only canonical reference is current');
  assert.deepEqual((await readPrep()).encounters,legacyBefore.encounters,'Preview does not refresh saved preparation');
  await encounterPage.evaluate(()=>goto('encounters'));
  const refresh=encounterPage.getByRole('button',{name:'Update unchanged Christmas encounter defaults'});
  assert.equal(await refresh.count(),1);
  await encounterPage.evaluate(()=>{
    const orig=Storage.prototype.setItem;
    window.restoreEncounterPrepStorage=()=>{Storage.prototype.setItem=orig;};
    Storage.prototype.setItem=function(k,v){if(k==='shattered-hive-v1')throw Error('Synthetic storage failure');return orig.call(this,k,v);};
  });
  await refresh.click();
  assert.deepEqual((await readPrep()).encounters,legacyBefore.encounters,'Failed update does not change durable preparation');
  assert.deepEqual(await encounterPage.evaluate(()=>db.encounters),legacyBefore.encounters,'Failed update rolls back memory');
  await encounterPage.evaluate(()=>window.restoreEncounterPrepStorage());
  await refresh.click();
  const refreshed=await readPrep();
  assert.equal(refreshed.encounters.find(e=>e.id==='caper-encounter-mites').location,'Frozen Berry Clearing');
  assert.deepEqual(refreshed.encounters.find(e=>e.id==='caper-encounter-guardian'),legacyBefore.encounters.find(e=>e.id==='caper-encounter-guardian'),'Customized guardian preserved');
  for(const key of Object.keys(legacyBefore).filter(k=>k!=='encounters'))assert.deepEqual(refreshed[key],legacyBefore[key],'Explicit update preserves '+key);
  assert.equal(await refresh.count(),0,'No unchanged older defaults remain');
  await encounterPage.evaluate(()=>goto('combat'));
  assert.equal(await encounterPage.locator('#combatPresetSelect option[value="ribbon"]').count(),1,'Ribbon Wisp remains optional in existing tracker');
  await encounterPage.evaluate(()=>{
    const c=combatState();
    c.participants=[];c.round=1;c.turn=0;c.active=false;
  });
  await encounterPage.locator('#combatPresetSelect').selectOption('ribbon');
  await encounterPage.getByRole('button',{name:'+ Add enemy'}).click();
  const ribbon=await encounterPage.evaluate(()=>combatState().participants.at(-1));
  assert.equal(ribbon.name,'Ribbon Snare Wisp (optional draft)');
  assert.equal(ribbon.hp,8);assert.equal(ribbon.ac,12);assert.equal(ribbon.init,1);
  assert.deepEqual(encounterErrors,[],'No encounter scene or combat JS errors');
  await encounterCtx.close();


  // Guarded transitions: fully synthetic data, isolated browser profile.
  const gctx=await browser.newContext({viewport:{width:1360,height:900}});
  const gp=await gctx.newPage(),guardErrors=[];
  gp.on('pageerror',e=>guardErrors.push(e.message));
  gp.on('dialog',d=>{void d.accept().catch(()=>{});});
  await gp.goto('http://127.0.0.1:8767/index.html');
  await gp.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=Array.from({length:6},(_,i)=>({id:'nav-fake-'+i,name:'Guard Test Hero '+i,species:'Antfolk',class:'Fighter',status:'Active',level:1}));
    d.christmasSceneMaps={'a1-scene-02':'deliberately-missing-manual-map'};
    d.combat={name:'Ongoing synthetic combat',round:3,turn:0,active:true,
      participants:[{id:'synthetic-mite',name:'Test Mite',kind:'Enemy',init:12,hp:4,maxHp:6,ac:12,conditions:['Poisoned']}],history:[]};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await gp.reload();
  await gp.evaluate(()=>goto('runner'));
  const gs=()=>gp.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const beforeGuard=await gs();
  await gp.locator('#ar-readAloud').fill('Synthetic unsaved read-aloud that must be preserved.');
  await gp.getByRole('button',{name:'Next scene'}).click();
  assert.equal(await gp.locator('.ar-transition-dialog').count(),1,'Next scene requires confirmation');
  assert.match(await gp.locator('.ar-transition-dialog').innerText(),/Assigned map missing: deliberately-missing-manual-map/);
  assert.match(await gp.locator('.ar-transition-dialog').innerText(),/Combat is still active/);
  assert.match((await gs()).adventureScriptDraft.scenes['a1-scene-01'].readAloud,/Synthetic unsaved/);
  await gp.getByRole('button',{name:'Confirm next scene'}).click();
  assert.equal(await gp.locator('.ar-transition-dialog').count(),1,'Cannot advance without decision acknowledgment');
  await gp.locator('#ar-transition-decisions').check();
  await gp.getByRole('button',{name:'Confirm next scene'}).click();
  assert.equal(await gp.locator('.ar-transition-dialog').count(),1,'Cannot advance active combat without acknowledgment');
  await gp.locator('#ar-transition-combat').check();
  await gp.getByRole('button',{name:'Stay on current scene'}).click();
  assert.equal(await gp.locator('.ar-transition-dialog').count(),0,'Cancel stays in scene');
  assert.match(await gp.locator('.ar-scene[aria-current="step"]').innerText(),/Welcome to Hearthhollow/);
  await guardedClick(gp,gp.getByRole('button',{name:'Next scene'}));
  assert.match(await gp.locator('.ar-scene[aria-current="step"]').innerText(),/The Christmas Caper/);
  const afterGuard=await gs();
  for(const key of ['combat','christmasSceneMaps','pcs','decisions','sessions','quests','maps']){
    assert.deepEqual(afterGuard[key],beforeGuard[key],'Guarded navigation preserves '+key);
  }
  assert.equal(afterGuard.campaign.session,0);
  await guardedClick(gp,gp.getByRole('button',{name:'Previous scene'}));
  assert.match(await gp.locator('.ar-scene[aria-current="step"]').innerText(),/Welcome to Hearthhollow/);
  await gp.evaluate(()=>adventureRunnerGo(9));
  await gp.evaluate(()=>adventureGuardRequest('scene',10));
  assert.equal(await gp.locator('.ar-transition-dialog').count(),0,'No nonexistent Scene 11');
  await gp.evaluate(()=>adventureRunnerGo(0));
  await gp.locator('#ar-readAloud').fill('BLOCKED CHANGE MUST STAY VISIBLE');
  await gp.evaluate(()=>{
    const orig=Storage.prototype.setItem;
    window.__restoreGuardStorage=()=>{Storage.prototype.setItem=orig};
    Storage.prototype.setItem=function(key,value){
      if(key==='shattered-hive-v1')throw new Error('QuotaExceededError test');
      return orig.call(this,key,value);
    };
  });
  await gp.getByRole('button',{name:'Next scene'}).click();
  assert.equal(await gp.locator('.ar-transition-dialog').count(),0,'Failed local save prevents navigation');
  assert.equal(await gp.locator('#ar-readAloud').inputValue(),'BLOCKED CHANGE MUST STAY VISIBLE');
  assert.match(await gp.locator('.ar-scene[aria-current="step"]').innerText(),/Welcome to Hearthhollow/);
  await gp.evaluate(()=>window.__restoreGuardStorage());
  await guardedClick(gp,gp.getByRole('button',{name:'Next scene'}));
  assert.match(await gp.locator('.ar-scene[aria-current="step"]').innerText(),/The Christmas Caper/);
  const afterRetry=await gs();
  assert.equal(afterRetry.adventureScriptDraft.scenes['a1-scene-01'].readAloud,'BLOCKED CHANGE MUST STAY VISIBLE');
  assert.deepEqual(afterRetry.combat,beforeGuard.combat);
  assert.deepEqual(afterRetry.christmasSceneMaps,beforeGuard.christmasSceneMaps);
  assert.deepEqual(afterRetry.decisions,beforeGuard.decisions);
  await guardedClick(gp,gp.getByRole('button',{name:'Open Hero Introductions'}));
  assert.equal(await gp.locator('.ar-scene').count(),7);
  await guardedClick(gp,gp.getByRole('button',{name:'Next introduction'}));
  await guardedClick(gp,gp.locator('.ar-scene').last());
  await guardedClick(gp,gp.getByRole('button',{name:'Continue to original Scene 1'}).first());
  assert.equal(await gp.locator('.ar-scene').count(),10);
  assert.deepEqual((await gs()).decisions,beforeGuard.decisions);
  assert.deepEqual(guardErrors,[],'No guarded-navigation JS errors');
  await gctx.close();


  // Assisted DM one-click preparation: one synthetic browser, never a real cloud campaign.
  const prepCtx2=await browser.newContext({viewport:{width:1380,height:900}});
  const prepP2=await prepCtx2.newPage(),prepErrors2=[];
  prepP2.on('pageerror',e=>prepErrors2.push(e.message));
  prepP2.on('dialog',d=>{void d.accept().catch(()=>{});});
  await prepP2.goto('http://127.0.0.1:8767/index.html');
  await prepP2.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=Array.from({length:6},(_,i)=>({id:'prep-hero-'+i,name:'Fictional Hero '+i,
      species:'Antfolk',class:'Fighter',level:1,status:'Active',hp:12,ac:15}));
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await prepP2.reload();
  const prepRead2=()=>prepP2.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  await prepP2.evaluate(()=>goto('runner'));
  const prepBefore2=await prepRead2();
  await prepP2.getByRole('button',{name:'Prepare Scene',exact:true}).click();
  assert.equal(await prepP2.locator('.ar-prep-dialog').count(),1);
  assert.match(await prepP2.locator('.ar-prep-dialog').innerText(),/Narrative scene: no map required/);
  assert.equal(await prepP2.getByRole('button',{name:'Open DM map'}).isDisabled(),true);
  assert.deepEqual(await prepRead2(),prepBefore2,'Opening scene preflight never writes campaign data');
  await prepP2.getByRole('button',{name:'Return to scene'}).click();
  assert.equal(await prepP2.locator('.ar-prep-dialog').count(),0);
  await prepP2.evaluate(()=>adventureRunnerGo(3));
  const beforeBerry=await prepRead2();
  await prepP2.getByRole('button',{name:'Prepare Scene',exact:true}).click();
  assert.match(await prepP2.locator('.ar-prep-dialog').innerText(),/Frozen Berry Clearing/);
  assert.match(await prepP2.locator('.ar-prep-dialog').innerText(),/Frozen Berry Mischief/);
  assert.match(await prepP2.locator('.ar-prep-dialog').innerText(),/Music/);
  assert.deepEqual(await prepRead2(),beforeBerry,'Preparation preview must not change map share, combat or music');
  await prepP2.getByRole('button',{name:'Return to scene'}).click();
  await prepP2.evaluate(()=>{
    db.christmasSceneMaps||={};
    db.christmasSceneMaps['a1-scene-04']='missing-on-purpose';
    save();render();
  });
  const missingBefore=await prepRead2();
  await prepP2.getByRole('button',{name:'Prepare Scene',exact:true}).click();
  assert.match(await prepP2.locator('.ar-prep-dialog').innerText(),/Missing assigned map: missing-on-purpose/);
  assert.equal(await prepP2.getByRole('button',{name:'Open DM map'}).isDisabled(),true);
  assert.deepEqual(await prepRead2(),missingBefore,'Missing map must preserve the manual map override');
  await prepP2.getByRole('button',{name:'Return to scene'}).click();
  await prepP2.locator('#ar-readAloud').fill('STILL UNSAVED IF STORAGE FAILS');
  await prepP2.evaluate(()=>{
    const prior=Storage.prototype.setItem;
    window.__restoreScenePrepStorage=()=>{Storage.prototype.setItem=prior};
    Storage.prototype.setItem=function(k,v){
      if(k==='shattered-hive-v1')throw new Error('quota test');
      return prior.call(this,k,v);
    };
  });
  await prepP2.getByRole('button',{name:'Prepare Scene',exact:true}).click();
  assert.equal(await prepP2.locator('.ar-prep-dialog').count(),0,'Failed draft persistence blocks scene preflight');
  assert.equal(await prepP2.locator('#ar-readAloud').inputValue(),'STILL UNSAVED IF STORAGE FAILS');
  await prepP2.evaluate(()=>window.__restoreScenePrepStorage());
  await prepP2.getByRole('button',{name:'Prepare Scene',exact:true}).click();
  assert.equal(await prepP2.locator('.ar-prep-dialog').count(),1);
  assert.equal((await prepRead2()).adventureScriptDraft.scenes['a1-scene-04'].readAloud,'STILL UNSAVED IF STORAGE FAILS');
  await prepP2.locator('.ar-prep-dialog').getByRole('button',{name:'Encounter Library'}).click();
  assert.equal(await prepP2.evaluate(()=>page),'encounters');
  const finalPrep=await prepRead2();
  for(const key of ['pcs','decisions','combat','maps','christmasSceneMaps','sessions','quests']){
    assert.deepEqual(finalPrep[key],missingBefore[key],'Scene preflight must preserve '+key);
  }
  assert.equal(finalPrep.campaign.session,0);
  assert.deepEqual(prepErrors2,[]);
  await prepCtx2.close();


  // Assisted Combat: explicit staging only, with six synthetic PCs.
  const acCtx=await browser.newContext({viewport:{width:1280,height:900}});
  const acPage=await acCtx.newPage(),acErrors=[];
  acPage.on('pageerror',e=>acErrors.push(e.message));
  acPage.on('dialog',d=>{void d.accept().catch(()=>{});});
  await acPage.goto('http://127.0.0.1:8767/index.html');
  await acPage.evaluate(()=>{
   const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
   d.pcs=Array.from({length:6},(_,i)=>({id:'ac-test-'+i,name:'Synthetic Combat Hero '+i,
     class:'Fighter',species:'Antfolk',status:'Active',level:1,hp:12+i,maxHp:12+i,ac:14+i}));
   d.combat={name:'New Encounter',round:1,turn:0,active:false,participants:[],history:[]};
   localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await acPage.reload();
  const acState=()=>acPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  await acPage.evaluate(()=>goto('runner'));
  await acPage.evaluate(()=>adventureRunnerGo(3));
  const beforeAssist=await acState();
  await acPage.getByRole('button',{name:'Assisted Combat'}).click();
  assert.match(await acPage.locator('.ar-combat-assist-dialog').innerText(),/The Crumb-Track Scramble/);
  assert.match(await acPage.locator('.ar-combat-assist-dialog').innerText(),/Alternatives/);
  assert.deepEqual(await acState(),beforeAssist,'Preview must never add combatants or change player data');
  await acPage.getByRole('button',{name:'Stage selected combatants'}).click();
  assert.equal((await acState()).combat.participants.length,0,'Explicit consent required before staging');
  await acPage.locator('#ar-combat-confirm').check();
  await acPage.locator('#ar-combat-enemy-count').selectOption('2');
  await acPage.locator('#ar-combat-include-party').check();
  await acPage.getByRole('button',{name:'Stage selected combatants'}).click();
  const staged=await acState();
  assert.equal(await acPage.evaluate(()=>page),'combat');
  assert.equal(staged.combat.active,false,'Staging must not roll initiative or start combat');
  assert.equal(staged.combat.participants.length,8);
  assert.equal(staged.combat.participants.filter(c=>c.kind==='Enemy').length,2);
  assert.ok(staged.combat.participants.filter(c=>c.kind==='Enemy').every(c=>c.hp===7&&c.ac===12),'Stage exactly the revised mite stats');
  assert.equal(staged.combat.participants.filter(c=>c.kind==='PC').length,6);
  assert.ok(staged.combat.participants.every(c=>c.init===0),'Initiative remains unrolled');
  for(const key of ['pcs','sheets','maps','christmasSceneMaps','decisions','sessions','quests']){
    assert.deepEqual(staged[key],beforeAssist[key],'Staging cannot change '+key);
  }
  assert.equal(staged.campaign.session,0);
  assert.equal(staged.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  await acPage.evaluate(()=>goto('runner'));
  await acPage.evaluate(()=>adventureRunnerGo(6));
  await acPage.getByRole('button',{name:'Assisted Combat'}).click();
  assert.match(await acPage.locator('.ar-combat-assist-dialog').innerText(),/Combat already has participants/);
  assert.equal(await acPage.getByRole('button',{name:'Stage selected combatants'}).isDisabled(),true,
    'Existing combat cannot be overwritten or mixed');
  assert.deepEqual((await acState()).combat,staged.combat);
  await acPage.getByRole('button',{name:'Stay in Adventure Runner'}).click();
  await acPage.evaluate(()=>{
    db.combat={name:'New Encounter',round:1,turn:0,active:false,participants:[],history:[]};
    save();render();
  });
  await acPage.getByRole('button',{name:'Assisted Combat'}).click();
  assert.match(await acPage.locator('.ar-combat-assist-dialog').innerText(),/Hollowroot Guardian/);
  await acPage.locator('#ar-combat-confirm').check();
  await acPage.locator('#ar-combat-enemy-count').selectOption('1');
  await acPage.getByRole('button',{name:'Stage selected combatants'}).click();
  const guardianStage=await acState();
  assert.equal(guardianStage.combat.participants.length,1);
  assert.equal(guardianStage.combat.participants[0].hp,32);
  assert.equal(guardianStage.combat.participants[0].ac,12);
  assert.match(guardianStage.combat.participants[0].notes,/Initiative modifier -1 \(not rolled\)/);
  assert.equal(guardianStage.combat.active,false);
  // Party-size scaling is calculated from active unique IDs, not merely the checkbox.
  assert.deepEqual(await acPage.evaluate(()=>{
    const original=db.pcs;
    const six=christmasCombatPreset('guardian').hp;
    db.pcs=original.slice(0,3);
    const three=christmasCombatPreset('guardian').hp;
    db.pcs=original.slice(0,4);
    const base=christmasCombatPreset('guardian').hp;
    db.pcs=original;
    return [six,three,base];
  }),[32,18,26]);
  await acPage.evaluate(()=>goto('runner'));
  await acPage.evaluate(()=>{
    db.combat={name:'New Encounter',round:1,turn:0,active:false,participants:[],history:[]};
    save();adventureRunnerGo(0);
  });
  await acPage.getByRole('button',{name:'Assisted Combat'}).click();
  assert.equal(await acPage.getByRole('button',{name:'Stage selected combatants'}).count(),0,
    'Narrative scene cannot auto-create invented combatants');
  await acPage.getByRole('button',{name:'Stay in Adventure Runner'}).click();
  await acPage.evaluate(()=>adventureRunnerGo(3));
  await acPage.locator('#ar-readAloud').fill('UNSAVED SCENE MUST SURVIVE');
  await acPage.evaluate(()=>{
   const orig=Storage.prototype.setItem;
   window.__restoreCombatStorage=()=>{Storage.prototype.setItem=orig;};
   Storage.prototype.setItem=function(key,value){
     if(key==='shattered-hive-v1')throw new Error('Simulated quota error');
     return orig.call(this,key,value);
   };
  });
  await acPage.getByRole('button',{name:'Assisted Combat'}).click();
  assert.equal(await acPage.locator('.ar-combat-assist-dialog').count(),0,'Failed draft save blocks combat preview');
  assert.equal(await acPage.locator('#ar-readAloud').inputValue(),'UNSAVED SCENE MUST SURVIVE');
  await acPage.evaluate(()=>window.__restoreCombatStorage());
  await acPage.getByRole('button',{name:'Assisted Combat'}).click();
  assert.equal(await acPage.locator('.ar-combat-assist-dialog').count(),1);
  await acPage.getByRole('button',{name:'Stay in Adventure Runner'}).click();
  assert.deepEqual(acErrors,[],'Assisted Combat has no browser JS errors');
  await acCtx.close();


  // Phase 4 DM party dashboard: single live-sheet source; no synthetic data leaves browser.
  const partyCtx=await browser.newContext({viewport:{width:1360,height:900}});
  const partyP=await partyCtx.newPage(),partyErrors=[];
  partyP.on('pageerror',e=>partyErrors.push(e.message));
  partyP.on('dialog',d=>{void d.accept().catch(()=>{});});
  await partyP.goto('http://127.0.0.1:8767/index.html');
  await partyP.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    const names=['Vismund Cygnus','David','Snoop Bugg','Dr. Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
    const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
    const species=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
    d.pcs=names.map((name,i)=>({id:'party-dashboard-'+i,name,class:classes[i],species:species[i],
      background:'Synthetic',level:1,hp:10+i,maxHp:12+i,ac:13+i,status:'Active',
      notes:'PRIVATE CHARACTER BACKSTORY '+i}));
    d.sheets=Object.fromEntries(d.pcs.map((p,i)=>[p.id,{
      ...defaultSheet(p),scores:{...defaultSheet(p).scores,DEX:14},currentHp:10+i,maxHp:12+i,ac:13+i,tempHp:i===1?3:0,
      conditions:i===2?'Poisoned':'',inspiration:i===4,
      spellSlots:i===0?{'1':2}:i===3?{'1':1}:{},
      notes:'SECRET SHEET NOTE '+i,features:'PRIVATE CLASS FEATURES '+i
    }]));
    d.combat={name:'Synthetic encounter',round:1,turn:0,active:true,
      participants:[{id:'combat-david',pcId:'party-dashboard-1',name:'David',kind:'PC',
        hp:4,maxHp:13,init:17,ac:14,conditions:['Prone']}],history:[]};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await partyP.reload();
  await partyP.evaluate(()=>goto('runner'));
  const partyState=()=>partyP.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const partyBefore=await partyState();
  const panel=partyP.locator('.ar-party-dashboard');
  assert.equal(await panel.count(),1,'Party dashboard is integrated into the Adventure Runner');
  await panel.locator('summary').click();
  assert.equal(await panel.locator('.ar-party-tile').count(),6,'Exactly six canonical heroes are shown');
  assert.match(await panel.innerText(),/Vismund Cygnus/);
  assert.match(await panel.innerText(),/Jawshua Red Hawk/);
  assert.match(await panel.innerText(),/L1: 2 left/);
  assert.match(await panel.innerText(),/No slots recorded/);
  assert.match(await panel.innerText(),/Poisoned/);
  assert.match(await panel.innerText(),/Heroic Inspiration/);
  assert.match(await panel.innerText(),/different from sheet; not auto-synced/);
  assert.doesNotMatch(await panel.innerText(),/PRIVATE CHARACTER BACKSTORY|SECRET SHEET NOTE|PRIVATE CLASS FEATURES/);
  assert.deepEqual(await partyState(),partyBefore,'Opening the dashboard does not alter any campaign state');
  await partyP.evaluate(()=>{db.sheets['party-dashboard-0'].currentHp=6;save();render();});
  await partyP.locator('.ar-party-dashboard summary').click();
  assert.match(await partyP.locator('.ar-party-dashboard').innerText(),/HP 6 \/ 12/,
    'Dashboard reads updated sheet HP rather than an independent copy');
  await partyP.getByRole('button',{name:'Open Hero Introductions'}).click();
  await partyP.locator('#ar-transition-decisions').check();
  await partyP.locator('#ar-transition-combat').check();
  await partyP.getByRole('button',{name:'Confirm next scene'}).click();
  assert.equal(await partyP.locator('.ar-party-dashboard').count(),1,'Party dashboard is also available in prologues');
  await partyP.locator('.ar-party-dashboard summary').click();
  await partyP.locator('.ar-party-tile').nth(0).getByRole('button',{name:'View character sheet'}).click();
  assert.equal(await partyP.evaluate(()=>page),'sheet');
  assert.equal(await partyP.evaluate(()=>currentSheetPC()?.id),'party-dashboard-0',
    'Sheet shortcut selects the requested PC');
  const partyAfter=await partyState();
  assert.deepEqual(partyAfter.pcs,partyBefore.pcs);
  assert.deepEqual(partyAfter.combat,partyBefore.combat);
  assert.deepEqual(partyAfter.decisions,partyBefore.decisions);
  assert.deepEqual(partyAfter.maps,partyBefore.maps);
  assert.equal(partyAfter.campaign.session,0);
  assert.deepEqual(partyErrors,[],'No dashboard JavaScript errors');
  await partyCtx.close();


  // DM NPC Dialogue Assistant — script-only, archived lore opt-in, and no writes.
  const npcCtx=await browser.newContext({viewport:{width:1360,height:900}});
  const npcPage=await npcCtx.newPage(),npcErrors=[];
  npcPage.on('pageerror',e=>npcErrors.push(e.message));
  npcPage.on('dialog',d=>{void d.accept().catch(()=>{});});
  await npcPage.goto('http://127.0.0.1:8767/index.html');
  await npcPage.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=[{id:'npc-test-hero',name:'Fictional Hero',class:'Fighter',species:'Antfolk',status:'Active',level:1}];
    d.adventureScriptDraft ||= {adventureId:'vesper-adventure-1',scenes:{}};
    d.adventureScriptDraft.adventureId='vesper-adventure-1';
    d.adventureScriptDraft.scenes ||= {};
    const id='a1-scene-01';
    d.adventureScriptDraft.scenes[id] ||= {};
    d.adventureScriptDraft.scenes[id].npcDialogue='Mayor Maribel: Welcome! <img src=x onerror=alert(1)> What would you like to know?';
    d.adventureScriptDraft.scenes[id].clues='SECRET CLUE only if a player asks a question';
    d.adventureScriptDraft.scenes[id].choices='The player may refuse to speak';
    d.adventureScriptDraft.scenes[id].checks='Optional Insight DC 10';
    d.adventureScriptDraft.scenes[id].dmNotes='Do not predetermine a response';
    d.npcs=[{id:'archived-npc',name:'Professor Chirpwick',species:'Cricket',
      role:'Archived royal musician',location:'Old Root Tunnel',relationship:'Unknown',
      notes:'Legacy notes <img src=x onerror=alert(1)>',
      secret:'ARCHIVED SECRET - not canon <img src=x onerror=alert(1)>'}];
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await npcPage.reload();
  await npcPage.evaluate(()=>goto('runner'));
  const npcRead=()=>npcPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const npcBefore=await npcRead();
  const assistant=npcPage.locator('.ar-npc-dialogue');
  assert.equal(await assistant.count(),1,'NPC assistant is mounted in Adventure Runner');
  await assistant.locator('> summary').click();
  assert.match(await assistant.innerText(),/Mayor Maribel: Welcome!/);
  assert.match(await assistant.innerText(),/If a player asks for help/);
  assert.match(await assistant.innerText(),/If a player is suspicious/);
  assert.equal(await assistant.locator('img').count(),0,'Untrusted script cannot inject HTML');
  const privateGuide=assistant.locator('.ar-npc-private').first();
  assert.equal(await privateGuide.evaluate(el=>el.open),false,'DM clue boundaries are collapsed by default');
  await privateGuide.locator('summary').click();
  assert.match(await privateGuide.innerText(),/SECRET CLUE only if a player asks a question/);
  assert.match(await privateGuide.innerText(),/The player may refuse to speak/);
  const library=assistant.locator('.ar-npc-private').nth(1);
  assert.equal(await library.evaluate(el=>el.open),false,'Legacy NPC lookup hidden by default');
  await library.locator('summary').click();
  assert.match(await library.innerText(),/earlier Aurelia\/Mycora campaign draft/);
  assert.match(await library.innerText(),/No full-name match/);
  await assistant.locator('#ar-npc-dialogue-select').selectOption('archived-npc');
  assert.match(await assistant.locator('#ar-npc-dialogue-record').innerText(),/Professor Chirpwick/);
  const npcSecret=assistant.locator('#ar-npc-dialogue-record details');
  assert.equal(await npcSecret.count(),1);
  assert.equal(await npcSecret.evaluate(el=>el.open),false,'Archived NPC secret is collapsed by default');
  assert.equal(await assistant.locator('img').count(),0,'Existing record strings are HTML escaped');
  assert.deepEqual(await npcRead(),npcBefore,'NPC dialogue lookup must not persist state or change the active story');
  // Prologue and the gathering must expose the same assistant while respecting original scene scripts.
  await npcPage.evaluate(()=>christmasIntroGo('gathering'));
  assert.equal(await npcPage.locator('.ar-npc-dialogue').count(),1);
  await npcPage.locator('.ar-npc-dialogue > summary').click();
  assert.match(await npcPage.locator('.ar-npc-dialogue').innerText(),/Approved scene dialogue/);
  assert.deepEqual((await npcRead()).decisions,npcBefore.decisions);
  assert.equal((await npcRead()).campaign.session,0);
  assert.deepEqual(npcErrors,[],'No NPC dialogue panel JavaScript errors');
  await npcCtx.close();


  // Phase 6: explicitly recorded play events, preview, approval and safe recovery.
  const journalCtx=await browser.newContext({viewport:{width:1360,height:900}});
  const journalPage=await journalCtx.newPage(),journalErrors=[];
  journalPage.on('pageerror',e=>journalErrors.push(e.message));
  journalPage.on('dialog',d=>{void d.accept().catch(()=>{});});
  await journalPage.goto('http://127.0.0.1:8767/index.html');
  await journalPage.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=Array.from({length:6},(_,i)=>({id:'journal-fake-'+i,name:'Synthetic Hero '+i,
      species:'Antfolk',class:'Fighter',level:1,status:'Active'}));
    d.sessionCommandSessionId='vesper-session-1';
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await journalPage.reload();
  const journalRead=()=>journalPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const journalInitial=await journalRead();
  await journalPage.evaluate(()=>goto('runner'));
  const journalPanel=journalPage.locator('.dm-journal');
  assert.equal(await journalPanel.count(),1,'Journal is available in Adventure Runner');
  await journalPanel.locator('summary').first().click();
  assert.match(await journalPanel.innerText(),/No played events recorded yet/);
  assert.equal(await journalPanel.getByRole('button',{name:'Preview Recap'}).isDisabled(),true,
    'Planned story alone never produces a playable recap');
  assert.deepEqual(await journalRead(),journalInitial,'Opening a journal never changes campaign state');
  await journalPanel.locator('#dm-journal-kind').selectOption('choice');
  await journalPanel.locator('#dm-journal-text').fill('The party decided to help a lost bug. <img src=x onerror=alert(1)>');
  await journalPanel.getByRole('button',{name:'Record Event'}).click();
  let journalState=await journalRead();
  assert.equal(journalState.sessionJournal.sessions['vesper-session-1'].entries.length,1);
  assert.equal(journalState.sessionJournal.sessions['vesper-session-1'].entries[0].kind,'choice');
  assert.equal(journalState.sessionJournal.sessions['vesper-session-1'].entries[0].scene,'Welcome to Hearthhollow');
  assert.equal(await journalPage.locator('.dm-journal img').count(),0,'Recorded notes must be escaped');
  assert.deepEqual(journalState.decisions,journalInitial.decisions,'Journal must not invent Player Decisions');
  assert.deepEqual(journalState.sessions,journalInitial.sessions,'Journal must not mark a session played');
  assert.deepEqual(journalState.pcs,journalInitial.pcs,'Journal must not modify character sheets');
  await journalPage.locator('.dm-journal summary').first().click();
  await journalPage.locator('.dm-journal').getByRole('button',{name:'Preview Recap'}).click();
  assert.match(await journalPage.locator('.dm-journal-recap pre').innerText(),/The party decided to help a lost bug/);
  assert.doesNotMatch(await journalPage.locator('.dm-journal-recap pre').innerText(),/King Vesper|Maestro Moldric/,
    'Unplayed scripted secrets must not be inserted in a recap');
  assert.equal((await journalRead()).sessionJournal.sessions['vesper-session-1'].approved,null);
  await journalPage.getByRole('button',{name:'Approve Recap'}).click();
  assert.equal((await journalRead()).sessionJournal.sessions['vesper-session-1'].approved,null,
    'Approval requires the DM review checkbox');
  await journalPage.locator('#dm-journal-approve').check();
  await journalPage.getByRole('button',{name:'Approve Recap'}).click();
  const approved=(await journalRead()).sessionJournal.sessions['vesper-session-1'].approved;
  assert.match(approved.text,/Previously on The Shattered Hive/);
  assert.equal(approved.revision,1);
  await journalPage.reload();
  await journalPage.evaluate(()=>goto('runner'));
  await journalPage.locator('.dm-journal summary').first().click();
  assert.match(await journalPage.locator('.dm-journal-approved summary').innerText(),/Previously approved recap/);
  await journalPage.locator('#dm-journal-kind').selectOption('followup');
  await journalPage.locator('#dm-journal-text').fill('The heroes still need to locate the missing lantern.');
  await journalPage.getByRole('button',{name:'Record Event'}).click();
  await journalPage.locator('.dm-journal summary').first().click();
  assert.match(await journalPage.locator('.dm-journal-approved summary').innerText(),/outdated/);
  const twoEntries=await journalRead();
  assert.equal(twoEntries.sessionJournal.sessions['vesper-session-1'].entries.length,2);
  assert.deepEqual(twoEntries.sessionJournal.sessions['vesper-session-1'].approved,approved,
    'Adding a new event must not silently replace an approved recap');
  await journalPage.evaluate(()=>christmasIntroGo('gathering'));
  assert.equal(await journalPage.locator('.dm-journal').count(),1,'Journal also appears in gathering');
  await journalPage.locator('.dm-journal summary').first().click();
  await journalPage.locator('#dm-journal-kind').selectOption('npc');
  await journalPage.locator('#dm-journal-text').fill('The group spoke with the mayor.');
  await journalPage.getByRole('button',{name:'Record Event'}).click();
  const gathering=(await journalRead()).sessionJournal.sessions['vesper-session-1'].entries.at(-1);
  assert.equal(gathering.scene,'The Six Heroes Gather');
  await journalPage.locator('.dm-journal summary').first().click();
  // Simulate storage failure, ensuring failed entries never replace saved journal data.
  const beforeQuota=await journalRead();
  await journalPage.locator('#dm-journal-kind').selectOption('clue');
  await journalPage.locator('#dm-journal-text').fill('DO NOT SAVE THIS CLUE');
  await journalPage.evaluate(()=>{
    const prior=Storage.prototype.setItem;
    window.__undoJournalQuota=()=>{Storage.prototype.setItem=prior;};
    Storage.prototype.setItem=function(k,v){if(k==='shattered-hive-v1')throw Error('Simulated quota');return prior.call(this,k,v);};
  });
  await journalPage.getByRole('button',{name:'Record Event'}).click();
  assert.equal(await journalPage.locator('#dm-journal-text').inputValue(),'DO NOT SAVE THIS CLUE');
  assert.deepEqual(await journalRead(),beforeQuota,'Storage failure must not modify persisted journal');
  await journalPage.evaluate(()=>window.__undoJournalQuota());
  await journalPage.getByRole('button',{name:'Record Event'}).click();
  assert.equal((await journalRead()).sessionJournal.sessions['vesper-session-1'].entries.at(-1).text,'DO NOT SAVE THIS CLUE');
  const beforeDeletion=await journalRead();
  await journalPage.locator('.dm-journal summary').first().click();
  await journalPage.locator('.dm-journal-entry').first().getByRole('button',{name:'Delete recorded event'}).click();
  const afterDeletion=await journalRead();
  assert.equal(afterDeletion.sessionJournal.sessions['vesper-session-1'].entries.length,3);
  assert.deepEqual(afterDeletion.decisions,beforeDeletion.decisions);
  assert.deepEqual(afterDeletion.sessions,beforeDeletion.sessions);
  assert.deepEqual(afterDeletion.maps,beforeDeletion.maps);
  assert.deepEqual(afterDeletion.combat,beforeDeletion.combat);
  assert.equal(afterDeletion.campaign.session,0);
  assert.deepEqual(journalErrors,[],'No session-journal JS errors');
  await journalCtx.close();


  // FINAL DM COCKPIT ACCEPTANCE: a single synthetic six-hero playthrough connecting
  // guarded scenes, preparation, combat, party, NPC reference, journal and HDMI TV.
  // No Supabase requests, no real credentials or live campaign writes.
  const qaContext=await browser.newContext({viewport:{width:1920,height:1080}});
  const qaPage=await qaContext.newPage(),qaErrors=[],qaBlockedRemote=[];
  qaPage.on('pageerror',error=>qaErrors.push(error.message));
  qaPage.on('dialog',dialog=>{void dialog.accept().catch(()=>{});});
  await qaContext.route(/https?:\/\/[^/]+\.supabase\.co\//,route=>{
    qaBlockedRemote.push(route.request().url());
    return route.abort();
  });
  await qaPage.goto('http://127.0.0.1:8767/index.html');
  await qaPage.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    const names=['Vismund Cygnus','David','Snoop Bugg','Dr. Newton Sparknic','Mister Potts','Jawshua Red Hawk'];
    const classes=['Wizard','Rogue','Warlock','Ranger','Paladin','Fighter'];
    const kinds=['Spiderkin','Mantisborn','Spiderkin','Firefly Folk','Beetlekin','Antfolk'];
    d.pcs=names.map((name,i)=>({id:'acceptance-hero-'+i,name,class:classes[i],
      species:kinds[i],level:1,status:'Active',hp:12+i,maxHp:12+i,ac:13+i,
      notes:'ACCEPTANCE PRIVATE PC NOTE '+i}));
    d.sheets=Object.fromEntries(d.pcs.map((p,i)=>[p.id,{...defaultSheet(p),
      currentHp:p.hp,maxHp:p.maxHp,ac:p.ac,spellSlots:i===0?{'1':2}:{},
      notes:'ACCEPTANCE PRIVATE SHEET NOTE '+i}]));
    d.combat={name:'New Encounter',round:1,turn:0,active:false,participants:[],history:[]};
    d.sessionCommandSessionId='vesper-session-1';
    // No default saved ten-scene DM script is bundled. Provide synthetic
    // narration for this isolated rehearsal; the real DM must verify their drafts.
    d.adventureScriptDraft={adventureId:'vesper-adventure-1',scenes:Object.fromEntries(
      Array.from({length:10},(_,i)=>['a1-scene-'+String(i+1).padStart(2,'0'),{
        readAloud:'ACCEPTANCE ONLY: Story scene '+(i+1)+' opens under the moonlit garden roots.',
        npcDialogue:'Fictional narrator '+(i+1)+': What do you do?',
        choices:'Ask the players; do not force a decision.',
        clues:'DM ONLY: Synthetic private clue '+(i+1)
      }]))};
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await qaPage.reload();
  const qaRead=()=>qaPage.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  await qaPage.evaluate(()=>goto('runner'));
  const qaBaseline=await qaRead();
  assert.equal(qaBaseline.pcs.length,6);
  assert.equal(qaBaseline.campaign.session,0);
  assert.equal(qaBaseline.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');

  // Guided navigation: six solo introductions -> gathering -> first scene.
  await guardedClick(qaPage,qaPage.getByRole('button',{name:'Open Hero Introductions'}));
  assert.equal(await qaPage.locator('.ar-scene').count(),7);
  for(let i=0;i<7;i++){
    if(i>0)await guardedClick(qaPage,qaPage.locator('.ar-scene').nth(i));
    assert.equal(await qaPage.locator('.ar-party-dashboard').count(),1);
    assert.equal(await qaPage.locator('.ar-npc-dialogue').count(),1);
    assert.equal(await qaPage.locator('.dm-journal').count(),1);
    assert.ok((await qaPage.locator('#ar-readAloud').inputValue()).length>40,
      'Each of the 7 introduction/gathering scenes has usable narration');
  }
  await guardedClick(qaPage,qaPage.getByRole('button',{name:'Continue to original Scene 1'}).first());
  assert.equal(await qaPage.locator('.ar-scene').count(),10);

  // All ten scenes, with each DM Cockpit feature available on the same screen.
  let stagedCombatSnapshot=null;
  for(let i=0;i<10;i++){
    if(i>0)await guardedClick(qaPage,qaPage.locator('.ar-scene').nth(i));
    assert.equal(await qaPage.locator('.ar-party-dashboard').count(),1);
    assert.equal(await qaPage.locator('.ar-npc-dialogue').count(),1);
    assert.equal(await qaPage.locator('.dm-journal').count(),1);
    assert.ok((await qaPage.locator('#ar-readAloud').inputValue()).length>30);
    await qaPage.getByRole('button',{name:'Prepare Scene',exact:true}).click();
    assert.equal(await qaPage.locator('.ar-prep-dialog').count(),1);
    await qaPage.getByRole('button',{name:'Return to scene'}).click();
    await qaPage.getByRole('button',{name:'Assisted Combat'}).click();
    assert.equal(await qaPage.locator('.ar-combat-assist-dialog').count(),1);
    if([1,2,5].includes(i))assert.equal(await qaPage.getByRole('button',{name:'Stage selected combatants'}).count(),0,'Social, rescue and Pip scenes have no enemy preset');
    if(i===3){
      await qaPage.locator('#ar-combat-enemy-count').selectOption('2');
      await qaPage.locator('#ar-combat-include-party').check();
      await qaPage.locator('#ar-combat-confirm').check();
      await qaPage.getByRole('button',{name:'Stage selected combatants'}).click();
      assert.equal(await qaPage.evaluate(()=>page),'combat');
      stagedCombatSnapshot=(await qaRead()).combat;
      assert.equal(stagedCombatSnapshot.participants.length,8);
      assert.ok(stagedCombatSnapshot.participants.filter(x=>x.kind==='Enemy').every(x=>x.hp===7&&x.ac===12));
      assert.equal(stagedCombatSnapshot.active,false,'DM must initiate combat separately');
      assert.ok(stagedCombatSnapshot.participants.every(x=>x.init===0));
      await qaPage.evaluate(()=>goto('runner'));
    }else{
      await qaPage.getByRole('button',{name:'Stay in Adventure Runner'}).click();
    }
    if(i===3){
      await qaPage.locator('.dm-journal > summary').click();
      await qaPage.locator('#dm-journal-kind').selectOption('choice');
      await qaPage.locator('#dm-journal-text').fill('The six heroes chose to protect the tiny traveler.');
      await qaPage.getByRole('button',{name:'Record Event'}).click();
      await qaPage.locator('.dm-journal > summary').click();
      await qaPage.getByRole('button',{name:'Preview Recap'}).click();
      assert.match(await qaPage.locator('.dm-journal-recap pre').innerText(),/six heroes chose/);
      await qaPage.locator('#dm-journal-approve').check();
      await qaPage.getByRole('button',{name:'Approve Recap'}).click();
    }
  }
  const qaAfterScenes=await qaRead();
  assert.deepEqual(qaAfterScenes.pcs,qaBaseline.pcs,'Character records never changed');
  assert.deepEqual(qaAfterScenes.sheets,qaBaseline.sheets,'Character sheets never changed');
  assert.deepEqual(qaAfterScenes.decisions,qaBaseline.decisions,'No decisions automatically decided');
  assert.deepEqual(qaAfterScenes.maps,qaBaseline.maps,'Scene preparation never changes maps');
  assert.deepEqual(qaAfterScenes.combat,stagedCombatSnapshot,'Story progress never overwrites staged combat');
  assert.equal(qaAfterScenes.campaign.session,0);
  assert.equal(qaAfterScenes.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(qaAfterScenes.sessionJournal.sessions['vesper-session-1'].entries.length,1);
  assert.match(qaAfterScenes.sessionJournal.sessions['vesper-session-1'].approved.text,/tiny traveler/);
  assert.doesNotMatch(qaAfterScenes.sessionJournal.sessions['vesper-session-1'].approved.text,
    /ACCEPTANCE PRIVATE|King Vesper|Queen Aurelia/);


  // Map-to-TV handoff in the same rehearsal. Everything here is synthetic and
  // intentionally changed by the DM, not by passive scene preparation.
  await qaPage.evaluate(()=>{
    const ms=mapState();
    mapTopDownChristmasTreeAddPure(ms);
    const m=ms.scenes.find(x=>x.id==='caper-tree-base-orthographic-v1');
    if(!m)throw Error('Approved Christmas Tree map is missing');
    ms.active=m.id;ms.viewMode='dm';ms.fogTool='off';
    m.playerShared=false;m.fogVision2=false;m.autoRevealOnPcMove=true;m.revealed=[];
    m.dmMarkers=[{id:'acceptance-private-marker',x:14,y:14,label:'ACCEPTANCE PRIVATE DM MARKER'}];
    m.tokens=db.pcs.map((p,i)=>({id:'qa-hero-token-'+i,kind:'pc',ref:p.id,name:p.name,x:2+i,y:2}));
    m.tokens.push({id:'qa-private-enemy',kind:'monster',name:'ACCEPTANCE PRIVATE MONSTER',x:14,y:14});
    save();goto('maps');
  });
  assert.equal(await qaPage.evaluate(()=>livePlayerSnapshot().scene),null,
    'Map must remain unshared until DM explicitly approves it');
  const qaFog=await qaPage.evaluate(()=>{
    const m=currentMap();
    m.playerShared=true;
    mapMove(m.tokens[0],5,2);
    const snap=livePlayerSnapshot();
    return {id:m.id,hasScene:!!snap.scene,revealed:m.revealed.length,
      movedCell:m.revealed.includes(mapIndex(m,5,2)),
      privateEnemy:snap.scene.tokens.some(t=>t.id==='qa-private-enemy'),
      serialized:JSON.stringify(snap)};
  });
  assert.ok(qaFog.hasScene&&qaFog.revealed>0&&qaFog.movedCell,
    'Shared map must reveal explored tiles after DM token movement');
  assert.equal(qaFog.privateEnemy,false,'Hidden enemies never appear on player maps');
  assert.doesNotMatch(qaFog.serialized,/ACCEPTANCE PRIVATE DM MARKER|ACCEPTANCE PRIVATE MONSTER|ACCEPTANCE PRIVATE PC NOTE/);

  // HDMI-style second tab and privacy boundary; no physical television is claimed.
  const tvPage=await qaContext.newPage();
  tvPage.on('pageerror',e=>qaErrors.push(e.message));
  const qaSession=await qaPage.evaluate(()=>liveSessionId());
  await tvPage.goto('http://127.0.0.1:8767/player-display.html#session='+qaSession);
  await qaPage.evaluate(()=>window.SHLive.publish());
  await tvPage.waitForFunction(()=>document.querySelectorAll('.party-card').length===6);
  assert.equal(await tvPage.locator('.party-card').count(),6);
  const tvText=await tvPage.locator('body').innerText();
  assert.match(tvText,/Vismund Cygnus/);
  assert.doesNotMatch(tvText,/tiny traveler|ACCEPTANCE PRIVATE|King Vesper|Queen Aurelia/,
    'Player TV never receives DM journal, secrets or script text');

  // Save-failure recovery in the same playthrough: stop navigation and retain text.
  await qaPage.evaluate(()=>goto('runner'));
  await qaPage.locator('#ar-readAloud').fill('ACCEPTANCE UNSAVED NARRATION');
  await qaPage.evaluate(()=>{
    const prior=Storage.prototype.setItem;
    window.__acceptRestore=()=>{Storage.prototype.setItem=prior};
    Storage.prototype.setItem=function(k,v){if(k==='shattered-hive-v1')throw Error('quota test');return prior.call(this,k,v)};
  });
  await qaPage.locator('.ar-scene').nth(8).click();
  assert.equal(await qaPage.locator('.ar-transition-dialog').count(),0,
    'Cannot switch scenes if draft save fails');
  assert.equal(await qaPage.locator('#ar-readAloud').inputValue(),'ACCEPTANCE UNSAVED NARRATION');
  await qaPage.evaluate(()=>window.__acceptRestore());
  await guardedClick(qaPage,qaPage.locator('.ar-scene').nth(8));
  assert.equal((await qaRead()).adventureScriptDraft.scenes['a1-scene-10'].readAloud,
    'ACCEPTANCE UNSAVED NARRATION');
  await qaPage.reload();
  await qaPage.evaluate(()=>goto('runner'));
  const qaAfterReload=await qaRead();
  assert.deepEqual(qaAfterReload.pcs,qaBaseline.pcs);
  assert.deepEqual(qaAfterReload.decisions,qaBaseline.decisions);
  assert.equal(qaAfterReload.sessionJournal.sessions['vesper-session-1'].approved.text,
    qaAfterScenes.sessionJournal.sessions['vesper-session-1'].approved.text);
  assert.equal(qaAfterReload.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(await qaPage.evaluate(()=>window.SHCloud?.isLinked?.()),false);
  assert.deepEqual(qaErrors,[],'Combined acceptance had no uncaught browser errors');
  await qaContext.close();
  console.log('PASS: six-phase DM Cockpit integrated acceptance; 6 heroes + gathering + 10 scenes, preparation, combat, journal, TV, save recovery and unchanged live progress');


  // Evergarden shops and currency: independent synthetic players, no private campaign data.
  const merchantCtx=await browser.newContext({viewport:{width:1440,height:900}});
  await merchantCtx.route(/https?:\/\/[^/]+\.supabase\.co\//,r=>r.abort());
  const mp=await merchantCtx.newPage(),merchantErrors=[];let dismissMerchantConfirm=false;
  mp.on('pageerror',e=>merchantErrors.push(e.message));
  mp.on('dialog',d=>{if(d.type()==='confirm'&&dismissMerchantConfirm){dismissMerchantConfirm=false;void d.dismiss().catch(()=>{});}else void d.accept().catch(()=>{});});
  await mp.goto('http://127.0.0.1:8767/index.html');
  await mp.evaluate(()=>{
    const d=JSON.parse(localStorage.getItem('shattered-hive-v1'));
    d.pcs=[{id:'money-test-a',name:'Synthetic Amber Hero',class:'Fighter',species:'Antfolk',level:1,status:'Active'},{id:'money-test-b',name:'Synthetic Shell Hero',class:'Wizard',species:'Spiderkin',level:12,status:'Active'}];
    d.sheets={'money-test-a':{...defaultSheet(d.pcs[0]),inventory:'Private original gear. Total starting currency: 13 GP.'},'money-test-b':{...defaultSheet(d.pcs[1]),inventory:'Private second gear. Total starting currency: 24 GP.'}};
    delete d.evergardenCommerce;
    localStorage.setItem('shattered-hive-v1',JSON.stringify(d));
  });
  await mp.reload();
  const mr=()=>mp.evaluate(()=>JSON.parse(localStorage.getItem('shattered-hive-v1')));
  const merchantBefore=await mr();
  await mp.evaluate(()=>goto('shops'));
  assert.match(await mp.locator('.merchant-page').innerText(),/Amber Marks, Shells and Seeds/);
  assert.equal(await mp.locator('#merchant-shop option').count(),10,'Ten named stores');
  assert.match(await mp.locator('.merchant-profile').innerText(),/Bramble Crust/);
  assert.equal(await mp.getByRole('img',{name:'Portrait of Bramble Crust'}).count(),1);
  const sprite=await mp.evaluate(async()=>{
    const p=document.querySelector('[data-merchant-portrait="bakery"]');
    const style=getComputedStyle(p,'::after');
    const image=new Image();
    const raw=style.backgroundImage;
    image.src=raw.slice(5,-2);
    await image.decode();
    return {width:image.naturalWidth,height:image.naturalHeight,size:style.backgroundSize};
  });
  assert.deepEqual(sprite,{width:1448,height:1086,size:'400% 300%'},'Optimized original portrait image must actually decode');
  // Level-12 synthetic hero can inspect the entire catalog; switch back for Level-1 checks.
  await mp.locator('#merchant-hero').selectOption('money-test-b');
  const portraitPositions=[],describedGoods=new Set();
  for(const id of ['bakery','workshop','apothecary','market','provisions','inn','tea','tools','weavers','food']){
    await mp.locator('#merchant-shop').selectOption(id);
    const art=mp.locator('[data-merchant-portrait="'+id+'"]');
    assert.equal(await art.count(),1,'Each shop has one specific portrait');
    portraitPositions.push(await art.evaluate(el=>getComputedStyle(el,'::after').backgroundPosition));
    const listed=await mp.locator('.merchant-stock-list .merchant-item-info').evaluateAll(els=>els.map(el=>({id:el.dataset.item,text:el.querySelector('.merchant-item-detail').textContent,hidden:el.querySelector('.merchant-item-detail').hidden})));
    assert.ok(listed.every(x=>x.text.length>90&&x.text.includes('Use:')&&x.text.includes('Rules & limits:')&&x.hidden),'Every stock item has initially closed, useful detail');
    for(const x of listed)describedGoods.add(x.id);
  }
  assert.equal(new Set(portraitPositions).size,10,'No duplicate portraits from sprite positions');
  const catalogKeys=await mp.evaluate(()=>Object.keys(SHMerchants.model.GOODS).sort());
  assert.equal(catalogKeys.length,35);
  assert.deepEqual([...describedGoods].sort(),catalogKeys,'All goods and services have rendered descriptions');
  await mp.locator('#merchant-hero').selectOption('money-test-a');
  await mp.locator('#merchant-shop').selectOption('workshop');
  assert.equal(await mp.locator('.merchant-stock-list [data-item="armor"]').count(),0,'Level 3 stock and description are absent from the DOM at Level 1');
  assert.equal(await mp.locator('#merchant-stock-item option[value="armor"]').count(),0,'Level 3 stock-management option is absent at Level 1');
  const dagger=mp.locator('.merchant-stock-list [data-item="dagger"]');
  const daggerName=dagger.locator('button'),daggerDetail=dagger.locator('.merchant-item-detail');
  await daggerName.hover();
  assert.equal(await daggerDetail.isVisible(),true);
  assert.equal(await daggerName.getAttribute('aria-expanded'),'true');
  assert.match(await daggerDetail.innerText(),/1d4 piercing damage/);
  assert.match(await daggerDetail.innerText(),/No poison/);
  await mp.locator('.merchant-profile h3').hover();
  assert.equal(await daggerDetail.isVisible(),false,'Pointer exit closes unpinned description');
  await daggerName.focus();
  assert.equal(await daggerDetail.isVisible(),true,'Keyboard focus opens description');
  await daggerName.press('Escape');
  assert.equal(await daggerDetail.isVisible(),false,'Escape dismisses description');
  await daggerName.press('Enter');
  assert.equal(await daggerDetail.isVisible(),true,'Keyboard activation pins description');
  await daggerName.press('Enter');
  assert.equal(await daggerDetail.isVisible(),false,'Second activation closes description');
  await mp.locator('#merchant-shop').selectOption('apothecary');
  await mp.locator('.merchant-stock-list [data-item="potion"] button').hover();
  assert.match(await mp.locator('.merchant-stock-list [data-item="potion"] .merchant-item-detail').innerText(),/2d4 \+ 2 HP/);
  await mp.locator('.merchant-profile h3').hover();
  await mp.locator('#merchant-shop').selectOption('bakery');
  assert.deepEqual(await mr(),merchantBefore,'Browsing stores and their portraits is read-only');
  assert.equal(await mp.locator('#merchant-start-am').inputValue(),'13');
  dismissMerchantConfirm=true;
  await mp.getByRole('button',{name:'Confirm opening balance'}).click();
  assert.equal((await mr()).evergardenCommerce,undefined,'Canceled opening does not create a wallet');
  await mp.getByRole('button',{name:'Initialize all 2 uninitialized approved purses'}).click();
  const opened=await mr();
  assert.equal(opened.evergardenCommerce.purses[0].seeds,1300);
  assert.equal(opened.evergardenCommerce.purses[1].seeds,2400);
  assert.deepEqual(opened.sheets,merchantBefore.sheets);
  assert.match(await mp.locator('.merchant-balance').innerText(),/13 AM · 0 SH · 0 SD/);
  // Inspect every unlocked tier and each store using disposable in-memory hero levels.
  // The real campaign is never involved; restore the synthetic fixture before trading.
  const levelMatrix=await mp.evaluate(()=>{
    const model=SHMerchants.model,hero=db.pcs.find(p=>p.id==='money-test-b'),original=hero.level,rows=[];
    try{
      for(const level of [1,2,3,4,5,7,8,9,10,11,12]){
        hero.level=level;SHMerchants.setHero(hero.id);
        for(const shop of model.SHOPS){
          SHMerchants.setShop(shop.id);
          const expected=Object.keys(shop.items).filter(id=>model.GOODS[id][3]<=level);
          const ids=Array.from(document.querySelectorAll('.merchant-stock-list .merchant-item-info'),el=>el.dataset.item);
          const edit=Array.from(document.querySelectorAll('#merchant-stock-item option'),el=>el.value);
          const buy=Array.from(document.querySelectorAll('#merchant-buy-item option'),el=>el.value).filter(Boolean);
          rows.push({level,shop:shop.id,expected,ids,edit,buy});
        }
      }
    }finally{hero.level=original;SHMerchants.setHero('money-test-a');SHMerchants.setShop('bakery')}
    return rows;
  });
  assert.equal(levelMatrix.length,110);
  for(const row of levelMatrix){
    assert.deepEqual(row.ids,row.expected,'Catalog tier: '+row.level+' / '+row.shop);
    assert.deepEqual(row.edit,row.expected,'Stock management tier: '+row.level+' / '+row.shop);
    assert.deepEqual(row.buy,row.expected,'Purchase tier: '+row.level+' / '+row.shop);
  }
  assert.deepEqual(await mr(),opened,'Viewing every availability tier makes no campaign writes');
  // An above-level item already owned remains visible in holdings and can still be sold.
  // A negotiated price cannot bypass the purchase gate, even if requested programmatically.
  const heldAndGate=await mp.evaluate(()=>{
    const model=SHMerchants.model,saved=db.evergardenCommerce;
    let blocked=false;
    try{
      model.quote(db,saved,'money-test-a','workshop',{id:'armor',qty:1,unit:0},null);
    }catch(e){blocked=/not yet available/.test(e.message)}
    try{
      db.evergardenCommerce=JSON.parse(JSON.stringify(saved));
      model.purse(db.evergardenCommerce,'money-test-a').items.push({id:'armor',qty:1});
      db.evergardenCommerce.stock.push({shop:'workshop',item:'armor',qty:7,price:4321});
      SHMerchants.setHero('money-test-a');SHMerchants.setShop('workshop');
      const hidden=!document.querySelector('.merchant-stock-list [data-item="armor"]')&&!document.querySelector('#merchant-stock-item option[value="armor"]')&&!document.querySelector('#merchant-buy-item option[value="armor"]');
      const owned=!!document.querySelector('.merchant-wallet [data-item="armor"]')&&!!document.querySelector('#merchant-sell-item option[value="armor"]');
      const sale=model.quote(db,db.evergardenCommerce,'money-test-a','workshop',null,{id:'armor',qty:1,unit:null});
      SHMerchants.setHero('money-test-b');
      const revealed=!!document.querySelector('.merchant-stock-list [data-item="armor"]')&&!!document.querySelector('#merchant-buy-item option[value="armor"]');
      const preserved=model.stock(db.evergardenCommerce,'workshop','armor');
      return {blocked,hidden,owned,soldPrice:sale.sell.unit,revealed,preserved};
    }finally{db.evergardenCommerce=saved;SHMerchants.setHero('money-test-a');SHMerchants.setShop('bakery')}
  });
  assert.deepEqual(heldAndGate,{blocked:true,hidden:true,owned:true,soldPrice:2160,revealed:true,preserved:{shop:'workshop',item:'armor',qty:7,price:4321}},'Level filtering never deletes holdings or stock overrides and cannot bypass purchase gate');
  assert.deepEqual(await mr(),opened,'Level changes and hidden inventory checks remain read-only');
  console.log('PASS: 110 tier/shop combinations, locked goods absent, automatic unlock, checked purchase gate, owned items and stock preserved');
  const pay=mp.getByRole('button',{name:'Review & confirm transaction'});
  await mp.locator('#merchant-buy-item').selectOption('honeycake');
  await mp.locator('#merchant-buy-qty').fill('2');
  await pay.click();
  let money=await mr();
  assert.equal(money.evergardenCommerce.purses[0].seeds,1294);
  assert.deepEqual(money.evergardenCommerce.purses[0].items,[{id:'honeycake',qty:2}]);
  await mp.locator('.merchant-wallet [data-item="honeycake"] button').hover();
  assert.equal(await mp.locator('.merchant-wallet [data-item="honeycake"] .merchant-item-detail').isVisible(),true);
  assert.match(await mp.locator('.merchant-wallet [data-item="honeycake"] .merchant-item-detail').innerText(),/Ordinary food/);
  assert.deepEqual(await mr(),money,'Reading a purchased item changes no campaign data');
  assert.equal(money.evergardenCommerce.stock.find(x=>x.shop==='bakery'&&x.item==='honeycake').qty,22);
  await mp.locator('#merchant-sell-item').selectOption('honeycake');
  await pay.click();
  assert.equal((await mr()).evergardenCommerce.purses[0].seeds,1295);
  await mp.locator('#merchant-buy-item').selectOption('tea');
  await mp.locator('#merchant-sell-item').selectOption('honeycake');
  await pay.click();
  money=await mr();
  assert.equal(money.evergardenCommerce.purses[0].seeds,1291);
  assert.deepEqual(money.evergardenCommerce.purses[0].items,[{id:'tea',qty:1}]);
  assert.equal(money.evergardenCommerce.log.at(-1).type,'trade');
  await mp.locator('summary').filter({hasText:'Record loot, an expense or a manual correction'}).click();
  await mp.locator('#merchant-adjust-am').fill('1');
  await mp.locator('#merchant-reason').fill('Synthetic reward');
  await mp.getByRole('button',{name:'Add money',exact:true}).click();
  money=await mr();
  assert.equal(money.evergardenCommerce.purses[0].seeds,1391);
  assert.equal(money.evergardenCommerce.purses[1].seeds,2400,'Independent purses');
  await mp.locator('#merchant-shop').selectOption('apothecary');
  await mp.locator('#merchant-buy-item').selectOption('potion');
  await pay.click();
  assert.deepEqual((await mr()).evergardenCommerce,money.evergardenCommerce,'Unaffordable purchase rejected');
  await mp.locator('#merchant-shop').selectOption('workshop');
  assert.equal(await mp.locator('#merchant-buy-item option[value="armor"]').count(),0,'Level 3 gear locked at level 1');
  await mp.locator('#merchant-shop').selectOption('bakery');
  await mp.locator('#merchant-buy-item').selectOption('tea');await mp.locator('#merchant-buy-qty').fill('99');
  await pay.click();
  assert.deepEqual((await mr()).evergardenCommerce,money.evergardenCommerce,'Out-of-stock purchase rejected');
  await mp.locator('#merchant-buy-qty').fill('1');
  dismissMerchantConfirm=true;
  await pay.click();
  assert.deepEqual((await mr()).evergardenCommerce,money.evergardenCommerce,'Canceled checkout changes nothing');
  await mp.evaluate(()=>{
    const prior=Storage.prototype.setItem;window.restoreMerchantStorage=()=>{Storage.prototype.setItem=prior};
    Storage.prototype.setItem=function(k,v){if(k==='shattered-hive-v1')throw Error('Synthetic quota error');return prior.call(this,k,v)};
  });
  await pay.click();
  assert.deepEqual((await mr()).evergardenCommerce,money.evergardenCommerce,'Storage failure leaves durable ledger untouched');
  assert.deepEqual(await mp.evaluate(()=>db.evergardenCommerce),money.evergardenCommerce,'Storage failure rolls back purse, stock and history together');
  await mp.evaluate(()=>window.restoreMerchantStorage());
  await mp.reload();
  await mp.evaluate(()=>{selectedSheetPC='money-test-a';goto('sheet')});
  assert.match(await mp.locator('.merchant-sheet').innerText(),/13 AM · 9 SH · 1 SD/);
  assert.match(await mp.locator('.merchant-sheet').innerText(),/Dewdrop tea/);
  await mp.locator('.merchant-sheet [data-item="tea"] button').focus();
  assert.equal(await mp.locator('.merchant-sheet [data-item="tea"] .merchant-item-detail').isVisible(),true);
  assert.match(await mp.locator('.merchant-sheet [data-item="tea"] .merchant-item-detail').innerText(),/not a potion/);
  const merchantAfter=await mr();
  for(const key of ['pcs','sheets','maps','decisions','sessions','quests','campaign','npcs','adventureScriptDraft','christmasPrologueDraft','combat','music'])assert.deepEqual(merchantAfter[key],merchantBefore[key],'Commerce must preserve '+key);
  assert.doesNotMatch(await mp.evaluate(()=>JSON.stringify(livePlayerSnapshot())),/evergardenCommerce|Synthetic reward|Dewdrop tea/,'Purse and merchant history remain DM-only');
  await mp.getByRole('button',{name:'Open purse & shops'}).click();
  assert.match(await mp.locator('.merchant-balance').innerText(),/13 AM · 9 SH · 1 SD/);
  await mp.locator('#merchant-shop').selectOption('workshop');
  await mp.getByRole('button',{name:'Add shopkeeper to NPC directory'}).click();
  assert.equal((await mr()).npcs.filter(n=>n.id==='merchant-workshop').length,1);
  assert.equal(await mp.getByRole('button',{name:'View NPC record'}).count(),1);
  await mp.evaluate(()=>goto('npcs'));
  assert.equal(await mp.getByRole('img',{name:'Portrait of Tink Rootspanner'}).count(),1,'Registered shopkeeper has a directory portrait');
  assert.equal(await mp.getByRole('img',{name:'Portrait of Bramble Crust'}).count(),1,'Canonical baker has a directory portrait');
  await mp.evaluate(()=>{const ms=mapState();mapArchiveActivateApproved(ms);ms.active='home-hive-orthographic-v1';ms.viewMode='dm';goto('maps');});
  const mapShop=mp.getByRole('region',{name:'DM map shops'});
  assert.equal(await mapShop.count(),1,'Home Hive links to merchants');
  await mapShop.getByRole('button',{name:'Honeycake Bakery'}).click();
  assert.equal(await mp.locator('#merchant-shop').inputValue(),'bakery');
  assert.deepEqual(merchantErrors,[],'No merchant browser errors');
  await merchantCtx.close();
  const merchantTouch=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await merchantTouch.route(/https?:\/\/[^/]+\.supabase\.co\//,r=>r.abort());
  const mt=await merchantTouch.newPage();
  await mt.goto('http://127.0.0.1:8767/index.html');
  await mt.evaluate(()=>goto('shops'));
  await mt.locator('#merchant-shop').selectOption('bakery');
  const touchBefore=await mt.evaluate(()=>localStorage.getItem('shattered-hive-v1'));
  const touchItem=mt.locator('.merchant-stock-list [data-item="honeycake"]');
  const touchName=touchItem.locator('button'),touchDetail=touchItem.locator('.merchant-item-detail');
  await touchName.tap();
  assert.equal(await touchDetail.isVisible(),true,'Touch opens description');
  assert.match(await touchDetail.innerText(),/Ordinary food/);
  assert.equal(await touchName.getAttribute('aria-expanded'),'true');
  await touchName.tap();
  assert.equal(await touchDetail.isVisible(),false,'Touch closes description');
  assert.equal(await mt.evaluate(()=>localStorage.getItem('shattered-hive-v1')),touchBefore,'Touch descriptions are read-only');
  await merchantTouch.close();
  console.log('PASS: 35 catalog item descriptions, pointer, keyboard, touch, purse and sheet, no campaign writes');
  console.log('PASS: Evergarden purse conversion, opening balances, buy/sell/trade, loot, limits, cancellation, transactional rollback, reload, sheet, NPC and DM map links');

  const after=await read();
  assert.equal(after.campaign.session,0);
  assert.equal(after.sessions.find(x=>x.id==='vesper-session-1').status,'Planned');
  assert.equal(after.quests.find(x=>x.id==='vesper-adventure-1').status,'Available');
  assert.ok(after.decisions.every(x=>x.status==='Not decided'));
  assert.deepEqual(errors,[],'JS browser errors');
  console.log('PASS: 10 scenes; 9 fields; save/reload; JSON import/export & reject; command scratchpad; player board; map/combat navigation; zero gameplay changes');
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
