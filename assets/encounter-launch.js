/* DM-only encounter launch. Preview is read-only; one explicit save stages
 * combatants and links/reveals selected map tokens without changing fog or story.
 * Existing Combat Tracker remains the sole initiative and turn authority. */
(function(root){
'use strict';
const SPECS={
 2:{card:'frost-fleas',preset:'flea',keys:['flea-1','flea-2','flea-3'],optional:true,defaultCount:2},
 5:{card:'ribbon-seven',preset:'ribbon',keys:['ribbon','ribbon-2'],optional:true,defaultCount:1},
 3:{card:'mites',record:'caper-encounter-mites',preset:'mite',keys:['mite-1','mite-2']},
 6:{card:'guardian',record:'caper-encounter-guardian',preset:'guardian',keys:['guardian']}
};
let review=null;
const spec=i=>Object.hasOwn(SPECS,i)?SPECS[i]:null;
const supports=i=>!!spec(i)&&(!spec(i).optional||christmasOptionalBattleCard(i)===spec(i).card);
const card=i=>CHRISTMAS_COMBAT_RUN_CARDS.find(c=>c.id===spec(i)?.card);
const title=i=>ADVENTURE_ONE_SCENES[i]+' — staged (map launch)';
const context=(m,i)=>supports(i)&&page==='maps'&&mapState().viewMode==='dm'&&mapState().fogTool==='off'&&
 christmasIntroSelection===null&&adventurePreviewIndex===i&&currentMap()===m&&adventureRunnerMapId(i)===m?.id&&!!m.id;
const present=(m,i)=>supports(i)&&page==='maps'&&mapState().viewMode==='dm'&&christmasIntroSelection===null&&
 adventurePreviewIndex===i&&adventureRunnerMapId(i)===m?.id&&!!m.id;
const activeParty=()=>db.pcs.filter(p=>!['retired','deceased','away'].includes(String(p.status||'').trim().toLowerCase()));
const enemyName=(key)=>key==='guardian'?'Hollowroot Guardian':key==='ribbon'?'Ribbon Snare Wisp':key==='ribbon-2'?'Ribbon Snare Wisp 2':key.startsWith('flea-')?'Frost Flea '+key.slice(-1):'Snow-Tuft Mite '+key.slice(-1);
function allowed(i){
 if(!supports(i))return [];
 const size=activeParty().length;
 return spec(i)?.preset==='mite'?(size===6||size===7&&root.SHSeventhHero?.seven())?spec(i).keys:size===3?[spec(i).keys[0]]:[]:spec(i)?.keys||[];
}
function build(m,i,keys){
 if(!context(m,i))throw Error('Return to the assigned scene map in DM move mode.');
 const c=db.combat===undefined?{name:'New Encounter',active:false,round:1,turn:0,participants:[],history:[]}:db.combat;
 if(!c||!Array.isArray(c.participants)||!Array.isArray(c.history)||c.active||c.participants.length||!turnAssistWritable(c)||turnAssistState(c)?.turns.length)
  throw Error('Combat Tracker is occupied or needs review. Finish or clear the existing encounter first.');
 const party=activeParty();
 if(party.length!==christmasActivePartySize()||!party.length||party.some(p=>typeof p.id!=='string'||!p.id)||new Set(party.map(p=>p.id)).size!==party.length)
  throw Error('Review active character records before staging.');
 if(!keys.length||new Set(keys).size!==keys.length||keys.some(k=>!allowed(i).includes(k)))
  throw Error('Select at least one eligible creature for the reviewed party size.');
 const cfg=spec(i);
 // Optional seven-hero cards are separate bundled references, not saved encounter records.
 if(!cfg.optional){
  const matches=db.encounters.filter(r=>r.id===cfg.record),approved=CHRISTMAS_PREP_ENCOUNTERS.find(r=>r.id===cfg.record);
  if(matches.length!==1||!approved)throw Error('The approved encounter record is missing or duplicated.');
  const actual=christmasEncounterReference(matches[0]);
  if(actual.status!=='Planned'||actual.name!==approved.name||actual.location!==approved.location||actual.enemies!==approved.enemies)
   throw Error('The encounter record differs from the reviewed planned preset. Use the existing Combat Tracker manually.');
 }
 if(!Array.isArray(m.tokens)||m.tokens.some(t=>!t||typeof t.id!=='string'||!t.id)||new Set(m.tokens.map(t=>t.id)).size!==m.tokens.length)
  throw Error('Map token identities need review.');
 // Reuse the staging engine rather than scaling or guessing coordinates.
 const rows=cfg.optional?root.SHStaging.optionalBattlePlan(m,i,keys):root.SHStaging.launchEnemyPlan(m,i,keys);
 if(new Set(rows.filter(r=>r.tokenId).map(r=>r.tokenId)).size!==rows.filter(r=>r.tokenId).length)
  throw Error('Creature token identities overlap. Review the map.');
 const preset=christmasCombatPreset(cfg.preset);
 if(!preset)throw Error('The encounter preset is unavailable.');
 // Retain any explicit HP and condition note on a pre-positioned creature.
 const enemies=rows.map(r=>{
  const t=r.tokenId?m.tokens.find(o=>o.id===r.tokenId):null;
  const hp=t&&t.hp!==''&&t.hp!==null&&t.hp!==undefined?Number(t.hp):preset.hp;
  if(!Number.isInteger(hp)||hp<0||hp>preset.hp)throw Error(r.name+' has HP outside the reviewed preset. Review manually.');
  return {...r,hp,maxHp:preset.hp,ac:preset.ac,modifier:preset.init,condition:String(t?.condition||''),visible:t?.showToPlayers===true};
 });
 const missingHeroes=party.filter(p=>!m.tokens.some(t=>t.kind==='pc'&&t.ref===p.id)).map(p=>p.name);
 return {enemies,party,missingHeroes};
}
function close(){
 if(!review)return;
 const d=review.dialog;review=null;if(d.open)d.close();d.remove();
}
function msg(value){if(review)review.dialog.querySelector('[data-launch-message]').textContent=value}
function refresh(){
 if(!review)return;
 const {dialog,m,i,baseline}=review;
 const keys=[...dialog.querySelectorAll('[data-launch-key]:checked')].map(e=>e.value);
 const output=dialog.querySelector('[data-launch-plan]'),button=dialog.querySelector('[data-launch-stage]');
 button.disabled=true;output.replaceChildren();msg('');
 try{
  if(JSON.stringify(db)!==baseline||!context(m,i))throw Error('Campaign or map changed. Close and reopen the encounter preview.');
  const p=build(m,i,keys);
  const el=document.createElement('ul');
  for(const e of p.enemies){const li=document.createElement('li');li.textContent=e.name+' — AC '+e.ac+', HP '+e.hp+'/'+e.maxHp+', initiative modifier '+(e.modifier>=0?'+':'')+e.modifier+' · '+(e.tokenId?'reuse existing token':'add at reviewed position')+' ('+(e.x+1)+', '+(e.y+1)+')'+(e.visible?' · already visible':'');el.append(li);}
  output.append(el);
  const heroes=document.createElement('p');heroes.textContent='Heroes: '+p.party.map(p=>p.name).join(', ');output.append(heroes);
  if(p.missingHeroes.length){const note=document.createElement('p');note.className='muted';note.textContent='No directly linked map token for: '+p.missingHeroes.join(', ')+'. They enter initiative; their map positions are not changed.';output.append(note);}
  button.disabled=!dialog.querySelector('[data-launch-confirm]').checked;
 }catch(e){msg(e.message)}
}
function open(i=adventurePreviewIndex){
 const m=currentMap();if(!context(m,i)){alert('Open the current scene’s assigned battle map in DM move mode.');return;}
 if(review)close();
 const c=card(i);if(!c)return;
 const d=document.createElement('dialog');d.className='card sh-encounter-launch';d.setAttribute('aria-label','Prepare encounter');
 d.innerHTML='<div class="headrow"><h2>⚔ '+esc(c.title)+'</h2><button type="button" class="btn secondary" data-launch-close>Close</button></div>'+
  '<p><b>When to fight:</b> '+esc(c.trigger)+'</p><p><b>Alternatives:</b> '+esc(c.alternatives)+'</p>'+
  '<fieldset><legend>Choose enemies</legend>'+allowed(i).map((k,j)=>'<label><input type="checkbox" data-launch-key value="'+esc(k)+'" '+(j<(spec(i).defaultCount??spec(i).keys.length)?'checked':'')+'> '+esc(enemyName(k))+'</label>').join('')+'</fieldset>'+
  '<div data-launch-plan></div><details><summary>Attacks, terrain and tactics</summary><p>'+esc(c.units)+'</p><p>'+esc(c.tactics)+'</p><p>'+esc(c.terrain)+'</p><p>'+esc(c.scaling)+'</p></details>'+
  '<label><input type="checkbox" data-launch-reveal checked> Reveal chosen enemies in Player View (existing fog still applies)</label>'+
  '<label><input type="checkbox" data-launch-tv '+(mapAvailable(m)?'':'disabled')+'> Show initiative on the TV once combat starts</label>'+
  (!mapAvailable(m)?'<small>TV initiative requires an already-shared map. Sharing is not changed here.</small>':'')+
  '<label><input type="checkbox" data-launch-confirm> I choose to fight and approve staging these combatants.</label>'+
  '<p class="muted">Staging does not start initiative, move existing tokens, reveal fog, play music or change character sheets.</p>'+
  '<p data-launch-message role="status" class="sh-encounter-launch-message"></p>'+
  '<div class="actions"><button type="button" class="btn" data-launch-stage disabled>Stage &amp; enter initiative</button><button type="button" class="btn secondary" data-launch-cancel>Continue without combat</button></div>';
 review={dialog:d,m,i,baseline:JSON.stringify(db)};
 (document.fullscreenElement||document.body).append(d);
 d.querySelector('[data-launch-close]').onclick=close;d.querySelector('[data-launch-cancel]').onclick=close;
 d.querySelector('[data-launch-stage]').onclick=stage;d.addEventListener('change',refresh);
 d.addEventListener('cancel',e=>{e.preventDefault();close()});d.showModal();refresh();
}
function stage(){
 if(!review)return;
 const {dialog,m,i,baseline}=review;
 try{
  if(!dialog.querySelector('[data-launch-confirm]').checked)throw Error('Confirm your decision to stage combatants.');
  if(JSON.stringify(db)!==baseline||!context(m,i))throw Error('Campaign or map changed. Close and reopen the encounter preview.');
  const keys=[...dialog.querySelectorAll('[data-launch-key]:checked')].map(e=>e.value),p=build(m,i,keys);
  const reveal=dialog.querySelector('[data-launch-reveal]').checked,share=mapAvailable(m)&&dialog.querySelector('[data-launch-tv]').checked;
  const hadCombat=Object.hasOwn(db,'combat'),previous=db.combat,oldTokens=m.tokens,next=clone(previous??{name:'New Encounter',active:false,round:1,turn:0,participants:[],history:[]}),tokens=clone(oldTokens);
  next.name=title(i);next.active=false;next.round=1;next.turn=0;
  next.participants=p.party.map(combatNewPC);
  const nextById=new Map(tokens.map(t=>[t.id,t]));
  for(const e of p.enemies){
   const participant={id:uid(),name:e.name,kind:'Enemy',hp:e.hp,maxHp:e.maxHp,ac:e.ac,init:0,conditions:[],notes:'Initiative modifier '+(e.modifier>=0?'+':'')+e.modifier+' (not rolled).'+(e.condition?' Existing map condition: '+e.condition:'')};
   next.participants.push(participant);
   let t=e.tokenId?nextById.get(e.tokenId):null;
   if(!t){t={id:uid(),kind:'monster',name:e.name,x:e.x,y:e.y,hp:'',condition:'',canonicalEncounter:e.key,showToPlayers:false};tokens.push(t);}
   t.combatantId=participant.id;if(reveal)t.showToPlayers=true;
  }
  next.history.unshift({id:uid(),time:new Date().toLocaleString(),round:1,text:'DM staged '+p.enemies.length+' enemies and '+p.party.length+' heroes from the map. Initiative not started.'});
  db.combat=next;m.tokens=tokens;
  if(!save()){if(hadCombat)db.combat=previous;else delete db.combat;m.tokens=oldTokens;throw Error('Save failed. Combat and map tokens were restored; resolve browser storage and retry.');}
  combatInitiativeTvVisible=share;
  close();if(document.fullscreenElement&&document.exitFullscreen)Promise.resolve(document.exitFullscreen()).catch(()=>{});goto('combat');toast('Encounter staged. Enter initiative, then Start / Sort.');
 }catch(e){msg(e.message)}
}
function action(m,i){
 return context(m,i)?{label:'Prepare encounter',run:()=>open(i)}:null;
}
function control(m){
 const i=adventurePreviewIndex;if(!present(m,i))return '';
 const c=db.combat,occupied=c?.active||c?.participants?.length;
 return occupied?'<button type="button" class="btn small secondary" onclick="goto(&quot;combat&quot;)">Manage encounter</button>':
 '<button type="button" class="btn small" '+(context(m,i)?'':'disabled ')+'onclick="SHEncounterLaunch.open()">⚔ Prepare encounter</button>';
}
// Identify a map-launched encounter from the existing tracker name and linked
// creature tokens; no extra campaign fields or saved UI preferences.
function combatReference(c){
 const i=[2,3,5,6].find(i=>c.name===title(i));if(i===undefined||!c.participants.length)return '';
 const ids=new Set(c.participants.filter(p=>!p.pcId).map(p=>p.id));
 const maps=mapState().scenes.filter(m=>m.tokens?.some(t=>ids.has(t.combatantId)));
 const m=maps.length===1?maps[0]:null,x=card(i);
 if(!m||!x)return '';
 return '<div class="gameplay-inline"><button type="button" class="btn small secondary" onclick="SHEncounterLaunch.back('+i+')">← Return to battle map</button><details><summary>'+esc(x.title)+' · attacks, rules &amp; sound cues</summary><p>'+esc(x.units)+'</p><p>'+esc(x.tactics)+'</p><p>'+esc(x.alternatives)+'</p><p><b>Sound cue:</b> '+esc(x.sound)+'</p>'+sceneSoundSlot(i)+'</details></div>';
}
function back(i){
 if(page!=='combat'||db.combat?.name!==title(i))return;
 const ids=new Set(db.combat.participants.filter(p=>!p.pcId).map(p=>p.id)),maps=mapState().scenes.filter(m=>m.tokens?.some(t=>ids.has(t.combatantId)));
 if(maps.length!==1){alert('The encounter map is no longer uniquely linked. Use Battle Maps to choose it.');return;}
 // This is navigation only; map assignments, visibility and tokens stay intact.
 const ms=mapState();if(ms.active!==maps[0].id||ms.viewMode!=='dm'){alert('Choose the linked map in DM View. Map selection is not changed by this shortcut.');return;}
 goto('maps');
}
document.addEventListener('keydown',e=>{if(!review?.dialog.open)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}else if(e.key.startsWith('Arrow')&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))e.stopImmediatePropagation()},true);
root.SHEncounterLaunch={supports,open,action,control,combatReference,back,closeIfStale:()=>{if(review&&!context(review.m,review.i))close()}};
})(window);
