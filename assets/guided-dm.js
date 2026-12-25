/* Opt-in DM view; projects the existing scripts and scene staging.
   No campaign progress or story outcomes are inferred from navigation. */
(function(root){
'use strict';
const KEY='sh-guided-dm-bookmark-v1';
const cues={readAloud:'Read aloud',npcDialogue:'NPC dialogue',checks:'Skill checks',choices:'Player choices',clues:'Clues',encounters:'Encounters',rewards:'Rewards',dmNotes:'DM notes',music:'Music cues'};
let active=false,cue='readAloud',last='';
const list=()=>[...christmasIntroDescriptors().map(item=>({kind:'intro',key:item.id,title:item.title,item})),...ADVENTURE_ONE_SCENES.map((title,key)=>({kind:'scene',key,title}))];
const position=items=>items.findIndex(x=>christmasIntroSelection!==null?x.kind==='intro'&&x.key===christmasIntroSelection:x.kind==='scene'&&x.key===adventurePreviewIndex);
const button=(label,action,attr='')=>'<button type="button" class="btn secondary" onclick="'+action+'" '+attr+'>'+esc(label)+'</button>';
function identity(){return JSON.stringify([dmJournalSession()?.id||'',db.pcs.map(p=>String(p.id)).sort()])}
function bookmarkValue(){
 try{const b=JSON.parse(sessionStorage.getItem(KEY)||'null');return b&&b.identity===identity()&&list().some(x=>x.kind===b.kind&&x.key===b.key)?b:null}catch(_){return null}
}
function noteSafe(){
 if(document.getElementById('dm-journal-text')?.value.trim()){alert('Record or clear the unfinished session note before leaving this screen.');return false}
 return true;
}
function enter(){
 if(page!=='runner'||!noteSafe()||adventureRunnerPreserveStatus()==='failed')return;
 active=true;adventureReadMode=true;cue='readAloud';last='';render();
}
function exit(){
 if(!noteSafe())return;
 active=false;adventureReadMode=true;render();
}
function entry(){
 const b=bookmarkValue();
 return '<div class="guided-entry">'+button('Guided DM Play','SHGuided.enter()','data-guided-enter')+
 (b?button('Resume bookmarked scene','SHGuided.resume()','data-guided-resume'):'')+'</div>';
}
function bookmark(){
 const items=list(),s=items[position(items)];if(!s)return;
 try{sessionStorage.setItem(KEY,JSON.stringify({identity:identity(),kind:s.kind,key:s.key}));toast('Scene bookmarked in this browser tab.')}
 catch(_){alert('Unable to store a bookmark in this browser tab.')}
}
function resume(){
 const b=bookmarkValue();if(!b||!noteSafe()||adventureRunnerPreserveStatus()==='failed')return;
 active=true;adventureReadMode=true;cue='readAloud';last='';
 const items=list(),i=items.findIndex(x=>x.kind===b.kind&&x.key===b.key);
 if(i===position(items))render();else adventureGuardRequest(b.kind,b.key);
}
function jump(i){
 const s=list()[Number(i)];
 if(s&&noteSafe())adventureGuardRequest(s.kind,s.key);
 else {const el=document.getElementById('guided-scene-select');if(el)el.selectedIndex=position(list())}
}
function select(k){
 if(!Object.hasOwn(cues,k))return;cue=k;
 document.querySelectorAll('[data-guided-cue]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.guidedCue===k)));
 document.querySelectorAll('[data-guided-panel]').forEach(el=>{el.hidden=el.dataset.guidedPanel!==k});
}
function review(){
 if(noteSafe()){const data=root.SHStaging?.guidedReview?.();root.SHStaging?.runnerOpen(data?.mapId||'')}
}
function openMap(launch=false){
 if(!noteSafe())return;
 const data=root.SHStaging?.guidedReview?.();if(!data?.mapId){alert('No unique assigned or prepared map. Review placements first.');return}
 const ms=mapState(),m=ms.scenes.find(x=>x.id===data.mapId);
 if(!m)return;
 if(launch&&(christmasIntroSelection!==null||!root.SHEncounterLaunch?.supports(adventurePreviewIndex)||adventureRunnerMapId(adventurePreviewIndex)!==m.id))return;
 // Use the normal DM map settings, but roll back if local save fails.
 const old={active:ms.active,viewMode:ms.viewMode,selected:ms.selected};ms.active=m.id;ms.viewMode='dm';ms.selected=null;
 if(save()===false){Object.assign(ms,old);return}
 goto('maps');
 if(launch)root.SHEncounterLaunch?.open(adventurePreviewIndex);
}
function tool(target){if(noteSafe())goto(target)}
function pageView(){
 const items=list(),i=position(items),s=items[i];
 if(!s)return '<div class="card">Scene unavailable. '+button('Return to Adventure Runner','SHGuided.exit()')+'</div>';
 const sceneKey=s.kind+':'+s.key;if(sceneKey!==last){last=sceneKey;cue='readAloud'}
 const fields=s.item?christmasIntroDraft(s.item):adventureRunnerScene(s.key);
 const data=root.SHStaging?.guidedReview?.(),battle=s.kind==='scene'&&root.SHEncounterLaunch?.supports(s.key);
 const tracker=combatState(),occupied=tracker.active||tracker.participants.length>0;
 const prep=data?.mapId?'<p class="guided-map-name">'+esc(data.name)+(data.optional?' · optional map':'')+'</p><p data-guided-readiness class="muted">'+data.placed+' placed · '+data.unplaced+' saved positions not placed · '+data.review+' review items</p>':'<p class="muted">'+esc(data?.message||'Map readiness unavailable')+'</p>';
 const tabs=Object.entries(cues).map(([k,label])=>'<button type="button" class="ar-tab" data-guided-cue="'+k+'" aria-pressed="'+(cue===k)+'" onclick="SHGuided.select(\''+k+'\')">'+esc(label)+'</button>').join('');
 const panels=Object.entries(cues).map(([k,label])=>{
  const content=typeof fields[k]==='string'&&fields[k].trim()?esc(fields[k]):'No approved text in this section.';
  return '<section data-guided-panel="'+k+'" '+(cue===k?'':'hidden')+'><h3>'+esc(label)+'</h3><div class="guided-script">'+content+'</div>'+
   (k==='encounters'&&s.kind==='scene'?christmasEncounterRunCards(s.key):'')+'</section>';
 }).join('');
 return '<section class="guided-dm" aria-label="Guided DM Play"><header class="card guided-header"><div><p class="muted">The Great Christmas Caper · DM only · '+(i+1)+' / '+items.length+'</p><h2>'+esc(s.title)+'</h2></div><div class="guided-actions">'+button('Bookmark scene','SHGuided.bookmark()','data-guided-bookmark')+button('Full Adventure Runner','SHGuided.exit()','data-guided-exit')+'</div>'+
 '<div class="guided-nav">'+button('← Previous','SHGuided.jump('+(i-1)+')',i===0?'disabled':'')+'<label for="guided-scene-select" class="guided-selector">Scene<select id="guided-scene-select" onchange="SHGuided.jump(this.value)">'+items.map((v,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+esc(v.title)+'</option>').join('')+'</select></label>'+button('Next scene →','SHGuided.jump('+(i+1)+')',i===items.length-1?'disabled':'')+'</div></header>'+
 '<div class="guided-layout"><section class="card guided-reading"><div class="guided-tabs" role="group" aria-label="Scene cues">'+tabs+'</div>'+(root.SHSeventhHero?.gatheringNotice()||'')+panels+'</section><aside class="guided-rail"><section class="card guided-tools"><h3>Map & encounter</h3>'+prep+'<div class="guided-actions">'+button('Review placements','SHGuided.review()')+(root.SHStaging?.batchControl?.()||'')+
 (data?.mapId?button('Open DM map','SHGuided.openMap()'):'')+(battle&&data?.mapId&&!occupied?button('Prepare optional encounter','SHGuided.openMap(true)'):'')+
 button(occupied?'Open current combat':'Combat tracker',"SHGuided.tool('combat')")+'</div></section>'+
 '<section class="card guided-tools"><h3>Sound</h3>'+sceneSoundSlot(s.kind==='scene'?s.key:null,s.item||null)+'</section>'+
 adventurePartyDashboard()+adventureSessionJournal()+'</aside></div></section>'+adventureGuardModal();
}
function afterRender(){
 if(!active||!['combat','music','shops','sheet','pcs','npcs','encounters','command'].includes(page))return;
 const app=document.getElementById('app');if(!app)return;
 app.insertAdjacentHTML('afterbegin','<div class="guided-return">'+button('← Return to Guided DM Play',"goto('runner')")+'</div>');
}
root.SHGuided={isActive:()=>active,entry,enter,exit,bookmark,resume,jump,select,review,openMap,tool,page:pageView,afterRender,noteSafe};
})(window);
